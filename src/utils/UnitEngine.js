/**
 * Plinth CAD - Architectural Imperial/Metric Unit Engine
 * Handles precision conversion, formatting, and string parsing for model and paper spaces.
 */

export function gcd(a, b) {
  a = Math.abs(Math.round(a));
  b = Math.abs(Math.round(b));
  while (b) {
    const t = b;
    b = a % b;
    a = t;
  }
  return a || 1;
}

/**
 * Formats a millimeter value into Architectural Feet & Fractional Inches (e.g., 3'-6 1/2", 0'-1", 1'-0")
 * @param {number} distMm - Distance in drawing millimeters
 * @param {number|string} precisionDenominator - Denominator for fraction rounding (2, 4, 8, 16, 32, 64)
 * @returns {string} Formatted architectural string
 */
export function formatArchitecturalLength(distMm, precisionDenominator = 16) {
  if (typeof distMm !== 'number' || isNaN(distMm)) return '0\'-0"';
  const isNegative = distMm < 0;
  const absMm = Math.abs(distMm);
  const totalInches = absMm / 25.4;

  let denom = 16;
  if (typeof precisionDenominator === 'string' && precisionDenominator.includes('/')) {
    const p = parseInt(precisionDenominator.split('/')[1]);
    if (!isNaN(p) && p > 0) denom = p;
  } else {
    const p = parseInt(precisionDenominator);
    if (!isNaN(p) && p > 0) denom = p;
  }
  const validDenoms = [1, 2, 4, 8, 16, 32, 64];
  if (!validDenoms.includes(denom)) denom = 16;

  const totalUnits = Math.round(totalInches * denom);
  const wholeInches = Math.floor(totalUnits / denom);
  const remUnits = totalUnits % denom;

  const feet = Math.floor(wholeInches / 12);
  const inches = wholeInches % 12;

  let fracStr = '';
  if (remUnits > 0) {
    const g = gcd(remUnits, denom);
    const num = remUnits / g;
    const den = denom / g;
    fracStr = `${num}/${den}`;
  }

  let result = `${feet}'-`;
  if (inches > 0 && fracStr) {
    result += `${inches} ${fracStr}"`;
  } else if (inches > 0) {
    result += `${inches}"`;
  } else if (fracStr) {
    result += `0 ${fracStr}"`;
  } else {
    result += `0"`;
  }

  return (isNegative ? '-' : '') + result;
}

/**
 * Formats a millimeter value into Fractional Inches (e.g., 42 1/2", 1", 39 3/8")
 * @param {number} distMm - Distance in drawing millimeters
 * @param {number|string} precisionDenominator - Denominator for fraction rounding
 * @returns {string} Formatted fractional inches string
 */
export function formatFractionalInches(distMm, precisionDenominator = 16) {
  if (typeof distMm !== 'number' || isNaN(distMm)) return '0"';
  const isNegative = distMm < 0;
  const absMm = Math.abs(distMm);
  const totalInches = absMm / 25.4;

  let denom = 16;
  if (typeof precisionDenominator === 'string' && precisionDenominator.includes('/')) {
    const p = parseInt(precisionDenominator.split('/')[1]);
    if (!isNaN(p) && p > 0) denom = p;
  } else {
    const p = parseInt(precisionDenominator);
    if (!isNaN(p) && p > 0) denom = p;
  }
  const validDenoms = [1, 2, 4, 8, 16, 32, 64];
  if (!validDenoms.includes(denom)) denom = 16;

  const totalUnits = Math.round(totalInches * denom);
  const wholeInches = Math.floor(totalUnits / denom);
  const remUnits = totalUnits % denom;

  let fracStr = '';
  if (remUnits > 0) {
    const g = gcd(remUnits, denom);
    const num = remUnits / g;
    const den = denom / g;
    fracStr = `${num}/${den}`;
  }

  let result = '';
  if (wholeInches > 0 && fracStr) {
    result = `${wholeInches} ${fracStr}"`;
  } else if (wholeInches > 0) {
    result = `${wholeInches}"`;
  } else if (fracStr) {
    result = `${fracStr}"`;
  } else {
    result = `0"`;
  }

  return (isNegative ? '-' : '') + result;
}

/**
 * Universal dimension formatter supporting metric, imperial, engineering, and dual formats.
 * @param {number} measMm - Measurement in millimeters
 * @param {string} unitFormat - Formatting mode (metric_mm, imperial_arch, dual_metric_arch, etc.)
 * @param {number|string} precision - Precision digits or fractional denominator
 * @returns {string} Formatted dimension text
 */
