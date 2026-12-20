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

/**
 * High-Performance 2D Spatial R-Tree Index for CAD Blueprints
 * Enables O(log N) sub-millisecond queries for OSNAP, box selection, and frustum culling.
 */
export class SpatialIndex {
  constructor(maxEntries = 16) {
    this.maxEntries = Math.max(4, maxEntries);
    this.minEntries = Math.max(2, Math.floor(this.maxEntries * 0.4));
    this.root = this._createNode(true);
    this.entityBBoxMap = new Map();
    this._count = 0;
    this._searchStack = new Array(256);
  }

  _createNode(isLeaf = false) {
    return {
      isLeaf,
      children: [],
      minX: Infinity,
      minY: Infinity,
      maxX: -Infinity,
      maxY: -Infinity
    };
  }

  getEntityBBox(e) {
    if (!e) return null;
    if (typeof e.invalidateBounds === 'function') e.invalidateBounds();
    if (typeof e.invalidateCache === 'function') e.invalidateCache();
    delete e._bboxMinX;
    delete e._bboxMinY;
    delete e._bboxMaxX;
    delete e._bboxMaxY;
    delete e._cachedBounds;

    if (e.type === 'OPENING') {
      const p1 = e._worldP1 || e.p1;
      const p2 = e._worldP2 || e.p2;
      if (p1 && p2) {
        const pad = (e.width || 900) + (e._hostWallThickness || 200) + 100;
        return {
          minX: Math.min(p1.x, p2.x) - pad,
          minY: Math.min(p1.y, p2.y) - pad,
          maxX: Math.max(p1.x, p2.x) + pad,
          maxY: Math.max(p1.y, p2.y) + pad,
          entity: e
        };
      }
    }

    if (typeof e.getScalarBounds === 'function') {
      try {
        const sb = e.getScalarBounds();
        if (sb && sb.length === 4 && isFinite(sb[0]) && isFinite(sb[2])) {
          return {
            minX: sb[0],
            minY: sb[1],
            maxX: sb[2],
            maxY: sb[3],
            entity: e
          };
        }
      } catch (err) {}
    }

    if (typeof e.getBounds === 'function') {
      try {
        const b = e.getBounds();
        if (b && b.min && b.max && isFinite(b.min.x) && isFinite(b.max.x)) {
          return {
            minX: Math.min(b.min.x, b.max.x),
            minY: Math.min(b.min.y, b.max.y),
            maxX: Math.max(b.min.x, b.max.x),
            maxY: Math.max(b.min.y, b.max.y),
            entity: e
          };
        }
      } catch (err) {}
    }

    if (e.p1 && e.p2) {
      return {
        minX: Math.min(e.p1.x, e.p2.x),
        minY: Math.min(e.p1.y, e.p2.y),
        maxX: Math.max(e.p1.x, e.p2.x),
        maxY: Math.max(e.p1.y, e.p2.y),
        entity: e
      };
    }

    if (e.center && typeof e.radius === 'number') {
      const r = Math.abs(e.radius);
      return {
        minX: e.center.x - r,
        minY: e.center.y - r,
        maxX: e.center.x + r,
        maxY: e.center.y + r,
        entity: e
      };
    }

    if (e.position) {
      const hw = (e.width || 800) / 2;
      const hh = (e.height || 800) / 2;
      return {
        minX: e.position.x - hw,
        minY: e.position.y - hh,
        maxX: e.position.x + hw,
        maxY: e.position.y + hh,
        entity: e
      };
    }

    if ((e.points && e.points.length > 0) || (e.boundary && e.boundary.length > 0) || (e.boundaryPoints && e.boundaryPoints.length > 0)) {
      const pts = e.points || e.boundary || e.boundaryPoints;
      let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
      for (let i = 0; i < pts.length; i++) {
        const p = pts[i];
        if (p.x < minX) minX = p.x;
        if (p.x > maxX) maxX = p.x;
        if (p.y < minY) minY = p.y;
        if (p.y > maxY) maxY = p.y;
      }
      if (isFinite(minX)) {
        return { minX, minY, maxX, maxY, entity: e };
      }
    }

    if (e.basePoint) {
      return {
        minX: e.basePoint.x - 50000,
        minY: e.basePoint.y - 50000,
        maxX: e.basePoint.x + 50000,
        maxY: e.basePoint.y + 50000,
        entity: e
      };
    }

    return null;
  }

  load(entities) {
    this.clear();
    if (!entities || !entities.length) return;

    const items = [];
    for (let i = 0; i < entities.length; i++) {
      const e = entities[i];
      const bbox = this.getEntityBBox(e);
      if (bbox) {
        items.push(bbox);
        this.entityBBoxMap.set(e, bbox);
      }
    }

    if (!items.length) return;

    this.root = this._buildRTree(items);
    this._count = items.length;
  }

  _buildRTree(items) {
    if (items.length <= this.maxEntries) {
      const leaf = this._createNode(true);
      leaf.children = items;
      this._updateNodeBounds(leaf);
      return leaf;
    }

    items.sort((a, b) => (a.minX + a.maxX) - (b.minX + b.maxX));

    const numNodes = Math.ceil(items.length / this.maxEntries);
    const numSubLeaves = Math.ceil(Math.sqrt(numNodes));
    const itemsPerSlice = numSubLeaves * this.maxEntries;

    const slices = [];
    for (let i = 0; i < items.length; i += itemsPerSlice) {
      const slice = items.slice(i, i + itemsPerSlice);
      slice.sort((a, b) => (a.minY + a.maxY) - (b.minY + b.maxY));
      slices.push(slice);
    }

    const leaves = [];
    for (let s = 0; s < slices.length; s++) {
      const slice = slices[s];
      for (let j = 0; j < slice.length; j += this.maxEntries) {
        const chunk = slice.slice(j, j + this.maxEntries);
        const leaf = this._createNode(true);
        leaf.children = chunk;
        this._updateNodeBounds(leaf);
        leaves.push(leaf);
      }
    }

    return this._buildParentLevel(leaves);
  }

