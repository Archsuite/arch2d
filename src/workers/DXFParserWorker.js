/**
 * DXFParserWorker.js
 * Dedicated Background Web Worker for Parallel DXF Parsing
 * 
 * Offloads tokenization, entity parsing, and metadata decoding from
 * the main UI thread to maintain 120 FPS drafting responsiveness.
 */

import { DXFHandler } from '../io/DXFHandler.js';

self.onmessage = function (e) {
  const { action, id, content } = e.data;

  if (action === 'PARSE_DXF') {
    try {
      const startTime = performance.now();
      const parsed = DXFHandler.parse(content);
      const parseDuration = performance.now() - startTime;

      // Extract layers as plain serializable array
      const layersArray = [];
      if (parsed.layers instanceof Map) {
        parsed.layers.forEach((l, name) => {
          layersArray.push({
            name,
            color: l.color,
            visible: l.visible,
            frozen: l.frozen,
            locked: l.locked,
            linetype: l.linetype,
            lineweight: l.lineweight,
            vpColor: l.vpColor,
            plot: l.plot,
            description: l.description,
            discipline: l.discipline
          });
        });
      }

      // Convert blocks Map to plain object for transfer
      let blocksObj = null;
      if (parsed.metadata && parsed.metadata.blocks) {
        blocksObj = {};
        const forEachWorkerBlock = (blk, bname) => {
          if (!blk) return;
          const views = {};
          if (blk.views) {
            for (const [vk, ventities] of Object.entries(blk.views)) {
              if (Array.isArray(ventities)) {
                views[vk] = ventities.map(ent => (typeof ent.serialize === 'function' ? ent.serialize() : ent));
              }
            }
          }
          blocksObj[bname] = {
            name: blk.name || bname,
            category: blk.category || 'Architecture',
            dimensions: blk.dimensions || null,
            tags: blk.tags || [],
            basePoint: blk.basePoint ? { x: blk.basePoint.x, y: blk.basePoint.y } : { x: 0, y: 0 },
            entities: (blk.entities || []).map(ent => (typeof ent.serialize === 'function' ? ent.serialize() : ent)),
            views: Object.keys(views).length > 0 ? views : null,
            isCustom: !!blk.isCustom,
            attributes: blk.attributes || [],
            stretchParameters: blk.stretchParameters || []
          };
        };
        if (parsed.metadata.blocks instanceof Map) {
          parsed.metadata.blocks.forEach(forEachWorkerBlock);
        } else if (typeof parsed.metadata.blocks === 'object') {
          for (const [bname, blk] of Object.entries(parsed.metadata.blocks)) {
            forEachWorkerBlock(blk, bname);
          }
        }
      }

      const cleanMetadata = parsed.metadata ? { ...parsed.metadata } : {};
      if (blocksObj) {
        cleanMetadata.blocks = blocksObj;
      }

      // Serialize entities so they cross worker boundaries safely
      const serializedEntities = parsed.entities.map(ent => {
        if (typeof ent.serialize === 'function') {
          return ent.serialize();
        }
        return { ...ent };
      });

      self.postMessage({
        action: 'DXF_PARSED',
        id,
        success: true,
        parseDuration,
        result: {
          entities: serializedEntities,
          layers: layersArray,
          metadata: cleanMetadata
        }
      });
    } catch (err) {
      self.postMessage({
        action: 'DXF_PARSED',
        id,
        success: false,
        error: err.message || String(err)
      });
    }
  } else if (action === 'WRITE_DXF') {
    try {
      const { entities: rawEntities, layers: rawLayers, metadata: rawMetadata } = e.data;
      const startTime = performance.now();

      // Hydrate entities for writing
      const entities = (rawEntities || []).map(d => DXFHandler.deserializeEntity(d)).filter(Boolean);

      // Hydrate layers Map
      const layers = new Map();
      if (Array.isArray(rawLayers)) {
        rawLayers.forEach(l => {
          layers.set(l.name, l);
        });
      }

      // Hydrate blocks Map in metadata
      const metadata = rawMetadata ? { ...rawMetadata } : {};
      if (metadata.blocks && typeof metadata.blocks === 'object' && !(metadata.blocks instanceof Map)) {
        const blocksMap = new Map();
        for (const [bname, bdata] of Object.entries(metadata.blocks)) {
          if (!bdata) continue;
          const views = {};
          if (bdata.views) {
            for (const [vk, vEnts] of Object.entries(bdata.views)) {
              if (Array.isArray(vEnts)) {
                views[vk] = vEnts.map(d => DXFHandler.deserializeEntity(d)).filter(Boolean);
              }
            }
          }
          const ents = (bdata.entities || []).map(d => DXFHandler.deserializeEntity(d)).filter(Boolean);
          const blockObj = {
            ...bdata,
            entities: ents,
            views
          };
          blocksMap.set(bname, blockObj);
        }
        metadata.blocks = blocksMap;
      }

      // Write DXF string in worker thread
      const dxf = DXFHandler.write(entities, layers, metadata);
      const writeDuration = performance.now() - startTime;

      self.postMessage({
        action: 'DXF_WRITTEN',
        id,
        success: true,
        writeDuration,
        dxf
      });
    } catch (err) {
      self.postMessage({
        action: 'DXF_WRITTEN',
        id,
        success: false,
        error: err.message || String(err)
      });
    }
  }
};

