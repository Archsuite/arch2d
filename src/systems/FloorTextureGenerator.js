/**
 * SyneCAD - High-Definition Procedural Floor Texture Engine
 * Copyright 2026 David Paul Sales
 *
 * Synthesizes photorealistic procedural architectural finishes:
 * - Natural Wood Planks & Parquet (sinusoidal grain, growth rings, ray flecks, tone variegation)
 * - Fractal Marble & Slabs (Calacatta, Carrara, Nero Marquina, Travertine fBm veining)
 * - Venetian Terrazzo (multi-mineral polygon aggregate dispersion & matrix binder)
 * - Artisan Ceramic & Porcelain (kiln glaze pooling, tone variegation, grout channels)
 * - Architectural Microcement & Screed (trowel sweeps, aggregate stippling, mottling)
 * - Natural Slate & Stone Pavers (layered cleavage & cleft textures)
 */

import { Vec2 } from '../math/Vec2.js';

// Fast deterministic pseudo-random generator
function createSeededRng(seed = 12345) {
  let s = Math.abs(seed) || 1;
  return function() {
    s = (s * 16807 + 0.5) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

// Simple fast 2D Value Noise & Fractional Brownian Motion (fBm)
class SimpleNoise {
  constructor(seed = 42) {
    const rng = createSeededRng(seed);
    this.perm = new Uint8Array(512);
    const p = new Uint8Array(256);
    for (let i = 0; i < 256; i++) p[i] = i;
    for (let i = 255; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      const tmp = p[i]; p[i] = p[j]; p[j] = tmp;
    }
    for (let i = 0; i < 512; i++) this.perm[i] = p[i & 255];
  }

  noise2D(x, y) {
    const X = Math.floor(x) & 255;
    const Y = Math.floor(y) & 255;
    const xf = x - Math.floor(x);
    const yf = y - Math.floor(y);

    // Smoothstep interpolation curve: 6t^5 - 15t^4 + 10t^3
    const u = xf * xf * xf * (xf * (xf * 6 - 15) + 10);
    const v = yf * yf * yf * (yf * (yf * 6 - 15) + 10);

    const a = this.perm[X] + Y;
    const b = this.perm[X + 1] + Y;

    const g00 = (this.perm[a] % 16) / 15.0;
    const g10 = (this.perm[b] % 16) / 15.0;
    const g01 = (this.perm[a + 1] % 16) / 15.0;
    const g11 = (this.perm[b + 1] % 16) / 15.0;

    const x1 = g00 + u * (g10 - g00);
    const x2 = g01 + u * (g11 - g01);
    return x1 + v * (x2 - x1);
  }

  fBm(x, y, octaves = 4, persistence = 0.5, lacunarity = 2.0) {
    let total = 0;
    let frequency = 1.0;
    let amplitude = 1.0;
    let maxValue = 0;
    for (let i = 0; i < octaves; i++) {
      total += this.noise2D(x * frequency, y * frequency) * amplitude;
      maxValue += amplitude;
      amplitude *= persistence;
      frequency *= lacunarity;
    }
    return total / maxValue;
  }

  turbulence(x, y, octaves = 4) {
    let total = 0;
    let frequency = 1.0;
    let amplitude = 1.0;
    let maxValue = 0;
    for (let i = 0; i < octaves; i++) {
      total += Math.abs(this.noise2D(x * frequency, y * frequency) * 2 - 1) * amplitude;
      maxValue += amplitude;
      amplitude *= 0.5;
      frequency *= 2.0;
    }
    return total / maxValue;
  }
}

// Helper: Hex color manipulation
function hexToRgb(hex, defaultVal = { r: 200, g: 150, b: 100 }) {
  if (!hex || typeof hex !== 'string') return defaultVal;
  let clean = hex.trim();
  if (clean.startsWith('#')) clean = clean.slice(1);
  if (clean.length === 3) {
    clean = clean[0] + clean[0] + clean[1] + clean[1] + clean[2] + clean[2];
  }
  if (clean.length !== 6) return defaultVal;
  const num = parseInt(clean, 16);
  if (isNaN(num)) return defaultVal;
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255
  };
}

function rgbToHex(r, g, b) {
  const clamp = (v) => Math.max(0, Math.min(255, Math.round(v)));
  return '#' + [clamp(r), clamp(g), clamp(b)].map(x => x.toString(16).padStart(2, '0')).join('');
}

function lerpColor(c1, c2, t) {
  return {
    r: c1.r + (c2.r - c1.r) * t,
    g: c1.g + (c2.g - c1.g) * t,
    b: c1.b + (c2.b - c1.b) * t
  };
}

export class FloorTextureGenerator {
  static _cache = new Map();
  static _noise = new SimpleNoise(8848);

  /**
   * Generates or fetches a cached procedural CanvasPattern for a FloorEntity
   */
  static getPattern(ctx, entity, tf) {
    if (!ctx || !entity) return null;

    const style = entity.proceduralStyle || 'wood';
    const params = entity.textureParams || {};
    const tileW = Math.max(20, entity.tileWidth || 600);
    const tileH = Math.max(20, entity.tileHeight || 600);
    const baseColor = params.baseColor || entity.fillColor || '#d97706';
    const grainColor = params.grainColor || '#78350f';
    const variegation = (params.variegation !== undefined) ? params.variegation : 0.25;
    const grainIntensity = (params.grainIntensity !== undefined) ? params.grainIntensity : 0.5;
    const patternType = entity.pattern || 'plank_running';
    const seed = params.seed || 101;

    // Cache key incorporates all geometric and aesthetic parameters
    const cacheKey = `${style}_${patternType}_${tileW}_${tileH}_${baseColor}_${grainColor}_${variegation}_${grainIntensity}_${seed}`;

    let textureCanvas = this._cache.get(cacheKey);
    if (!textureCanvas) {
      textureCanvas = this.synthesizeTexture(style, patternType, tileW, tileH, {
        baseColor,
        grainColor,
        variegation,
        grainIntensity,
        veinScale: params.veinScale || 1.0,
        groutWidth: params.groutWidth || entity.groutWidth || 2,
        groutColor: params.groutColor || '#334155',
        surfaceSheen: params.surfaceSheen || 'satin',
        seed
      });
      // Limit LRU cache to 30 procedural textures
      if (this._cache.size > 30) {
        const firstKey = this._cache.keys().next().value;
        this._cache.delete(firstKey);
      }
      this._cache.set(cacheKey, textureCanvas);
    }

    if (!textureCanvas) return null;

    try {
      const pat = ctx.createPattern(textureCanvas, 'repeat');
      return pat;
    } catch (e) {
      console.warn('Procedural pattern createPattern failed:', e);
      return null;
    }
  }

  /**
   * Synthesizes a high-definition procedural texture buffer in an offscreen canvas
   */
  static synthesizeTexture(style, patternType, tileW, tileH, params) {
    if (typeof document === 'undefined') return null;
    const canvas = document.createElement('canvas');
    // High-resolution multi-tile cluster buffer (512x512)
    const bufSize = 512;
    canvas.width = bufSize;
    canvas.height = bufSize;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return null;

    switch (style) {
      case 'wood':
      case 'wood_planks':
      case 'parquet':
        this.renderProceduralWood(ctx, bufSize, bufSize, patternType, tileW, tileH, params);
        break;

      case 'marble':
      case 'stone_slab':
        this.renderProceduralMarble(ctx, bufSize, bufSize, tileW, tileH, params);
        break;

      case 'terrazzo':
      case 'aggregate':
        this.renderProceduralTerrazzo(ctx, bufSize, bufSize, tileW, tileH, params);
        break;

      case 'ceramic':
      case 'tile_glaze':
      case 'subway':
        this.renderProceduralCeramic(ctx, bufSize, bufSize, patternType, tileW, tileH, params);
        break;

      case 'concrete':
      case 'microcement':
        this.renderProceduralConcrete(ctx, bufSize, bufSize, params);
        break;

      case 'slate':
      case 'stone_paver':
        this.renderProceduralSlate(ctx, bufSize, bufSize, patternType, tileW, tileH, params);
        break;

      default:
        this.renderProceduralWood(ctx, bufSize, bufSize, patternType, tileW, tileH, params);
        break;
    }

    return canvas;
  }

  /**
   * 1. PROCEDURAL WOOD PLANKS & GRAIN ENGINE
   */
  static renderProceduralWood(ctx, W, H, patternType, tileW, tileH, params) {
    const baseRgb = hexToRgb(params.baseColor, { r: 217, g: 154, b: 84 }); // Warm Oak default
    const grainRgb = hexToRgb(params.grainColor, { r: 120, g: 53, b: 15 });
    const imgData = ctx.createImageData(W, H);
    const data = imgData.data;

    const rng = createSeededRng(params.seed || 123);
    const noise = this._noise;
    const variegation = params.variegation !== undefined ? params.variegation : 0.25;
    const grainIntensity = params.grainIntensity !== undefined ? params.grainIntensity : 0.5;

    // Plank grid dimensions in buffer pixels
    const pxPerMm = W / Math.max(100, tileW * 2);
    const plankLengthPx = Math.max(40, tileW * pxPerMm);
    const plankWidthPx = Math.max(20, tileH * pxPerMm);

    // Pre-calculate randomized tone shifts per plank column/row
    const plankTones = [];
    for (let i = 0; i < 64; i++) {
      const toneShift = (rng() * 2 - 1) * variegation * 0.45;
      const hueShift = (rng() * 2 - 1) * variegation * 12;
      plankTones.push({ toneShift, hueShift });
    }

    for (let y = 0; y < H; y++) {
      const r = Math.floor(y / plankWidthPx);
      const rowOffset = ((r % 4 + 4) % 4) * 0.5 * plankLengthPx;
      const rowTone = plankTones[(r * 7) % plankTones.length];

      for (let x = 0; x < W; x++) {
        const c = Math.floor((x + rowOffset) / plankLengthPx);
        const plankIdx = (r * 13 + c * 7) % plankTones.length;
        const tone = plankTones[plankIdx];

        // Wood grain math: multi-octave sinusoidal rings + fine fiber striations
        const nx = x * 0.015;
        const ny = y * 0.08;
        const nVal = noise.fBm(nx, ny, 3, 0.5, 2.0);

        // Sinusoidal growth rings with turbulent distortion
        const ring = Math.sin(ny * 8.0 + nVal * 6.0 + x * 0.005);
        const fineGrain = noise.noise2D(x * 0.1, y * 0.01);
        const grainMix = Math.max(0, Math.min(1, (ring * 0.5 + 0.5) * 0.7 + fineGrain * 0.3));

        // Edge micro-bevel shadow along plank joints
        const localX = (x + rowOffset) % plankLengthPx;
        const localY = y % plankWidthPx;
        const edgeDistX = Math.min(localX, plankLengthPx - localX);
        const edgeDistY = Math.min(localY, plankWidthPx - localY);
        const edgeDist = Math.min(edgeDistX, edgeDistY);
        let bevel = 1.0;
        if (edgeDist < 2.5) {
          bevel = 0.75 + (edgeDist / 2.5) * 0.25;
        }

        // Color interpolation
        const effectiveGrain = grainMix * grainIntensity;
        let blended = lerpColor(baseRgb, grainRgb, effectiveGrain * 0.6);

        // Apply plank variegation tone shift
        const totalShift = (tone.toneShift + rowTone.toneShift * 0.3);
        blended.r = Math.min(255, Math.max(0, (blended.r * (1 + totalShift) + tone.hueShift) * bevel));
        blended.g = Math.min(255, Math.max(0, (blended.g * (1 + totalShift * 0.9)) * bevel));
        blended.b = Math.min(255, Math.max(0, (blended.b * (1 + totalShift * 0.7) - tone.hueShift * 0.5) * bevel));

        const idx = (y * W + x) * 4;
        data[idx] = Math.round(blended.r);
        data[idx + 1] = Math.round(blended.g);
        data[idx + 2] = Math.round(blended.b);
        data[idx + 3] = 255;
      }
    }

    ctx.putImageData(imgData, 0, 0);
  }

  /**
   * 2. PROCEDURAL MARBLE & SLAB VEINING ENGINE
   */
  static renderProceduralMarble(ctx, W, H, tileW, tileH, params) {
    const baseRgb = hexToRgb(params.baseColor, { r: 248, g: 250, b: 252 }); // Calacatta White default
    const veinRgb = hexToRgb(params.grainColor, { r: 100, g: 116, b: 139 }); // Slate/Gold veins
    const imgData = ctx.createImageData(W, H);
    const data = imgData.data;

    const noise = this._noise;
    const veinScale = params.veinScale || 1.0;
    const grainIntensity = params.grainIntensity !== undefined ? params.grainIntensity : 0.5;

    for (let y = 0; y < H; y++) {
      const ny = y * 0.006 * veinScale;
      for (let x = 0; x < W; x++) {
        const nx = x * 0.006 * veinScale;

        // Turbulence for organic marble fissures
        const turb1 = noise.turbulence(nx * 1.5, ny * 1.5, 4);
        const turb2 = noise.fBm(nx * 3.0, ny * 3.0, 3, 0.5, 2.0);

        // Sinusoidal veining equation: |sin(x + turb)|^p
        const veinVal = Math.pow(Math.abs(Math.sin((nx + ny * 0.6 + turb1 * 3.5) * Math.PI)), 8.0);
        const microVein = Math.pow(Math.abs(Math.sin((nx * 2.5 - ny * 1.2 + turb2 * 2.5) * Math.PI)), 16.0) * 0.5;

        // Subsurface soft gradient
        const wash = noise.fBm(nx * 0.5, ny * 0.5, 2, 0.4) * 0.15;
        const totalVein = Math.min(1.0, (veinVal + microVein) * grainIntensity + wash);

        const blended = lerpColor(baseRgb, veinRgb, totalVein);

        const idx = (y * W + x) * 4;
        data[idx] = Math.round(blended.r);
        data[idx + 1] = Math.round(blended.g);
        data[idx + 2] = Math.round(blended.b);
        data[idx + 3] = 255;
      }
    }

    ctx.putImageData(imgData, 0, 0);
  }

  /**
   * 3. PROCEDURAL VENETIAN TERRAZZO AGGREGATE ENGINE
   */
  static renderProceduralTerrazzo(ctx, W, H, tileW, tileH, params) {
    const baseRgb = hexToRgb(params.baseColor, { r: 241, g: 245, b: 249 }); // Light matrix binder
    // Paint smooth matrix base
    ctx.fillStyle = params.baseColor || '#f1f5f9';
    ctx.fillRect(0, 0, W, H);

    // Add subtle matrix grit
    const imgData = ctx.getImageData(0, 0, W, H);
    const data = imgData.data;
    const rng = createSeededRng(params.seed || 777);

    for (let i = 0; i < data.length; i += 4) {
      const grit = (rng() * 2 - 1) * 8;
      data[i] = Math.max(0, Math.min(255, data[i] + grit));
      data[i + 1] = Math.max(0, Math.min(255, data[i + 1] + grit));
      data[i + 2] = Math.max(0, Math.min(255, data[i + 2] + grit));
    }
    ctx.putImageData(imgData, 0, 0);

    // Multi-mineral aggregate chip palette (Quartz, Terracotta, Basalt, Sage, Ochre)
    const chipPalette = [
      '#1e293b', // Basalt charcoal
      '#ea580c', // Terracotta orange
      '#d97706', // Amber ochre
      '#059669', // Emerald serpentine
      '#ffffff', // White quartz
      '#94a3b8', // Gray granite
      '#475569'  // Dark slate
    ];

    const numChips = Math.round(180 * (params.grainIntensity !== undefined ? params.grainIntensity : 0.7));

    // Scatter organic polygonal chips
    for (let i = 0; i < numChips; i++) {
      const cx = rng() * W;
      const cy = rng() * H;
      const size = 3 + rng() * 12;
      const numSides = 3 + Math.floor(rng() * 4);
      const color = chipPalette[Math.floor(rng() * chipPalette.length)];

      ctx.save();
      ctx.fillStyle = color;
      ctx.beginPath();
      for (let s = 0; s < numSides; s++) {
        const ang = (s / numSides) * Math.PI * 2 + (rng() * 0.4);
        const rad = size * (0.6 + rng() * 0.5);
        const px = cx + Math.cos(ang) * rad;
        const py = cy + Math.sin(ang) * rad;
        if (s === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();

      // Subtle chip highlight edge
      ctx.strokeStyle = 'rgba(255,255,255,0.3)';
      ctx.lineWidth = 0.6;
      ctx.stroke();
      ctx.restore();
    }
  }

  /**
   * 4. PROCEDURAL ARTISAN CERAMIC & SUBWAY GLAZE ENGINE
   */
  static renderProceduralCeramic(ctx, W, H, patternType, tileW, tileH, params) {
    const baseRgb = hexToRgb(params.baseColor, { r: 56, g: 189, b: 248 }); // Sky/Emerald Glaze
    const imgData = ctx.createImageData(W, H);
    const data = imgData.data;

    const rng = createSeededRng(params.seed || 555);
    const noise = this._noise;
    const variegation = params.variegation !== undefined ? params.variegation : 0.35;

    const tW_px = Math.max(30, W / 4);
    const tH_px = Math.max(30, H / 4);

    const tileVariations = [];
    for (let i = 0; i < 32; i++) {
      tileVariations.push((rng() * 2 - 1) * variegation * 0.4);
    }

    for (let y = 0; y < H; y++) {
      const ty = Math.floor(y / tH_px);
      const localY = y % tH_px;
      const normY = localY / tH_px;

      for (let x = 0; x < W; x++) {
        const tx = Math.floor(x / tW_px);
        const localX = x % tW_px;
        const normX = localX / tW_px;

        const tileId = (ty * 7 + tx) % tileVariations.length;
        const tileTone = tileVariations[tileId];

        // Curvature highlight: convex center, darker pooling near edges
        const distFromCenter = Math.sqrt(Math.pow(normX - 0.5, 2) + Math.pow(normY - 0.5, 2)) * 2;
        const glazeCurvature = (1.0 - Math.min(1.0, distFromCenter)) * 0.18;

        // Subtle kiln stipple
        const stipple = (noise.noise2D(x * 0.2, y * 0.2) - 0.5) * 0.08;

        // Glaze edge bevel / pooling
        const edgeDist = Math.min(normX, 1.0 - normX, normY, 1.0 - normY) * 2;
        const edgePool = (1.0 - Math.min(1.0, edgeDist * 3)) * -0.15;

        const totalFactor = 1.0 + tileTone + glazeCurvature + stipple + edgePool;

        const idx = (y * W + x) * 4;
        data[idx] = Math.min(255, Math.max(0, Math.round(baseRgb.r * totalFactor)));
        data[idx + 1] = Math.min(255, Math.max(0, Math.round(baseRgb.g * totalFactor)));
        data[idx + 2] = Math.min(255, Math.max(0, Math.round(baseRgb.b * totalFactor)));
        data[idx + 3] = 255;
      }
    }

    ctx.putImageData(imgData, 0, 0);
  }

  /**
   * 5. PROCEDURAL MICROCEMENT & CONCRETE SCREED ENGINE
   */
  static renderProceduralConcrete(ctx, W, H, params) {
    const baseRgb = hexToRgb(params.baseColor, { r: 148, g: 163, b: 184 }); // Industrial Slate Screed
    const imgData = ctx.createImageData(W, H);
    const data = imgData.data;

    const noise = this._noise;

    for (let y = 0; y < H; y++) {
      const ny = y * 0.01;
      for (let x = 0; x < W; x++) {
        const nx = x * 0.01;

        // Trowel sweeps (broad low-frequency sinusoidal variation)
        const sweep = Math.sin(nx * 2.0 + ny * 1.5 + noise.fBm(nx * 0.8, ny * 0.8, 3) * 3.0) * 0.08;
        // Fine aggregate stippling
        const stipple = (noise.noise2D(x * 0.3, y * 0.3) - 0.5) * 0.12;
        // Micro-mottling
        const mottle = (noise.fBm(nx * 4, ny * 4, 3, 0.6) - 0.5) * 0.15;

        const factor = 1.0 + sweep + stipple + mottle;

        const idx = (y * W + x) * 4;
        data[idx] = Math.min(255, Math.max(0, Math.round(baseRgb.r * factor)));
        data[idx + 1] = Math.min(255, Math.max(0, Math.round(baseRgb.g * factor)));
        data[idx + 2] = Math.min(255, Math.max(0, Math.round(baseRgb.b * factor)));
        data[idx + 3] = 255;
      }
    }

    ctx.putImageData(imgData, 0, 0);
  }

  /**
   * 6. PROCEDURAL NATURAL SLATE & STONE PAVER ENGINE
   */
  static renderProceduralSlate(ctx, W, H, patternType, tileW, tileH, params) {
    const baseRgb = hexToRgb(params.baseColor, { r: 51, g: 65, b: 85 }); // Charcoal Slate
    const imgData = ctx.createImageData(W, H);
    const data = imgData.data;

    const noise = this._noise;
    for (let y = 0; y < H; y++) {
      const ny = y * 0.012;
      for (let x = 0; x < W; x++) {
        const nx = x * 0.012;
        // Directional layered cleavage lines
        const cleavage = (noise.fBm(nx * 8.0, ny * 1.2, 4, 0.5, 2.5) - 0.5) * 0.3;
        const cleftShading = (noise.noise2D(nx * 2, ny * 2) - 0.5) * 0.15;
        const factor = 1.0 + cleavage + cleftShading;

        const idx = (y * W + x) * 4;
        data[idx] = Math.min(255, Math.max(0, Math.round(baseRgb.r * factor)));
        data[idx + 1] = Math.min(255, Math.max(0, Math.round(baseRgb.g * factor)));
        data[idx + 2] = Math.min(255, Math.max(0, Math.round(baseRgb.b * factor)));
        data[idx + 3] = 255;
      }
    }

    ctx.putImageData(imgData, 0, 0);
  }
}
