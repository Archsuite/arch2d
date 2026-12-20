/**
 * Zyne3DGenerator.js
 * 
 * Native 2D-to-3D Parametric Architectural Geometry Generator for ZyneCAD.
 * Converts 2D Floor Plan CAD entities (Parametric Walls, Openings, Rooms, Slabs, Furniture)
 * into lightweight, watertight 3D Three.js BufferGeometry meshes.
 */

export class Zyne3DGenerator {
  constructor(options = {}) {
    this.defaultWallHeight = options.wallHeight || 2.80; // 2.80m standard ceiling
    this.defaultWallThickness = options.wallThickness || 0.15; // 150mm standard wall
    this.defaultSlabThickness = options.slabThickness || 0.20; // 200mm floor slab
    this.defaultDoorHeight = options.doorHeight || 2.10; // 2.10m header
    this.defaultWindowSill = options.windowSill || 0.90; // 900mm sill
    this.defaultWindowHeight = options.windowHeight || 1.20; // 1.20m window height
  }

  /**
   * Main synthesis pipeline: Parses 2D CAD entities array into 3D scene descriptors
   */
  generateScene(entities = []) {
    const sceneData = {
      walls: [],
      slabs: [],
      furniture: [],
      bounds: { minX: Infinity, maxX: -Infinity, minZ: Infinity, maxZ: -Infinity }
    };

    if (!Array.isArray(entities) || entities.length === 0) {
      return sceneData;
    }

    // 1. Determine Unit Scaling Factor (Detect if CAD is in Millimeters or Meters)
    let maxCoord = 0;
    entities.forEach(e => {
      if (!e) return;
      if (e.p1) maxCoord = Math.max(maxCoord, Math.abs(e.p1.x || 0), Math.abs(e.p1.y || 0));
      if (e.p2) maxCoord = Math.max(maxCoord, Math.abs(e.p2.x || 0), Math.abs(e.p2.y || 0));
      if (e.x !== undefined) maxCoord = Math.max(maxCoord, Math.abs(e.x), Math.abs(e.y || 0));
      if (e.poly && Array.isArray(e.poly)) {
        e.poly.forEach(p => maxCoord = Math.max(maxCoord, Math.abs(p.x || 0), Math.abs(p.y || 0)));
      }
      if (e.points && Array.isArray(e.points)) {
        e.points.forEach(p => maxCoord = Math.max(maxCoord, Math.abs(p.x || 0), Math.abs(p.y || 0)));
      }
    });

    // If coordinates exceed 50, standard CAD unit is millimeters (e.g. 7374mm) -> convert to meters (/1000)
    const toMeters = maxCoord > 50 ? 0.001 : 1.0;

    // 2. Classify entities by architectural role
    const walls = [];
    const columns = [];
    const openings = [];
    const rooms = [];
    const furniture = [];

    for (const e of entities) {
      if (!e) continue;
      const type = (e.type || '').toUpperCase();
      if (type === 'WALL') {
        walls.push(e);
      } else if (type === 'COLUMN') {
        columns.push(e);
      } else if (type === 'OPENING') {
        openings.push(e);
      } else if (type === 'ROOM') {
        rooms.push(e);
      } else if (type === 'INSERT') {
        furniture.push(e);
      }
    }

    // 3. Associate Openings with their Parent Walls
    const wallMap = new Map();
    walls.forEach((w, idx) => {
      const p1 = { x: (w.p1?.x || 0) * toMeters, y: (w.p1?.y || 0) * toMeters };
      const p2 = { x: (w.p2?.x || 0) * toMeters, y: (w.p2?.y || 0) * toMeters };
      const rawThick = w.thickness || (w.wallLayers ? w.wallLayers.reduce((s, l) => s + (parseFloat(l.thickness)||0), 0) : 150);
      const thickness = rawThick > 5 ? rawThick * 0.001 : rawThick || this.defaultWallThickness;
      const rawHeight = w.height || 2800;
      const height = rawHeight > 20 ? rawHeight * 0.001 : rawHeight || this.defaultWallHeight;
      const id = w.id || `wall_${idx}`;

      wallMap.set(id, {
        id,
        raw: w,
        p1,
        p2,
        thickness,
        height,
        hostedOpenings: []
      });
    });

    openings.forEach(op => {
      const rawWidth = op.width || 900;
      const width = rawWidth > 20 ? rawWidth * 0.001 : rawWidth;
      const rawSill = op.tagSill !== undefined ? op.tagSill : (op.sillHeight !== undefined ? op.sillHeight : (op.kind === 'window' ? 900 : 0));
      const sillH = rawSill > 20 ? rawSill * 0.001 : rawSill;
      const rawHeight = op.tagHeight !== undefined ? op.tagHeight : (op.height || (op.kind === 'window' ? 1200 : 2100));
      const height = rawHeight > 20 ? rawHeight * 0.001 : rawHeight;
      const rawOffset = (op.offset || 0) * toMeters;

      const normOp = {
        id: op.id,
        wallId: op.wallId,
        kind: (op.kind || op.openingType || 'door').toLowerCase(),
        offset: rawOffset,
        width,
        height,
        sillHeight: sillH,
        doorType: op.doorType || 'single',
        doorPanelStyle: op.doorPanelStyle || 'flush',
        windowShape: op.windowShape || 'rectangle',
        x: op.x !== undefined ? op.x * toMeters : undefined,
        y: op.y !== undefined ? op.y * toMeters : undefined
      };

      if (normOp.wallId && wallMap.has(normOp.wallId)) {
        wallMap.get(normOp.wallId).hostedOpenings.push(normOp);
      } else {
        // Geometric proximity matching
        let bestWall = null;
        let minDist = 0.6; // 600mm tolerance
        const opPos = { x: normOp.x || 0, y: normOp.y || 0 };

        for (const [id, entry] of wallMap.entries()) {
          const d = this.distPointToSegment(opPos.x, opPos.y, entry.p1, entry.p2);
          if (d < minDist) {
            minDist = d;
            bestWall = entry;
          }
        }
        if (bestWall) {
          bestWall.hostedOpenings.push(normOp);
        }
      }
    });

    // 4. Extrude Parametric Walls with Clean Window/Door Cutouts
    for (const [id, entry] of wallMap.entries()) {
      const wallMeshes = this.extrudeParametricWall(entry, entry.hostedOpenings);
      sceneData.walls.push(...wallMeshes);
      this.updateBounds(sceneData.bounds, entry.p1);
      this.updateBounds(sceneData.bounds, entry.p2);
    }

    // 5. Extrude Parametric Structural Columns
    columns.forEach(col => {
      const cMesh = this.extrudeColumn(col, toMeters);
      if (cMesh) {
        sceneData.walls.push(cMesh);
        this.updateBounds(sceneData.bounds, { x: (col.position?.x || 0) * toMeters, y: (col.position?.y || 0) * toMeters });
      }
    });

    // 6. Extrude Room Floor Slabs
    rooms.forEach(r => {
      const pts = r.points || r.boundary || r.poly || [];
      if (Array.isArray(pts) && pts.length >= 3) {
        const slab = this.extrudeRoomSlab(r, pts, toMeters);
        if (slab) sceneData.slabs.push(slab);
      }
    });

    // 7. Map Furniture / Fixture Blocks
    furniture.forEach(f => {
      const item = this.mapFurnitureBlock(f, toMeters);
      if (item) sceneData.furniture.push(item);
    });

    return sceneData;
  }

