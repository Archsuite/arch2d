import { describe, it, expect, beforeEach, vi } from 'vitest';
import { CADApplication } from './CADApplication.js';
import { DXFHandler } from '../io/DXFHandler.js';
import { Canvas2PDFContext } from '../io/Canvas2PDFContext.js';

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

  const canvas = document.getElementById('cadCanvas');
  canvas.getContext = () => ({
    canvas: { width: 800, height: 600 },
    save: vi.fn(),
    restore: vi.fn(),
    beginPath: vi.fn(),
    closePath: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    stroke: vi.fn(),
    fill: vi.fn(),
    setLineDash: vi.fn(),
    getLineDash: () => [],
    measureText: () => ({ width: 10 })
  });
}

describe('CAD Linetype System', () => {
  let app;

  beforeEach(() => {
    setupDOM();
    app = new CADApplication();
  });

  it('generates empty dash arrays for continuous / solid lines', () => {
    expect(app.getLinetypeDashArray('continuous', 1.0)).toEqual([]);
    expect(app.getLinetypeDashArray('solid', 1.0)).toEqual([]);
    expect(app.getLinetypeDashArray('Continuous', 2.0)).toEqual([]);
    expect(app.getLinetypeDashArray('', 1.0)).toEqual([]);
    expect(app.getLinetypeDashArray(null, 1.0)).toEqual([]);
  });

  it('generates standard dashed / hidden line patterns scaled properly', () => {
    const dashed = app.getLinetypeDashArray('dashed', 1.0);
    expect(dashed).toEqual([180, 100]);

    const dashedScaled = app.getLinetypeDashArray('dashed', 2.0);
    expect(dashedScaled).toEqual([360, 200]);

    const hidden = app.getLinetypeDashArray('hidden', 1.0);
    expect(hidden).toEqual([180, 100]);

    const shortDash = app.getLinetypeDashArray('dashed_short', 1.0);
    expect(shortDash).toEqual([100, 60]);

    const longDash = app.getLinetypeDashArray('dashed_long', 1.0);
    expect(longDash).toEqual([300, 100]);

    // Paper space
    const dashedPaper = app.getLinetypeDashArray('dashed', 1.0, true);
    expect(dashedPaper).toEqual([3.0, 2.0]);

    const dashedPaperScaled = app.getLinetypeDashArray('dashed', 2.0, true);
    expect(dashedPaperScaled).toEqual([6.0, 4.0]);
  });

  it('generates dotted, dash-dot, center, and phantom line patterns', () => {
    const dotted = app.getLinetypeDashArray('dotted', 1.0);
    expect(dotted).toEqual([40, 80]);

    const denseDot = app.getLinetypeDashArray('dense_dot', 1.0);
    expect(denseDot).toEqual([25, 50]);

    const dashDot = app.getLinetypeDashArray('dashdot', 1.0);
    expect(dashDot).toEqual([180, 80, 40, 80]);

    const center = app.getLinetypeDashArray('center', 1.0);
    expect(center).toEqual([350, 80, 80, 80]);

    const center2 = app.getLinetypeDashArray('center2', 1.0);
    expect(center2).toEqual([180, 60, 50, 60]);

    const phantom = app.getLinetypeDashArray('phantom', 1.0);
    expect(phantom).toEqual([350, 70, 70, 70, 70, 70]);

    const phantom2 = app.getLinetypeDashArray('phantom2', 1.0);
    expect(phantom2).toEqual([180, 50, 40, 50, 40, 50]);

    const divide = app.getLinetypeDashArray('divide', 1.0);
    expect(divide).toEqual([240, 70, 40, 70, 40, 70]);

    const border = app.getLinetypeDashArray('border', 1.0);
    expect(border).toEqual([280, 70, 280, 70, 40, 70]);

    const grid = app.getLinetypeDashArray('grid', 1.0);
    expect(grid).toEqual([350, 80, 80, 80]);

    // Paper space patterns
    const centerPaper = app.getLinetypeDashArray('center', 1.0, true);
    expect(centerPaper).toEqual([4.5, 1.2, 1.2, 1.2]);

    const phantomPaper = app.getLinetypeDashArray('phantom', 1.0, true);
    expect(phantomPaper).toEqual([4.5, 1.0, 1.0, 1.0, 1.0, 1.0]);
  });

  it('renders linetype option HTML correctly with and without ByLayer', () => {
    const withByLayer = app.renderLinetypeOptionsHTML('center', true);
    expect(withByLayer).toContain('value="ByLayer"');
    expect(withByLayer).toContain('value="center" selected');
    expect(withByLayer).toContain('value="continuous"');
    expect(withByLayer).toContain('value="phantom"');

    const withoutByLayer = app.renderLinetypeOptionsHTML('dashed', false);
    expect(withoutByLayer).not.toContain('value="ByLayer"');
    expect(withoutByLayer).toContain('value="dashed" selected');

    const variesHtml = app.renderLinetypeOptionsHTML('*VARIES*', true);
    expect(variesHtml).toContain('value="*VARIES*" selected');
  });

  it('integrates with Canvas2PDFContext line dash management', () => {
    const mockDoc = {
      setLineDashPattern: () => {},
      lines: () => {},
      line: () => {}
    };
    const pctx = new Canvas2PDFContext(mockDoc, 1.0, 0, 0);
    pctx.setLineDash([10, 5]);
    expect(pctx.getLineDash()).toEqual([10, 5]);

    pctx.setLineDash([]);
    expect(pctx.getLineDash()).toEqual([]);
  });

  it('exports DXF with standard LTYPE table records including DASHDOT, DOT, DIVIDE, BORDER', () => {
    const entities = [
      { type: 'LINE', p1: { x: 0, y: 0 }, p2: { x: 100, y: 0 }, layer: '0', color: '#ffffff', linetype: 'center', lineweight: 0.25, space: 'model' },
      { type: 'LINE', p1: { x: 0, y: 50 }, p2: { x: 100, y: 50 }, layer: '0', color: '#ffffff', linetype: 'phantom', lineweight: 0.25, space: 'model' }
    ];
    const layers = new Map([
      ['0', { name: '0', color: '#ffffff', linetype: 'CONTINUOUS', lineweight: 0.25, visible: true, frozen: false, locked: false }]
    ]);
    const metadata = { layouts: { layout1: { name: 'Layout 1', paper: { w: 420, h: 297 } } } };

    const dxf = DXFHandler.write(entities, layers, metadata);
    expect(dxf).toContain('LTYPE');
    expect(dxf).toContain('CENTER');
    expect(dxf).toContain('DASHED');
    expect(dxf).toContain('HIDDEN');
    expect(dxf).toContain('PHANTOM');
    expect(dxf).toContain('DASHDOT');
    expect(dxf).toContain('DOT');
    expect(dxf).toContain('DIVIDE');
    expect(dxf).toContain('BORDER');
  });

  it('exports and parses DXF group code 48 for entity linetypeScale (CELTSCALE)', () => {
    const entities = [
      { type: 'LINE', p1: { x: 0, y: 0 }, p2: { x: 100, y: 0 }, layer: '0', color: '#ffffff', linetype: 'center', linetypeScale: 2.5, lineweight: 0.25, space: 'model' }
    ];
    const layers = new Map([
      ['0', { name: '0', color: '#ffffff', linetype: 'CONTINUOUS', lineweight: 0.25, visible: true, frozen: false, locked: false }]
    ]);
    const metadata = { layouts: { layout1: { name: 'Layout 1', paper: { w: 420, h: 297 } } } };

    const dxf = DXFHandler.write(entities, layers, metadata);
    expect(dxf).toMatch(/48\r?\n2\.5/);

    const parsed = DXFHandler.parse(dxf);
    const parsedLine = parsed.entities.find(e => e.type === 'LINE');
    expect(parsedLine).toBeDefined();
    expect(parsedLine.linetypeScale).toBe(2.5);
  });

  it('synchronizes global linetype scale (LTS) across Ribbon, Toolbar, Layer Manager, Quick Properties, and Properties Panel', () => {
    // Setup inputs in DOM
    const ids = ['ltScale', 'ribbonLtScale', 'minimalLtScale', 'layerManagerGlobalLts', 'qpLtsScale', 'propPanelLtsScale', 'propPanelActiveLtsScale'];
    ids.forEach(id => {
      const inp = document.createElement('input');
      inp.id = id;
      inp.value = '1.0';
      document.body.appendChild(inp);
    });

    const tableLts = document.createElement('input');
    tableLts.className = 'layer-table-lts';
    tableLts.value = '1.0';
    document.body.appendChild(tableLts);

    // Call setLinetypeScale
    app.setLinetypeScale(2.5);

    expect(app.appSettings.linetypeScale).toBe(2.5);
    expect(document.getElementById('ltScale').value).toBe('2.5');
    expect(document.getElementById('ribbonLtScale').value).toBe('2.5');
    expect(document.getElementById('minimalLtScale').value).toBe('2.5');
    expect(document.getElementById('layerManagerGlobalLts').value).toBe('2.5');
    expect(document.getElementById('qpLtsScale').value).toBe('2.50');
    expect(document.getElementById('propPanelLtsScale').value).toBe('2.50');
    expect(document.getElementById('propPanelActiveLtsScale').value).toBe('2.50');
    expect(tableLts.value).toBe('2.50');
  });
});

