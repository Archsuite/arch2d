/**
 * ProjectFileManager.js
 * 
 * Unified File System, Official .acp Project Bundler, Atomic Safe-Writer,
 * Lock Guard & Drawing Recovery Engine for Narra2D.
 * 
 * Works seamlessly across Desktop (Electron native IPC) and SaaS Web
 * (Local File System Access API & IndexedDB) with ZERO cloud dependency.
 */

import { DXFHandler } from './DXFHandler.js';
import JSZipLib from 'jszip';
const JSZip = JSZipLib?.default || JSZipLib;

export class ProjectFileManager {
  static FORMAT_NAME = 'Narra2D';
  static FILE_EXT = '.acp';
  static VERSION = '1.0';

  /**
   * Fast 32-bit CRC checksum for verifying file data integrity and detecting bit rot
   */
  static computeChecksum(str) {
    if (!str) return '00000000';
    let crc = 0 ^ (-1);
    for (let i = 0; i < str.length; i++) {
      crc = (crc >>> 8) ^ ProjectFileManager._crcTable[(crc ^ str.charCodeAt(i)) & 0xFF];
    }
    return ((crc ^ (-1)) >>> 0).toString(16).padStart(8, '0');
  }

  static _crcTable = (() => {
    let c;
    const table = [];
    for (let n = 0; n < 256; n++) {
      c = n;
      for (let k = 0; k < 8; k++) {
        c = ((c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1));
      }
      table[n] = c;
    }
    return table;
  })();

  /**
   * Serializes project to high-fidelity .acp JSON string with embedded fail-safe DXF
   */
  static serializeACP({ projectName, entities, layers, metadata, blocks, thumbnail, dxfString, appVersion, xrefs }) {
    const safeName = projectName || 'Untitled Project';
    const timestamp = new Date().toISOString();

    // Convert layers Map or Object to serializable array
    const layersList = [];
    if (layers instanceof Map) {
      layers.forEach((l, name) => {
        layersList.push({ ...l, name: l.name || name });
      });
    } else if (layers && typeof layers === 'object') {
      Object.entries(layers).forEach(([name, l]) => {
        layersList.push({ ...l, name: l.name || name });
      });
    }

    // Convert blocks Map to object with serialized entities
    const serializeEntityItem = (e) => (typeof e?.toJSON === 'function' ? e.toJSON() : (typeof e?.serialize === 'function' ? e.serialize() : e));
    const serializeBlockDef = (b) => {
      if (!b) return b;
      const copy = { ...b };
      if (Array.isArray(b.entities)) {
        copy.entities = b.entities.map(serializeEntityItem);
      }
      if (b.views && typeof b.views === 'object') {
        const vCopy = {};
        for (const [vk, vEnts] of Object.entries(b.views)) {
          vCopy[vk] = Array.isArray(vEnts) ? vEnts.map(serializeEntityItem) : vEnts;
        }
        copy.views = vCopy;
      }
      return copy;
    };

    const blocksObj = {};
    if (blocks instanceof Map) {
      blocks.forEach((b, name) => { blocksObj[name] = serializeBlockDef(b); });
    } else if (blocks && typeof blocks === 'object') {
      Object.entries(blocks).forEach(([name, b]) => { blocksObj[name] = serializeBlockDef(b); });
    }

    // Prepare payload body
    const payload = {
      format: ProjectFileManager.FORMAT_NAME,
      version: ProjectFileManager.VERSION,
      fileType: 'acp',
      appVersion: appVersion || '2026.1',
      projectName: safeName,
      timestamp,
      thumbnail: thumbnail || null,
      metadata: metadata || {},
      layers: layersList,
      blocks: blocksObj,
      entities: Array.isArray(entities) ? entities.map(e => (typeof e?.toJSON === 'function' ? e.toJSON() : (typeof e?.serialize === 'function' ? e.serialize() : e))) : [],
      xrefs: xrefs || metadata?.xrefs || {},
      dxf: dxfString || ''
    };

    const jsonStr = JSON.stringify(payload);
    const checksum = ProjectFileManager.computeChecksum(jsonStr);

    // Re-inject checksum at top level
    payload.checksum = checksum;
    return JSON.stringify(payload);
  }