  /**
   * Extrudes a 2D Parametric Column into a 3D Structural Pillar
   */
  extrudeColumn(col, toMeters) {
    const rawW = col.width || 400;
    const rawD = col.depth || 400;
    const w = rawW > 5 ? rawW * toMeters : rawW;
    const d = rawD > 5 ? rawD * toMeters : rawD;
    const height = this.defaultWallHeight;
    const posX = (col.position?.x || 0) * toMeters;
    const posZ = (col.position?.y || 0) * toMeters;
    const rot = (col.rotation || 0) * (Math.PI / 180);

    return {
      type: 'COLUMN_3D',
      name: `Column (${Math.round(rawW)}x${Math.round(rawD)}mm)`,
      shape: col.shape || 'rectangular',
      w,
      h: height,
      d,
      x: posX,
      y: height / 2,
      z: posZ,
      rotY: -rot,
      mat: 'concrete'
    };
  }

  /**
   * Sub-divides a 2D wall into solid left/right segments, sill, lintel, and door/window frame
   */
  extrudeParametricWall(wallEntry, hostedOpenings = []) {
    const p1 = wallEntry.p1;
    const p2 = wallEntry.p2;
    const thickness = wallEntry.thickness;
    const height = wallEntry.height;
    const wallMat = 'plaster';

    const dx = p2.x - p1.x;
    const dy = p2.y - p1.y;
    const wallLength = Math.hypot(dx, dy);
    if (wallLength < 0.05) return []; // Ignore micro-walls

    const angle = Math.atan2(dy, dx);
    const uX = dx / wallLength;
    const uY = dy / wallLength;

    // If no openings, return a single continuous solid 3D wall
    if (!hostedOpenings || hostedOpenings.length === 0) {
      return [{
        type: 'WALL_SEGMENT',
        name: `Wall (${wallLength.toFixed(2)}m)`,
        w: wallLength,
        h: height,
        d: thickness,
        x: (p1.x + p2.x) / 2,
        y: height / 2,
        z: (p1.y + p2.y) / 2,
        rotY: -angle,
        mat: wallMat
      }];
    }

    // Calculate parametric center distances along wall
    const cuts = [];
    hostedOpenings.forEach(op => {
      let centerDist = op.offset;
      if (centerDist === 0 && op.x !== undefined) {
        // Project coordinate onto wall line
        const relX = op.x - p1.x;
        const relY = op.y - p1.y;
        centerDist = relX * uX + relY * uY;
      }
      
      const opWidth = op.width || 0.90;
      const startDist = Math.max(0, centerDist - opWidth / 2);
      const endDist = Math.min(wallLength, centerDist + opWidth / 2);
      
      if (endDist > startDist) {
        cuts.push({
          start: startDist,
          end: endDist,
          width: endDist - startDist,
          centerDist: (startDist + endDist) / 2,
          opening: op
        });
      }
    });

    // Sort cuts along wall
    cuts.sort((a, b) => a.start - b.start);

    const wallSegments = [];
    let curDist = 0;

    for (let i = 0; i < cuts.length; i++) {
      const cut = cuts[i];

      // 1. Solid Wall segment BEFORE opening
      if (cut.start > curDist + 0.02) {
        const segLen = cut.start - curDist;
        const segCenterDist = curDist + segLen / 2;
        const cx = p1.x + uX * segCenterDist;
        const cz = p1.y + uY * segCenterDist;
        wallSegments.push({
          type: 'WALL_SEGMENT',
          name: `Wall Segment`,
          w: segLen,
          h: height,
          d: thickness,
          x: cx,
          y: height / 2,
          z: cz,
          rotY: -angle,
          mat: wallMat
        });
      }

      // 2. Opening Sub-Assemblies
      const op = cut.opening;
      const isDoor = op.kind === 'door' || op.kind === 'pocket';
      const sillH = isDoor ? 0 : (op.sillHeight !== undefined ? op.sillHeight : this.defaultWindowSill);
      const openH = op.height || (isDoor ? this.defaultDoorHeight : this.defaultWindowHeight);
      const lintelBase = sillH + openH;

      const opCx = p1.x + uX * cut.centerDist;
      const opCz = p1.y + uY * cut.centerDist;

      // Bottom Sill Wall (for Windows)
      if (sillH > 0.02) {
        wallSegments.push({
          type: 'SILL_WALL',
          name: `Window Sill`,
          w: cut.width,
          h: sillH,
          d: thickness,
          x: opCx,
          y: sillH / 2,
          z: opCz,
          rotY: -angle,
          mat: wallMat
        });
      }

      // Top Lintel Wall (above opening up to ceiling)
      if (height > lintelBase + 0.02) {
        const lintelH = height - lintelBase;
        wallSegments.push({
          type: 'LINTEL_WALL',
          name: `Top Lintel`,
          w: cut.width,
          h: lintelH,
          d: thickness,
          x: opCx,
          y: lintelBase + lintelH / 2,
          z: opCz,
          rotY: -angle,
          mat: wallMat
        });
      }

      // 3D Door / Window Assembly
      wallSegments.push({
        type: isDoor ? 'DOOR_3D' : 'WINDOW_3D',
        name: isDoor ? `Door (${cut.width.toFixed(2)}m)` : `Window (${cut.width.toFixed(2)}m)`,
        w: cut.width,
        h: openH,
        d: thickness * 0.45,
        x: opCx,
        y: sillH + openH / 2,
        z: opCz,
        rotY: -angle,
        mat: isDoor ? 'wood' : 'glass',
        isGlass: !isDoor,
        doorType: op.doorType,
        windowShape: op.windowShape
      });

      curDist = cut.end;
    }

    // 3. Final Wall segment AFTER last opening
    if (wallLength > curDist + 0.02) {
      const segLen = wallLength - curDist;
      const segCenterDist = curDist + segLen / 2;
      const cx = p1.x + uX * segCenterDist;
      const cz = p1.y + uY * segCenterDist;
      wallSegments.push({
        type: 'WALL_SEGMENT',
        name: `Wall Segment`,
        w: segLen,
        h: height,
        d: thickness,
        x: cx,
        y: height / 2,
        z: cz,
        rotY: -angle,
        mat: wallMat
      });
    }

    return wallSegments;
  }

