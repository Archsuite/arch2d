import { describe, it, expect } from 'vitest';
import { parseLengthInput, formatDimensionValue } from '../utils/UnitEngine.js';
import { LineEntity, DimensionEntity } from '../entities/Geometry.js';
import { Vec2 } from '../math/Vec2.js';

describe('UnitAwareDistanceInput - parseLengthInput with Active Units', () => {
  describe('Plain numbers matching active drawing unit', () => {
    it('interprets plain number 1000 in millimeters as 1000mm', () => {
      expect(parseLengthInput('1000', 'mm')).toBe(1000);
      expect(parseLengthInput('1000', 'metric_mm')).toBe(1000);
    });

    it('interprets plain number 1 in meters as 1000mm, and decimals like 0.10 as 100mm', () => {
      expect(parseLengthInput('1', 'm')).toBe(1000);
      expect(parseLengthInput('1.5', 'm')).toBe(1500);
      expect(parseLengthInput('0.25', 'meter')).toBe(250);
      expect(parseLengthInput('2.4', 'metric_m')).toBe(2400);
      expect(parseLengthInput('0.10', 'm')).toBe(100);
      expect(parseLengthInput('.10', 'm')).toBe(100);
      expect(parseLengthInput('0.1', 'm')).toBe(100);
      expect(parseLengthInput('.1', 'm')).toBe(100);
    });

    it('interprets plain number 100 in centimeters as 1000mm', () => {
      expect(parseLengthInput('100', 'cm')).toBe(1000);
      expect(parseLengthInput('15', 'centimeter')).toBe(150);
      expect(parseLengthInput('240', 'metric_cm')).toBe(2400);
    });

    it('interprets plain number 12 in inches as 304.8mm', () => {
      expect(parseLengthInput('12', 'in')).toBeCloseTo(304.8);
      expect(parseLengthInput('1', 'inch')).toBeCloseTo(25.4);
      expect(parseLengthInput('36', 'imperial_dec_in')).toBeCloseTo(914.4);
      expect(parseLengthInput('10', 'imperial_arch')).toBeCloseTo(254);
    });

    it('interprets plain number 1 in feet as 304.8mm', () => {
      expect(parseLengthInput('1', 'ft')).toBeCloseTo(304.8);
      expect(parseLengthInput('3', 'foot')).toBeCloseTo(914.4);
      expect(parseLengthInput('10', 'feet')).toBeCloseTo(3048);
      expect(parseLengthInput('2.5', 'imperial_dec_ft')).toBeCloseTo(762);
    });
  });

  describe('Explicit unit overrides take precedence over active unit', () => {
    it('parses explicit meters with and without leading zero when active unit is mm', () => {
      expect(parseLengthInput('1m', 'mm')).toBe(1000);
      expect(parseLengthInput('2.5m', 'mm')).toBe(2500);
      expect(parseLengthInput('0.10m', 'mm')).toBe(100);
      expect(parseLengthInput('.10m', 'mm')).toBe(100);
      expect(parseLengthInput('0.1m', 'mm')).toBe(100);
      expect(parseLengthInput('.1m', 'mm')).toBe(100);
    });

    it('parses explicit millimeters when active unit is meters', () => {
      expect(parseLengthInput('1000mm', 'm')).toBe(1000);
      expect(parseLengthInput('250mm', 'metric_m')).toBe(250);
    });

    it('parses explicit centimeters when active unit is meters or inches', () => {
      expect(parseLengthInput('50cm', 'm')).toBe(500);
      expect(parseLengthInput('100cm', 'in')).toBe(1000);
    });

    it('parses explicit architectural feet and inches regardless of active unit', () => {
      expect(parseLengthInput('3\'-6"', 'm')).toBeCloseTo(1066.8);
      expect(parseLengthInput('1\'', 'mm')).toBeCloseTo(304.8);
      expect(parseLengthInput('12"', 'm')).toBeCloseTo(304.8);
      expect(parseLengthInput('3\'-6 1/2"', 'cm')).toBeCloseTo(1079.5);
    });
  });

  describe('Fractions in active units', () => {
    it('scales unitless fraction by active unit', () => {
      expect(parseLengthInput('1/2', 'm')).toBe(500);
      expect(parseLengthInput('1/2', 'cm')).toBe(5);
      expect(parseLengthInput('1/2', 'mm')).toBe(0.5);
      expect(parseLengthInput('1/2', 'in')).toBeCloseTo(12.7);
    });
  });

  describe('Arithmetic expressions in active units', () => {
    it('evaluates addition in active units', () => {
      expect(parseLengthInput('1 + 0.5', 'm')).toBe(1500);
      expect(parseLengthInput('1000 + 500', 'mm')).toBe(1500);
    });

    it('evaluates subtraction in active units', () => {
      expect(parseLengthInput('2 - 0.5', 'm')).toBe(1500);
    });

    it('evaluates multiplication in active units', () => {
      expect(parseLengthInput('2 * 1.5', 'm')).toBe(3000);
      expect(parseLengthInput('4 * 250', 'mm')).toBe(1000);
    });
  });
});

