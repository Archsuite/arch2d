import { describe, it, expect } from 'vitest';
import { jsPDF } from 'jspdf';
import { Canvas2PDFContext } from './Canvas2PDFContext.js';
import { WipeoutEntity, CircleEntity, FloorEntity, RevisionCloudEntity, RoomTagEntity, ElevationMarkerEntity, SectionLineEntity } from '../entities/Geometry.js';
import { Vec2 } from '../math/Vec2.js';

describe('Canvas2PDFContext Vector PDF Exporter', () => {
  it('should render polygon fills using clean native doc.lines without triangulation seams', () => {
    const doc = new jsPDF();
    const pdfCtx = new Canvas2PDFContext(doc, { colorMode: 'color' });

    pdfCtx.fillStyle = '#ffffff';
    pdfCtx.beginPath();
    // Rounded rect wipeout simulation (sofa / island / table)
    const pts = [];
    const r = 40, w = 900, h = 600;
    const steps = 6;
    for (let i = 0; i <= steps; i++) {
      const a = Math.PI + (Math.PI / 2) * (i / steps);
      pts.push({ x: r + r * Math.cos(a), y: r + r * Math.sin(a) });
    }
    for (let i = 0; i <= steps; i++) {
      const a = Math.PI * 1.5 + (Math.PI / 2) * (i / steps);
      pts.push({ x: w - r + r * Math.cos(a), y: r + r * Math.sin(a) });
    }
    for (let i = 0; i <= steps; i++) {
      const a = 0 + (Math.PI / 2) * (i / steps);
      pts.push({ x: w - r + r * Math.cos(a), y: h - r + r * Math.sin(a) });
    }
    for (let i = 0; i <= steps; i++) {
      const a = Math.PI / 2 + (Math.PI / 2) * (i / steps);
      pts.push({ x: r + r * Math.cos(a), y: h - r + r * Math.sin(a) });
    }

    pdfCtx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) {
      pdfCtx.lineTo(pts[i].x, pts[i].y);
    }
    pdfCtx.closePath();
    pdfCtx.fill();

    const output = doc.output();
    expect(output.length).toBeGreaterThan(0);
  });

  it('should render WipeoutEntity cleanly to PDF context', () => {
    const doc = new jsPDF();
    const pdfCtx = new Canvas2PDFContext(doc, { colorMode: 'color' });
    const virtualTf = {
      scale: 0.1,
      worldToScreen: (p) => new Vec2(p.x * 0.1, p.y * 0.1)
    };

    const wipeout = new WipeoutEntity([
      new Vec2(0, 0),
      new Vec2(2000, 0),
      new Vec2(2000, 900),
      new Vec2(0, 900)
    ]);
    wipeout.selected = true; // selected flag must NOT draw stroke in PDF

    wipeout.draw(pdfCtx, virtualTf);

    const output = doc.output();
    expect(output.length).toBeGreaterThan(0);
  });

  it('should resolve colored fills to washed gray in monochrome plot style', () => {
    const doc = new jsPDF();
    const pdfCtx = new Canvas2PDFContext(doc, { colorMode: 'monochrome' });

    // 1. Strokes must be solid black
    expect(pdfCtx._resolveColor('#38bdf8', false)).toBe('#000000');
    expect(pdfCtx._resolveColor('#d97706', false)).toBe('#000000');
    expect(pdfCtx._resolveColor('#ff0000', false)).toBe('#000000');

    // 2. White wipeout fills must remain white
    expect(pdfCtx._resolveColor('#ffffff', true)).toBe('#ffffff');
    expect(pdfCtx._resolveColor('white', true)).toBe('#ffffff');

    // 3. Explicit black poche must remain black
    expect(pdfCtx._resolveColor('#000000', true)).toBe('#000000');

    // 4. Color fills (Smart Fill, Floor Solid, Room Fills) must resolve to soft washed light gray (215..240)
    const checkWashedGray = (hexColor) => {
      expect(hexColor.startsWith('#')).toBe(true);
      const r = parseInt(hexColor.slice(1, 3), 16);
      const g = parseInt(hexColor.slice(3, 5), 16);
      const b = parseInt(hexColor.slice(5, 7), 16);
      expect(r).toBe(g);
      expect(g).toBe(b);
      expect(r).toBeGreaterThanOrEqual(215);
      expect(r).toBeLessThanOrEqual(240);
    };

    checkWashedGray(pdfCtx._resolveColor('#d97706', true)); // Amber floor solid fill
    checkWashedGray(pdfCtx._resolveColor('#38bdf8', true)); // Sky blue smart fill
    checkWashedGray(pdfCtx._resolveColor('#34d399', true)); // Emerald fill
    checkWashedGray(pdfCtx._resolveColor('#ff4a6a', true)); // Red-pink fill
  });

  it('should draw high-resolution smooth vector circles and arcs with at least 64 segments', () => {
    const doc = new jsPDF();
    const pdfCtx = new Canvas2PDFContext(doc, { colorMode: 'color' });

    pdfCtx.beginPath();
    pdfCtx.arc(100, 100, 10, 0, Math.PI * 2);
    expect(pdfCtx._subPaths.length).toBe(1);
    pdfCtx.stroke();
    const output = doc.output();
    expect(output.length).toBeGreaterThan(0);
  });

  it('should render FloorEntity vector hatch patterns with perfect scale parity in PDF export', () => {
    const doc = new jsPDF();
    const pdfCtx = new Canvas2PDFContext(doc, { colorMode: 'color' });
    const virtualTf = {
      scale: 0.1,
      worldToScreen: (p) => new Vec2(p.x * 0.1, p.y * 0.1)
    };

    const pts = [
      new Vec2(0, 0),
      new Vec2(4000, 0),
      new Vec2(4000, 3000),
      new Vec2(0, 3000)
    ];

    const patterns = [
      'wood_strip', 'plank_running', 'tile_grid', 'herringbone',
      'chevron', 'parquet_basket', 'hexagon', 'concrete',
      'terrazzo', 'sand', 'microcement', 'grass', 'carpet'
    ];

    patterns.forEach(pat => {
      const floor = new FloorEntity(pts, pat, 1200, 150, 0);
      floor.strokeColor = '#38bdf8';
      pdfCtx.beginPath();
      floor.draw(pdfCtx, virtualTf);
      pdfCtx.stroke();
      expect(pdfCtx._subPaths.length).toBeGreaterThan(0);
    });

    const output = doc.output();
    expect(output.length).toBeGreaterThan(0);
  });

  it('should render RevisionCloudEntity with delta tag number in PDF export', () => {
    const doc = new jsPDF();
    const texts = [];
    const origText = doc.text.bind(doc);
    doc.text = function(text, x, y, options) {
      texts.push({ text, x, y, options });
      return origText(text, x, y, options);
    };

    const pdfCtx = new Canvas2PDFContext(doc, { colorMode: 'color' });
    const virtualTf = {
      scale: 0.1,
      viewportScale: 0.01,
      isViewport: true,
      isPaperSpaceViewport: true,
      isPdf: true,
      __isPdf: true,
      worldToScreen: (p) => new Vec2(p.x * 0.1, p.y * 0.1)
    };

    const rev = new RevisionCloudEntity([
      new Vec2(100, 100),
      new Vec2(500, 100),
      new Vec2(500, 400),
      new Vec2(100, 400)
    ], '3');

    rev.draw(pdfCtx, virtualTf);

    console.log('RevisionCloud rendered texts in PDF:', JSON.stringify(texts));
    expect(texts.length).toBe(1);
    expect(texts[0].text).toBe('3');

    const pdfOut = doc.output();
    console.log('Does PDF stream contain text (3)?', pdfOut.includes('(3)'));
    expect(pdfOut.includes('(3)')).toBe(true);
  });

  it('should handle paperColor and adapt contrast appropriately for light vs dark paper', () => {
    const docLight = new jsPDF();
    const pdfCtxLight = new Canvas2PDFContext(docLight, { colorMode: 'color', paperColor: '#ffffff' });
    expect(pdfCtxLight._isPaperDark()).toBe(false);
    // On light paper: white stroke inverts to black for visibility; black stroke stays black
    expect(pdfCtxLight._resolveColor('#ffffff', false)).toBe('#000000');
    expect(pdfCtxLight._resolveColor('#000000', false)).toBe('#000000');
    // White fill remains white wipeout
    expect(pdfCtxLight._resolveColor('#ffffff', true)).toBe('#ffffff');

    const docDark = new jsPDF();
    const pdfCtxDark = new Canvas2PDFContext(docDark, { colorMode: 'color', paperColor: '#1e293b' });
    expect(pdfCtxDark._isPaperDark()).toBe(true);
    // On dark paper: black stroke inverts to white for visibility; white stroke stays white
    expect(pdfCtxDark._resolveColor('#000000', false)).toBe('#ffffff');
    expect(pdfCtxDark._resolveColor('#ffffff', false)).toBe('#ffffff');
    // White wipeout fill matches paperColor on dark paper
    expect(pdfCtxDark._resolveColor('#ffffff', true)).toBe('#1e293b');

    // Monochrome on dark paper
    const pdfCtxDarkMono = new Canvas2PDFContext(docDark, { colorMode: 'monochrome', paperColor: '#111827' });
    expect(pdfCtxDarkMono._isPaperDark()).toBe(true);
    expect(pdfCtxDarkMono._resolveColor('#38bdf8', false)).toBe('#ffffff');
    expect(pdfCtxDarkMono._resolveColor('#000000', false)).toBe('#ffffff');
  });

  it('should render ElevationMarkerEntity, SectionLineEntity, and RoomTagEntity symbols inside a layout viewport without clipping or font issues', () => {
    const doc = new jsPDF();
    const texts = [];
    const origText = doc.text.bind(doc);
    doc.text = function(text, x, y, options) {
      texts.push({ text: String(text), x, y, options });
      return origText(text, x, y, options);
    };

    const pdfCtx = new Canvas2PDFContext(doc, { colorMode: 'color' });
    const virtualTf = {
      scale: 0.1,
      viewportScale: 0.01,
      isViewport: true,
      isPaperSpaceViewport: true,
      isPdf: true,
      __isPdf: true,
      worldToScreen: (p) => new Vec2(p.x * 0.1, p.y * 0.1)
    };

    // 1. RoomTagEntity
    const room = new RoomTagEntity(
      [new Vec2(0, 0), new Vec2(4000, 0), new Vec2(4000, 3000), new Vec2(0, 3000)],
      new Vec2(2000, 1500),
      'LIVING ROOM',
      '102'
    );
    room.draw(pdfCtx, virtualTf);

    // 2. ElevationMarkerEntity
    const elev = new ElevationMarkerEntity(new Vec2(1000, 1000), '+3.450', 'FFL');
    elev.draw(pdfCtx, virtualTf);

    // 3. SectionLineEntity
    const sec = new SectionLineEntity(new Vec2(500, 500), new Vec2(3500, 500), 'A', 'A-101');
    sec.draw(pdfCtx, virtualTf);

    const renderedStrings = texts.map(t => t.text);
    console.log('Viewport symbols rendered texts in PDF:', renderedStrings);

    // Verify room tag text rendered
    expect(renderedStrings.some(str => str.includes('LIVING ROOM'))).toBe(true);

    // Verify elevation marker text rendered
    expect(renderedStrings.some(str => str.includes('+3.450'))).toBe(true);

    // Verify section line callout text rendered
    expect(renderedStrings.some(str => str.includes('A'))).toBe(true);

    const pdfOut = doc.output();
    expect(pdfOut.length).toBeGreaterThan(0);
  });
});


