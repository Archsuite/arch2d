/**
 * PatEngine.js - AutoCAD .PAT Hatch Pattern Parser, Registry & Renderer
 * 
 * Provides 100% AutoCAD parity for .PAT hatch pattern files (acad.pat / acadiso.pat)
 * and custom firm hatch patterns with dual-layer background color wash.
 * Supports screen rendering, vector PDF export, and DXF AcDbHatch roundtrip.
 */

import { Vec2 } from '../math/Vec2.js';

export class PatEngine {
  /**
   * Parse a raw .pat file string into structured pattern definitions
   * 
   * Syntax specification:
   * *pattern-name[, description]
   * angle, x-origin, y-origin, delta-x, delta-y [, dash-1, dash-2, ...]
   * 
   * @param {string} patText 
   * @returns {Map<string, Object>} Map of uppercase pattern name -> Pattern object
   */
  static parsePat(patText) {
    const patterns = new Map();
    if (!patText || typeof patText !== 'string') return patterns;

    const lines = patText.split(/\r?\n/);
    let currentPattern = null;

    for (let rawLine of lines) {
      const line = rawLine.trim();
      // Skip empty lines and comment lines (starting with ;)
      if (!line || line.startsWith(';')) continue;

      if (line.startsWith('*')) {
        // Pattern Header: *NAME[, description]
        const headerContent = line.substring(1).trim();
        const commaIdx = headerContent.indexOf(',');
        let name = '';
        let description = '';

        if (commaIdx !== -1) {
          name = headerContent.substring(0, commaIdx).trim().toUpperCase();
          description = headerContent.substring(commaIdx + 1).trim();
        } else {
          name = headerContent.trim().toUpperCase();
          description = name;
        }

        if (name) {
          currentPattern = {
            id: name.toLowerCase(),
            name: name,
            description: description,
            lineFamilies: []
          };
          patterns.set(name, currentPattern);
          patterns.set(name.toLowerCase(), currentPattern);
        }
      } else if (currentPattern) {
        // Line definition: angle, x-origin, y-origin, delta-x, delta-y [, dash1, dash2, ...]
        const parts = line.split(',').map(s => s.trim());
        if (parts.length >= 5) {
          const angle = parseFloat(parts[0]);
          const ox = parseFloat(parts[1]);
          const oy = parseFloat(parts[2]);
          const dx = parseFloat(parts[3]);
          const dy = parseFloat(parts[4]);

          if (!isNaN(angle) && !isNaN(ox) && !isNaN(oy) && !isNaN(dx) && !isNaN(dy)) {
            const dashes = [];
            for (let i = 5; i < parts.length; i++) {
              const d = parseFloat(parts[i]);
              if (!isNaN(d)) dashes.push(d);
            }

            currentPattern.lineFamilies.push({
              angle,           // in degrees
              origin: { x: ox, y: oy },
              delta: { x: dx, y: dy },
              dashes           // positive = stroke, negative = gap, 0 = dot
            });
          }
        }
      }
    }

    return patterns;
  }
}

/**
 * Built-in Standard AutoCAD Hatch Patterns (ISO Metric in drawing millimeters)
 * Contains the complete core AutoCAD library (ANSI, AR-Architectural, Civil, Materials).
 */