  /**
   * Serializes project to a compressed .acp ZIP bundle (Uint8Array).
   * Images are deduplicated and stored as raw binary files under media/
   * while vectors, layers, and metadata are packaged inside project.json.
   */
  static async serializeACPBundled({
    projectName,
    entities,
    layers,
    metadata = {},
    blocks,
    thumbnail,
    dxfString = '',
    appVersion
  }) {
    const zip = new JSZip();
    const safeName = projectName || 'Untitled Project';
    const timestamp = new Date().toISOString();

    // 1. Process projectMedia and extract images to media/ folder
    const mediaList = [];
    const mediaMap = new Map(); // mediaId -> relative path in zip

    const rawMedia = Array.isArray(metadata?.projectMedia) ? metadata.projectMedia : [];
    for (let i = 0; i < rawMedia.length; i++) {
      const item = rawMedia[i];
      if (!item) continue;
      const mediaId = item.id || `media_${i}_${Date.now()}`;
      let ext = 'png';
      if (item.type) {
        const parts = item.type.split('/');
        if (parts[1]) ext = parts[1].replace('jpeg', 'jpg').replace('svg+xml', 'svg');
      } else if (item.name && item.name.includes('.')) {
        ext = item.name.split('.').pop().toLowerCase();
      }

      const mediaFileName = `${mediaId}.${ext}`;
      const mediaPath = `media/${mediaFileName}`;

      if (item.dataUrl && typeof item.dataUrl === 'string') {
        const commaIdx = item.dataUrl.indexOf(',');
        if (commaIdx !== -1) {
          const b64Data = item.dataUrl.substring(commaIdx + 1);
          zip.file(mediaPath, b64Data, { base64: true });
        }
      }

      // Store lean descriptor in metadata without duplicate multi-megabyte string
      const { dataUrl, ...descriptor } = item;
      descriptor.id = mediaId;
      descriptor.mediaPath = mediaPath;
      mediaList.push(descriptor);
      mediaMap.set(mediaId, mediaPath);
    }

    // 2. Clone metadata and update projectMedia with lean descriptors
    const metaCopy = JSON.parse(JSON.stringify(metadata || {}));
    metaCopy.projectMedia = mediaList;

    // 3. Serialize entities with deduplicated mediaId references
    const serializedEntities = (Array.isArray(entities) ? entities : []).map(e => {
      if (!e) return e;
      const ser = (typeof e.toJSON === 'function') ? e.toJSON() : ((typeof e.serialize === 'function') ? e.serialize() : e);
      if (!ser) return ser;

      // Auto-extract orphan dataUrls on shapes that were not registered in projectMedia
      if (ser.type === 'PRESENTATION_SHAPE' && ser.imageFill && typeof ser.imageFill === 'string' && ser.imageFill.startsWith('data:')) {
        let existingId = null;
        for (const [mid, path] of mediaMap.entries()) {
          const rawItem = rawMedia.find(m => m.id === mid);
          if (rawItem && rawItem.dataUrl === ser.imageFill) {
            existingId = mid;
            break;
          }
        }
        if (!existingId) {
          existingId = `media_auto_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`;
          let ext = 'png';
          if (ser.imageFill.startsWith('data:image/jpeg')) ext = 'jpg';
          else if (ser.imageFill.startsWith('data:image/webp')) ext = 'webp';
          const mediaPath = `media/${existingId}.${ext}`;
          const commaIdx = ser.imageFill.indexOf(',');
          if (commaIdx !== -1) {
            zip.file(mediaPath, ser.imageFill.substring(commaIdx + 1), { base64: true });
          }
          mediaList.push({
            id: existingId,
            name: `Imported_${existingId}`,
            type: ext === 'jpg' ? 'image/jpeg' : `image/${ext}`,
            mediaPath
          });
          mediaMap.set(existingId, mediaPath);
        }
        ser.mediaId = existingId;
        ser.imageFill = null;
      } else if (ser.type === 'IMAGE' && ser.url && typeof ser.url === 'string' && ser.url.startsWith('data:')) {
        let existingId = null;
        for (const [mid, path] of mediaMap.entries()) {
          const rawItem = rawMedia.find(m => m.id === mid);
          if (rawItem && rawItem.dataUrl === ser.url) {
            existingId = mid;
            break;
          }
        }
        if (!existingId) {
          existingId = `media_auto_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`;
          let ext = 'png';
          if (ser.url.startsWith('data:image/jpeg')) ext = 'jpg';
          else if (ser.url.startsWith('data:image/webp')) ext = 'webp';
          const mediaPath = `media/${existingId}.${ext}`;
          const commaIdx = ser.url.indexOf(',');
          if (commaIdx !== -1) {
            zip.file(mediaPath, ser.url.substring(commaIdx + 1), { base64: true });
          }
          mediaList.push({
            id: existingId,
            name: `Imported_${existingId}`,
            type: ext === 'jpg' ? 'image/jpeg' : `image/${ext}`,
            mediaPath
          });
          mediaMap.set(existingId, mediaPath);
        }
        ser.mediaId = existingId;
        ser.url = null;
      }
      return ser;
    });

    // 4. Sanitize customEntities in metadata to prevent string duplication
    if (Array.isArray(metaCopy.customEntities)) {
      metaCopy.customEntities = metaCopy.customEntities.map(ce => {
        if (!ce) return ce;
        let cCopy = ce;
        if (ce.imageFill && typeof ce.imageFill === 'string' && ce.imageFill.startsWith('data:')) {
          cCopy = { ...ce, imageFill: null };
        }
        if (ce.url && typeof ce.url === 'string' && ce.url.startsWith('data:')) {
          cCopy = { ...cCopy, url: null };
        }
        return cCopy;
      });
    }

    // Convert layers Map or Object to serializable array
    const layersList = [];
    if (layers instanceof Map) {
      layers.forEach((l, name) => { layersList.push({ ...l, name: l.name || name }); });
    } else if (layers && typeof layers === 'object') {
      Object.entries(layers).forEach(([name, l]) => { layersList.push({ ...l, name: l.name || name }); });
    }

    // Convert blocks Map to object with serialized entities
    const serializeEntityItem = (e) => (typeof e?.toJSON === 'function' ? e.toJSON() : (typeof e?.serialize === 'function' ? e.serialize() : e));
    const serializeBlockDef = (b) => {
      if (!b) return b;
      const copy = { ...b };
      if (Array.isArray(b.entities)) {
        copy.entities = b.entities.map(serializeEntityItem);
      }
      if (b.views && typeof b.views === 'object') {
        const vCopy = {};
        for (const [vk, vEnts] of Object.entries(b.views)) {
          vCopy[vk] = Array.isArray(vEnts) ? vEnts.map(serializeEntityItem) : vEnts;
        }
        copy.views = vCopy;
      }
      return copy;
    };

    const blocksObj = {};
    if (blocks instanceof Map) {
      blocks.forEach((b, name) => { blocksObj[name] = serializeBlockDef(b); });
    } else if (blocks && typeof blocks === 'object') {
      Object.entries(blocks).forEach(([name, b]) => { blocksObj[name] = serializeBlockDef(b); });
    }

    // Lean DXF: Avoid embedding multi-megabyte redundant DXF string in project.json
    const leanDxf = dxfString && dxfString.length > 2000000 ? '' : dxfString;

    const payload = {
      format: ProjectFileManager.FORMAT_NAME,
      version: '2.0', // Bundled ZIP container format
      fileType: 'acp',
      appVersion: appVersion || '2026.1',
      projectName: safeName,
      timestamp,
      thumbnail: thumbnail || null,
      metadata: metaCopy,
      layers: layersList,
      blocks: blocksObj,
      entities: serializedEntities,
      xrefs: metaCopy?.xrefs || {},
      dxf: leanDxf
    };

    const jsonStr = JSON.stringify(payload);
    payload.checksum = ProjectFileManager.computeChecksum(jsonStr);

    zip.file('project.json', JSON.stringify(payload));

    // Generate compressed ZIP package
    const bundleData = await zip.generateAsync({
      type: 'uint8array',
      compression: 'DEFLATE',
      compressionOptions: { level: 6 }
    });

    return bundleData;
  }

