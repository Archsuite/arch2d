import { describe, it, expect } from 'vitest';
import {
  gcd,
  formatArchitecturalLength,
  formatFractionalInches,
  formatDimensionValue,
  parseLengthInput,
  parseScaleString
} from './UnitEngine.js';

describe('UnitEngine - gcd()', () => {
  it('calculates greatest common divisor correctly', () => {
    expect(gcd(4, 16)).toBe(4);
    expect(gcd(12, 16)).toBe(4);
    expect(gcd(6, 8)).toBe(2);
    expect(gcd(16, 16)).toBe(16);
    expect(gcd(0, 5)).toBe(5);
  });
});

describe('UnitEngine - formatArchitecturalLength()', () => {
  it('formats whole feet and inches accurately', () => {
    expect(formatArchitecturalLength(0)).toBe('0\'-0"');
    expect(formatArchitecturalLength(25.4)).toBe('0\'-1"');
    expect(formatArchitecturalLength(304.8)).toBe('1\'-0"');
    expect(formatArchitecturalLength(1066.8)).toBe('3\'-6"');
  });

  it('formats fractional inches with various precision denominators', () => {
    // 42.5 inches = 3'-6 1/2"
    expect(formatArchitecturalLength(1079.5, 16)).toBe('3\'-6 1/2"');
    // 0.5 inches = 0'-0 1/2"
    expect(formatArchitecturalLength(12.7, 16)).toBe('0\'-0 1/2"');
    // 42.125 inches (1/8") with 1/16 precision -> 3'-6 1/8"
    expect(formatArchitecturalLength(42.125 * 25.4, 16)).toBe('3\'-6 1/8"');
    // 42.0625 inches (1/16") with 1/16 precision -> 3'-6 1/16"
    expect(formatArchitecturalLength(42.0625 * 25.4, 16)).toBe('3\'-6 1/16"');
  });

  it('supports string denominators like "1/16"', () => {
    expect(formatArchitecturalLength(1079.5, '1/16')).toBe('3\'-6 1/2"');
    expect(formatArchitecturalLength(1079.5, '1/32')).toBe('3\'-6 1/2"');
  });

  it('handles negative values correctly', () => {
    expect(formatArchitecturalLength(-304.8)).toBe('-1\'-0"');
    expect(formatArchitecturalLength(-1079.5)).toBe('-3\'-6 1/2"');
  });
});

describe('UnitEngine - formatFractionalInches()', () => {
  it('formats standalone fractional inches correctly', () => {
    expect(formatFractionalInches(0)).toBe('0"');
    expect(formatFractionalInches(25.4)).toBe('1"');
    expect(formatFractionalInches(1079.5)).toBe('42 1/2"');
    expect(formatFractionalInches(12.7)).toBe('1/2"');
    expect(formatFractionalInches(-25.4)).toBe('-1"');
  });
});

describe('UnitEngine - formatDimensionValue()', () => {
  it('formats metric values correctly', () => {
    expect(formatDimensionValue(1234.567, 'metric_mm', 2)).toBe('1234.57');
    expect(formatDimensionValue(1234.567, 'metric_mm', 0)).toBe('1235');
    expect(formatDimensionValue(1234.5, 'metric_cm', 1)).toBe('123.5 cm');
    expect(formatDimensionValue(1250, 'metric_m', 3)).toBe('1.250 m');
  });

  it('formats imperial and architectural values correctly', () => {
    expect(formatDimensionValue(1079.5, 'imperial_arch', '1/16')).toBe('3\'-6 1/2"');
    expect(formatDimensionValue(1079.5, 'imperial_frac', '1/16')).toBe('42 1/2"');
    expect(formatDimensionValue(25.4, 'imperial_dec_in', 2)).toBe('1.00"');
    expect(formatDimensionValue(304.8, 'imperial_dec_ft', 2)).toBe('1.00\'');
    expect(formatDimensionValue(1079.5, 'imperial_eng', 2)).toBe('3\'-6.50"');
  });

  it('formats dual dimension values correctly', () => {
    expect(formatDimensionValue(1079.5, 'dual_metric_arch', 1)).toBe('1079.5 [3\'-6 1/2"]');
    expect(formatDimensionValue(1079.5, 'dual_arch_metric', 1)).toBe('3\'-6 1/2" [1079.5]');
  });
});

