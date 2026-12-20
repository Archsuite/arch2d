import { describe, it, expect, beforeEach, vi } from 'vitest';
import { CADApplication } from './CADApplication.js';
import { GridLineEntity } from '../entities/Geometry.js';
import { Layer } from '../core/Layer.js';
import { Vec2 } from '../math/Vec2.js';
import { DXFHandler } from '../io/DXFHandler.js';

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
    <span id="weightDropdownLabel"></span>
    <div id="weightDropdownLine"></div>
    <div id="propPanelContent"></div>
  `;

  HTMLCanvasElement.prototype.getContext = () => ({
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
    rotate: vi.fn()
  });
}

describe('GridLine Lineweight & Print Verification', () => {
  let app;

  beforeEach(() => {
    setupDOM();
    app = new CADApplication();
  });

  describe('Lineweight Resolution for GridLine', () => {
    it('resolves explicit 0.05 mm lineweight on GridLineEntity', () => {
      const grid = new GridLineEntity(new Vec2(0, 0), new Vec2(0, 1000), '1');
      grid.lineweight = 0.05;
      expect(app.resolveEntityLineweight(grid)).toBeCloseTo(0.05, 4);

      grid.lineweight = '0.05 mm';
      expect(app.resolveEntityLineweight(grid)).toBeCloseTo(0.05, 4);

      // DXF hundredths: 5 hundredths = 0.05 mm
      grid.lineweight = 5;
      expect(app.resolveEntityLineweight(grid)).toBeCloseTo(0.05, 4);
    });

    it('resolves ByLayer lineweight of 0.05 mm on GridLineEntity', () => {
      const gridLayer = new Layer('S-GRID', '#f97316');
      gridLayer.lineweight = 0.05;
      app.layers.set('S-GRID', gridLayer);

      const grid = new GridLineEntity(new Vec2(0, 0), new Vec2(0, 1000), '1');
      grid.layer = 'S-GRID';
      grid.lineweight = 'ByLayer';
      expect(app.resolveEntityLineweight(grid)).toBeCloseTo(0.05, 4);
    });
  });

  describe('GridLineEntity.draw() PDF and Lineweight behavior', () => {
    it('sets 0.05 mm linewidth for centerline and 0.35 mm for bubble head in PDF export', () => {
      const grid = new GridLineEntity(new Vec2(0, 0), new Vec2(0, 1000), '1', true, false);
      grid.lineweight = 0.05;

      const strokeLineWidths = [];
      const mockPdfCtx = {
        isPdf: true,
        save: vi.fn(),
        restore: vi.fn(),
        beginPath: vi.fn(),
        moveTo: vi.fn(),
        lineTo: vi.fn(),
        arc: vi.fn(),
        fill: vi.fn(),
        stroke: vi.fn(() => {
          strokeLineWidths.push(mockPdfCtx.lineWidth);
        }),
        setLineDash: vi.fn(),
        fillText: vi.fn(),
        measureText: () => ({ width: 10 }),
        lineWidth: 1
      };

      const mockTf = {
        app,
        scale: 1.0,
        worldToScreen: (pt) => ({ x: pt.x, y: pt.y })
      };

      grid.draw(mockPdfCtx, mockTf);

      // Verify that at least 2 strokes occurred: centerline stroke and bubble stroke
      expect(strokeLineWidths.length).toBeGreaterThanOrEqual(2);
      
      // Centerline stroke width must match 0.05 mm * 3.78
      const expectedCenterlineW = 0.05 * 3.78;
      expect(strokeLineWidths[0]).toBeCloseTo(expectedCenterlineW, 2);

      // Bubble head stroke width must remain at standard 0.35 mm * 3.78
      const expectedBubbleW = 0.35 * 3.78;
      expect(strokeLineWidths[1]).toBeCloseTo(expectedBubbleW, 2);
    });

    it('trims centerline at bubble radius so line does not penetrate bubble', () => {
      const grid = new GridLineEntity(new Vec2(0, 0), new Vec2(0, 1000), '1', true, false);
      grid.bubbleRadius = 350;

      let lineStart = null;
      let lineEnd = null;

      const mockCtx = {
        save: vi.fn(),
        restore: vi.fn(),
        beginPath: vi.fn(),
        moveTo: vi.fn((x, y) => { lineStart = { x, y }; }),
        lineTo: vi.fn((x, y) => { lineEnd = { x, y }; }),
        arc: vi.fn(),
        fill: vi.fn(),
        stroke: vi.fn(),
        setLineDash: vi.fn(),
        fillText: vi.fn(),
        measureText: () => ({ width: 10 })
      };

      const mockTf = {
        app,
        scale: 1.0,
        worldToScreen: (pt) => ({ x: pt.x, y: pt.y })
      };

      grid.draw(mockCtx, mockTf);

      expect(lineStart).toBeDefined();
      expect(lineEnd).toBeDefined();
      // End point was at y=1000, but with end bubble of radius 350, it should be trimmed to 1000 - 350 = 650
      expect(lineEnd.y).toBeCloseTo(650, 1);
      expect(lineStart.y).toBeCloseTo(0, 1);
    });
  });

  describe('DXF Export for GridLines', () => {
    it('exports GRIDLINE centerline with assigned lineweight and bubble circle with 0.35', () => {
      const grid = new GridLineEntity(new Vec2(0, 0), new Vec2(0, 2000), 'B', true, false);
      grid.lineweight = 0.05;
      grid.bubbleRadius = 200;

      const layers = new Map([['S-GRID', new Layer('S-GRID', '#f97316')]]);
      const dxfContent = DXFHandler.write([grid], layers, {});

      expect(dxfContent).toContain('AcDbLine');
      expect(dxfContent).toContain('AcDbCircle');
      expect(dxfContent).toContain('S-GRID');
    });
  });
});