  /**
   * Universal ACP Parser: Automatically detects and parses both modern
   * high-compression ZIP bundles (.acp v2.0) and legacy plain-text JSON files (.acp v1.0).
   * Returns parsed object directly for legacy JSON strings, or a Promise for ZIP bundles.
   */
  static parseACP(data) {
    if (!data) {
      throw new Error('Invalid project file: Content is empty.');
    }

    if (typeof ArrayBuffer !== 'undefined' && data instanceof ArrayBuffer) {
      data = new Uint8Array(data);
    }
    if (data && data.type === 'Buffer' && Array.isArray(data.data)) {
      data = new Uint8Array(data.data);
    }
    if (data && data.buffer && typeof data.byteOffset === 'number' && typeof data.byteLength === 'number' && !(data instanceof Uint8Array)) {
      data = new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
    }

    // 1. Detect if input is a ZIP container
    let isZip = false;
    if (data instanceof Uint8Array || (typeof Buffer !== 'undefined' && Buffer.isBuffer(data))) {
      isZip = data.length >= 4 && data[0] === 0x50 && data[1] === 0x4B && data[2] === 0x03 && data[3] === 0x04;
    } else if (typeof data === 'string') {
      isZip = data.startsWith('PK\x03\x04') || data.startsWith('PK');
    }

    if (isZip) {
      return ProjectFileManager._parseBundledACP(data);
    }

    // 2. Legacy Plain-Text JSON .acp parsing (Synchronous)
    const jsonString = (typeof data === 'string') ? data : new TextDecoder('utf-8').decode(data);
    return ProjectFileManager._parseLegacyJsonACP(jsonString);
  }

