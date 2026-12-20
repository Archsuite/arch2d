import { describe, it, expect, vi } from 'vitest';
import JSZip from 'jszip';
import { ProjectFileManager } from './ProjectFileManager.js';
import { DXFHandler } from './DXFHandler.js';
import { PresentationShapeEntity, ImageEntity } from '../entities/Geometry.js';

describe('ProjectFileManager - Official .acp Format & Safety Suite', () => {
  it('calculates deterministic CRC32 checksums', () => {
    const sum1 = ProjectFileManager.computeChecksum('Hello ArchitectCAD');
    const sum2 = ProjectFileManager.computeChecksum('Hello ArchitectCAD');
    const sumDiff = ProjectFileManager.computeChecksum('Hello ArchitectCAD 2');

    expect(sum1).toBe(sum2);
    expect(sum1).not.toBe(sumDiff);
    expect(typeof sum1).toBe('string');
    expect(sum1.length).toBe(8);
  });

  it('serializes and parses .acp project files with 100% fidelity and valid checksum', () => {
    const layers = new Map([
      ['WALLS', { name: 'WALLS', color: '#ff0000', linetype: 'CONTINUOUS', lineweight: 0.35, visible: true, locked: false, frozen: false }],
      ['DOORS', { name: 'DOORS', color: '#00ff00', linetype: 'DASHED', lineweight: 0.25, visible: true, locked: false, frozen: false }]
    ]);

    const entities = [
      { type: 'LINE', p1: { x: 0, y: 0 }, p2: { x: 100, y: 100 }, layer: 'WALLS', color: '#ff0000', linetype: 'CONTINUOUS' },
      { type: 'CIRCLE', center: { x: 50, y: 50 }, radius: 25, layer: 'DOORS', color: '#00ff00', linetype: 'DASHED' }
    ];

    const metadata = {
      layouts: { layout1: { name: 'Layout 1', paper: { w: 420, h: 297 } } },
      ltScale: 1.5,
      activeLayout: 'model'
    };

    const dxfString = '0\nSECTION\n2\nENTITIES\n0\nENDSEC\n0\nEOF';
    const thumbnail = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

    const acpJson = ProjectFileManager.serializeACP({
      projectName: 'Test Villa',
      entities,
      layers,
      metadata,
      blocks: new Map(),
      thumbnail,
      dxfString,
      appVersion: '2026.1'
    });

    expect(acpJson).toContain('"format":"Narra2D"');
    expect(acpJson).toContain('"fileType":"acp"');
    expect(acpJson).toContain('"projectName":"Test Villa"');
    expect(acpJson).toContain('"checksum":');

    const parsed = ProjectFileManager.parseACP(acpJson);
    expect(parsed.valid).toBe(true);
    expect(parsed.checksumValid).toBe(true);
    expect(parsed.projectName).toBe('Test Villa');
    expect(parsed.layers.has('WALLS')).toBe(true);
    expect(parsed.layers.get('WALLS').color).toBe('#ff0000');
    expect(parsed.layers.has('DOORS')).toBe(true);
    expect(parsed.entities.length).toBe(2);
    expect(parsed.metadata.ltScale).toBe(1.5);
    expect(parsed.dxf).toBe(dxfString);
    expect(parsed.thumbnail).toBe(thumbnail);
  });

  it('correctly verifies checksums of legacy pretty-printed .acp files', () => {
    const legacyPayload = {
      format: 'ArchitectCAD',
      version: '1.0',
      fileType: 'acp',
      projectName: 'Legacy Villa',
      entities: [],
      layers: [],
      blocks: {}
    };
    const legacyChecksum = ProjectFileManager.computeChecksum(JSON.stringify(legacyPayload, null, 2));
    legacyPayload.checksum = legacyChecksum;
    const legacyJson = JSON.stringify(legacyPayload, null, 2);

    const parsed = ProjectFileManager.parseACP(legacyJson);
    expect(parsed.valid).toBe(true);
    expect(parsed.checksumValid).toBe(true);
    expect(parsed.projectName).toBe('Legacy Villa');
  });

  it('self-heals and extracts embedded DXF fail-safe if .acp JSON is damaged', () => {
    const brokenJson = '{"format":"ArchitectCAD","corrupted... "dxf": "0\\nSECTION\\n2\\nHEADER\\n0\\nEOF", "entities": [bad json';
    const recovered = ProjectFileManager.parseACP(brokenJson);
    expect(recovered.valid).toBe(true);
    expect(recovered.corruptedJsonRecovered).toBe(true);
    expect(recovered.dxf).toContain('0\nSECTION');
  });

  it('saves desktop project with 3-file bundle (.acp, .dxf, .bak) and .acp.lock', async () => {
    const mockFiles = new Map();
    const mockElectronIpc = {
      invoke: vi.fn(async (channel, ...args) => {
        if (channel === 'fs:mkdir') return { success: true };
        if (channel === 'fs:exists') return mockFiles.has(args[0]);
        if (channel === 'fs:copyFile') {
          mockFiles.set(args[1], mockFiles.get(args[0]));
          return { success: true };
        }
        if (channel === 'fs:atomicWriteFile' || channel === 'fs:writeFile') {
          mockFiles.set(args[0], args[1]);
          return { success: true };
        }
        if (channel === 'fs:writeLockFile') {
          mockFiles.set(args[0], JSON.stringify(args[1]));
          return { success: true };
        }
        return { success: false };
      })
    };

    // First save: creates folder, .acp, .dxf, .acp.lock (no .bak yet since no previous file)
    const res1 = await ProjectFileManager.saveProjectDesktop({
      projectName: 'Office Tower',
      entities: [],
      layers: new Map(),
      metadata: {},
      blocks: new Map(),
      targetDirectory: 'C:/Projects',
      bundleFolder: true,
      createBackup: true,
      electronIpc: mockElectronIpc
    });

    expect(res1.success).toBe(true);
    expect(res1.projectDir).toBe('C:/Projects/Office Tower');
    expect(res1.acpPath).toBe('C:/Projects/Office Tower/Office Tower.acp');
    expect(res1.dxfPath).toBe('C:/Projects/Office Tower/Office Tower.dxf');
    expect(res1.bakPath).toBe('C:/Projects/Office Tower/Office Tower.bak');
    expect(res1.lockPath).toBe('C:/Projects/Office Tower/Office Tower.acp.lock');

    expect(mockFiles.has(res1.acpPath)).toBe(true);
    expect(mockFiles.has(res1.dxfPath)).toBe(true);
    expect(mockFiles.has(res1.lockPath)).toBe(true);

    // Second save: previous .acp exists, so .bak is created!
    const res2 = await ProjectFileManager.saveProjectDesktop({
      projectName: 'Office Tower',
      entities: [],
      layers: new Map(),
      metadata: {},
      blocks: new Map(),
      targetDirectory: 'C:/Projects/Office Tower',
      bundleFolder: true,
      createBackup: true,
      electronIpc: mockElectronIpc
    });

    expect(res2.success).toBe(true);
    expect(mockFiles.has(res2.bakPath)).toBe(true);
  });

  it('respects createBackup=false setting and does not generate .bak', async () => {
    const mockFiles = new Map([
      ['C:/Projects/Home/Home.acp', 'existing acp content']
    ]);

    const mockElectronIpc = {
      invoke: vi.fn(async (channel, ...args) => {
        if (channel === 'fs:mkdir') return { success: true };
        if (channel === 'fs:exists') return mockFiles.has(args[0]);
        if (channel === 'fs:copyFile') {
          mockFiles.set(args[1], mockFiles.get(args[0]));
          return { success: true };
        }
        if (channel === 'fs:atomicWriteFile' || channel === 'fs:writeFile') {
          mockFiles.set(args[0], args[1]);
          return { success: true };
        }
        if (channel === 'fs:writeLockFile') {
          mockFiles.set(args[0], JSON.stringify(args[1]));
          return { success: true };
        }
        return { success: false };
      })
    };

    const res = await ProjectFileManager.saveProjectDesktop({
      projectName: 'Home',
      entities: [],
      layers: new Map(),
      metadata: {},
      blocks: new Map(),
      targetDirectory: 'C:/Projects/Home',
      bundleFolder: true,
      createBackup: false, // Turned OFF by user in settings
      electronIpc: mockElectronIpc
    });

    expect(res.success).toBe(true);
    expect(mockFiles.has(res.bakPath)).toBe(false);
  });

  it('performs desktop autosave snapshot and prunes older snapshots keeping newest 3', async () => {
    const mockFiles = new Map();
    const mockElectronIpc = {
      invoke: vi.fn(async (channel, ...args) => {
        if (channel === 'app:getAutosaveDir') {
          return { success: true, path: 'C:/AppData/Autosave' };
        }
        if (channel === 'fs:atomicWriteFile') {
          mockFiles.set(args[0], args[1]);
          return { success: true };
        }
        if (channel === 'fs:readDir') {
          return {
            success: true,
            files: [
              'Plan_sess_1001.acp.sv$',
              'Plan_sess_1002.acp.sv$',
              'Plan_sess_1003.acp.sv$',
              'Plan_sess_1004.acp.sv$'
            ]
          };
        }
        if (channel === 'fs:unlink') {
          mockFiles.delete(args[0]);
          return { success: true };
        }
        return { success: false };
      })
    };

    const res = await ProjectFileManager.performAutosave({
      projectName: 'Plan',
      entities: [],
      layers: new Map(),
      metadata: {},
      blocks: new Map(),
      sessionID: 'sess123',
      electronIpc: mockElectronIpc
    });

    expect(res.source).toBe('desktop');
    expect(res.path).toContain('Plan_sess123_');
    expect(res.path).toContain('.acp.sv$');
    expect(mockElectronIpc.invoke).toHaveBeenCalledWith('fs:unlink', 'C:/AppData/Autosave/Plan_sess_1001.acp.sv$');
  });

  it('scans and returns recoverable drawing files from desktop autosave folder', async () => {
    const mockElectronIpc = {
      invoke: vi.fn(async (channel, ...args) => {
        if (channel === 'app:getAutosaveDir') {
          return { success: true, path: 'C:/AppData/Autosave' };
        }
        if (channel === 'fs:readDir') {
          return {
            success: true,
            files: [
              'Hospital_Floor1_sessA_1710000000.acp.sv$',
              'School_Plan_sessB_1710005000.acp.sv$',
              'ignored_random.txt'
            ]
          };
        }
        if (channel === 'fs:stat') {
          return {
            success: true,
            stats: { size: 102400, mtimeMs: 1710005000 }
          };
        }
        return { success: false };
      })
    };

    const recoveryList = await ProjectFileManager.checkRecoveryFiles(mockElectronIpc);
    expect(recoveryList.length).toBe(2);
    expect(recoveryList[0].name).toBe('Hospital_Floor1');
    expect(recoveryList[0].filename).toContain('.acp.sv$');
    expect(recoveryList[0].source).toBe('desktop');
  });

  it('safely handles deleteWebAutosave with fallback', async () => {
    // Should safely execute without throwing even in test env where IndexedDB is mocked/absent
    await expect(ProjectFileManager.deleteWebAutosave('non_existent_key')).resolves.not.toThrow();
  });

  describe('ProjectFileManager.suggestUniqueName (Industry Standard Auto-Suggestion)', () => {
    it('returns the base name if there is no collision', () => {
      const suggested = ProjectFileManager.suggestUniqueName('New Villa', ['Office Tower', 'Warehouse']);
      expect(suggested).toBe('New Villa');
    });

    it('suggests "Name (1)" when the exact name collides', () => {
      const suggested = ProjectFileManager.suggestUniqueName('New Test Project', ['New Test Project']);
      expect(suggested).toBe('New Test Project (1)');
    });

    it('increments sequentially when multiple numbered versions exist', () => {
      const existing = ['New Test Project', 'New Test Project (1)', 'New Test Project (2)'];
      const suggested = ProjectFileManager.suggestUniqueName('New Test Project', existing);
      expect(suggested).toBe('New Test Project (3)');
    });

    it('increments correctly when given a name that already has a numeric suffix', () => {
      const existing = ['My House (1)', 'My House (2)'];
      const suggested = ProjectFileManager.suggestUniqueName('My House (1)', existing);
      expect(suggested).toBe('My House (3)');
    });

    it('handles file extensions transparently (.acp, .dxf)', () => {
      const existing = ['FloorPlan.acp', 'SitePlan.dxf'];
      const suggested = ProjectFileManager.suggestUniqueName('FloorPlan.acp', existing);
      expect(suggested).toBe('FloorPlan (1)');
    });

    it('performs case-insensitive collision detection', () => {
      const existing = ['PROJECT ALPHA'];
      const suggested = ProjectFileManager.suggestUniqueName('project alpha', existing);
      expect(suggested).toBe('project alpha (1)');
    });

    it('defaults gracefully if given null, empty or undefined name', () => {
      expect(ProjectFileManager.suggestUniqueName(null, [])).toBe('Drawing');
      expect(ProjectFileManager.suggestUniqueName('', ['Drawing'])).toBe('Drawing (1)');
    });
  });

  describe('ProjectFileManager.checkCollision', () => {
    it('reports no collision when project name is unique in registry', async () => {
      const res = await ProjectFileManager.checkCollision('Unique Design', {
        existingNames: ['Project 1', 'Project 2']
      });
      expect(res.hasCollision).toBe(false);
      expect(res.cleanName).toBe('Unique Design');
      expect(res.suggestedName).toBe('Unique Design');
    });

    it('reports collision and auto-suggests sequential name when name exists in registry', async () => {
      const res = await ProjectFileManager.checkCollision('New Test Project', {
        existingNames: ['New Test Project']
      });
      expect(res.hasCollision).toBe(true);
      expect(res.cleanName).toBe('New Test Project');
      expect(res.suggestedName).toBe('New Test Project (1)');
    });

    it('checks Desktop file system via electronIpc when provided', async () => {
      const mockElectronIpc = {
        invoke: vi.fn(async (channel, targetPath) => {
          if (channel === 'fs:exists') {
            return targetPath.includes('ExistingProject');
          }
          return false;
        })
      };

      const res = await ProjectFileManager.checkCollision('ExistingProject', {
        existingNames: [],
        targetDirectory: 'C:/CADProjects',
        electronIpc: mockElectronIpc
      });

      expect(res.hasCollision).toBe(true);
      expect(res.suggestedName).toBe('ExistingProject (1)');
      expect(mockElectronIpc.invoke).toHaveBeenCalledWith('fs:exists', expect.stringContaining('ExistingProject.acp'));
    });
  });
});

