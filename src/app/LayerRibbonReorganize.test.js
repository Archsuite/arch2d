import { describe, it, expect, beforeEach } from 'vitest';
import fs from 'fs';
import path from 'path';

describe('Layers Ribbon Panel, Relocation, Condensed Layout & Paint Bucket Matchprop Suite', () => {
  let htmlContent;
  let cssContent;

  beforeEach(() => {
    htmlContent = fs.readFileSync(path.resolve(__dirname, '../../app.html'), 'utf8');
    cssContent = fs.readFileSync(path.resolve(__dirname, '../../src/style.css'), 'utf8');
  });

  it('verifies Ribbon Panel order has Layers between Annotation and Utilities', () => {
    const annotIndex = htmlContent.indexOf('id="ribbonPanelAnnotation"');
    const layersIndex = htmlContent.indexOf('id="ribbonPanelLayers"');
    const utilIndex = htmlContent.indexOf('id="ribbonPanelUtilities"');

    expect(annotIndex).toBeGreaterThan(0);
    expect(layersIndex).toBeGreaterThan(annotIndex);
    expect(utilIndex).toBeGreaterThan(layersIndex);
  });

  it('verifies Match Properties tool has modern CAD paint bucket icon and event bindings', () => {
    expect(htmlContent).toContain('id="ribbonToolMatchprop"');
    expect(htmlContent).toContain('onclick="app.setTool(\'matchprop\')"');
    expect(htmlContent).toContain('ondblclick="app.openMatchPropSettingsModal()"');
    // Check paint bucket components
    expect(htmlContent).toContain('Tilted Painter\'s Bucket Body with Rim');
    expect(htmlContent).toContain('Wire Bail / Arc Handle');
    expect(htmlContent).toContain('Pouring Paint / Fluid Surface Level');
    expect(htmlContent).toContain('Spilling Paint Droplet');
    expect(htmlContent).toContain('#38bdf8'); // Sky Blue accent
    expect(htmlContent).toContain('#f97316'); // AutoCAD Orange accent
  });

  it('verifies Layer Selector row contains Active Layer select', () => {
    expect(htmlContent).toContain('class="ribbon-layers-selector-row"');
    expect(htmlContent).toContain('id="ribbonLayerSelect"');
    expect(htmlContent).toContain('onchange="app.setActiveLayer(this.value)"');
  });

  it('verifies Layer Tools subgrid contains 6 borderless tools with proper bindings', () => {
    expect(htmlContent).toContain('class="ribbon-layers-subgrid"');

    // Make Current
    expect(htmlContent).toContain('id="ribbonToolLayMcur"');
    expect(htmlContent).toContain('onclick="app.setSelectedLayerAsCurrent()"');

    // Freeze
    expect(htmlContent).toContain('id="ribbonToolFreezeLayer"');
    expect(htmlContent).toContain('onclick="app.freezeSelectedLayer()"');

    // Hide
    expect(htmlContent).toContain('id="ribbonToolHide"');
    expect(htmlContent).toContain('onclick="app.hideSelected()"');

    // Lock / Unlock
    expect(htmlContent).toContain('id="ribbonToolLockLayer"');
    expect(htmlContent).toContain('onclick="app.toggleSelectedLayerLock()"');

    // Thaw All
    expect(htmlContent).toContain('id="ribbonToolThawLayers"');
    expect(htmlContent).toContain('onclick="app.unfreezeAllLayers()"');

    // Unhide All
    expect(htmlContent).toContain('id="ribbonToolUnhide"');
    expect(htmlContent).toContain('onclick="app.unhideAll()"');
  });

  it('verifies Architectural Divider and Draw Order Tools subgrid with 4 tools', () => {
    expect(htmlContent).toContain('class="ribbon-layers-divider"');
    expect(htmlContent).toContain('class="ribbon-draworder-subgrid"');

    // Bring to Front
    expect(htmlContent).toContain('id="ribbonToolBringToFront"');
    expect(htmlContent).toContain('onclick="app.bringToFront()"');
    expect(htmlContent).toContain('title="Bring to Front (DRAWORDER / FRONT)"');

    // Bring Forward
    expect(htmlContent).toContain('id="ribbonToolBringForward"');
    expect(htmlContent).toContain('onclick="app.bringForward()"');
    expect(htmlContent).toContain('title="Bring Above / Forward (DRAWORDER / FORWARD)"');

    // Send to Back
    expect(htmlContent).toContain('id="ribbonToolSendToBack"');
    expect(htmlContent).toContain('onclick="app.sendToBack()"');
    expect(htmlContent).toContain('title="Send to Back (DRAWORDER / BACK)"');

    // Send Backward
    expect(htmlContent).toContain('id="ribbonToolSendBackward"');
    expect(htmlContent).toContain('onclick="app.sendBackward()"');
    expect(htmlContent).toContain('title="Send Under / Backward (DRAWORDER / BACKWARD)"');
  });

  it('verifies tool buttons use .ribbon-btn-small matching Modify tools', () => {
    expect(htmlContent).toContain('class="ribbon-btn-small" onclick="app.setSelectedLayerAsCurrent()"');
    expect(htmlContent).toContain('class="ribbon-btn-small" onclick="app.freezeSelectedLayer()"');
    expect(htmlContent).toContain('class="ribbon-btn-small" onclick="app.hideSelected()"');
    expect(htmlContent).toContain('class="ribbon-btn-small" onclick="app.toggleSelectedLayerLock()"');
    expect(htmlContent).toContain('class="ribbon-btn-small" onclick="app.unfreezeAllLayers()"');
    expect(htmlContent).toContain('class="ribbon-btn-small" onclick="app.unhideAll()"');
    expect(htmlContent).toContain('class="ribbon-btn-small" onclick="app.bringToFront()"');
    expect(htmlContent).toContain('class="ribbon-btn-small" onclick="app.bringForward()"');
    expect(htmlContent).toContain('class="ribbon-btn-small" onclick="app.sendToBack()"');
    expect(htmlContent).toContain('class="ribbon-btn-small" onclick="app.sendBackward()"');
  });

  it('verifies condensed layout styles in style.css eliminating horizontal void', () => {
    expect(cssContent).toContain('.ribbon-panel-layers .ribbon-layers-stack {');
    expect(cssContent).toContain('width: 152px;');
    expect(cssContent).toContain('grid-template-columns: repeat(3, 27px);');
    expect(cssContent).toContain('grid-template-columns: repeat(2, 27px);');
  });
});