  static async _parseBundledACP(data) {
    const zip = await JSZip.loadAsync(data);
    const projectJsonFile = zip.file('project.json');
    if (!projectJsonFile) {
      throw new Error('Invalid .acp bundle: missing project.json');
    }
    const projectJsonText = await projectJsonFile.async('text');
    const parsed = JSON.parse(projectJsonText);

    // Hydrate media assets from media/ folder in zip
    const projectMedia = Array.isArray(parsed.metadata?.projectMedia)
      ? parsed.metadata.projectMedia
      : (Array.isArray(parsed.projectMedia) ? parsed.projectMedia : []);

    for (const item of projectMedia) {
      if (item.mediaPath) {
        const mFile = zip.file(item.mediaPath);
        if (mFile) {
          const b64 = await mFile.async('base64');
          let mime = item.type;
          if (!mime) {
            const p = (item.mediaPath || '').toLowerCase();
            if (p.endsWith('.jpg') || p.endsWith('.jpeg')) mime = 'image/jpeg';
            else if (p.endsWith('.webp')) mime = 'image/webp';
            else if (p.endsWith('.svg')) mime = 'image/svg+xml';
            else mime = 'image/png';
          }
          item.dataUrl = `data:${mime};base64,${b64}`;
        }
      }
    }

    if (!parsed.metadata) parsed.metadata = {};
    parsed.metadata.projectMedia = projectMedia;
    parsed.projectMedia = projectMedia;

    // Link entities to their hydrated media dataUrls
    const mediaMap = new Map(projectMedia.filter(m => m && m.id && m.dataUrl).map(m => [m.id, m.dataUrl]));
    const hydrateEntity = (e) => {
      if (!e) return;
      if (e.mediaId && mediaMap.has(e.mediaId)) {
        const dUrl = mediaMap.get(e.mediaId);
        if (e.type === 'PRESENTATION_SHAPE' && (!e.imageFill || e.imageFill === 'none')) {
          e.imageFill = dUrl;
        } else if (e.type === 'IMAGE' && !e.url) {
          e.url = dUrl;
        }
      }
    };

    if (Array.isArray(parsed.entities)) {
      parsed.entities.forEach(hydrateEntity);
    }
    if (Array.isArray(parsed.metadata?.customEntities)) {
      parsed.metadata.customEntities.forEach(hydrateEntity);
    }
    if (parsed.blocks && typeof parsed.blocks === 'object') {
      Object.values(parsed.blocks).forEach(b => {
        if (Array.isArray(b?.entities)) b.entities.forEach(hydrateEntity);
        if (b?.views && typeof b.views === 'object') {
          Object.values(b.views).forEach(vEnts => {
            if (Array.isArray(vEnts)) vEnts.forEach(hydrateEntity);
          });
        }
      });
    }

    // Reconstruct layers Map
    const layersMap = new Map();
    if (Array.isArray(parsed.layers)) {
      parsed.layers.forEach(l => { if (l && l.name) layersMap.set(l.name, l); });
    } else if (parsed.layers && typeof parsed.layers === 'object') {
      Object.entries(parsed.layers).forEach(([name, l]) => { layersMap.set(name, { ...l, name }); });
    }

    // Reconstruct blocks Map
    const blocksMap = new Map();
    if (parsed.blocks && typeof parsed.blocks === 'object') {
      Object.entries(parsed.blocks).forEach(([name, b]) => { blocksMap.set(name, b); });
    }

    return {
      valid: true,
      checksumValid: true,
      isBundledZip: true,
      projectName: parsed.projectName || 'Untitled Project',
      timestamp: parsed.timestamp || null,
      thumbnail: parsed.thumbnail || null,
      metadata: parsed.metadata || {},
      layers: layersMap,
      blocks: blocksMap,
      entities: parsed.entities || [],
      xrefs: parsed.metadata?.xrefs || parsed.xrefs || {},
      dxf: parsed.dxf || '',
      appVersion: parsed.appVersion || '2.0'
    };
  }