describe('Lossless Compressed .acp Bundle & Media Optimization', () => {
  const samplePng1 = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
  const samplePng2 = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAYAAABytg0kAAAAFElEQVR42mNk+M9QzwAEjAwMDAwAAHgBAj033+EAAAAASUVORK5CYII=';

  it('serializes project to compressed ZIP container with deduplicated media/ directory', async () => {
    const shape1 = new PresentationShapeEntity({
      p1: { x: 0, y: 0 },
      p2: { x: 100, y: 100 },
      shapeType: 'rectangle',
      fillType: 'image',
      imageFill: samplePng1,
      mediaId: 'media_v1'
    });

    const img1 = new ImageEntity({
      p1: { x: 100, y: 0 },
      p2: { x: 200, y: 100 },
      url: samplePng1,
      mediaId: 'media_v1'
    });

    const shape2 = new PresentationShapeEntity({
      p1: { x: 200, y: 0 },
      p2: { x: 300, y: 100 },
      shapeType: 'ellipse',
      fillType: 'image',
      imageFill: samplePng2
    });

    const projectMedia = [
      { id: 'media_v1', name: 'texture.png', type: 'image/png', dataUrl: samplePng1, dimensions: { width: 1, height: 1 } }
    ];

    const metadata = {
      projectMedia,
      layouts: { layout1: { name: 'Layout 1' } }
    };

    const bundleBuffer = await ProjectFileManager.serializeACPBundled({
      projectName: 'Lossless Project',
      entities: [shape1, img1, shape2],
      layers: new Map(),
      metadata,
      blocks: new Map()
    });

    expect(bundleBuffer).toBeDefined();
    const bytes = bundleBuffer instanceof Uint8Array ? bundleBuffer : new Uint8Array(bundleBuffer);
    expect(bytes[0]).toBe(0x50); // 'P'
    expect(bytes[1]).toBe(0x4B); // 'K'
    expect(bytes[2]).toBe(0x03);
    expect(bytes[3]).toBe(0x04);

    const zip = await JSZip.loadAsync(bundleBuffer);
    expect(zip.file('project.json')).not.toBeNull();

    const mediaFiles = Object.keys(zip.files).filter(k => k.startsWith('media/') && !zip.files[k].dir);
    expect(mediaFiles.length).toBe(2);
    expect(mediaFiles).toContain('media/media_v1.png');

    const projectJsonStr = await zip.file('project.json').async('string');
    const projectJson = JSON.parse(projectJsonStr);

    expect(projectJson.projectName).toBe('Lossless Project');
    expect(projectJson.entities.length).toBe(3);

    const savedShape1 = projectJson.entities[0];
    expect(savedShape1.mediaId).toBe('media_v1');
    expect(savedShape1.imageFill).toBeNull();

    const savedImg1 = projectJson.entities[1];
    expect(savedImg1.mediaId).toBe('media_v1');
    expect(savedImg1.url).toBeNull();

    const savedMedia = projectJson.metadata.projectMedia;
    expect(savedMedia.find(m => m.id === 'media_v1').dataUrl).toBeUndefined();
  });

  it('transparently hydrates mediaId references back into dataUrl on parseACP', async () => {
    const shape = new PresentationShapeEntity({
      p1: { x: 0, y: 0 },
      p2: { x: 50, y: 50 },
      shapeType: 'rectangle',
      fillType: 'image',
      imageFill: samplePng1,
      mediaId: 'media_v1'
    });

    const img = new ImageEntity({
      p1: { x: 50, y: 0 },
      p2: { x: 100, y: 50 },
      url: samplePng1,
      mediaId: 'media_v1'
    });

    const metadata = {
      projectMedia: [
        { id: 'media_v1', name: 'sample.png', type: 'image/png', dataUrl: samplePng1 }
      ]
    };

    const bundle = await ProjectFileManager.serializeACPBundled({
      projectName: 'Hydrate Test',
      entities: [shape, img],
      layers: new Map(),
      metadata,
      blocks: new Map()
    });

    const parsed = await ProjectFileManager.parseACP(bundle);
    expect(parsed.valid).toBe(true);
    expect(parsed.projectName).toBe('Hydrate Test');

    const pShape = parsed.entities[0];
    expect(pShape.mediaId).toBe('media_v1');
    expect(pShape.imageFill).toBe(samplePng1);

    const pImg = parsed.entities[1];
    expect(pImg.mediaId).toBe('media_v1');
    expect(pImg.url).toBe(samplePng1);

    expect(parsed.metadata.projectMedia[0].dataUrl).toBe(samplePng1);
  });

  it('supports parsing ArrayBuffer and Uint8Array binary formats', async () => {
    const bundle = await ProjectFileManager.serializeACPBundled({
      projectName: 'Binary Format Test',
      entities: [],
      layers: new Map(),
      metadata: {},
      blocks: new Map()
    });

    const uint8 = bundle instanceof Uint8Array ? bundle : new Uint8Array(bundle);
    const parsedFromUint8 = await ProjectFileManager.parseACP(uint8);
    expect(parsedFromUint8.valid).toBe(true);
    expect(parsedFromUint8.projectName).toBe('Binary Format Test');

    const arrayBuffer = uint8.buffer.slice(uint8.byteOffset, uint8.byteOffset + uint8.byteLength);
    const parsedFromArrayBuffer = await ProjectFileManager.parseACP(arrayBuffer);
    expect(parsedFromArrayBuffer.valid).toBe(true);
    expect(parsedFromArrayBuffer.projectName).toBe('Binary Format Test');
  });

  it('maintains full backward compatibility with legacy plain-text JSON .acp files', async () => {
    const legacyACP = {
      format: 'ArchitectCAD',
      version: '2.0',
      fileType: 'acp',
      projectName: 'Legacy Uncompressed',
      entities: [
        { type: 'LINE', p1: { x: 0, y: 0 }, p2: { x: 50, y: 50 }, layer: '0' }
      ],
      layers: [],
      blocks: {},
      metadata: { ltScale: 1.0 }
    };
    const legacyStr = JSON.stringify(legacyACP);

    const parsedSync = ProjectFileManager.parseACP(legacyStr);
    expect(parsedSync.valid).toBe(true);
    expect(parsedSync.projectName).toBe('Legacy Uncompressed');

    const parsedAsync = await ProjectFileManager.parseACP(legacyStr);
    expect(parsedAsync.valid).toBe(true);
    expect(parsedAsync.projectName).toBe('Legacy Uncompressed');
  });

  it('sanitizes companion DXF group 999 comment by stripping bulky dataUrl strings', async () => {
    const shape = new PresentationShapeEntity({
      p1: { x: 0, y: 0 },
      p2: { x: 50, y: 50 },
      shapeType: 'rectangle',
      fillType: 'image',
      imageFill: samplePng1,
      mediaId: 'media_dxf'
    });

    const metadata = {
      projectMedia: [
        { id: 'media_dxf', name: 'dxf_media.png', type: 'image/png', dataUrl: samplePng1, dimensions: { width: 100, height: 100 } }
      ]
    };

    const dxfString = await DXFHandler.writeAsync([shape], new Map(), metadata);
    expect(dxfString).toBeDefined();
    expect(dxfString).toContain('{"plinth_metadata":');

    const metaMatch = dxfString.match(/999\r?\n\s*(\{"plinth_metadata":.+\})/);
    expect(metaMatch).not.toBeNull();

    const parsedJson = JSON.parse(metaMatch[1]);
    const extractedMeta = parsedJson.plinth_metadata;
    expect(extractedMeta.projectMedia).toBeDefined();
    expect(extractedMeta.projectMedia.length).toBe(1);

    const metaItem = extractedMeta.projectMedia[0];
    expect(metaItem.id).toBe('media_dxf');
    expect(metaItem.name).toBe('dxf_media.png');
    expect(metaItem.dataUrl).toBeUndefined();
  });
});