  /**
   * Extrudes a 2D Room Polygon into a 3D Architectural Floor Slab
   */
  extrudeRoomSlab(room, pts, toMeters) {
    if (!pts || pts.length < 3) return null;
    const pts2D = pts.map(p => [p.x * toMeters, p.y * toMeters]);

    let floorMat = 'wood';
    const name = (room.name || '').toLowerCase();
    if (name.includes('bath') || name.includes('toilet') || name.includes('wc')) floorMat = 'concrete';
    else if (name.includes('kitchen') || name.includes('dining')) floorMat = 'terracotta';
    else if (name.includes('garage') || name.includes('patio') || name.includes('balcony')) floorMat = 'concrete';
    else if (name.includes('garden') || name.includes('lawn')) floorMat = 'grass';

    return {
      type: 'ROOM_SLAB',
      name: room.name ? `Floor: ${room.name}` : 'Floor Slab',
      pts: pts2D,
      thickness: this.defaultSlabThickness,
      elevation: 0,
      mat: floorMat
    };
  }

  /**
   * Maps 2D CAD furniture / tree blocks to 3D proxy components
   */
  mapFurnitureBlock(block, toMeters) {
    const pos = { x: (block.position?.x || block.x || 0) * toMeters, y: (block.position?.y || block.y || 0) * toMeters };
    const name = (block.blockName || block.name || '').toLowerCase();
    const rot = (block.rotation || 0) * (Math.PI / 180);

    if (name.includes('tree') || name.includes('plant') || name.includes('flora')) {
      return {
        type: 'TREE_3D',
        name: 'Landscape Tree',
        x: pos.x,
        z: pos.y,
        scale: block.scale?.x || 1.1,
        rotY: rot
      };
    }

    const scaleX = (block.scale?.x || 1.0);
    const scaleY = (block.scale?.y || 1.0);

    // Bed fixture
    if (name.includes('bed')) {
      return {
        type: 'FURNITURE_3D',
        name: 'Bed Assembly',
        w: 1.8 * scaleX,
        h: 0.65,
        d: 2.0 * scaleY,
        x: pos.x,
        y: 0.325,
        z: pos.y,
        rotY: -rot,
        mat: 'wood'
      };
    }

    // Sofa fixture
    if (name.includes('sofa') || name.includes('couch')) {
      return {
        type: 'FURNITURE_3D',
        name: 'Sofa',
        w: 2.2 * scaleX,
        h: 0.75,
        d: 0.9 * scaleY,
        x: pos.x,
        y: 0.375,
        z: pos.y,
        rotY: -rot,
        mat: 'wood'
      };
    }

    // Dining table
    if (name.includes('table') || name.includes('dining')) {
      return {
        type: 'FURNITURE_3D',
        name: 'Dining Table',
        w: 1.6 * scaleX,
        h: 0.75,
        d: 0.9 * scaleY,
        x: pos.x,
        y: 0.375,
        z: pos.y,
        rotY: -rot,
        mat: 'wood'
      };
    }

    // Bathtub / Sanitary
    if (name.includes('bath') || name.includes('tub')) {
      return {
        type: 'FURNITURE_3D',
        name: 'Bathtub',
        w: 1.7 * scaleX,
        h: 0.55,
        d: 0.75 * scaleY,
        x: pos.x,
        y: 0.275,
        z: pos.y,
        rotY: -rot,
        mat: 'concrete'
      };
    }

    return {
      type: 'FURNITURE_3D',
      name: block.blockName || 'Fixture Block',
      w: 0.9 * scaleX,
      h: 0.85,
      d: 0.9 * scaleY,
      x: pos.x,
      y: 0.425,
      z: pos.y,
      rotY: -rot,
      mat: 'wood'
    };
  }

  distPointToSegment(px, py, p1, p2) {
    if (!p1 || !p2) return Infinity;
    const l2 = (p2.x - p1.x) ** 2 + (p2.y - p1.y) ** 2;
    if (l2 === 0) return Math.hypot(px - p1.x, py - p1.y);
    let t = ((px - p1.x) * (p2.x - p1.x) + (py - p1.y) * (p2.y - p1.y)) / l2;
    t = Math.max(0, Math.min(1, t));
    return Math.hypot(px - (p1.x + t * (p2.x - p1.x)), py - (p1.y + t * (p2.y - p1.y)));
  }

  updateBounds(bounds, pt) {
    if (!pt) return;
    bounds.minX = Math.min(bounds.minX, pt.x);
    bounds.maxX = Math.max(bounds.maxX, pt.x);
    bounds.minZ = Math.min(bounds.minZ, pt.y);
    bounds.maxZ = Math.max(bounds.maxZ, pt.y);
  }
}
