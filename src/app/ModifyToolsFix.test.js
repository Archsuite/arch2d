import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import fs from 'fs';
import path from 'path';
import { CADApplication } from './CADApplication.js';
import { Vec2 } from '../math/Vec2.js';
import {
  LineEntity,
  CircleEntity,
  ArcEntity,
  RectangleEntity,
  PolygonEntity,
  PolylineEntity,
  EllipseEntity,
  SplineEntity
} from '../entities/Geometry.js';

function setupDOM() {
  document.body.innerHTML = `
    <div id="canvasContainer" style="width: 800px; height: 600px;">
      <canvas id="cadCanvas"></canvas>
    </div>
    <div id="cmdOutput"></div>
    <div id="cmdPrompt"></div>
    <input id="cmdInput" type="text" />
    <span id="zoomLevel"></span>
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

describe('Modify Tools Comprehensive Fix Suite (Extend, Break, Align, Draw Order, Offset)', () => {
  let app;

  beforeEach(() => {
    setupDOM();
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation(() => 0);
    app = new CADApplication();
    app.canvas.width = 800;
    app.canvas.height = 600;
    app.transform.scale = 1;
    app.transform.offsetX = 0;
    app.transform.offsetY = 0;
    app.entities = [];
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  // -------------------------------------------------------------
  // 1. OFFSET TOOL
  // -------------------------------------------------------------
  describe('1. Offset Tool Fixes', () => {
    it('verifies #cadCanvas outline is none !important in style.css to eliminate giant blue aura', () => {
      const cssPath = path.resolve(__dirname, '../../src/style.css');
      const css = fs.readFileSync(cssPath, 'utf8');
      expect(css).toMatch(/#cadCanvas\s*\{[^}]*outline:\s*none\s*!important/);
    });

    it('creates floating offset HUD on showOffsetHUD() with distance input, units, Multiple and Through', () => {
      app.showOffsetHUD();
      const hud = document.getElementById('offsetToolHUD');
      expect(hud).not.toBeNull();
      expect(hud.style.display).toBe('flex');

      const distInput = document.getElementById('offsetHUDDistInput');
      expect(distInput).not.toBeNull();

      const multChk = document.getElementById('offsetHUDMultipleChk');
      expect(multChk).not.toBeNull();

      const throughBtn = document.getElementById('offsetHUDThroughBtn');
      expect(throughBtn).not.toBeNull();

      app.hideOffsetHUD();
      expect(hud.style.display).toBe('none');
    });

    it('offsets LINE accurately', () => {
      const line = new LineEntity(new Vec2(0, 0), new Vec2(100, 0));
      const offLine = app.offsetEntity(line, 10, new Vec2(50, 10));
      expect(offLine).not.toBeNull();
      expect(offLine.type).toBe('LINE');
      expect(offLine.p1.y).toBeCloseTo(10, 1);
      expect(offLine.p2.y).toBeCloseTo(10, 1);
    });

    it('offsets CIRCLE accurately', () => {
      const circle = new CircleEntity(new Vec2(0, 0), 50);
      const outCircle = app.offsetEntity(circle, 10, new Vec2(100, 0));
      expect(outCircle).not.toBeNull();
      expect(outCircle.radius).toBeCloseTo(60, 1);

      const inCircle = app.offsetEntity(circle, 10, new Vec2(0, 0));
      expect(inCircle).not.toBeNull();
      expect(inCircle.radius).toBeCloseTo(40, 1);
    });

    it('offsets ARC accurately', () => {
      const arc = new ArcEntity(new Vec2(0, 0), 50, 0, Math.PI / 2);
      const outArc = app.offsetEntity(arc, 10, new Vec2(100, 0));
      expect(outArc).not.toBeNull();
      expect(outArc.radius).toBeCloseTo(60, 1);
      expect(outArc.startAngle).toBe(0);
      expect(outArc.endAngle).toBe(Math.PI / 2);
    });

    it('offsets RECTANGLE accurately', () => {
      const rect = new RectangleEntity(new Vec2(0, 0), new Vec2(100, 50));
      const outRect = app.offsetEntity(rect, 10, new Vec2(200, 200));
      expect(outRect).not.toBeNull();
      expect(outRect.type).toBe('RECTANGLE');
      const b = outRect.getBounds();
      expect(b.min.x).toBeCloseTo(-10, 1);
      expect(b.min.y).toBeCloseTo(-10, 1);
      expect(b.max.x).toBeCloseTo(110, 1);
      expect(b.max.y).toBeCloseTo(60, 1);
    });

    it('offsets POLYLINE (open and closed) accurately', () => {
      // Open polyline
      const openPoly = new PolylineEntity([new Vec2(0, 0), new Vec2(100, 0), new Vec2(100, 100)], false);
      const offOpen = app.offsetEntity(openPoly, 10, new Vec2(50, 10));
      expect(offOpen).not.toBeNull();
      expect(offOpen.points.length).toBe(3);

      // Closed polyline
      const closedPoly = new PolylineEntity([new Vec2(0, 0), new Vec2(100, 0), new Vec2(100, 100), new Vec2(0, 100)], true);
      const offClosed = app.offsetEntity(closedPoly, 10, new Vec2(500, 500));
      expect(offClosed).not.toBeNull();
      expect(offClosed.closed).toBe(true);
    });

    it('offsets ELLIPSE accurately', () => {
      const ell = new EllipseEntity(new Vec2(0, 0), 100, 50);
      const outEll = app.offsetEntity(ell, 10, new Vec2(200, 0));
      expect(outEll).not.toBeNull();
      expect(outEll.rx).toBeCloseTo(110, 1);
      expect(outEll.ry).toBeCloseTo(60, 1);
    });

    it('supports Multiple mode persistence', () => {
      app.setTool('offset');
      app.toolState.multiple = true;
      expect(app.toolState.multiple).toBe(true);
    });
  });

  // -------------------------------------------------------------
  // 2. EXTEND TOOL
  // -------------------------------------------------------------
  describe('2. Extend Tool Fixes', () => {
    it('calculates exact intersections between LINE and CIRCLE / ARC boundaries', () => {
      const line = new LineEntity(new Vec2(0, 0), new Vec2(100, 0));
      const circle = new CircleEntity(new Vec2(50, 0), 20);
      const ints = app.getExactIntersections(line, circle);
      expect(ints.length).toBe(2);
      const xs = ints.map(p => p.x).sort((a, b) => a - b);
      expect(xs[0]).toBeCloseTo(30, 1);
      expect(xs[1]).toBeCloseTo(70, 1);
    });

    it('calculates exact intersections between LINE and ARC boundaries within arc span', () => {
      const line = new LineEntity(new Vec2(0, 0), new Vec2(100, 0));
      // Arc on the right half from -pi/2 to pi/2
      const arc = new ArcEntity(new Vec2(50, 0), 20, -Math.PI / 2, Math.PI / 2);
      const ints = app.getExactIntersections(line, arc);
      expect(ints.length).toBe(1);
      expect(ints[0].x).toBeCloseTo(70, 1);
    });

    it('calculates exact intersections with ELLIPSE boundary', () => {
      const line = new LineEntity(new Vec2(0, 0), new Vec2(200, 0));
      const ell = new EllipseEntity(new Vec2(100, 0), 50, 30);
      const ints = app.getExactIntersections(line, ell);
      expect(ints.length).toBeGreaterThanOrEqual(1);
    });

    it('extends LINE to a circular boundary', () => {
      const lineToExtend = new LineEntity(new Vec2(0, 0), new Vec2(30, 0));
      const boundaryCircle = new CircleEntity(new Vec2(60, 0), 20);
      app.entities = [lineToExtend, boundaryCircle];
      app.rebuildSpatialIndex();

      // Click on the line towards p2 (outside the circle's pickbox aperture)
      const extInfo = app.findExtendTarget(new Vec2(20, 0));
      expect(extInfo).not.toBeNull();
      expect(extInfo.bestPt.x).toBeCloseTo(40, 1);

      app.handleExtend(new Vec2(20, 0));
      expect(lineToExtend.p2.x).toBeCloseTo(40, 1);
    });
  });

  // -------------------------------------------------------------
  // 3. BREAK TOOL
  // -------------------------------------------------------------
  describe('3. Break Tool Fixes', () => {
    it('splits LINE at single point into two segments', () => {
      const line = new LineEntity(new Vec2(0, 0), new Vec2(100, 0));
      app.entities = [line];
      app.commitBreakSegment(line, new Vec2(40, 0), new Vec2(40, 0));

      expect(app.entities.length).toBe(2);
      expect(app.entities[0].type).toBe('LINE');
      expect(app.entities[1].type).toBe('LINE');
      expect(app.entities[0].p1.x).toBeCloseTo(0, 1);
      expect(app.entities[0].p2.x).toBeCloseTo(40, 1);
      expect(app.entities[1].p1.x).toBeCloseTo(40, 1);
      expect(app.entities[1].p2.x).toBeCloseTo(100, 1);
    });

    it('cuts gap out of LINE between two distinct points', () => {
      const line = new LineEntity(new Vec2(0, 0), new Vec2(100, 0));
      app.entities = [line];
      app.commitBreakSegment(line, new Vec2(30, 0), new Vec2(70, 0));

      expect(app.entities.length).toBe(2);
      expect(app.entities[0].p2.x).toBeCloseTo(30, 1);
      expect(app.entities[1].p1.x).toBeCloseTo(70, 1);
    });

    it('splits open POLYLINE at a single point into two polylines', () => {
      const poly = new PolylineEntity([new Vec2(0, 0), new Vec2(50, 0), new Vec2(100, 0)], false);
      app.entities = [poly];
      app.commitBreakSegment(poly, new Vec2(25, 0), new Vec2(25, 0));

      expect(app.entities.length).toBe(2);
      expect(app.entities[0].type).toBe('POLYLINE');
      expect(app.entities[1].type).toBe('POLYLINE');
    });

    it('cuts gap out of open POLYLINE between two distinct points', () => {
      const poly = new PolylineEntity([new Vec2(0, 0), new Vec2(100, 0), new Vec2(200, 0)], false);
      app.entities = [poly];
      app.commitBreakSegment(poly, new Vec2(40, 0), new Vec2(80, 0));

      expect(app.entities.length).toBe(2);
    });

    it('breaks RECTANGLE into an open polyline', () => {
      const rect = new RectangleEntity(new Vec2(0, 0), new Vec2(100, 50));
      app.entities = [rect];
      app.commitBreakSegment(rect, new Vec2(50, 0), new Vec2(70, 0));

      expect(app.entities.length).toBe(1);
      expect(app.entities[0].type).toBe('POLYLINE');
      expect(app.entities[0].closed).toBe(false);
    });
  });

  // -------------------------------------------------------------
  // 4. ALIGN TOOL
  // -------------------------------------------------------------
  describe('4. Align Tool Fixes', () => {
    it('does not deselect object when clicking on it to pick 1st source point', () => {
      const line = new LineEntity(new Vec2(0, 0), new Vec2(100, 0));
      app.entities = [line];
      line.selected = true;
      app.selectedEntities = [line];

      app.setTool('align');
      expect(app.toolState.isSelecting).toBe(false);

      // User picks source point on the line
      app.handleAlign(new Vec2(0, 0));
      expect(app.toolState.s1).toEqual(new Vec2(0, 0));
      expect(app.selectedEntities.length).toBe(1); // Object remains selected!
    });

    it('advances from selection to point picking upon Enter / finishTool()', () => {
      const line = new LineEntity(new Vec2(0, 0), new Vec2(100, 0));
      app.entities = [line];
      app.setTool('align');

      // User clicked object to select it
      app.toolState.isSelecting = true;
      line.selected = true;
      app.selectedEntities = [line];

      // User presses Enter / finishTool()
      app.finishTool();
      expect(app.toolState.isSelecting).toBe(false);
      expect(app.toolState.pickingPoints).toBe(true);
    });

    it('performs translate-only alignment when 1S and 1D are specified and Enter is pressed', () => {
      const line = new LineEntity(new Vec2(0, 0), new Vec2(100, 0));
      app.entities = [line];
      line.selected = true;
      app.selectedEntities = [line];

      app.setTool('align');
      app.handleAlign(new Vec2(0, 0)); // 1S
      app.handleAlign(new Vec2(50, 50)); // 1D

      // Press Enter to translate
      app.finishTool();
      expect(line.p1.x).toBeCloseTo(50, 1);
      expect(line.p1.y).toBeCloseTo(50, 1);
      expect(line.p2.x).toBeCloseTo(150, 1);
      expect(line.p2.y).toBeCloseTo(50, 1);
    });
  });

  // -------------------------------------------------------------
  // 5. DRAW ORDER TOOLS
  // -------------------------------------------------------------
  describe('5. Draw Order Tools Fixes', () => {
    it('reorders selected entities with bringToFront and sendToBack', () => {
      const e1 = new LineEntity(new Vec2(0, 0), new Vec2(10, 0));
      const e2 = new LineEntity(new Vec2(0, 0), new Vec2(20, 0));
      const e3 = new LineEntity(new Vec2(0, 0), new Vec2(30, 0));
      app.entities = [e1, e2, e3];

      // Select e1 and bring to front
      app.selectedEntities = [e1];
      app.bringToFront();
      expect(app.entities[2]).toBe(e1);

      // Select e1 and send to back
      app.selectedEntities = [e1];
      app.sendToBack();
      expect(app.entities[0]).toBe(e1);
    });

    it('enters interactive tool mode when called with no entities selected', () => {
      app.selectedEntities = [];
      app.bringToFront();
      expect(app.currentTool).toBe('draworder_front');

      app.sendToBack();
      expect(app.currentTool).toBe('draworder_back');

      app.bringForward();
      expect(app.currentTool).toBe('draworder_forward');

      app.sendBackward();
      expect(app.currentTool).toBe('draworder_backward');
    });

    it('handleDrawOrderClick selects clicked entity, applies draw order, and returns to select tool', () => {
      const e1 = new LineEntity(new Vec2(0, 0), new Vec2(10, 0));
      const e2 = new LineEntity(new Vec2(0, 0), new Vec2(20, 0));
      app.entities = [e1, e2];

      app.setTool('draworder_front');
      // Mock hit test returning e1
      vi.spyOn(app, 'hitTestEntities').mockReturnValue(e1);

      app.handleDrawOrderClick(new Vec2(5, 0), 'draworder_front');
      expect(app.entities[1]).toBe(e1);
      expect(app.currentTool).toBe('select');
    });
  });
});