export function formatDimensionValue(measMm, unitFormat = 'metric_mm', precision = 2) {
  if (typeof measMm !== 'number' || isNaN(measMm)) return '0';

  let fracDenom = 16;
  let decPlaces = 2;

  if (typeof precision === 'string' && precision.includes('/')) {
    const parts = precision.split('/');
    const d = parseInt(parts[1]);
    if (!isNaN(d) && d > 0) fracDenom = d;
    decPlaces = 2;
  } else {
    const p = parseInt(precision);
    decPlaces = (!isNaN(p) && p >= 0 && p <= 8) ? p : 2;
    const denomMap = { 0: 1, 1: 2, 2: 4, 3: 8, 4: 16, 5: 32, 6: 64 };
    if (denomMap[p] !== undefined) fracDenom = denomMap[p];
  }

  const fmt = unitFormat ? unitFormat.toLowerCase() : 'metric_mm';
  if (fmt.startsWith('dual') && !(typeof precision === 'string' && precision.includes('/'))) {
    fracDenom = 16;
  }

  switch (fmt) {
    case 'imperial_arch':
    case 'architectural':
    case 'arch':
      return formatArchitecturalLength(measMm, fracDenom);

    case 'imperial_frac':
    case 'fractional':
      return formatFractionalInches(measMm, fracDenom);

    case 'imperial_dec_in':
    case 'decimal_inches':
    case 'in':
      return `${(measMm / 25.4).toFixed(decPlaces)}"`;

    case 'imperial_dec_ft':
    case 'decimal_feet':
    case 'ft':
      return `${(measMm / 304.8).toFixed(decPlaces)}'`;

    case 'imperial_eng':
    case 'engineering': {
      const totalInches = measMm / 25.4;
      const isNeg = totalInches < 0;
      const absIn = Math.abs(totalInches);
      const ft = Math.floor(absIn / 12);
      const remIn = absIn - ft * 12;
      return `${isNeg ? '-' : ''}${ft}'-${remIn.toFixed(decPlaces)}"`;
    }

    case 'metric_m':
    case 'meter':
    case 'm':
      return `${(measMm / 1000).toFixed(decPlaces > 0 ? decPlaces : 3)} m`;

    case 'metric_cm':
    case 'centimeter':
    case 'cm':
      return `${(measMm / 10).toFixed(decPlaces > 0 ? decPlaces : 1)} cm`;

    case 'dual_metric_arch': {
      const metricStr = measMm.toFixed(decPlaces);
      const archStr = formatArchitecturalLength(measMm, fracDenom);
      return `${metricStr} [${archStr}]`;
    }

    case 'dual_arch_metric': {
      const archStr = formatArchitecturalLength(measMm, fracDenom);
      const metricStr = measMm.toFixed(decPlaces);
      return `${archStr} [${metricStr}]`;
    }

    case 'metric_mm':
    case 'metric':
    case 'mm':
    default:
      return measMm.toFixed(decPlaces);
  }
}

/**
 * Universal dynamic distance / length input parser.
 * Converts feet, inches, fractions, and metric syntax to drawing millimeters.
 * @param {string|number} val - Raw input string or number
 * @param {string} defaultUnit - Default unit if unqualified ('mm', 'in', 'ft')
 * @returns {number|null} Parsed length in millimeters or null if invalid
 */
