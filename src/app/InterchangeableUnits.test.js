import { describe, it, expect } from 'vitest';
import { formatDimensionValue, parseLengthInput } from '../utils/UnitEngine.js';
import { DimensionEntity } from '../entities/Geometry.js';
import { Vec2 } from '../math/Vec2.js';

describe('Interchangeable Units - UnitEngine Formatting', () => {
  const testValMm = 1823; // Exact user test case value

  it('formats 1823mm in Decimal Millimeters (metric_mm)', () => {
    expect(formatDimensionValue(testValMm, 'metric_mm', 0)).toBe('1823');
    expect(formatDimensionValue(testValMm, 'metric_mm', 2)).toBe('1823.00');
  });

  it('formats 1823mm in Decimal Centimeters (metric_cm)', () => {
    expect(formatDimensionValue(testValMm, 'metric_cm', 1)).toBe('182.3 cm');
    expect(formatDimensionValue(testValMm, 'metric_cm', 2)).toBe('182.30 cm');
  });

  it('formats 1823mm in Decimal Meters (metric_m)', () => {
    expect(formatDimensionValue(testValMm, 'metric_m', 2)).toBe('1.82 m');
    expect(formatDimensionValue(testValMm, 'metric_m', 3)).toBe('1.823 m');
  });

  it('formats 1823mm in Architectural ft-in (imperial_arch)', () => {
    // 1823 / 25.4 = 71.77165 inches = 5' - 11.77165" -> rounded to 1/16" is 5'-11 3/4"
    expect(formatDimensionValue(testValMm, 'imperial_arch', 16)).toBe('5\'-11 3/4"');
    expect(formatDimensionValue(testValMm, 'imperial_arch', '1/16')).toBe('5\'-11 3/4"');
  });

  it('formats 1823mm in Fractional Inches (imperial_frac)', () => {
    expect(formatDimensionValue(testValMm, 'imperial_frac', 16)).toBe('71 3/4"');
  });

  it('formats 1823mm in Decimal Inches (imperial_dec_in)', () => {
    expect(formatDimensionValue(testValMm, 'imperial_dec_in', 2)).toBe('71.77"');
  });

  it('formats 1823mm in Decimal Feet (imperial_dec_ft)', () => {
    // 71.77165 / 12 = 5.98097 ft
    expect(formatDimensionValue(testValMm, 'imperial_dec_ft', 2)).toBe('5.98\'');
  });

  it('formats 1823mm in Engineering (imperial_eng)', () => {
    expect(formatDimensionValue(testValMm, 'imperial_eng', 2)).toBe('5\'-11.77"');
  });

  it('formats 1823mm in Dual formats (dual_metric_arch & dual_arch_metric)', () => {
    expect(formatDimensionValue(testValMm, 'dual_metric_arch', 0)).toBe('1823 [5\'-11 3/4"]');
    expect(formatDimensionValue(testValMm, 'dual_arch_metric', 0)).toBe('5\'-11 3/4" [1823]');
  });
});

describe('DimensionEntity - Universal Unit Switching & Custom Overrides', () => {
  it('follows global transform unitFormat when entity has no custom override', () => {
    const dim = new DimensionEntity(new Vec2(0, 0), new Vec2(1823, 0), 10, 'linear');
    dim.precision = 0;
    
    // Default / no override
    expect(dim._isCustomUnitOverride).toBeFalsy();

    // Global is metric_mm
    const tfMm = { globalDimUnitFormat: 'metric_mm' };
    expect(dim.formatMeasurement(1823, 0, tfMm)).toBe('1823');

    // Global switched to metric_m
    const tfM = { globalDimUnitFormat: 'metric_m' };
    expect(dim.formatMeasurement(1823, 3, tfM)).toBe('1.823 m');

    // Global switched to imperial_arch
    const tfArch = { globalDimUnitFormat: 'imperial_arch' };
    expect(dim.formatMeasurement(1823, 16, tfArch)).toBe('5\'-11 3/4"');
  });

  it('retains custom override format when _isCustomUnitOverride is true', () => {
    const dim = new DimensionEntity(new Vec2(0, 0), new Vec2(1823, 0), 10, 'linear');
    dim._isCustomUnitOverride = true;
    dim.unitFormat = 'imperial_arch';
    dim.precision = 16;

    // Global is set to metric_mm, but dim has override to imperial_arch
    const tfMm = { globalDimUnitFormat: 'metric_mm' };
    expect(dim.formatMeasurement(1823, 16, tfMm)).toBe('5\'-11 3/4"');

    // Remove custom override
    dim._isCustomUnitOverride = false;
    delete dim.unitFormat;
    expect(dim.formatMeasurement(1823, 0, tfMm)).toBe('1823');
  });

  it('preserves _isCustomUnitOverride and unitFormat across serialization', () => {
    const dim = new DimensionEntity(new Vec2(0, 0), new Vec2(1823, 0), 10, 'linear');
    dim._isCustomUnitOverride = true;
    dim.unitFormat = 'metric_cm';

    const serialized = dim.serialize();
    expect(serialized._isCustomUnitOverride).toBe(true);
    expect(serialized.unitFormat).toBe('metric_cm');

    const deserialized = DimensionEntity.deserialize(serialized);
    expect(deserialized._isCustomUnitOverride).toBe(true);
    expect(deserialized.unitFormat).toBe('metric_cm');
  });
});
