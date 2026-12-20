/**
 * Plinth CAD
 * Copyright 2026 David Paul Sales
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *     http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

import { Vec2 } from '../math/Vec2.js';

// AutoCAD Standard OSNAP Priority Matrix (frozen static lookup)
export const SNAP_PRIORITY = Object.freeze({
  'insertion': 0.5,
  'node': 0.8,
  'center': 0.9,
  'intersection': 1,
  'endpoint': 2,
  'dim_baseline': 2.5,
  'midpoint': 3,
  'perpendicular': 5,
  'tangent': 6,
  'quadrant': 7,
  'nearest': 8
});

// ---- Snap System ----
export class SnapSystem {
  constructor() {
    this.enabled = true;
    this.endpoint = true;
    this.midpoint = true;
    this.center = true;
    this.intersection = true;
    this.apparentIntersection = true;
    this.nearest = true;
    this.perpendicular = true;
    this.tangent = true;
    this.quadrant = true;
    this.node = true;
    this.insertion = true;
    this.parallel = true;
    this.extension = true;
    this.opening = true;      // Door/Window corner & frame snapping
    this.allCorners = false;  // Snap to every corner of any rectangular entity
    this.grid = false; // grid snap toggle
    this.activePolarRef = null;
    this.tolerance = 12; // Enhanced magnetic aperture for 100% precise locking

    // Persistent zero-allocation pools
    this._candidateBuffer = [];
    this._allSnaps = [];
    this._nearEntities = [];
    this._wallMap = new Map();
  }

  _distToSegmentSq(p, a, b) {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const l2 = dx * dx + dy * dy;
    if (l2 === 0) return (p.x - a.x) * (p.x - a.x) + (p.y - a.y) * (p.y - a.y);
    let t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / l2;
    t = Math.max(0, Math.min(1, t));
    const px = a.x + t * dx;
    const py = a.y + t * dy;
    return (p.x - px) * (p.x - px) + (p.y - py) * (p.y - py);
  }

  _isNear(e, worldPos, maxDist) {
    if (!e) return false;
    const maxDistSq = maxDist * maxDist;

    // OPENING Door / Window hosted bounds check
    if (e.type === 'OPENING') {
      const p1 = e._worldP1;
      const p2 = e._worldP2;
      if (!p1 || !p2) return true; // Include if world points not yet resolved
      const wallThick = (e._hostWallThickness || 200);
      const openingWidth = e.width || (p1.dist ? p1.dist(p2) : 900);
      const r = wallThick + openingWidth + maxDist;
      const minX = Math.min(p1.x, p2.x) - r;
      const maxX = Math.max(p1.x, p2.x) + r;
      const minY = Math.min(p1.y, p2.y) - r;
      const maxY = Math.max(p1.y, p2.y) + r;
      if (worldPos.x < minX || worldPos.x > maxX || worldPos.y < minY || worldPos.y > maxY) {
        return false;
      }
      return true;
    }

    // XLINE infinite line distance check
    if (e.type === 'XLINE' || (e.basePoint && e.direction)) {
      const base = (e.basePoint instanceof Vec2) ? e.basePoint : new Vec2(e.basePoint.x, e.basePoint.y);
      const dir = (e.direction instanceof Vec2) ? e.direction.normalize() : new Vec2(e.direction.x, e.direction.y).normalize();
      const v = worldPos.sub(base);
      const dist = Math.abs(v.x * dir.y - v.y * dir.x);
      return dist <= maxDist;
    }

    // GRIDLINE datum line and bubble distance check
    if (e.type === 'GRIDLINE') {
      const p1 = (e.p1 instanceof Vec2) ? e.p1 : new Vec2(e.p1.x, e.p1.y);
      const p2 = (e.p2 instanceof Vec2) ? e.p2 : new Vec2(e.p2.x, e.p2.y);
      const r = (e.bubbleRadius || 350) + maxDist;
      const minX = Math.min(p1.x, p2.x) - r;
      const maxX = Math.max(p1.x, p2.x) + r;
      const minY = Math.min(p1.y, p2.y) - r;
      const maxY = Math.max(p1.y, p2.y) + r;
      if (worldPos.x < minX || worldPos.x > maxX || worldPos.y < minY || worldPos.y > maxY) {
        return false;
      }
      if (this._distToSegmentSq(worldPos, p1, p2) <= maxDistSq) return true;
      if (worldPos.dist(p1) <= r || worldPos.dist(p2) <= r) return true;
      return false;
    }

    // FLOOR_LEVEL_TAG datum line and head distance check
    if (e.type === 'FLOOR_LEVEL_TAG' || e.type === 'FLOOR_LEVEL') {
      const p1 = (e.p1 instanceof Vec2) ? e.p1 : new Vec2(e.p1.x, e.p1.y);
      const p2 = (e.p2 instanceof Vec2) ? e.p2 : new Vec2(e.p2.x, e.p2.y);
      const r = 600 + maxDist;
      const minX = Math.min(p1.x, p2.x) - r;
      const maxX = Math.max(p1.x, p2.x) + r;
      const minY = Math.min(p1.y, p2.y) - r;
      const maxY = Math.max(p1.y, p2.y) + r;
      if (worldPos.x < minX || worldPos.x > maxX || worldPos.y < minY || worldPos.y > maxY) {
        return false;
      }
      if (this._distToSegmentSq(worldPos, p1, p2) <= maxDistSq) return true;
      if (worldPos.dist(p1) <= r || worldPos.dist(p2) <= r) return true;
      return false;
    }

    // SECTION_LINE cutting line and head distance check
    if (e.type === 'SECTION_LINE' || e.type === 'SECTION') {
      const p1 = (e.p1 instanceof Vec2) ? e.p1 : new Vec2(e.p1.x, e.p1.y);
      const p2 = (e.p2 instanceof Vec2) ? e.p2 : new Vec2(e.p2.x, e.p2.y);
      const r = 700 + maxDist;
      const minX = Math.min(p1.x, p2.x) - r;
      const maxX = Math.max(p1.x, p2.x) + r;
      const minY = Math.min(p1.y, p2.y) - r;
      const maxY = Math.max(p1.y, p2.y) + r;
      if (worldPos.x < minX || worldPos.x > maxX || worldPos.y < minY || worldPos.y > maxY) {
        return false;
      }
      if (this._distToSegmentSq(worldPos, p1, p2) <= maxDistSq) return true;
      if (worldPos.dist(p1) <= r || worldPos.dist(p2) <= r) return true;
      return false;
    }

    // WALL parametric wall distance check (Centerline, Exterior face, Interior face, Layer boundaries, End caps, Miter corners)
    if (e.type === 'WALL') {
      if (!e.p1 || !e.p2) return false;
      const p1 = (e.p1 instanceof Vec2) ? e.p1 : new Vec2(e.p1.x, e.p1.y);
      const p2 = (e.p2 instanceof Vec2) ? e.p2 : new Vec2(e.p2.x, e.p2.y);
      const totalThick = (typeof e.thickness === 'number' ? e.thickness : parseFloat(e.thickness)) || 200;
      // Allow diagonal corner tolerance: diagonal of square corner is sqrt(2)*ht ~= 1.414*ht, up to totalThick for acute miters
      const cornerPad = totalThick + maxDist;
      const minX = Math.min(p1.x, p2.x) - cornerPad;
      const maxX = Math.max(p1.x, p2.x) + cornerPad;
      const minY = Math.min(p1.y, p2.y) - cornerPad;
      const maxY = Math.max(p1.y, p2.y) + cornerPad;
      if (worldPos.x < minX || worldPos.x > maxX || worldPos.y < minY || worldPos.y > maxY) {
        return false;
      }
      return this._distToSegmentSq(worldPos, p1, p2) <= (cornerPad * cornerPad);
    }

    // INSERT (Block Reference) distance check
    if (e.type === 'INSERT') {
      if (typeof e.getBounds === 'function') {
        const b = e.getBounds();
        if (b && b.min && b.max && isFinite(b.min.x)) {
          if (worldPos.x >= b.min.x - maxDist && worldPos.x <= b.max.x + maxDist &&
              worldPos.y >= b.min.y - maxDist && worldPos.y <= b.max.y + maxDist) {
            return true;
          }
        }
      }
      if (e.position) {
        const dx = worldPos.x - e.position.x;
        const dy = worldPos.y - e.position.y;
        if ((dx * dx + dy * dy) <= maxDist * maxDist) return true;
      }
      return false;
    }

    if (e.type === 'TITLEBLOCK') {
      const pos = e.position || { x: 0, y: 0 };
      const paper = (typeof e.getPaperDimensions === 'function') ? e.getPaperDimensions() : { w: 420, h: 297 };
      const pw = paper.w, ph = paper.h;
      if (worldPos.x < pos.x - maxDist || worldPos.x > pos.x + pw + maxDist ||
          worldPos.y < pos.y - maxDist || worldPos.y > pos.y + ph + maxDist) {
        return false;
      }
      // Center snap
      if (Math.hypot(worldPos.x - (pos.x + pw / 2), worldPos.y - (pos.y + ph / 2)) <= maxDist) return true;
      // Outer sheet border
      const nearOuterX = Math.abs(worldPos.x - pos.x) <= maxDist || Math.abs(worldPos.x - (pos.x + pw)) <= maxDist;
      const insideOuterY = worldPos.y >= pos.y - maxDist && worldPos.y <= pos.y + ph + maxDist;
      if (nearOuterX && insideOuterY) return true;

      const nearOuterY = Math.abs(worldPos.y - pos.y) <= maxDist || Math.abs(worldPos.y - (pos.y + ph)) <= maxDist;
      const insideOuterX = worldPos.x >= pos.x - maxDist && worldPos.x <= pos.x + pw + maxDist;
      if (nearOuterY && insideOuterX) return true;

      // Inner margin border
      const m = Math.max(5, parseFloat(e.margin) || 12);
      const mx1 = pos.x + m, mx2 = pos.x + pw - m;
      const my1 = pos.y + m, my2 = pos.y + ph - m;
      const nearInnerX = Math.abs(worldPos.x - mx1) <= maxDist || Math.abs(worldPos.x - mx2) <= maxDist;
      const insideInnerY = worldPos.y >= my1 - maxDist && worldPos.y <= my2 + maxDist;
      if (nearInnerX && insideInnerY) return true;

      const nearInnerY = Math.abs(worldPos.y - my1) <= maxDist || Math.abs(worldPos.y - my2) <= maxDist;
      const insideInnerX = worldPos.x >= mx1 - maxDist && worldPos.x <= mx2 + maxDist;
      if (nearInnerY && insideInnerX) return true;

      // Info bar divider
      if (e.style === 'vertical_right' || e.style === 'vertical_left') {
        const barW = Math.max(40, parseFloat(e.barWidth) || 70);
        const divX = (e.style === 'vertical_left') ? (mx1 + barW) : (mx2 - barW);
        if (Math.abs(worldPos.x - divX) <= maxDist && worldPos.y >= my1 - maxDist && worldPos.y <= my2 + maxDist) {
          return true;
        }
      }
      return false;
    }

    if (e.type === 'VIEWPORT') {
      const b = (typeof e.getBounds === 'function') ? e.getBounds() : null;
      if (!b || !b.min || !b.max) return false;
      if (worldPos.x < b.min.x - maxDist || worldPos.x > b.max.x + maxDist ||
          worldPos.y < b.min.y - maxDist || worldPos.y > b.max.y + maxDist) {
        return false;
      }
      const cx = (b.min.x + b.max.x) / 2, cy = (b.min.y + b.max.y) / 2;
      if (Math.hypot(worldPos.x - cx, worldPos.y - cy) <= Math.max(maxDist, 10)) return true;

      if (e.clipShape === 'circle') {
        const r = typeof e.getCircleRadius === 'function' ? e.getCircleRadius() : Math.abs(b.max.x - b.min.x) / 2;
        const distToCenter = Math.hypot(worldPos.x - cx, worldPos.y - cy);
        return Math.abs(distToCenter - r) <= maxDist;
      } else if (e.clipShape === 'polygon' && e.clipPoints && e.clipPoints.length >= 3) {
        for (let i = 0; i < e.clipPoints.length; i++) {
          const p1 = e.clipPoints[i];
          const p2 = e.clipPoints[(i + 1) % e.clipPoints.length];
          if (this._distToSegmentSq(worldPos, p1, p2) <= maxDistSq) return true;
        }
        return false;
      } else {
        const nearEdgeX = Math.abs(worldPos.x - b.min.x) <= maxDist || Math.abs(worldPos.x - b.max.x) <= maxDist;
        const insideY = worldPos.y >= b.min.y - maxDist && worldPos.y <= b.max.y + maxDist;
        if (nearEdgeX && insideY) return true;

        const nearEdgeY = Math.abs(worldPos.y - b.min.y) <= maxDist || Math.abs(worldPos.y - b.max.y) <= maxDist;
        const insideX = worldPos.x >= b.min.x - maxDist && worldPos.x <= b.max.x + maxDist;
        if (nearEdgeY && insideX) return true;

        if (e.showTitle !== false && typeof e.getTitlePosition === 'function') {
          const tp = e.getTitlePosition();
          if (tp && Math.hypot(worldPos.x - tp.x, worldPos.y - tp.y) <= maxDist * 2) return true;
        }
        return false;
      }
    }

    if (e.type === 'DIMENSION') {
      if (e.dimType === 'linear' && e.p1) {
        if (e.orientation === 'vertical') {
          const xLine = e.p1.x + (e.offset || 0);
          if (Math.abs(worldPos.x - xLine) <= maxDist * 2) return true;
        } else {
          const yLine = e.p1.y + (e.offset || 0);
          if (Math.abs(worldPos.y - yLine) <= maxDist * 2) return true;
        }
      } else if (e.dimType === 'aligned' && e.p1 && e.p2) {
        const dx = e.p2.x - e.p1.x, dy = e.p2.y - e.p1.y;
        const l = Math.sqrt(dx * dx + dy * dy);
        if (l > 0) {
          const nx = -dy / l * (e.offset || 0), ny = dx / l * (e.offset || 0);
          const lp1 = new Vec2(e.p1.x + nx, e.p1.y + ny);
          const v = worldPos.sub(lp1);
          const perpDist = Math.abs(v.x * (-dy / l) + v.y * (dx / l));
          if (perpDist <= maxDist * 2) return true;
        }
      }
      const b = (typeof e.getBounds === 'function') ? e.getBounds() : null;
      if (b && b.min && b.max) {
        return (worldPos.x >= b.min.x - maxDist && worldPos.x <= b.max.x + maxDist &&
                worldPos.y >= b.min.y - maxDist && worldPos.y <= b.max.y + maxDist);
      }
      return true;
    }

    if (e.type === 'RECTANGLE' && e.p1 && e.p2) {
      const minX = Math.min(e.p1.x, e.p2.x) - maxDist;
      const maxX = Math.max(e.p1.x, e.p2.x) + maxDist;
      const minY = Math.min(e.p1.y, e.p2.y) - maxDist;
      const maxY = Math.max(e.p1.y, e.p2.y) + maxDist;
      if (worldPos.x < minX || worldPos.x > maxX || worldPos.y < minY || worldPos.y > maxY) {
        return false;
      }
      // Check center
      const cx = (e.p1.x + e.p2.x) / 2;
      const cy = (e.p1.y + e.p2.y) / 2;
      if (((worldPos.x - cx)**2 + (worldPos.y - cy)**2) <= maxDistSq) return true;
      // Check 4 edges
      const pts = [e.p1, new Vec2(e.p2.x, e.p1.y), e.p2, new Vec2(e.p1.x, e.p2.y)];
      for (let i = 0; i < 4; i++) {
        if (this._distToSegmentSq(worldPos, pts[i], pts[(i + 1) % 4]) <= maxDistSq) return true;
      }
      return false;
    }

    if (e.type === 'CIRCLE' && e.center && typeof e.radius === 'number') {
      const dx = worldPos.x - e.center.x;
      const dy = worldPos.y - e.center.y;
      const dCenter = Math.hypot(dx, dy);
      return Math.abs(dCenter - e.radius) <= maxDist || dCenter <= maxDist || (this.tangent && dCenter <= e.radius + maxDist);
    }

    if (e.type === 'ARC' && e.center && typeof e.radius === 'number') {
      const dx = worldPos.x - e.center.x;
      const dy = worldPos.y - e.center.y;
      const dCenter = Math.hypot(dx, dy);
      if (dCenter <= maxDist) return true;
      const sp = new Vec2(e.center.x + e.radius * Math.cos(e.startAngle), e.center.y + e.radius * Math.sin(e.startAngle));
      const ep = new Vec2(e.center.x + e.radius * Math.cos(e.endAngle), e.center.y + e.radius * Math.sin(e.endAngle));
      if (worldPos.dist(sp) <= maxDist || worldPos.dist(ep) <= maxDist) return true;
      if (Math.abs(dCenter - e.radius) <= maxDist) {
        let ang = Math.atan2(dy, dx);
        const TWO_PI = Math.PI * 2;
        let start = ((e.startAngle % TWO_PI) + TWO_PI) % TWO_PI;
        let end = ((e.endAngle % TWO_PI) + TWO_PI) % TWO_PI;
        ang = ((ang % TWO_PI) + TWO_PI) % TWO_PI;
        const angTol = maxDist / Math.max(1, e.radius);
        if (start <= end) {
          if (ang >= start - angTol && ang <= end + angTol) return true;
        } else {
          if (ang >= start - angTol || ang <= end + angTol) return true;
        }
      }
      return false;
    }

    if (e.type === 'PRESENTATION_SHAPE') {
      const b = typeof e.getBounds === 'function' ? e.getBounds() : null;
      if (b && b.min && b.max && isFinite(b.min.x)) {
        if (worldPos.x < b.min.x - maxDist || worldPos.x > b.max.x + maxDist ||
            worldPos.y < b.min.y - maxDist || worldPos.y > b.max.y + maxDist) {
          return false;
        }
      }
      const corners = typeof e.getCorners === 'function' ? e.getCorners() : null;
      if (corners && corners.length >= 3) {
        for (let i = 0; i < corners.length; i++) {
          if (this._distToSegmentSq(worldPos, corners[i], corners[(i + 1) % corners.length]) <= maxDistSq) return true;
        }
        return false;
      }
      return true;
    }

    if (e.type === 'POLYGON' && typeof e.getPoints === 'function') {
      if (e.center && worldPos.dist(e.center) <= maxDist) return true;
      const pts = e.getPoints();
      for (let i = 0; i < pts.length; i++) {
        if (this._distToSegmentSq(worldPos, pts[i], pts[(i + 1) % pts.length]) <= maxDistSq) return true;
      }
      return false;
    }

    if (e.type === 'SPLINE' && e.points && e.points.length > 0) {
      const pts = e.points;
      for (let i = 0; i < pts.length; i++) {
        if (worldPos.dist(pts[i]) <= maxDist) return true;
      }
      const curve = typeof e.getCurvePoints === 'function' ? e.getCurvePoints(8) : pts;
      for (let i = 0; i < curve.length - 1; i++) {
        if (this._distToSegmentSq(worldPos, curve[i], curve[i + 1]) <= maxDistSq) return true;
      }
      return false;
    }

    if (e.type === 'ELLIPSE' && e.center) {
      if (worldPos.dist(e.center) <= maxDist) return true;
      const rx = e.rx || e.radiusX || 10;
      const ry = e.ry || e.radiusY || 5;
      const bMax = Math.max(rx, ry) + maxDist;
      if (worldPos.dist(e.center) <= bMax) return true;
      return false;
    }

    if (e.p1 && e.p2) {
      const minX = Math.min(e.p1.x, e.p2.x) - maxDist;
      const maxX = Math.max(e.p1.x, e.p2.x) + maxDist;
      const minY = Math.min(e.p1.y, e.p2.y) - maxDist;
      const maxY = Math.max(e.p1.y, e.p2.y) + maxDist;
      if (worldPos.x < minX || worldPos.x > maxX || worldPos.y < minY || worldPos.y > maxY) {
        return false;
      }
      return this._distToSegmentSq(worldPos, e.p1, e.p2) <= maxDistSq;
    }
    if (e.center && typeof e.radius === 'number') {
      const dx = worldPos.x - e.center.x;
      const dy = worldPos.y - e.center.y;
      const dCenter = Math.hypot(dx, dy);
      return Math.abs(dCenter - e.radius) <= maxDist || dCenter <= maxDist;
    }
    if (e.position) {
      const dx = worldPos.x - e.position.x;
      const dy = worldPos.y - e.position.y;
      const r = (e.width || 800) / 2 + maxDist;
      return (dx * dx + dy * dy) <= (r * r);
    }
    if (typeof e.getBounds === 'function') {
      const b = e.getBounds();
      if (b && b.min && b.max) {
        return (worldPos.x >= b.min.x - maxDist && worldPos.x <= b.max.x + maxDist &&
                worldPos.y >= b.min.y - maxDist && worldPos.y <= b.max.y + maxDist);
      }
    }
    if (e.p) {
      const dx = worldPos.x - e.p.x;
      const dy = worldPos.y - e.p.y;
      return (dx * dx + dy * dy) <= maxDistSq;
    }
    return true;
  }

  /**
   * Pre-resolve world coordinates for OPENING (door/window) entities.
   * Opens are parametric: their world position is defined by (hostWall, offset, width).
   * This method walks the entities array, finds each OPENING, locates its host WALL,
   * and caches the world endpoints (_worldP1, _worldP2) and host wall thickness
   * (_hostWallThickness) directly on the opening entity for fast snap point generation.
   */
  _resolveOpeningWorldPoints(candidates, allEntities = null) {
    const searchPool = allEntities || candidates;
    // Build a fast wallId -> wall lookup with pooled Map
    if (!this._wallMap) this._wallMap = new Map();
    this._wallMap.clear();
    const wallMap = this._wallMap;
    for (let i = 0; i < searchPool.length; i++) {
      const e = searchPool[i];
      if (e && e.type === 'WALL' && e.id) wallMap.set(e.id, e);
    }

    for (let i = 0; i < candidates.length; i++) {
      const e = candidates[i];
      if (!e || e.type !== 'OPENING') continue;

      const wall = wallMap.get(e.wallId) || (allEntities && allEntities.find(ent => ent && ent.type === 'WALL' && ent.id === e.wallId));
      if (!wall || !wall.p1 || !wall.p2) {
        e._worldP1 = null;
        e._worldP2 = null;
        continue;
      }

      const p1 = (wall.p1 instanceof Vec2) ? wall.p1 : new Vec2(wall.p1.x, wall.p1.y);
      const p2 = (wall.p2 instanceof Vec2) ? wall.p2 : new Vec2(wall.p2.x, wall.p2.y);
      const wallLen = p1.dist(p2);
      if (wallLen < 1e-4) { e._worldP1 = null; e._worldP2 = null; continue; }

      const wallDir = p2.sub(p1).normalize();

      // Clamp offset within wall bounds
      const openingOffset = Math.max(0, Math.min(wallLen, e.offset || 0));
      const openingWidth  = Math.min(e.width || 900, wallLen - openingOffset);

      // World hinge (start) and latch (end) points on the wall centerline
      e._worldP1 = p1.add(wallDir.mul(openingOffset));
      e._worldP2 = p1.add(wallDir.mul(openingOffset + openingWidth));
      e._hostWallThickness = (typeof wall.thickness === 'number' ? wall.thickness : parseFloat(wall.thickness)) || 200;
      // Cache center for proximity check
      e._cachedCenter = e._worldP1.midpoint(e._worldP2);
    }
  }

  findSnap(worldPos, entities, transform, refPt = null, spatialIndex = null) {
    const scale = transform ? (transform.scale || 1.0) : 1.0;
    return this.snap(worldPos, entities, refPt, scale, spatialIndex);
  }

  snap(worldPos, entities, refPt = null, zoomScale = 1.0, spatialIndex = null) {
    if (!this.enabled) return null;
    this._currentEntities = entities;
    let best = null;
    let bestDistSq = Infinity;
    let bestPriority = 999;
    const maxDist = this.tolerance / zoomScale;
    const maxDistSq = maxDist * maxDist;

    // Fast Spatial Aperture Filtering: query R-Tree to only evaluate entities within cursor neighborhood
    let candidates = entities;
    if (spatialIndex && typeof spatialIndex.search === 'function' && spatialIndex.count > 0) {
      if (!this._candidateBuffer) this._candidateBuffer = [];
      const searchBoxPad = Math.max(maxDist * 2.5, 300);
      const res = spatialIndex.search(
        worldPos.x - searchBoxPad,
        worldPos.y - searchBoxPad,
        worldPos.x + searchBoxPad,
        worldPos.y + searchBoxPad,
        this._candidateBuffer
      );
      // Fallback to all entities if spatial index returns empty to guarantee no snapping loss
      candidates = (res && res.length > 0) ? res : entities;
    }

    // Pre-resolve world geometry for OPENING entities using host wall data
    if (this.opening) {
      this._resolveOpeningWorldPoints(candidates, entities);
    }

    if (!this._allSnaps) this._allSnaps = [];
    if (!this._nearEntities) this._nearEntities = [];
    this._allSnaps.length = 0;
    this._nearEntities.length = 0;
    const allSnaps = this._allSnaps;
    const nearEntities = this._nearEntities;

    for (let i = 0; i < candidates.length; i++) {
      const e = candidates[i];
      if (!e || e.visible === false) continue;
      if (this._isNear(e, worldPos, maxDist)) {
        nearEntities.push(e);
        const snaps = this.getEntitySnaps(e, worldPos, refPt, entities);
        if (snaps && snaps.length > 0) {
          for (let s = 0; s < snaps.length; s++) {
            allSnaps.push(snaps[s]);
          }
        }
        if (nearEntities.length >= 24) break; // Generous candidate pool for dense drawings
      }
    }

    if (this.intersection && nearEntities.length > 1) {
      for (let i=0; i<nearEntities.length; i++) {
        for (let j=i+1; j<nearEntities.length; j++) {
          const ints = this._getIntersections(nearEntities[i], nearEntities[j]);
          for (let k = 0; k < ints.length; k++) {
            allSnaps.push({ point: ints[k], type: 'intersection' });
          }
        }
      }
    }

    const wx = worldPos.x;
    const wy = worldPos.y;
    for (let i = 0; i < allSnaps.length; i++) {
      const s = allSnaps[i];
      const dx = wx - s.point.x;
      const dy = wy - s.point.y;
      const dSq = dx * dx + dy * dy;
      if (dSq <= maxDistSq) {
        const p = SNAP_PRIORITY[s.type] || 99;
        if (p < bestPriority) {
          bestPriority = p;
          bestDistSq = dSq;
          best = s;
        } else if (p === bestPriority && dSq < bestDistSq) {
          bestDistSq = dSq;
          best = s;
        }
      }
    }

    return best;
  }

  _getIntersections(e1, e2) {
    const ints = [];
    const isE1Arc = (e1.type === 'CIRCLE' || e1.type === 'ARC');
    const isE2Arc = (e2.type === 'CIRCLE' || e2.type === 'ARC');

    if (isE1Arc && isE2Arc) {
      return this._circleCircleIntersect(e1, e2);
    }
    if (isE1Arc && !isE2Arc) {
      const segs = this._getSegments(e2);
      for (let i = 0; i < segs.length; i++) {
        const res = this._lineArcIntersect(segs[i][0], segs[i][1], e1);
        if (res.length) ints.push(...res);
      }
      return ints;
    }
    if (!isE1Arc && isE2Arc) {
      const segs = this._getSegments(e1);
      for (let i = 0; i < segs.length; i++) {
        const res = this._lineArcIntersect(segs[i][0], segs[i][1], e2);
        if (res.length) ints.push(...res);
      }
      return ints;
    }

    const pts1 = this._getSegments(e1);
    const pts2 = this._getSegments(e2);
    for (let i = 0; i < pts1.length; i++) {
      const s1 = pts1[i];
      for (let j = 0; j < pts2.length; j++) {
        const s2 = pts2[j];
        const int = this._lineIntersect(s1[0], s1[1], s2[0], s2[1]);
        if (int) ints.push(int);
      }
    }
    return ints;
  }

  _lineArcIntersect(p1, p2, arc) {
    const ints = [];
    const center = (arc.center instanceof Vec2) ? arc.center : new Vec2(arc.center.x, arc.center.y);
    const r = arc.radius;
    const dx = p2.x - p1.x;
    const dy = p2.y - p1.y;
    const fx = p1.x - center.x;
    const fy = p1.y - center.y;

    const a = dx * dx + dy * dy;
    const b = 2 * (fx * dx + fy * dy);
    const c = fx * fx + fy * fy - r * r;

    if (a === 0) return ints;
    const discriminant = b * b - 4 * a * c;
    if (discriminant < 0) return ints;

    const sqrtDisc = Math.sqrt(discriminant);
    const t1 = (-b - sqrtDisc) / (2 * a);
    const t2 = (-b + sqrtDisc) / (2 * a);

    const checkPoint = (t) => {
      if (t >= -1e-7 && t <= 1 + 1e-7) {
        const pt = new Vec2(p1.x + t * dx, p1.y + t * dy);
        if (arc.type === 'ARC') {
          let ang = Math.atan2(pt.y - center.y, pt.x - center.x);
          if (ang < 0) ang += Math.PI * 2;
          let s = (arc.startAngle || 0) % (Math.PI * 2);
          if (s < 0) s += Math.PI * 2;
          let e = (arc.endAngle || 0) % (Math.PI * 2);
          if (e < 0) e += Math.PI * 2;
          const inRange = (s <= e) ? (ang >= s - 1e-4 && ang <= e + 1e-4) : (ang >= s - 1e-4 || ang <= e + 1e-4);
          if (inRange) ints.push(pt);
        } else {
          ints.push(pt);
        }
      }
    };

    checkPoint(t1);
    if (Math.abs(t1 - t2) > 1e-6) {
      checkPoint(t2);
    }
    return ints;
  }

  _circleCircleIntersect(c1, c2) {
    const ints = [];
    const center1 = (c1.center instanceof Vec2) ? c1.center : new Vec2(c1.center.x, c1.center.y);
    const center2 = (c2.center instanceof Vec2) ? c2.center : new Vec2(c2.center.x, c2.center.y);
    const d = center1.dist(center2);
    if (d < 1e-6 || d > c1.radius + c2.radius || d < Math.abs(c1.radius - c2.radius)) {
      return ints;
    }
    const a = (c1.radius * c1.radius - c2.radius * c2.radius + d * d) / (2 * d);
    const h = Math.sqrt(Math.max(0, c1.radius * c1.radius - a * a));
    const p2 = center1.add(center2.sub(center1).mul(a / d));
    const n = new Vec2(-(center2.y - center1.y) * (h / d), (center2.x - center1.x) * (h / d));

    const checkArc = (pt, arc, center) => {
      if (arc.type !== 'ARC') return true;
      let ang = Math.atan2(pt.y - center.y, pt.x - center.x);
      if (ang < 0) ang += Math.PI * 2;
      let s = (arc.startAngle || 0) % (Math.PI * 2);
      if (s < 0) s += Math.PI * 2;
      let e = (arc.endAngle || 0) % (Math.PI * 2);
      if (e < 0) e += Math.PI * 2;
      return (s <= e) ? (ang >= s - 1e-4 && ang <= e + 1e-4) : (ang >= s - 1e-4 || ang <= e + 1e-4);
    };

    const ptA = p2.add(n);
    const ptB = p2.sub(n);
    if (checkArc(ptA, c1, center1) && checkArc(ptA, c2, center2)) ints.push(ptA);
    if (h > 1e-4 && checkArc(ptB, c1, center1) && checkArc(ptB, c2, center2)) ints.push(ptB);
    return ints;
  }

  _getSegments(e) {
    if (!e) return [];
    if (e.type === 'LINE') return [[e.p1, e.p2]];
    if (e.type === 'POLYLINE' || e.type === 'POLYGON') {
      const segs = [];
      const pts = e.type === 'POLYLINE' ? e.points : e.getPoints();
      if (!pts || pts.length === 0) return [];
      const count = (e.type === 'POLYLINE' && !e.closed) ? pts.length - 1 : pts.length;
      for(let i=0; i<count; i++) segs.push([pts[i], pts[(i+1)%pts.length]]);
      return segs;
    }
    if (e.type === 'RECTANGLE') {
      return [
        [e.p1, new Vec2(e.p2.x, e.p1.y)],
        [new Vec2(e.p2.x, e.p1.y), e.p2],
        [e.p2, new Vec2(e.p1.x, e.p2.y)],
        [new Vec2(e.p1.x, e.p2.y), e.p1]
      ];
    }
    if (e.type === 'PRESENTATION_SHAPE' || (e.shapeType && typeof e.getCorners === 'function')) {
      const corners = typeof e.getCorners === 'function' ? e.getCorners() : null;
      if (corners && corners.length >= 3) {
        const segs = [];
        for (let i = 0; i < corners.length; i++) {
          segs.push([corners[i], corners[(i + 1) % corners.length]]);
        }
        return segs;
      }
    }
    if (e.type === 'CIRCLE' || e.type === 'ARC') {
      const segs = [];
      const steps = 12; // Fast 30-degree approximation
      let start = 0, end = Math.PI*2;
      if (e.type === 'ARC') {
        start = e.startAngle;
        end = e.endAngle;
        if (end < start) end += Math.PI*2;
      }
      const step = (end - start) / steps;
      let lastPt = new Vec2(e.center.x + e.radius*Math.cos(start), e.center.y + e.radius*Math.sin(start));
      for(let i=1; i<=steps; i++) {
        const ang = start + i*step;
        const pt = new Vec2(e.center.x + e.radius*Math.cos(ang), e.center.y + e.radius*Math.sin(ang));
        segs.push([lastPt, pt]);
        lastPt = pt;
      }
      return segs;
    }
    if (e.type === 'SPLINE') {
      const curve = typeof e.getCurvePoints === 'function' ? e.getCurvePoints(8) : (e.points || []);
      if (!curve || curve.length < 2) return [];
      const segs = [];
      for (let i = 0; i < curve.length - 1; i++) {
        segs.push([curve[i], curve[i + 1]]);
      }
      return segs;
    }
    if (e.type === 'ELLIPSE' && e.center) {
      const rx = e.rx || e.radiusX || 10;
      const ry = e.ry || e.radiusY || 5;
      const rot = e.rotation || 0;
      const segs = [];
      const steps = 16;
      let lastPt = new Vec2(
        e.center.x + rx * Math.cos(0) * Math.cos(rot) - ry * Math.sin(0) * Math.sin(rot),
        e.center.y + rx * Math.cos(0) * Math.sin(rot) + ry * Math.sin(0) * Math.cos(rot)
      );
      for (let i = 1; i <= steps; i++) {
        const a = (Math.PI * 2 * i) / steps;
        const pt = new Vec2(
          e.center.x + rx * Math.cos(a) * Math.cos(rot) - ry * Math.sin(a) * Math.sin(rot),
          e.center.y + rx * Math.cos(a) * Math.sin(rot) + ry * Math.sin(a) * Math.cos(rot)
        );
        segs.push([lastPt, pt]);
        lastPt = pt;
      }
      return segs;
    }
    if (e.type === 'XLINE' || (e.basePoint && e.direction)) {
      const base = (e.basePoint instanceof Vec2) ? e.basePoint : new Vec2(e.basePoint.x, e.basePoint.y);
      const dir = (e.direction instanceof Vec2) ? e.direction.normalize() : new Vec2(e.direction.x, e.direction.y).normalize();
      const span = 10000000; // 10,000 meters in mm
      return [[base.sub(dir.mul(span)), base.add(dir.mul(span))]];
    }
    if (e.type === 'WALL') {
      if (!e.p1 || !e.p2) return [];
      const p1 = (e.p1 instanceof Vec2) ? e.p1 : new Vec2(e.p1.x, e.p1.y);
      const p2 = (e.p2 instanceof Vec2) ? e.p2 : new Vec2(e.p2.x, e.p2.y);
      const len = p1.dist(p2);
      if (len < 1e-4) return [[p1, p2]];
      const dir = p2.sub(p1).normalize();
      const thick = (typeof e.thickness === 'number' ? e.thickness : parseFloat(e.thickness)) || 200;
      const norm = new Vec2(-dir.y, dir.x).mul(thick / 2);
      const c1 = p1.add(norm), c2 = p2.add(norm);
      const c3 = p1.sub(norm), c4 = p2.sub(norm);
      return [
        [p1, p2], // Centerline
        [c1, c2], // Exterior / Left face edge
        [c3, c4], // Interior / Right face edge
        [c1, c3], // Start endcap
        [c2, c4]  // End endcap
      ];
    }
    if (e.type === 'BEAM') {
      const segs = [];
      if (e.p1 && e.p2) segs.push([e.p1, e.p2]);
      const corners = (typeof e.getPolygonCorners === 'function') ? e.getPolygonCorners() : [];
      if (corners.length === 4) {
        for (let i = 0; i < 4; i++) segs.push([corners[i], corners[(i + 1) % 4]]);
      }
      return segs;
    }
    if (e.type === 'DUCT') {
      const segs = [];
      if (e.p1 && e.p2) segs.push([e.p1, e.p2]);
      const corners = (typeof e.getPolygonCorners === 'function') ? e.getPolygonCorners() : [];
      if (corners.length === 4) {
        for (let i = 0; i < 4; i++) segs.push([corners[i], corners[(i + 1) % 4]]);
      }
      return segs;
    }
    if (e.type === 'PIPE') {
      if (!e.p1 || !e.p2) return [];
      const segs = [[e.p1, e.p2]];
      const d = e.p2.sub(e.p1);
      const len = d.len();
      if (len > 1e-4) {
        const n = new Vec2(-d.y / len, d.x / len);
        const r = (e.dn || 100) / 2;
        segs.push([e.p1.add(n.mul(r)), e.p2.add(n.mul(r))]);
        segs.push([e.p1.sub(n.mul(r)), e.p2.sub(n.mul(r))]);
      }
      return segs;
    }
    if (e.type === 'PIPE_FITTING') {
      if (!e.position) return [];
      const pos = e.position;
      const r = Math.max(50, (e.inletDn || 100) * 1.5);
      const rot = e.rotation || 0;
      const u = new Vec2(Math.cos(rot), Math.sin(rot));
      const v = new Vec2(-Math.sin(rot), Math.cos(rot));
      return [[pos.sub(u.mul(r)), pos.add(u.mul(r))], [pos.sub(v.mul(r)), pos.add(v.mul(r))]];
    }
    if (e.type === 'TRUSS') {
      if (!e.p1 || !e.p2) return [];
      const segs = [[e.p1, e.p2]];
      const span = e.p1.dist(e.p2);
      const rise = (span / 2) * Math.tan((e.pitchAngle || 25) * Math.PI / 180);
      const mid = e.p1.add(e.p2).mul(0.5);
      const apex = new Vec2(mid.x, mid.y + rise);
      const uLeft = e.p1.sub(apex).normalize();
      const uRight = e.p2.sub(apex).normalize();
      const oh = e.overhang || 600;
      const eaveLeft = e.p1.add(uLeft.mul(oh));
      const eaveRight = e.p2.add(uRight.mul(oh));
      segs.push([eaveLeft, apex], [apex, eaveRight]);
      segs.push([apex, mid]);

      const n = Math.max(2, Math.floor((e.divisions || 6) / 2));
      for (let i = 1; i < n; i++) {
        const t = i / n;
        const botL = e.p1.add(mid.sub(e.p1).mul(t));
        const topL = e.p1.add(apex.sub(e.p1).mul(t));
        const botR = e.p2.add(mid.sub(e.p2).mul(t));
        const topR = e.p2.add(apex.sub(e.p2).mul(t));
        segs.push([topL, botL], [botL, apex], [topR, botR], [botR, apex]);
      }
      return segs;
    }
    if (e.type === 'ROOF') {
      const segs = [];
      const eave = (typeof e.getEavePolygon === 'function') ? e.getEavePolygon() : (e.boundary || []);
      if (eave.length >= 3) {
        for (let i = 0; i < eave.length; i++) segs.push([eave[i], eave[(i + 1) % eave.length]]);
      }
      const skeleton = (typeof e.getRoofSkeleton === 'function') ? e.getRoofSkeleton() : [];
      skeleton.forEach(s => {
        if (s && s.p1 && s.p2) segs.push([s.p1, s.p2]);
      });
      return segs;
    }
    if (e.type === 'CEILING') {
      const segs = [];
      if (e.boundary && e.boundary.length >= 3) {
        for (let i = 0; i < e.boundary.length; i++) segs.push([e.boundary[i], e.boundary[(i + 1) % e.boundary.length]]);
      }
      return segs;
    }
    if (e.type === 'FOOTING') {
      const segs = [];
      const center = e.center || new Vec2(0, 0);
      if (e.footingType === 'mat' && e.boundaryPoints && e.boundaryPoints.length >= 3) {
        for (let i = 0; i < e.boundaryPoints.length; i++) segs.push([e.boundaryPoints[i], e.boundaryPoints[(i + 1) % e.boundaryPoints.length]]);
      } else if (e.footingType === 'wall_footing' && e.p1 && e.p2) {
        segs.push([e.p1, e.p2]);
      } else {
        const hl = (e.length || 1500) / 2;
        const hw = (e.width || 1500) / 2;
        const c0 = new Vec2(center.x - hl, center.y - hw);
        const c1 = new Vec2(center.x + hl, center.y - hw);
        const c2 = new Vec2(center.x + hl, center.y + hw);
        const c3 = new Vec2(center.x - hl, center.y + hw);
        segs.push([c0, c1], [c1, c2], [c2, c3], [c3, c0]);
      }
      return segs;
    }
    if (e.type === 'PANEL_BOARD') {
      if (!e.position) return [];
      const pos = e.position;
      const rot = e.rotation || 0;
      const hw = (e.width || 450) / 2;
      const hd = (e.depth || 120) / 2;
      const u = new Vec2(Math.cos(rot), Math.sin(rot));
      const v = new Vec2(-Math.sin(rot), Math.cos(rot));
      const c0 = pos.sub(u.mul(hw)).sub(v.mul(hd));
      const c1 = pos.add(u.mul(hw)).sub(v.mul(hd));
      const c2 = pos.add(u.mul(hw)).add(v.mul(hd));
      const c3 = pos.sub(u.mul(hw)).add(v.mul(hd));
      return [[c0, c1], [c1, c2], [c2, c3], [c3, c0]];
    }
    if (e.type === 'WIRING_CIRCUIT') {
      const segs = [];
      if (Array.isArray(e.points) && e.points.length >= 2) {
        for (let i = 0; i < e.points.length - 1; i++) segs.push([e.points[i], e.points[i + 1]]);
      }
      return segs;
    }
    if (e.type === 'ELECTRICAL_DEVICE' || e.type === 'ELECTRICAL') {
      if (!e.position) return [];
      const pos = e.position;
      const r = 150;
      return [[new Vec2(pos.x - r, pos.y), new Vec2(pos.x + r, pos.y)], [new Vec2(pos.x, pos.y - r), new Vec2(pos.x, pos.y + r)]];
    }
    if (e.type === 'SPRINKLER_LAYOUT') {
      const segs = [];
      if (e.boundary && e.boundary.length >= 3) {
        for (let i = 0; i < e.boundary.length; i++) segs.push([e.boundary[i], e.boundary[(i + 1) % e.boundary.length]]);
      }
      return segs;
    }
    if (e.type === 'STAIR') {
      if (!e.p1) return [];
      const segs = [];
      const W = e.width || 1000;
      const G = e.treadDepth || 280;
      const Ld = e.landingDepth || 1000;
      const Sw = e.wellWidth || 150;
      const stairType = e.stairType || 'straight';

      if (stairType === 'straight') {
        const N = e.stepCount || 16;
        const totalLen = N * G;
        segs.push([e.localToWorld(0, 0), e.localToWorld(totalLen, 0)]);
        segs.push([e.localToWorld(0, W), e.localToWorld(totalLen, W)]);
        segs.push([e.localToWorld(0, 0), e.localToWorld(0, W)]);
        segs.push([e.localToWorld(totalLen, 0), e.localToWorld(totalLen, W)]);
        for (let k = 1; k < N; k++) {
          segs.push([e.localToWorld(k * G, 0), e.localToWorld(k * G, W)]);
        }
      } else if (stairType === 'l_shape') {
        const N1 = e.flight1Steps || 8;
        const N2 = e.flight2Steps || 8;
        const len1 = N1 * G;
        const len2 = N2 * G;
        const isLeft = e.turnDirection === 'left';
        segs.push([e.localToWorld(0, 0), e.localToWorld(len1 + Ld, 0)]);
        segs.push([e.localToWorld(0, W), e.localToWorld(len1, W)]);
        for (let k = 1; k <= N1; k++) {
          segs.push([e.localToWorld(k * G, 0), e.localToWorld(k * G, W)]);
        }
        for (let j = 1; j <= N2; j++) {
          const y = isLeft ? (W + j * G) : -(j * G);
          segs.push([e.localToWorld(len1, y), e.localToWorld(len1 + Ld, y)]);
        }
      } else if (stairType === 'u_shape') {
        const N1 = e.flight1Steps || 8;
        const N2 = e.flight2Steps || 8;
        const len1 = N1 * G;
        const totalW = (W * 2) + Sw;
        segs.push([e.localToWorld(0, 0), e.localToWorld(len1 + Ld, 0)]);
        segs.push([e.localToWorld(len1 + Ld, 0), e.localToWorld(len1 + Ld, totalW)]);
        for (let k = 1; k <= N1; k++) {
          segs.push([e.localToWorld(k * G, 0), e.localToWorld(k * G, W)]);
        }
        for (let j = 1; j <= N2; j++) {
          const x = len1 - (j * G);
          if (x >= 0) segs.push([e.localToWorld(x, W + Sw), e.localToWorld(x, totalW)]);
        }
      }
      return segs;
    }
    if (e.type === 'GRIDLINE' || e.type === 'FLOOR_LEVEL_TAG' || e.type === 'FLOOR_LEVEL' || e.type === 'SECTION_LINE' || e.type === 'SECTION') {
      if (e.p1 && e.p2) {
        const p1 = (e.p1 instanceof Vec2) ? e.p1 : new Vec2(e.p1.x, e.p1.y);
        const p2 = (e.p2 instanceof Vec2) ? e.p2 : new Vec2(e.p2.x, e.p2.y);
        return [[p1, p2]];
      }
      return [];
    }
    if (e.type === 'COLUMN') {
      if (!e.center) return [];
      const segs = [];
      const center = e.center || new Vec2(0, 0);
      const rot = e.rotation || 0;
      const u = new Vec2(Math.cos(rot), Math.sin(rot));
      const v = new Vec2(-Math.sin(rot), Math.cos(rot));
      const hw = (e.width || 400) / 2;
      const hd = (e.depth || 400) / 2;
      const c0 = center.sub(u.mul(hw)).sub(v.mul(hd));
      const c1 = center.add(u.mul(hw)).sub(v.mul(hd));
      const c2 = center.add(u.mul(hw)).add(v.mul(hd));
      const c3 = center.sub(u.mul(hw)).add(v.mul(hd));
      segs.push([c0, c1], [c1, c2], [c2, c3], [c3, c0]);
      return segs;
    }
    if (e.type === 'INSERT') {
      const subEnts = (typeof e.getTransformedEntities === 'function') ? e.getTransformedEntities() : [];
      const segs = [];
      for (let i = 0; i < subEnts.length; i++) {
        const sub = subEnts[i];
        if (!sub || sub.type === 'WIPEOUT' || sub.visible === false) continue;
        const subSegs = this._getSegments(sub);
        if (subSegs && subSegs.length > 0) {
          segs.push(...subSegs);
        }
      }
      return segs;
    }
    return [];
  }

  _lineIntersect(p1, p2, p3, p4) {
    const denom = (p4.y - p3.y)*(p2.x - p1.x) - (p4.x - p3.x)*(p2.y - p1.y);
    if (denom === 0) return null;
    const ua = ((p4.x - p3.x)*(p1.y - p3.y) - (p4.y - p3.y)*(p1.x - p3.x)) / denom;
    const ub = ((p2.x - p1.x)*(p1.y - p3.y) - (p2.y - p1.y)*(p1.x - p3.x)) / denom;
    if (ua >= 0 && ua <= 1 && ub >= 0 && ub <= 1) {
      return new Vec2(p1.x + ua*(p2.x - p1.x), p1.y + ua*(p2.y - p1.y));
    }
    return null;
  }

  // Helper: nearest point on a finite line segment (p1 -> p2) from nearPoint
  _nearestOnSegment(p1, p2, nearPoint) {
    const dx = p2.x - p1.x, dy = p2.y - p1.y;
    const l2 = dx*dx + dy*dy;
    if (l2 < 1e-10) return p1;
    let t = ((nearPoint.x - p1.x)*dx + (nearPoint.y - p1.y)*dy) / l2;
    t = Math.max(0, Math.min(1, t));
    return new Vec2(p1.x + t*dx, p1.y + t*dy);
  }

  // Helper: perpendicular projection on an infinite line (p1 -> p2) from refPt
  _perpendicularOnLine(p1, p2, refPt) {
    const dx = p2.x - p1.x, dy = p2.y - p1.y;
    const l2 = dx*dx + dy*dy;
    if (l2 < 1e-10) return p1;
    const t = ((refPt.x - p1.x)*dx + (refPt.y - p1.y)*dy) / l2;
    return new Vec2(p1.x + t*dx, p1.y + t*dy);
  }

  getEntitySnaps(entity, nearPoint, refPt=null, allEntities=null) {
    const snaps=[];
    switch(entity.type) {
      case 'LINE':
        if(this.endpoint) { snaps.push({point:entity.p1,type:'endpoint'},{point:entity.p2,type:'endpoint'}); }
        if(this.midpoint) { snaps.push({point:entity.p1.midpoint(entity.p2),type:'midpoint'}); }
        if(this.nearest) {
          snaps.push({point: this._nearestOnSegment(entity.p1, entity.p2, nearPoint), type:'nearest'});
        }
        if(this.perpendicular && refPt) {
          snaps.push({point: this._perpendicularOnLine(entity.p1, entity.p2, refPt), type:'perpendicular'});
        }
        break;

      case 'WALL': {
        const p1 = (entity.p1 instanceof Vec2) ? entity.p1 : new Vec2(entity.p1.x, entity.p1.y);
        const p2 = (entity.p2 instanceof Vec2) ? entity.p2 : new Vec2(entity.p2.x, entity.p2.y);
        const len = p1.dist(p2);
        const thick = (typeof entity.thickness === 'number' ? entity.thickness : parseFloat(entity.thickness)) || 200;
        
        // 1. Wall Centerline Snapping
        if (this.endpoint) {
          snaps.push({ point: p1, type: 'endpoint' });
          snaps.push({ point: p2, type: 'endpoint' });
        }
        if (this.midpoint) {
          snaps.push({ point: p1.midpoint(p2), type: 'midpoint' });
        }
        if (this.nearest) {
          snaps.push({ point: this._nearestOnSegment(p1, p2, nearPoint), type: 'nearest' });
        }
        if (this.perpendicular && refPt) {
          snaps.push({ point: this._perpendicularOnLine(p1, p2, refPt), type: 'perpendicular' });
        }

        // 2. Wall Outer & Inner Face Edges and Corner Miters (for perfect Room, Floor & Dimension Snapping)
        if (len > 1e-4) {
          const dir = p2.sub(p1).normalize();
          const norm = new Vec2(-dir.y, dir.x).mul(thick / 2);
          const c1 = p1.add(norm), c2 = p2.add(norm);
          const c3 = p1.sub(norm), c4 = p2.sub(norm);

          if (this.endpoint || this.allCorners) {
            snaps.push({ point: c1, type: 'endpoint' });
            snaps.push({ point: c2, type: 'endpoint' });
            snaps.push({ point: c3, type: 'endpoint' });
            snaps.push({ point: c4, type: 'endpoint' });
          }
          if (this.midpoint) {
            snaps.push({ point: c1.midpoint(c2), type: 'midpoint' });
            snaps.push({ point: c3.midpoint(c4), type: 'midpoint' });
            snaps.push({ point: c1.midpoint(c3), type: 'midpoint' });
            snaps.push({ point: c2.midpoint(c4), type: 'midpoint' });
          }
          if (this.nearest) {
            snaps.push({ point: this._nearestOnSegment(c1, c2, nearPoint), type: 'nearest' });
            snaps.push({ point: this._nearestOnSegment(c3, c4, nearPoint), type: 'nearest' });
          }
          if (this.perpendicular && refPt) {
            snaps.push({ point: this._perpendicularOnLine(c1, c2, refPt), type: 'perpendicular' });
            snaps.push({ point: this._perpendicularOnLine(c3, c4, refPt), type: 'perpendicular' });
          }

          // True Exterior & Interior Wall Miter Junction Corners
          if (typeof entity.getMiterCorners === 'function') {
            const miterCorners = entity.getMiterCorners(allEntities || this._currentEntities);
            if (Array.isArray(miterCorners) && miterCorners.length > 0) {
              miterCorners.forEach(pt => {
                if (this.endpoint || this.allCorners) snaps.push({ point: pt, type: 'endpoint' });
                if (this.intersection) snaps.push({ point: pt, type: 'intersection' });
              });
            }
          }
        }
        break;
      }

      case 'POLYLINE':
        if(this.endpoint && entity.points) entity.points.forEach(p=>snaps.push({point:p,type:'endpoint'}));
        if(this.midpoint && entity.points && entity.points.length >= 2) {
          const count = entity.closed ? entity.points.length : entity.points.length - 1;
          for(let i=0; i<count; i++)
            snaps.push({point:entity.points[i].midpoint(entity.points[(i+1)%entity.points.length]), type:'midpoint'});
        }
        if(this.center && entity.closed && entity.points && entity.points.length >= 3) {
          let cx = 0, cy = 0;
          for (let i = 0; i < entity.points.length; i++) {
            cx += entity.points[i].x;
            cy += entity.points[i].y;
          }
          snaps.push({ point: new Vec2(cx / entity.points.length, cy / entity.points.length), type: 'center' });
        }
        if(this.nearest && entity.points) {
          // Find nearest point across all segments
          let bestSeg=null, bestD=Infinity;
          const pts = entity.points;
          const closed = entity.closed;
          const count = closed ? pts.length : pts.length - 1;
          for(let i=0;i<count;i++) {
            const a=pts[i], b=pts[(i+1)%pts.length];
            const p=this._nearestOnSegment(a,b,nearPoint);
            const d=nearPoint.dist(p);
            if(d<bestD) { bestD=d; bestSeg=p; }
          }
          if(bestSeg) snaps.push({point:bestSeg, type:'nearest'});
        }
        if(this.perpendicular && refPt && entity.points) {
          let bestPt=null, bestD=Infinity;
          const pts = entity.points;
          const closed = entity.closed;
          const count = closed ? pts.length : pts.length - 1;
          for(let i=0;i<count;i++) {
            const p=this._perpendicularOnLine(pts[i],pts[(i+1)%pts.length],refPt);
            const d=nearPoint.dist(p);
            if(d<bestD) { bestD=d; bestPt=p; }
          }
          if(bestPt) snaps.push({point:bestPt, type:'perpendicular'});
        }
        break;

      case 'RECTANGLE': {
        const p1 = (entity.p1 instanceof Vec2) ? entity.p1 : new Vec2(entity.p1.x, entity.p1.y);
        const p2 = (entity.p2 instanceof Vec2) ? entity.p2 : new Vec2(entity.p2.x, entity.p2.y);
        const pts = [p1, new Vec2(p2.x, p1.y), p2, new Vec2(p1.x, p2.y)];
        if (this.endpoint) pts.forEach(p => snaps.push({ point: p, type: 'endpoint' }));
        if (this.center) {
          snaps.push({ point: new Vec2((p1.x + p2.x) / 2, (p1.y + p2.y) / 2), type: 'center' });
        }
        if (this.midpoint) {
          for (let i = 0; i < 4; i++) snaps.push({ point: pts[i].midpoint(pts[(i + 1) % 4]), type: 'midpoint' });
        }
        if (this.nearest) {
          // Find nearest point across all 4 edges
          let bestEdge = null, bestD = Infinity;
          for (let i = 0; i < 4; i++) {
            const a = pts[i], b = pts[(i + 1) % 4];
            const p = this._nearestOnSegment(a, b, nearPoint);
            const d = nearPoint.dist(p);
            if (d < bestD) { bestD = d; bestEdge = p; }
          }
          if (bestEdge) snaps.push({ point: bestEdge, type: 'nearest' });
        }
        if (this.perpendicular && refPt) {
          let bestPt = null, bestD = Infinity;
          for (let i = 0; i < 4; i++) {
            const p = this._perpendicularOnLine(pts[i], pts[(i + 1) % 4], refPt);
            const d = nearPoint.dist(p);
            if (d < bestD) { bestD = d; bestPt = p; }
          }
          if (bestPt) snaps.push({ point: bestPt, type: 'perpendicular' });
        }
        if (this.tangent && refPt) {
          for (let i = 0; i < 4; i++) {
            const m = pts[i].midpoint(pts[(i + 1) % 4]);
            snaps.push({ point: m, type: 'tangent' });
          }
        }
        break;
      }

      case 'PRESENTATION_SHAPE': {
        const pts = typeof entity.getCorners === 'function' ? entity.getCorners() : null;
        if (pts && pts.length >= 3) {
          if (this.endpoint) pts.forEach(p => snaps.push({ point: p, type: 'endpoint' }));
          if (this.center) {
            let cx = 0, cy = 0;
            for (let i = 0; i < pts.length; i++) { cx += pts[i].x; cy += pts[i].y; }
            snaps.push({ point: new Vec2(cx / pts.length, cy / pts.length), type: 'center' });
          }
          if (this.midpoint) {
            for (let i = 0; i < pts.length; i++) snaps.push({ point: pts[i].midpoint(pts[(i + 1) % pts.length]), type: 'midpoint' });
          }
          if (this.nearest) {
            let bestEdge = null, bestD = Infinity;
            for (let i = 0; i < pts.length; i++) {
              const a = pts[i], b = pts[(i + 1) % pts.length];
              const p = this._nearestOnSegment(a, b, nearPoint);
              const d = nearPoint.dist(p);
              if (d < bestD) { bestD = d; bestEdge = p; }
            }
            if (bestEdge) snaps.push({ point: bestEdge, type: 'nearest' });
          }
          if (this.perpendicular && refPt) {
            let bestPt = null, bestD = Infinity;
            for (let i = 0; i < pts.length; i++) {
              const p = this._perpendicularOnLine(pts[i], pts[(i + 1) % pts.length], refPt);
              const d = nearPoint.dist(p);
              if (d < bestD) { bestD = d; bestPt = p; }
            }
            if (bestPt) snaps.push({ point: bestPt, type: 'perpendicular' });
          }
        }
        break;
      }

      case 'CIRCLE':
        if (this.center) snaps.push({ point: entity.center, type: 'center' });
        if (this.endpoint) {
          [0, Math.PI / 2, Math.PI, Math.PI * 1.5].forEach(a => {
            snaps.push({ point: new Vec2(entity.center.x + entity.radius * Math.cos(a), entity.center.y + entity.radius * Math.sin(a)), type: 'quadrant' });
          });
        }
        if (this.midpoint) {
          [Math.PI / 4, 3 * Math.PI / 4, 5 * Math.PI / 4, 7 * Math.PI / 4].forEach(a => {
            snaps.push({ point: new Vec2(entity.center.x + entity.radius * Math.cos(a), entity.center.y + entity.radius * Math.sin(a)), type: 'midpoint' });
          });
        }
        if (this.nearest) {
          // Project cursor onto circumference
          const dir = nearPoint.sub(entity.center);
          const l = dir.len();
          if (l > 1e-10) {
            snaps.push({ point: entity.center.add(dir.mul(entity.radius / l)), type: 'nearest' });
          }
        }
        if (this.perpendicular && refPt) {
          const dir = refPt.sub(entity.center);
          const l = dir.len();
          if (l > 1e-10) {
            snaps.push({ point: entity.center.add(dir.mul(entity.radius / l)), type: 'perpendicular' });
            snaps.push({ point: entity.center.sub(dir.mul(entity.radius / l)), type: 'perpendicular' });
          }
        }
        if (this.tangent && refPt) {
          // Exact tangent points from refPt to circle
          const dist = refPt.dist(entity.center);
          if (dist > entity.radius + 1e-6) {
            const angle = Math.atan2(refPt.y - entity.center.y, refPt.x - entity.center.x);
            const halfAngle = Math.acos(Math.min(1, Math.max(-1, entity.radius / dist)));
            [-1, 1].forEach(sign => {
              const tanAngle = angle + sign * halfAngle;
              snaps.push({
                point: new Vec2(
                  entity.center.x + entity.radius * Math.cos(tanAngle),
                  entity.center.y + entity.radius * Math.sin(tanAngle)
                ),
                type: 'tangent'
              });
            });
          } else {
            const dir = nearPoint.sub(entity.center);
            const l = dir.len();
            if (l > 1e-10) snaps.push({ point: entity.center.add(dir.mul(entity.radius / l)), type: 'tangent' });
          }
        } else if (this.tangent && !refPt) {
          const dir = nearPoint.sub(entity.center);
          const l = dir.len();
          if (l > 1e-10) snaps.push({ point: entity.center.add(dir.mul(entity.radius / l)), type: 'tangent' });
        }
        break;

      case 'ARC': {
        if (this.center) snaps.push({ point: entity.center, type: 'center' });
        const sp = new Vec2(entity.center.x + entity.radius * Math.cos(entity.startAngle), entity.center.y + entity.radius * Math.sin(entity.startAngle));
        const ep = new Vec2(entity.center.x + entity.radius * Math.cos(entity.endAngle), entity.center.y + entity.radius * Math.sin(entity.endAngle));
        if (this.endpoint) {
          snaps.push({ point: sp, type: 'endpoint' });
          snaps.push({ point: ep, type: 'endpoint' });
        }
        let start = entity.startAngle, end = entity.endAngle;
        if (end < start) end += Math.PI * 2;

        if (this.midpoint) {
          const midAng = (start + end) / 2;
          snaps.push({
            point: new Vec2(entity.center.x + entity.radius * Math.cos(midAng), entity.center.y + entity.radius * Math.sin(midAng)),
            type: 'midpoint'
          });
        }
        [0, Math.PI / 2, Math.PI, Math.PI * 1.5, Math.PI * 2, Math.PI * 2.5].forEach(a => {
          let norm = a;
          while (norm < start) norm += Math.PI * 2;
          if (norm >= start && norm <= end) {
            snaps.push({
              point: new Vec2(entity.center.x + entity.radius * Math.cos(norm), entity.center.y + entity.radius * Math.sin(norm)),
              type: 'quadrant'
            });
          }
        });
        if (this.nearest) {
          // Project cursor angle onto circumference, clamped to arc span
          const dir = nearPoint.sub(entity.center);
          let ang = Math.atan2(dir.y, dir.x);
          let normAng = ang;
          while (normAng < start) normAng += Math.PI * 2;
          if (normAng > end) {
            const dStart = Math.abs(normAng - start);
            const dEnd = Math.abs(normAng - end);
            normAng = dStart < dEnd ? start : end;
          }
          snaps.push({
            point: new Vec2(entity.center.x + entity.radius * Math.cos(normAng), entity.center.y + entity.radius * Math.sin(normAng)),
            type: 'nearest'
          });
        }
        if (this.perpendicular && refPt) {
          const dir = refPt.sub(entity.center);
          const l = dir.len();
          if (l > 1e-10) {
            const ang1 = Math.atan2(dir.y, dir.x);
            const ang2 = ang1 + Math.PI;
            [ang1, ang2].forEach(ang => {
              let norm = ang;
              while (norm < start) norm += Math.PI * 2;
              if (norm <= end) {
                snaps.push({
                  point: new Vec2(entity.center.x + entity.radius * Math.cos(ang), entity.center.y + entity.radius * Math.sin(ang)),
                  type: 'perpendicular'
                });
              }
            });
          }
        }
        if (this.tangent && refPt) {
          const dist = refPt.dist(entity.center);
          if (dist > entity.radius + 1e-6) {
            const angle = Math.atan2(refPt.y - entity.center.y, refPt.x - entity.center.x);
            const halfAngle = Math.acos(Math.min(1, Math.max(-1, entity.radius / dist)));
            [-1, 1].forEach(sign => {
              const tanAngle = angle + sign * halfAngle;
              let norm = tanAngle;
              while (norm < start) norm += Math.PI * 2;
              if (norm <= end) {
                snaps.push({
                  point: new Vec2(entity.center.x + entity.radius * Math.cos(tanAngle), entity.center.y + entity.radius * Math.sin(tanAngle)),
                  type: 'tangent'
                });
              }
            });
          }
        }
        break;
      }

      case 'POLYGON': {
        if (this.center) snaps.push({ point: entity.center, type: 'center' });
        const polyPts = typeof entity.getPoints === 'function' ? entity.getPoints() : (entity.points || []);
        if (this.endpoint) polyPts.forEach(p => snaps.push({ point: p, type: 'endpoint' }));
        if (this.midpoint) {
          for (let i = 0; i < polyPts.length; i++) {
            snaps.push({ point: polyPts[i].midpoint(polyPts[(i + 1) % polyPts.length]), type: 'midpoint' });
          }
        }
        if (this.nearest) {
          const polyPts = entity.getPoints();
          let bestPt = null, bestD = Infinity;
          for (let i = 0; i < polyPts.length; i++) {
            const a = polyPts[i], b = polyPts[(i + 1) % polyPts.length];
            const p = this._nearestOnSegment(a, b, nearPoint);
            const d = nearPoint.dist(p);
            if (d < bestD) { bestD = d; bestPt = p; }
          }
          if (bestPt) snaps.push({ point: bestPt, type: 'nearest' });
        }
        if (this.perpendicular && refPt) {
          const polyPts = entity.getPoints();
          let bestPt = null, bestD = Infinity;
          for (let i = 0; i < polyPts.length; i++) {
            const p = this._perpendicularOnLine(polyPts[i], polyPts[(i + 1) % polyPts.length], refPt);
            const d = nearPoint.dist(p);
            if (d < bestD) { bestD = d; bestPt = p; }
          }
          if (bestPt) snaps.push({ point: bestPt, type: 'perpendicular' });
        }
        if (this.tangent && refPt) {
          for (let i = 0; i < polyPts.length; i++) {
            snaps.push({ point: polyPts[i].midpoint(polyPts[(i + 1) % polyPts.length]), type: 'tangent' });
          }
        }
        break;
      }

      case 'SPLINE': {
        const pts = entity.points || [];
        if (this.endpoint) {
          pts.forEach(p => snaps.push({ point: p, type: 'endpoint' }));
        }
        const curve = typeof entity.getCurvePoints === 'function' ? entity.getCurvePoints(16) : pts;
        if (this.midpoint && pts.length >= 2) {
          for (let i = 0; i < pts.length - 1; i++) {
            snaps.push({ point: pts[i].midpoint(pts[i + 1]), type: 'midpoint' });
          }
          if (curve.length >= 3) {
            const midIdx = Math.floor(curve.length / 2);
            snaps.push({ point: curve[midIdx], type: 'midpoint' });
          }
        }
        if (this.nearest && curve.length >= 2) {
          let bestPt = null, bestD = Infinity;
          for (let i = 0; i < curve.length - 1; i++) {
            const a = curve[i], b = curve[i + 1];
            const p = this._nearestOnSegment(a, b, nearPoint);
            const d = nearPoint.dist(p);
            if (d < bestD) { bestD = d; bestPt = p; }
          }
          if (bestPt) snaps.push({ point: bestPt, type: 'nearest' });
        }
        if (this.perpendicular && refPt && curve.length >= 2) {
          let bestPt = null, bestD = Infinity;
          for (let i = 0; i < curve.length - 1; i++) {
            const p = this._perpendicularOnLine(curve[i], curve[i + 1], refPt);
            const d = nearPoint.dist(p);
            if (d < bestD) { bestD = d; bestPt = p; }
          }
          if (bestPt) snaps.push({ point: bestPt, type: 'perpendicular' });
        }
        if (this.tangent && refPt && curve.length >= 2) {
          let bestPt = null, bestD = Infinity;
          for (let i = 0; i < curve.length - 1; i++) {
            const a = curve[i], b = curve[i + 1];
            const segDir = b.sub(a).normalize();
            const toRef = refPt.sub(a).normalize();
            const dot = Math.abs(segDir.dot(toRef));
            if (dot > 0.95) {
              const d = nearPoint.dist(a);
              if (d < bestD) { bestD = d; bestPt = a; }
            }
          }
          if (bestPt) snaps.push({ point: bestPt, type: 'tangent' });
        }
        break;
      }

      case 'ELLIPSE': {
        if (this.center) snaps.push({ point: entity.center, type: 'center' });
        const rx = entity.rx || entity.radiusX || 10;
        const ry = entity.ry || entity.radiusY || 5;
        const rot = entity.rotation || 0;
        if (this.endpoint) {
          [0, Math.PI / 2, Math.PI, Math.PI * 1.5].forEach(a => {
            snaps.push({
              point: new Vec2(
                entity.center.x + rx * Math.cos(a) * Math.cos(rot) - ry * Math.sin(a) * Math.sin(rot),
                entity.center.y + rx * Math.cos(a) * Math.sin(rot) + ry * Math.sin(a) * Math.cos(rot)
              ),
              type: 'quadrant'
            });
          });
        }
        if (this.midpoint) {
          [Math.PI / 4, 3 * Math.PI / 4, 5 * Math.PI / 4, 7 * Math.PI / 4].forEach(a => {
            snaps.push({
              point: new Vec2(
                entity.center.x + rx * Math.cos(a) * Math.cos(rot) - ry * Math.sin(a) * Math.sin(rot),
                entity.center.y + rx * Math.cos(a) * Math.sin(rot) + ry * Math.sin(a) * Math.cos(rot)
              ),
              type: 'midpoint'
            });
          });
        }
        if (this.nearest) {
          const segs = this._getSegments(entity);
          let bestPt = null, bestD = Infinity;
          for (let i = 0; i < segs.length; i++) {
            const p = this._nearestOnSegment(segs[i][0], segs[i][1], nearPoint);
            const d = nearPoint.dist(p);
            if (d < bestD) { bestD = d; bestPt = p; }
          }
          if (bestPt) snaps.push({ point: bestPt, type: 'nearest' });
        }
        if (this.tangent && refPt) {
          const segs = this._getSegments(entity);
          let bestPt = null, bestD = Infinity;
          for (let i = 0; i < segs.length; i++) {
            const a = segs[i][0], b = segs[i][1];
            const segDir = b.sub(a).normalize();
            const toRef = refPt.sub(a).normalize();
            if (Math.abs(segDir.dot(toRef)) > 0.92) {
              const d = nearPoint.dist(a);
              if (d < bestD) { bestD = d; bestPt = a; }
            }
          }
          if (bestPt) snaps.push({ point: bestPt, type: 'tangent' });
        }
        break;
      }

      case 'TEXT':
        if(this.endpoint) snaps.push({point:entity.position,type:'endpoint'});
        break;

      case 'DIMENSION': {
        if (entity.dimType === 'aligned' && entity.p1 && entity.p2) {
          const dx = entity.p2.x - entity.p1.x, dy = entity.p2.y - entity.p1.y;
          const l = Math.sqrt(dx * dx + dy * dy);
          if (l > 0) {
            const nx = -dy / l * entity.offset, ny = dx / l * entity.offset;
            const lp1 = new Vec2(entity.p1.x + nx, entity.p1.y + ny);
            const lp2 = new Vec2(entity.p2.x + nx, entity.p2.y + ny);
            const dir = new Vec2(dx / l, dy / l);

            if (this.endpoint) {
              snaps.push({ point: entity.p1, type: 'endpoint' });
              snaps.push({ point: entity.p2, type: 'endpoint' });
              snaps.push({ point: lp1, type: 'endpoint' });
              snaps.push({ point: lp2, type: 'endpoint' });
            }
            if (this.midpoint) {
              snaps.push({ point: lp1.midpoint(lp2), type: 'midpoint' });
              snaps.push({ point: entity.p1.midpoint(lp1), type: 'midpoint' });
              snaps.push({ point: entity.p2.midpoint(lp2), type: 'midpoint' });
            }
            if (this.nearest) {
              snaps.push({ point: this._nearestOnSegment(lp1, lp2, nearPoint), type: 'nearest' });
              snaps.push({ point: this._nearestOnSegment(entity.p1, lp1, nearPoint), type: 'nearest' });
              snaps.push({ point: this._nearestOnSegment(entity.p2, lp2, nearPoint), type: 'nearest' });
            }
            if (this.perpendicular && refPt) {
              snaps.push({ point: this._perpendicularOnLine(lp1, lp2, refPt), type: 'perpendicular' });
              snaps.push({ point: this._perpendicularOnLine(entity.p1, lp1, refPt), type: 'perpendicular' });
              snaps.push({ point: this._perpendicularOnLine(entity.p2, lp2, refPt), type: 'perpendicular' });
            }

            // SMART COLLINEAR EXTENSION SNAP
            const v = nearPoint.sub(lp1);
            const t = v.dot(dir);
            const projPt = lp1.add(dir.mul(t));
            snaps.push({
              point: projPt,
              type: 'dim_baseline',
              dimType: 'aligned',
              refEntity: entity,
              lp1: lp1,
              lp2: lp2,
              dir: dir,
              offset: entity.offset
            });
          }
        } else if (entity.dimType === 'linear' && entity.p1 && entity.p2) {
          let lp1, lp2;
          const isVert = entity.orientation === 'vertical';
          if (isVert) {
            const x = entity.p1.x + entity.offset;
            lp1 = new Vec2(x, entity.p1.y);
            lp2 = new Vec2(x, entity.p2.y);
          } else {
            const y = entity.p1.y + entity.offset;
            lp1 = new Vec2(entity.p1.x, y);
            lp2 = new Vec2(entity.p2.x, y);
          }
          if (this.endpoint) {
            snaps.push({ point: entity.p1, type: 'endpoint' });
            snaps.push({ point: entity.p2, type: 'endpoint' });
            snaps.push({ point: lp1, type: 'endpoint' });
            snaps.push({ point: lp2, type: 'endpoint' });
          }
          if (this.midpoint) {
            snaps.push({ point: lp1.midpoint(lp2), type: 'midpoint' });
            snaps.push({ point: entity.p1.midpoint(lp1), type: 'midpoint' });
            snaps.push({ point: entity.p2.midpoint(lp2), type: 'midpoint' });
          }
          if (this.nearest) {
            snaps.push({ point: this._nearestOnSegment(lp1, lp2, nearPoint), type: 'nearest' });
            snaps.push({ point: this._nearestOnSegment(entity.p1, lp1, nearPoint), type: 'nearest' });
            snaps.push({ point: this._nearestOnSegment(entity.p2, lp2, nearPoint), type: 'nearest' });
          }
          if (this.perpendicular && refPt) {
            snaps.push({ point: this._perpendicularOnLine(lp1, lp2, refPt), type: 'perpendicular' });
            snaps.push({ point: this._perpendicularOnLine(entity.p1, lp1, refPt), type: 'perpendicular' });
            snaps.push({ point: this._perpendicularOnLine(entity.p2, lp2, refPt), type: 'perpendicular' });
          }

          // SMART COLLINEAR EXTENSION SNAP
          if (isVert) {
            const xLine = entity.p1.x + entity.offset;
            const projPt = new Vec2(xLine, nearPoint.y);
            snaps.push({
              point: projPt,
              type: 'dim_baseline',
              dimType: 'linear',
              orientation: 'vertical',
              refEntity: entity,
              lp1: lp1,
              lp2: lp2,
              offset: entity.offset
            });
          } else {
            const yLine = entity.p1.y + entity.offset;
            const projPt = new Vec2(nearPoint.x, yLine);
            snaps.push({
              point: projPt,
              type: 'dim_baseline',
              dimType: 'linear',
              orientation: 'horizontal',
              refEntity: entity,
              lp1: lp1,
              lp2: lp2,
              offset: entity.offset
            });
          }
        } else if (entity.dimType === 'radius') {
          if (this.endpoint) {
            snaps.push({ point: entity.p1, type: 'center' });
            snaps.push({ point: entity.p2, type: 'endpoint' });
          }
          if (this.midpoint) snaps.push({ point: entity.p1.midpoint(entity.p2), type: 'midpoint' });
          if (this.nearest) snaps.push({ point: this._nearestOnSegment(entity.p1, entity.p2, nearPoint), type: 'nearest' });
        } else if (entity.dimType === 'diameter') {
          const pOpp = new Vec2(2 * entity.p1.x - entity.p2.x, 2 * entity.p1.y - entity.p2.y);
          if (this.endpoint) {
            snaps.push({ point: entity.p1, type: 'center' });
            snaps.push({ point: entity.p2, type: 'endpoint' });
            snaps.push({ point: pOpp, type: 'endpoint' });
          }
          if (this.midpoint) snaps.push({ point: entity.p1, type: 'midpoint' });
          if (this.nearest) snaps.push({ point: this._nearestOnSegment(entity.p2, pOpp, nearPoint), type: 'nearest' });
        }
        break;
      }

      case 'COLUMN': {
        if (!entity || !entity.center) break;
        const center = entity.center || new Vec2(0, 0);
        if (this.center) {
          snaps.push({ point: new Vec2(center.x, center.y), type: 'center' });
        }
        const rot = entity.rotation || 0;
        const u = new Vec2(Math.cos(rot), Math.sin(rot));
        const v = new Vec2(-Math.sin(rot), Math.cos(rot));
        if (entity.shape === 'circle') {
          const rad = (entity.width || 400) / 2;
          if (this.endpoint) {
            [u, v, u.mul(-1), v.mul(-1)].forEach(dir => {
              snaps.push({ point: center.add(dir.mul(rad)), type: 'quadrant' });
            });
          }
          if (this.nearest) {
            const dir = nearPoint.sub(center);
            const l = dir.len();
            if (l > 1e-6) snaps.push({ point: center.add(dir.mul(rad / l)), type: 'nearest' });
          }
        } else {
          const hw = (entity.width || 400) / 2;
          const hd = (entity.depth || 400) / 2;
          const c0 = center.sub(u.mul(hw)).sub(v.mul(hd));
          const c1 = center.add(u.mul(hw)).sub(v.mul(hd));
          const c2 = center.add(u.mul(hw)).add(v.mul(hd));
          const c3 = center.sub(u.mul(hw)).add(v.mul(hd));
          const corners = [c0, c1, c2, c3];
          if (this.endpoint) {
            corners.forEach(p => snaps.push({ point: p, type: 'endpoint' }));
          }
          if (this.midpoint) {
            snaps.push({ point: center.add(u.mul(hw)), type: 'midpoint' });
            snaps.push({ point: center.sub(u.mul(hw)), type: 'midpoint' });
            snaps.push({ point: center.add(v.mul(hd)), type: 'midpoint' });
            snaps.push({ point: center.sub(v.mul(hd)), type: 'midpoint' });
          }
          if (this.nearest) {
            for (let i = 0; i < 4; i++) {
              const a = corners[i], b = corners[(i + 1) % 4];
              snaps.push({ point: this._nearestOnSegment(a, b, nearPoint), type: 'nearest' });
            }
          }
          if (this.perpendicular && refPt) {
            for (let i = 0; i < 4; i++) {
              const a = corners[i], b = corners[(i + 1) % 4];
              snaps.push({ point: this._perpendicularOnLine(a, b, refPt), type: 'perpendicular' });
            }
          }
        }
        break;
      }

      case 'GRIDLINE': {
        if (!entity || !entity.p1 || !entity.p2) break;
        const p1 = (entity.p1 instanceof Vec2) ? entity.p1 : new Vec2(entity.p1.x, entity.p1.y);
        const p2 = (entity.p2 instanceof Vec2) ? entity.p2 : new Vec2(entity.p2.x, entity.p2.y);
        const gd = p2.sub(p1);
        const glen = gd.len();
        const gu = gd.normalize();
        const gr = entity.bubbleRadius || 350;

        // Bubble center endpoints (p1 / p2)
        if (this.endpoint || this.center) {
          snaps.push({ point: p1, type: this.center ? 'center' : 'endpoint' });
          snaps.push({ point: p2, type: this.center ? 'center' : 'endpoint' });
        }

        // Neck intersection points (where gridline meets bubble circumference)
        if (this.endpoint && glen > gr) {
          snaps.push({ point: p2.sub(gu.mul(gr)), type: 'endpoint' });
          snaps.push({ point: p1.add(gu.mul(gr)), type: 'endpoint' });
        }

        // Midpoint — datum line center
        if (this.midpoint) {
          snaps.push({ point: p1.midpoint(p2), type: 'midpoint' });
        }
        
        // Nearest snap along the full gridline
        if (this.nearest) {
          snaps.push({ point: this._nearestOnSegment(p1, p2, nearPoint), type: 'nearest' });
        }
        
        // Perpendicular snap to the gridline
        if (this.perpendicular && refPt) {
          snaps.push({ point: this._perpendicularOnLine(p1, p2, refPt), type: 'perpendicular' });
        }
        break;
      }

      case 'FLOOR_LEVEL_TAG':
      case 'FLOOR_LEVEL': {
        if (!entity || !entity.p1 || !entity.p2) break;
        const p1 = (entity.p1 instanceof Vec2) ? entity.p1 : new Vec2(entity.p1.x, entity.p1.y);
        const p2 = (entity.p2 instanceof Vec2) ? entity.p2 : new Vec2(entity.p2.x, entity.p2.y);
        const d = p2.sub(p1);
        const len = d.len();
        if (len < 1e-4) break;

        // 1. Datum baseline Endpoints (p1 and p2)
        if (this.endpoint) {
          snaps.push({ point: p1, type: 'endpoint' });
          snaps.push({ point: p2, type: 'endpoint' });
        }

        // 2. Head Centers (Target/Flag Bubble centers)
        if (this.center) {
          if (entity.headSide === 'left' || entity.headSide === 'both') {
            snaps.push({ point: p1, type: 'center' });
          }
          if (entity.headSide === 'right' || entity.headSide === 'both') {
            snaps.push({ point: p2, type: 'center' });
          }
        }

        // 3. Midpoint of the Level Datum Line
        if (this.midpoint) {
          snaps.push({ point: p1.midpoint(p2), type: 'midpoint' });
        }

        // 4. Nearest snap along the datum level line
        if (this.nearest) {
          snaps.push({ point: this._nearestOnSegment(p1, p2, nearPoint), type: 'nearest' });
        }

        // 5. Perpendicular projection from reference point to the datum line
        if (this.perpendicular && refPt) {
          snaps.push({ point: this._perpendicularOnLine(p1, p2, refPt), type: 'perpendicular' });
        }
        break;
      }

      case 'SECTION_LINE':
      case 'SECTION': {
        if (!entity || !entity.p1 || !entity.p2) break;
        const p1 = (entity.p1 instanceof Vec2) ? entity.p1 : new Vec2(entity.p1.x, entity.p1.y);
        const p2 = (entity.p2 instanceof Vec2) ? entity.p2 : new Vec2(entity.p2.x, entity.p2.y);
        const d = p2.sub(p1);
        const len = d.len();
        if (len < 1e-4) break;
        const u = d.normalize();
        const sign = entity.direction === 'forward' ? 1 : -1;
        const normal = new Vec2(-u.y * sign, u.x * sign);

        // 1. Cutting plane Endpoints (p1 and p2, and segment break ends if broken)
        if (this.endpoint) {
          snaps.push({ point: p1, type: 'endpoint' });
          snaps.push({ point: p2, type: 'endpoint' });

          if (entity.brokenLine) {
            const rWorld = (entity.paperHeadRadius || 6.0) * 10;
            const len1 = Math.max(50, (entity.startSegmentLength !== undefined && entity.startSegmentLength !== null ? entity.startSegmentLength : (entity.endSegmentLength || 2000)));
            const len2 = Math.max(50, (entity.endSegmentLength || 2000));
            if (len > len1 + len2 + rWorld * 2) {
              snaps.push({ point: p1.add(u.mul(rWorld + len1)), type: 'endpoint' });
              snaps.push({ point: p2.sub(u.mul(rWorld + len2)), type: 'endpoint' });
            }
          }
        }

        // 2. Section Head Bubble Centers (p1 and p2)
        if (this.center) {
          if (entity.headPlacement !== 'end') {
            snaps.push({ point: p1, type: 'center' });
          }
          if (entity.headPlacement !== 'start') {
            snaps.push({ point: p2, type: 'center' });
          }
        }

        // 3. Midpoint of the Section Cutting Plane Line
        if (this.midpoint) {
          snaps.push({ point: p1.midpoint(p2), type: 'midpoint' });
        }

        // 4. Direction Arrow Tips (Indicator Head Points)
        if (this.endpoint || this.center) {
          const arrowDist = (entity.paperHeadRadius || 6.0) * 50;
          if (entity.headPlacement !== 'end') {
            snaps.push({ point: p1.add(normal.mul(arrowDist)), type: 'endpoint' });
          }
          if (entity.headPlacement !== 'start') {
            snaps.push({ point: p2.add(normal.mul(arrowDist)), type: 'endpoint' });
          }
        }

        // 5. Nearest snap along the cutting line
        if (this.nearest) {
          if (entity.brokenLine) {
            const rWorld = (entity.paperHeadRadius || 6.0) * 10;
            const len1 = Math.max(50, (entity.startSegmentLength !== undefined && entity.startSegmentLength !== null ? entity.startSegmentLength : (entity.endSegmentLength || 2000)));
            const len2 = Math.max(50, (entity.endSegmentLength || 2000));
            if (len > len1 + len2 + rWorld * 2) {
              const seg1A = p1.add(u.mul(rWorld));
              const seg1B = p1.add(u.mul(rWorld + len1));
              const seg2A = p2.sub(u.mul(rWorld + len2));
              const seg2B = p2.sub(u.mul(rWorld));
              const n1 = this._nearestOnSegment(seg1A, seg1B, nearPoint);
              const n2 = this._nearestOnSegment(seg2A, seg2B, nearPoint);
              const d1 = n1.dist(nearPoint), d2 = n2.dist(nearPoint);
              snaps.push({ point: d1 <= d2 ? n1 : n2, type: 'nearest' });
            } else {
              snaps.push({ point: this._nearestOnSegment(p1, p2, nearPoint), type: 'nearest' });
            }
          } else {
            snaps.push({ point: this._nearestOnSegment(p1, p2, nearPoint), type: 'nearest' });
          }
        }

        // 6. Perpendicular snap to the section line
        if (this.perpendicular && refPt) {
          snaps.push({ point: this._perpendicularOnLine(p1, p2, refPt), type: 'perpendicular' });
        }
        break;
      }

      case 'CEILING_LEVEL_TAG': {
        if (!entity || !entity.position) break;
        const pos = (entity.position instanceof Vec2) ? entity.position : new Vec2(entity.position.x, entity.position.y);
        if (this.endpoint || this.center || this.midpoint) {
          snaps.push({ point: pos, type: 'center' });
        }
        break;
      }

      case 'XLINE': {
        if (!entity || !entity.basePoint || !entity.direction) break;
        const base = (entity.basePoint instanceof Vec2) ? entity.basePoint : new Vec2(entity.basePoint.x, entity.basePoint.y);
        const dir = (entity.direction instanceof Vec2) ? entity.direction.normalize() : new Vec2(entity.direction.x, entity.direction.y).normalize();

        // 1. Origin / BasePoint snap (acts as endpoint/center/midpoint)
        if (this.endpoint || this.midpoint || this.center) {
          snaps.push({ point: base, type: 'endpoint' });
        }

        // 2. Nearest snap anywhere along the infinite line
        if (this.nearest) {
          const v = nearPoint.sub(base);
          const t = v.dot(dir);
          const proj = base.add(dir.mul(t));
          snaps.push({ point: proj, type: 'nearest' });
        }

        // 3. Perpendicular projection from reference point
        if (this.perpendicular && refPt) {
          const v = refPt.sub(base);
          const t = v.dot(dir);
          const proj = base.add(dir.mul(t));
          snaps.push({ point: proj, type: 'perpendicular' });
        }
        break;
      }

      case 'INSERT': {
        if (!entity) break;

        // 1. Insertion Basepoint snap (acts as endpoint/center)
        if ((this.endpoint || this.center) && entity.position) {
          snaps.push({ point: entity.position, type: this.center ? 'center' : 'endpoint' });
        }

        // 2. Transformed Inner Sub-Entities Snaps (vertices, midpoints, circles, arcs, nearest, perpendicular)
        const subEnts = (typeof entity.getTransformedEntities === 'function') ? entity.getTransformedEntities() : [];
        for (let i = 0; i < subEnts.length; i++) {
          const sub = subEnts[i];
          if (!sub || sub.type === 'WIPEOUT' || sub.visible === false) continue;
          const subSnaps = this.getEntitySnaps(sub, nearPoint, refPt, allEntities || this._currentEntities);
          if (subSnaps && subSnaps.length > 0) {
            for (let s = 0; s < subSnaps.length; s++) {
              snaps.push(subSnaps[s]);
            }
          }
        }

        // 3. Block Bounding Box Extents (Corners, Midpoints, Geometric Center)
        if (typeof entity.getBounds === 'function') {
          const b = entity.getBounds();
          if (b && b.min && b.max && isFinite(b.min.x)) {
            const minX = b.min.x, minY = b.min.y, maxX = b.max.x, maxY = b.max.y;
            const c0 = new Vec2(minX, minY);
            const c1 = new Vec2(maxX, minY);
            const c2 = new Vec2(maxX, maxY);
            const c3 = new Vec2(minX, maxY);
            const bboxCorners = [c0, c1, c2, c3];

            if (this.endpoint) {
              bboxCorners.forEach(p => snaps.push({ point: p, type: 'endpoint' }));
            }
            if (this.midpoint) {
              snaps.push({ point: new Vec2((minX + maxX)/2, minY), type: 'midpoint' });
              snaps.push({ point: new Vec2((minX + maxX)/2, maxY), type: 'midpoint' });
              snaps.push({ point: new Vec2(minX, (minY + maxY)/2), type: 'midpoint' });
              snaps.push({ point: new Vec2(maxX, (minY + maxY)/2), type: 'midpoint' });
            }
            if (this.center) {
              snaps.push({ point: new Vec2((minX + maxX)/2, (minY + maxY)/2), type: 'center' });
            }
          }
        }
        break;
      }

      case 'ROOF': {
        if (!entity) break;
        const eavePoly = (typeof entity.getEavePolygon === 'function') ? entity.getEavePolygon() : (entity.boundary || []);
        const wallPoly = entity.boundary || [];
        const skeleton = (typeof entity.getRoofSkeleton === 'function') ? entity.getRoofSkeleton() : [];
        const centroid = (typeof entity.getPolygonCentroid === 'function') ? entity.getPolygonCentroid(eavePoly) : null;

        // 1. Center / Centroid
        if (this.center && centroid) {
          snaps.push({ point: centroid, type: 'center' });
        }

        // 2. Eave Polygon Corners & Midpoints
        if (eavePoly.length >= 3) {
          for (let i = 0; i < eavePoly.length; i++) {
            const pA = eavePoly[i];
            const pB = eavePoly[(i + 1) % eavePoly.length];
            if (this.endpoint) snaps.push({ point: pA, type: 'endpoint' });
            if (this.midpoint) snaps.push({ point: pA.midpoint(pB), type: 'midpoint' });
            if (this.nearest) snaps.push({ point: this._nearestOnSegment(pA, pB, nearPoint), type: 'nearest' });
            if (this.perpendicular && refPt) snaps.push({ point: this._perpendicularOnLine(pA, pB, refPt), type: 'perpendicular' });
          }
        }

        // 3. Wall Envelope Corners & Midpoints
        if (wallPoly.length >= 3 && entity.overhang !== 0) {
          for (let i = 0; i < wallPoly.length; i++) {
            const pA = wallPoly[i];
            const pB = wallPoly[(i + 1) % wallPoly.length];
            if (this.endpoint) snaps.push({ point: pA, type: 'endpoint' });
            if (this.midpoint) snaps.push({ point: pA.midpoint(pB), type: 'midpoint' });
            if (this.nearest) snaps.push({ point: this._nearestOnSegment(pA, pB, nearPoint), type: 'nearest' });
            if (this.perpendicular && refPt) snaps.push({ point: this._perpendicularOnLine(pA, pB, refPt), type: 'perpendicular' });
          }
        }

        // 4. Roof Skeleton Lines (Ridge, Hip, Valley rafters)
        skeleton.forEach(seg => {
          if (!seg || !seg.p1 || !seg.p2) return;
          const p1 = (seg.p1 instanceof Vec2) ? seg.p1 : new Vec2(seg.p1.x, seg.p1.y);
          const p2 = (seg.p2 instanceof Vec2) ? seg.p2 : new Vec2(seg.p2.x, seg.p2.y);
          if (this.endpoint) {
            snaps.push({ point: p1, type: 'endpoint' });
            snaps.push({ point: p2, type: 'endpoint' });
          }
          if (this.midpoint) {
            snaps.push({ point: p1.midpoint(p2), type: 'midpoint' });
          }
          if (this.nearest) {
            snaps.push({ point: this._nearestOnSegment(p1, p2, nearPoint), type: 'nearest' });
          }
          if (this.perpendicular && refPt) {
            snaps.push({ point: this._perpendicularOnLine(p1, p2, refPt), type: 'perpendicular' });
          }
        });
        break;
      }

      case 'CEILING': {
        if (!entity || !entity.boundary || entity.boundary.length === 0) break;
        const b = entity.boundary;

        // 1. Centroid / Tag Center
        const center = (typeof entity.calculateCentroid === 'function') ? entity.calculateCentroid() : entity.position;
        if (this.center && center) {
          snaps.push({ point: center, type: 'center' });
        }

        // 2. Ceiling Outer Boundary Edges
        for (let i = 0; i < b.length; i++) {
          const pA = b[i];
          const pB = b[(i + 1) % b.length];
          if (this.endpoint) snaps.push({ point: pA, type: 'endpoint' });
          if (this.midpoint) snaps.push({ point: pA.midpoint(pB), type: 'midpoint' });
          if (this.nearest) snaps.push({ point: this._nearestOnSegment(pA, pB, nearPoint), type: 'nearest' });
          if (this.perpendicular && refPt) snaps.push({ point: this._perpendicularOnLine(pA, pB, refPt), type: 'perpendicular' });
        }
        break;
      }

      case 'BEAM': {
        if (!entity || !entity.p1 || !entity.p2) break;
        const p1 = (entity.p1 instanceof Vec2) ? entity.p1 : new Vec2(entity.p1.x, entity.p1.y);
        const p2 = (entity.p2 instanceof Vec2) ? entity.p2 : new Vec2(entity.p2.x, entity.p2.y);
        const mid = p1.midpoint(p2);

        // 1. Centerline Endpoints & Midpoint
        if (this.endpoint) {
          snaps.push({ point: p1, type: 'endpoint' });
          snaps.push({ point: p2, type: 'endpoint' });
        }
        if (this.midpoint || this.center) {
          snaps.push({ point: mid, type: this.center ? 'center' : 'midpoint' });
        }
        if (this.nearest) {
          snaps.push({ point: this._nearestOnSegment(p1, p2, nearPoint), type: 'nearest' });
        }
        if (this.perpendicular && refPt) {
          snaps.push({ point: this._perpendicularOnLine(p1, p2, refPt), type: 'perpendicular' });
        }

        // 2. Beam Outer Flange / Profile Corners & Edges
        const corners = (typeof entity.getPolygonCorners === 'function') ? entity.getPolygonCorners() : [];
        if (corners.length === 4) {
          for (let i = 0; i < 4; i++) {
            const pA = corners[i];
            const pB = corners[(i + 1) % 4];
            if (this.endpoint) snaps.push({ point: pA, type: 'endpoint' });
            if (this.midpoint) snaps.push({ point: pA.midpoint(pB), type: 'midpoint' });
            if (this.nearest) snaps.push({ point: this._nearestOnSegment(pA, pB, nearPoint), type: 'nearest' });
            if (this.perpendicular && refPt) snaps.push({ point: this._perpendicularOnLine(pA, pB, refPt), type: 'perpendicular' });
          }
        }
        break;
      }

      case 'TRUSS': {
        if (!entity || !entity.p1 || !entity.p2) break;
        const p1 = (entity.p1 instanceof Vec2) ? entity.p1 : new Vec2(entity.p1.x, entity.p1.y);
        const p2 = (entity.p2 instanceof Vec2) ? entity.p2 : new Vec2(entity.p2.x, entity.p2.y);
        const span = p1.dist(p2);
        const rise = (span / 2) * Math.tan((entity.pitchAngle || 25) * Math.PI / 180);
        const mid = p1.add(p2).mul(0.5);
        const apex = new Vec2(mid.x, mid.y + rise);

        const uLeft = p1.sub(apex).normalize();
        const uRight = p2.sub(apex).normalize();
        const oh = entity.overhang || 600;
        const eaveLeft = p1.add(uLeft.mul(oh));
        const eaveRight = p2.add(uRight.mul(oh));

        // 1. Primary Chord Nodes
        if (this.endpoint) {
          snaps.push({ point: p1, type: 'endpoint' });
          snaps.push({ point: p2, type: 'endpoint' });
          snaps.push({ point: apex, type: 'endpoint' });
          snaps.push({ point: eaveLeft, type: 'endpoint' });
          snaps.push({ point: eaveRight, type: 'endpoint' });
        }
        if (this.midpoint || this.center) {
          snaps.push({ point: mid, type: 'midpoint' });
          snaps.push({ point: eaveLeft.midpoint(apex), type: 'midpoint' });
          snaps.push({ point: apex.midpoint(eaveRight), type: 'midpoint' });
        }

        // 2. Web Member Segments & Internal Nodes
        const segs = this._getSegments(entity);
        segs.forEach(seg => {
          const pA = seg[0], pB = seg[1];
          if (this.endpoint) {
            snaps.push({ point: pA, type: 'endpoint' });
            snaps.push({ point: pB, type: 'endpoint' });
          }
          if (this.midpoint) {
            snaps.push({ point: pA.midpoint(pB), type: 'midpoint' });
          }
          if (this.nearest) {
            snaps.push({ point: this._nearestOnSegment(pA, pB, nearPoint), type: 'nearest' });
          }
          if (this.perpendicular && refPt) {
            snaps.push({ point: this._perpendicularOnLine(pA, pB, refPt), type: 'perpendicular' });
          }
        });
        break;
      }

      case 'FOOTING': {
        if (!entity) break;
        const center = entity.center || new Vec2(0, 0);

        // 1. Base Center
        if (this.center || this.endpoint) {
          snaps.push({ point: center, type: 'center' });
        }

        // 2. Footing Pad Corners & Edges
        if (entity.footingType === 'mat' && entity.boundaryPoints && entity.boundaryPoints.length >= 3) {
          const pts = entity.boundaryPoints;
          for (let i = 0; i < pts.length; i++) {
            const pA = pts[i];
            const pB = pts[(i + 1) % pts.length];
            if (this.endpoint) snaps.push({ point: pA, type: 'endpoint' });
            if (this.midpoint) snaps.push({ point: pA.midpoint(pB), type: 'midpoint' });
            if (this.nearest) snaps.push({ point: this._nearestOnSegment(pA, pB, nearPoint), type: 'nearest' });
            if (this.perpendicular && refPt) snaps.push({ point: this._perpendicularOnLine(pA, pB, refPt), type: 'perpendicular' });
          }
        } else if (entity.footingType === 'wall_footing' && entity.p1 && entity.p2) {
          const p1 = (entity.p1 instanceof Vec2) ? entity.p1 : new Vec2(entity.p1.x, entity.p1.y);
          const p2 = (entity.p2 instanceof Vec2) ? entity.p2 : new Vec2(entity.p2.x, entity.p2.y);
          const d = p2.sub(p1);
          const len = d.len();
          if (len > 1e-4) {
            const n = new Vec2(-d.y / len, d.x / len);
            const hw = (entity.width || 600) / 2;
            const c0 = p1.add(n.mul(-hw)), c1 = p2.add(n.mul(-hw)), c2 = p2.add(n.mul(hw)), c3 = p1.add(n.mul(hw));
            const corners = [c0, c1, c2, c3];
            if (this.endpoint) {
              snaps.push({ point: p1, type: 'endpoint' });
              snaps.push({ point: p2, type: 'endpoint' });
              corners.forEach(c => snaps.push({ point: c, type: 'endpoint' }));
            }
            if (this.midpoint) {
              snaps.push({ point: p1.midpoint(p2), type: 'midpoint' });
              for (let i = 0; i < 4; i++) snaps.push({ point: corners[i].midpoint(corners[(i + 1) % 4]), type: 'midpoint' });
            }
            if (this.nearest) {
              snaps.push({ point: this._nearestOnSegment(p1, p2, nearPoint), type: 'nearest' });
              for (let i = 0; i < 4; i++) snaps.push({ point: this._nearestOnSegment(corners[i], corners[(i + 1) % 4], nearPoint), type: 'nearest' });
            }
          }
        } else {
          // Isolated Footing (Pad + Pedestal)
          const hl = (entity.length || 1500) / 2;
          const hw = (entity.width || 1500) / 2;
          const padCorners = [
            new Vec2(center.x - hl, center.y - hw),
            new Vec2(center.x + hl, center.y - hw),
            new Vec2(center.x + hl, center.y + hw),
            new Vec2(center.x - hl, center.y + hw)
          ];
          for (let i = 0; i < 4; i++) {
            const pA = padCorners[i];
            const pB = padCorners[(i + 1) % 4];
            if (this.endpoint) snaps.push({ point: pA, type: 'endpoint' });
            if (this.midpoint) snaps.push({ point: pA.midpoint(pB), type: 'midpoint' });
            if (this.nearest) snaps.push({ point: this._nearestOnSegment(pA, pB, nearPoint), type: 'nearest' });
            if (this.perpendicular && refPt) snaps.push({ point: this._perpendicularOnLine(pA, pB, refPt), type: 'perpendicular' });
          }

          // Pedestal
          const pedW = (entity.pedestalW || 400) / 2;
          const pedD = (entity.pedestalD || 400) / 2;
          const pedCorners = [
            new Vec2(center.x - pedW, center.y - pedD),
            new Vec2(center.x + pedW, center.y - pedD),
            new Vec2(center.x + pedW, center.y + pedD),
            new Vec2(center.x - pedW, center.y + pedD)
          ];
          for (let i = 0; i < 4; i++) {
            const pA = pedCorners[i];
            const pB = pedCorners[(i + 1) % 4];
            if (this.endpoint) snaps.push({ point: pA, type: 'endpoint' });
            if (this.midpoint) snaps.push({ point: pA.midpoint(pB), type: 'midpoint' });
            if (this.nearest) snaps.push({ point: this._nearestOnSegment(pA, pB, nearPoint), type: 'nearest' });
          }
        }
        break;
      }

      case 'REBAR_SECTION': {
        if (!entity || !entity.origin) break;
        const o = entity.origin;
        const b = entity.b || 400;
        const h = entity.h || 400;
        const c0 = o;
        const c1 = new Vec2(o.x + b, o.y);
        const c2 = new Vec2(o.x + b, o.y + h);
        const c3 = new Vec2(o.x, o.y + h);
        const corners = [c0, c1, c2, c3];

        if (this.center) snaps.push({ point: new Vec2(o.x + b / 2, o.y + h / 2), type: 'center' });
        if (this.endpoint) corners.forEach(c => snaps.push({ point: c, type: 'endpoint' }));
        if (this.midpoint) {
          for (let i = 0; i < 4; i++) snaps.push({ point: corners[i].midpoint(corners[(i + 1) % 4]), type: 'midpoint' });
        }
        if (this.nearest) {
          for (let i = 0; i < 4; i++) snaps.push({ point: this._nearestOnSegment(corners[i], corners[(i + 1) % 4], nearPoint), type: 'nearest' });
        }
        break;
      }

      case 'STRUCTURAL_SCHEDULE':
      case 'DOOR_WINDOW_SCHEDULE': {
        if (!entity || !entity.origin) break;
        const dims = entity.getDimensions ? entity.getDimensions(this.transform) : null;
        const totalW = dims ? dims.totalW : 12600;
        const totalH = dims ? dims.totalH : 2000;
        const o = entity.origin;
        const c0 = o;
        const c1 = new Vec2(o.x + totalW, o.y);
        const c2 = new Vec2(o.x + totalW, o.y - totalH);
        const c3 = new Vec2(o.x, o.y - totalH);
        const corners = [c0, c1, c2, c3];

        if (this.center) snaps.push({ point: new Vec2(o.x + totalW / 2, o.y - totalH / 2), type: 'center' });
        if (this.endpoint) corners.forEach(c => snaps.push({ point: c, type: 'endpoint' }));
        if (this.midpoint) {
          for (let i = 0; i < 4; i++) snaps.push({ point: corners[i].midpoint(corners[(i + 1) % 4]), type: 'midpoint' });
        }
        if (this.nearest) {
          for (let i = 0; i < 4; i++) snaps.push({ point: this._nearestOnSegment(corners[i], corners[(i + 1) % 4], nearPoint), type: 'nearest' });
        }
        break;
      }

      case 'DUCT': {
        if (!entity || !entity.p1 || !entity.p2) break;
        const p1 = (entity.p1 instanceof Vec2) ? entity.p1 : new Vec2(entity.p1.x, entity.p1.y);
        const p2 = (entity.p2 instanceof Vec2) ? entity.p2 : new Vec2(entity.p2.x, entity.p2.y);
        const mid = p1.midpoint(p2);

        // 1. Centerline Endpoints & Midpoint
        if (this.endpoint) {
          snaps.push({ point: p1, type: 'endpoint' });
          snaps.push({ point: p2, type: 'endpoint' });
        }
        if (this.midpoint || this.center) {
          snaps.push({ point: mid, type: this.center ? 'center' : 'midpoint' });
        }
        if (this.nearest) {
          snaps.push({ point: this._nearestOnSegment(p1, p2, nearPoint), type: 'nearest' });
        }
        if (this.perpendicular && refPt) {
          snaps.push({ point: this._perpendicularOnLine(p1, p2, refPt), type: 'perpendicular' });
        }

        // 2. Outer Cheek Wall Edges & Flanges
        const corners = (typeof entity.getPolygonCorners === 'function') ? entity.getPolygonCorners() : [];
        if (corners.length === 4) {
          for (let i = 0; i < 4; i++) {
            const pA = corners[i];
            const pB = corners[(i + 1) % 4];
            if (this.endpoint) snaps.push({ point: pA, type: 'endpoint' });
            if (this.midpoint) snaps.push({ point: pA.midpoint(pB), type: 'midpoint' });
            if (this.nearest) snaps.push({ point: this._nearestOnSegment(pA, pB, nearPoint), type: 'nearest' });
            if (this.perpendicular && refPt) snaps.push({ point: this._perpendicularOnLine(pA, pB, refPt), type: 'perpendicular' });
          }
        }
        break;
      }

      case 'PIPE': {
        if (!entity || !entity.p1 || !entity.p2) break;
        const p1 = (entity.p1 instanceof Vec2) ? entity.p1 : new Vec2(entity.p1.x, entity.p1.y);
        const p2 = (entity.p2 instanceof Vec2) ? entity.p2 : new Vec2(entity.p2.x, entity.p2.y);
        const mid = p1.midpoint(p2);
        const d = p2.sub(p1);
        const len = d.len();

        // 1. Centerline Endpoints & Midpoint
        if (this.endpoint) {
          snaps.push({ point: p1, type: 'endpoint' });
          snaps.push({ point: p2, type: 'endpoint' });
        }
        if (this.midpoint || this.center) {
          snaps.push({ point: mid, type: this.center ? 'center' : 'midpoint' });
        }
        if (this.nearest) {
          snaps.push({ point: this._nearestOnSegment(p1, p2, nearPoint), type: 'nearest' });
        }
        if (this.perpendicular && refPt) {
          snaps.push({ point: this._perpendicularOnLine(p1, p2, refPt), type: 'perpendicular' });
        }

        // 2. Outer Pipe Walls
        if (len > 1e-4) {
          const n = new Vec2(-d.y / len, d.x / len);
          const od = (typeof entity.getOuterDiameter === 'function') ? entity.getOuterDiameter() : (entity.dn || 100);
          const r = od / 2;
          const p1_l = p1.add(n.mul(r)), p2_l = p2.add(n.mul(r));
          const p1_r = p1.sub(n.mul(r)), p2_r = p2.sub(n.mul(r));
          if (this.endpoint) {
            snaps.push({ point: p1_l, type: 'endpoint' }, { point: p2_l, type: 'endpoint' });
            snaps.push({ point: p1_r, type: 'endpoint' }, { point: p2_r, type: 'endpoint' });
          }
          if (this.midpoint) {
            snaps.push({ point: p1_l.midpoint(p2_l), type: 'midpoint' });
            snaps.push({ point: p1_r.midpoint(p2_r), type: 'midpoint' });
          }
          if (this.nearest) {
            snaps.push({ point: this._nearestOnSegment(p1_l, p2_l, nearPoint), type: 'nearest' });
            snaps.push({ point: this._nearestOnSegment(p1_r, p2_r, nearPoint), type: 'nearest' });
          }
        }
        break;
      }

      case 'PIPE_FITTING': {
        if (!entity || !entity.position) break;
        const pos = (entity.position instanceof Vec2) ? entity.position : new Vec2(entity.position.x, entity.position.y);
        const rot = entity.rotation || 0;
        const r = Math.max(50, (entity.inletDn || 100) * 1.5);
        const u = new Vec2(Math.cos(rot), Math.sin(rot));
        const v = new Vec2(-Math.sin(rot), Math.cos(rot));

        // 1. Center Point
        if (this.center || this.endpoint) {
          snaps.push({ point: pos, type: 'center' });
        }

        // 2. Inlet / Outlet Connection Ports
        if (this.endpoint) {
          if (entity.fittingType === 'elbow_90' || entity.fittingType === 'elbow_45') {
            snaps.push({ point: pos.add(u.mul(-r)), type: 'endpoint' });
            snaps.push({ point: pos.add(v.mul(r)), type: 'endpoint' });
          } else if (entity.fittingType === 'tee' || entity.fittingType === 'wye_45') {
            snaps.push({ point: pos.add(u.mul(-r)), type: 'endpoint' });
            snaps.push({ point: pos.add(u.mul(r)), type: 'endpoint' });
            snaps.push({ point: pos.add(v.mul(r)), type: 'endpoint' });
          } else if (entity.fittingType === 'reducer') {
            snaps.push({ point: pos.add(u.mul(-r)), type: 'endpoint' });
            snaps.push({ point: pos.add(u.mul(r)), type: 'endpoint' });
          } else {
            snaps.push({ point: pos.add(u.mul(r)), type: 'endpoint' });
            snaps.push({ point: pos.add(u.mul(-r)), type: 'endpoint' });
          }
        }
        break;
      }

      case 'SPRINKLER_LAYOUT': {
        if (!entity) break;
        if (entity.boundary && entity.boundary.length >= 3) {
          for (let i = 0; i < entity.boundary.length; i++) {
            const pA = entity.boundary[i];
            const pB = entity.boundary[(i + 1) % entity.boundary.length];
            if (this.endpoint) snaps.push({ point: pA, type: 'endpoint' });
            if (this.midpoint) snaps.push({ point: pA.midpoint(pB), type: 'midpoint' });
            if (this.nearest) snaps.push({ point: this._nearestOnSegment(pA, pB, nearPoint), type: 'nearest' });
          }
        }
        if (Array.isArray(entity.heads)) {
          entity.heads.forEach(h => {
            const hp = new Vec2(h.x, h.y);
            if (this.center || this.endpoint) snaps.push({ point: hp, type: 'center' });
          });
        }
        break;
      }

      case 'ELECTRICAL_DEVICE':
      case 'ELECTRICAL': {
        if (!entity || !entity.position) break;
        const pos = (entity.position instanceof Vec2) ? entity.position : new Vec2(entity.position.x, entity.position.y);
        const rot = entity.rotation || 0;
        const r = 150;
        const u = new Vec2(Math.cos(rot), Math.sin(rot));
        const v = new Vec2(-Math.sin(rot), Math.cos(rot));

        // 1. Device Center
        if (this.center || this.endpoint) {
          snaps.push({ point: pos, type: 'center' });
        }

        // 2. Cardinal Connection Ports
        if (this.endpoint || this.quadrant) {
          snaps.push({ point: pos.add(u.mul(r)), type: 'quadrant' });
          snaps.push({ point: pos.sub(u.mul(r)), type: 'quadrant' });
          snaps.push({ point: pos.add(v.mul(r)), type: 'quadrant' });
          snaps.push({ point: pos.sub(v.mul(r)), type: 'quadrant' });
        }
        break;
      }

      case 'PANEL_BOARD': {
        if (!entity || !entity.position) break;
        const pos = (entity.position instanceof Vec2) ? entity.position : new Vec2(entity.position.x, entity.position.y);
        const rot = entity.rotation || 0;
        const hw = (entity.width || 450) / 2;
        const hd = (entity.depth || 120) / 2;
        const u = new Vec2(Math.cos(rot), Math.sin(rot));
        const v = new Vec2(-Math.sin(rot), Math.cos(rot));

        const c0 = pos.sub(u.mul(hw)).sub(v.mul(hd));
        const c1 = pos.add(u.mul(hw)).sub(v.mul(hd));
        const c2 = pos.add(u.mul(hw)).add(v.mul(hd));
        const c3 = pos.sub(u.mul(hw)).add(v.mul(hd));
        const corners = [c0, c1, c2, c3];

        if (this.center) snaps.push({ point: pos, type: 'center' });
        if (this.endpoint) corners.forEach(c => snaps.push({ point: c, type: 'endpoint' }));
        if (this.midpoint) {
          for (let i = 0; i < 4; i++) snaps.push({ point: corners[i].midpoint(corners[(i + 1) % 4]), type: 'midpoint' });
        }
        if (this.nearest) {
          for (let i = 0; i < 4; i++) snaps.push({ point: this._nearestOnSegment(corners[i], corners[(i + 1) % 4], nearPoint), type: 'nearest' });
        }
        if (this.perpendicular && refPt) {
          for (let i = 0; i < 4; i++) snaps.push({ point: this._perpendicularOnLine(corners[i], corners[(i + 1) % 4], refPt), type: 'perpendicular' });
        }
        break;
      }

      case 'WIRING_CIRCUIT': {
        if (!entity || !Array.isArray(entity.points) || entity.points.length === 0) break;
        const pts = entity.points;

        if (this.endpoint) {
          pts.forEach(p => snaps.push({ point: p, type: 'endpoint' }));
        }
        if (this.midpoint) {
          for (let i = 0; i < pts.length - 1; i++) {
            snaps.push({ point: pts[i].midpoint(pts[i + 1]), type: 'midpoint' });
          }
        }
        if (this.nearest) {
          for (let i = 0; i < pts.length - 1; i++) {
            snaps.push({ point: this._nearestOnSegment(pts[i], pts[i + 1], nearPoint), type: 'nearest' });
          }
        }
        if (this.perpendicular && refPt) {
          for (let i = 0; i < pts.length - 1; i++) {
            snaps.push({ point: this._perpendicularOnLine(pts[i], pts[i + 1], refPt), type: 'perpendicular' });
          }
        }
        break;
      }

      case 'LANDSCAPE': {
        if (!entity) break;
        if (entity.kind === 'tree' || entity.kind === 'plant') {
          const pos = (entity.position instanceof Vec2) ? entity.position : new Vec2(entity.position?.x || 0, entity.position?.y || 0);
          const r = entity.radius || 1500;
          if (this.center || this.endpoint) snaps.push({ point: pos, type: 'center' });
          if (this.quadrant) {
            snaps.push({ point: new Vec2(pos.x + r, pos.y), type: 'quadrant' });
            snaps.push({ point: new Vec2(pos.x - r, pos.y), type: 'quadrant' });
            snaps.push({ point: new Vec2(pos.x, pos.y + r), type: 'quadrant' });
            snaps.push({ point: new Vec2(pos.x, pos.y - r), type: 'quadrant' });
          }
        } else if (Array.isArray(entity.boundary) && entity.boundary.length >= 3) {
          const pts = entity.boundary.map(p => (p instanceof Vec2 ? p : new Vec2(p.x, p.y)));
          if (this.endpoint) {
            pts.forEach(p => snaps.push({ point: p, type: 'endpoint' }));
          }
          if (this.midpoint) {
            for (let i = 0; i < pts.length; i++) {
              snaps.push({ point: pts[i].midpoint(pts[(i + 1) % pts.length]), type: 'midpoint' });
            }
          }
          if (this.nearest) {
            for (let i = 0; i < pts.length; i++) {
              snaps.push({ point: this._nearestOnSegment(pts[i], pts[(i + 1) % pts.length], nearPoint), type: 'nearest' });
            }
          }
          if (this.perpendicular && refPt) {
            for (let i = 0; i < pts.length; i++) {
              snaps.push({ point: this._perpendicularOnLine(pts[i], pts[(i + 1) % pts.length], refPt), type: 'perpendicular' });
            }
          }
        }
        break;
      }

      case 'LOT_SURVEY': {
        if (!entity || !Array.isArray(entity.vertices) || entity.vertices.length < 2) break;
        const pts = entity.vertices.map(p => (p instanceof Vec2 ? p : new Vec2(p.x, p.y)));
        if (this.endpoint) {
          pts.forEach(p => snaps.push({ point: p, type: 'endpoint' }));
        }
        if (this.midpoint) {
          for (let i = 0; i < pts.length - 1; i++) {
            snaps.push({ point: pts[i].midpoint(pts[i + 1]), type: 'midpoint' });
          }
        }
        if (this.nearest) {
          for (let i = 0; i < pts.length - 1; i++) {
            snaps.push({ point: this._nearestOnSegment(pts[i], pts[i + 1], nearPoint), type: 'nearest' });
          }
        }
        if (this.center && pts.length > 2) {
          let cx = 0, cy = 0;
          for (let i = 0; i < pts.length - 1; i++) { cx += pts[i].x; cy += pts[i].y; }
          snaps.push({ point: new Vec2(cx / (pts.length - 1), cy / (pts.length - 1)), type: 'center' });
        }
        break;
      }

      case 'NORTH_SYMBOL': {
        if (!entity) break;
        const pos = (entity.position instanceof Vec2) ? entity.position : new Vec2(entity.position?.x || 0, entity.position?.y || 0);
        if (this.center || this.endpoint) snaps.push({ point: pos, type: 'center' });
        break;
      }

      case 'BEARING_SCHEDULE': {
        if (!entity) break;
        const orig = (entity.origin instanceof Vec2) ? entity.origin : new Vec2(entity.origin?.x || 0, entity.origin?.y || 0);
        const dims = typeof entity.getDimensions === 'function' ? entity.getDimensions() : null;
        if (this.endpoint) {
          snaps.push({ point: orig, type: 'endpoint' });
          if (dims) {
            snaps.push({ point: new Vec2(orig.x + dims.totalW, orig.y), type: 'endpoint' });
            snaps.push({ point: new Vec2(orig.x, orig.y - dims.totalH), type: 'endpoint' });
            snaps.push({ point: new Vec2(orig.x + dims.totalW, orig.y - dims.totalH), type: 'endpoint' });
          }
        }
        break;
      }

      case 'STAIR': {
        if (!entity || !entity.p1) break;
        const stairType = entity.stairType || 'straight';
        const W = entity.width || 1000;
        const G = entity.treadDepth || 280;
        const Ld = entity.landingDepth || 1000;
        const Sw = entity.wellWidth || 150;

        if (stairType === 'straight') {
          const N = entity.stepCount || 16;
          const totalLen = N * G;
          const pStartL = entity.localToWorld(0, 0);
          const pStartR = entity.localToWorld(0, W);
          const pStartM = entity.localToWorld(0, W / 2);
          const pEndL = entity.localToWorld(totalLen, 0);
          const pEndR = entity.localToWorld(totalLen, W);
          const pEndM = entity.localToWorld(totalLen, W / 2);
          const midStair = entity.localToWorld(totalLen / 2, W / 2);

          // Flight Corners, Midpoint, Centroid
          if (this.endpoint) {
            snaps.push({ point: pStartL, type: 'endpoint' });
            snaps.push({ point: pStartR, type: 'endpoint' });
            snaps.push({ point: pEndL, type: 'endpoint' });
            snaps.push({ point: pEndR, type: 'endpoint' });
          }
          if (this.midpoint || this.center) {
            snaps.push({ point: pStartM, type: 'midpoint' });
            snaps.push({ point: pEndM, type: 'midpoint' });
            snaps.push({ point: entity.localToWorld(totalLen / 2, 0), type: 'midpoint' });
            snaps.push({ point: entity.localToWorld(totalLen / 2, W), type: 'midpoint' });
            snaps.push({ point: midStair, type: 'center' });
          }

          // Individual Tread Risers
          for (let k = 1; k < N; k++) {
            const rL = entity.localToWorld(k * G, 0);
            const rR = entity.localToWorld(k * G, W);
            const rM = entity.localToWorld(k * G, W / 2);
            if (this.endpoint) {
              snaps.push({ point: rL, type: 'endpoint' });
              snaps.push({ point: rR, type: 'endpoint' });
            }
            if (this.midpoint) {
              snaps.push({ point: rM, type: 'midpoint' });
            }
            if (this.nearest) {
              snaps.push({ point: this._nearestOnSegment(rL, rR, nearPoint), type: 'nearest' });
            }
          }

          // Stringer Nearest & Perpendicular
          if (this.nearest) {
            snaps.push({ point: this._nearestOnSegment(pStartL, pEndL, nearPoint), type: 'nearest' });
            snaps.push({ point: this._nearestOnSegment(pStartR, pEndR, nearPoint), type: 'nearest' });
          }
          if (this.perpendicular && refPt) {
            snaps.push({ point: this._perpendicularOnLine(pStartL, pEndL, refPt), type: 'perpendicular' });
            snaps.push({ point: this._perpendicularOnLine(pStartR, pEndR, refPt), type: 'perpendicular' });
          }
        } else if (stairType === 'l_shape') {
          const N1 = entity.flight1Steps || 8;
          const N2 = entity.flight2Steps || 8;
          const isLeft = entity.turnDirection === 'left';
          const len1 = N1 * G;
          const len2 = N2 * G;

          const pStartL = entity.localToWorld(0, 0);
          const pStartR = entity.localToWorld(0, W);
          if (this.endpoint) {
            snaps.push({ point: pStartL, type: 'endpoint' });
            snaps.push({ point: pStartR, type: 'endpoint' });
          }

          for (let k = 1; k <= N1; k++) {
            const rL = entity.localToWorld(k * G, 0);
            const rR = entity.localToWorld(k * G, W);
            if (this.endpoint) {
              snaps.push({ point: rL, type: 'endpoint' });
              snaps.push({ point: rR, type: 'endpoint' });
            }
            if (this.midpoint) snaps.push({ point: rL.midpoint(rR), type: 'midpoint' });
            if (this.nearest) snaps.push({ point: this._nearestOnSegment(rL, rR, nearPoint), type: 'nearest' });
          }

          // Landing Corners
          const l0 = entity.localToWorld(len1, 0);
          const l1 = entity.localToWorld(len1 + Ld, 0);
          const l2 = entity.localToWorld(len1 + Ld, W);
          const l3 = entity.localToWorld(len1, W);
          if (this.endpoint) {
            snaps.push({ point: l0, type: 'endpoint' }, { point: l1, type: 'endpoint' }, { point: l2, type: 'endpoint' }, { point: l3, type: 'endpoint' });
          }
          if (this.center) snaps.push({ point: entity.localToWorld(len1 + Ld / 2, W / 2), type: 'center' });

          // Flight 2 Risers
          for (let j = 1; j <= N2; j++) {
            const y = isLeft ? (W + j * G) : -(j * G);
            const rA = entity.localToWorld(len1, y);
            const rB = entity.localToWorld(len1 + Ld, y);
            if (this.endpoint) {
              snaps.push({ point: rA, type: 'endpoint' });
              snaps.push({ point: rB, type: 'endpoint' });
            }
            if (this.midpoint) snaps.push({ point: rA.midpoint(rB), type: 'midpoint' });
            if (this.nearest) snaps.push({ point: this._nearestOnSegment(rA, rB, nearPoint), type: 'nearest' });
          }
        } else if (stairType === 'u_shape') {
          const N1 = entity.flight1Steps || 8;
          const N2 = entity.flight2Steps || 8;
          const len1 = N1 * G;
          const totalW = (W * 2) + Sw;

          const pStartL = entity.localToWorld(0, 0);
          const pStartR = entity.localToWorld(0, W);
          if (this.endpoint) {
            snaps.push({ point: pStartL, type: 'endpoint' });
            snaps.push({ point: pStartR, type: 'endpoint' });
          }

          for (let k = 1; k <= N1; k++) {
            const rL = entity.localToWorld(k * G, 0);
            const rR = entity.localToWorld(k * G, W);
            if (this.endpoint) {
              snaps.push({ point: rL, type: 'endpoint' });
              snaps.push({ point: rR, type: 'endpoint' });
            }
            if (this.midpoint) snaps.push({ point: rL.midpoint(rR), type: 'midpoint' });
            if (this.nearest) snaps.push({ point: this._nearestOnSegment(rL, rR, nearPoint), type: 'nearest' });
          }

          // Landing division & corners
          const l0 = entity.localToWorld(len1 + Ld, 0);
          const l1 = entity.localToWorld(len1 + Ld, totalW);
          const lMid1 = entity.localToWorld(len1, 0);
          const lMid2 = entity.localToWorld(len1, totalW);
          if (this.endpoint) {
            snaps.push({ point: l0, type: 'endpoint' }, { point: l1, type: 'endpoint' }, { point: lMid1, type: 'endpoint' }, { point: lMid2, type: 'endpoint' });
          }
          if (this.center) snaps.push({ point: entity.localToWorld(len1 + Ld / 2, totalW / 2), type: 'center' });

          // Flight 2 reverse risers
          for (let j = 1; j <= N2; j++) {
            const x = len1 - (j * G);
            if (x >= 0) {
              const rA = entity.localToWorld(x, W + Sw);
              const rB = entity.localToWorld(x, totalW);
              if (this.endpoint) {
                snaps.push({ point: rA, type: 'endpoint' });
                snaps.push({ point: rB, type: 'endpoint' });
              }
              if (this.midpoint) snaps.push({ point: rA.midpoint(rB), type: 'midpoint' });
              if (this.nearest) snaps.push({ point: this._nearestOnSegment(rA, rB, nearPoint), type: 'nearest' });
            }
          }
        } else if (stairType === 'spiral') {
          const N = entity.stepCount || 16;
          const R_out = entity.width || 1000;
          const R_in = entity.wellWidth || 150;
          const totalSweep = ((entity.totalSweepDeg || 270) * Math.PI) / 180;
          const stepAngle = totalSweep / N;
          const isLeft = entity.turnDirection === 'left';
          const dirSign = isLeft ? 1 : -1;

          if (this.center || this.endpoint) {
            snaps.push({ point: entity.p1, type: 'center' });
          }

          for (let k = 0; k <= N; k++) {
            const ang = k * stepAngle * dirSign + entity.rotation;
            const cos = Math.cos(ang), sin = Math.sin(ang);
            const inPt = new Vec2(entity.p1.x + cos * R_in, entity.p1.y + sin * R_in);
            const outPt = new Vec2(entity.p1.x + cos * R_out, entity.p1.y + sin * R_out);
            const midPt = new Vec2(entity.p1.x + cos * (R_in + R_out) / 2, entity.p1.y + sin * (R_in + R_out) / 2);
            if (this.endpoint) {
              snaps.push({ point: inPt, type: 'endpoint' });
              snaps.push({ point: outPt, type: 'endpoint' });
            }
            if (this.midpoint) snaps.push({ point: midPt, type: 'midpoint' });
            if (this.nearest) snaps.push({ point: this._nearestOnSegment(inPt, outPt, nearPoint), type: 'nearest' });
          }
        }
        break;
      }

      case 'TITLEBLOCK': {
        if (!entity) break;
        const pos = (entity.position instanceof Vec2) ? entity.position : (entity.position ? new Vec2(entity.position.x, entity.position.y) : new Vec2(0, 0));
        const paper = (typeof entity.getPaperDimensions === 'function') ? entity.getPaperDimensions() : { w: 420, h: 297 };
        const m = Math.max(5, parseFloat(entity.margin) || 12);
        const pw = paper.w, ph = paper.h;

        const p0 = new Vec2(pos.x, pos.y);
        const p1 = new Vec2(pos.x + pw, pos.y);
        const p2 = new Vec2(pos.x + pw, pos.y + ph);
        const p3 = new Vec2(pos.x, pos.y + ph);
        const outerCorners = [p0, p1, p2, p3];

        const m0 = new Vec2(pos.x + m, pos.y + m);
        const m1 = new Vec2(pos.x + pw - m, pos.y + m);
        const m2 = new Vec2(pos.x + pw - m, pos.y + ph - m);
        const m3 = new Vec2(pos.x + m, pos.y + ph - m);
        const innerCorners = [m0, m1, m2, m3];

        // 1. Paper Outer & Margin Corners (Endpoint)
        if (this.endpoint) {
          outerCorners.forEach(c => snaps.push({ point: c, type: 'endpoint' }));
          innerCorners.forEach(c => snaps.push({ point: c, type: 'endpoint' }));
        }

        // 2. Paper Edge & Margin Midpoints & Sheet Center
        if (this.midpoint || this.center) {
          for (let i = 0; i < 4; i++) {
            snaps.push({ point: outerCorners[i].midpoint(outerCorners[(i + 1) % 4]), type: 'midpoint' });
            snaps.push({ point: innerCorners[i].midpoint(innerCorners[(i + 1) % 4]), type: 'midpoint' });
          }
          snaps.push({ point: new Vec2(pos.x + pw / 2, pos.y + ph / 2), type: 'center' });
        }

        // 3. Information Bar Divider Snaps
        if (entity.style === 'vertical_right' || entity.style === 'vertical_left') {
          const barW = Math.max(40, parseFloat(entity.barWidth) || 70);
          const isLeft = (entity.style === 'vertical_left');
          const divX = isLeft ? (pos.x + m + barW) : (pos.x + pw - m - barW);
          const divBot = new Vec2(divX, pos.y + m);
          const divTop = new Vec2(divX, pos.y + ph - m);
          if (this.endpoint) {
            snaps.push({ point: divBot, type: 'endpoint' });
            snaps.push({ point: divTop, type: 'endpoint' });
          }
          if (this.midpoint) snaps.push({ point: divBot.midpoint(divTop), type: 'midpoint' });
          if (this.nearest) snaps.push({ point: this._nearestOnSegment(divBot, divTop, nearPoint), type: 'nearest' });
        } else if (entity.style === 'corner_box') {
          const boxW = 145;
          const boxH = 56;
          const bLeft = pos.x + pw - m - boxW;
          const bTop = pos.y + m + boxH;
          const cTopL = new Vec2(bLeft, bTop);
          const cBotL = new Vec2(bLeft, pos.y + m);
          const cTopR = new Vec2(pos.x + pw - m, bTop);
          if (this.endpoint) {
            snaps.push({ point: cTopL, type: 'endpoint' });
            snaps.push({ point: cBotL, type: 'endpoint' });
            snaps.push({ point: cTopR, type: 'endpoint' });
          }
          if (this.midpoint) {
            snaps.push({ point: cTopL.midpoint(cTopR), type: 'midpoint' });
            snaps.push({ point: cTopL.midpoint(cBotL), type: 'midpoint' });
          }
        } else if (entity.style === 'horizontal_bottom') {
          const barH = Math.max(30, parseFloat(entity.barWidth) || 40);
          const divY = pos.y + m + barH;
          const divLeft = new Vec2(pos.x + m, divY);
          const divRight = new Vec2(pos.x + pw - m, divY);
          if (this.endpoint) {
            snaps.push({ point: divLeft, type: 'endpoint' });
            snaps.push({ point: divRight, type: 'endpoint' });
          }
          if (this.midpoint) snaps.push({ point: divLeft.midpoint(divRight), type: 'midpoint' });
          if (this.nearest) snaps.push({ point: this._nearestOnSegment(divLeft, divRight, nearPoint), type: 'nearest' });
        }

        // 4. Perimeter Border Segments (Nearest & Perpendicular)
        if (this.nearest) {
          for (let i = 0; i < 4; i++) {
            snaps.push({ point: this._nearestOnSegment(outerCorners[i], outerCorners[(i + 1) % 4], nearPoint), type: 'nearest' });
            snaps.push({ point: this._nearestOnSegment(innerCorners[i], innerCorners[(i + 1) % 4], nearPoint), type: 'nearest' });
          }
        }
        if (this.perpendicular && refPt) {
          for (let i = 0; i < 4; i++) {
            snaps.push({ point: this._perpendicularOnLine(outerCorners[i], outerCorners[(i + 1) % 4], refPt), type: 'perpendicular' });
            snaps.push({ point: this._perpendicularOnLine(innerCorners[i], innerCorners[(i + 1) % 4], refPt), type: 'perpendicular' });
          }
        }
        break;
      }

      // =========================================================
      // VIEWPORT — Paper Space Viewport Border, Midpoints & Center
      // =========================================================
      case 'VIEWPORT': {
        if (!entity) break;
        if (entity.clipType === 'polygon' && Array.isArray(entity.clipPolygon) && entity.clipPolygon.length >= 3) {
          const pts = entity.clipPolygon.map(p => (p instanceof Vec2 ? p : new Vec2(p.x, p.y)));
          if (this.endpoint) pts.forEach(p => snaps.push({ point: p, type: 'endpoint' }));
          if (this.midpoint) {
            for (let i = 0; i < pts.length; i++) {
              snaps.push({ point: pts[i].midpoint(pts[(i + 1) % pts.length]), type: 'midpoint' });
            }
          }
          if (this.nearest) {
            for (let i = 0; i < pts.length; i++) {
              snaps.push({ point: this._nearestOnSegment(pts[i], pts[(i + 1) % pts.length], nearPoint), type: 'nearest' });
            }
          }
          if (this.center) {
            let cx = 0, cy = 0;
            pts.forEach(p => { cx += p.x; cy += p.y; });
            snaps.push({ point: new Vec2(cx / pts.length, cy / pts.length), type: 'center' });
          }
        } else if (entity.clipType === 'circle') {
          const center = entity.center || (entity.p1 && entity.p2 ? entity.p1.midpoint(entity.p2) : new Vec2(0, 0));
          const rad = entity.radius || (entity.p1 && entity.p2 ? entity.p1.dist(entity.p2) / 2 : 50);
          if (this.center) snaps.push({ point: center, type: 'center' });
          if (this.quadrant) {
            snaps.push({ point: new Vec2(center.x + rad, center.y), type: 'quadrant' });
            snaps.push({ point: new Vec2(center.x - rad, center.y), type: 'quadrant' });
            snaps.push({ point: new Vec2(center.x, center.y + rad), type: 'quadrant' });
            snaps.push({ point: new Vec2(center.x, center.y - rad), type: 'quadrant' });
          }
          if (this.nearest) {
            const dir = nearPoint.sub(center);
            const l = dir.len();
            if (l > 1e-6) snaps.push({ point: center.add(dir.mul(rad / l)), type: 'nearest' });
          }
        } else if (entity.p1 && entity.p2) {
          const p1 = (entity.p1 instanceof Vec2) ? entity.p1 : new Vec2(entity.p1.x, entity.p1.y);
          const p2 = (entity.p2 instanceof Vec2) ? entity.p2 : new Vec2(entity.p2.x, entity.p2.y);
          const minX = Math.min(p1.x, p2.x), maxX = Math.max(p1.x, p2.x);
          const minY = Math.min(p1.y, p2.y), maxY = Math.max(p1.y, p2.y);
          const corners = [
            new Vec2(minX, minY),
            new Vec2(maxX, minY),
            new Vec2(maxX, maxY),
            new Vec2(minX, maxY)
          ];
          if (this.endpoint) {
            corners.forEach(p => snaps.push({ point: p, type: 'endpoint' }));
          }
          if (this.midpoint) {
            for (let i = 0; i < 4; i++) {
              snaps.push({ point: corners[i].midpoint(corners[(i + 1) % 4]), type: 'midpoint' });
            }
          }
          if (this.center) {
            snaps.push({ point: new Vec2((minX + maxX) / 2, (minY + maxY) / 2), type: 'center' });
          }
          if (this.nearest) {
            for (let i = 0; i < 4; i++) {
              snaps.push({ point: this._nearestOnSegment(corners[i], corners[(i + 1) % 4], nearPoint), type: 'nearest' });
            }
          }
          if (this.perpendicular && refPt) {
            for (let i = 0; i < 4; i++) {
              snaps.push({ point: this._perpendicularOnLine(corners[i], corners[(i + 1) % 4], refPt), type: 'perpendicular' });
            }
          }
        }
        break;
      }

      // =========================================================
      // OPENING — Door & Window Frame Corner / Hinge / Center Snap
      // =========================================================
      case 'OPENING': {
        if (!this.opening) break;

        // Opening entities store world geometry in _worldP1/_worldP2 (hinge/latch endpoints
        // along the wall centerline) which CADApplication writes during render.
        // Also accept _cachedCenter computed from host wall offset.
        const wp1 = entity._worldP1 ? (entity._worldP1 instanceof Vec2 ? entity._worldP1 : new Vec2(entity._worldP1.x, entity._worldP1.y)) : null;
        const wp2 = entity._worldP2 ? (entity._worldP2 instanceof Vec2 ? entity._worldP2 : new Vec2(entity._worldP2.x, entity._worldP2.y)) : null;

        if (!wp1 || !wp2) break;

        const wallDir = wp2.sub(wp1).normalize();
        const wallNormal = new Vec2(-wallDir.y, wallDir.x);

        // Host wall thickness for frame depth (fallback 200 mm half-wall)
        const wallThick = (entity._hostWallThickness || 200);
        const halfThick = wallThick / 2;

        // Opening world frame corners (4 corners of the physical hole in the wall)
        const frameCorners = [
          wp1.add(wallNormal.mul(-halfThick)),  // hinge side, interior face
          wp1.add(wallNormal.mul( halfThick)),  // hinge side, exterior face
          wp2.add(wallNormal.mul( halfThick)),  // latch side, exterior face
          wp2.add(wallNormal.mul(-halfThick)),  // latch side, interior face
        ];

        // --- 1. Frame Jamb Corners (snap as 'endpoint') ---
        if (this.endpoint || this.allCorners) {
          frameCorners.forEach(c => snaps.push({ point: c, type: 'endpoint' }));
        }

        // --- 2. Hinge & Latch Centerline Points (wall CL at each jamb) ---
        if (this.endpoint) {
          snaps.push({ point: wp1, type: 'endpoint' });  // hinge point (wall CL)
          snaps.push({ point: wp2, type: 'endpoint' });  // latch point (wall CL)
        }

        // --- 3. Opening Center (midpoint of the rough opening) ---
        const openingCenter = wp1.midpoint(wp2);
        if (this.center) {
          snaps.push({ point: openingCenter, type: 'center' });
        }

        // --- 4. Face-center points (center of each face of the rough opening) ---
        if (this.midpoint) {
          // Mid-points along exterior and interior faces
          snaps.push({ point: frameCorners[0].midpoint(frameCorners[3]), type: 'midpoint' }); // interior face center
          snaps.push({ point: frameCorners[1].midpoint(frameCorners[2]), type: 'midpoint' }); // exterior face center
          // Mid-points of the two jamb edges
          snaps.push({ point: frameCorners[0].midpoint(frameCorners[1]), type: 'midpoint' }); // hinge jamb center
          snaps.push({ point: frameCorners[2].midpoint(frameCorners[3]), type: 'midpoint' }); // latch jamb center
          // Overall rough opening center (CL of the hole)
          snaps.push({ point: openingCenter, type: 'midpoint' });
        }

        // --- 5. Nearest on frame edges ---
        if (this.nearest) {
          for (let i = 0; i < 4; i++) {
            snaps.push({ point: this._nearestOnSegment(frameCorners[i], frameCorners[(i + 1) % 4], nearPoint), type: 'nearest' });
          }
        }

        // --- 6. Perpendicular on frame edges ---
        if (this.perpendicular && refPt) {
          for (let i = 0; i < 4; i++) {
            snaps.push({ point: this._perpendicularOnLine(frameCorners[i], frameCorners[(i + 1) % 4], refPt), type: 'perpendicular' });
          }
        }

        // --- 7. For doors: door panel swing arc start/end (hinge as center, width as radius) ---
        if (entity.kind === 'door' && this.endpoint) {
          const swingAngle = ((entity.swingAngle || 90) * Math.PI / 180);
          const panelDir = wallDir.mul(entity.width || 900);
          // Latch end at 0° (closed position)
          snaps.push({ point: wp1.add(panelDir.normalize().mul(entity.width || 900)), type: 'endpoint' });
          // Latch end at swingAngle (open position) — rotate panel around hinge
          const cos = Math.cos(swingAngle), sin = Math.sin(swingAngle);
          const swungDir = new Vec2(
            panelDir.x * cos - panelDir.y * sin,
            panelDir.x * sin + panelDir.y * cos
          ).normalize().mul(entity.width || 900);
          snaps.push({ point: wp1.add(swungDir), type: 'endpoint' });
        }
        break;
      }
    }
    return snaps;
  }
}