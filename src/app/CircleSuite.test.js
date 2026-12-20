import { describe, it, expect, beforeEach, vi } from 'vitest';
import { CADApplication } from './CADApplication.js';
import { Vec2 } from '../math/Vec2.js';
import { CircleEntity, LineEntity } from '../entities/Geometry.js';

function setupDOM() {
  document.body.innerHTML = `
    <div id="canvasContainer" style="width: 800px; height: 600px;">
      <canvas id="cadCanvas"></canvas>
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
    <div id="ribbonToolCircle"></div>
    <div id="ribbonToolCircleHome"></div>
    <div id="toolCadCircle"></div>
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
      bezierCurveTo: vi.fn(),
      quadraticCurveTo: vi.fn(),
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
      drawImage: vi.fn(),
      createLinearGradient: () => ({ addColorStop: vi.fn() }),
      createRadialGradient: () => ({ addColorStop: vi.fn() }),
      createPattern: () => ({})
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

describe('CAD 6-Mode Circle Suite', () => {
  let app;

  beforeEach(() => {
    setupDOM();
    app = new CADApplication();
    app.entities = [];
  });

  describe('Mathematical Solvers', () => {
    it('compute2PointCircle: calculates correct center and radius', () => {
      const p1 = new Vec2(0, 0);
      const p2 = new Vec2(100, 0);
      const res = app.compute2PointCircle(p1, p2);
      expect(res).not.toBeNull();
      expect(res.center.x).toBeCloseTo(50, 4);
      expect(res.center.y).toBeCloseTo(0, 4);
      expect(res.radius).toBeCloseTo(50, 4);
    });

    it('compute2PointCircle: returns null for coincident points', () => {
      const p1 = new Vec2(50, 50);
      const p2 = new Vec2(50, 50);
      const res = app.compute2PointCircle(p1, p2);
      expect(res).toBeNull();
    });

    it('compute3PointCircle: computes circumscribed circle for 3 non-collinear points', () => {
      const p1 = new Vec2(0, 0);
      const p2 = new Vec2(100, 0);
      const p3 = new Vec2(50, 50);
      const res = app.compute3PointCircle(p1, p2, p3);
      expect(res).not.toBeNull();
      expect(res.center.x).toBeCloseTo(50, 4);
      expect(res.center.y).toBeCloseTo(0, 4);
      expect(res.radius).toBeCloseTo(50, 4);

      // Distance from center to all 3 points should match radius
      expect(res.center.dist(p1)).toBeCloseTo(50, 4);
      expect(res.center.dist(p2)).toBeCloseTo(50, 4);
      expect(res.center.dist(p3)).toBeCloseTo(50, 4);
    });

    it('compute3PointCircle: returns null for collinear points', () => {
      const p1 = new Vec2(0, 0);
      const p2 = new Vec2(50, 50);
      const p3 = new Vec2(100, 100);
      const res = app.compute3PointCircle(p1, p2, p3);
      expect(res).toBeNull();
    });

    it('computeTanTanRadiusCircle: computes circle tangent to two perpendicular lines', () => {
      // Horizontal line along Y = 0 (p1: (0,0) -> (100,0))
      // Vertical line along X = 0 (p1: (0,0) -> (0,100))
      const line1 = new LineEntity(new Vec2(0, 0), new Vec2(100, 0));
      const line2 = new LineEntity(new Vec2(0, 0), new Vec2(0, 100));
      
      const pick1 = new Vec2(50, 5); // near line 1 in positive quadrant
      const pick2 = new Vec2(5, 50); // near line 2 in positive quadrant
      const radius = 20;

      const res = app.computeTanTanRadiusCircle(line1, pick1, line2, pick2, radius);
      expect(res).not.toBeNull();
      expect(res.center.x).toBeCloseTo(20, 3);
      expect(res.center.y).toBeCloseTo(20, 3);
      expect(res.radius).toBeCloseTo(20, 3);
    });

    it('computeTanTanTanCircle: computes inscribed circle in right triangle of 3 lines', () => {
      // Line 1: bottom Y = 0
      const line1 = new LineEntity(new Vec2(0, 0), new Vec2(100, 0));
      // Line 2: left X = 0
      const line2 = new LineEntity(new Vec2(0, 0), new Vec2(0, 100));
      // Line 3: hypotenuse from (0, 100) to (100, 0)
      const line3 = new LineEntity(new Vec2(0, 100), new Vec2(100, 0));

      const pick1 = new Vec2(30, 0);
      const pick2 = new Vec2(0, 30);
      const pick3 = new Vec2(50, 50);

      const res = app.computeTanTanTanCircle(line1, pick1, line2, pick2, line3, pick3);
      expect(res).not.toBeNull();
      // For right triangle with legs a=100, b=100, c=100*sqrt(2)=141.421356
      // Incircle radius r = (a + b - c)/2 = (200 - 141.421356)/2 = 29.2893
      const expectedR = (200 - 100 * Math.SQRT2) / 2;
      expect(res.radius).toBeCloseTo(expectedR, 2);
      expect(res.center.x).toBeCloseTo(expectedR, 2);
      expect(res.center.y).toBeCloseTo(expectedR, 2);
    });
  });

  describe('Interactive Workflow & Tool State', () => {
    it('Mode 1 (circle): 2-step click creates circle and stays in tool for continuous drawing', () => {
      app.setTool('circle');
      expect(app.currentTool).toBe('circle');

      // Step 1: Center
      app.handleCircle(new Vec2(10, 20));
      expect(app.toolState.center).toEqual(new Vec2(10, 20));
      expect(app.entities.length).toBe(0);

      // Step 2: Radius point
      app.handleCircle(new Vec2(40, 20)); // dist = 30
      expect(app.entities.length).toBe(1);
      const circle = app.entities[0];
      expect(circle).toBeInstanceOf(CircleEntity);
      expect(circle.center.x).toBe(10);
      expect(circle.center.y).toBe(20);
      expect(circle.radius).toBeCloseTo(30, 4);

      // Verify continuous drawing tool remains circle
      expect(app.currentTool).toBe('circle');
      expect(app.toolState.center).toBeUndefined();
    });

    it('Mode 2 (circle_diam): creates circle with half-distance radius', () => {
      app.setTool('circle_diam');
      expect(app.currentTool).toBe('circle_diam');

      // Step 1: Center
      app.handleCircle(new Vec2(0, 0));
      // Step 2: Diameter edge point at (0, 100) -> diameter = 100, radius = 50
      app.handleCircle(new Vec2(0, 100));
      expect(app.entities.length).toBe(1);
      const circle = app.entities[0];
      expect(circle.radius).toBeCloseTo(50, 4);
    });

    it('Mode 3 (circle_2p): creates circle across 2 opposite diameter points', () => {
      app.setTool('circle_2p');
      // Point 1
      app.handleCircle(new Vec2(-50, 0));
      // Point 2
      app.handleCircle(new Vec2(50, 0));

      expect(app.entities.length).toBe(1);
      const circle = app.entities[0];
      expect(circle.center.x).toBeCloseTo(0, 4);
      expect(circle.center.y).toBeCloseTo(0, 4);
      expect(circle.radius).toBeCloseTo(50, 4);
    });

    it('Mode 4 (circle_3p): creates circle passing through 3 points', () => {
      app.setTool('circle_3p');
      app.handleCircle(new Vec2(0, 0));
      app.handleCircle(new Vec2(60, 0));
      app.handleCircle(new Vec2(30, 30));

      expect(app.entities.length).toBe(1);
      const circle = app.entities[0];
      expect(circle.center.x).toBeCloseTo(30, 3);
      expect(circle.center.y).toBeCloseTo(0, 3);
      expect(circle.radius).toBeCloseTo(30, 3);
    });
  });

  describe('Command Bar Execution & Shortcuts', () => {
    it('recognizes circle aliases in processCommand', async () => {
      await app.processCommand('C');
      expect(app.currentTool).toBe('circle');

      await app.processCommand('CD');
      expect(app.currentTool).toBe('circle_diam');

      await app.processCommand('2P');
      expect(app.currentTool).toBe('circle_2p');

      await app.processCommand('3PC');
      expect(app.currentTool).toBe('circle_3p');

      await app.processCommand('TTR');
      expect(app.currentTool).toBe('circle_ttr');

      await app.processCommand('TTT');
      expect(app.currentTool).toBe('circle_ttt');
    });

    it('switches sub-mode when typing D while in circle prompt', async () => {
      app.setTool('circle');
      app.toolState.center = new Vec2(100, 100);
      await app.processCommand('D 50');
      expect(app.entities.length).toBe(1);
      expect(app.entities[0].radius).toBeCloseTo(25, 4);
    });

    it('tracks circle creation in undoManager', () => {
      app.setTool('circle');
      app.handleCircle(new Vec2(0, 0));
      app.handleCircle(new Vec2(10, 0));

      expect(app.entities.length).toBe(1);
      app.undo();
      expect(app.entities.length).toBe(0);
      app.redo();
      expect(app.entities.length).toBe(1);
    });
  });
});
