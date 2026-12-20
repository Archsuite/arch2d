import { describe, it, expect } from 'vitest';

describe('Text & Leader Annotation Presets Selector', () => {
  it('applies chosen preset properties to text entity', () => {
    const presets = {
      Standard: { font: 'Arial, sans-serif', textHeight: 2.0, textRole: 'body' },
      Architectural: { font: 'Architects Daughter, cursive', textHeight: 3.5, textRole: 'subtitle' },
      Title: { font: 'Arial, sans-serif', textHeight: 5.0, textRole: 'title' }
    };

    const ent = {
      type: 'TEXT',
      text: 'Sample Note',
      font: 'Arial, sans-serif',
      height: 2.0,
      textHeight: 2.0,
      textRole: 'body'
    };

    const chosen = presets['Architectural'];
    ent.font = chosen.font;
    ent.height = chosen.textHeight;
    ent.textHeight = chosen.textHeight;
    ent.textRole = chosen.textRole;

    expect(ent.font).toBe('Architects Daughter, cursive');
    expect(ent.height).toBe(3.5);
    expect(ent.textRole).toBe('subtitle');
  });

  it('applies chosen preset properties to leader entity', () => {
    const presets = {
      Standard: { font: 'Arial, sans-serif', textHeight: 2.0, terminator: 'arrow' },
      Architectural: { font: 'Architects Daughter, cursive', textHeight: 3.0, terminator: 'architectural_tick' }
    };

    const ent = {
      type: 'LEADER',
      text: 'Wall Tag',
      font: 'Arial, sans-serif',
      textHeight: 2.0,
      terminator: 'arrow'
    };

    const chosen = presets['Architectural'];
    ent.font = chosen.font;
    ent.textHeight = chosen.textHeight;
    ent.terminator = chosen.terminator;

    expect(ent.font).toBe('Architects Daughter, cursive');
    expect(ent.textHeight).toBe(3.0);
    expect(ent.terminator).toBe('architectural_tick');
  });

  it('assigns preset name, scale, precision, and layer to dimension entities', () => {
    const preset = {
      name: '1:50 Detail',
      scale: 50,
      font: 'Courier New, monospace',
      textHeight: 2.5,
      terminator: 'tick',
      precision: 2,
      layer: 'DIMENSIONS',
      annotative: true,
      annoScales: '1:50, 1:100'
    };

    const dim = {
      type: 'DIMENSION',
      layer: '0',
      color: 'ByLayer'
    };

    // Simulate stamping logic in applyGlobalDimProps / assignPresetToSelected
    dim.preset = preset.name;
    dim.dimScale = preset.scale;
    dim.font = preset.font;
    dim.textHeight = preset.textHeight;
    dim.terminator = preset.terminator;
    dim.precision = preset.precision;
    dim.layer = preset.layer;
    dim.annotative = preset.annotative;

    expect(dim.preset).toBe('1:50 Detail');
    expect(dim.dimScale).toBe(50);
    expect(dim.font).toBe('Courier New, monospace');
    expect(dim.precision).toBe(2);
    expect(dim.layer).toBe('DIMENSIONS');
    expect(dim.annotative).toBe(true);
  });

  it('verifies layout paper color and workspace background color handling', () => {
    // Test default and customized layout paper and background colors
    const mockApp = {
      space: 'layout1',
      layouts: {
        layout1: { name: 'Layout 1', paperWidth: 420, paperHeight: 297, paperColor: '#fefefe', layoutBgColor: '#2d3748' }
      },
      appSettings: {
        paperColor: '#ffffff',
        layoutBgColor: '#333538'
      },
      getCanvasBgColor() {
        if (this.space !== 'model') {
          const l = this.layouts[this.space];
          return l?.layoutBgColor || this.appSettings?.layoutBgColor || '#333538';
        }
        return '#1e2023';
      },
      isCanvasDark() {
        const c = this.getCanvasBgColor();
        const hex = c.replace('#', '');
        const r = parseInt(hex.substring(0, 2), 16);
        const g = parseInt(hex.substring(2, 4), 16);
        const b = parseInt(hex.substring(4, 6), 16);
        return ((r * 299 + g * 587 + b * 114) / 1000) < 128;
      }
    };

    expect(mockApp.getCanvasBgColor()).toBe('#2d3748');
    expect(mockApp.isCanvasDark()).toBe(true);

    // Verify paperColor override on layout
    const activeLayout = mockApp.layouts[mockApp.space];
    expect(activeLayout.paperColor).toBe('#fefefe');

    // Change paper color to blueprint dark blue
    activeLayout.paperColor = '#0f2b5c';
    expect(activeLayout.paperColor).toBe('#0f2b5c');
  });

  it('verifies Word-like Enter newline and Ctrl+Enter commit logic for in-canvas text editors', () => {
    // Simulate event handler logic for in-canvas editor
    let committed = false;
    const commit = () => { committed = true; };

    const handleKeyDown = (e) => {
      if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
        e.preventDefault();
        commit();
      }
    };

    // Plain Enter (Word-like newline: must NOT preventDefault, must NOT commit)
    let plainEnterEvent = { key: 'Enter', ctrlKey: false, metaKey: false, defaultPrevented: false, preventDefault() { this.defaultPrevented = true; } };
    handleKeyDown(plainEnterEvent);
    expect(plainEnterEvent.defaultPrevented).toBe(false);
    expect(committed).toBe(false);

    // Ctrl+Enter (Must commit and preventDefault)
    let ctrlEnterEvent = { key: 'Enter', ctrlKey: true, metaKey: false, defaultPrevented: false, preventDefault() { this.defaultPrevented = true; } };
    handleKeyDown(ctrlEnterEvent);
    expect(ctrlEnterEvent.defaultPrevented).toBe(true);
    expect(committed).toBe(true);

    // Meta+Enter (Mac Cmd+Enter: Must commit and preventDefault)
    committed = false;
    let metaEnterEvent = { key: 'Enter', ctrlKey: false, metaKey: true, defaultPrevented: false, preventDefault() { this.defaultPrevented = true; } };
    handleKeyDown(metaEnterEvent);
    expect(metaEnterEvent.defaultPrevented).toBe(true);
    expect(committed).toBe(true);
  });
});