  _buildParentLevel(nodes) {
    if (nodes.length <= this.maxEntries) {
      const parent = this._createNode(false);
      parent.children = nodes;
      this._updateNodeBounds(parent);
      return parent;
    }

    const parentNodes = [];
    for (let i = 0; i < nodes.length; i += this.maxEntries) {
      const chunk = nodes.slice(i, i + this.maxEntries);
      const parent = this._createNode(false);
      parent.children = chunk;
      this._updateNodeBounds(parent);
      parentNodes.push(parent);
    }

    return this._buildParentLevel(parentNodes);
  }

  _updateNodeBounds(node) {
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (let i = 0; i < node.children.length; i++) {
      const child = node.children[i];
      if (child.minX < minX) minX = child.minX;
      if (child.minY < minY) minY = child.minY;
      if (child.maxX > maxX) maxX = child.maxX;
      if (child.maxY > maxY) maxY = child.maxY;
    }
    node.minX = minX;
    node.minY = minY;
    node.maxX = maxX;
    node.maxY = maxY;
  }

  search(minX, minY, maxX, maxY, outResults = null) {
    if (!this.root || this._count === 0) {
      if (outResults) {
        outResults.length = 0;
        return outResults;
      }
      return [];
    }

    const results = outResults ? outResults : [];
    if (outResults) results.length = 0;

    if (!this._searchStack) this._searchStack = new Array(256);
    let stackTop = 0;
    this._searchStack[stackTop++] = this.root;

    while (stackTop > 0) {
      const node = this._searchStack[--stackTop];

      if (node.maxX < minX || node.minX > maxX || node.maxY < minY || node.minY > maxY) {
        continue;
      }

      if (node.isLeaf) {
        const len = node.children.length;
        for (let i = 0; i < len; i++) {
          const item = node.children[i];
          if (item.maxX >= minX && item.minX <= maxX && item.maxY >= minY && item.minY <= maxY) {
            results.push(item.entity);
          }
        }
      } else {
        const len = node.children.length;
        if (stackTop + len > this._searchStack.length) {
          this._searchStack.length = Math.max(this._searchStack.length * 2, stackTop + len + 64);
        }
        for (let i = 0; i < len; i++) {
          this._searchStack[stackTop++] = node.children[i];
        }
      }
    }

    return results;
  }

  searchCircle(cx, cy, radius) {
    return this.search(cx - radius, cy - radius, cx + radius, cy + radius);
  }

  insert(entity) {
    if (!entity) return;
    const bbox = this.getEntityBBox(entity);
    if (!bbox) return;

    this.entityBBoxMap.set(entity, bbox);
    this._count++;

    if (!this.root || this.root.children.length === 0) {
      this.root = this._createNode(true);
      this.root.children.push(bbox);
      this._updateNodeBounds(this.root);
      return;
    }

    this._insertRecursive(this.root, bbox);
  }

  _insertRecursive(node, item) {
    if (node.isLeaf) {
      node.children.push(item);
      this._updateNodeBounds(node);
      return;
    }

    let bestChild = node.children[0];
    let minEnlargement = Infinity;

    for (let i = 0; i < node.children.length; i++) {
      const child = node.children[i];
      const newMinX = Math.min(child.minX, item.minX);
      const newMinY = Math.min(child.minY, item.minY);
      const newMaxX = Math.max(child.maxX, item.maxX);
      const newMaxY = Math.max(child.maxY, item.maxY);
      const currentArea = Math.max(0, child.maxX - child.minX) * Math.max(0, child.maxY - child.minY);
      const enlargedArea = Math.max(0, newMaxX - newMinX) * Math.max(0, newMaxY - newMinY);
      const enlargement = enlargedArea - currentArea;

      if (enlargement < minEnlargement) {
        minEnlargement = enlargement;
        bestChild = child;
      }
    }

    this._insertRecursive(bestChild, item);
    this._updateNodeBounds(node);
  }

  remove(entity) {
    if (!entity || !this.entityBBoxMap.has(entity)) return false;
    const bbox = this.entityBBoxMap.get(entity);
    this.entityBBoxMap.delete(entity);
    this._count--;
    const removed = this._removeRecursive(this.root, bbox);
    if (this.root && this.root.children.length === 0) {
      this.clear();
    }
    return removed;
  }

  _removeRecursive(node, item) {
    if (node.isLeaf) {
      const idx = node.children.indexOf(item);
      if (idx !== -1) {
        node.children.splice(idx, 1);
        this._updateNodeBounds(node);
        return true;
      }
      return false;
    }

    for (let i = 0; i < node.children.length; i++) {
      const child = node.children[i];
      if (item.minX >= child.minX && item.maxX <= child.maxX && item.minY >= child.minY && item.maxY <= child.maxY) {
        if (this._removeRecursive(child, item)) {
          this._updateNodeBounds(node);
          return true;
        }
      }
    }
    return false;
  }

  update(entity) {
    this.remove(entity);
    this.insert(entity);
  }

  clear() {
    this.root = this._createNode(true);
    this.entityBBoxMap.clear();
    this._count = 0;
  }

  get count() {
    return this._count;
  }
}
