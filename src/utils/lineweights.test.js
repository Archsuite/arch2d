import { describe, it, expect } from 'vitest';
import {
  STANDARD_LINEWEIGHTS,
  DXF_LINEWEIGHT_MAP,
  parseLineweight,
  lineweightToDxf,
  dxfToLineweight,
  formatLineweightLabel
} from './lineweights.js';

describe('Lineweight Utilities', () => {
  it('has 24 standard ISO lineweights', () => {
    expect(STANDARD_LINEWEIGHTS.length).toBe(24);
    expect(STANDARD_LINEWEIGHTS[0]).toBe(0.00);
    expect(STANDARD_LINEWEIGHTS[STANDARD_LINEWEIGHTS.length - 1]).toBe(2.11);
    expect(STANDARD_LINEWEIGHTS).toContain(0.25);
    expect(STANDARD_LINEWEIGHTS).toContain(0.50);
  });

  it('correctly parses lineweights from strings, numbers, and tokens', () => {
    expect(parseLineweight('ByLayer')).toBe('ByLayer');
    expect(parseLineweight('byblock')).toBe('ByBlock');
    expect(parseLineweight('Default')).toBe('Default');
    expect(parseLineweight('0.50 mm')).toBe(0.50);
    expect(parseLineweight('0.00')).toBe(0.00);
    expect(parseLineweight(0.35)).toBe(0.35);
    expect(parseLineweight(0)).toBe(0.00);
    expect(parseLineweight(50)).toBe(0.50); // DXF hundredths
    expect(parseLineweight(undefined, 0.25)).toBe(0.25);
  });

  it('correctly converts lineweight to DXF group 370 integer', () => {
    expect(lineweightToDxf('ByLayer')).toBe(-1);
    expect(lineweightToDxf('ByBlock')).toBe(-2);
    expect(lineweightToDxf('Default')).toBe(-3);
    expect(lineweightToDxf(0.00)).toBe(0);
    expect(lineweightToDxf('0.00 mm')).toBe(0);
    expect(lineweightToDxf(0.25)).toBe(25);
    expect(lineweightToDxf(0.50)).toBe(50);
    expect(lineweightToDxf(2.11)).toBe(211);
    expect(lineweightToDxf(50)).toBe(50);
    expect(lineweightToDxf(null)).toBe(-1);
  });

  it('correctly converts DXF group 370 integers to lineweights', () => {
    expect(dxfToLineweight(-1)).toBe('ByLayer');
    expect(dxfToLineweight(-2)).toBe('ByBlock');
    expect(dxfToLineweight(-3)).toBe('Default');
    expect(dxfToLineweight(0)).toBe(0.00);
    expect(dxfToLineweight(25)).toBe(0.25);
    expect(dxfToLineweight(50)).toBe(0.50);
    expect(dxfToLineweight(211)).toBe(2.11);
  });

  it('formats lineweight labels cleanly for UI', () => {
    expect(formatLineweightLabel('ByLayer')).toBe('ByLayer');
    expect(formatLineweightLabel('Default')).toBe('Default (0.25 mm)');
    expect(formatLineweightLabel(0.00)).toBe('0.00 mm (Hairline)');
    expect(formatLineweightLabel(0.25)).toBe('0.25 mm (Default)');
    expect(formatLineweightLabel(0.50)).toBe('0.50 mm');
  });
});