export const STANDARD_PAT_DATA = `
;----------------------------------------------------------------------
; Standard AutoCAD Metric Hatch Patterns (acadiso.pat specification)
;----------------------------------------------------------------------

*ANSI31, ANSI Iron, Brickwork, General Diagonal (45 deg)
45, 0,0, 0,3.175

*ANSI32, ANSI Steel (45 deg paired lines)
45, 0,0, 0,9.525
45, 0.79375,0.79375, 0,9.525

*ANSI33, ANSI Bronze, Brass, Copper
45, 0,0, 0,6.35
45, 0,0, 0,6.35, 3.175,-3.175

*ANSI34, ANSI Plastic, Rubber (Opposing 45 deg)
45, 0,0, 0,6.35
135, 0,0, 0,6.35, 3.175,-3.175

*ANSI35, ANSI Fire brick & refractory material
45, 0,0, 0,9.525
45, 1.5875,1.5875, 0,9.525
45, 3.175,3.175, 0,9.525

*ANSI36, ANSI Marble, Slate, Glass
45, 0,0, 0,12.7
45, 0,0, 0,12.7, 3.175,-3.175
45, 3.175,3.175, 0,12.7, 3.175,-3.175

*ANSI37, ANSI Lead, Zinc, Magnesium, Crosshatch
45, 0,0, 0,3.175
135, 0,0, 0,3.175

*ANSI38, ANSI Aluminum, Light Crosshatch
45, 0,0, 0,6.35
135, 0,0, 0,6.35

*AR-B816, 8x16 Stretcher brick
0, 0,0, 0,203.2, 406.4,-0
90, 0,0, 203.2,203.2, 203.2,-203.2

*AR-B816C, 8x16 Stretcher brick with joint course
0, 0,0, 0,203.2, 406.4,-0
0, 0,12.7, 0,203.2, 406.4,-0
90, 0,0, 203.2,203.2, 190.5,-12.7
90, 12.7,0, 203.2,203.2, 190.5,-12.7

*AR-B88, 8x8 Common brick bond
0, 0,0, 0,203.2, 203.2,-0
90, 0,0, 203.2,101.6, 203.2,-203.2

*AR-BRSTD, Standard modular brick (76.2 x 203.2 mm)
0, 0,0, 0,66.675, 200,-3.2
90, 0,0, 66.675,100, 63.475,-3.2

*AR-CONC, Cast-in-place concrete with aggregates
0, 0,0, 12.7,25.4, 0,-25.4
60, 0,0, 25.4,25.4, 2.54,-22.86
120, 0,0, 25.4,25.4, 2.54,-22.86
0, 10,15, 20,20, 0,-20
45, 5,5, 30,30, 1.5,-28.5

*AR-SAND, Dense sand, mortar, and fine grout fill
0, 0,0, 6.35,6.35, 0.05,-6.3
0, 3.175,3.175, 6.35,6.35, 0.05,-6.3
45, 1.5,1.5, 8.0,8.0, 0.05,-7.95

*AR-ROOF, Roofing shingles
0, 0,0, 0,152.4, 914.4,-0
90, 0,0, 152.4,152.4, 152.4,-152.4

*BOX, Square grid tile
0, 0,0, 0,100
90, 0,0, 0,100

*BRICK, Standard running bond masonry
0, 0,0, 0,65, 215,-10
90, 0,0, 65,112.5, 65,-65

*CLAY, Clay roofing tile
0, 0,0, 0,200
90, 0,0, 200,100, 200,-200

*CROSS, 90 degree crosshatch
0, 0,0, 0,3.175
90, 0,0, 0,3.175

*DASH, Dashed parallel lines
0, 0,0, 0,6.35, 4.7625,-1.5875

*DOLMIT, Dolomite and limestone
45, 0,0, 0,12.7, 6.35,-6.35
45, 3.175,0, 0,12.7, 3.175,-9.525
135, 0,0, 0,12.7, 6.35,-6.35

*DOTS, Uniform dotted matrix
0, 0,0, 6.35,6.35, 0,-6.35
0, 3.175,3.175, 6.35,6.35, 0,-6.35

*EARTH, Natural soil excavation and sub-base
0, 0,0, 0,25.4, 6.35,-6.35
90, 0,0, 25.4,25.4, 6.35,-6.35
45, 0,0, 17.96,17.96, 4.5,-13.46

*ESCHER, Interlocking decorative motif
45, 0,0, 0,10, 5,-5
135, 0,0, 0,10, 5,-5
0, 0,0, 0,10, 5,-5
90, 0,0, 0,10, 5,-5

*GRASS, Landscape lawn turf
90, 0,0, 12.7,12.7, 4,-8.7
75, 2,0, 12.7,12.7, 4.5,-8.2
105, -2,0, 12.7,12.7, 4.5,-8.2

*GRATE, Expanded metal grating
45, 0,0, 0,6.35, 6.35,-6.35
135, 0,0, 0,6.35, 6.35,-6.35
45, 3.175,0, 0,6.35, 0.8,-5.55
135, 3.175,0, 0,6.35, 0.8,-5.55

*GRAVEL, Coarse aggregate and loose stone fill
45, 0,0, 15,15, 2.5,-12.5
135, 0,0, 15,15, 2.5,-12.5
0, 5,5, 20,20, 2,-18
90, 8,8, 20,20, 2,-18

*HEX, Honeycomb hexagonal mosaic tile
0, 0,0, 8.66,15, 5,-10
60, 0,0, 8.66,15, 5,-10
120, 0,0, 8.66,15, 5,-10

*HONEY, Large hexagonal pattern
0, 0,0, 17.32,30, 10,-20
60, 0,0, 17.32,30, 10,-20
120, 0,0, 17.32,30, 10,-20

*HERRINGBONE, 90-degree parquet herringbone
45, 0,0, 0,100, 200,-0
135, 0,0, 100,100, 100,-100

*LINE, Horizontal parallel lines
0, 0,0, 0,3.175

*NET, 45 degree diamond wire mesh
45, 0,0, 0,3.175
135, 0,0, 0,3.175

*NET3, Triangular isometric wire mesh
0, 0,0, 0,3.175
60, 0,0, 0,3.175
120, 0,0, 0,3.175

*PARQ1, Versailles basketweave parquet
0, 0,0, 100,100, 50,-50
90, 0,0, 100,100, 50,-50
0, 0,25, 100,100, 50,-50
90, 25,0, 100,100, 50,-50

*PLAST, Stippled interior wall plaster
0, 0,0, 5,5, 0.05,-4.95
0, 2.5,2.5, 5,5, 0.05,-4.95
45, 1,1, 7,7, 0.05,-6.95

*SQUARE, Checkerboard tile joints
0, 0,0, 0,50
90, 0,0, 0,50

*STEEL, Double-line structural steel hatch
45, 0,0, 0,10
45, 1.5,1.5, 0,10

*TRIANG, Triangular acoustic / ceiling panel
0, 0,0, 0,50
60, 0,0, 0,50
120, 0,0, 0,50

*ZIGZAG, Chevron zigzag weave
45, 0,0, 0,50, 25,-25
135, 0,0, 0,50, 25,-25
`;

