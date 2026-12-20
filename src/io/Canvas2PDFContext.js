/**
 * Canvas2PDFContext.js
 * 
 * Virtual HTML5 CanvasRenderingContext2D adapter for native vector PDF generation via jsPDF.
 * Enables the exact same Geometry.draw(ctx, tf) methods in Geometry.js to render directly into PDF
 * with guaranteed mathematical and visual parity.
 */

import { wasmGeometryEngine } from '../wasm/WasmGeometryEngine.js';

export class Canvas2PDFContext {
  constructor(doc, options = {}) {
    this.doc = doc;
    this.options = options; // { colorMode, scaleLineWeights, vpClipPoly, globalScale, linetypeScale }

    this.colorMode = options.colorMode || 'color';
    this.scaleLineWeights = options.scaleLineWeights !== false;
    this.vpClipPoly = options.vpClipPoly || null;
    this.globalScale = options.globalScale || 1.0;
    this.linetypeScale = options.linetypeScale || 1.0;
    this.plotTransparency = options.plotTransparency !== false;
    this.paperColor = options.paperColor || '#ffffff';
    this.__isPdf = true;
    this.isPdf = true;
    this.isPDF = true;
    this._isPdfContext = true;

    // State Stack
    this._stateStack = [];
    this._state = this._createDefaultState();

    // Paths
    this._subPaths = [];
    this._currentSubPath = null;
  }

  resetState() {
    this._stateStack = [];
    this._state = this._createDefaultState();
    this._subPaths = [];
    this._currentSubPath = null;
  }

  reset(options = {}) {
    this.resetState();
    this.setOptions(options);
  }

  setOptions(options = {}) {
    if (options.colorMode !== undefined) this.colorMode = options.colorMode;
    if (options.scaleLineWeights !== undefined) this.scaleLineWeights = options.scaleLineWeights !== false;
    this.vpClipPoly = options.vpClipPoly || null;
    if (options.globalScale !== undefined) this.globalScale = options.globalScale;
    if (options.linetypeScale !== undefined) this.linetypeScale = options.linetypeScale;
    if (options.plotTransparency !== undefined) this.plotTransparency = options.plotTransparency !== false;
    if (options.paperColor !== undefined) this.paperColor = options.paperColor;
    this.options = { ...this.options, ...options };
    this._subPaths = [];
    this._currentSubPath = null;
    this._stateStack = [];
    if (this._state) {
      this._state.clipPoly = null;
      this._state.matrix = [1, 0, 0, 1, 0, 0];
      this._state.lineDash = [];
      this._state.globalAlpha = 1.0;
    }
  }

  _createDefaultState() {
    return {
      strokeStyle: '#000000',
      fillStyle: '#000000',
      lineWidth: 1.0,
      lineCap: 'square', // square / projecting cap ensures intersecting line endpoints cleanly close corner notches
      lineJoin: 'miter',  // miter line join ensures crisp, sharp 90-degree corners
      miterLimit: 10,
      lineDash: [],
      lineDashOffset: 0,
      font: '10px helvetica',
      textAlign: 'left',
      textBaseline: 'alphabetic',
      globalAlpha: 1.0,
      shadowColor: 'transparent',
      shadowBlur: 0,
      shadowOffsetX: 0,
      shadowOffsetY: 0,
      clipPoly: null,
      matrix: [1, 0, 0, 1, 0, 0] // 2D affine matrix [a, b, c, d, e, f]
    };
  }

  // --- State Management ---

  save() {
    const copy = {
      ...this._state,
      lineDash: [...this._state.lineDash],
      clipPoly: this._state.clipPoly ? this._state.clipPoly.map(p => ({ x: p.x, y: p.y })) : null,
      matrix: [...this._state.matrix]
    };
    this._stateStack.push(copy);
  }

  restore() {
    if (this._stateStack.length > 0) {
      this._state = this._stateStack.pop();
    }
  }

  clip() {
    if (this._subPaths.length > 0) {
      const sub = this._subPaths[this._subPaths.length - 1];
      if (sub && sub.points && sub.points.length >= 3) {
        this._state.clipPoly = sub.points.map(p => ({ x: p.x, y: p.y }));
      }
    }
  }

  // Getters & Setters
  get strokeStyle() { return this._state.strokeStyle; }
  set strokeStyle(val) { this._state.strokeStyle = val; }

  get fillStyle() { return this._state.fillStyle; }
  set fillStyle(val) { this._state.fillStyle = val; }

  get lineWidth() { return this._state.lineWidth; }
  set lineWidth(val) { this._state.lineWidth = val; }

  get lineCap() { return this._state.lineCap; }
  set lineCap(val) { this._state.lineCap = val; }

  get lineJoin() { return this._state.lineJoin; }
  set lineJoin(val) { this._state.lineJoin = val; }

  get miterLimit() { return this._state.miterLimit; }
  set miterLimit(val) { this._state.miterLimit = val; }

  get font() { return this._state.font; }
  set font(val) { this._state.font = val; }

  get textAlign() { return this._state.textAlign; }
  set textAlign(val) { this._state.textAlign = val; }

  get textBaseline() { return this._state.textBaseline; }
  set textBaseline(val) { this._state.textBaseline = val; }

  get globalAlpha() { return this.plotTransparency ? this._state.globalAlpha : 1.0; }
  set globalAlpha(val) { this._state.globalAlpha = this.plotTransparency ? (typeof val === 'number' && !isNaN(val) ? val : 1.0) : 1.0; }

  get shadowColor() { return this._state.shadowColor || 'transparent'; }
  set shadowColor(val) { this._state.shadowColor = val; }

  get shadowBlur() { return this._state.shadowBlur || 0; }
  set shadowBlur(val) { this._state.shadowBlur = typeof val === 'number' && !isNaN(val) ? val : 0; }

  get shadowOffsetX() { return this._state.shadowOffsetX || 0; }
  set shadowOffsetX(val) { this._state.shadowOffsetX = typeof val === 'number' && !isNaN(val) ? val : 0; }

  get shadowOffsetY() { return this._state.shadowOffsetY || 0; }
  set shadowOffsetY(val) { this._state.shadowOffsetY = typeof val === 'number' && !isNaN(val) ? val : 0; }

  // --- Line Dash ---

  setLineDash(segments) {
    this._state.lineDash = Array.isArray(segments) ? [...segments] : [];
  }

  getLineDash() {
    return [...this._state.lineDash];
  }

  // --- Matrix Transformations ---

  translate(tx, ty) {
    const m = this._state.matrix;
    m[4] += m[0] * tx + m[2] * ty;
    m[5] += m[1] * tx + m[3] * ty;
  }

  rotate(rad) {
    const c = Math.cos(rad);
    const s = Math.sin(rad);
    const m = this._state.matrix;
    const a = m[0], b = m[1], cc = m[2], d = m[3];
    m[0] = a * c + cc * s;
    m[1] = b * c + d * s;
    m[2] = -a * s + cc * c;
    m[3] = -b * s + d * c;
  }

  scale(sx, sy = sx) {
    const m = this._state.matrix;
    m[0] *= sx;
    m[1] *= sx;
    m[2] *= sy;
    m[3] *= sy;
  }

  setTransform(a, b, c, d, e, f) {
    if (Array.isArray(a)) {
      this._state.matrix = [...a];
    } else {
      this._state.matrix = [a, b, c, d, e, f];
    }
  }

  resetTransform() {
    this._state.matrix = [1, 0, 0, 1, 0, 0];
  }

  transform(a, b, c, d, e, f) {
    const m = this._state.matrix;
    const a0 = m[0], b0 = m[1], c0 = m[2], d0 = m[3], e0 = m[4], f0 = m[5];
    m[0] = a0 * a + c0 * b;
    m[1] = b0 * a + d0 * b;
    m[2] = a0 * c + c0 * d;
    m[3] = b0 * c + d0 * d;
    m[4] = a0 * e + c0 * f + e0;
    m[5] = b0 * e + d0 * f + f0;
  }

  _transformPoint(x, y) {
    const m = this._state.matrix;
    return {
      x: m[0] * x + m[2] * y + m[4],
      y: m[1] * x + m[3] * y + m[5]
    };
  }

  // --- Path Building ---

  beginPath() {
    this._subPaths = [];
    this._currentSubPath = null;
  }

  closePath() {
    if (this._currentSubPath && this._currentSubPath.points.length > 2) {
      this._currentSubPath.closed = true;
    }
  }