describe('UnitEngine - parseLengthInput()', () => {
  it('parses architectural feet and inches correctly', () => {
    expect(parseLengthInput('3\'6"')).toBeCloseTo(1066.8);
    expect(parseLengthInput('3\'-6"')).toBeCloseTo(1066.8);
    expect(parseLengthInput('3\'-6 1/2"')).toBeCloseTo(1079.5);
    expect(parseLengthInput('3\' 6 1/2"')).toBeCloseTo(1079.5);
    expect(parseLengthInput('3\'-6-1/2"')).toBeCloseTo(1079.5);
    expect(parseLengthInput('3\'')).toBeCloseTo(914.4);
    expect(parseLengthInput('3.5\'')).toBeCloseTo(1066.8);
    expect(parseLengthInput('-5\'-6"')).toBeCloseTo(-1676.4);
  });

  it('parses standalone inches and fractions correctly', () => {
    expect(parseLengthInput('42"')).toBeCloseTo(1066.8);
    expect(parseLengthInput('6 1/2"')).toBeCloseTo(165.1);
    expect(parseLengthInput('6-1/2"')).toBeCloseTo(165.1);
    expect(parseLengthInput('1/2"')).toBeCloseTo(12.7);
    expect(parseLengthInput('3/4"')).toBeCloseTo(19.05);
    expect(parseLengthInput('12.5"')).toBeCloseTo(317.5);
  });

  it('parses metric units correctly', () => {
    expect(parseLengthInput('500mm')).toBeCloseTo(500);
    expect(parseLengthInput('150cm')).toBeCloseTo(1500);
    expect(parseLengthInput('1.5m')).toBeCloseTo(1500);
  });

  it('parses plain numbers according to defaultUnit', () => {
    expect(parseLengthInput('500', 'mm')).toBeCloseTo(500);
    expect(parseLengthInput('10', 'in')).toBeCloseTo(254);
    expect(parseLengthInput('2', 'ft')).toBeCloseTo(609.6);
  });

  it('evaluates safe arithmetic expressions', () => {
    expect(parseLengthInput('10\' + 6"')).toBeCloseTo(3200.4);
    expect(parseLengthInput('1200 + 350')).toBeCloseTo(1550);
    expect(parseLengthInput('10\' - 2\'')).toBeCloseTo(2438.4);
    expect(parseLengthInput('4 * 250')).toBeCloseTo(1000);
    expect(parseLengthInput('4 * 1\'-6"')).toBeCloseTo(1828.8);
    expect(parseLengthInput('2400 / 2')).toBeCloseTo(1200);
  });

  it('returns null on invalid inputs', () => {
    expect(parseLengthInput('')).toBeNull();
    expect(parseLengthInput(null)).toBeNull();
    expect(parseLengthInput('invalid_string')).toBeNull();
  });
});

describe('UnitEngine - parseScaleString()', () => {
  it('parses architectural scale representations', () => {
    expect(parseScaleString('1/4" = 1\'-0"')).toBeCloseTo(0.25 / 12);
    expect(parseScaleString('1/8" = 1\'-0"')).toBeCloseTo(0.125 / 12);
    expect(parseScaleString('3/16" = 1\'-0"')).toBeCloseTo(0.1875 / 12);
    expect(parseScaleString('1-1/2" = 1\'-0"')).toBeCloseTo(1.5 / 12);
    expect(parseScaleString('3" = 1\'-0"')).toBeCloseTo(3 / 12);
  });

  it('parses ratio scales and keywords', () => {
    expect(parseScaleString('1:100')).toBeCloseTo(0.01);
    expect(parseScaleString('1:50')).toBeCloseTo(0.02);
    expect(parseScaleString('1/50')).toBeCloseTo(0.02);
    expect(parseScaleString('fit')).toBe('fit');
  });

  it('parses presets dictionary if provided', () => {
    const presets = {
      '1/4" = 1\'-0"': { scale: 48 },
      '1:50': { scale: 50 }
    };
    expect(parseScaleString('1/4" = 1\'-0"', presets)).toBeCloseTo(1 / 48);
    expect(parseScaleString('1:50', presets)).toBeCloseTo(1 / 50);
  });
});
