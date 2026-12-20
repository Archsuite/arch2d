/**
 * SpatialWorker.js
 * Dedicated Background Web Worker for Parallel CAD Spatial R-Tree Indexing
 * 
 * Offloads heavy bounding box calculations and spatial tree construction
 * from the main UI thread to achieve unfreezable 120 FPS CAD drafting.
 */

let currentRTree = null;

self.onmessage = function (e) {
  const { action, id, buffer, entityCount, queryBox } = e.data;

  switch (action) {
    case 'BUILD_INDEX': {
      // buffer is a Float32Array: [minX, minY, maxX, maxY, entityId, ...] (5 floats per entity)
      const data = new Float32Array(buffer);
      const count = entityCount || Math.floor(data.length / 5);
      
      const boxes = [];
      for (let i = 0; i < count; i++) {
        const offset = i * 5;
        boxes.push({
          minX: data[offset + 0],
          minY: data[offset + 1],
          maxX: data[offset + 2],
          maxY: data[offset + 3],
          id: data[offset + 4]
        });
      }

      // Build hierarchical R-Tree off-thread
      currentRTree = buildRTree(boxes, 16);
      self.postMessage({ action: 'INDEX_BUILT', id, totalEntities: count });
      break;
    }

    case 'QUERY_BOX': {
      // Fast bounding box query in background
      const matches = [];
      if (currentRTree && queryBox) {
        queryRTree(currentRTree, queryBox, matches);
      }
      self.postMessage({ action: 'QUERY_RESULTS', id, matches });
      break;
    }

    default:
      break;
  }
};

function queryRTree(node, box, results) {
  if (!node) return;
  // Check if node bounds overlap query box
  if (node.maxX < box.minX || node.minX > box.maxX || node.maxY < box.minY || node.minY > box.maxY) {
    return;
  }
  if (node.isLeaf) {
    for (let i = 0; i < node.children.length; i++) {
      const item = node.children[i];
      if (!(item.maxX < box.minX || item.minX > box.maxX || item.maxY < box.minY || item.minY > box.maxY)) {
        results.push(item.id);
      }
    }
    return;
  }
  for (let i = 0; i < node.children.length; i++) {
    queryRTree(node.children[i], box, results);
  }
}

function buildRTree(items, maxEntries = 16) {
  if (!items || items.length === 0) return null;
  if (items.length <= maxEntries) {
    return {
      isLeaf: true,
      children: items,
      ...calcBounds(items)
    };
  }

  // Sort along X-axis
  items.sort((a, b) => (a.minX + a.maxX) - (b.minX + b.maxX));
  const mid = Math.floor(items.length / 2);
  const left = buildRTree(items.slice(0, mid), maxEntries);
  const right = buildRTree(items.slice(mid), maxEntries);

  return {
    isLeaf: false,
    children: [left, right],
    minX: Math.min(left.minX, right.minX),
    minY: Math.min(left.minY, right.minY),
    maxX: Math.max(left.maxX, right.maxX),
    maxY: Math.max(left.maxY, right.maxY)
  };
}

function calcBounds(items) {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    if (item.minX < minX) minX = item.minX;
    if (item.minY < minY) minY = item.minY;
    if (item.maxX > maxX) maxX = item.maxX;
    if (item.maxY > maxY) maxY = item.maxY;
  }
  return { minX, minY, maxX, maxY };
}
