import { describe, it, expect, beforeEach, vi } from 'vitest';
import { Vec2 } from '../math/Vec2.js';
import { RectangleEntity, CircleEntity, PolylineEntity, LineEntity, TextEntity } from '../entities/Geometry.js';
import { CADApplication } from './CADApplication.js';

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

describe('Shape Selection Priority & Interior Pass-Through', () => {
  let app;

  beforeEach(() => {
    setupDOM();
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation(() => {});
    app = new CADApplication();
    app.canvas.width = 800;
    app.canvas.height = 600;
    app.transform.scale = 1;
    app.transform.offsetX = 0;
    app.transform.offsetY = 0;
    app.workspaceMode = 'model';
    app.entities = [];
  });

  it('should select inner line when clicking inside an unfilled rectangle', () => {
    // Outer wireframe rectangle: (0, 0) to (1000, 1000)
    const rect = new RectangleEntity(new Vec2(0, 0), new Vec2(1000, 1000));
    // Inner line: (200, 500) to (800, 500)
    const line = new LineEntity(new Vec2(200, 500), new Vec2(800, 500));

    // Created line first, then outer rect (reproducing worst-case reverse iteration)
    app.entities = [line, rect];

    // Click directly on the inner line at (500, 500)
    const hit = app.hitTestEntities(new Vec2(500, 500));
    expect(hit).toBe(line);
  });

  it('should return null when clicking empty space inside an unfilled rectangle', () => {
    const rect = new RectangleEntity(new Vec2(0, 0), new Vec2(1000, 1000));
    app.entities = [rect];

    // Click in the empty interior at (500, 500)
    const hit = app.hitTestEntities(new Vec2(500, 500));
    expect(hit).toBeNull();
  });

  it('should select unfilled rectangle when clicking on its boundary edge', () => {
    const rect = new RectangleEntity(new Vec2(0, 0), new Vec2(1000, 1000));
    app.entities = [rect];

    // Click on top edge at (500, 1000)
    const hit = app.hitTestEntities(new Vec2(500, 1000));
    expect(hit).toBe(rect);

    // Click on left edge at (0, 500)
    const hitLeft = app.hitTestEntities(new Vec2(0, 500));
    expect(hitLeft).toBe(rect);
  });

  it('should select inner entity when clicking inside an unfilled circle', () => {
    const circle = new CircleEntity(new Vec2(500, 500), 400);
    const line = new LineEntity(new Vec2(300, 500), new Vec2(700, 500));
    app.entities = [line, circle];

    // Click on the line inside the circle
    const hit = app.hitTestEntities(new Vec2(500, 500));
    expect(hit).toBe(line);

    // Click on empty space inside circle
    const emptyHit = app.hitTestEntities(new Vec2(500, 700));
    expect(emptyHit).toBeNull();

    // Click on circle circumference edge (500, 900)
    const edgeHit = app.hitTestEntities(new Vec2(500, 900));
    expect(edgeHit).toBe(circle);
  });

  it('should select inner entity when clicking inside an unfilled closed polyline', () => {
    const poly = new PolylineEntity([
      new Vec2(0, 0), new Vec2(1000, 0), new Vec2(1000, 1000), new Vec2(0, 1000)
    ], true);
    const text = new TextEntity(new Vec2(500, 500), 'Room Label', 2.5);
    app.entities = [text, poly];

    // Click on the text inside the polyline
    const hit = app.hitTestEntities(new Vec2(500, 500));
    expect(hit).toBe(text);

    // Click on empty space inside polyline
    const emptyHit = app.hitTestEntities(new Vec2(200, 200));
    expect(emptyHit).toBeNull();

    // Click on polyline edge
    const edgeHit = app.hitTestEntities(new Vec2(500, 0));
    expect(edgeHit).toBe(poly);
  });

  it('should prioritize foreground discrete line over background filled rectangle', () => {
    // Filled rectangle (e.g. solid floor/hatch)
    const filledRect = new RectangleEntity(new Vec2(0, 0), new Vec2(1000, 1000), '#38bdf8', 0.5, true);
    expect(filledRect.isFilled()).toBe(true);

    const line = new LineEntity(new Vec2(200, 500), new Vec2(800, 500));
    app.entities = [filledRect, line];

    // Clicking on the line should select the line, NOT the filled rectangle
    const hitLine = app.hitTestEntities(new Vec2(500, 500));
    expect(hitLine).toBe(line);

    // Clicking away from the line (in the fill) should select the filled rectangle
    const hitFill = app.hitTestEntities(new Vec2(200, 200));
    expect(hitFill).toBe(filledRect);
  });

  it('should prioritize smaller nested filled shape over larger enclosing filled shape', () => {
    // Master room boundary filled: 1000x1000
    const masterRect = new RectangleEntity(new Vec2(0, 0), new Vec2(1000, 1000), '#aaaaaa', 0.2, true);
    // Nested area rug filled: 200x200 centered at (500, 500)
    const rugRect = new RectangleEntity(new Vec2(400, 400), new Vec2(600, 600), '#ff0000', 0.8, true);

    app.entities = [rugRect, masterRect];

    // Click inside the nested rug
    const hit = app.hitTestEntities(new Vec2(500, 500));
    expect(hit).toBe(rugRect);

    // Click in master area outside the rug
    const hitMaster = app.hitTestEntities(new Vec2(100, 100));
    expect(hitMaster).toBe(masterRect);
  });
});
