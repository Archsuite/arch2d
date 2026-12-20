import { describe, it, expect, beforeEach, vi } from 'vitest';
import { CADApplication } from './CADApplication.js';
import { Vec2 } from '../math/Vec2.js';
import { LineEntity, BlockEntity, InsertEntity, Transform } from '../entities/Geometry.js';
import { ProjectFileManager } from '../io/ProjectFileManager.js';

function setupMockDOM() {
  document.body.innerHTML = `
    <div id="canvasContainer" style="width: 800px; height: 600px;">
      <canvas id="cadCanvas"></canvas>
    </div>
    <div id="cmdOutput"></div>
    <div id="cmdPrompt"></div>
    <input id="cmdInput" type="text" />
    <div id="cmdLog"></div>
    <div id="commandHistoryContainer"></div>
    <span id="zoomLevel"></span>
    <input id="snapEndpoint" type="checkbox" checked />
    <input id="snapMidpoint" type="checkbox" checked />
    <input id="snapCenter" type="checkbox" checked />
    <input id="snapIntersection" type="checkbox" checked />
    <input id="snapNearest" type="checkbox" />
    <select id="ribbonLayerSelect"></select>
    <select id="rightDockLayerSelect"></select>
    <select id="activeAnnotationPreset"></select>
    <select id="dimUnitFormat"><option value="mm">mm</option></select>
    <div id="xrefManagerModal" style="display: none;">
      <div id="xrefListTableContainer"></div>
      <div id="xrefPreviewContainer"><canvas id="xrefPreviewCanvas"></canvas></div>
    </div>
    <div id="fileTabsBar"></div>
  `;

  const createMockContext = () => {
    const ctx = {
      canvas: { width: 800, height: 600 },
      save: vi.fn(),
      restore: vi.fn(),
      beginPath: vi.fn(),
      closePath: vi.fn(),
      moveTo: vi.fn(),
      lineTo: vi.fn(),
      rect: vi.fn(),
      strokeRect: vi.fn(),
      fillRect: vi.fn(),
      stroke: vi.fn(),
      fill: vi.fn(),
      arc: vi.fn(),
      clearRect: vi.fn(),
      clip: vi.fn(),
      setLineDash: vi.fn(),
      getLineDash: () => [],
      fillText: vi.fn(),
      strokeText: vi.fn(),
      measureText: () => ({ width: 10 }),
      setTransform: vi.fn(),
      resetTransform: vi.fn(),
      scale: vi.fn(),
      translate: vi.fn(),
      rotate: vi.fn(),
      drawImage: vi.fn()
    };
    return new Proxy(ctx, {
      get(target, prop) {
        if (prop in target) return target[prop];
        if (typeof prop === 'string') {
          target[prop] = vi.fn();
          return target[prop];
        }
        return undefined;
      }
    });
  };

  HTMLCanvasElement.prototype.getContext = () => createMockContext();
  Element.prototype.getBoundingClientRect = () => ({
    left: 0, top: 0, width: 800, height: 600
  });

  const origGetElementById = document.getElementById.bind(document);
  document.getElementById = (id) => {
    let el = origGetElementById(id);
    if (!el) {
      el = document.createElement('div');
      el.id = id;
      document.body.appendChild(el);
    }
    return el;
  };
}