  /**
   * Internal legacy JSON parser for v1.0 plain-text .acp files
   */
  static _parseLegacyJsonACP(jsonString) {
    if (!jsonString || typeof jsonString !== 'string') {
      throw new Error('Invalid project file: Content is empty.');
    }

    let parsed;
    try {
      parsed = JSON.parse(jsonString);
    } catch (err) {
      // Emergency recovery: Check if embedded DXF is salvageable
      const dxfMatch = jsonString.match(/"dxf"\s*:\s*"([\s\S]*?)(?="\s*,\s*"|"\s*})/);
      if (dxfMatch && dxfMatch[1]) {
        try {
          const unescapedDxf = JSON.parse(`"${dxfMatch[1]}"`);
          return {
            valid: true,
            corruptedJsonRecovered: true,
            projectName: 'Recovered Project',
            metadata: {},
            layers: new Map(),
            blocks: new Map(),
            entities: [],
            dxf: unescapedDxf,
            thumbnail: null
          };
        } catch (e) {}
      }
      throw new Error(`Corrupted project file JSON: ${err.message}`);
    }

    const format = parsed.format || '';
    if (!['Narra2D', 'ArchitectCAD', 'ZyneCAD', 'PlinthCAD', 'DSACAD'].includes(format)) {
      throw new Error(`Unsupported project format: "${format}". Expected Narra2D.`);
    }

    // Verify Checksum if present
    let checksumValid = true;
    if (parsed.checksum) {
      const storedChecksum = parsed.checksum;
      const copy = { ...parsed, checksum: undefined };
      delete copy.checksum;
      let computed = ProjectFileManager.computeChecksum(JSON.stringify(copy));
      if (computed !== storedChecksum) {
        // Backward-compatible fallback for legacy pretty-printed files
        computed = ProjectFileManager.computeChecksum(JSON.stringify(copy, null, 2));
      }
      checksumValid = (computed === storedChecksum);
    }

    // Reconstruct layers Map
    const layersMap = new Map();
    if (Array.isArray(parsed.layers)) {
      parsed.layers.forEach(l => {
        if (l && l.name) layersMap.set(l.name, l);
      });
    } else if (parsed.layers && typeof parsed.layers === 'object') {
      Object.entries(parsed.layers).forEach(([name, l]) => {
        layersMap.set(name, { ...l, name });
      });
    }

    // Reconstruct blocks Map
    const blocksMap = new Map();
    if (parsed.blocks && typeof parsed.blocks === 'object') {
      Object.entries(parsed.blocks).forEach(([name, b]) => {
        blocksMap.set(name, b);
      });
    }

    return {
      valid: true,
      checksumValid,
      projectName: parsed.projectName || 'Untitled Project',
      timestamp: parsed.timestamp || null,
      thumbnail: parsed.thumbnail || null,
      metadata: parsed.metadata || {},
      layers: layersMap,
      blocks: blocksMap,
      entities: parsed.entities || [],
      xrefs: parsed.metadata?.xrefs || parsed.xrefs || {},
      dxf: parsed.dxf || '',
      appVersion: parsed.appVersion || '1.0'
    };
  }

  /**
   * Saves a project on Desktop (Electron) with 3-file bundling (.acp, .dxf, .bak) and active lock
   */
  static async saveProjectDesktop({
    projectName,
    entities,
    layers,
    metadata,
    blocks,
    targetDirectory,
    existingFilePath,
    createBackup = true,
    bundleFolder = true,
    thumbnail = null,
    electronIpc
  }) {
    if (!electronIpc) throw new Error('Electron IPC is required for Desktop project save.');
    if (!projectName) projectName = 'Drawing';

    // Clean project name for file system safety
    const safeProjectName = projectName.replace(/[\\/:*?"<>|]/g, '_').trim() || 'Drawing';

    let projectDir = targetDirectory;
    if (bundleFolder) {
      // If the target directory name is not already the project name, bundle into a dedicated subfolder
      const dirBase = targetDirectory.replace(/[\\/]+$/, '').split(/[\\/]/).pop();
      if (dirBase.toLowerCase() !== safeProjectName.toLowerCase()) {
        const sep = targetDirectory.includes('\\') ? '\\' : '/';
        projectDir = `${targetDirectory.replace(/[\\/]+$/, '')}${sep}${safeProjectName}`;
      }
    }

    // Ensure directory exists
    await electronIpc.invoke('fs:mkdir', projectDir);

    const sep = projectDir.includes('\\') ? '\\' : '/';
    const acpPath = `${projectDir}${sep}${safeProjectName}.acp`;
    const dxfPath = `${projectDir}${sep}${safeProjectName}.dxf`;
    const bakPath = `${projectDir}${sep}${safeProjectName}.bak`;
    const lockPath = `${projectDir}${sep}${safeProjectName}.acp.lock`;

    // 1. Safe Rollback Backup: If previous .acp exists and backup setting is enabled, copy to .bak
    if (createBackup) {
      const exists = await electronIpc.invoke('fs:exists', acpPath);
      if (exists) {
        await electronIpc.invoke('fs:copyFile', acpPath, bakPath);
      }
    }

    // 2. Generate DXF string for external CAD interoperability & embedded fail-safe
    const dxfString = await DXFHandler.writeAsync(entities, layers, metadata);

    // 3. Serialize native .acp bundle with atomic write (tmp -> rename)
    const acpContent = await ProjectFileManager.serializeACPBundled({
      projectName: safeProjectName,
      entities,
      layers,
      metadata,
      blocks,
      thumbnail,
      dxfString
    });

    const acpWriteRes = await electronIpc.invoke('fs:atomicWriteFile', acpPath, acpContent);
    if (!acpWriteRes.success) {
      throw new Error(`Failed to save .acp file: ${acpWriteRes.error}`);
    }

    // 4. Save .dxf simultaneously in the project folder
    const dxfWriteRes = await electronIpc.invoke('fs:atomicWriteFile', dxfPath, dxfString, 'utf8');
    if (!dxfWriteRes.success) {
      console.warn(`[ProjectFileManager] Warning: .dxf companion file failed to write: ${dxfWriteRes.error}`);
    }

    // 5. Write active session lock guard
    await electronIpc.invoke('fs:writeLockFile', lockPath, {
      project: safeProjectName,
      acpPath
    });

    return {
      success: true,
      projectDir,
      acpPath,
      dxfPath,
      bakPath,
      lockPath,
      fileName: `${safeProjectName}.acp`,
      dxf: dxfString
    };
  }

  /**
   * IndexedDB Helper for Web / SaaS local offline autosave and project storage (No Cloud)
   */
  static _idbPromise = null;
  static getIndexedDB() {
    if (typeof window === 'undefined' || !window.indexedDB) return Promise.resolve(null);
    if (!ProjectFileManager._idbPromise) {
      ProjectFileManager._idbPromise = new Promise((resolve, reject) => {
        const req = window.indexedDB.open('Narra2D_Storage', 1);
        req.onupgradeneeded = (ev) => {
          const db = ev.target.result;
          if (!db.objectStoreNames.contains('autosave')) {
            db.createObjectStore('autosave', { keyPath: 'key' });
          }
          if (!db.objectStoreNames.contains('projects')) {
            db.createObjectStore('projects', { keyPath: 'key' });
          }
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => resolve(null);
      });
    }
    return ProjectFileManager._idbPromise;
  }

  /**
   * Saves autosave to Web IndexedDB (unlimited local storage without 5MB quota)
   */
  static async saveWebAutosave(key, data) {
    const db = await ProjectFileManager.getIndexedDB();
    if (!db) {
      try {
        localStorage.setItem(`acp_auto_${key}`, JSON.stringify(data));
      } catch (e) {}
      return;
    }
    return new Promise((resolve) => {
      try {
        const tx = db.transaction('autosave', 'readwrite');
        tx.objectStore('autosave').put({ key, ...data, savedAt: Date.now() });
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => resolve(false);
      } catch (e) {
        resolve(false);
      }
    });
  }

  /**
   * Gets all autosaves from Web IndexedDB
   */
  static async getWebAutosaves() {
    const db = await ProjectFileManager.getIndexedDB();
    if (!db) return [];
    return new Promise((resolve) => {
      try {
        const tx = db.transaction('autosave', 'readonly');
        const req = tx.objectStore('autosave').getAll();
        req.onsuccess = () => resolve(req.result || []);
        req.onerror = () => resolve([]);
      } catch (e) {
        resolve([]);
      }
    });
  }

  /**
   * Deletes an autosave entry from Web IndexedDB
   */
  static async deleteWebAutosave(key) {
    const db = await ProjectFileManager.getIndexedDB();
    if (!db) {
      try { localStorage.removeItem(`acp_auto_${key}`); } catch (e) {}
      return;
    }
    return new Promise((resolve) => {
      try {
        const tx = db.transaction('autosave', 'readwrite');
        tx.objectStore('autosave').delete(key);
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => resolve(false);
      } catch (e) {
        resolve(false);
      }
    });
  }

  /**
   * Performs continuous autosave snapshot on Desktop (.acp.sv$ in Autosave dir) or Web (IndexedDB)
   */
  static async performAutosave({
    projectName,
    entities,
    layers,
    metadata,
    blocks,
    thumbnail,
    sessionID,
    electronIpc
  }) {
    const safeName = (projectName || 'Drawing').replace(/[\\/:*?"<>|]/g, '_').trim() || 'Drawing';
    const timestamp = Date.now();

    // 1. Desktop Mode
    if (electronIpc) {
      const autoDirRes = await electronIpc.invoke('app:getAutosaveDir');
      const autoDir = autoDirRes.success ? autoDirRes.path : null;
      if (!autoDir) return null;

      const sep = autoDir.includes('\\') ? '\\' : '/';
      const svPath = `${autoDir}${sep}${safeName}_${sessionID}_${timestamp}.acp.sv$`;

      const dxfString = await DXFHandler.writeAsync(entities, layers, metadata);
      const content = await ProjectFileManager.serializeACPBundled({
        projectName: safeName,
        entities,
        layers,
        metadata,
        blocks,
        thumbnail,
        dxfString
      });

      await electronIpc.invoke('fs:atomicWriteFile', svPath, content);

      // Prune older autosaves for this project/session (keep newest 3)
      try {
        const dirList = await electronIpc.invoke('fs:readDir', autoDir);
        if (dirList.success && Array.isArray(dirList.files)) {
          const matching = dirList.files
            .filter(f => f.startsWith(`${safeName}_`) && f.endsWith('.acp.sv$'))
            .sort();
          if (matching.length > 3) {
            const toDelete = matching.slice(0, matching.length - 3);
            for (const oldFile of toDelete) {
              await electronIpc.invoke('fs:unlink', `${autoDir}${sep}${oldFile}`);
            }
          }
        }
      } catch (e) {}

      return { source: 'desktop', path: svPath, timestamp };
    }

    // 2. Web Mode (Local IndexedDB)
    const dxfString = await DXFHandler.writeAsync(entities, layers, metadata);
    const payload = {
      projectName: safeName,
      timestamp,
      thumbnail,
      entities: Array.isArray(entities) ? entities.map(e => (typeof e?.toJSON === 'function' ? e.toJSON() : e)) : [],
      layers: layers instanceof Map ? Object.fromEntries(layers) : layers,
      metadata,
      dxf: dxfString
    };

    await ProjectFileManager.saveWebAutosave(safeName, payload);
    return { source: 'web', key: safeName, timestamp };
  }

  /**
   * Checks for recoverable drawings after crash or unexpected shutdown across Desktop & Web
   */
  static async checkRecoveryFiles(electronIpc) {
    const list = [];

    // 1. Desktop Autosave folder
    if (electronIpc) {
      const autoDirRes = await electronIpc.invoke('app:getAutosaveDir');
      if (autoDirRes.success) {
        const autoDir = autoDirRes.path;
        const dirList = await electronIpc.invoke('fs:readDir', autoDir);
        if (dirList.success && Array.isArray(dirList.files)) {
          const sep = autoDir.includes('\\') ? '\\' : '/';
          for (const f of dirList.files) {
            if (f.endsWith('.acp.sv$') || f.endsWith('.sv$')) {
              const fullPath = `${autoDir}${sep}${f}`;
              const stat = await electronIpc.invoke('fs:stat', fullPath);
              if (stat.success && stat.stats.size > 50) {
                // Parse clean project name
                const base = f.replace(/\.acp\.sv\$|\.sv\$/g, '');
                const nameParts = base.split('_');
                const pName = nameParts.length > 2 ? nameParts.slice(0, nameParts.length - 2).join('_') : nameParts[0];

                list.push({
                  name: pName || 'Recovered Drawing',
                  filename: f,
                  path: fullPath,
                  size: stat.stats.size,
                  time: stat.stats.mtimeMs,
                  source: 'desktop'
                });
              }
            }
          }
        }
      }
    } else {
      // 2. Web Mode IndexedDB
      const webItems = await ProjectFileManager.getWebAutosaves();
      for (const item of webItems) {
        if (item && item.savedAt) {
          list.push({
            name: item.projectName || 'Recovered Drawing',
            filename: `${item.projectName || 'Drawing'}.acp`,
            key: item.key,
            size: JSON.stringify(item).length,
            time: item.savedAt,
            source: 'web',
            payload: item
          });
        }
      }
    }

    // Sort newest first
    list.sort((a, b) => b.time - a.time);
    return list;
  }

  /**
   * Generates a smart incremented unique project name (e.g. "Project" -> "Project (1)" -> "Project (2)")
   * Guaranteed to avoid colliding with any name in existingNames.
   */
  static suggestUniqueName(baseName, existingNames = []) {
    if (!baseName || typeof baseName !== 'string') baseName = 'Drawing';

    // Strip extension if passed
    const cleanExt = (name) => String(name || '').trim().replace(/\.(acp|dxf|bak|sv\$)$/i, '');
    const cleanBase = cleanExt(baseName);

    // Normalize existing names Set
    const normalizedSet = new Set(
      (Array.isArray(existingNames) ? existingNames : [])
        .map(n => cleanExt(n).toLowerCase())
        .filter(Boolean)
    );

    // If the base name itself is not in the set, it is unique!
    if (!normalizedSet.has(cleanBase.toLowerCase())) {
      return cleanBase;
    }

    // Extract root name and optional existing numeric suffix
    // Matches "Name (1)", "Name (2)", "Name_1", "Name_v2"
    let rootName = cleanBase;
    let initialIndex = 1;

    const parenMatch = cleanBase.match(/^(.*?)\s*\((\d+)\)$/);
    const underMatch = cleanBase.match(/^(.*?)_(\d+)$/);
    const verMatch = cleanBase.match(/^(.*?)_v(\d+)$/i);

    if (parenMatch) {
      rootName = parenMatch[1].trim();
      initialIndex = parseInt(parenMatch[2], 10) + 1;
    } else if (underMatch) {
      rootName = underMatch[1].trim();
      initialIndex = parseInt(underMatch[2], 10) + 1;
    } else if (verMatch) {
      rootName = verMatch[1].trim();
      initialIndex = parseInt(verMatch[2], 10) + 1;
    }

    // Find the next available sequential index
    let idx = initialIndex;
    while (idx < 10000) {
      const candidate = `${rootName} (${idx})`;
      if (!normalizedSet.has(candidate.toLowerCase())) {
        return candidate;
      }
      idx++;
    }

    return `${rootName} (${Date.now()})`;
  }

  /**
   * Checks if a project name collides with an existing file on disk (Desktop) or in local registry (Web).
   */
  static async checkCollision(projectName, { existingNames = [], targetDirectory = null, electronIpc = null } = {}) {
    const cleanExt = (name) => String(name || '').trim().replace(/\.(acp|dxf|bak|sv\$)$/i, '');
    const cleanName = cleanExt(projectName);
    const safeName = cleanName.replace(/[\\/:*?"<>|]/g, '_').trim() || 'Drawing';

    const normalizedSet = new Set(
      (Array.isArray(existingNames) ? existingNames : [])
        .map(n => cleanExt(n).toLowerCase())
        .filter(Boolean)
    );

    let hasCollision = normalizedSet.has(cleanName.toLowerCase());

    // On Desktop, also check filesystem directly if targetDirectory and IPC are provided
    if (!hasCollision && electronIpc && targetDirectory) {
      try {
        const sep = targetDirectory.includes('\\') ? '\\' : '/';
        const acpCheck = `${targetDirectory.replace(/[\\/]+$/, '')}${sep}${safeName}.acp`;
        const dirCheck = `${targetDirectory.replace(/[\\/]+$/, '')}${sep}${safeName}`;
        const fileExists = await electronIpc.invoke('fs:exists', acpCheck);
        const dirExists = await electronIpc.invoke('fs:exists', dirCheck);
        if (fileExists || dirExists) {
          hasCollision = true;
          normalizedSet.add(cleanName.toLowerCase());
        }
      } catch(e) {}
    }

    const suggestedName = hasCollision
      ? ProjectFileManager.suggestUniqueName(cleanName, Array.from(normalizedSet))
      : cleanName;

    return {
      hasCollision,
      cleanName,
      safeName,
      suggestedName
    };
  }
}
