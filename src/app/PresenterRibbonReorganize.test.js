import { describe, it, expect, beforeEach } from 'vitest';
import fs from 'fs';
import path from 'path';

describe('Presenter Ribbon Tab Condensed Multi-Row Grid & Enlarged Icons Suite', () => {
  let htmlContent;
  let cssContent;

  beforeEach(() => {
    htmlContent = fs.readFileSync(path.resolve(__dirname, '../../app.html'), 'utf8');
    cssContent = fs.readFileSync(path.resolve(__dirname, '../../src/style.css'), 'utf8');
  });

  it('verifies Presenter tab ribbon bar structure and panel titles', () => {
    expect(htmlContent).toContain('id="ribbonBar_Presenter"');
    expect(htmlContent).toContain('class="ribbon-panel ribbon-panel-presenter-media"');
    expect(htmlContent).toContain('class="ribbon-panel ribbon-panel-presenter-shapes"');
    expect(htmlContent).toContain('class="ribbon-panel ribbon-panel-presenter-graphics"');
    expect(htmlContent).toContain('class="ribbon-panel ribbon-panel-presenter-arrange"');

    expect(htmlContent).toContain('Project Media');
    expect(htmlContent).toContain('Shapes & Frames');
    expect(htmlContent).toContain('Graphics & Badges');
    expect(htmlContent).toContain('Arrange & Alignment');
  });

  it('verifies Project Media panel contains primary large buttons with event bindings', () => {
    expect(htmlContent).toContain('id="ribbonToolPresUpload"');
    expect(htmlContent).toContain('onclick="document.getElementById(\'presenterUploadInput\').click()"');
    expect(htmlContent).toContain('id="ribbonToolPresMediaTray"');
    expect(htmlContent).toContain('onclick="app.showLeftRailPanel(\'presenter\')"');
  });

  it('verifies Shapes & Frames subgrid contains 6 tools in ribbon-presenter-grid', () => {
    expect(htmlContent).toContain('id="ribbonPresenterShapesGrid"');
    expect(htmlContent).toContain('onclick="app.setTool(\'pres_shape_rect\')"');
    expect(htmlContent).toContain('onclick="app.setTool(\'pres_shape_round_rect\')"');
    expect(htmlContent).toContain('onclick="app.setTool(\'pres_shape_circle\')"');
    expect(htmlContent).toContain('onclick="app.setTool(\'pres_shape_pill\')"');
    expect(htmlContent).toContain('onclick="app.setTool(\'pres_shape_hexagon\')"');
    expect(htmlContent).toContain('onclick="app.setTool(\'pres_shape_card_frame\')"');
  });

  it('verifies Graphics & Badges subgrid contains 6 symbol tools in ribbon-presenter-grid', () => {
    expect(htmlContent).toContain('id="ribbonPresenterGraphicsGrid"');
    expect(htmlContent).toContain('onclick="app.placePresenterSymbol(\'title_stamp_editorial\')"');
    expect(htmlContent).toContain('onclick="app.placePresenterSymbol(\'step_badge_01\')"');
    expect(htmlContent).toContain('onclick="app.placePresenterSymbol(\'palette_5_dots\')"');
    expect(htmlContent).toContain('onclick="app.placePresenterSymbol(\'material_swatch_circle\')"');
    expect(htmlContent).toContain('onclick="app.placePresenterSymbol(\'north_arrow_editorial\')"');
    expect(htmlContent).toContain('onclick="app.placePresenterSymbol(\'scale_figure_standing\')"');
  });

  it('verifies Arrange & Alignment subgrid contains 6 tools in ribbon-presenter-grid', () => {
    expect(htmlContent).toContain('id="ribbonPresenterArrangeGrid"');
    expect(htmlContent).toContain('onclick="app.groupSelected()"');
    expect(htmlContent).toContain('onclick="app.ungroupSelected()"');
    expect(htmlContent).toContain('onclick="app.alignSelected(\'left\')"');
    expect(htmlContent).toContain('onclick="app.alignSelected(\'center\')"');
    expect(htmlContent).toContain('onclick="app.distributeSelected(\'horizontal\')"');
    expect(htmlContent).toContain('onclick="app.togglePaperBoundsGuide()"');
  });

  it('verifies CSS rules for condensed 3-row grid, 29px buttons, and enlarged 24px icons matching Modify tools', () => {
    expect(cssContent).toContain('#ribbonBar_Presenter .ribbon-presenter-grid {');
    expect(cssContent).toContain('grid-template-rows: repeat(3, 29px);');
    expect(cssContent).toContain('grid-auto-flow: column;');
    expect(cssContent).toContain('gap: 1.5px;');

    expect(cssContent).toContain('width: 29px !important;');
    expect(cssContent).toContain('height: 29px !important;');
    expect(cssContent).toContain('width: 24px !important;');
    expect(cssContent).toContain('height: 24px !important;');
    expect(cssContent).toContain('#ribbonBar_Presenter .ribbon-presenter-grid .ribbon-btn-small span {');
    expect(cssContent).toContain('display: none !important;');
  });
});
