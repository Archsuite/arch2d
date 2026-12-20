import { describe, it, expect } from 'vitest';
import { PatEngine, hatchRegistry } from './PatEngine.js';
import { Vec2 } from '../math/Vec2.js';

describe('PatEngine .PAT Specification Tests', () => {
  it('correctly parses raw .PAT pattern definitions', () => {
    const rawPat = `
; Sample comment line
*TEST_BRICK, Stretcher Brick 200x65
0, 0,0, 0,65, 200,-10
90, 0,0, 65,100, 65,-65
    `;

    const parsed = PatEngine.parsePat(rawPat);
    expect(parsed.has('TEST_BRICK')).toBe(true);

    const pat = parsed.get('TEST_BRICK');
    expect(pat.name).toBe('TEST_BRICK');
    expect(pat.description).toBe('Stretcher Brick 200x65');
    expect(pat.lineFamilies.length).toBe(2);

    // Line 1: Horizontal bed joint
    expect(pat.lineFamilies[0].angle).toBe(0);
    expect(pat.lineFamilies[0].origin).toEqual({ x: 0, y: 0 });
    expect(pat.lineFamilies[0].delta).toEqual({ x: 0, y: 65 });
    expect(pat.lineFamilies[0].dashes).toEqual([200, -10]);

    // Line 2: Vertical head joint with stagger
    expect(pat.lineFamilies[1].angle).toBe(90);
    expect(pat.lineFamilies[1].delta).toEqual({ x: 65, y: 100 });
    expect(pat.lineFamilies[1].dashes).toEqual([65, -65]);
  });

  it('initializes standard AutoCAD patterns in hatchRegistry', () => {
    expect(hatchRegistry.has('ansi31')).toBe(true);
    expect(hatchRegistry.has('ansi32')).toBe(true);
    expect(hatchRegistry.has('ar-b816')).toBe(true);
    expect(hatchRegistry.has('ar-conc')).toBe(true);
    expect(hatchRegistry.has('ar-sand')).toBe(true);
    expect(hatchRegistry.has('herringbone')).toBe(true);
    expect(hatchRegistry.has('earth')).toBe(true);

    const ansi31 = hatchRegistry.get('ansi31');
    expect(ansi31.name).toBe('ANSI31');
    expect(ansi31.lineFamilies[0].angle).toBe(45);
  });

  it('imports custom .PAT files and adds them to Custom category', () => {
    const customPat = `
*CUSTOM_HERRING, Custom Firm 45deg Herringbone
45, 0,0, 0,150, 300,-0
135, 0,0, 150,150, 150,-150
    `;

    const count = hatchRegistry.importPatString(customPat);
    expect(count).toBe(1);
    expect(hatchRegistry.has('custom_herring')).toBe(true);

    const custom = hatchRegistry.get('custom_herring');
    expect(custom.name).toBe('CUSTOM_HERRING');
    expect(custom.lineFamilies.length).toBe(2);

    const cats = hatchRegistry.getCategories();
    const customCat = cats.find(c => c.id === 'custom');
    expect(customCat.patternIds).toContain('custom_herring');
  });

  it('generates SVG preview thumbnail for dropdown UI', () => {
    const svg = hatchRegistry.getThumbnailSvg('ansi31', '#38bdf8', 48);
    expect(svg).toContain('<svg');
    expect(svg).toContain('stroke="#38bdf8"');
    expect(svg).toContain('<line');
  });

  it('renders pattern lines without error on mock canvas context', () => {
    const mockCtx = {
      save: () => {},
      restore: () => {},
      beginPath: () => {},
      clip: () => {},
      setLineDash: () => {},
      moveTo: () => {},
      lineTo: () => {},
      arc: () => {},
      stroke: () => {},
      strokeStyle: '',
      lineWidth: 1,
      globalAlpha: 1
    };

    const mockTransform = {
      scale: 1.0,
      worldToScreen: (v) => ({ x: v.x * 2, y: v.y * 2 })
    };

    const bounds = {
      min: new Vec2(0, 0),
      max: new Vec2(1000, 1000)
    };

    expect(() => {
      hatchRegistry.renderPattern(mockCtx, mockTransform, () => {}, bounds, {
        pattern: 'ar-b816',
        hatchScale: 1.0,
        hatchAngle: 0,
        hatchColor: '#38bdf8',
        fillOpacity: 0.5
      });
    }).not.toThrow();
  });
});
