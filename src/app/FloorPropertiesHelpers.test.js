import { describe, it, expect } from 'vitest';
import { CADApplication } from './CADApplication.js';

describe('Floor and Smart Fill Properties Helpers', () => {
  it('should generate valid pattern select HTML options with proper selected attribute', () => {
    const html = CADApplication.prototype.getFloorPatternSelectOptionsHtml('herringbone');

    expect(html).toContain('value="herringbone" selected');
    expect(html).toContain('value="plank_running"');
    expect(html).toContain('value="tile_grid"');
    expect(html).toContain('Wood Floors');
    expect(html).toContain('Tiles');
    expect(html).toContain('Concrete');
    expect(html).toContain('Pavers');
  });

  it('should generate valid texture select HTML options with custom options support', () => {
    const html = CADApplication.prototype.getFloorTextureSelectOptionsHtml('./textures/floors/walnut_dark.png');

    expect(html).toContain('walnut_dark.png');
    expect(html).toContain('selected');
    expect(html).toContain('Dark Walnut Wood');
    expect(html).toContain('marble_carrara.png');

    // Test custom uploaded texture
    const customHtml = CADApplication.prototype.getFloorTextureSelectOptionsHtml('data:image/png;base64,customdata');
    expect(customHtml).toContain('value="data:image/png;base64,customdata" selected');
    expect(customHtml).toContain('Custom / Uploaded Texture');
  });

  it('should generate valid color preset HTML options with custom fallback', () => {
    const presetHtml = CADApplication.prototype.getFloorColorPresetsSelectOptionsHtml('#d97706');

    expect(presetHtml).toContain('value="#d97706" selected');
    expect(presetHtml).toContain('Amber Oak');
    expect(presetHtml).toContain('value="custom"');

    // Test custom hex
    const customHtml = CADApplication.prototype.getFloorColorPresetsSelectOptionsHtml('#123456');
    expect(customHtml).toContain('value="custom" selected');
  });

  it('should render smart fill pattern picker with correct prefix to avoid duplicate DOM IDs', () => {
    const mockApp = {
      renderHatchPatternPickerHtml: (id, pat, cb, col) => '<div id="' + id + '">Hatch:' + pat + '</div>'
    };
    const mockHatch = {
      type: 'HATCH',
      pattern: 'ansi31',
      hatchColor: '#38bdf8',
      fillType: 'pattern',
      filled: true
    };

    const qpHtml = CADApplication.prototype.renderSmartFillPropertiesHTML.call(mockApp, mockHatch, 'qp_');
    expect(qpHtml).toContain('id="qp_SmartFillPicker"');

    const mainHtml = CADApplication.prototype.renderSmartFillPropertiesHTML.call(mockApp, mockHatch, 'prop_');
    expect(mainHtml).toContain('id="prop_SmartFillPicker"');
  });
});