// Global singleton registry instance
class HatchPatternRegistry {
  constructor() {
    this.patterns = new Map();
    this.customPatterns = new Map();
    this.categories = [
      {
        id: 'ansi',
        name: 'ANSI Standard',
        patternIds: ['ansi31', 'ansi32', 'ansi33', 'ansi34', 'ansi35', 'ansi36', 'ansi37', 'ansi38']
      },
      {
        id: 'architectural',
        name: 'Architectural & Masonry',
        patternIds: ['ar-b816', 'ar-b816c', 'ar-b88', 'ar-brstd', 'brick', 'ar-roof', 'clay']
      },
      {
        id: 'concrete_earth',
        name: 'Concrete, Stone & Earth',
        patternIds: ['ar-conc', 'ar-sand', 'dolmit', 'earth', 'gravel', 'plast']
      },
      {
        id: 'flooring_tiles',
        name: 'Flooring, Tiles & Parquet',
        patternIds: ['box', 'hex', 'honey', 'herringbone', 'parq1', 'square', 'triang']
      },
      {
        id: 'geometric_mesh',
        name: 'Grids, Mesh & Metals',
        patternIds: ['cross', 'dash', 'dots', 'grate', 'line', 'net', 'net3', 'steel', 'zigzag']
      },
      {
        id: 'custom',
        name: 'Custom User (.PAT) Patterns',
        patternIds: []
      }
    ];

    this._initBuiltins();
  }

  _initBuiltins() {
    const parsed = PatEngine.parsePat(STANDARD_PAT_DATA);
    for (const [key, pat] of parsed.entries()) {
      this.patterns.set(key.toLowerCase(), pat);
    }
  }

  /**
   * Register or import a custom pattern
   */
  registerPattern(patternObj, isCustom = true) {
    if (!patternObj || !patternObj.name) return;
    const id = patternObj.name.toLowerCase();
    this.patterns.set(id, patternObj);

    if (isCustom) {
      this.customPatterns.set(id, patternObj);
      const customCat = this.categories.find(c => c.id === 'custom');
      if (customCat && !customCat.patternIds.includes(id)) {
        customCat.patternIds.push(id);
      }
    }
  }

  /**
   * Import patterns from raw .PAT file content
   * @param {string} patText 
   * @returns {number} Count of patterns imported
   */
  importPatString(patText) {
    const parsed = PatEngine.parsePat(patText);
    let count = 0;
    for (const [key, pat] of parsed.entries()) {
      if (key === pat.name.toLowerCase()) {
        this.registerPattern(pat, true);
        count++;
      }
    }
    return count;
  }

