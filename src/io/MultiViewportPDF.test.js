import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { jsPDF } from 'jspdf';
import { CADApplication } from '../app/CADApplication.js';
import { Canvas2PDFContext } from './Canvas2PDFContext.js';
import { ParametricWallEntity, ViewportEntity, LineEntity, DimensionEntity, RoomTagEntity, FloorEntity } from '../entities/Geometry.js';
import { Vec2 } from '../math/Vec2.js';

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
      clip: vi.fn(),
      setLineDash: vi.fn(),
      getLineDash: () => [],
      fillText: vi.fn(),
      strokeText: vi.fn(),
      measureText: () => ({ width: 10 })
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
  Element.prototype.getBoundingClientRect = () => ({ left: 0, top: 0, width: 800, height: 600 });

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

describe('CADApplication exportNativePDF multi-viewport test', () => {
  let app;

  beforeEach(() => {
    setupDOM();
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => {});
    app = new CADApplication();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('should render model entities in BOTH viewports on a single layout page in exportNativePDF', async () => {
    // 1. Setup Model Space entities
    const wall1 = new ParametricWallEntity(new Vec2(1000, 1000), new Vec2(5000, 1000), 200);
    wall1.space = 'model';
    const wall2 = new ParametricWallEntity(new Vec2(5000, 1000), new Vec2(5000, 4000), 200);
    wall2.space = 'model';
    const line = new LineEntity(new Vec2(2000, 2000), new Vec2(4000, 3000));
    line.space = 'model';
    const floor = new FloorEntity([
      new Vec2(1000, 1000), new Vec2(5000, 1000), new Vec2(5000, 4000), new Vec2(1000, 4000)
    ], 'wood_strip', 1200, 150, 0);
    floor.space = 'model';
    const room = new RoomTagEntity([
      new Vec2(1000, 1000), new Vec2(5000, 1000), new Vec2(5000, 4000), new Vec2(1000, 4000)
    ], new Vec2(3000, 2500), 'LIVING ROOM', '101');
    room.space = 'model';
    app.entities = [wall1, wall2, line, floor, room];

    // 2. Setup Layout 1
    app.layouts = {
      layout1: {
        id: 'layout1',
        name: 'Layout 1',
        paper: { w: 420, h: 297, name: 'A3' },
        offsetX: 0,
        offsetY: 0
      }
    };
    app.activePaperKey = 'layout1';
    app.workspaceMode = 'layout';

    // 3. Add Viewport 1 (left side of sheet)
    const vp1 = new ViewportEntity(new Vec2(20, 30), new Vec2(190, 260));
    vp1.space = 'layout1';
    vp1.titleName = 'VIEWPORT 1';
    vp1.titleNumber = '1';
    vp1.viewScale = 1 / 75;
    vp1.viewCenter = new Vec2(3000, 2500);
    app.entities.push(vp1);

    // 4. Add Viewport 2 (right side of sheet)
    const vp2 = new ViewportEntity(new Vec2(210, 30), new Vec2(380, 260));
    vp2.space = 'layout1';
    vp2.titleName = 'VIEWPORT 2';
    vp2.titleNumber = '2';
    vp2.viewScale = 1 / 100;
    vp2.viewCenter = new Vec2(3000, 2500);
    app.entities.push(vp2);

    console.log('Total entities in app:', app.entities.length);

    // Track actual doc.line and doc.lines calls on jsPDF instance
    const docLines = [];
    const origJsPDF = jsPDF;
    window.jspdf = {
      jsPDF: function() {
        const d = new origJsPDF(...arguments);
        const origL = d.line.bind(d);
        d.line = function(x1, y1, x2, y2) {
          docLines.push({ x1, y1, x2, y2 });
          return origL(x1, y1, x2, y2);
        };
        const origLs = d.lines.bind(d);
        d.lines = function(lines, x, y) {
          docLines.push({ lines, x, y });
          return origLs.apply(d, arguments);
        };
        return d;
      }
    };

    // Track Canvas2PDFContext strokes and lines
    const strokes = [];
    const origStroke = Canvas2PDFContext.prototype.stroke;
    Canvas2PDFContext.prototype.stroke = function() {
      const vpClip = this.vpClipPoly;
      const subPaths = (this._subPaths || []).map(sp => ({
        points: sp.points ? sp.points.map(p => ({ x: p.x, y: p.y })) : []
      }));
      let segsCount = 0;
      for (const sub of this._subPaths) {
        if (!sub.points || sub.points.length < 2) continue;
        for (let i = 0; i < sub.points.length - 1; i++) {
          const segs = this._clipLine(sub.points[i].x, sub.points[i].y, sub.points[i+1].x, sub.points[i+1].y);
          segsCount += segs.length;
        }
      }
      strokes.push({
        vpClip,
        subPaths,
        segsCount,
        color: this.strokeStyle,
        state: { ...this._state }
      });
      return origStroke.apply(this, arguments);
    };

    const { buckets } = app.getLayoutEntityBuckets();
    console.log('Buckets for layout1 viewports count:', buckets.get('layout1')?.viewports?.length);

    // Export PDF
    await app.exportNativePDF({ range: 'all', colorMode: 'color', globalScaleMode: 'fit', save: false });

    console.log('Total strokes during export:', strokes.length);
    strokes.forEach((s, idx) => {
      console.log(`Stroke ${idx}: segsCount=${s.segsCount}, subPaths=${s.subPaths.length}, vpClip=${JSON.stringify(s.vpClip?.[0])}, firstPt=${JSON.stringify(s.subPaths?.[0]?.points?.[0])}`);
    });

    // Assert that strokes were rendered inside Viewport 1 (left side, x ~ 20)
    const vp1Strokes = strokes.filter(s => s.vpClip && s.vpClip[0]?.x === 20);
    expect(vp1Strokes.length).toBeGreaterThan(0);
    const vp1TotalSegments = vp1Strokes.reduce((acc, s) => acc + s.segsCount, 0);
    expect(vp1TotalSegments).toBeGreaterThan(0);

    // Assert that strokes were rendered inside Viewport 2 (right side, x ~ 210)
    const vp2Strokes = strokes.filter(s => s.vpClip && s.vpClip[0]?.x === 210);
    expect(vp2Strokes.length).toBeGreaterThan(0);
    const vp2TotalSegments = vp2Strokes.reduce((acc, s) => acc + s.segsCount, 0);
    expect(vp2TotalSegments).toBeGreaterThan(0);

    // Verify SVG doPrint() also renders both viewports without error
    let writtenHTML = '';
    window.open = vi.fn().mockReturnValue({
      document: {
        open: vi.fn(),
        write: vi.fn((content) => { writtenHTML += content; }),
        close: vi.fn()
      },
      focus: vi.fn(),
      print: vi.fn()
    });

    await app.doPrint();
    expect(window.open).toHaveBeenCalled();
    expect(writtenHTML).toContain('VIEWPORT 1');
    expect(writtenHTML).toContain('VIEWPORT 2');
    expect(writtenHTML).toContain('x="20"');
    expect(writtenHTML).toContain('x="210"');
  });
});
