import { describe, it, expect, beforeEach } from 'vitest';
import fs from 'fs';
import path from 'path';

describe('Specialized Ribbon Tabs (Architecture, Structural, MEP, Site, AI Studio) Condensed Suite', () => {
  let htmlContent;
  let cssContent;

  beforeEach(() => {
    htmlContent = fs.readFileSync(path.resolve(__dirname, '../../app.html'), 'utf8');
    cssContent = fs.readFileSync(path.resolve(__dirname, '../../src/style.css'), 'utf8');
  });

  it('verifies all 5 specialized ribbon bars exist in app.html', () => {
    expect(htmlContent).toContain('id="ribbonBar_Architecture"');
    expect(htmlContent).toContain('id="ribbonBar_Structural"');
    expect(htmlContent).toContain('id="ribbonBar_MEP"');
    expect(htmlContent).toContain('id="ribbonBar_Site"');
    expect(htmlContent).toContain('id="ribbonBar_AIStudio"');
  });

  it('verifies Architecture tools and bindings exist', () => {
    expect(htmlContent).toContain('id="ribbonToolWall"');
    expect(htmlContent).toContain('onclick="app.setTool(\'wall\')"');
    expect(htmlContent).toContain('id="tool_column_arch"');
    expect(htmlContent).toContain('onclick="app.setTool(\'stair\')"');
    expect(htmlContent).toContain('onclick="app.setTool(\'room_tag\')"');
    expect(htmlContent).toContain('onclick="app.setTool(\'elevation_marker\')"');
    expect(htmlContent).toContain('onclick="app.openTitleBlockStudio()"');
  });

  it('verifies Structural tools and bindings exist', () => {
    expect(htmlContent).toContain('id="tool_column"');
    expect(htmlContent).toContain('id="tool_beam"');
    expect(htmlContent).toContain('id="tool_footing"');
    expect(htmlContent).toContain('id="tool_truss"');
    expect(htmlContent).toContain('onclick="app.openRebarStudio()"');
    expect(htmlContent).toContain('onclick="app.openStructuralScheduleModal(\'column\')"');
  });

  it('verifies MEP tools and bindings exist', () => {
    expect(htmlContent).toContain('id="tool_duct"');
    expect(htmlContent).toContain('id="tool_sprinkler"');
    expect(htmlContent).toContain('id="tool_pipe"');
    expect(htmlContent).toContain('onclick="app.setTool(\'panel_board\')"');
    expect(htmlContent).toContain('onclick="app.setTool(\'wiring_circuit\')"');
    expect(htmlContent).toContain('onclick="app.setTool(\'electrical_device\')"');
  });

  it('verifies Site tools and bindings exist', () => {
    expect(htmlContent).toContain('id="tool_tree"');
    expect(htmlContent).toContain('id="tool_plant"');
    expect(htmlContent).toContain('id="tool_lot_studio"');
    expect(htmlContent).toContain('onclick="app.setTool(\'sidewalk\')"');
    expect(htmlContent).toContain('onclick="app.setTool(\'north_symbol\')"');
    expect(htmlContent).toContain('onclick="app.setTool(\'bearing_schedule\')"');
  });

  it('verifies AI Studio tools and bindings exist', () => {
    expect(htmlContent).toContain('onclick="app.openAIStudio()"');
    expect(htmlContent).toContain('onclick="app.generateQuickFloorPlan(\'bungalow_3bed\')"');
    expect(htmlContent).toContain('onclick="app.autoDimensionFloorPlan()"');
    expect(htmlContent).toContain('onclick="app.openAIBlockVectorizer()"');
    expect(htmlContent).toContain('onclick="app.openAISettingsModal()"');
  });

  it('verifies condensed CSS applies to all 5 specialized tabs matching Home tab', () => {
    // Check multi-ribbon selector for button dimensions
    expect(cssContent).toContain('#ribbonBar_Architecture .ribbon-btn-small');
    expect(cssContent).toContain('#ribbonBar_Structural .ribbon-btn-small');
    expect(cssContent).toContain('#ribbonBar_MEP .ribbon-btn-small');
    expect(cssContent).toContain('#ribbonBar_Site .ribbon-btn-small');
    expect(cssContent).toContain('#ribbonBar_AIStudio .ribbon-btn-small');

    // 29px buttons
    expect(cssContent).toContain('width: 29px !important;');
    expect(cssContent).toContain('height: 29px !important;');

    // 24px SVGs
    expect(cssContent).toContain('width: 24px !important;');
    expect(cssContent).toContain('height: 24px !important;');

    // Hidden spans for icon-only display
    expect(cssContent).toContain('#ribbonBar_Architecture .ribbon-btn-small span');
    expect(cssContent).toContain('#ribbonBar_Structural .ribbon-btn-small span');
    expect(cssContent).toContain('#ribbonBar_MEP .ribbon-btn-small span');
    expect(cssContent).toContain('#ribbonBar_Site .ribbon-btn-small span');
    expect(cssContent).toContain('#ribbonBar_AIStudio .ribbon-btn-small span');

    // Multi-row 3-row grid flow
    expect(cssContent).toContain('#ribbonBar_Architecture .ribbon-stack-grid');
    expect(cssContent).toContain('grid-template-rows: repeat(3, 29px);');
    expect(cssContent).toContain('grid-auto-flow: column;');
  });
});