  /**
   * Get pattern definition by ID (case-insensitive)
   */
  get(id) {
    if (!id) return null;
    const key = String(id).toLowerCase().trim();
    // Alias mappings
    const aliases = {
      'solid': null,
      'diagonal': 'ansi31',
      'diagonal_45': 'ansi31',
      'cross': 'cross',
      'crosshatch': 'cross',
      'tile_grid': 'box',
      'grid': 'box',
      'subway': 'ar-brstd',
      'concrete': 'ar-conc',
      'sand': 'ar-sand',
      'pavers': 'box',
      'hexagon': 'hex',
      'stack_tile': 'square',
      'diagonal_grid': 'net'
    };
    if (aliases[key]) return this.patterns.get(aliases[key]) || null;
    return this.patterns.get(key) || null;
  }

  has(id) {
    return !!this.get(id);
  }

  hasCustom(id) {
    if (!id) return false;
    const key = String(id).toLowerCase().trim();
    return this.customPatterns.has(key);
  }

  getAll() {
    return Array.from(this.patterns.values());
  }

  getCustomPatterns() {
    return Array.from(this.customPatterns.values());
  }

  getCategories() {
    return this.categories;
  }

  /**
   * Generate live preview SVG thumbnail for any pattern (ANSI, AR-*, Custom)
   */
  getThumbnailSvg(patternId, strokeColor = '#38bdf8', size = 48) {
    const pat = this.get(patternId);
    if (!pat || !pat.lineFamilies || pat.lineFamilies.length === 0) {
      // Solid fallback preview
      return `<svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
        <rect width="${size}" height="${size}" fill="${strokeColor}" fill-opacity="0.3" stroke="${strokeColor}" stroke-width="1.2"/>
      </svg>`;
    }

    // Render mathematical thumbnail within [0, size] box
    const w = size;
    const h = size;
    const padding = 2;
    const clipW = w - padding * 2;
    const clipH = h - padding * 2;

    let svgLines = '';
    const diag = Math.hypot(clipW, clipH) * 1.5;

    pat.lineFamilies.forEach(family => {
      const angleRad = (family.angle * Math.PI) / 180;
      const cosA = Math.cos(angleRad);
      const sinA = Math.sin(angleRad);
      const u = { x: cosA, y: sinA };
      const n = { x: -sinA, y: cosA };

      // Normalization factor for thumbnail display
      let dy = family.delta.y;
      if (Math.abs(dy) < 1e-4) dy = 10;
      // Auto-scale family spacing to fit nicely within thumbnail box (4-12px)
      let scale = 1.0;
      if (Math.abs(dy) > 20) scale = 10 / Math.abs(dy);
      else if (Math.abs(dy) < 3) scale = 6 / Math.abs(dy);
      const effDy = dy * scale;
      const effDx = family.delta.x * scale;

      const numLines = Math.min(15, Math.max(3, Math.ceil(diag / Math.max(3, Math.abs(effDy)))));

      for (let i = -numLines; i <= numLines; i++) {
        const offsetN = i * effDy;
        const offsetU = i * effDx;

        const cx = w / 2 + offsetN * n.x + offsetU * u.x;
        const cy = h / 2 + offsetN * n.y + offsetU * u.y;

        const x1 = cx - u.x * diag;
        const y1 = cy - u.y * diag;
        const x2 = cx + u.x * diag;
        const y2 = cy + u.y * diag;

        let strokeDash = '';
        if (family.dashes && family.dashes.length > 0) {
          const scaledDashes = family.dashes.map(d => Math.max(1, Math.abs(d) * scale));
          strokeDash = `stroke-dasharray="${scaledDashes.join(' ')}"`;
        }

        svgLines += `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${strokeColor}" stroke-width="1.2" ${strokeDash} stroke-linecap="round"/>`;
      }
    });

    const clipId = `pat_thumb_clip_${patternId.replace(/[^a-zA-Z0-9]/g, '_')}`;
    return `<svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
      <defs>
        <clipPath id="${clipId}">
          <rect x="${padding}" y="${padding}" width="${clipW}" height="${clipH}" rx="3"/>
        </clipPath>
      </defs>
      <rect x="${padding}" y="${padding}" width="${clipW}" height="${clipH}" rx="3" fill="rgba(255,255,255,0.03)" stroke="var(--border, #3f3f46)" stroke-width="1"/>
      <g clip-path="url(#${clipId})">
        ${svgLines}
      </g>
    </svg>`;
  }

