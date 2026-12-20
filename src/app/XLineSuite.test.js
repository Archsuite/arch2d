import { describe, it, expect, beforeEach, vi } from 'vitest';
import { CADApplication } from './CADApplication.js';
import { Vec2 } from '../math/Vec2.js';
import { XLineEntity } from '../entities/Geometry.js';
import { DXFHandler } from '../io/DXFHandler.js';
import { Transform } from '../core/Transform.js';

function setupDOM() {
  document.body.innerHTML = `
    <div id="canvasContainer" style="width: 800px; height: 600px;">
      <canvas id="cadCanvas" width="800" height="600"></canvas>
    </div>
    <div id="cmdOutput"></div>
    <div id="cmdPrompt"></div>
    <input id="cmdInput" type="text" />
    <span id="zoomLevel"></span>
    <span id="toolStatus"></span>
    <input id="snapEndpoint" type="checkbox" checked />
    <input id="snapMidpoint" type="checkbox" checked />
    <input id="snapCenter" type="checkbox" checked />
    <input id="snapIntersection" type="checkbox" checked />
    <input id="snapNearest" type="checkbox" />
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
      arcTo: vi.fn(),
      ellipse: vi.fn(),
      clearRect: vi.fn(),
      clip: vi.fn(),
      setLineDash: vi.fn(),
      getLineDash: () => [],
      fillText: vi.fn(),
      strokeText: vi.fn(),
      measureText: () => ({ width: 10 }),
      transform: vi.fn(),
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

describe('XLine (Construction Line) Suite', () => {
  let app;

  beforeEach(() => {
    setupDOM();
    app = new CADApplication();
    app.entities = [];
  });

  describe('XLineEntity Serialization & Self-Healing', () => {
    it('creates XLineEntity and ensures direction is normalized Vec2', () => {
      const xl = new XLineEntity(new Vec2(100, 200), new Vec2(10, 0));
      expect(xl.basePoint).toBeInstanceOf(Vec2);
      expect(xl.direction).toBeInstanceOf(Vec2);
      expect(xl.direction.x).toBeCloseTo(1, 5);
      expect(xl.direction.y).toBeCloseTo(0, 5);
    });

    it('deserializes from raw JSON with plain {x,y} objects and self-heals to Vec2', () => {
      const rawJsonData = {
        type: 'XLINE',
        basePoint: { x: 50, y: 150 },
        direction: { x: 0, y: 5 },
        layer: 'A-CONSTR',
        linetype: 'dashed'
      };

      const deserialized = XLineEntity.deserialize(rawJsonData);
      expect(deserialized).toBeInstanceOf(XLineEntity);
      expect(deserialized.basePoint).toBeInstanceOf(Vec2);
      expect(deserialized.direction).toBeInstanceOf(Vec2);
      expect(deserialized.basePoint.x).toBe(50);
      expect(deserialized.basePoint.y).toBe(150);
      expect(deserialized.direction.x).toBeCloseTo(0, 5);
      expect(deserialized.direction.y).toBeCloseTo(1, 5);
    });

    it('renders on canvas without errors even if basePoint was corrupted to plain object', () => {
      const xl = new XLineEntity(new Vec2(0, 0), new Vec2(1, 0));
      // Simulate raw JSON pollution
      xl.basePoint = { x: 100, y: 200 };
      xl.direction = { x: 1, y: 0 };

      const tf = new Transform();
      const mockCtx = HTMLCanvasElement.prototype.getContext();

      expect(() => {
        xl.draw(mockCtx, tf);
      }).not.toThrow();

      // Ensure defensive healing occurred
      expect(xl.basePoint).toBeInstanceOf(Vec2);
      expect(xl.direction).toBeInstanceOf(Vec2);
    });

    it('clones and hit-tests correctly', () => {
      const xl = new XLineEntity(new Vec2(0, 100), new Vec2(1, 0));
      const cloned = xl.clone();
      expect(cloned).toBeInstanceOf(XLineEntity);
      expect(cloned.basePoint).toBeInstanceOf(Vec2);
      expect(cloned.direction).toBeInstanceOf(Vec2);
      expect(cloned.basePoint.y).toBe(100);

      // Point on the line (x=500, y=100)
      expect(xl.hitTest(new Vec2(500, 100), 5)).toBe(true);
      // Point off the line (x=500, y=200)
      expect(xl.hitTest(new Vec2(500, 200), 5)).toBe(false);
    });

    it('deserializes correctly through DXFHandler.deserializeEntity', () => {
      const d = {
        type: 'XLINE',
        id: 999,
        basePoint: { x: 250, y: 350 },
        direction: { x: 0, y: 1 },
        layer: 'A-CONSTR',
        linetype: 'dashed'
      };
      const ent = DXFHandler.deserializeEntity(d);
      expect(ent).toBeInstanceOf(XLineEntity);
      expect(ent.basePoint).toBeInstanceOf(Vec2);
      expect(ent.direction).toBeInstanceOf(Vec2);
      expect(ent.basePoint.x).toBe(250);
      expect(ent.basePoint.y).toBe(350);
      expect(ent.direction.y).toBeCloseTo(1, 5);
    });
  });

  describe('XLine Command & Subcommand Processing', () => {
    it('activates xline tool when typing XL or XLINE', async () => {
      await app.processCommand('XL');
      expect(app.currentTool).toBe('xline');
      expect(app.toolState.mode).toBe('2point');

      await app.processCommand('XLINE');
      expect(app.currentTool).toBe('xline');
      expect(app.toolState.mode).toBe('2point');
    });

    it('switches to horizontal mode when user inputs H while in xline', async () => {
      await app.processCommand('XL');
      expect(app.currentTool).toBe('xline');

      await app.processCommand('H');
      expect(app.currentTool).toBe('xline');
      expect(app.toolState.mode).toBe('horizontal');
    });

    it('switches to vertical mode when user inputs V while in xline', async () => {
      await app.processCommand('XL');
      expect(app.currentTool).toBe('xline');

      await app.processCommand('V');
      expect(app.currentTool).toBe('xline');
      expect(app.toolState.mode).toBe('vertical');
    });

    it('switches back to 2-point mode when user inputs 2P or P', async () => {
      await app.processCommand('XL');
      await app.processCommand('H');
      expect(app.toolState.mode).toBe('horizontal');

      await app.processCommand('2P');
      expect(app.toolState.mode).toBe('2point');
    });

    it('directly activates horizontal or vertical mode via combined commands', async () => {
      await app.processCommand('XLH');
      expect(app.currentTool).toBe('xline');
      expect(app.toolState.mode).toBe('horizontal');

      await app.processCommand('XLV');
      expect(app.currentTool).toBe('xline');
      expect(app.toolState.mode).toBe('vertical');

      await app.processCommand('XL H');
      expect(app.currentTool).toBe('xline');
      expect(app.toolState.mode).toBe('horizontal');

      await app.processCommand('XL V');
      expect(app.currentTool).toBe('xline');
      expect(app.toolState.mode).toBe('vertical');
    });
  });

  describe('Interactive Placement with handleXLine', () => {
    it('stamps horizontal XLines continuously at through-point Y coordinate', () => {
      app.setTool('xline_hor');
      expect(app.toolState.mode).toBe('horizontal');

      // Click 1: through (0, 150)
      app.handleXLine(new Vec2(0, 150));
      expect(app.entities.length).toBe(1);
      expect(app.entities[0]).toBeInstanceOf(XLineEntity);
      expect(app.entities[0].basePoint.y).toBe(150);
      expect(app.entities[0].direction.x).toBeCloseTo(1, 5);
      expect(app.entities[0].direction.y).toBeCloseTo(0, 5);

      // Click 2: through (200, 300) - continuous placement
      app.handleXLine(new Vec2(200, 300));
      expect(app.entities.length).toBe(2);
      expect(app.entities[1]).toBeInstanceOf(XLineEntity);
      expect(app.entities[1].basePoint.y).toBe(300);
      expect(app.entities[1].direction.x).toBeCloseTo(1, 5);
      expect(app.entities[1].direction.y).toBeCloseTo(0, 5);
    });

    it('stamps vertical XLines continuously at through-point X coordinate', () => {
      app.setTool('xline_ver');
      expect(app.toolState.mode).toBe('vertical');

      // Click 1: through (400, 0)
      app.handleXLine(new Vec2(400, 0));
      expect(app.entities.length).toBe(1);
      expect(app.entities[0]).toBeInstanceOf(XLineEntity);
      expect(app.entities[0].basePoint.x).toBe(400);
      expect(app.entities[0].direction.x).toBeCloseTo(0, 5);
      expect(app.entities[0].direction.y).toBeCloseTo(1, 5);

      // Click 2: through (650, 100) - continuous placement
      app.handleXLine(new Vec2(650, 100));
      expect(app.entities.length).toBe(2);
      expect(app.entities[1]).toBeInstanceOf(XLineEntity);
      expect(app.entities[1].basePoint.x).toBe(650);
      expect(app.entities[1].direction.x).toBeCloseTo(0, 5);
      expect(app.entities[1].direction.y).toBeCloseTo(1, 5);
    });

    it('stamps 2-point XLine from base point through target point', () => {
      app.setTool('xline');
      expect(app.toolState.mode).toBe('2point');

      // Click 1: Base point
      app.handleXLine(new Vec2(100, 100));
      expect(app.entities.length).toBe(0);
      expect(app.toolState.p1).not.toBeNull();

      // Click 2: Through point (200, 200) -> 45 degree angle
      app.handleXLine(new Vec2(200, 200));
      expect(app.entities.length).toBe(1);
      expect(app.entities[0]).toBeInstanceOf(XLineEntity);
      expect(app.entities[0].basePoint.x).toBe(100);
      expect(app.entities[0].basePoint.y).toBe(100);
      expect(app.entities[0].direction.x).toBeCloseTo(Math.SQRT1_2, 4);
      expect(app.entities[0].direction.y).toBeCloseTo(Math.SQRT1_2, 4);
    });

    it('pushes undo action on creation of XLine', () => {
      app.setTool('xline_hor');
      app.handleXLine(new Vec2(0, 500));
      expect(app.entities.length).toBe(1);

      app.undo();
      expect(app.entities.length).toBe(0);

      app.redo();
      expect(app.entities.length).toBe(1);
    });
  });

  describe('Project Save/Load Round-Trip Persistence', () => {
    it('includes XLINE in customEntities DXF metadata during project export', () => {
      const xl = new XLineEntity(new Vec2(120, 340), new Vec2(1, 0));
      app.entities.push(xl);

      const meta = app.buildDXFMetadata();
      expect(meta.customEntities).toBeDefined();
      const exportedXLine = meta.customEntities.find(e => e.type === 'XLINE');
      expect(exportedXLine).toBeDefined();
      expect(exportedXLine.basePoint.x).toBe(120);
      expect(exportedXLine.basePoint.y).toBe(340);
    });
  });
});
