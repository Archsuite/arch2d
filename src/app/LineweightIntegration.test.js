import { describe, it, expect, beforeEach, vi } from 'vitest';
import { CADApplication } from './CADApplication.js';
import { LineEntity, ParametricWallEntity, ColumnEntity } from '../entities/Geometry.js';
import { Layer } from '../core/Layer.js';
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

describe('CADApplication Lineweight Integration', () => {
  let app;

  beforeEach(() => {
    setupDOM();
    app = new CADApplication();
  });

  describe('resolveEntityLineweight', () => {
    it('resolves explicit lineweights (numbers and strings)', () => {
      const line1 = new LineEntity(new Vec2(0, 0), new Vec2(100, 0));
      line1.lineweight = 0.50;
      expect(app.resolveEntityLineweight(line1)).toBe(0.50);

      const line2 = new LineEntity(new Vec2(0, 0), new Vec2(100, 0));
      line2.lineweight = 0.00; // ISO Hairline
      expect(app.resolveEntityLineweight(line2)).toBe(0.00);

      const line3 = new LineEntity(new Vec2(0, 0), new Vec2(100, 0));
      line3.lineweight = '0.70 mm';
      expect(app.resolveEntityLineweight(line3)).toBe(0.70);
    });

    it('resolves DXF group 370 integer hundredths-of-mm', () => {
      const line1 = new LineEntity(new Vec2(0, 0), new Vec2(100, 0));
      line1.lineweight = 50; // 50 hundredths = 0.50 mm
      expect(app.resolveEntityLineweight(line1)).toBe(0.50);

      const line2 = new LineEntity(new Vec2(0, 0), new Vec2(100, 0));
      line2.lineweight = 211; // 211 hundredths = 2.11 mm
      expect(app.resolveEntityLineweight(line2)).toBe(2.11);
    });

    it('inherits lineweight from layer when ByLayer', () => {
      const customLayer = new Layer('Custom', '#ff0000');
      customLayer.lineweight = 0.70;
      app.layers.set('Custom', customLayer);

      const line = new LineEntity(new Vec2(0, 0), new Vec2(100, 0));
      line.layer = 'Custom';
      line.lineweight = 'ByLayer';
      expect(app.resolveEntityLineweight(line)).toBe(0.70);
    });

    it('falls back to architectural 0.50 mm for walls and columns when Default or ByLayer', () => {
      const wall = new ParametricWallEntity(new Vec2(0, 0), new Vec2(100, 0), 200);
      wall.lineweight = 'ByLayer';
      expect(app.resolveEntityLineweight(wall)).toBe(0.50);

      const col = new ColumnEntity(new Vec2(0, 0), 300, 300);
      col.lineweight = 'Default';
      expect(app.resolveEntityLineweight(col)).toBe(0.50);
    });

    it('uses appSettings.defaultLineweight for general entities when Default', () => {
      const line = new LineEntity(new Vec2(0, 0), new Vec2(100, 0));
      line.lineweight = 'Default';
      expect(app.resolveEntityLineweight(line)).toBe(0.25);

      app.appSettings.defaultLineweight = '0.35';
      expect(app.resolveEntityLineweight(line)).toBe(0.35);
    });
  });

  describe('renderLineweightOptionsHTML', () => {
    it('generates layer options with Default and standard weights, omitting ByLayer/ByBlock', () => {
      const html = app.renderLineweightOptionsHTML('Default', true);
      expect(html).toContain('value="Default"');
      expect(html).toContain('Default (0.25 mm)');
      expect(html).toContain('value="0.00"');
      expect(html).toContain('value="2.11"');
      expect(html).not.toContain('value="ByLayer"');
      expect(html).not.toContain('value="ByBlock"');
      expect(html).toContain('value="Default" selected');
    });

    it('generates entity options including ByLayer, ByBlock, Default, and standard weights', () => {
      const html = app.renderLineweightOptionsHTML('ByLayer', false);
      expect(html).toContain('value="ByLayer" selected');
      expect(html).toContain('value="ByBlock"');
      expect(html).toContain('value="Default"');
      expect(html).toContain('value="0.25"');
    });

    it('correctly matches and selects 0.00 mm hairline without numeric coercion bugs', () => {
      const html = app.renderLineweightOptionsHTML(0.00, false);
      expect(html).toContain('value="0.00" selected');
      expect(html).not.toContain('value="ByLayer" selected');
      expect(html).not.toContain('value="Default" selected');
    });

    it('correctly matches DXF integer hundredths (e.g. 50 matches 0.50 mm)', () => {
      const html = app.renderLineweightOptionsHTML(50, false);
      expect(html).toContain('value="0.50" selected');
    });
  });

  describe('setCurrentLineweight', () => {
    it('updates currentLineweight and applies to selected entities', () => {
      const line = new LineEntity(new Vec2(0, 0), new Vec2(100, 0));
      app.entities.push(line);
      app.selectedEntities = [line];

      app.setCurrentLineweight('0.50');
      expect(app.currentLineweight).toBe(0.50);
      expect(line.lineweight).toBe(0.50);

      app.setCurrentLineweight('ByLayer');
      expect(app.currentLineweight).toBe('ByLayer');
      expect(line.lineweight).toBe('ByLayer');

      app.setCurrentLineweight('0.00');
      expect(app.currentLineweight).toBe(0.00);
      expect(line.lineweight).toBe(0.00);
    });
  });
});