function parseSingleLength(s, defaultUnit = 'mm') {
  if (typeof s !== 'string') return null;
  s = s.trim();
  if (!s) return null;

  // Check for metric suffix (e.g. 1.5m, .10m, 150cm, 500mm)
  const metricM = s.match(/^([+-]?(?:\d+(?:\.\d*)?|\.\d+))\s*m$/i);
  if (metricM) return parseFloat(metricM[1]) * 1000;
  const metricCm = s.match(/^([+-]?(?:\d+(?:\.\d*)?|\.\d+))\s*cm$/i);
  if (metricCm) return parseFloat(metricCm[1]) * 10;
  const metricMm = s.match(/^([+-]?(?:\d+(?:\.\d*)?|\.\d+))\s*mm$/i);
  if (metricMm) return parseFloat(metricMm[1]);

  // Check for architectural feet & inches: e.g. 3'6", 3'-6", 3'-6 1/2", 3' 6 1/2", 3'-6-1/2", 3', 3.5', .5'
  const ftInRegex = /^([+-]?(?:\d+(?:\.\d*)?|\.\d+))\s*(?:'|ft)\s*[- ]?\s*(?:((?:\d+(?:\.\d*)?|\.\d+))(?:[- ]+(\d+)\/(\d+))?|(\d+)\/(\d+))?\s*"?$/i;
  const ftMatch = s.match(ftInRegex);
  if (ftMatch) {
    const isNeg = s.startsWith('-');
    const ft = Math.abs(parseFloat(ftMatch[1])) || 0;
    let inVal = 0;
    if (ftMatch[2] !== undefined) {
      inVal += parseFloat(ftMatch[2]) || 0;
      if (ftMatch[3] !== undefined && ftMatch[4] !== undefined) {
        const num = parseFloat(ftMatch[3]);
        const den = parseFloat(ftMatch[4]);
        if (den > 0) inVal += num / den;
      }
    } else if (ftMatch[5] !== undefined && ftMatch[6] !== undefined) {
      const num = parseFloat(ftMatch[5]);
      const den = parseFloat(ftMatch[6]);
      if (den > 0) inVal += num / den;
    }
    const totalInches = ft * 12 + inVal;
    const mm = totalInches * 25.4;
    return isNeg ? -mm : mm;
  }

  // Check for standalone inches with fractions or decimal inches: e.g. 42", 6 1/2", 6-1/2", 1/2", .5"
  const inFracRegex = /^([+-]?)(?:((?:\d+(?:\.\d*)?|\.\d+))[- ]+(\d+)\/(\d+)|(\d+)\/(\d+)|((?:\d+(?:\.\d*)?|\.\d+)))\s*(?:"|in)?$/i;
  const inMatch = s.match(inFracRegex);
  if (inMatch && (s.includes('"') || s.toLowerCase().includes('in') || s.includes('/'))) {
    const isNeg = inMatch[1] === '-';
    let inVal = 0;
    if (inMatch[2] !== undefined && inMatch[3] !== undefined && inMatch[4] !== undefined) {
      inVal = parseFloat(inMatch[2]) + (parseFloat(inMatch[3]) / parseFloat(inMatch[4]));
    } else if (inMatch[5] !== undefined && inMatch[6] !== undefined) {
      inVal = parseFloat(inMatch[5]) / parseFloat(inMatch[6]);
    } else if (inMatch[7] !== undefined) {
      inVal = parseFloat(inMatch[7]);
    }

    const u = (defaultUnit || 'mm').toLowerCase();
    const hasExplicitInch = s.includes('"') || s.toLowerCase().includes('in');
    if (hasExplicitInch) {
      const mm = inVal * 25.4;
      return isNeg ? -mm : mm;
    }

    let scale = 25.4;
    if (u === 'm' || u === 'meter' || u === 'meters' || u === 'metric_m') {
      scale = 1000;
    } else if (u === 'cm' || u === 'centimeter' || u === 'centimeters' || u === 'metric_cm') {
      scale = 10;
    } else if (u === 'mm' || u === 'millimeter' || u === 'millimeters' || u === 'metric_mm' || u === 'dual_metric_arch') {
      scale = 1;
    } else if (u === 'ft' || u === 'feet' || u === 'foot' || u === 'imperial_dec_ft') {
      scale = 304.8;
    }
    const mm = inVal * scale;
    return isNeg ? -mm : mm;
  }

  // Check plain number (must match entire string)
  if (/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(s)) {
    const plainNum = parseFloat(s);
    if (!isNaN(plainNum)) {
      const u = (defaultUnit || 'mm').toLowerCase();
      if (u === 'm' || u === 'meter' || u === 'meters' || u === 'metric_m') return plainNum * 1000;
      if (u === 'cm' || u === 'centimeter' || u === 'centimeters' || u === 'metric_cm') return plainNum * 10;
      if (u === 'in' || u === 'inch' || u === 'inches' || u === 'imperial_dec_in' || u === 'imperial_arch' || u === 'imperial_frac' || u === 'imperial_eng' || u === 'dual_arch_metric') return plainNum * 25.4;
      if (u === 'ft' || u === 'feet' || u === 'foot' || u === 'imperial_dec_ft') return plainNum * 304.8;
      return plainNum;
    }
  }

  return null;
}

export function parseLengthInput(val, defaultUnit = 'mm') {
  if (typeof val === 'number') return isNaN(val) ? null : val;
  if (!val || typeof val !== 'string') return null;
  const s = val.trim();
  if (!s) return null;

  // 1. Direct single length parsing
  const single = parseSingleLength(s, defaultUnit);
  if (single !== null) return single;

  // 2. Addition '+'
  if (s.includes('+')) {
    const parts = s.split('+');
    let sum = 0;
    for (const p of parts) {
      const v = parseLengthInput(p.trim(), defaultUnit);
      if (v === null) return null;
      sum += v;
    }
    return sum;
  }

  // 3. Subtraction ' - ' (explicit spacing required to preserve 3'-6" and 1-1/2")
  if (s.includes(' - ')) {
    const parts = s.split(' - ');
    let result = parseLengthInput(parts[0].trim(), defaultUnit);
    if (result === null) return null;
    for (let i = 1; i < parts.length; i++) {
      const v = parseLengthInput(parts[i].trim(), defaultUnit);
      if (v === null) return null;
      result -= v;
    }
    return result;
  }

  // 4. Multiplication '*'
  if (s.includes('*')) {
    const parts = s.split('*');
    let hasExplicitUnit = false;
    for (const p of parts) {
      const trimmed = p.trim();
      if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(trimmed)) {
        hasExplicitUnit = true;
        break;
      }
    }

    if (!hasExplicitUnit) {
      let product = 1;
      for (const p of parts) {
        const n = parseFloat(p.trim());
        if (isNaN(n)) return null;
        product *= n;
      }
      return parseSingleLength(product.toString(), defaultUnit);
    } else {
      let result = 1;
      for (const p of parts) {
        const trimmed = p.trim();
        if (/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(trimmed)) {
          result *= parseFloat(trimmed);
        } else {
          const v = parseLengthInput(trimmed, defaultUnit);
          if (v === null) return null;
          result *= v;
        }
      }
      return result;
    }
  }

  // 5. Division '/' (with whitespace to avoid fraction ambiguity)
  if (/\s+\/\s+/.test(s)) {
    const parts = s.split(/\s+\/\s+/);
    let result = parseLengthInput(parts[0].trim(), defaultUnit);
    if (result === null) return null;
    for (let i = 1; i < parts.length; i++) {
      const divisor = parseFloat(parts[i].trim());
      if (isNaN(divisor) || divisor === 0) return null;
      result /= divisor;
    }
    return result;
  }

  return null;
}

/**
 * Parses scale strings into numeric scale ratios (e.g. 1/4" = 1'-0" -> 1/48, 1:100 -> 0.01)
 * @param {string|number} scaleStr - Scale specification
 * @param {Object} [presets] - Optional annotation presets dictionary
 * @returns {number|string} Calculated scale factor or 'fit'
 */
export function parseScaleString(scaleStr, presets = null) {
  if (typeof scaleStr === 'number') return scaleStr > 0 ? scaleStr : 1;
  if (!scaleStr || typeof scaleStr !== 'string') return 1;
  const s = scaleStr.trim();
  if (s === 'fit') return 'fit';

  // Check presets if provided
  if (presets && presets[s]) {
    const p = presets[s];
    if (typeof p.scale === 'number' && p.scale > 0) {
      return p.scale >= 1 && s !== 'Standard' && p.scale !== 1 ? 1 / p.scale : p.scale;
    }
  }

  // Check architectural scale string: e.g. 1/4" = 1'-0", 1/8" = 1'-0", 3/16" = 1'-0", 1-1/2" = 1'-0", 3" = 1'-0"
  const archMatch = s.match(/^(\d+(?:[ -]\d+\/\d+|\/\d+)?)"?\s*=\s*(\d+)'(?:-(\d+)")?$/);
  if (archMatch) {
    let paperInches = 0;
    const rawP = archMatch[1].trim();
    if (rawP.includes(' ') || rawP.includes('-')) {
      const parts = rawP.split(/[ -]/);
      paperInches = parseFloat(parts[0]) || 0;
      if (parts[1] && parts[1].includes('/')) {
        const frac = parts[1].split('/');
        paperInches += (parseFloat(frac[0]) / parseFloat(frac[1])) || 0;
      }
    } else if (rawP.includes('/')) {
      const frac = rawP.split('/');
      paperInches = (parseFloat(frac[0]) / parseFloat(frac[1])) || 0;
    } else {
      paperInches = parseFloat(rawP) || 0;
    }
    const feet = parseFloat(archMatch[2]) || 0;
    const inches = parseFloat(archMatch[3]) || 0;
    const modelInches = feet * 12 + inches;
    if (modelInches > 0 && paperInches > 0) return paperInches / modelInches;
  }

  // Check ratio like "1:100", "1:50", "1/100"
  const ratioMatch = s.match(/^(\d+(?:\.\d+)?)\s*[:/]\s*(\d+(?:\.\d+)?)$/);
  if (ratioMatch) {
    const n = parseFloat(ratioMatch[1]);
    const d = parseFloat(ratioMatch[2]);
    if (!isNaN(n) && !isNaN(d) && d > 0) return n / d;
  }

  const fl = parseFloat(s);
  if (!isNaN(fl) && fl > 0) return fl;
  return 1;
}
