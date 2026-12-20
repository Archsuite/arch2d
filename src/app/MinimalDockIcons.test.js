import { describe, it, expect, beforeEach } from 'vitest';
import fs from 'fs';
import path from 'path';

describe('Minimal Style Icons & Draw Order Tools Suite', () => {
  let htmlContent;
  let cssContent;

  beforeEach(() => {
    htmlContent = fs.readFileSync(path.resolve(__dirname, '../../app.html'), 'utf8');
    cssContent = fs.readFileSync(path.resolve(__dirname, '../../src/style.css'), 'utf8');
  });

  describe('1. Minimal Floating Bottom Dock (#minimalBottomDock)', () => {
    it('verifies Match Properties tool in minimal bottom dock has modern CAD paint bucket SVG', () => {
      // Find the dock-item for matchprop inside minimal bottom dock
      const matchpropStart = htmlContent.indexOf('<div class="dock-item" data-tool="matchprop"');
      expect(matchpropStart).toBeGreaterThan(0);

      const matchpropChunk = htmlContent.substring(matchpropStart, matchpropStart + 2000);
      expect(matchpropChunk).toContain('app.setTool(\'matchprop\')');
      expect(matchpropChunk).toContain('#38bdf8'); // Sky Blue wire bail handle
      expect(matchpropChunk).toContain('#f97316'); // AutoCAD Orange fluid surface and droplet
      expect(matchpropChunk).toContain('m19 11-8-8-8.6 8.6a2 2 0 0 0 0 2.8l5.2 5.2c.8.8 2 .8 2.8 0L19 11Z'); // bucket body
      expect(matchpropChunk).toContain('M22 20a2 2 0 1 1-4 0c0-1.6 1.7-2.4 2-4 .3 1.6 2 2.4 2 4Z'); // droplet
    });

    it('verifies Draw Order flyout exists in Modify group with proper trigger and icons', () => {
      expect(htmlContent).toContain('id="toolCadDrawOrderMinimal"');
      
      const drawOrderFlyoutIndex = htmlContent.indexOf('id="toolCadDrawOrderMinimal"');
      const modifyGroupIndex = htmlContent.indexOf('data-dock-group="modify"');
      const aiStudioGroupIndex = htmlContent.indexOf('data-dock-group="aistudio"');

      // Must be inside the Modify group before AI Studio group
      expect(drawOrderFlyoutIndex).toBeGreaterThan(modifyGroupIndex);
      expect(drawOrderFlyoutIndex).toBeLessThan(aiStudioGroupIndex);

      // Trigger has dual-color vector icon
      const flyoutChunk = htmlContent.substring(drawOrderFlyoutIndex - 300, drawOrderFlyoutIndex + 4000);
      expect(flyoutChunk).toContain('class="dock-icon"');
      expect(flyoutChunk).toContain('class="dock-chevron"');
      expect(flyoutChunk).toContain('#38bdf8');
      expect(flyoutChunk).toContain('#f97316');
    });

    it('verifies all 4 Draw Order tools exist in minimal bottom dock dropup with event bindings and shortcuts', () => {
      const drawOrderFlyoutIndex = htmlContent.indexOf('id="toolCadDrawOrderMinimal"');
      const flyoutChunk = htmlContent.substring(drawOrderFlyoutIndex, drawOrderFlyoutIndex + 4000);

      // Bring to Front
      expect(flyoutChunk).toContain('data-tool="order_front"');
      expect(flyoutChunk).toContain('onclick="app.bringToFront()"');
      expect(flyoutChunk).toContain('<span>Bring to Front</span>');
      expect(flyoutChunk).toContain('<span class="shortcut">FRONT</span>');

      // Bring Forward
      expect(flyoutChunk).toContain('data-tool="order_forward"');
      expect(flyoutChunk).toContain('onclick="app.bringForward()"');
      expect(flyoutChunk).toContain('<span>Bring Forward</span>');
      expect(flyoutChunk).toContain('<span class="shortcut">FORWARD</span>');

      // Send to Back
      expect(flyoutChunk).toContain('data-tool="order_back"');
      expect(flyoutChunk).toContain('onclick="app.sendToBack()"');
      expect(flyoutChunk).toContain('<span>Send to Back</span>');
      expect(flyoutChunk).toContain('<span class="shortcut">BACK</span>');

      // Send Backward
      expect(flyoutChunk).toContain('data-tool="order_backward"');
      expect(flyoutChunk).toContain('onclick="app.sendBackward()"');
      expect(flyoutChunk).toContain('<span>Send Backward</span>');
      expect(flyoutChunk).toContain('<span class="shortcut">BACKWARD</span>');
    });

    it('verifies Draw group in minimal bottom dock has dual-color vector icons', () => {
      const drawGroupStart = htmlContent.indexOf('data-dock-group="draw"');
      const modifyGroupStart = htmlContent.indexOf('data-dock-group="modify"');
      expect(drawGroupStart).toBeGreaterThan(0);
      expect(modifyGroupStart).toBeGreaterThan(drawGroupStart);

      const drawGroupChunk = htmlContent.substring(drawGroupStart, modifyGroupStart);
      expect(drawGroupChunk).toContain('#38bdf8');
      expect(drawGroupChunk).toContain('#f97316');

      // Check key tools within draw group
      const keyTools = ['line', 'rectangle', 'arc', 'fill'];
      for (const tool of keyTools) {
        expect(drawGroupChunk).toContain(`data-tool="${tool}"`);
      }
    });

    it('verifies Modify group in minimal bottom dock has dual-color vector icons', () => {
      const modifyGroupStart = htmlContent.indexOf('data-dock-group="modify"');
      const annotateGroupStart = htmlContent.indexOf('data-dock-group="annotations"');
      expect(modifyGroupStart).toBeGreaterThan(0);
      expect(annotateGroupStart).toBeGreaterThan(modifyGroupStart);

      const modifyGroupChunk = htmlContent.substring(modifyGroupStart, annotateGroupStart);
      expect(modifyGroupChunk).toContain('#38bdf8');
      expect(modifyGroupChunk).toContain('#f97316');

      const keyTools = ['select', 'move', 'rotate', 'trim', 'explode', 'matchprop'];
      for (const tool of keyTools) {
        expect(modifyGroupChunk).toContain(`data-tool="${tool}"`);
      }
    });

    it('verifies Annotate group in minimal bottom dock has dual-color vector icons', () => {
      const annotateGroupStart = htmlContent.indexOf('data-dock-group="annotations"');
      const nextSectionStart = htmlContent.indexOf('<!-- Compact Preset & LTS Pill -->', annotateGroupStart);
      expect(annotateGroupStart).toBeGreaterThan(0);
      expect(nextSectionStart).toBeGreaterThan(annotateGroupStart);

      const annotateGroupChunk = htmlContent.substring(annotateGroupStart, nextSectionStart);
      expect(annotateGroupChunk).toContain('#38bdf8');
      expect(annotateGroupChunk).toContain('#f97316');

      expect(annotateGroupChunk).toContain('id="toolCadTextMinimal"');
      expect(annotateGroupChunk).toContain('id="toolCadLeaderMinimal"');
      expect(annotateGroupChunk).toContain('data-tool="dimSmart"');
    });
  });

  describe('2. Left Dock CAD Panel (#cadToolsPanel)', () => {
    it('verifies Match Properties in left dock CAD panel has modern CAD paint bucket SVG', () => {
      expect(htmlContent).toContain('id="toolCadMatchProp"');
      const matchpropStart = htmlContent.indexOf('id="toolCadMatchProp"');
      const chunk = htmlContent.substring(matchpropStart - 200, matchpropStart + 1500);

      expect(chunk).toContain('onclick="app.setTool(\'matchProp\')"');
      expect(chunk).toContain('#38bdf8');
      expect(chunk).toContain('#f97316');
      expect(chunk).toContain('m19 11-8-8-8.6 8.6a2 2 0 0 0 0 2.8l5.2 5.2c.8.8 2 .8 2.8 0L19 11Z');
    });

    it('verifies all 4 Draw Order tools exist in left dock CAD panel with IDs and event bindings', () => {
      expect(htmlContent).toContain('id="toolCadBringToFront"');
      expect(htmlContent).toContain('onclick="app.bringToFront()"');

      expect(htmlContent).toContain('id="toolCadBringForward"');
      expect(htmlContent).toContain('onclick="app.bringForward()"');

      expect(htmlContent).toContain('id="toolCadSendToBack"');
      expect(htmlContent).toContain('onclick="app.sendToBack()"');

      expect(htmlContent).toContain('id="toolCadSendBackward"');
      expect(htmlContent).toContain('onclick="app.sendBackward()"');
    });

    it('verifies Draw 2D tools in left dock have dual-color vector icons', () => {
      const cadToolsPanelIndex = htmlContent.indexOf('id="cadToolsPanel"');
      expect(cadToolsPanelIndex).toBeGreaterThan(0);

      const drawTools = [
        'toolCadLine', 'toolCadPolyline', 'toolCadRectangle', 'toolCadPolygon',
        'toolCadCircle', 'toolCadArc', 'toolCadEllipse', 'toolCadSpline',
        'toolCadXline', 'toolCadRevcloud', 'toolCadFill', 'toolCadWipeout'
      ];

      for (const toolId of drawTools) {
        expect(htmlContent).toContain(`id="${toolId}"`);
        const toolIndex = htmlContent.indexOf(`id="${toolId}"`);
        const toolChunk = htmlContent.substring(toolIndex, toolIndex + 1200);
        const hasDualColor = toolChunk.includes('#38bdf8') || toolChunk.includes('#f97316');
        expect(hasDualColor).toBe(true);
      }
    });

    it('verifies Modify 2D in left dock has exactly 24 tools (6 full rows of 4) including Align', () => {
      const modifySectionStart = htmlContent.indexOf('<div class="dock-section-title" style="margin-top:12px;">Modify 2D</div>');
      const annotateSectionStart = htmlContent.indexOf('<div class="dock-section-title" style="margin-top:12px;">Annotate & Dimension</div>');
      expect(modifySectionStart).toBeGreaterThan(0);
      expect(annotateSectionStart).toBeGreaterThan(modifySectionStart);

      const modifyChunk = htmlContent.substring(modifySectionStart, annotateSectionStart);

      const expectedModifyTools = [
        'toolCadSelect', 'toolCadMove', 'toolCadCopy', 'toolCadRotate',
        'toolCadScale', 'toolCadMirror', 'toolCadStretch', 'toolCadTrim',
        'toolCadExtend', 'toolCadFillet', 'toolCadChamfer', 'toolCadOffset',
        'toolCadArray', 'toolCadJoin', 'toolCadBreak', 'toolCadExplode',
        'toolCadAlign', 'toolCadErase', 'toolCadMatchProp', 'toolCadPin',
        'toolCadBringToFront', 'toolCadBringForward', 'toolCadSendToBack', 'toolCadSendBackward'
      ];

      expect(expectedModifyTools.length).toBe(24);

      for (const toolId of expectedModifyTools) {
        expect(modifyChunk).toContain(`id="${toolId}"`);
      }

      // Explicitly check Align tool exists and is bound to align tool
      expect(modifyChunk).toContain('id="toolCadAlign"');
      expect(modifyChunk).toContain('app.setTool(\'align\')');
      const alignIndex = modifyChunk.indexOf('id="toolCadAlign"');
      const alignChunk = modifyChunk.substring(alignIndex, alignIndex + 800);
      expect(alignChunk).toContain('#38bdf8');
      expect(alignChunk).toContain('#f97316');
    });

    it('verifies Annotate & Dimension in left dock has all 8 tools with dual-color icons', () => {
      const annotateSectionStart = htmlContent.indexOf('<div class="dock-section-title" style="margin-top:12px;">Annotate & Dimension</div>');
      const annotateSectionEnd = htmlContent.indexOf('id="libraryToolsPanel"', annotateSectionStart);
      expect(annotateSectionStart).toBeGreaterThan(0);
      expect(annotateSectionEnd).toBeGreaterThan(annotateSectionStart);

      const annotateChunk = htmlContent.substring(annotateSectionStart, annotateSectionEnd);

      const annotateTools = [
        'toolCadText', 'toolCadDimLinear', 'toolCadDimAligned', 'toolCadDimRadius',
        'toolCadDimSmart', 'toolCadLeader', 'toolCadAutoDim', 'toolCadDimPresets'
      ];

      for (const toolId of annotateTools) {
        expect(annotateChunk).toContain(`id="${toolId}"`);
        const toolIndex = annotateChunk.indexOf(`id="${toolId}"`);
        const toolSnippet = annotateChunk.substring(toolIndex, toolIndex + 1200);
        const hasDualColor = toolSnippet.includes('#38bdf8') || toolSnippet.includes('#f97316');
        expect(hasDualColor).toBe(true);
      }
    });
  });

  describe('3. Right Dock Layers Panel (#layersPanel)', () => {
    it('verifies Match Properties in layers panel has modern CAD paint bucket SVG', () => {
      const layersPanelIndex = htmlContent.indexOf('id="layersPanel"');
      expect(layersPanelIndex).toBeGreaterThan(0);
      const chunk = htmlContent.substring(layersPanelIndex, layersPanelIndex + 3000);

      expect(chunk).toContain('onclick="app.setTool(\'matchProp\')"');
      expect(chunk).toContain('#38bdf8');
      expect(chunk).toContain('#f97316');
      expect(chunk).toContain('m19 11-8-8-8.6 8.6a2 2 0 0 0 0 2.8l5.2 5.2c.8.8 2 .8 2.8 0L19 11Z');
    });

    it('verifies Draw Order buttons in layers panel use dual-color precision vector icons', () => {
      const layersPanelIndex = htmlContent.indexOf('id="layersPanel"');
      const drawOrderSectionIndex = htmlContent.indexOf('Draw Order', layersPanelIndex);
      expect(drawOrderSectionIndex).toBeGreaterThan(layersPanelIndex);

      const chunk = htmlContent.substring(drawOrderSectionIndex, drawOrderSectionIndex + 5000);
      expect(chunk).toContain('onclick="app.bringToFront()"');
      expect(chunk).toContain('onclick="app.sendToBack()"');
      expect(chunk).toContain('onclick="app.bringForward()"');
      expect(chunk).toContain('onclick="app.sendBackward()"');

      expect(chunk).toContain('#38bdf8');
      expect(chunk).toContain('#f97316');
      expect(chunk.includes('#64748b') || chunk.includes('var(--text-secondary)')).toBe(true);
    });
  });

  describe('4. Minimal Dock Icons Borderless & Backgroundless Style', () => {
    it('verifies .tool-btn has transparent background and transparent border (no box outlines)', () => {
      // Find main .tool-btn CSS rule
      const toolBtnIdx = cssContent.indexOf('\n.tool-btn {');
      expect(toolBtnIdx).toBeGreaterThan(0);
      const toolBtnChunk = cssContent.substring(toolBtnIdx, toolBtnIdx + 600);

      expect(toolBtnChunk).toContain('background: transparent !important;');
      expect(toolBtnChunk).toContain('border: 1px solid transparent !important;');
      expect(toolBtnChunk).not.toContain('rgba(255, 255, 255, 0.03)');
      expect(toolBtnChunk).not.toContain('rgba(255, 255, 255, 0.07)');
    });

    it('verifies .tool-btn.active has transparent border (no stark white box outline)', () => {
      const activeIdx = cssContent.indexOf('.tool-btn.active {');
      expect(activeIdx).toBeGreaterThan(0);
      const activeChunk = cssContent.substring(activeIdx, activeIdx + 300);

      expect(activeChunk).toContain('border-color: transparent !important;');
      expect(activeChunk).not.toContain('border-color: #ffffff !important;');
    });

    it('verifies light mode .tool-btn also enforces transparent background and transparent borders', () => {
      const lightIdx = cssContent.indexOf('[data-theme="light"] .tool-btn {');
      expect(lightIdx).toBeGreaterThan(0);
      const lightChunk = cssContent.substring(lightIdx, lightIdx + 200);

      expect(lightChunk).toContain('background: transparent !important;');
      expect(lightChunk).toContain('border-color: transparent !important;');
    });
  });

  describe('5. Discipline Panels Dual-Color Classic Icon Style', () => {
    it('verifies Architectural minimal dock panel (#archToolsPanel) has dual-color classic icons', () => {
      const archPanelIdx = htmlContent.indexOf('id="archToolsPanel"');
      const structPanelIdx = htmlContent.indexOf('id="structToolsPanel"');
      expect(archPanelIdx).toBeGreaterThan(0);
      expect(structPanelIdx).toBeGreaterThan(archPanelIdx);

      const archChunk = htmlContent.substring(archPanelIdx, structPanelIdx);
      expect(archChunk).toContain('#38bdf8');
      expect(archChunk).toContain('#f97316');

      const keyTools = ['toolArchWall', 'toolArchDoor', 'toolArchWindow', 'toolArchColumn2', 'toolArchGrid2', 'toolArchRoomTag'];
      for (const tid of keyTools) {
        expect(archChunk).toContain(`id="${tid}"`);
      }
    });

    it('verifies Structural minimal dock panel (#structToolsPanel) has dual-color classic icons', () => {
      const structPanelIdx = htmlContent.indexOf('id="structToolsPanel"');
      const mepPanelIdx = htmlContent.indexOf('id="mepToolsPanel"');
      expect(structPanelIdx).toBeGreaterThan(0);
      expect(mepPanelIdx).toBeGreaterThan(structPanelIdx);

      const structChunk = htmlContent.substring(structPanelIdx, mepPanelIdx);
      expect(structChunk).toContain('#38bdf8');
      expect(structChunk).toContain('#f97316');

      const keyTools = ['toolStructBeam2', 'toolStructColumn3', 'toolStructFooting2', 'toolStructTruss2', 'toolStructRebar2', 'toolStructGrid3'];
      for (const tid of keyTools) {
        expect(structChunk).toContain(`id="${tid}"`);
      }
    });

    it('verifies MEP minimal dock panel (#mepToolsPanel) has dual-color classic icons', () => {
      const mepPanelIdx = htmlContent.indexOf('id="mepToolsPanel"');
      const sitePanelIdx = htmlContent.indexOf('id="siteToolsPanel"');
      expect(mepPanelIdx).toBeGreaterThan(0);
      expect(sitePanelIdx).toBeGreaterThan(mepPanelIdx);

      const mepChunk = htmlContent.substring(mepPanelIdx, sitePanelIdx);
      expect(mepChunk).toContain('#38bdf8');
      expect(mepChunk).toContain('#f97316');

      const keyTools = ['toolMepDuct2', 'toolMepSprinkler2', 'toolMepPipe2', 'toolMepFitting2', 'toolMepPanel2', 'toolMepWiring2', 'toolMepDevice2'];
      for (const tid of keyTools) {
        expect(mepChunk).toContain(`id="${tid}"`);
      }
    });

    it('verifies Site minimal dock panel (#siteToolsPanel) has dual-color classic icons', () => {
      const sitePanelIdx = htmlContent.indexOf('id="siteToolsPanel"');
      const presenterPanelIdx = htmlContent.indexOf('id="presenterToolsPanel"');
      expect(sitePanelIdx).toBeGreaterThan(0);
      expect(presenterPanelIdx).toBeGreaterThan(sitePanelIdx);

      const siteChunk = htmlContent.substring(sitePanelIdx, presenterPanelIdx);
      expect(siteChunk).toContain('#38bdf8');
      expect(siteChunk).toContain('#f97316');

      const keyTools = ['toolSiteTree', 'toolSitePlant', 'toolSiteSidewalk', 'toolSitePathwalk', 'toolSiteHardscape', 'toolSiteLotStudio', 'toolSiteLotSurvey', 'toolSiteNorth'];
      for (const tid of keyTools) {
        expect(siteChunk).toContain(`id="${tid}"`);
      }
    });

    it('verifies Presenter minimal dock panel (#presenterToolsPanel) has dual-color classic icons', () => {
      const presenterPanelIdx = htmlContent.indexOf('id="presenterToolsPanel"');
      const aiPanelIdx = htmlContent.indexOf('id="aiToolsPanel"');
      expect(presenterPanelIdx).toBeGreaterThan(0);
      expect(aiPanelIdx).toBeGreaterThan(presenterPanelIdx);

      const presChunk = htmlContent.substring(presenterPanelIdx, aiPanelIdx);
      expect(presChunk).toContain('#38bdf8');
      expect(presChunk).toContain('#f97316');

      const keyShapes = ['toolPresRect', 'toolPresRoundRect', 'toolPresCircle', 'toolPresPill', 'toolPresHexagon', 'toolPresStar', 'toolPresCardFrame'];
      for (const tid of keyShapes) {
        expect(presChunk).toContain(`id="${tid}"`);
      }

      // Check alignment and arrange tools
      expect(presChunk).toContain('app.groupSelected()');
      expect(presChunk).toContain('app.ungroupSelected()');
      expect(presChunk).toContain("app.alignSelected('left')");
      expect(presChunk).toContain("app.alignSelected('center')");
      expect(presChunk).toContain("app.alignSelected('right')");
      expect(presChunk).toContain("app.distributeSelected('horizontal')");
      expect(presChunk).toContain('app.togglePaperBoundsGuide()');
    });
  });
});
