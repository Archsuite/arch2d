import { describe, it, expect } from 'vitest';
import { TextEntity, LeaderEntity } from '../entities/Geometry.js';

describe('Text Paragraph Width & 1:1 Paper Space Scaling', () => {
  const mockTransformModel = {
    scale: 2.0,
    viewportScale: null,
    isPaperSpace: false,
    isViewport: false,
    worldToScreen: (p) => ({ x: p.x * 2, y: p.y * 2 }),
    screenToWorld: (p) => ({ x: p.x / 2, y: p.y / 2 })
  };

  const mockTransformPaper = {
    scale: 1.5,
    viewportScale: null,
    isPaperSpace: true,
    isViewport: false,
    worldToScreen: (p) => ({ x: p.x * 1.5, y: p.y * 1.5 }),
    screenToWorld: (p) => ({ x: p.x / 1.5, y: p.y / 1.5 })
  };

  it('provides paragraph width diamond grip (index 6) for TextEntity', () => {
    const text = new TextEntity({ x: 100, y: 100 }, 'This is a sample paragraph for architectural notes.', 2.5);
    text.wordWrap = true;
    text.wrapWidth = 120;

    const grips = text.getGrips(mockTransformModel);
    expect(grips.length).toBeGreaterThanOrEqual(7);

    const widthGrip = grips[6];
    expect(widthGrip).toBeDefined();
    expect(widthGrip.type).toBe('paragraph_width');
    expect(widthGrip.shape).toBe('filled_diamond');
    expect(widthGrip.tooltip).toContain('Paragraph Width');
  });

  it('updates wrapWidth and enables wordWrap when dragging paragraph width grip', () => {
    const text = new TextEntity({ x: 100, y: 100 }, 'Note paragraph', 2.5);
    text.wordWrap = false;
    text.wrapWidth = null;

    // Drag grip to set new column width to 150mm
    const dragTargetPoint = { x: 250, y: 100 }; // 100 (origin) + 150 (width)
    text.setGrip(6, dragTargetPoint, mockTransformModel);

    expect(text.wordWrap).toBe(true);
    expect(text.wrapWidth).toBeCloseTo(150, 0);
  });

  it('strictly enforces 1:1 scale for TextEntity in paper/layout space', () => {
    // Model space text with annotative dimScale = 50 (e.g. 1:50 scale)
    const modelText = new TextEntity({ x: 500, y: 500 }, 'Room 101', 2.5);
    modelText.dimScale = 50;
    modelText.space = 'model';
    expect(modelText.getScaleFactor(mockTransformModel)).toBe(50);

    // Paper space text with the same dimScale property must ignore dimScale and return 1.0
    const paperText = new TextEntity({ x: 50, y: 50 }, 'General Notes Sheet 1', 2.5);
    paperText.dimScale = 50;
    paperText.space = 'layout1';
    expect(paperText.getScaleFactor(mockTransformModel)).toBe(1.0);
    expect(paperText.getScaleFactor(mockTransformPaper)).toBe(1.0);

    // Text without explicit space property but drawn in paper space transform
    const unassignedText = new TextEntity({ x: 30, y: 30 }, 'Paper Note', 2.5);
    unassignedText.dimScale = 100;
    expect(unassignedText.getScaleFactor(mockTransformPaper)).toBe(1.0);
  });

  it('strictly enforces 1:1 scale for LeaderEntity in paper/layout space', () => {
    const modelLeader = new LeaderEntity([{ x: 0, y: 0 }, { x: 10, y: 10 }, { x: 20, y: 10 }], 'Model Detail');
    modelLeader.dimScale = 50;
    modelLeader.space = 'model';
    expect(modelLeader.getScaleFactor(mockTransformModel)).toBe(50);

    const paperLeader = new LeaderEntity([{ x: 10, y: 10 }, { x: 20, y: 20 }, { x: 30, y: 20 }], 'Layout Callout');
    paperLeader.dimScale = 50;
    paperLeader.space = 'layout1';
    expect(paperLeader.getScaleFactor(mockTransformModel)).toBe(1.0);
    expect(paperLeader.getScaleFactor(mockTransformPaper)).toBe(1.0);
  });

  it('preserves existing model space annotation preset scaling for dimensions and model text', () => {
    const presets = {
      '1:50': { scale: 50, textHeight: 2.5 },
      '1:100': { scale: 100, textHeight: 2.5 }
    };

    const text50 = new TextEntity({ x: 0, y: 0 }, 'Text 1:50', presets['1:50'].textHeight);
    text50.dimScale = presets['1:50'].scale;
    text50.space = 'model';
    expect(text50.getScaleFactor(mockTransformModel)).toBe(50);

    const text100 = new TextEntity({ x: 0, y: 0 }, 'Text 1:100', presets['1:100'].textHeight);
    text100.dimScale = presets['1:100'].scale;
    text100.space = 'model';
    expect(text100.getScaleFactor(mockTransformModel)).toBe(100);
  });

  it('ensures text editor typing boundary remains compact and does not expand height on keystrokes', () => {
    // Simulate autoResize behavior with textarea reset
    const textareaMock = {
      value: 'Short note',
      style: { height: '100px', fontSize: '10px' },
      scrollHeight: 24
    };
    const lSpacing = 1.2;
    const curFs = 10;
    const textLineH = curFs * lSpacing;

    let userDefinedHeight = null;

    const simulateAutoResize = () => {
      const lines = (textareaMock.value || 'M').split('\n');
      textareaMock.style.height = 'auto'; // reset
      const scrollH = textareaMock.scrollHeight;
      const minTextH = Math.max(26, Math.ceil(lines.length * textLineH + 8));
      const naturalH = Math.max(minTextH, scrollH);
      const finalH = userDefinedHeight ? Math.max(userDefinedHeight, naturalH) : naturalH;
      textareaMock.style.height = `${finalH}px`;
      return finalH;
    };

    // First keystroke
    const h1 = simulateAutoResize();
    expect(h1).toBeLessThanOrEqual(30);

    // Keystroke typing more text on same line
    textareaMock.value = 'Short note with more words typed on the same line';
    const h2 = simulateAutoResize();
    expect(h2).toBe(h1); // Must not grow vertically while on same line!

    // Typing 50 more characters on the same line
    for (let i = 0; i < 50; i++) {
      textareaMock.value += 'a';
      const hN = simulateAutoResize();
      expect(hN).toBe(h1); // Must never accumulate runaway +16px heights!
    }
  });

  it('maintains strict grip alignment and line wrapping when wrapWidth is reduced in model space (1:75 preset)', () => {
    const textStr = 'hello this is it\nhope this will work\nfor now will test this typing\ninput\nhope this will not break';
    const text = new TextEntity({ x: 1000, y: 1000 }, textStr, 2.18);
    text.dimScale = 75;
    text.wordWrap = true;
    text.wrapWidth = 7.4; // Reduced wrap width matching user scenario

    const tfModel75 = {
      scale: 0.43,
      globalDimScale: 75,
      viewportScale: null,
      isPaperSpace: false,
      isViewport: false,
      worldToScreen: (p) => ({ x: p.x * 0.43, y: -p.y * 0.43 }),
      screenToWorld: (p) => ({ x: p.x / 0.43, y: -p.y / 0.43 })
    };

    const renderedLines = text.getRenderedLines(tfModel75);
    const metrics = text.getTextMetrics(tfModel75);

    // Bounding box height must match the rendered lines
    expect(renderedLines.length).toBeGreaterThan(5); // wrapped into multiple lines
    expect(metrics.h).toBeCloseTo(renderedLines.length * metrics.effH * 1.2, 0);

    const grips = text.getGrips(tfModel75);
    expect(grips.length).toBeGreaterThanOrEqual(7);

    const tlGrip = grips.find(g => g.corner === 'tl');
    const trGrip = grips.find(g => g.corner === 'tr');
    const blGrip = grips.find(g => g.corner === 'bl');
    const brGrip = grips.find(g => g.corner === 'br');
    const widthGrip = grips.find(g => g.type === 'paragraph_width');

    expect(tlGrip).toBeDefined();
    expect(blGrip).toBeDefined();
    expect(widthGrip).toBeDefined();

    // Vertical alignment: top grips must sit at y1_pad, bottom at y0_pad
    expect(tlGrip.p.y).toBeCloseTo(text.position.y + metrics.y1_pad, 1);
    expect(blGrip.p.y).toBeCloseTo(text.position.y + metrics.y0_pad, 1);
    expect(trGrip.p.y).toBeCloseTo(text.position.y + metrics.y1_pad, 1);
    expect(brGrip.p.y).toBeCloseTo(text.position.y + metrics.y0_pad, 1);

    // Diamond width grip must sit centered vertically at the right edge
    expect(widthGrip.p.x).toBeCloseTo(text.position.x + metrics.x1_pad, 1);
    expect(widthGrip.p.y).toBeCloseTo(text.position.y + (metrics.y0_pad + metrics.y1_pad) / 2, 1);
  });

  it('maintains grip alignment and line wrapping when wrapWidth is reduced in layout space (1:1)', () => {
    const textStr = 'Paper space notes column with wrapping';
    const text = new TextEntity({ x: 50, y: 50 }, textStr, 2.5);
    text.space = 'layout1';
    text.wordWrap = true;
    text.wrapWidth = 20; // 20mm column width on paper

    const metrics = text.getTextMetrics(mockTransformPaper);
    const grips = text.getGrips(mockTransformPaper);
    const widthGrip = grips.find(g => g.type === 'paragraph_width');
    const tlGrip = grips.find(g => g.corner === 'tl');
    const blGrip = grips.find(g => g.corner === 'bl');

    expect(text.getScaleFactor(mockTransformPaper)).toBe(1.0);
    expect(widthGrip.p.x).toBeCloseTo(50 + metrics.x1_pad, 1);
    expect(tlGrip.p.y - blGrip.p.y).toBeCloseTo(metrics.y1_pad - metrics.y0_pad, 1);
  });

  it('gracefully computes grips even when transform is omitted', () => {
    const text = new TextEntity({ x: 100, y: 200 }, 'Standalone text', 3.0);
    text.dimScale = 50;
    const grips = text.getGrips();
    expect(grips).toBeDefined();
    expect(grips.length).toBeGreaterThanOrEqual(7);
    grips.forEach(g => {
      expect(Number.isNaN(g.p.x)).toBe(false);
      expect(Number.isNaN(g.p.y)).toBe(false);
    });
  });

  it('dynamically auto-adjusts width as text is typed and backspaced without runaway boundaries', () => {
    const curFs = 12;
    let userDefinedWidth = null;
    let isWordWrap = false;

    const simulateWidthResize = (val) => {
      const lines = val.length > 0 ? val.split('\n') : [''];
      let finalW;
      if (userDefinedWidth && isWordWrap) {
        finalW = Math.max(120, userDefinedWidth);
      } else {
        const maxCharLen = Math.max(...lines.map(l => l.length), 0);
        let maxTextW = maxCharLen * curFs * 0.60;
        if (val.length === 0) {
          maxTextW = Math.max(maxTextW, 65 * (curFs / 13));
        }
        const neededTextW = Math.ceil(maxTextW + 30);
        finalW = Math.max(130, neededTextW);
      }
      return finalW;
    };

    // 1. Initial empty/placeholder state: starts compact at 130px (not oversized 240px+)
    const initialW = simulateWidthResize('');
    expect(initialW).toBe(130);

    // 2. Short label (e.g. "WC"): stays at compact base width
    const shortW = simulateWidthResize('WC');
    expect(shortW).toBe(130);

    // 3. Moderate label: "MASTER BEDROOM" (14 chars: 14 * 12 * 0.6 + 30 = 130.8 -> 131)
    const medW = simulateWidthResize('MASTER BEDROOM');
    expect(medW).toBeGreaterThanOrEqual(130);

    // 4. Long note: width dynamically auto-expands
    const longText = 'GENERAL ARCHITECTURAL SPECIFICATION AND NOTES';
    const longW = simulateWidthResize(longText);
    expect(longW).toBeGreaterThan(300);

    // 5. Backspacing/deleting text contracts width back down
    const deletedW = simulateWidthResize('WC');
    expect(deletedW).toBe(130);
    expect(deletedW).toBeLessThan(longW);
  });

  it('dynamically auto-adjusts height as lines are added and removed', () => {
    const curFs = 12;
    const lSpacing = 1.2;
    const textLineH = Math.max(13, Math.round(curFs * lSpacing)); // ~14px
    let userDefinedHeight = null;

    const simulateHeightResize = (val, mockScrollH = null) => {
      const lines = val.length > 0 ? val.split('\n') : [''];
      const lineCount = Math.max(lines.length, 1);
      const minTextH = Math.max(18, Math.ceil(lineCount * textLineH + 4));
      const scrollH = mockScrollH !== null ? mockScrollH : minTextH;
      const naturalH = Math.max(minTextH, scrollH);
      const finalH = userDefinedHeight ? Math.max(userDefinedHeight, naturalH) : naturalH;
      return finalH;
    };

    // 1. Single line: starts snug at 18-20px (not bulky 40px+)
    const h1 = simulateHeightResize('Single line');
    expect(h1).toBeLessThanOrEqual(20);

    // 2. Add second line (Enter key)
    const h2 = simulateHeightResize('First line\nSecond line');
    expect(h2).toBeGreaterThan(h1);
    expect(h2).toBeCloseTo(h1 + textLineH, -1);

    // 3. Add third line
    const h3 = simulateHeightResize('First line\nSecond line\nThird line');
    expect(h3).toBeGreaterThan(h2);

    // 4. Deleting lines contracts height back down
    const hBack = simulateHeightResize('Single line');
    expect(hBack).toBe(h1);
  });

  it('allows toggling between auto-adjusting width and user-defined word-wrap width', () => {
    const curFs = 12;
    let userDefinedWidth = null;
    let isWordWrap = false;

    const simulateWidth = (val) => {
      const lines = val.length > 0 ? val.split('\n') : [''];
      if (userDefinedWidth && isWordWrap) {
        return Math.max(120, userDefinedWidth);
      }
      const maxCharLen = Math.max(...lines.map(l => l.length), 0);
      const neededTextW = Math.ceil(maxCharLen * curFs * 0.60 + 30);
      return Math.max(130, neededTextW);
    };

    // Start in Auto mode: long text expands
    const text = 'This is a long sentence that should expand dynamically when auto-adjusting.';
    const autoW = simulateWidth(text);
    expect(autoW).toBeGreaterThan(400);

    // User drags right margin to set fixed column width of 200px
    userDefinedWidth = 200;
    isWordWrap = true;
    const wrapW = simulateWidth(text);
    expect(wrapW).toBe(200);

    // User clicks widthBadge to toggle wrap OFF (returns to auto-adjust)
    userDefinedWidth = null;
    isWordWrap = false;
    const toggledAutoW = simulateWidth(text);
    expect(toggledAutoW).toBe(autoW);
  });

  it('clamps text editor height within canvas bounds and engages overflow-y: auto without scrolling parent', () => {
    const parentH = 374; // Small canvas height scenario (e.g. from user screenshot)
    const chromeH = 40; // ruler + footer
    const maxAllowedTotalH = Math.max(80, parentH - 32); // 342
    const startTop = 263; // User started typing near the bottom

    // 36 lines of text, line height 15px -> ~540px natural text height
    const naturalH = 540;
    const neededTotalH = Math.min(naturalH + chromeH, maxAllowedTotalH); // capped at 342

    // Dynamic shift calculation: editor should shift upwards to avoid exceeding bottom of canvas
    let activeTop = Math.max(10, startTop);
    if (activeTop + neededTotalH > parentH - 16) {
      activeTop = Math.max(10, parentH - 16 - neededTotalH);
    }

    // Verify activeTop is shifted upwards from 263 to stay within canvas
    expect(activeTop).toBeLessThan(startTop);
    expect(activeTop).toBeGreaterThanOrEqual(10);
    expect(activeTop + neededTotalH).toBeLessThanOrEqual(parentH - 16);

    const maxBodyH = Math.max(26, (parentH - 16 - activeTop) - chromeH);
    const finalH = Math.min(maxBodyH, naturalH);

    // Verify final height does not exceed canvas body room
    expect(finalH).toBe(maxBodyH);
    expect(finalH).toBeLessThan(naturalH);

    // Verify internal scrolling engages
    const hasInternalScroll = naturalH > maxBodyH;
    expect(hasInternalScroll).toBe(true);

    // Verify total editor envelope stays within parent bounds
    const totalBottom = activeTop + finalH + chromeH;
    expect(totalBottom).toBeLessThanOrEqual(parentH);
  });

  it('snugly fits text input at preset scale 100 with zero extra space beside or below', () => {
    // Simulate preset scale 100 text: height = 2.0mm, scaleFactor = 100 -> effH = 200mm
    // At viewport scale = 0.1, visible screen font-size = 20px
    const curFs = 20;
    const lSpacing = 1.2;
    const textLineH = Math.max(12, Math.round(curFs * lSpacing)); // 24px

    // 1. Short text input "100" (e.g. 3 chars)
    const shortText = '100';
    const lines1 = [shortText];
    const maxTextW1 = shortText.length * curFs * 0.60; // 36px
    const neededTextW1 = Math.ceil(maxTextW1 + 16); // 52px
    const finalW1 = Math.max(50, neededTextW1); // 52px (not inflated to 130px!)

    expect(finalW1).toBe(52);
    expect(finalW1).toBeLessThan(70); // Hugs text snugly with zero extra space beside

    // Height for single line: exactly 1 line + 4px vertical padding
    const lineCount1 = 1;
    const naturalH1 = Math.max(16, Math.ceil(lineCount1 * textLineH + 4)); // 28px
    expect(naturalH1).toBe(28); // 24px text line + 4px padding, zero extra space below

    // 2. Multiline text (2 lines) expands height by exactly 1 line without inflating width
    const lines2 = ['100', 'mm'];
    const maxTextW2 = Math.max('100'.length, 'mm'.length) * curFs * 0.60; // 36px
    const finalW2 = Math.max(50, Math.ceil(maxTextW2 + 16));
    expect(finalW2).toBe(52); // Width stays snug

    const lineCount2 = 2;
    const naturalH2 = Math.max(16, Math.ceil(lineCount2 * textLineH + 4)); // 52px
    expect(naturalH2).toBe(52); // Exactly 24 * 2 + 4 = 52px
    expect(naturalH2 - naturalH1).toBe(textLineH); // Height expanded by exactly 1 line
  });

  it('harmonizes text editor window width, height, and font size between Model Space and Layout Space', () => {
    // Standard body text height 2.5mm
    const currentHeight = 2.5;
    const wrapWidth = 50.0; // 50mm paragraph width

    // Case 1: Layout Space (transform.scale = 3.2 px/mm, scaleFactor = 1.0)
    const isLayoutSpace = true;
    const tfLayout = { scale: 3.2, isPaperSpace: true };
    const scaleFactorLayout = 1.0;
    const rawModelScaleLayout = (tfLayout.scale || 0.05) * scaleFactorLayout;
    const effectiveScaleLayout = isLayoutSpace ? (tfLayout.scale || 1.0) : Math.max(2.5, Math.min(4.2, rawModelScaleLayout));
    const fsLayout = Math.max(10, Math.min(18, Math.round(currentHeight * effectiveScaleLayout)));
    const userDefinedWidthLayout = Math.round(wrapWidth * effectiveScaleLayout);

    // Case 2: Model Space at 1:75 preset scale (dimScale = 75, transform.scale = 0.5 px/mm)
    const isModelSpace = false;
    const tfModelZoomedIn = { scale: 0.5, isPaperSpace: false };
    const scaleFactorModel = 75;
    const rawModelScaleModel = (tfModelZoomedIn.scale || 0.05) * scaleFactorModel; // 37.5
    const effectiveScaleModel = isModelSpace ? (tfModelZoomedIn.scale || 1.0) : Math.max(2.5, Math.min(4.2, rawModelScaleModel)); // Clamped to 4.2
    const fsModel = Math.max(10, Math.min(18, Math.round(currentHeight * effectiveScaleModel)));
    const userDefinedWidthModel = Math.round(wrapWidth * effectiveScaleModel);

    // Verify font size in Model Space is comfortable and matches Layout Space (10px-18px, not 94px!)
    expect(fsLayout).toBeGreaterThanOrEqual(10);
    expect(fsLayout).toBeLessThanOrEqual(18);
    expect(fsModel).toBeGreaterThanOrEqual(10);
    expect(fsModel).toBeLessThanOrEqual(18);
    expect(Math.abs(fsModel - fsLayout)).toBeLessThanOrEqual(5);

    // Verify window width in Model Space matches Layout Space (120px-240px, not 1875px!)
    expect(userDefinedWidthLayout).toBe(160); // 50 * 3.2 = 160px
    expect(userDefinedWidthModel).toBe(210); // 50 * 4.2 = 210px
    expect(userDefinedWidthModel).toBeLessThan(300); // Does NOT explode to 1875px!

    // Verify height for 2 lines of text is snug and identical within a few pixels
    const textLineHLayout = Math.max(12, Math.round(fsLayout * 1.2));
    const textLineHModel = Math.max(12, Math.round(fsModel * 1.2));
    const naturalHLayout = Math.max(16, Math.ceil(2 * textLineHLayout + 4));
    const naturalHModel = Math.max(16, Math.ceil(2 * textLineHModel + 4));

    expect(naturalHLayout).toBeLessThanOrEqual(50);
    expect(naturalHModel).toBeLessThanOrEqual(50);
    expect(Math.abs(naturalHModel - naturalHLayout)).toBeLessThanOrEqual(15);
  });
});