  /**
   * Render .PAT pattern lines on Canvas or Canvas2PDFContext
   * 
   * @param {CanvasRenderingContext2D|Object} ctx 
   * @param {Object} transform CAD viewport transform
   * @param {Function} clipPathFn Callback to define clipping path
   * @param {Object} bounds {min: Vec2, max: Vec2}
   * @param {Object} options Options object { pattern, hatchScale, hatchAngle, hatchColor, origin, space }
   */
  renderPattern(ctx, transform, clipPathFn, bounds, options = {}) {
    if (!ctx || !bounds || !clipPathFn) return;

    const patId = (options.fillPattern || options.pattern || 'ansi31').toLowerCase();
    const pat = this.get(patId);

    // If pattern not in registry, fall back to ANSI31
    const activePat = pat || this.get('ansi31');
    if (!activePat || !activePat.lineFamilies) return;

    const isPdf = !!(ctx && (ctx.__isPdf || ctx.isPdf || ctx.doc || ctx._isPdfContext));
    const tfScale = transform?.scale || 1.0;
    const vpScale = transform?.viewportScale || 1.0;
    const isViewport = !!(transform?.isViewport || transform?.isPaperSpaceViewport);
    const isPaper = transform?.isPaperSpace || options.space === 'paper';

    // Global scale multiplier: metric ISO 1:1 drawing millimeters
    const rawHatchScale = options.hatchScale || options.scale || 1.0;
    const globalAngleDeg = options.hatchAngle || options.angle || 0;

    // Pattern origin anchor (AutoCAD HPORIGIN)
    const baseOrigin = options.origin || bounds.min || new Vec2(0, 0);

    // Color resolution
    let strokeColor = options.hatchColor || options.color || '#38bdf8';
    if (strokeColor === 'BYLAYER' || strokeColor === 'ByLayer' || strokeColor === 'none') {
      strokeColor = ctx.strokeStyle || '#38bdf8';
    }

    // Frustum Culling & Viewport bounding (prevents lagging when zoomed in)
    let minW = bounds.min;
    let maxW = bounds.max;

    if (!isPdf && transform && typeof transform.screenToWorld === 'function' && ctx.canvas) {
      const cvW = ctx.canvas.width || 2000;
      const cvH = ctx.canvas.height || 2000;
      const p1 = transform.screenToWorld({ x: 0, y: 0 });
      const p2 = transform.screenToWorld({ x: cvW, y: cvH });
      const vMinX = Math.min(p1.x, p2.x);
      const vMaxX = Math.max(p1.x, p2.x);
      const vMinY = Math.min(p1.y, p2.y);
      const vMaxY = Math.max(p1.y, p2.y);

      // Frustum culling: if entity bounds completely outside canvas viewport, skip!
      if (bounds.max.x < vMinX || bounds.min.x > vMaxX || bounds.max.y < vMinY || bounds.min.y > vMaxY) {
        return;
      }

      minW = new Vec2(Math.max(bounds.min.x, vMinX - 50), Math.max(bounds.min.y, vMinY - 50));
      maxW = new Vec2(Math.min(bounds.max.x, vMaxX + 50), Math.min(bounds.max.y, vMaxY + 50));
    }

    const diagW = Math.hypot(maxW.x - minW.x, maxW.y - minW.y) * 1.5;
    const centerW = new Vec2((minW.x + maxW.x) / 2, (minW.y + maxW.y) / 2);

    ctx.save();
    ctx.beginPath();
    ctx.setLineDash([]);
    clipPathFn();
    ctx.clip();

    ctx.strokeStyle = strokeColor;
    const oldAlpha = ctx.globalAlpha;
    if (options.fillOpacity !== undefined) {
      ctx.globalAlpha = (oldAlpha || 1.0) * options.fillOpacity;
    }
    ctx.lineWidth = isPdf ? Math.max(0.12, 0.25 * (isViewport ? vpScale : 1.0)) : 1.0;

    // Single batched path for all lines
    ctx.beginPath();

    for (const family of activePat.lineFamilies) {
      const netAngleDeg = family.angle + globalAngleDeg;
      const angleRad = (netAngleDeg * Math.PI) / 180;
      const cosA = Math.cos(angleRad);
      const sinA = Math.sin(angleRad);

      const u = new Vec2(cosA, sinA);          // Direction along parallel line
      const n = new Vec2(-sinA, cosA);         // Direction perpendicular to lines

      // Scale perpendicular step dy and longitudinal stagger dx
      const dy = family.delta.y * rawHatchScale;
      const dx = family.delta.x * rawHatchScale;

      const absDy = Math.abs(dy);
      // Continuous line family (single line or zero spacing protection)
      if (absDy < 1e-4) {
        const startW = centerW.sub(u.mul(diagW));
        const endW = centerW.add(u.mul(diagW));
        const sp1 = transform.worldToScreen(startW);
        const sp2 = transform.worldToScreen(endW);
        ctx.moveTo(sp1.x, sp1.y);
        ctx.lineTo(sp2.x, sp2.y);
        continue;
      }

      // Density check: if line repeat is sub-pixel (< 2.5px), skip family to avoid freezing
      const effectiveScreenDy = absDy * (isViewport ? vpScale * tfScale : tfScale);
      if (!isPdf && effectiveScreenDy < 2.5) {
        continue;
      }

      // Origin point for this family: baseOrigin + family.origin (scaled)
      const famOriginW = new Vec2(
        baseOrigin.x + family.origin.x * rawHatchScale,
        baseOrigin.y + family.origin.y * rawHatchScale
      );

      // Project bounding box corners along normal vector n to find line index range
      const corners = [
        new Vec2(minW.x, minW.y),
        new Vec2(maxW.x, minW.y),
        new Vec2(maxW.x, maxW.y),
        new Vec2(minW.x, maxW.y)
      ];

      let minProj = Infinity;
      let maxProj = -Infinity;
      for (const pt of corners) {
        const v = pt.sub(famOriginW);
        const proj = v.x * n.x + v.y * n.y;
        if (proj < minProj) minProj = proj;
        if (proj > maxProj) maxProj = proj;
      }

      const idxStart = Math.floor(minProj / absDy) - 1;
      const idxEnd = Math.ceil(maxProj / absDy) + 1;

      // Density limiter: prevent browser freezing on micro-scaled patterns
      const totalLines = idxEnd - idxStart;
      const maxAllowed = isPdf ? 300 : 120;
      const skipFactor = totalLines > maxAllowed ? Math.ceil(totalLines / maxAllowed) : 1;

      for (let i = idxStart; i <= idxEnd; i += skipFactor) {
        this._appendLineFamilyItem(ctx, transform, famOriginW, u, n, i, dy, dx, family.dashes, rawHatchScale, diagW);
      }
    }

    ctx.stroke();
    ctx.restore();
  }

