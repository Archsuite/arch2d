/**
 * lineweights.js
 * 
 * Centralized ISO 128 / AutoCAD lineweight standards and DXF conversion utilities.
 * AutoCAD DXF stores lineweights as group code 370 integers:
 *   -1: ByLayer
 *   -2: ByBlock
 *   -3: Default (0.25 mm)
 *   >= 0: Integer hundredths of a millimeter (e.g. 25 = 0.25 mm, 50 = 0.50 mm, 211 = 2.11 mm)
 */

export const STANDARD_LINEWEIGHTS = [
  0.00, 0.05, 0.09, 0.13, 0.15, 0.18, 0.20, 0.25,
  0.30, 0.35, 0.40, 0.50, 0.53, 0.60, 0.70, 0.80,
  0.90, 1.00, 1.06, 1.20, 1.40, 1.58, 2.00, 2.11
];

export const DXF_LINEWEIGHT_MAP = {
  [-1]: 'ByLayer',
  [-2]: 'ByBlock',
  [-3]: 'Default'
};

/**
 * Parses any lineweight representation (string, number, DXF hundredths, special token)
 * into either a normalized number in mm, or a special token ('ByLayer', 'ByBlock', 'Default').
 */
export function parseLineweight(val, defaultVal = 0.25) {
  if (val === undefined || val === null || val === '') return defaultVal;

  if (typeof val === 'string') {
    const s = val.trim();
    const lower = s.toLowerCase();
    if (lower === 'bylayer') return 'ByLayer';
    if (lower === 'byblock') return 'ByBlock';
    if (lower === 'default') return 'Default';
    // Remove trailing 'mm' or other units if present
    const cleanNum = parseFloat(s.replace(/mm/i, '').trim());
    if (!isNaN(cleanNum)) {
      return cleanNum > 3 ? cleanNum / 100 : Math.max(0, cleanNum);
    }
    return defaultVal;
  }

  if (typeof val === 'number') {
    if (isNaN(val)) return defaultVal;
    if (val === -1) return 'ByLayer';
    if (val === -2) return 'ByBlock';
    if (val === -3) return 'Default';
    return val > 3 ? val / 100 : Math.max(0, val);
  }

  return defaultVal;
}

/**
 * Converts a lineweight value (in mm, or token 'ByLayer'/'ByBlock'/'Default')
 * into AutoCAD DXF group code 370 integer hundredths-of-mm.
 */
export function lineweightToDxf(val) {
  if (val === undefined || val === null) return -1; // Default to ByLayer for DXF entities

  if (typeof val === 'string') {
    const lower = val.trim().toLowerCase();
    if (lower === 'bylayer') return -1;
    if (lower === 'byblock') return -2;
    if (lower === 'default') return -3;
    const num = parseFloat(val.replace(/mm/i, '').trim());
    if (isNaN(num)) return -1;
    val = num;
  }

  if (typeof val === 'number') {
    if (isNaN(val)) return -1;
    if (val === -1) return -1;
    if (val === -2) return -2;
    if (val === -3) return -3;
    if (val === 0) return 0;
    // If already in hundredths (e.g. 25, 50, 100)
    if (val > 3) return Math.round(val);
    return Math.round(val * 100);
  }

  return -1;
}

/**
 * Converts an AutoCAD DXF group code 370 integer value into millimeters or special token.
 */
export function dxfToLineweight(dxfVal) {
  const intVal = parseInt(dxfVal, 10);
  if (isNaN(intVal)) return 'ByLayer';
  if (intVal === -1) return 'ByLayer';
  if (intVal === -2) return 'ByBlock';
  if (intVal === -3) return 'Default';
  if (intVal >= 0) return intVal / 100;
  return 'ByLayer';
}

/**
 * Formats a lineweight value for human-readable display in UI dropdowns and properties.
 */
export function formatLineweightLabel(lw) {
  if (lw === 'ByLayer' || lw === 'bylayer') return 'ByLayer';
  if (lw === 'ByBlock' || lw === 'byblock') return 'ByBlock';
  if (lw === 'Default' || lw === 'default') return 'Default (0.25 mm)';

  const parsed = parseLineweight(lw, null);
  if (typeof parsed === 'number') {
    if (parsed === 0) return '0.00 mm (Hairline)';
    if (Math.abs(parsed - 0.25) < 0.001) return '0.25 mm (Default)';
    return `${parsed.toFixed(2)} mm`;
  }
  return String(lw);
}