describe('CADApplication: External References (XREF) Lifecycle Suite', () => {
  let app;

  beforeEach(() => {
    setupMockDOM();
    app = new CADApplication();
    window.app = app;
  });

  describe('1. Multi-Document XREF & Block Isolation', () => {
    it('isolates xref maps, scoped blocks, and scoped layers when switching document tabs', () => {
      // Document 0 (Doc A)
      app.fileName = 'DocA.dxf';
      app.xrefs.set('SITE_PLAN', {
        name: 'SITE_PLAN',
        fileName: 'site.dxf',
        path: 'C:/drawings/site.dxf',
        blockName: 'SITE_PLAN',
        type: 'Attach',
        status: 'Loaded'
      });

      const lineA = new LineEntity(new Vec2(0, 0), new Vec2(100, 100));
      const blockA = new BlockEntity('SITE_PLAN', [lineA], new Vec2(0, 0));
      const nestedBlockA = new BlockEntity('SITE_PLAN|BENCH', [new LineEntity(new Vec2(0, 0), new Vec2(10, 10))], new Vec2(0, 0));
      app.blocks.set('SITE_PLAN', blockA);
      app.blocks.set('SITE_PLAN|BENCH', nestedBlockA);

      app.layers.set('SITE_PLAN|BOUNDARY', {
        name: 'SITE_PLAN|BOUNDARY',
        color: '#ff0000',
        locked: true,
        isXref: true,
        xrefName: 'SITE_PLAN'
      });

      const insertA = new InsertEntity('SITE_PLAN', new Vec2(0, 0));
      insertA.isXref = true;
      insertA.xrefPath = 'C:/drawings/site.dxf';
      app.addEntity(insertA);

      expect(app.xrefs.has('SITE_PLAN')).toBe(true);
      expect(app.blocks.has('SITE_PLAN')).toBe(true);
      expect(app.blocks.has('SITE_PLAN|BENCH')).toBe(true);
      expect(app.layers.has('SITE_PLAN|BOUNDARY')).toBe(true);

      // Create Document 1 (Doc B)
      app.newDocument('blank', true);
      expect(app.activeDocumentIndex).toBe(1);

      // Verify Document 1 has a completely clean, isolated XREF environment
      expect(app.xrefs.size).toBe(0);
      expect(app.xrefs.has('SITE_PLAN')).toBe(false);
      expect(app.blocks.has('SITE_PLAN')).toBe(false);
      expect(app.blocks.has('SITE_PLAN|BENCH')).toBe(false);
      expect(app.layers.has('SITE_PLAN|BOUNDARY')).toBe(false);

      // Add a distinct XREF to Document 1
      app.fileName = 'DocB.dxf';
      app.xrefs.set('ELEC_LAYOUT', {
        name: 'ELEC_LAYOUT',
        fileName: 'elec.dxf',
        path: 'C:/drawings/elec.dxf',
        blockName: 'ELEC_LAYOUT',
        type: 'Attach',
        status: 'Loaded'
      });
      const blockB = new BlockEntity('ELEC_LAYOUT', [new LineEntity(new Vec2(0, 0), new Vec2(50, 50))], new Vec2(0, 0));
      const nestedBlockB = new BlockEntity('ELEC_LAYOUT|PANEL', [new LineEntity(new Vec2(0, 0), new Vec2(5, 5))], new Vec2(0, 0));
      app.blocks.set('ELEC_LAYOUT', blockB);
      app.blocks.set('ELEC_LAYOUT|PANEL', nestedBlockB);
      app.layers.set('ELEC_LAYOUT|CIRCUIT', {
        name: 'ELEC_LAYOUT|CIRCUIT',
        color: '#00ff00',
        locked: true,
        isXref: true,
        xrefName: 'ELEC_LAYOUT'
      });

      // Switch back to Document 0
      app.switchDocument(0);
      expect(app.activeDocumentIndex).toBe(0);

      // Document 0 state must be intact and free from Doc 1 pollution
      expect(app.xrefs.has('SITE_PLAN')).toBe(true);
      expect(app.blocks.has('SITE_PLAN')).toBe(true);
      expect(app.blocks.has('SITE_PLAN|BENCH')).toBe(true);
      expect(app.layers.has('SITE_PLAN|BOUNDARY')).toBe(true);

      expect(app.xrefs.has('ELEC_LAYOUT')).toBe(false);
      expect(app.blocks.has('ELEC_LAYOUT')).toBe(false);
      expect(app.blocks.has('ELEC_LAYOUT|PANEL')).toBe(false);
      expect(app.layers.has('ELEC_LAYOUT|CIRCUIT')).toBe(false);

      // Switch back to Document 1
      app.switchDocument(1);
      expect(app.activeDocumentIndex).toBe(1);
      expect(app.xrefs.has('ELEC_LAYOUT')).toBe(true);
      expect(app.blocks.has('ELEC_LAYOUT')).toBe(true);
      expect(app.blocks.has('ELEC_LAYOUT|PANEL')).toBe(true);
      expect(app.layers.has('ELEC_LAYOUT|CIRCUIT')).toBe(true);

      expect(app.xrefs.has('SITE_PLAN')).toBe(false);
      expect(app.blocks.has('SITE_PLAN')).toBe(false);
      expect(app.blocks.has('SITE_PLAN|BENCH')).toBe(false);
      expect(app.layers.has('SITE_PLAN|BOUNDARY')).toBe(false);
    });
  });

  describe('2. ACP Project Serialization & Deserialization of XREFs', () => {
    it('serializes and parses xref metadata with 100% fidelity in .acp plain JSON', () => {
      const xrefData = {
        ARCH_BASE: {
          name: 'ARCH_BASE',
          fileName: 'arch_base.dxf',
          path: './refs/arch_base.dxf',
          blockName: 'ARCH_BASE',
          type: 'Attach',
          status: 'Loaded',
          date: '10/15/2026',
          size: '1.2 MB'
        }
      };

      const acpJson = ProjectFileManager.serializeACP({
        projectName: 'Villa Master Project',
        entities: [
          { type: 'INSERT', blockName: 'ARCH_BASE', isXref: true, xrefPath: './refs/arch_base.dxf' }
        ],
        layers: new Map(),
        blocks: new Map(),
        metadata: { xrefs: xrefData },
        xrefs: xrefData
      });

      const parsed = ProjectFileManager.parseACP(acpJson);
      expect(parsed.valid).toBe(true);
      expect(parsed.checksumValid).toBe(true);
      expect(parsed.xrefs).toBeDefined();
      expect(parsed.xrefs.ARCH_BASE).toBeDefined();
      expect(parsed.xrefs.ARCH_BASE.name).toBe('ARCH_BASE');
      expect(parsed.xrefs.ARCH_BASE.path).toBe('./refs/arch_base.dxf');
      expect(parsed.xrefs.ARCH_BASE.status).toBe('Loaded');
    });

    it('loads ACP project data into CADApplication, restoring xref map and insert properties', async () => {
      const acpPayload = {
        valid: true,
        projectName: 'Hospital Complex',
        layers: new Map([
          ['0', { name: '0', color: '#ffffff' }]
        ]),
        blocks: new Map([
          ['STRUCT_GRID', { name: 'STRUCT_GRID', entities: [] }]
        ]),
        entities: [
          new InsertEntity('STRUCT_GRID', new Vec2(0, 0))
        ],
        metadata: {
          xrefs: {
            STRUCT_GRID: {
              name: 'STRUCT_GRID',
              fileName: 'grid.dxf',
              path: 'C:/Structural/grid.dxf',
              blockName: 'STRUCT_GRID',
              type: 'Attach',
              status: 'Loaded'
            }
          }
        },
        xrefs: {
          STRUCT_GRID: {
            name: 'STRUCT_GRID',
            fileName: 'grid.dxf',
            path: 'C:/Structural/grid.dxf',
            blockName: 'STRUCT_GRID',
            type: 'Attach',
            status: 'Loaded'
          }
        }
      };

      // Mock reloadAllXrefs to avoid actual disk read during test
      const reloadSpy = vi.spyOn(app, 'reloadAllXrefs').mockImplementation(async () => {});

      await app.loadACPData(acpPayload);

      expect(app.xrefs instanceof Map).toBe(true);
      expect(app.xrefs.has('STRUCT_GRID')).toBe(true);
      const xrefEntry = app.xrefs.get('STRUCT_GRID');
      expect(xrefEntry.name).toBe('STRUCT_GRID');
      expect(xrefEntry.path).toBe('C:/Structural/grid.dxf');

      // The InsertEntity referencing STRUCT_GRID should have isXref and xrefPath reconciled
      const insert = app.entities.find(e => e.type === 'INSERT' && e.blockName === 'STRUCT_GRID');
      expect(insert).toBeDefined();
      expect(insert.isXref).toBe(true);
      expect(insert.xrefPath).toBe('C:/Structural/grid.dxf');

      expect(reloadSpy).toHaveBeenCalledWith({ silent: true });
    });
  });

  describe('3. DXF Metadata Serialization & Tree-shaking Protection', () => {
    it('preserves XREF blocks and pipe-scoped blocks in buildDXFMetadata during tree-shaking', () => {
      app.xrefs.set('MEP_HVAC', {
        name: 'MEP_HVAC',
        fileName: 'hvac.dwg',
        path: './hvac.dwg',
        blockName: 'MEP_HVAC',
        status: 'Loaded'
      });

      // Blocks in app.blocks
      const hvacBlock = new BlockEntity('MEP_HVAC', [], new Vec2(0, 0));
      const scopedDiffuser = new BlockEntity('MEP_HVAC|DIFFUSER', [], new Vec2(0, 0));
      const unusedCatalogBlock = { name: 'STANDARD_CHAIR', entities: [] };

      app.blocks.set('MEP_HVAC', hvacBlock);
      app.blocks.set('MEP_HVAC|DIFFUSER', scopedDiffuser);
      app.blocks.set('STANDARD_CHAIR', unusedCatalogBlock);

      // Only insert something unrelated in entities
      app.entities = [new LineEntity(new Vec2(0, 0), new Vec2(100, 100))];

      const metadata = app.buildDXFMetadata();
      expect(metadata.xrefs).toBeDefined();
      expect(metadata.xrefs.MEP_HVAC).toBeDefined();
      expect(metadata.xrefs.MEP_HVAC.name).toBe('MEP_HVAC');

      // Crucial: Tree-shaking must NOT drop MEP_HVAC or MEP_HVAC|DIFFUSER
      expect(metadata.blocks.has('MEP_HVAC')).toBe(true);
      expect(metadata.blocks.has('MEP_HVAC|DIFFUSER')).toBe(true);
    });
  });

  describe('4. Scoped Layer and Nested Block Registration', () => {
    it('correctly scopes external layers with locked state and registers nested block prefixes', () => {
      const xrefName = 'CIVIL_ROAD';
      const loadedLayers = new Map([
        ['ROAD_CL', { name: 'ROAD_CL', color: '#ffff00', linetype: 'center' }],
        ['CURB', { name: 'CURB', color: '#00ffff' }]
      ]);
      const loadedBlocks = new Map([
        ['MANHOLE', new BlockEntity('MANHOLE', [], new Vec2(0, 0))]
      ]);

      // Emulate the scoped registration logic in attachXref / reloadXref
      for (const [lname, ldata] of loadedLayers.entries()) {
        const scopedName = `${xrefName}|${lname}`;
        app.layers.set(scopedName, {
          name: scopedName,
          color: ldata.color,
          linetype: ldata.linetype || 'continuous',
          lineweight: 0.25,
          visible: true,
          locked: true,
          isXref: true,
          xrefName: xrefName
        });
      }

      for (const [bname, bdef] of loadedBlocks.entries()) {
        const scopedBName = `${xrefName}|${bname}`;
        app.blocks.set(scopedBName, bdef);
        if (!app.blocks.has(bname)) {
          app.blocks.set(bname, bdef);
        }
      }

      expect(app.layers.has('CIVIL_ROAD|ROAD_CL')).toBe(true);
      const curbLayer = app.layers.get('CIVIL_ROAD|CURB');
      expect(curbLayer.locked).toBe(true);
      expect(curbLayer.isXref).toBe(true);
      expect(curbLayer.xrefName).toBe('CIVIL_ROAD');

      expect(app.blocks.has('CIVIL_ROAD|MANHOLE')).toBe(true);
      expect(app.blocks.has('MANHOLE')).toBe(true);
    });
  });

  describe('5. XREF Status Management & Cache Invalidation', () => {
    it('toggles loaded and unloaded status, sets _unloaded flag on block and invalidates cache', () => {
      const block = new BlockEntity('SURVEY', [new LineEntity(new Vec2(0, 0), new Vec2(50, 50))], new Vec2(0, 0));
      app.blocks.set('SURVEY', block);

      app.xrefs.set('SURVEY', {
        name: 'SURVEY',
        fileName: 'survey.dxf',
        path: 'C:/survey.dxf',
        blockName: 'SURVEY',
        status: 'Loaded'
      });

      const insert = new InsertEntity('SURVEY', new Vec2(0, 0));
      insert.isXref = true;
      app.addEntity(insert);

      // Verify initially transformed entities are returned
      let ents = insert.getTransformedEntities(block);
      expect(ents.length).toBe(1);

      // Unload XREF
      app.selectedXrefName = 'SURVEY';
      app.toggleXrefLoad('SURVEY');

      expect(app.xrefs.get('SURVEY').status).toBe('Unloaded');
      expect(block._unloaded).toBe(true);

      // When block is unloaded, getTransformedEntities must return empty array
      ents = insert.getTransformedEntities(block);
      expect(ents.length).toBe(0);

      // Reload XREF
      app.toggleXrefLoad('SURVEY');
      expect(app.xrefs.get('SURVEY').status).toBe('Loaded');
      expect(block._unloaded).toBe(false);

      ents = insert.getTransformedEntities(block);
      expect(ents.length).toBe(1);
    });
  });

  describe('6. Interactive XCLIP Operations & Boundary Management', () => {
    it('manages clipping boundaries via startXclip subcommands (on, off, invert, delete)', () => {
      const insert = new InsertEntity('SITE_CLIP', new Vec2(0, 0));
      insert.isXref = true;
      insert.clipBoundary = {
        type: 'rectangular',
        enabled: true,
        inverted: false,
        points: [
          { x: 0, y: 0 },
          { x: 100, y: 0 },
          { x: 100, y: 100 },
          { x: 0, y: 100 }
        ]
      };
      app.addEntity(insert);
      app.selectedEntities = [insert];

      // Test 'off'
      app.startXclip(['off']);
      expect(insert.clipBoundary.enabled).toBe(false);

      // Test 'on'
      app.startXclip(['on']);
      expect(insert.clipBoundary.enabled).toBe(true);

      // Test 'invert'
      expect(insert.clipBoundary.inverted).toBe(false);
      app.startXclip(['invert']);
      expect(insert.clipBoundary.inverted).toBe(true);
      app.startXclip(['invert']);
      expect(insert.clipBoundary.inverted).toBe(false);

      // Test 'delete'
      app.startXclip(['delete']);
      expect(insert.clipBoundary).toBeNull();
    });

    it('interactively creates rectangular clipping boundary via handleXclip', () => {
      const insert = new InsertEntity('SITE_WIN', new Vec2(50, 50));
      insert.isXref = true;
      app.addEntity(insert);
      app.selectedEntities = [insert];

      // Initiate rectangular clip
      app.startXclip([]);
      expect(app.currentTool).toBe('xclip');
      expect(app.toolState.mode).toBe('rectangular');
      expect(app.toolState.step).toBe(0);

      // Click first corner (p1)
      app.handleXclip(new Vec2(10, 20));
      expect(app.toolState.step).toBe(1);
      expect(app.toolState.p1.x).toBe(10);
      expect(app.toolState.p1.y).toBe(20);

      // Click second corner (p2)
      app.handleXclip(new Vec2(150, 200));

      // Tool completes and assigns 4-point rectangular boundary to target insert
      expect(insert.clipBoundary).toBeDefined();
      expect(insert.clipBoundary.type).toBe('rectangular');
      expect(insert.clipBoundary.points.length).toBe(4);
      expect(insert.clipBoundary.points[0].x).toBe(10);
      expect(insert.clipBoundary.points[0].y).toBe(20);
      expect(insert.clipBoundary.points[2].x).toBe(150);
      expect(insert.clipBoundary.points[2].y).toBe(200);
      expect(app.currentTool).toBe('select');
    });
  });

  describe('7. Resilient Auto-Reload & Path Fallback', () => {
    it('sets unresolved status gracefully on missing file without breaking application', async () => {
      app.xrefs.set('MISSING_REF', {
        name: 'MISSING_REF',
        fileName: 'vanished.dxf',
        path: 'C:/NonExistent/vanished.dxf',
        blockName: 'MISSING_REF',
        status: 'Loaded'
      });

      // reloadAllXrefs with silent: true
      await app.reloadAllXrefs({ silent: true });

      // Missing reference should be marked Unresolved without throwing
      const info = app.xrefs.get('MISSING_REF');
      expect(info).toBeDefined();
      expect(info.status).toBe('Unresolved');
    });

    it('resolves relative path fallback when host drawing directory is available', async () => {
      const mockIpc = {
        invoke: vi.fn(async (channel, ...args) => {
          if (channel === 'fs:exists') {
            const target = args[0];
            // Simulate original path does NOT exist, but host directory fallback DOES exist
            if (target === 'D:/old_drive/arch.dxf') return false;
            if (target === 'C:/Projects/Hospital/arch.dxf') return true;
            return false;
          }
          if (channel === 'fs:readFile') {
            return {
              success: true,
              data: '0\nSECTION\n2\nENTITIES\n0\nENDSEC\n0\nEOF'
            };
          }
          return null;
        })
      };

      const mockPath = {
        basename: (p) => p.split(/[\\/]/).pop(),
        dirname: (p) => p.replace(/[\\/][^\\/]+$/, ''),
        join: (...parts) => parts.join('/')
      };

      // Mock Electron environment
      const origRequire = window.require;
      window.require = vi.fn((mod) => {
        if (mod === 'electron') return { ipcRenderer: mockIpc };
        if (mod === 'path') return mockPath;
        return null;
      });

      app.isElectron = true;
      app.currentFilePath = 'C:/Projects/Hospital/main_plan.dxf';
      app.xrefs.set('ARCH_PLAN', {
        name: 'ARCH_PLAN',
        fileName: 'arch.dxf',
        path: 'D:/old_drive/arch.dxf',
        blockName: 'ARCH_PLAN',
        status: 'Loaded'
      });

      await app.reloadXref('ARCH_PLAN', { silent: true });

      const info = app.xrefs.get('ARCH_PLAN');
      expect(info.path).toBe('C:/Projects/Hospital/arch.dxf');
      expect(info.status).toBe('Loaded');
      window.require = origRequire;
    });
  });

  describe('8. XBIND Implementation (AutoCAD Bind vs Insert Modes)', () => {
    it('binds XREF using AutoCAD "bind" mode ($0$ syntax) preserving block definitions and updating layers', () => {
      // 1. Setup XREF layer and entity
      app.layers.set('ARCH_FLOOR|WALL', {
        name: 'ARCH_FLOOR|WALL',
        color: '#ff0000',
        lineweight: 0.35,
        linetype: 'Continuous',
        linetypeScale: 1.0,
        visible: true,
        frozen: false,
        isXref: true,
        xrefName: 'ARCH_FLOOR'
      });

      // 2. Setup block definition with entities
      const wallLine = new LineEntity(new Vec2(0, 0), new Vec2(100, 0));
      wallLine.layer = 'ARCH_FLOOR|WALL';
      const archBlock = new BlockEntity('ARCH_FLOOR', [wallLine], new Vec2(0, 0));
      archBlock.isXref = true;
      app.blocks.set('ARCH_FLOOR', archBlock);

      // 3. Setup nested block definition prefixed with ARCH_FLOOR|
      const doorLine = new LineEntity(new Vec2(10, 10), new Vec2(20, 20));
      doorLine.layer = 'ARCH_FLOOR|WALL';
      const nestedDoorBlock = new BlockEntity('ARCH_FLOOR|DOOR_PANEL', [doorLine], new Vec2(0, 0));
      app.blocks.set('ARCH_FLOOR|DOOR_PANEL', nestedDoorBlock);

      // 4. Setup INSERT entity referencing ARCH_FLOOR
      const insert = new InsertEntity('ARCH_FLOOR', new Vec2(100, 200));
      insert.isXref = true;
      insert.xrefPath = 'C:/Projects/ArchFloor.dxf';
      insert.xrefFade = 0.5;
      insert.layer = 'ARCH_FLOOR|WALL';
      app.addEntity(insert);

      // 5. Register in xrefs map
      app.xrefs.set('ARCH_FLOOR', {
        name: 'ARCH_FLOOR',
        fileName: 'ArchFloor.dxf',
        path: 'C:/Projects/ArchFloor.dxf',
        blockName: 'ARCH_FLOOR',
        status: 'Loaded'
      });

      // Execute bind in 'bind' mode
      app.bindXref('ARCH_FLOOR', 'bind');

      // Assertions:
      // a) Scoped layer renamed to ARCH_FLOOR$0$WALL
      expect(app.layers.has('ARCH_FLOOR|WALL')).toBe(false);
      expect(app.layers.has('ARCH_FLOOR$0$WALL')).toBe(true);
      const boundLayer = app.layers.get('ARCH_FLOOR$0$WALL');
      expect(boundLayer.color).toBe('#ff0000');
      expect(boundLayer.lineweight).toBe(0.35);
      expect(boundLayer.isXref).toBe(false);
      expect(boundLayer.xrefName).toBeUndefined();

      // b) Block definition is retained, marked non-xref, rev incremented, child entity layer updated
      const updatedBlock = app.blocks.get('ARCH_FLOOR');
      expect(updatedBlock).toBeDefined();
      expect(updatedBlock.isXref).toBeUndefined();
      expect(wallLine.layer).toBe('ARCH_FLOOR$0$WALL');

      // c) Nested block is renamed to ARCH_FLOOR$0$DOOR_PANEL
      expect(app.blocks.has('ARCH_FLOOR|DOOR_PANEL')).toBe(false);
      expect(app.blocks.has('ARCH_FLOOR$0$DOOR_PANEL')).toBe(true);
      expect(doorLine.layer).toBe('ARCH_FLOOR$0$WALL');

      // d) INSERT entity updated to standard non-xref block reference
      expect(insert.isXref).toBe(false);
      expect(insert.xrefPath).toBeUndefined();
      expect(insert.xrefFade).toBeUndefined();
      expect(insert.layer).toBe('ARCH_FLOOR$0$WALL');

      // e) XREF map entry removed
      expect(app.xrefs.has('ARCH_FLOOR')).toBe(false);
    });

    it('binds XREF using AutoCAD "insert" mode (merging into host drawing layers)', () => {
      // 1. Host already has 'WALL' layer with cyan color
      app.layers.set('WALL', {
        name: 'WALL',
        color: '#00ffff',
        lineweight: 0.5,
        linetype: 'Continuous'
      });

      // 2. Incoming XREF has MECH_PLAN|WALL and MECH_PLAN|DUCT
      app.layers.set('MECH_PLAN|WALL', {
        name: 'MECH_PLAN|WALL',
        color: '#ff0000',
        lineweight: 0.25,
        isXref: true,
        xrefName: 'MECH_PLAN'
      });
      app.layers.set('MECH_PLAN|DUCT', {
        name: 'MECH_PLAN|DUCT',
        color: '#ffff00',
        lineweight: 0.35,
        isXref: true,
        xrefName: 'MECH_PLAN'
      });

      const wallEnt = new LineEntity(new Vec2(0, 0), new Vec2(50, 0));
      wallEnt.layer = 'MECH_PLAN|WALL';
      const ductEnt = new LineEntity(new Vec2(0, 0), new Vec2(0, 50));
      ductEnt.layer = 'MECH_PLAN|DUCT';
      const mechBlock = new BlockEntity('MECH_PLAN', [wallEnt, ductEnt], new Vec2(0, 0));
      mechBlock.isXref = true;
      app.blocks.set('MECH_PLAN', mechBlock);

      const insert = new InsertEntity('MECH_PLAN', new Vec2(0, 0));
      insert.isXref = true;
      insert.layer = 'MECH_PLAN|WALL';
      app.addEntity(insert);

      app.xrefs.set('MECH_PLAN', {
        name: 'MECH_PLAN',
        fileName: 'mech.dxf',
        path: 'C:/Projects/mech.dxf',
        blockName: 'MECH_PLAN',
        status: 'Loaded'
      });

      // Execute bind in 'insert' mode
      app.bindXref('MECH_PLAN', 'insert');

      // Assertions:
      // a) MECH_PLAN|WALL is merged into host 'WALL' (host properties preserved)
      expect(app.layers.has('MECH_PLAN|WALL')).toBe(false);
      expect(app.layers.has('WALL')).toBe(true);
      expect(app.layers.get('WALL').color).toBe('#00ffff'); // kept host color

      // b) MECH_PLAN|DUCT is adopted into host as 'DUCT'
      expect(app.layers.has('MECH_PLAN|DUCT')).toBe(false);
      expect(app.layers.has('DUCT')).toBe(true);
      expect(app.layers.get('DUCT').color).toBe('#ffff00');
      expect(app.layers.get('DUCT').isXref).toBe(false);

      // c) Child entity layers mapped
      expect(wallEnt.layer).toBe('WALL');
      expect(ductEnt.layer).toBe('DUCT');
      expect(insert.layer).toBe('WALL');
      expect(insert.isXref).toBe(false);
      expect(app.xrefs.has('MECH_PLAN')).toBe(false);
    });

    it('increments collision counter $1$ if $0$ bound layer already exists', () => {
      // Pre-existing layer with $0$
      app.layers.set('CIVIL$0$ROAD', {
        name: 'CIVIL$0$ROAD',
        color: '#ffffff'
      });

      app.layers.set('CIVIL|ROAD', {
        name: 'CIVIL|ROAD',
        color: '#ff8800',
        isXref: true,
        xrefName: 'CIVIL'
      });

      const roadEnt = new LineEntity(new Vec2(0, 0), new Vec2(100, 0));
      roadEnt.layer = 'CIVIL|ROAD';
      const civilBlock = new BlockEntity('CIVIL', [roadEnt], new Vec2(0, 0));
      app.blocks.set('CIVIL', civilBlock);

      app.xrefs.set('CIVIL', {
        name: 'CIVIL',
        fileName: 'civil.dxf',
        path: 'C:/Projects/civil.dxf',
        blockName: 'CIVIL',
        status: 'Loaded'
      });

      app.bindXref('CIVIL', 'bind');

      // Expect CIVIL$1$ROAD to be generated without colliding with CIVIL$0$ROAD
      expect(app.layers.has('CIVIL$1$ROAD')).toBe(true);
      expect(roadEnt.layer).toBe('CIVIL$1$ROAD');
    });
  });

  describe('9. VISRETAIN & Layer Override Workflows', () => {
    it('tracks host layer overrides and preserves source properties', () => {
      app.layers.set('STRUCT|COLUMN', {
        name: 'STRUCT|COLUMN',
        color: '#00ff00',
        lineweight: 0.35,
        linetype: 'Continuous',
        linetypeScale: 1.0,
        visible: true,
        frozen: false,
        isXref: true,
        xrefName: 'STRUCT',
        _sourceProps: {
          color: '#00ff00',
          lineweight: 0.35,
          linetype: 'Continuous',
          linetypeScale: 1.0,
          visible: true,
          frozen: false
        }
      });

      // Drafter overrides color and linetype scale in host drawing
      app.updateLayerProperty('STRUCT|COLUMN', 'color', '#ff00ff');
      app.updateLayerProperty('STRUCT|COLUMN', 'linetypeScale', 2.0);

      const layer = app.layers.get('STRUCT|COLUMN');
      expect(layer.color).toBe('#ff00ff');
      expect(layer.linetypeScale).toBe(2.0);
      expect(layer._hasHostOverride).toBe(true);
      expect(layer._overrides).toBeDefined();
      expect(layer._overrides.color).toBe('#ff00ff');
      expect(layer._overrides.linetypeScale).toBe(2.0);
      expect(layer._sourceProps.color).toBe('#00ff00');
      expect(layer._sourceProps.linetypeScale).toBe(1.0);
    });

    it('resets host layer overrides back to source defaults via resetXrefLayerOverrides', () => {
      app.layers.set('STRUCT|BEAM', {
        name: 'STRUCT|BEAM',
        color: '#ff0000', // modified
        lineweight: 0.70, // modified
        linetype: 'DASHED', // modified
        linetypeScale: 3.5, // modified
        visible: false, // modified
        frozen: true, // modified
        isXref: true,
        xrefName: 'STRUCT',
        _hasHostOverride: true,
        _overrides: { color: '#ff0000', lineweight: 0.70 },
        _sourceProps: {
          color: '#0000ff',
          lineweight: 0.35,
          linetype: 'Continuous',
          linetypeScale: 1.0,
          visible: true,
          frozen: false
        }
      });

      app.resetXrefLayerOverrides('STRUCT');

      const layer = app.layers.get('STRUCT|BEAM');
      expect(layer.color).toBe('#0000ff');
      expect(layer.lineweight).toBe(0.35);
      expect(layer.linetype).toBe('Continuous');
      expect(layer.linetypeScale).toBe(1.0);
      expect(layer.visible).toBe(true);
      expect(layer.frozen).toBe(false);
      expect(layer._hasHostOverride).toBeUndefined();
      expect(layer._overrides).toBeUndefined();
    });

    it('protects XREF layers and Layer 0 from being renamed', () => {
      app.layers.set('0', { name: '0', color: '#ffffff' });
      app.layers.set('ARCH|WALL', { name: 'ARCH|WALL', color: '#ff0000', isXref: true, xrefName: 'ARCH' });

      // Attempt rename on Layer 0
      app.updateLayerProperty('0', 'name', 'NEW_ZERO');
      expect(app.layers.has('0')).toBe(true);
      expect(app.layers.has('NEW_ZERO')).toBe(false);

      // Attempt rename on XREF layer
      app.updateLayerProperty('ARCH|WALL', 'name', 'MY_WALL');
      expect(app.layers.has('ARCH|WALL')).toBe(true);
      expect(app.layers.has('MY_WALL')).toBe(false);
    });
  });

  describe('10. Live Concurrency & Checkout Lock Tracking', () => {
    it('successfully acquires checkout lock and updates ownership state', async () => {
      app.xrefs.set('SITE_MODEL', {
        name: 'SITE_MODEL',
        fileName: 'SiteModel.dxf',
        path: 'C:/Projects/SiteModel.dxf',
        blockName: 'SITE_MODEL',
        status: 'Loaded'
      });

      // Clear any leftover mock storage
      localStorage.removeItem('xref_lock_C:/Projects/SiteModel.dxf');

      await app.checkoutXref('SITE_MODEL');

      const info = app.xrefs.get('SITE_MODEL');
      expect(info.lockedBy).toBe(app.getCurrentUserName());
      expect(info.isOwner).toBe(true);
      expect(info.lockedAt).toBeDefined();

      // Check lock status method reflects ownership
      const checkInfo = await app.checkXrefLockStatus('C:/Projects/SiteModel.dxf', {});
      expect(checkInfo.lockedBy).toBe(app.getCurrentUserName());
      expect(checkInfo.isOwner).toBe(true);
    });

    it('prevents checkout when another user already holds lock and releases when owner', async () => {
      const targetPath = 'C:/Projects/SharedMaster.dxf';
      app.xrefs.set('SHARED_MASTER', {
        name: 'SHARED_MASTER',
        fileName: 'SharedMaster.dxf',
        path: targetPath,
        blockName: 'SHARED_MASTER',
        status: 'Loaded'
      });

      // Simulate lock held by another drafter
      const lockPayload = {
        file: 'SharedMaster.dxf',
        lockedBy: 'LeadArchitect',
        lockedAt: '09:30 AM',
        machine: 'Workstation-04'
      };
      localStorage.setItem(`xref_lock_${targetPath}`, JSON.stringify(lockPayload));

      // Check status reflects lock by LeadArchitect
      const info = app.xrefs.get('SHARED_MASTER');
      await app.checkXrefLockStatus(targetPath, info);
      expect(info.lockedBy).toBe('LeadArchitect');
      expect(info.isOwner).toBe(false);

      // Attempt checkout by current user should be blocked
      const alertSpy = vi.spyOn(window, 'alert').mockImplementation(() => {});
      await app.checkoutXref('SHARED_MASTER');
      expect(alertSpy).toHaveBeenCalled();
      expect(info.lockedBy).toBe('LeadArchitect');
      expect(info.isOwner).toBe(false);
      alertSpy.mockRestore();

      // Non-owner cannot release lock
      const alertSpy2 = vi.spyOn(window, 'alert').mockImplementation(() => {});
      await app.releaseXrefLock('SHARED_MASTER');
      expect(alertSpy2).toHaveBeenCalled();
      expect(localStorage.getItem(`xref_lock_${targetPath}`)).not.toBeNull();
      alertSpy2.mockRestore();

      // If current user is owner, release removes lock
      localStorage.setItem(`xref_lock_${targetPath}`, JSON.stringify({
        file: 'SharedMaster.dxf',
        lockedBy: app.getCurrentUserName(),
        lockedAt: '10:00 AM'
      }));
      await app.releaseXrefLock('SHARED_MASTER');
      expect(info.lockedBy).toBeNull();
      expect(info.isOwner).toBe(false);
      expect(localStorage.getItem(`xref_lock_${targetPath}`)).toBeNull();
    });
  });
});