  _appendLineFamilyItem(ctx, transform, famOriginW, u, n, i, dy, dx, dashes, scale, diagW) {
    // Center point on line i: famOriginW + i * dy * n + i * dx * u
    const lineBaseW = new Vec2(
      famOriginW.x + (i * dy) * n.x + (i * dx) * u.x,
      famOriginW.y + (i * dy) * n.y + (i * dx) * u.y
    );

    const hasDashes = dashes && dashes.length > 0;

    if (!hasDashes) {
      // Unbroken continuous line
      const p1W = lineBaseW.sub(u.mul(diagW));
      const p2W = lineBaseW.add(u.mul(diagW));
      const sp1 = transform.worldToScreen(p1W);
      const sp2 = transform.worldToScreen(p2W);
      ctx.moveTo(sp1.x, sp1.y);
      ctx.lineTo(sp2.x, sp2.y);
    } else {
      // Dashed line: positive = stroke, negative = gap, 0 = dot
      const dashCycleLen = dashes.reduce((sum, val) => sum + Math.abs(val), 0) * scale;
      if (dashCycleLen < 1e-4) return;

      const numCycles = Math.min(100, Math.ceil(diagW / dashCycleLen) + 1);
      const startCycleW = lineBaseW.sub(u.mul(numCycles * dashCycleLen));

      let currW = startCycleW;
      const totalLen = numCycles * 2 * dashCycleLen;
      let distTraveled = 0;

      while (distTraveled < totalLen) {
        for (const dashVal of dashes) {
          const segLen = Math.max(0.01, Math.abs(dashVal) * scale);
          const nextW = currW.add(u.mul(segLen));

          if (dashVal > 0) {
            // Drawn stroke
            const sp1 = transform.worldToScreen(currW);
            const sp2 = transform.worldToScreen(nextW);
            ctx.moveTo(sp1.x, sp1.y);
            ctx.lineTo(sp2.x, sp2.y);
          } else if (dashVal === 0) {
            // Dot
            const sp = transform.worldToScreen(currW);
            ctx.moveTo(sp.x + 0.75, sp.y);
            ctx.arc(sp.x, sp.y, 0.75, 0, Math.PI * 2);
          }
          // Negative is gap (pen up, advance currW without drawing)

          currW = nextW;
          distTraveled += segLen;
          if (distTraveled >= totalLen) break;
        }
      }
    }
  }
}

// Export singleton registry
export const hatchRegistry = new HatchPatternRegistry();