  moveTo(x, y) {
    const pt = this._transformPoint(x, y);
    this._currentSubPath = {
      points: [pt],
      closed: false
    };
    this._subPaths.push(this._currentSubPath);
  }

  lineTo(x, y) {
    const pt = this._transformPoint(x, y);
    if (!this._currentSubPath) {
      this.moveTo(x, y);
      return;
    }
    this._currentSubPath.points.push(pt);
  }

  quadraticCurveTo(cpx, cpy, x, y) {
    if (!this._currentSubPath || this._currentSubPath.points.length === 0) {
      this.moveTo(cpx, cpy);
    }
    const p0 = this._currentSubPath.points[this._currentSubPath.points.length - 1];
    const cp = this._transformPoint(cpx, cpy);
    const p1 = this._transformPoint(x, y);

    const steps = 16;
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      const inv = 1 - t;
      const px = inv * inv * p0.x + 2 * inv * t * cp.x + t * t * p1.x;
      const py = inv * inv * p0.y + 2 * inv * t * cp.y + t * t * p1.y;
      this._currentSubPath.points.push({ x: px, y: py });
    }
  }

  bezierCurveTo(cp1x, cp1y, cp2x, cp2y, x, y) {
    if (!this._currentSubPath || this._currentSubPath.points.length === 0) {
      this.moveTo(cp1x, cp1y);
    }
    const p0 = this._currentSubPath.points[this._currentSubPath.points.length - 1];
    const cp1 = this._transformPoint(cp1x, cp1y);
    const cp2 = this._transformPoint(cp2x, cp2y);
    const p1 = this._transformPoint(x, y);

    const steps = 24;
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      const inv = 1 - t;
      const px = inv * inv * inv * p0.x + 3 * inv * inv * t * cp1.x + 3 * inv * t * t * cp2.x + t * t * t * p1.x;
      const py = inv * inv * inv * p0.y + 3 * inv * inv * t * cp1.y + 3 * inv * t * t * cp2.y + t * t * t * p1.y;
      this._currentSubPath.points.push({ x: px, y: py });
    }
  }

  rect(x, y, w, h) {
    this.moveTo(x, y);
    this.lineTo(x + w, y);
    this.lineTo(x + w, y + h);
    this.lineTo(x, y + h);
    this.closePath();
  }

  roundRect(x, y, w, h, radii = 0) {
    let r = Array.isArray(radii) ? radii[0] : (typeof radii === 'number' ? radii : 0);
    r = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
    if (r <= 0) {
      this.rect(x, y, w, h);
      return;
    }
    this.moveTo(x + r, y);
    this.lineTo(x + w - r, y);
    this.quadraticCurveTo(x + w, y, x + w, y + r);
    this.lineTo(x + w, y + h - r);
    this.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    this.lineTo(x + r, y + h);
    this.quadraticCurveTo(x, y + h, x, y + h - r);
    this.lineTo(x, y + r);
    this.quadraticCurveTo(x, y, x + r, y);
    this.closePath();
  }

  arc(cx, cy, radius, startAngle, endAngle, counterclockwise = false) {
    if (radius <= 0) return;
    let sAng = startAngle;
    let eAng = endAngle;

    if (counterclockwise) {
      if (sAng <= eAng) sAng += Math.PI * 2;
    } else {
      if (eAng <= sAng) eAng += Math.PI * 2;
    }

    const totalAngle = Math.abs(eAng - sAng);
    // High-precision architectural vector curve resolution (64-96 segments per 2π circle for smooth curves)
    const baseSteps = radius > 15 ? 96 : (radius > 3.0 ? 64 : 48);
    const steps = Math.max(16, Math.ceil(totalAngle / (Math.PI * 2 / baseSteps)));
    const stepAngle = (eAng - sAng) / steps;

    for (let i = 0; i <= steps; i++) {
      const ang = sAng + stepAngle * i;
      const px = cx + Math.cos(ang) * radius;
      const py = cy + Math.sin(ang) * radius;
      if (i === 0 && (!this._currentSubPath || this._currentSubPath.points.length === 0)) {
        this.moveTo(px, py);
      } else {
        this.lineTo(px, py);
      }
    }
  }

  ellipse(cx, cy, radiusX, radiusY, rotation = 0, startAngle = 0, endAngle = Math.PI * 2, counterclockwise = false) {
    if (radiusX <= 0 || radiusY <= 0) return;
    let sAng = startAngle;
    let eAng = endAngle;

    if (counterclockwise) {
      if (sAng <= eAng) sAng += Math.PI * 2;
    } else {
      if (eAng <= sAng) eAng += Math.PI * 2;
    }

    const totalAngle = Math.abs(eAng - sAng);
    const maxR = Math.max(radiusX, radiusY);
    const baseSteps = maxR > 15 ? 96 : (maxR > 3.0 ? 64 : 48);
    const steps = Math.max(16, Math.ceil(totalAngle / (Math.PI * 2 / baseSteps)));
    const stepAngle = (eAng - sAng) / steps;
    const cosR = Math.cos(rotation);
    const sinR = Math.sin(rotation);

    for (let i = 0; i <= steps; i++) {
      const ang = sAng + stepAngle * i;
      const ex = Math.cos(ang) * radiusX;
      const ey = Math.sin(ang) * radiusY;
      const px = cx + ex * cosR - ey * sinR;
      const py = cy + ex * sinR + ey * cosR;
      if (i === 0 && (!this._currentSubPath || this._currentSubPath.points.length === 0)) {
        this.moveTo(px, py);
      } else {
        this.lineTo(px, py);
      }
    }
  }

  // --- Color Resolution ---

  _hslToRgb(h, s, l) {
    h = ((h % 360) + 360) % 360;
    s = Math.max(0, Math.min(100, s)) / 100;
    l = Math.max(0, Math.min(100, l)) / 100;
    const c = (1 - Math.abs(2 * l - 1)) * s;
    const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
    const m = l - c / 2;
    let r = 0, g = 0, b = 0;
    if (h < 60) { r = c; g = x; b = 0; }
    else if (h < 120) { r = x; g = c; b = 0; }
    else if (h < 180) { r = 0; g = c; b = x; }
    else if (h < 240) { r = 0; g = x; b = c; }
    else if (h < 300) { r = x; g = 0; b = c; }
    else { r = c; g = 0; b = x; }
    return {
      r: Math.round((r + m) * 255),
      g: Math.round((g + m) * 255),
      b: Math.round((b + m) * 255)
    };
  }

  _isPaperDark() {
    if (!this.paperColor || this.paperColor === 'transparent' || this.paperColor === 'none') return false;
    const col = String(this.paperColor).trim().toLowerCase();
    if (col.startsWith('#')) {
      let hex = col.slice(1);
      if (hex.length === 3) hex = hex[0] + hex[0] + hex[1] + hex[1] + hex[2] + hex[2];
      if (hex.length >= 6) {
        const r = parseInt(hex.substr(0, 2), 16) || 0;
        const g = parseInt(hex.substr(2, 2), 16) || 0;
        const b = parseInt(hex.substr(4, 2), 16) || 0;
        const lum = 0.299 * r + 0.587 * g + 0.114 * b;
        return lum < 128;
      }
    }
    return false;
  }

  _resolveColor(colorStr, isFill = false) {
    if (!colorStr) return isFill ? null : (this._isPaperDark() ? '#ffffff' : '#000000');
    if (typeof colorStr === 'object') {
      if (colorStr.r !== undefined && colorStr.g !== undefined && colorStr.b !== undefined) {
        const rHex = Math.min(255, Math.max(0, Math.round(colorStr.r))).toString(16).padStart(2, '0');
        const gHex = Math.min(255, Math.max(0, Math.round(colorStr.g))).toString(16).padStart(2, '0');
        const bHex = Math.min(255, Math.max(0, Math.round(colorStr.b))).toString(16).padStart(2, '0');
        return this._resolveColor('#' + rHex + gHex + bHex, isFill);
      }
      if (colorStr.color || colorStr.baseColor) {
        colorStr = colorStr.color || colorStr.baseColor;
      } else {
        return isFill ? null : (this._isPaperDark() ? '#ffffff' : '#000000');
      }
    }
    let col = String(colorStr).trim();
    const colLower = col.toLowerCase();

    if (colLower === 'none' || colLower === 'transparent' || colLower.startsWith('[object')) {
      return null;
    }
    if (colLower === 'bylayer' || colLower === 'byblock') {
      return isFill ? null : (this._isPaperDark() ? '#ffffff' : '#000000');
    }

    const NAMED_COLORS = {
      black: '#000000', white: '#ffffff', red: '#ff0000', green: '#008000', blue: '#0000ff',
      cyan: '#00ffff', aqua: '#00ffff', magenta: '#ff00ff', fuchsia: '#ff00ff', yellow: '#ffff00',
      orange: '#ffa500', purple: '#800080', pink: '#ffc0cb', brown: '#a52a2a', gray: '#808080',
      grey: '#808080', darkgray: '#a9a9a9', darkgrey: '#a9a9a9', lightgray: '#d3d3d3', lightgrey: '#d3d3d3',
      gold: '#ffd700', navy: '#000080', teal: '#008080', lime: '#00ff00', silver: '#c0c0c0',
      maroon: '#800000', olive: '#808000'
    };

    let origAlpha = 1.0;

    if (NAMED_COLORS[colLower]) {
      col = NAMED_COLORS[colLower];
    } else if (colLower.startsWith('rgba') || colLower.startsWith('rgb')) {
      const match = col.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/i);
      if (match) {
        let r = parseInt(match[1], 10);
        let g = parseInt(match[2], 10);
        let b = parseInt(match[3], 10);
        const a = match[4] !== undefined ? parseFloat(match[4]) : 1.0;
        origAlpha = a;

        // Blend translucent colors against white paper background so fills do not become solid opaque masks
        if (a < 1.0) {
          r = Math.round(r * a + 255 * (1 - a));
          g = Math.round(g * a + 255 * (1 - a));
          b = Math.round(b * a + 255 * (1 - a));
        }

        const rHex = Math.min(255, Math.max(0, r)).toString(16).padStart(2, '0');
        const gHex = Math.min(255, Math.max(0, g)).toString(16).padStart(2, '0');
        const bHex = Math.min(255, Math.max(0, b)).toString(16).padStart(2, '0');
        col = `#${rHex}${gHex}${bHex}`;
      } else {
        col = isFill ? '#ffffff' : (this._isPaperDark() ? '#ffffff' : '#000000');
      }
    } else if (colLower.startsWith('hsla') || colLower.startsWith('hsl')) {
      const match = col.match(/hsla?\(([\d.]+)(?:deg)?,\s*([\d.]+)%?,\s*([\d.]+)%?(?:,\s*([\d.]+))?\)/i);
      if (match) {
        const h = parseFloat(match[1]);
        const s = parseFloat(match[2]);
        const l = parseFloat(match[3]);
        const a = match[4] !== undefined ? parseFloat(match[4]) : 1.0;
        origAlpha = a;
        let rgb = this._hslToRgb(h, s, l);
        if (a < 1.0) {
          rgb.r = Math.round(rgb.r * a + 255 * (1 - a));
          rgb.g = Math.round(rgb.g * a + 255 * (1 - a));
          rgb.b = Math.round(rgb.b * a + 255 * (1 - a));
        }
        const rHex = Math.min(255, Math.max(0, rgb.r)).toString(16).padStart(2, '0');
        const gHex = Math.min(255, Math.max(0, rgb.g)).toString(16).padStart(2, '0');
        const bHex = Math.min(255, Math.max(0, rgb.b)).toString(16).padStart(2, '0');
        col = `#${rHex}${gHex}${bHex}`;
      } else {
        col = isFill ? '#ffffff' : (this._isPaperDark() ? '#ffffff' : '#000000');
      }
    } else if (col.startsWith('#')) {
      let hex = col.slice(1);
      if (hex.length === 3) {
        hex = hex[0] + hex[0] + hex[1] + hex[1] + hex[2] + hex[2];
        col = '#' + hex;
      } else if (hex.length === 4) {
        let r = parseInt(hex[0] + hex[0], 16);
        let g = parseInt(hex[1] + hex[1], 16);
        let b = parseInt(hex[2] + hex[2], 16);
        let a = parseInt(hex[3] + hex[3], 16) / 255;
        origAlpha = a;
        if (a < 1.0) {
          r = Math.round(r * a + 255 * (1 - a));
          g = Math.round(g * a + 255 * (1 - a));
          b = Math.round(b * a + 255 * (1 - a));
        }
        col = '#' + r.toString(16).padStart(2, '0') + g.toString(16).padStart(2, '0') + b.toString(16).padStart(2, '0');
      } else if (hex.length === 8) {
        let r = parseInt(hex.slice(0, 2), 16);
        let g = parseInt(hex.slice(2, 4), 16);
        let b = parseInt(hex.slice(4, 6), 16);
        let a = parseInt(hex.slice(6, 8), 16) / 255;
        origAlpha = a;
        if (a < 1.0) {
          r = Math.round(r * a + 255 * (1 - a));
          g = Math.round(g * a + 255 * (1 - a));
          b = Math.round(b * a + 255 * (1 - a));
        }
        col = '#' + r.toString(16).padStart(2, '0') + g.toString(16).padStart(2, '0') + b.toString(16).padStart(2, '0');
      } else if (hex.length !== 6) {
        col = isFill ? '#ffffff' : (this._isPaperDark() ? '#ffffff' : '#000000');
      }
    } else {
      col = isFill ? '#ffffff' : (this._isPaperDark() ? '#ffffff' : '#000000');
    }

    // Calculate perceived brightness / luminance
    let grayLuma = 0;
    if (col.startsWith('#') && col.length === 7) {
      const r = parseInt(col.slice(1, 3), 16);
      const g = parseInt(col.slice(3, 5), 16);
      const b = parseInt(col.slice(5, 7), 16);
      grayLuma = Math.round(0.299 * r + 0.587 * g + 0.114 * b);
    }

    const isWhite = (col.toLowerCase() === '#ffffff' || col.toLowerCase() === '#fff' || col.toLowerCase() === 'white' || grayLuma >= 250);
    const isPaperDark = this._isPaperDark();

    if (this.colorMode === 'monochrome') {
      if (isFill) {
        // Architectural Monochrome CTB Plotting rule:
        // 1. Pure white fills and wipeouts remain pure white (#ffffff) or match paperColor on dark paper to mask underlying linework
        if (isWhite) {
          return isPaperDark ? this.paperColor : '#ffffff';
        }
        // 2. Explicit solid black poche (e.g. solid cut walls, structural core columns)
        const isExplicitBlack = (col === '#000000' || col === '#000' || (colLower === 'black' && origAlpha >= 0.9));
        if (isExplicitBlack) {
          return isPaperDark ? '#ffffff' : '#000000';
        }
        // 3. All color fills (Smart Fill, Floor Solid Color, room finishes, area zone washes, hatch tints):
        // Render as a clean architectural washed light gray tone (10%-20% gray wash)
        // rather than solid black, preserving 100% visibility of furniture, dimensions, and text!
        const washedGrayVal = Math.min(240, Math.max(215, Math.round(215 + (grayLuma / 255) * 22)));
        const gHex = washedGrayVal.toString(16).padStart(2, '0');
        return `#${gHex}${gHex}${gHex}`;
      } else {
        // All strokes, linework, dimensions, and text plot as solid crisp black on light paper, or pure white on dark paper
        return isPaperDark ? '#ffffff' : '#000000';
      }
    }

    // Preserve white fills (for clearing opening backgrounds/wipeouts), but convert white stroke lines to black on white paper
    // On dark paper (e.g. blueprint navy or charcoal), white strokes remain white!
    if (isWhite) {
      if (isFill) {
        return isPaperDark ? this.paperColor : '#ffffff';
      }
      return isPaperDark ? '#ffffff' : '#000000';
    }

    // If black stroke on dark paper, invert to white for contrast
    if ((col === '#000000' || col === '#000' || colLower === 'black') && !isFill && isPaperDark) {
      return '#ffffff';
    }

    if (this.colorMode === 'grayscale') {
      const gHex = grayLuma.toString(16).padStart(2, '0');
      return `#${gHex}${gHex}${gHex}`;
    }

    return col;
  }

  _resolveLineWidth() {
    let lw = this._state.lineWidth;
    if (typeof lw !== 'number' || isNaN(lw) || lw < 0) lw = 1.0;
    
    // Convert 3.78 screen px/mm (standard 96 DPI CSS mm unit) back to millimeters for jsPDF
    let strokeW = lw / 3.78;
    if (!this.scaleLineWeights) return 0.18;
    // Standard ISO 0.00 mm hairline in PDF prints as ultra-fine 0.02 mm line
    if (strokeW <= 0.01) return 0.02;
    return strokeW;
  }

  // --- Clipping Helpers ---

  _isPointInPoly(px, py, poly) {
    if (!poly || poly.length < 3) return false;
    let inside = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const xi = poly[i].x, yi = poly[i].y;
      const xj = poly[j].x, yj = poly[j].y;
      const intersect = ((yi > py) !== (yj > py)) && (px < (xj - xi) * (py - yi) / (yj - yi) + xi);
      if (intersect) inside = !inside;
    }
    return inside;
  }

  _clipLineToPolygon(x1, y1, x2, y2, poly) {
    if (wasmGeometryEngine && typeof wasmGeometryEngine.clipLineToPolygon === 'function') {
      return wasmGeometryEngine.clipLineToPolygon(x1, y1, x2, y2, poly);
    }
    if (!poly || poly.length < 3) return [{ x1, y1, x2, y2 }];

    const dx = x2 - x1;
    const dy = y2 - y1;
    const lenSq = dx * dx + dy * dy;

    if (lenSq < 1e-10) {
      return this._isPointInPoly(x1, y1, poly) ? [{ x1, y1, x2, y2 }] : [];
    }

    const ts = [];
    const n = poly.length;

    for (let i = 0; i < n; i++) {
      const A = poly[i];
      const B = poly[(i + 1) % n];
      const edx = B.x - A.x;
      const edy = B.y - A.y;

      const denom = edx * dy - edy * dx;
      if (Math.abs(denom) < 1e-9) continue;

      const t = ((x1 - A.x) * edy - (y1 - A.y) * edx) / denom;
      const u = (dx * (A.y - y1) - dy * (A.x - x1)) / denom;

      if (u >= -1e-6 && u <= 1 + 1e-6 && t > 1e-6 && t < 1 - 1e-6) {
        ts.push(t);
      }
    }

    // Sort unique parametric t values
    const allT = [0, ...ts, 1].sort((a, b) => a - b);
    const uniqueT = [allT[0]];
    for (let i = 1; i < allT.length; i++) {
      if (allT[i] - uniqueT[uniqueT.length - 1] > 1e-6) {
        uniqueT.push(allT[i]);
      }
    }

    const result = [];
    for (let i = 0; i < uniqueT.length - 1; i++) {
      const tA = uniqueT[i];
      const tB = uniqueT[i + 1];
      const midT = (tA + tB) / 2;
      const midX = x1 + midT * dx;
      const midY = y1 + midT * dy;

      if (this._isPointInPoly(midX, midY, poly)) {
        result.push({
          x1: x1 + tA * dx,
          y1: y1 + tA * dy,
          x2: x1 + tB * dx,
          y2: y1 + tB * dy
        });
      }
    }

    return result;
  }

  _clipLineToRect(x1, y1, x2, y2, rect) {
    const xmin = Math.min(rect[0].x, rect[1].x, rect[2].x, rect[3].x);
    const xmax = Math.max(rect[0].x, rect[1].x, rect[2].x, rect[3].x);
    const ymin = Math.min(rect[0].y, rect[1].y, rect[2].y, rect[3].y);
    const ymax = Math.max(rect[0].y, rect[1].y, rect[2].y, rect[3].y);

    const INSIDE = 0, LEFT = 1, RIGHT = 2, BOTTOM = 4, TOP = 8;
    const computeCode = (x, y) => {
      let code = INSIDE;
      if (x < xmin) code |= LEFT;
      else if (x > xmax) code |= RIGHT;
      if (y < ymin) code |= TOP;
      else if (y > ymax) code |= BOTTOM;
      return code;
    };

    let c1 = computeCode(x1, y1);
    let c2 = computeCode(x2, y2);
    let ax = x1, ay = y1, bx = x2, by = y2;

    while (true) {
      if (!(c1 | c2)) {
        return [{ x1: ax, y1: ay, x2: bx, y2: by }];
      } else if (c1 & c2) {
        return [];
      } else {
        const out = c1 ? c1 : c2;
        let x, y;
        if (out & TOP) {
          x = ax + (bx - ax) * (ymin - ay) / (by - ay);
          y = ymin;
        } else if (out & BOTTOM) {
          x = ax + (bx - ax) * (ymax - ay) / (by - ay);
          y = ymax;
        } else if (out & RIGHT) {
          y = ay + (by - ay) * (xmax - ax) / (bx - ax);
          x = xmax;
        } else if (out & LEFT) {
          y = ay + (by - ay) * (xmin - ax) / (bx - ax);
          x = xmin;
        }

        if (out === c1) {
          ax = x; ay = y;
          c1 = computeCode(ax, ay);
        } else {
          bx = x; by = y;
          c2 = computeCode(bx, by);
        }
      }
    }
  }

  _isAxisAlignedRect(poly) {
    if (!poly || poly.length !== 4) return false;
    const p0 = poly[0], p1 = poly[1], p2 = poly[2], p3 = poly[3];
    const tol = 1e-4;
    return (
      (Math.abs(p0.y - p1.y) < tol && Math.abs(p1.x - p2.x) < tol && Math.abs(p2.y - p3.y) < tol && Math.abs(p3.x - p0.x) < tol) ||
      (Math.abs(p0.x - p1.x) < tol && Math.abs(p1.y - p2.y) < tol && Math.abs(p2.x - p3.x) < tol && Math.abs(p3.y - p0.y) < tol)
    );
  }

  _isPolyConvex(poly) {
    if (!poly || poly.length < 3) return false;
    let sign = 0;
    const n = poly.length;
    for (let i = 0; i < n; i++) {
      const p1 = poly[i], p2 = poly[(i + 1) % n], p3 = poly[(i + 2) % n];
      const cross = (p2.x - p1.x) * (p3.y - p2.y) - (p2.y - p1.y) * (p3.x - p2.x);
      if (Math.abs(cross) > 1e-6) {
        if (sign === 0) sign = cross > 0 ? 1 : -1;
        else if ((cross > 0 ? 1 : -1) !== sign) return false;
      }
    }
    return true;
  }

  _clipLine(x1, y1, x2, y2) {
    let segs = [{ x1, y1, x2, y2 }];

    // 1. Clip against active Context Clip Polygon (e.g. Hatch boundary)
    if (this._state.clipPoly && this._state.clipPoly.length >= 3) {
      const isRect = this._isAxisAlignedRect(this._state.clipPoly);
      const nextSegs = [];
      for (const s of segs) {
        if (isRect) {
          nextSegs.push(...this._clipLineToRect(s.x1, s.y1, s.x2, s.y2, this._state.clipPoly));
        } else {
          nextSegs.push(...this._clipLineToPolygon(s.x1, s.y1, s.x2, s.y2, this._state.clipPoly));
        }
      }
      segs = nextSegs;
      if (segs.length === 0) return [];
    }

    // 2. Clip against Viewport Clip Boundary if active
    if (this.vpClipPoly && this.vpClipPoly.length >= 3) {
      const isRect = this._isAxisAlignedRect(this.vpClipPoly);
      const nextSegs = [];
      for (const s of segs) {
        if (isRect) {
          nextSegs.push(...this._clipLineToRect(s.x1, s.y1, s.x2, s.y2, this.vpClipPoly));
        } else {
          nextSegs.push(...this._clipLineToPolygon(s.x1, s.y1, s.x2, s.y2, this.vpClipPoly));
        }
      }
      segs = nextSegs;
    }

    return segs;
  }

  // --- Rendering Execution ---

  stroke() {
    const color = this._resolveColor(this._state.strokeStyle, false);
    if (!color) return;

    const alpha = (this.plotTransparency && this._state.globalAlpha !== undefined) ? this._state.globalAlpha : 1.0;
    let strokeColor = color;
    if (this.plotTransparency && alpha < 1.0 && alpha > 0 && color !== '#ffffff' && color !== null) {
      let r = 0, g = 0, b = 0;
      if (color.startsWith('#')) {
        let hex = color.slice(1);
        if (hex.length === 3) hex = hex[0] + hex[0] + hex[1] + hex[1] + hex[2] + hex[2];
        r = parseInt(hex.slice(0, 2), 16) || 0;
        g = parseInt(hex.slice(2, 4), 16) || 0;
        b = parseInt(hex.slice(4, 6), 16) || 0;
      }
      r = Math.round(r * alpha + 255 * (1 - alpha));
      g = Math.round(g * alpha + 255 * (1 - alpha));
      b = Math.round(b * alpha + 255 * (1 - alpha));
      strokeColor = `#${Math.min(255, Math.max(0, r)).toString(16).padStart(2, '0')}${Math.min(255, Math.max(0, g)).toString(16).padStart(2, '0')}${Math.min(255, Math.max(0, b)).toString(16).padStart(2, '0')}`;
    }

    this.doc.setDrawColor(strokeColor);
    const strokeW = this._resolveLineWidth();
    this.doc.setLineWidth(strokeW);

    // Apply architectural line cap & miter line join to ensure clean 90° corners with zero gaps
    const cap = this._state.lineCap || 'square';
    if (typeof this.doc.setLineCap === 'function') {
      this.doc.setLineCap(cap === 'butt' ? 'square' : cap);
    }
    const join = this._state.lineJoin || 'miter';
    if (typeof this.doc.setLineJoin === 'function') {
      this.doc.setLineJoin(join);
    }

    // Reset any previous dash pattern
    if (typeof this.doc.setLineDashPattern === 'function') {
      this.doc.setLineDashPattern([], 0);
    }

    const dashPattern = (this._state.lineDash && this._state.lineDash.length > 0)
      ? this._state.lineDash
      : null;

    this._subPaths.forEach(sub => {
      let pts = sub.points;
      if (!pts || pts.length < 2) return;

      const hasClip = !!((this._state.clipPoly && this._state.clipPoly.length >= 3) || (this.vpClipPoly && this.vpClipPoly.length >= 3));

      if (!dashPattern && !hasClip && pts.length >= 3) {
        // Continuous unclipped polyline: draw as a single connected stroked contour for 100% clean mitered corners
        const startX = Math.round(pts[0].x * 100) / 100;
        const startY = Math.round(pts[0].y * 100) / 100;
        const deltas = [];
        const nPts = sub.closed ? pts.length : pts.length;
        for (let i = 1; i < nPts; i++) {
          deltas.push([
            Math.round((pts[i].x - pts[i - 1].x) * 100) / 100,
            Math.round((pts[i].y - pts[i - 1].y) * 100) / 100
          ]);
        }
        if (deltas.length > 0) {
          this.doc.lines(deltas, startX, startY, [1, 1], 'S', !!sub.closed);
        }
      } else if (!dashPattern) {
        if (sub.closed && pts.length > 2) {
          pts = [...pts, pts[0]];
        }
        // Solid line: draw each clipped segment directly (rounded to 2 decimals for ultra-compact stream)
        for (let i = 0; i < pts.length - 1; i++) {
          const segs = this._clipLine(pts[i].x, pts[i].y, pts[i+1].x, pts[i+1].y);
          segs.forEach(s => {
            const x1 = Math.round(s.x1 * 100) / 100;
            const y1 = Math.round(s.y1 * 100) / 100;
            const x2 = Math.round(s.x2 * 100) / 100;
            const y2 = Math.round(s.y2 * 100) / 100;
            if (x1 !== x2 || y1 !== y2) {
              this.doc.line(x1, y1, x2, y2);
            }
          });
        }
      } else {
        if (sub.closed && pts.length > 2) {
          pts = [...pts, pts[0]];
        }
        // Dashed line: walk along the polyline path manually
        // dashPattern alternates: [dashLen, gapLen, dashLen, gapLen, ...]
        let dashIdx = 0;
        let remaining = dashPattern[0]; // start with first dash
        let drawing = true; // true = draw, false = skip (gap)

        for (let i = 0; i < pts.length - 1; i++) {
          let ax = pts[i].x, ay = pts[i].y;
          const bx = pts[i+1].x, by = pts[i+1].y;
          const dx = bx - ax, dy = by - ay;
          const segLen = Math.sqrt(dx*dx + dy*dy);
          if (segLen < 1e-6) continue;
          const ux = dx / segLen, uy = dy / segLen;

          let walked = 0;
          while (walked < segLen - 1e-6) {
            const step = Math.min(remaining, segLen - walked);
            const ex = ax + ux * step, ey = ay + uy * step;

            if (drawing) {
              const segs = this._clipLine(ax, ay, ex, ey);
              segs.forEach(s => {
                const x1 = Math.round(s.x1 * 100) / 100;
                const y1 = Math.round(s.y1 * 100) / 100;
                const x2 = Math.round(s.x2 * 100) / 100;
                const y2 = Math.round(s.y2 * 100) / 100;
                if (x1 !== x2 || y1 !== y2) {
                  this.doc.line(x1, y1, x2, y2);
                }
              });
            }

            walked += step;
            ax = ex; ay = ey;
            remaining -= step;

            if (remaining < 1e-6) {
              // Advance to next dash/gap
              dashIdx = (dashIdx + 1) % dashPattern.length;
              remaining = dashPattern[dashIdx];
              drawing = !drawing;
            }
          }
        }
      }
    });
  }

  fill() {
    // Resolve fill color, blending with globalAlpha against white paper background
    let color = this._resolveColor(this._state.fillStyle, true);
    if (!color) return;

    const alpha = (this.plotTransparency && this._state.globalAlpha !== undefined) ? this._state.globalAlpha : 1.0;
    if (this.plotTransparency && alpha < 1.0 && alpha > 0 && color !== '#ffffff' && color !== null) {
      if (this.colorMode === 'monochrome' && alpha < 0.65) {
        color = '#ffffff';
      } else {
        // Alpha-blend the resolved color against white paper
        let r, g, b;
        if (color.startsWith('#')) {
          let hex = color.slice(1);
          if (hex.length === 3) hex = hex[0]+hex[0]+hex[1]+hex[1]+hex[2]+hex[2];
          r = parseInt(hex.slice(0,2), 16);
          g = parseInt(hex.slice(2,4), 16);
          b = parseInt(hex.slice(4,6), 16);
        } else {
          r = 0; g = 0; b = 0;
        }
        r = Math.round(r * alpha + 255 * (1 - alpha));
        g = Math.round(g * alpha + 255 * (1 - alpha));
        b = Math.round(b * alpha + 255 * (1 - alpha));
        color = `#${Math.min(255,Math.max(0,r)).toString(16).padStart(2,'0')}${Math.min(255,Math.max(0,g)).toString(16).padStart(2,'0')}${Math.min(255,Math.max(0,b)).toString(16).padStart(2,'0')}`;
      }
    }

    // --- Drop Shadow pass for vector shape fills ---
    if (this._state.shadowColor && this._state.shadowColor !== 'transparent' && this._state.shadowColor !== 'none') {
      const sOx = this._state.shadowOffsetX || 0;
      const sOy = this._state.shadowOffsetY || 0;
      if ((sOx !== 0 || sOy !== 0) && this._subPaths && this._subPaths.length > 0) {
        const sColor = this._resolveColor(this._state.shadowColor, true) || '#888888';
        this.doc.setFillColor(sColor);
        this._subPaths.forEach(sub => {
          const pts = sub.points;
          if (!pts || pts.length < 3) return;
          const startX = Math.round((pts[0].x + sOx) * 100) / 100;
          const startY = Math.round((pts[0].y + sOy) * 100) / 100;
          const deltas = [];
          for (let i = 1; i < pts.length; i++) {
            deltas.push([
              Math.round((pts[i].x - pts[i - 1].x) * 100) / 100,
              Math.round((pts[i].y - pts[i - 1].y) * 100) / 100
            ]);
          }
          if (deltas.length > 0) {
            this.doc.lines(deltas, startX, startY, [1, 1], 'F', true);
          }
        });
      }
    }

    this.doc.setFillColor(color);

    const clipPolyAgainstConvex = (subjectPoly, clipPoly) => {
      if (!subjectPoly || subjectPoly.length < 3 || !clipPoly || clipPoly.length < 3) return subjectPoly;
      
      let signedArea = 0;
      for (let i = 0; i < clipPoly.length; i++) {
        const p1 = clipPoly[i];
        const p2 = clipPoly[(i + 1) % clipPoly.length];
        signedArea += (p1.x * p2.y - p2.x * p1.y);
      }
      const isCCW = signedArea > 0;

      let outputList = subjectPoly;
      for (let i = 0; i < clipPoly.length; i++) {
        const inputList = outputList;
        outputList = [];
        if (inputList.length === 0) break;

        const edgeStart = clipPoly[i];
        const edgeEnd = clipPoly[(i + 1) % clipPoly.length];

        const isInside = (p) => {
          const cross = (edgeEnd.x - edgeStart.x) * (p.y - edgeStart.y) - (edgeEnd.y - edgeStart.y) * (p.x - edgeStart.x);
          return isCCW ? (cross >= -1e-6) : (cross <= 1e-6);
        };

        const computeIntersection = (p1, p2) => {
          const dx1 = p2.x - p1.x, dy1 = p2.y - p1.y;
          const dx2 = edgeEnd.x - edgeStart.x, dy2 = edgeEnd.y - edgeStart.y;
          const denom = dx1 * dy2 - dy1 * dx2;
          if (Math.abs(denom) < 1e-8) return p1;
          const t = ((edgeStart.x - p1.x) * dy2 - (edgeStart.y - p1.y) * dx2) / denom;
          return { x: p1.x + t * dx1, y: p1.y + t * dy1 };
        };

        let s = inputList[inputList.length - 1];
        for (const e of inputList) {
          if (isInside(e)) {
            if (!isInside(s)) {
              outputList.push(computeIntersection(s, e));
            }
            outputList.push(e);
          } else if (isInside(s)) {
            outputList.push(computeIntersection(s, e));
          }
          s = e;
        }
      }
      return outputList;
    };

    this._subPaths.forEach(sub => {
      let pts = sub.points;
      if (!pts || pts.length < 3) return;

      // 1. Clip Polygon against active Context Clip Polygon (e.g. Hatch/Smart Fill boundary)
      if (this._state.clipPoly && this._state.clipPoly.length >= 3) {
        let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
        let sumX = 0, sumY = 0;
        for (let i = 0; i < pts.length; i++) {
          const p = pts[i];
          if (p.x < minX) minX = p.x;
          if (p.x > maxX) maxX = p.x;
          if (p.y < minY) minY = p.y;
          if (p.y > maxY) maxY = p.y;
          sumX += p.x;
          sumY += p.y;
        }
        const cx = sumX / pts.length;
        const cy = sumY / pts.length;
        const w = maxX - minX, h = maxY - minY;

        // Small stipple dots, sand pores, and aggregate chips (<= 3mm across)
        if (w <= 3.0 && h <= 3.0) {
          if (!this._isPointInPoly(cx, cy, this._state.clipPoly)) return;
        } else {
          // Larger polygon fill
          if (this._isPolyConvex(this._state.clipPoly)) {
            pts = clipPolyAgainstConvex(pts, this._state.clipPoly);
            if (!pts || pts.length < 3) return;
          } else {
            // General/concave polygon: if centroid is outside and no vertex inside, discard
            if (!this._isPointInPoly(cx, cy, this._state.clipPoly)) {
              const anyInside = pts.some(p => this._isPointInPoly(p.x, p.y, this._state.clipPoly));
              if (!anyInside) return;
            }
          }
        }
      }

      // 2. Clip Polygon against Viewport Boundary if active (vpClipPoly is a convex rectangle)
      if (this.vpClipPoly && this.vpClipPoly.length >= 3) {
        pts = clipPolyAgainstConvex(pts, this.vpClipPoly);
      }

      if (pts && pts.length >= 3) {
        // Clean and deduplicate consecutive identical points
        const cleanPts = [];
        for (let i = 0; i < pts.length; i++) {
          const cur = pts[i];
          const prev = cleanPts[cleanPts.length - 1];
          if (!prev || Math.hypot(cur.x - prev.x, cur.y - prev.y) > 1e-4) {
            cleanPts.push(cur);
          }
        }
        if (cleanPts.length > 2 && Math.hypot(cleanPts[0].x - cleanPts[cleanPts.length - 1].x, cleanPts[0].y - cleanPts[cleanPts.length - 1].y) < 1e-4) {
          cleanPts.pop();
        }

        if (cleanPts.length >= 3) {
          const startX = Math.round(cleanPts[0].x * 100) / 100;
          const startY = Math.round(cleanPts[0].y * 100) / 100;
          const deltas = [];
          for (let i = 1; i < cleanPts.length; i++) {
            deltas.push([
              Math.round((cleanPts[i].x - cleanPts[i - 1].x) * 100) / 100,
              Math.round((cleanPts[i].y - cleanPts[i - 1].y) * 100) / 100
            ]);
          }
          if (deltas.length > 0) {
            // Render as a single seamless vector polygon fill with ZERO triangulation seam lines
            this.doc.lines(deltas, startX, startY, [1, 1], 'F', true);
          }
        }
      }
    });

    this.doc.setFillColor(255, 255, 255); // Reset fill
  }

  _parseFontFamilies(fontStr) {
    if (!fontStr) return ['helvetica'];
    let clean = String(fontStr)
      .replace(/\([^)]*\)/g, '') // Strip anything in parentheses like (Custom / Installed), (Custom), etc.
      .replace(/\b(italic|oblique|bold|bolder|normal|\d+00)\b/gi, '')
      .replace(/\b\d+(\.\d+)?(px|pt|em|rem|%)\b/gi, '')
      .replace(/\/[\d\.]+(px|pt|em|rem|%)?/g, '')
      .trim();
    const families = clean.split(',').map(f => f.replace(/['"]/g, '').trim()).filter(Boolean);
    return families.length > 0 ? families : ['helvetica'];
  }

  _resolveFontFamily(fontStr, requestedStyle = null) {
    const families = this._parseFontFamilies(fontStr);
    const style = requestedStyle || this._resolveFontStyle(fontStr);
    const isBold = style === 'bold' || style === 'bolditalic';

    // 1. Check if any family in priority order matches a registered font in this.doc
    if (this.doc && typeof this.doc.getFontList === 'function') {
      try {
        const list = this.doc.getFontList();
        if (list) {
          const registeredKeys = Object.keys(list);
          for (const fam of families) {
            const famLower = fam.toLowerCase();
            const matchedKey = registeredKeys.find(k => {
              const kLower = k.toLowerCase();
              return kLower === famLower || kLower.replace(/[\s_-]/g, '') === famLower.replace(/[\s_-]/g, '');
            });
            if (matchedKey && Array.isArray(list[matchedKey])) {
              const availableStyles = list[matchedKey];
              // Prefer exact style match, or normal if bold not available
              const targetStyle = (isBold && availableStyles.includes('bold')) ? 'bold' : (availableStyles.includes('normal') ? 'normal' : availableStyles[0]);
              if (targetStyle) {
                try {
                  this.doc.setFont(matchedKey, targetStyle);
                  const testW = this.doc.getTextWidth('Ag1');
                  if (typeof testW === 'number' && !isNaN(testW) && testW > 0) {
                    return matchedKey;
                  }
                } catch (fontCheckErr) {
                  // Font registered in jsPDF but has broken/missing metadata; skip and fall back to standard fonts
                }
              }
            }
          }
        }
      } catch (err) {
        // ignore
      }
    }

    // 2. Standard family fallbacks based on the families in order
    for (const fam of families) {
      const fLower = fam.toLowerCase();
      if (fLower.includes('courier') || fLower.includes('mono') || fLower.includes('monospace') || fLower.includes('consolas') || fLower.includes('inconsolata') || fLower.includes('fira') || fLower.includes('jetbrains')) {
        return 'courier';
      }
      if (fLower.includes('times') || fLower.includes('roman') || (fLower.includes('serif') && !fLower.includes('sans-serif')) || fLower.includes('georgia') || fLower.includes('garamond') || fLower.includes('cambria')) {
        return 'times';
      }
      if (fLower.includes('sans-serif') || fLower.includes('inter') || fLower.includes('arial') || fLower.includes('helvetica') || fLower.includes('syne') || fLower.includes('sans') || fLower.includes('segoe') || fLower.includes('grotesk') || fLower.includes('roboto') || fLower.includes('open sans') || fLower.includes('lato') || fLower.includes('montserrat') || fLower.includes('system-ui') || fLower.includes('century gothic') || fLower.includes('isocpeur') || fLower.includes('architxt') || fLower.includes('bahnschrift') || fLower.includes('calibri')) {
        return 'helvetica';
      }
    }
    return 'helvetica';
  }

  _resolveFontStyle(fontStr) {
    const fLower = String(fontStr || '').toLowerCase();
    const isItalic = fLower.includes('italic') || fLower.includes('oblique');
    
    // Check for bold keywords or numeric weights >= 600 (e.g. 600, 700, 800, 900)
    let isBold = fLower.includes('bold') || fLower.includes('bolder');
    if (!isBold) {
      const weightMatch = fLower.match(/\b([1-9]00)\b/);
      if (weightMatch) {
        const weightNum = parseInt(weightMatch[1], 10);
        if (weightNum >= 600) {
          isBold = true;
        }
      }
    }

    if (isBold && isItalic) return 'bolditalic';
    if (isBold) return 'bold';
    if (isItalic) return 'italic';
    return 'normal';
  }

  _parseFontSize(fontStr) {
    const match = String(fontStr || '').match(/(\d+(\.\d+)?)px/i);
    if (match) return parseFloat(match[1]);
    return 10.0;
  }

  _safeSetFont(fontFamily, fontStyle) {
    try {
      this.doc.setFont(fontFamily, fontStyle);
    } catch (e) {
      try {
        this.doc.setFont(fontFamily, 'normal');
      } catch (e2) {
        try {
          this.doc.setFont('helvetica', fontStyle);
        } catch (e3) {
          this.doc.setFont('helvetica', 'normal');
        }
      }
    }
  }

  fillText(text, x, y) {
    const textStr = String(text ?? '');
    if (!textStr) return;

    const fontStyle = this._resolveFontStyle(this._state.font);
    let fontFamily = this._resolveFontFamily(this._state.font, fontStyle);
    this._safeSetFont(fontFamily, fontStyle);

    const mmSize = this._parseFontSize(this._state.font);
    const ptSize = Math.max(1.0, mmSize * 2.83465); // 1 mm = 2.83465 pt in jsPDF
    this.doc.setFontSize(ptSize);

    let textWidth = 0;
    try {
      textWidth = this.doc.getTextWidth(textStr);
    } catch (metricErr) {
      textWidth = 0;
    }

    // Zero-Blank Text Guard: If textWidth is 0, NaN, or non-positive with custom font,
    // immediately fall back to helvetica to guarantee glyphs and metrics exist!
    if (typeof textWidth !== 'number' || isNaN(textWidth) || textWidth <= 0) {
      fontFamily = 'helvetica';
      this._safeSetFont('helvetica', fontStyle);
      this.doc.setFontSize(ptSize);
      try {
        textWidth = this.doc.getTextWidth(textStr);
      } catch (e) {
        textWidth = textStr.length * (mmSize * 0.5);
      }
    }

    // Compute local alignment offset deltaU along local text reading axis
    const align = (this._state.textAlign || 'left').toLowerCase();
    let deltaU = 0;
    if (align === 'center') {
      deltaU = -textWidth / 2;
    } else if (align === 'right' || align === 'end') {
      deltaU = -textWidth;
    }

    // Compute local baseline offset deltaV perpendicular to local text axis
    const baseline = (this._state.textBaseline || 'middle').toLowerCase();
    let deltaV = 0;
    if (baseline === 'top' || baseline === 'hanging') {
      deltaV = mmSize * 0.35;
    } else if (baseline === 'bottom' || baseline === 'alphabetic' || baseline === 'ideographic') {
      deltaV = -mmSize * 0.35;
    }

    // Transform local point (x + deltaU, y + deltaV) through 2D affine matrix
    const localX = x + deltaU;
    const localY = y + deltaV;
    const pt = this._transformPoint(localX, localY);

    // Strict Viewport Boundary Clipping for PDF Text Calls:
    if (this.vpClipPoly && this.vpClipPoly.length >= 3) {
      if (this.vpClipPoly.length === 4) {
        const xmin = Math.min(this.vpClipPoly[0].x, this.vpClipPoly[1].x, this.vpClipPoly[2].x, this.vpClipPoly[3].x);
        const xmax = Math.max(this.vpClipPoly[0].x, this.vpClipPoly[1].x, this.vpClipPoly[2].x, this.vpClipPoly[3].x);
        const ymin = Math.min(this.vpClipPoly[0].y, this.vpClipPoly[1].y, this.vpClipPoly[2].y, this.vpClipPoly[3].y);
        const ymax = Math.max(this.vpClipPoly[0].y, this.vpClipPoly[1].y, this.vpClipPoly[2].y, this.vpClipPoly[3].y);

        // Discard text immediately if its insertion/transformed origin falls outside the viewport polygon
        if (pt.x < xmin - 0.2 || pt.x > xmax + 0.2 || pt.y < ymin - 0.2 || pt.y > ymax + 0.2) return;
      } else {
        if (!this._isPointInPoly(pt.x, pt.y, this.vpClipPoly)) return;
      }
    }

    const color = this._resolveColor(this._state.fillStyle || this._state.strokeStyle, false);
    this.doc.setTextColor(color || '#000000');

    // Extract rotation angle from transformation matrix [a, b, c, d, e, f]
    const m = this._state.matrix;
    const angleRad = Math.atan2(m[1], m[0]);
    const opts = {
      align: 'left',
      baseline: 'middle'
    };
    if (Math.abs(angleRad) > 1e-4) {
      opts.angle = - (angleRad * 180 / Math.PI);
    }

    // Render Drop Shadow pass for text if active
    if (this._state.shadowColor && this._state.shadowColor !== 'transparent' && this._state.shadowColor !== 'none') {
      const sColor = this._resolveColor(this._state.shadowColor, true) || '#888888';
      this.doc.setTextColor(sColor);
      const sOx = (this._state.shadowOffsetX || 0);
      const sOy = (this._state.shadowOffsetY || 0);
      try {
        this.doc.text(textStr, pt.x + sOx, pt.y + sOy, opts);
      } catch (_) {}
      this.doc.setTextColor(color || '#000000');
    }

    try {
      this.doc.text(textStr, pt.x, pt.y, opts);
    } catch (drawErr) {
      // If rendering glyph with custom font failed, fall back to standard helvetica
      try {
        this.doc.setFont('helvetica', (fontStyle === 'bold' || fontStyle === 'bolditalic') ? 'bold' : 'normal');
        this.doc.text(textStr, pt.x, pt.y, opts);
      } catch (err2) {
        console.warn('[Canvas2PDFContext] Text draw failed:', textStr, err2);
      }
    }
  }

  strokeText(text, x, y) {
    this.fillText(text, x, y);
  }

  measureText(text) {
    const textStr = String(text ?? '');
    const fontFamily = this._resolveFontFamily(this._state.font);
    const fontStyle = this._resolveFontStyle(this._state.font);
    const mmSize = this._parseFontSize(this._state.font);
    const ptSize = Math.max(1.0, mmSize * 2.83465);

    this._safeSetFont(fontFamily, fontStyle);
    this.doc.setFontSize(ptSize);
    let width = 0;
    try {
      width = this.doc.getTextWidth(textStr);
    } catch (e) {
      try {
        this.doc.setFont('helvetica', (fontStyle === 'bold' || fontStyle === 'bolditalic') ? 'bold' : 'normal');
        width = this.doc.getTextWidth(textStr);
      } catch (e2) {
        width = textStr.length * (mmSize * 0.5);
      }
    }
    return { width }; // Millimeters
  }

  // --- Convenience Helpers ---

  strokeRect(x, y, w, h) {
    this.beginPath();
    this.rect(x, y, w, h);
    this.stroke();
  }

  fillRect(x, y, w, h) {
    this.beginPath();
    this.rect(x, y, w, h);
    this.fill();
  }

  clearRect(x, y, w, h) {
    // No-op for vector PDF
  }

  createPattern() {
    return { addColorStop: () => {} };
  }

  createLinearGradient() {
    return { addColorStop: () => {} };
  }

  createRadialGradient() {
    return { addColorStop: () => {} };
  }

  drawImage(image, ...args) {
    if (!image) return;
    try {
      let sx = 0, sy = 0, sw = 0, sh = 0;
      let dx = 0, dy = 0, dw = 0, dh = 0;
      let hasSourceRect = false;

      if (args.length === 2) {
        dx = args[0]; dy = args[1];
        dw = image.width || image.naturalWidth || 100; dh = image.height || image.naturalHeight || 100;
      } else if (args.length === 4) {
        dx = args[0]; dy = args[1]; dw = args[2]; dh = args[3];
      } else if (args.length >= 8) {
        hasSourceRect = true;
        sx = args[0]; sy = args[1]; sw = args[2]; sh = args[3];
        dx = args[4]; dy = args[5]; dw = args[6]; dh = args[7];
      }
      const pt = this._transformPoint(dx, dy);
      const absW = Math.abs(dw);
      const absH = Math.abs(dh);
      const normX = Math.min(pt.x, pt.x + dw);
      const normY = Math.min(pt.y, pt.y + dh);

      // 1. Frustum Culling against Viewport Clip Boundary
      if (this.vpClipPoly && this.vpClipPoly.length >= 3) {
        let vMinX = Infinity, vMaxX = -Infinity, vMinY = Infinity, vMaxY = -Infinity;
        for (const vp of this.vpClipPoly) {
          if (vp.x < vMinX) vMinX = vp.x;
          if (vp.x > vMaxX) vMaxX = vp.x;
          if (vp.y < vMinY) vMinY = vp.y;
          if (vp.y > vMaxY) vMaxY = vp.y;
        }
        if (normX + absW < vMinX - 0.2 || normX > vMaxX + 0.2 || normY + absH < vMinY - 0.2 || normY > vMaxY + 0.2) {
          return; // Completely outside viewport
        }
      }

      // 2. Frustum Culling against Context Clip Poly
      if (this._state.clipPoly && this._state.clipPoly.length >= 3) {
        let cMinX = Infinity, cMaxX = -Infinity, cMinY = Infinity, cMaxY = -Infinity;
        for (const cp of this._state.clipPoly) {
          if (cp.x < cMinX) cMinX = cp.x;
          if (cp.x > cMaxX) cMaxX = cp.x;
          if (cp.y < cMinY) cMinY = cp.y;
          if (cp.y > cMaxY) cMaxY = cp.y;
        }
        if (normX + absW < cMinX - 0.2 || normX > cMaxX + 0.2 || normY + absH < cMinY - 0.2 || normY > cMaxY + 0.2) {
          return; // Completely outside clip poly
        }
      }

      let imgData = null;
      let format = 'PNG';
      let drawableImg = null;

      if (typeof HTMLCanvasElement !== 'undefined' && image instanceof HTMLCanvasElement) {
        imgData = image.toDataURL('image/png');
        format = 'PNG';
        drawableImg = image;
      } else if (typeof HTMLImageElement !== 'undefined' && image instanceof HTMLImageElement) {
        if (image.src) {
          imgData = image.src;
          format = (imgData.includes('.jpg') || imgData.includes('.jpeg') || imgData.startsWith('data:image/jpeg') || imgData.startsWith('data:image/jpg')) ? 'JPEG' : 'PNG';
          if (image.complete && image.naturalWidth > 0) {
            drawableImg = image;
          }
        }
      } else if (typeof image === 'string') {
        imgData = image;
        format = (imgData.includes('jpeg') || imgData.includes('jpg')) ? 'JPEG' : 'PNG';
        if (typeof document !== 'undefined') {
          const imgs = document.querySelectorAll ? document.querySelectorAll('img') : [];
          for (let i = 0; i < imgs.length; i++) {
            if (imgs[i].src === image && imgs[i].complete && imgs[i].naturalWidth > 0) {
              drawableImg = imgs[i];
              break;
            }
          }
        }
      }

      const hasShadow = !!(this._state.shadowColor && this._state.shadowColor !== 'transparent' && this._state.shadowColor !== 'none' && (this._state.shadowBlur > 0 || this._state.shadowOffsetX !== 0 || this._state.shadowOffsetY !== 0));
      const hasClip = !!((this.vpClipPoly && this.vpClipPoly.length >= 3) || (this._state.clipPoly && this._state.clipPoly.length >= 3));

      let renderedViaCanvas = false;
      if ((hasClip || hasShadow) && typeof document !== 'undefined' && drawableImg) {
        try {
          const dpiScale = 300 / 25.4; // 300 DPI high-res architectural print
          const padX = hasShadow ? Math.max(2, (this._state.shadowBlur || 0) + Math.abs(this._state.shadowOffsetX || 0)) : 0;
          const padY = hasShadow ? Math.max(2, (this._state.shadowBlur || 0) + Math.abs(this._state.shadowOffsetY || 0)) : 0;
          const totalW = absW + padX * 2;
          const totalH = absH + padY * 2;
          const cw = Math.min(4096, Math.max(16, Math.ceil(totalW * dpiScale)));
          const ch = Math.min(4096, Math.max(16, Math.ceil(totalH * dpiScale)));
          const clipCanvas = document.createElement('canvas');
          clipCanvas.width = cw;
          clipCanvas.height = ch;
          const clipCtx = clipCanvas.getContext('2d');
          if (clipCtx) {
            clipCtx.imageSmoothingEnabled = true;
            clipCtx.imageSmoothingQuality = 'high';
            clipCtx.scale(cw / totalW, ch / totalH);
            clipCtx.translate(-(normX - padX), -(normY - padY));

            if (hasShadow) {
              clipCtx.shadowColor = this._state.shadowColor;
              clipCtx.shadowBlur = this._state.shadowBlur * (cw / totalW);
              clipCtx.shadowOffsetX = this._state.shadowOffsetX * (cw / totalW);
              clipCtx.shadowOffsetY = this._state.shadowOffsetY * (ch / totalH);
            }

            // Apply Viewport Clip Boundary (e.g. Circular 32-gon or Polygon)
            if (this.vpClipPoly && this.vpClipPoly.length >= 3) {
              clipCtx.beginPath();
              clipCtx.moveTo(this.vpClipPoly[0].x, this.vpClipPoly[0].y);
              for (let i = 1; i < this.vpClipPoly.length; i++) {
                clipCtx.lineTo(this.vpClipPoly[i].x, this.vpClipPoly[i].y);
              }
              clipCtx.closePath();
              clipCtx.clip();
            }

            // Apply Context Clip Poly if active
            if (this._state.clipPoly && this._state.clipPoly.length >= 3) {
              clipCtx.beginPath();
              clipCtx.moveTo(this._state.clipPoly[0].x, this._state.clipPoly[0].y);
              for (let i = 1; i < this._state.clipPoly.length; i++) {
                clipCtx.lineTo(this._state.clipPoly[i].x, this._state.clipPoly[i].y);
              }
              clipCtx.closePath();
              clipCtx.clip();
            }

            const imgAlpha = (this._state.globalAlpha !== undefined && this._state.globalAlpha < 1.0)
              ? Math.max(0, Math.min(1, this._state.globalAlpha)) : 1.0;
            if (imgAlpha < 1.0) clipCtx.globalAlpha = imgAlpha;

            if (hasSourceRect && sw > 0 && sh > 0) {
              clipCtx.drawImage(drawableImg, sx, sy, sw, sh, normX, normY, absW, absH);
            } else {
              clipCtx.drawImage(drawableImg, normX, normY, absW, absH);
            }

            const clippedData = clipCanvas.toDataURL('image/png');
            if (this.doc && typeof this.doc.addImage === 'function') {
              this.doc.addImage(clippedData, 'PNG', normX - padX, normY - padY, totalW, totalH);
              renderedViaCanvas = true;
            }
          }
        } catch (clipErr) {
          console.warn('[Canvas2PDFContext] Masked canvas clipping failed, falling back to direct doc.addImage:', clipErr);
        }
      }

      // Direct doc.addImage fallback if not rendered via offscreen canvas
      if (!renderedViaCanvas && imgData && this.doc && typeof this.doc.addImage === 'function') {
        if (imgData.startsWith('data:image/webp') && typeof document !== 'undefined') {
          try {
            const convCanvas = document.createElement('canvas');
            convCanvas.width = (drawableImg && drawableImg.naturalWidth) || 800;
            convCanvas.height = (drawableImg && drawableImg.naturalHeight) || 600;
            const convCtx = convCanvas.getContext('2d');
            if (convCtx && drawableImg) {
              convCtx.drawImage(drawableImg, 0, 0);
              imgData = convCanvas.toDataURL('image/png');
              format = 'PNG';
            }
          } catch(e){}
        }

        const alpha = (this._state.globalAlpha !== undefined) ? Math.max(0, Math.min(1, this._state.globalAlpha)) : 1.0;
        const useGState = alpha < 1.0 && typeof this.doc.saveGraphicsState === 'function' && typeof this.doc.GState === 'function';
        if (useGState) {
          this.doc.saveGraphicsState();
          this.doc.setGState(new this.doc.GState({ opacity: alpha, 'fill-opacity': alpha }));
        }
        this.doc.addImage(imgData, format, normX, normY, absW, absH);
        if (useGState) {
          this.doc.restoreGraphicsState();
        }
      }
    } catch (e) {
      console.warn('Canvas2PDFContext.drawImage error:', e);
    }
  }
}