describe('1:1 Model Geometry Invariant and Universal Switching', () => {
  it('preserves exact physical coordinates when drawn in m vs mm', () => {
    // User sets unit to mm and draws a line of 1000 distance
    const distMmInput = parseLengthInput('1000', 'mm');
    expect(distMmInput).toBe(1000);
    const lineMm = new LineEntity(new Vec2(0, 0), new Vec2(distMmInput, 0));

    // User sets unit to meters and draws a line of 1 distance
    const distMInput = parseLengthInput('1', 'm');
    expect(distMInput).toBe(1000);
    const lineM = new LineEntity(new Vec2(0, 0), new Vec2(distMInput, 0));

    // Both lines must have identical world geometry (1:1 scale strictly preserved)
    expect(lineMm.p1.x).toBe(0);
    expect(lineMm.p2.x).toBe(1000);
    expect(lineM.p1.x).toBe(0);
    expect(lineM.p2.x).toBe(1000);
    expect(lineMm.p1.dist(lineMm.p2)).toBe(1000);
    expect(lineM.p1.dist(lineM.p2)).toBe(1000);
  });

  it('switches dimensions dynamically without mutating entity coordinates', () => {
    const p1 = new Vec2(0, 0);
    const p2 = new Vec2(1000, 0);
    const dim = new DimensionEntity(p1, p2, 50, 'linear');
    dim.precision = 3;

    // In Millimeters (metric_mm)
    const tfMm = { globalDimUnitFormat: 'metric_mm', globalDimPrecision: 0 };
    expect(dim.formatMeasurement(1000, 0, tfMm)).toBe('1000');

    // Switched to Meters (metric_m) - 1m is equivalent of 1000mm
    const tfM = { globalDimUnitFormat: 'metric_m', globalDimPrecision: 3 };
    expect(dim.formatMeasurement(1000, 3, tfM)).toBe('1.000 m');

    // Switched to Centimeters (metric_cm) - 100cm is equivalent of 1000mm
    const tfCm = { globalDimUnitFormat: 'metric_cm', globalDimPrecision: 1 };
    expect(dim.formatMeasurement(1000, 1, tfCm)).toBe('100.0 cm');

    // Switched to Architectural (imperial_arch)
    // 1000mm = 39.3701" = 3'-3 3/8"
    const tfArch = { globalDimUnitFormat: 'imperial_arch', globalDimPrecision: 16 };
    expect(dim.formatMeasurement(1000, 16, tfArch)).toBe('3\'-3 3/8"');

    // Switched back to Millimeters (metric_mm)
    expect(dim.formatMeasurement(1000, 0, tfMm)).toBe('1000');

    // Geometry points are completely untouched
    expect(dim.p1.x).toBe(0);
    expect(dim.p1.y).toBe(0);
    expect(dim.p2.x).toBe(1000);
    expect(dim.p2.y).toBe(0);
  });
});
