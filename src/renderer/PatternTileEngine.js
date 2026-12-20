// src/renderer/PatternTileEngine.js
// High-performance GPU Pattern Tile Cache for 2D CAD Hatch Fills

export class PatternTileEngine {
  static _patternCache = new Map();
  static _tileCanvasCache = new Map();
  static _maxCacheSize = 256;

  /**
   * Generates or retrieves a cached CanvasPattern object aligned to World Space.
   * @param {CanvasRenderingContext2D} ctx - Target canvas rendering context
   * @param {string} pattern - Pattern identifier (e.g. 'ansi31', 'ansi32', 'concrete', etc.)
   * @param {string} color - Stroke/fill color (hex, rgb, or css color)
   * @param {number} worldSpacing - World spacing in mm (default ~100mm)
   * @param {number} angleRad - Rotation angle in radians
   * @param {Vec2|{x:number, y:number}} worldOrigin - World alignment origin
   * @param {Object} transform - Current viewport transform object (scale, originX, originY, worldToScreen)
   * @returns {CanvasPattern|null}
   */
  static getPattern(ctx, pattern, color, worldSpacing, angleRad, worldOrigin, transform) {
    if (!ctx || !pattern || pattern === 'none' || pattern === 'solid') return null;

    const tfScale = transform?.scale || 1.0;
    const vpScale = transform?.viewportScale || 1.0;
    const isViewport = !!(transform?.isViewport || transform?.isPaperSpaceViewport || transform?.viewportScale);
    const effectiveScale = isViewport ? (vpScale * tfScale) : tfScale;

    // Standard tile resolution: 64px base tile
    const tileSize = 64;
    const cacheKey = `${pattern}_${color}_${tileSize}`;

    let tileCanvas = this._tileCanvasCache.get(cacheKey);
    if (!tileCanvas) {
      tileCanvas = this._createTileCanvas(pattern, color, tileSize);
      if (tileCanvas) {
        if (this._tileCanvasCache.size > this._maxCacheSize) {
          const firstKey = this._tileCanvasCache.keys().next().value;
          this._tileCanvasCache.delete(firstKey);
        }
        this._tileCanvasCache.set(cacheKey, tileCanvas);
      }
    }

    if (!tileCanvas) return null;

    let canvasPattern = ctx.createPattern(tileCanvas, 'repeat');
    if (!canvasPattern) return null;

    // Apply World-Space Matrix Transformation to lock tiles to geometry without swimming
    if (typeof canvasPattern.setTransform === 'function') {
      try {
        const matrix = new DOMMatrix();
        
        // 1. Position origin in screen space
        const scrOrig = transform.worldToScreen ? transform.worldToScreen(worldOrigin) : { x: 0, y: 0 };
        matrix.translateSelf(scrOrig.x, scrOrig.y);

        // 2. Apply pattern rotation
        if (angleRad) {
          matrix.rotateSelf(- (angleRad * 180 / Math.PI));
        }

        // 3. Scale tile relative to world spacing
        // Tile represents 'tileSize' pixels representing 'worldSpacing' mm
        const tileScaleFactor = (worldSpacing * effectiveScale) / tileSize;
        matrix.scaleSelf(tileScaleFactor, tileScaleFactor);

        canvasPattern.setTransform(matrix);
      } catch (err) {
        // Fallback for environments where DOMMatrix is restricted
      }
    }

    return canvasPattern;
  }

  /**
   * Renders a seamless repeatable pattern tile to an offscreen canvas.
   */
  static _createTileCanvas(pattern, color, size) {
    if (typeof document === 'undefined') return null;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    ctx.clearRect(0, 0, size, size);
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = 1.5;
    ctx.lineCap = 'square';

    const s = size;

    switch (pattern) {
      case 'ansi31': // 45° single diagonal
        ctx.beginPath();
        ctx.moveTo(0, s); ctx.lineTo(s, 0);
        ctx.moveTo(-s, s); ctx.lineTo(0, 0);
        ctx.moveTo(0, 2 * s); ctx.lineTo(2 * s, 0);
        ctx.stroke();
        break;

      case 'steel': // 45° double diagonal
        ctx.beginPath();
        const gap = s * 0.22;
        ctx.moveTo(0, s); ctx.lineTo(s, 0);
        ctx.moveTo(gap, s); ctx.lineTo(s, gap);
        ctx.moveTo(-s, s); ctx.lineTo(0, 0);
        ctx.moveTo(-s + gap, s); ctx.lineTo(0, gap);
        ctx.moveTo(0, 2 * s); ctx.lineTo(2 * s, 0);
        ctx.moveTo(gap, 2 * s); ctx.lineTo(2 * s, gap);
        ctx.stroke();
        break;

      case 'aluminum': // 45° triple diagonal
        ctx.beginPath();
        const g1 = s * 0.18, g2 = s * 0.36;
        for (let off of [-s, 0, s]) {
          ctx.moveTo(off, s); ctx.lineTo(off + s, 0);
          ctx.moveTo(off + g1, s); ctx.lineTo(off + s + g1, 0);
          ctx.moveTo(off + g2, s); ctx.lineTo(off + s + g2, 0);
        }
        ctx.stroke();
        break;

      case 'tile_grid':
      case 'ansi32': // Orthogonal floor tile grid
        ctx.beginPath();
        ctx.moveTo(0, 0); ctx.lineTo(s, 0);
        ctx.moveTo(0, s); ctx.lineTo(s, s);
        ctx.moveTo(0, 0); ctx.lineTo(0, s);
        ctx.moveTo(s, 0); ctx.lineTo(s, s);
        ctx.stroke();
        break;

      case 'stack_tile': // Stack bond vertical & horizontal tile joints
        ctx.beginPath();
        ctx.moveTo(0, 0); ctx.lineTo(s, 0);
        ctx.moveTo(0, s * 0.5); ctx.lineTo(s, s * 0.5);
        ctx.moveTo(0, s); ctx.lineTo(s, s);
        ctx.moveTo(0, 0); ctx.lineTo(0, s);
        ctx.moveTo(s * 0.333, 0); ctx.lineTo(s * 0.333, s);
        ctx.moveTo(s * 0.666, 0); ctx.lineTo(s * 0.666, s);
        ctx.moveTo(s, 0); ctx.lineTo(s, s);
        ctx.stroke();
        break;

      case 'diagonal_grid':
      case 'ansi37': // 45° Diamond crosshatch
        ctx.beginPath();
        ctx.moveTo(0, s); ctx.lineTo(s, 0);
        ctx.moveTo(0, 0); ctx.lineTo(s, s);
        ctx.moveTo(-s, s); ctx.lineTo(0, 0);
        ctx.moveTo(0, 2 * s); ctx.lineTo(2 * s, 0);
        ctx.moveTo(-s, 0); ctx.lineTo(0, s);
        ctx.moveTo(0, -s); ctx.lineTo(s, 0);
        ctx.stroke();
        break;

      case 'subway':
      case 'brick': // Running bond masonry / subway tile
        ctx.beginPath();
        // Bed joints (horizontal)
        ctx.moveTo(0, 0); ctx.lineTo(s, 0);
        ctx.moveTo(0, s / 2); ctx.lineTo(s, s / 2);
        ctx.moveTo(0, s); ctx.lineTo(s, s);
        // Head joints (vertical staggered)
        ctx.moveTo(0, 0); ctx.lineTo(0, s / 2);
        ctx.moveTo(s, 0); ctx.lineTo(s, s / 2);
        ctx.moveTo(s / 2, s / 2); ctx.lineTo(s / 2, s);
        ctx.stroke();
        break;

      case 'glazed_brick': // Stack bond
        ctx.beginPath();
        ctx.moveTo(0, 0); ctx.lineTo(s, 0);
        ctx.moveTo(0, s / 2); ctx.lineTo(s, s / 2);
        ctx.moveTo(0, s); ctx.lineTo(s, s);
        ctx.moveTo(0, 0); ctx.lineTo(0, s);
        ctx.moveTo(s / 2, 0); ctx.lineTo(s / 2, s);
        ctx.moveTo(s, 0); ctx.lineTo(s, s);
        ctx.stroke();
        break;

      case 'sand':
      case 'dots': // Sand / Stippled aggregate
        ctx.beginPath();
        const dotCoords = [
          [0.2, 0.25], [0.75, 0.15], [0.5, 0.45], [0.85, 0.65],
          [0.3, 0.75], [0.15, 0.85], [0.65, 0.85], [0.4, 0.1],
          [0.1, 0.4], [0.6, 0.3], [0.9, 0.35], [0.35, 0.95]
        ];
        dotCoords.forEach(([dx, dy]) => {
          ctx.moveTo(dx * s + 1.2, dy * s);
          ctx.arc(dx * s, dy * s, 1.2, 0, Math.PI * 2);
        });
        ctx.fill();
        break;

      case 'plaster_stipple': // Fine plaster & sand stipple
        ctx.beginPath();
        const plasterDots = [
          [0.15, 0.18], [0.45, 0.12], [0.8, 0.22], [0.28, 0.4],
          [0.65, 0.38], [0.92, 0.55], [0.12, 0.68], [0.48, 0.62],
          [0.78, 0.75], [0.35, 0.88], [0.62, 0.92], [0.05, 0.95]
        ];
        plasterDots.forEach(([dx, dy]) => {
          ctx.moveTo(dx * s + 0.9, dy * s);
          ctx.arc(dx * s, dy * s, 0.9, 0, Math.PI * 2);
        });
        ctx.fill();
        break;

      case 'concrete': // Concrete aggregates + sand
        // 1. Triangular aggregate gravels
        ctx.beginPath();
        ctx.moveTo(s * 0.2, s * 0.3); ctx.lineTo(s * 0.3, s * 0.2); ctx.lineTo(s * 0.32, s * 0.35); ctx.closePath();
        ctx.moveTo(s * 0.7, s * 0.6); ctx.lineTo(s * 0.8, s * 0.55); ctx.lineTo(s * 0.75, s * 0.72); ctx.closePath();
        ctx.moveTo(s * 0.5, s * 0.8); ctx.lineTo(s * 0.62, s * 0.85); ctx.lineTo(s * 0.55, s * 0.92); ctx.closePath();
        ctx.moveTo(s * 0.85, s * 0.25); ctx.lineTo(s * 0.92, s * 0.18); ctx.lineTo(s * 0.95, s * 0.3); ctx.closePath();
        ctx.stroke();
        // 2. Sand dots
        ctx.beginPath();
        [[0.15, 0.65], [0.45, 0.25], [0.8, 0.2], [0.35, 0.6], [0.85, 0.85], [0.1, 0.1], [0.6, 0.45]].forEach(([dx, dy]) => {
          ctx.moveTo(dx * s + 1.1, dy * s);
          ctx.arc(dx * s, dy * s, 1.1, 0, Math.PI * 2);
        });
        ctx.fill();
        break;

      case 'terrazzo': // Venetian Terrazzo aggregate chips
        ctx.beginPath();
        // Angular mineral chips
        ctx.moveTo(s * 0.18, s * 0.2); ctx.lineTo(s * 0.28, s * 0.15); ctx.lineTo(s * 0.25, s * 0.3); ctx.closePath();
        ctx.moveTo(s * 0.65, s * 0.22); ctx.lineTo(s * 0.78, s * 0.18); ctx.lineTo(s * 0.72, s * 0.32); ctx.closePath();
        ctx.moveTo(s * 0.4, s * 0.5); ctx.lineTo(s * 0.52, s * 0.45); ctx.lineTo(s * 0.48, s * 0.6); ctx.closePath();
        ctx.moveTo(s * 0.15, s * 0.75); ctx.lineTo(s * 0.3, s * 0.7); ctx.lineTo(s * 0.22, s * 0.88); ctx.closePath();
        ctx.moveTo(s * 0.75, s * 0.7); ctx.lineTo(s * 0.88, s * 0.65); ctx.lineTo(s * 0.82, s * 0.85); ctx.closePath();
        ctx.fill();
        ctx.beginPath();
        [[0.48, 0.2], [0.88, 0.45], [0.1, 0.5], [0.55, 0.8], [0.9, 0.92]].forEach(([dx, dy]) => {
          ctx.moveTo(dx * s + 1.3, dy * s);
          ctx.arc(dx * s, dy * s, 1.3, 0, Math.PI * 2);
        });
        ctx.fill();
        break;

      case 'microcement': // Polished microcement screed with subtle surface movement
        ctx.beginPath();
        ctx.lineWidth = 1.0;
        ctx.moveTo(0, s * 0.35); ctx.bezierCurveTo(s * 0.3, s * 0.3, s * 0.7, s * 0.4, s, s * 0.35);
        ctx.moveTo(0, s * 0.7); ctx.bezierCurveTo(s * 0.4, s * 0.75, s * 0.6, s * 0.65, s, s * 0.7);
        ctx.stroke();
        break;

      case 'gravel': // Coarse gravel pebbles
        ctx.beginPath();
        ctx.moveTo(s * 0.2, s * 0.2); ctx.lineTo(s * 0.35, s * 0.15); ctx.lineTo(s * 0.4, s * 0.3); ctx.lineTo(s * 0.25, s * 0.35); ctx.closePath();
        ctx.moveTo(s * 0.65, s * 0.5); ctx.lineTo(s * 0.8, s * 0.45); ctx.lineTo(s * 0.85, s * 0.65); ctx.lineTo(s * 0.7, s * 0.7); ctx.closePath();
        ctx.moveTo(s * 0.25, s * 0.7); ctx.lineTo(s * 0.4, s * 0.65); ctx.lineTo(s * 0.45, s * 0.85); ctx.lineTo(s * 0.3, s * 0.9); ctx.closePath();
        ctx.stroke();
        break;

      case 'plank_running':
      case 'finish_wood': // Wood grain & running planks
        ctx.beginPath();
        // Plank seams
        ctx.moveTo(0, 0); ctx.lineTo(s, 0);
        ctx.moveTo(0, s * 0.5); ctx.lineTo(s, s * 0.5);
        ctx.moveTo(0, s); ctx.lineTo(s, s);
        ctx.moveTo(s * 0.75, 0); ctx.lineTo(s * 0.75, s * 0.5);
        ctx.moveTo(s * 0.25, s * 0.5); ctx.lineTo(s * 0.25, s);
        // Wood grain waves
        ctx.moveTo(0, s * 0.2); ctx.bezierCurveTo(s * 0.3, s * 0.25, s * 0.7, s * 0.15, s, s * 0.2);
        ctx.moveTo(0, s * 0.75); ctx.bezierCurveTo(s * 0.4, s * 0.7, s * 0.6, s * 0.8, s, s * 0.75);
        ctx.stroke();
        break;

      case 'marble':
      case 'marble_vein': // Organic marble veining (Calacatta, Carrara, Nero Marquina)
        ctx.beginPath();
        // Primary diagonal vein
        ctx.moveTo(0, s * 0.85);
        ctx.bezierCurveTo(s * 0.25, s * 0.7, s * 0.45, s * 0.9, s * 0.7, s * 0.4);
        ctx.bezierCurveTo(s * 0.85, s * 0.15, s * 0.95, s * 0.3, s, s * 0.15);
        // Offshoot branchlets
        ctx.moveTo(s * 0.45, s * 0.9);
        ctx.bezierCurveTo(s * 0.55, s * 0.85, s * 0.65, s * 0.95, s * 0.85, s * 0.9);
        ctx.moveTo(s * 0.7, s * 0.4);
        ctx.bezierCurveTo(s * 0.6, s * 0.25, s * 0.4, s * 0.35, s * 0.3, s * 0.15);
        // Fine secondary vein
        ctx.moveTo(0, s * 0.35);
        ctx.bezierCurveTo(s * 0.15, s * 0.2, s * 0.3, s * 0.4, s * 0.5, s * 0.05);
        ctx.moveTo(s * 0.65, s);
        ctx.bezierCurveTo(s * 0.8, s * 0.8, s * 0.9, s * 0.7, s, s * 0.65);
        ctx.stroke();
        break;

      case 'wood_grain': // Fine vertical joinery wood grain with cathedrals
        ctx.beginPath();
        ctx.moveTo(s * 0.15, 0); ctx.bezierCurveTo(s * 0.18, s * 0.35, s * 0.12, s * 0.65, s * 0.15, s);
        ctx.moveTo(s * 0.35, 0); ctx.bezierCurveTo(s * 0.38, s * 0.3, s * 0.32, s * 0.7, s * 0.35, s);
        // Cathedral grain arch
        ctx.moveTo(s * 0.6, 0); ctx.bezierCurveTo(s * 0.65, s * 0.25, s * 0.75, s * 0.25, s * 0.8, 0);
        ctx.moveTo(s * 0.55, 0); ctx.bezierCurveTo(s * 0.65, s * 0.45, s * 0.75, s * 0.45, s * 0.85, 0);
        ctx.moveTo(s * 0.5, 0); ctx.bezierCurveTo(s * 0.65, s * 0.65, s * 0.75, s * 0.65, s * 0.9, 0);
        ctx.moveTo(s * 0.45, s); ctx.bezierCurveTo(s * 0.55, s * 0.8, s * 0.7, s * 0.8, s * 0.8, s);
        ctx.stroke();
        break;

      case 'fluted_wood':
      case 'fluted': // Vertical fluted slats / tambours
        ctx.beginPath();
        for (let x = 0; x <= s; x += s * 0.125) {
          ctx.moveTo(x, 0); ctx.lineTo(x, s);
        }
        ctx.stroke();
        break;

      case 'kitkat':
      case 'finger_tile': // Vertical stacked kitkat finger tiles (20x145mm)
        ctx.beginPath();
        for (let x = 0; x <= s; x += s * 0.25) {
          ctx.moveTo(x, 0); ctx.lineTo(x, s);
        }
        ctx.moveTo(0, 0); ctx.lineTo(s, 0);
        ctx.moveTo(0, s); ctx.lineTo(s, s);
        ctx.stroke();
        break;

      case 'wood_strip': // Narrow wood strip flooring
        ctx.beginPath();
        ctx.moveTo(0, 0); ctx.lineTo(s, 0);
        ctx.moveTo(0, s * 0.25); ctx.lineTo(s, s * 0.25);
        ctx.moveTo(0, s * 0.5); ctx.lineTo(s, s * 0.5);
        ctx.moveTo(0, s * 0.75); ctx.lineTo(s, s * 0.75);
        ctx.moveTo(0, s); ctx.lineTo(s, s);
        ctx.moveTo(s * 0.6, 0); ctx.lineTo(s * 0.6, s * 0.25);
        ctx.moveTo(s * 0.2, s * 0.25); ctx.lineTo(s * 0.2, s * 0.5);
        ctx.moveTo(s * 0.8, s * 0.5); ctx.lineTo(s * 0.8, s * 0.75);
        ctx.moveTo(s * 0.4, s * 0.75); ctx.lineTo(s * 0.4, s);
        ctx.stroke();
        break;

      case 'parquet_basket':
      case 'basketweave': // Versailles / Basketweave parquet & pavers
        ctx.beginPath();
        // 2x2 Basket pattern
        ctx.moveTo(0, 0); ctx.lineTo(s, 0);
        ctx.moveTo(0, s * 0.5); ctx.lineTo(s, s * 0.5);
        ctx.moveTo(0, s); ctx.lineTo(s, s);
        ctx.moveTo(0, 0); ctx.lineTo(0, s);
        ctx.moveTo(s * 0.5, 0); ctx.lineTo(s * 0.5, s);
        ctx.moveTo(s, 0); ctx.lineTo(s, s);
        // Horizontal stripes in top-left and bottom-right
        ctx.moveTo(0, s * 0.166); ctx.lineTo(s * 0.5, s * 0.166);
        ctx.moveTo(0, s * 0.333); ctx.lineTo(s * 0.5, s * 0.333);
        ctx.moveTo(s * 0.5, s * 0.666); ctx.lineTo(s, s * 0.666);
        ctx.moveTo(s * 0.5, s * 0.833); ctx.lineTo(s, s * 0.833);
        // Vertical stripes in top-right and bottom-left
        ctx.moveTo(s * 0.666, 0); ctx.lineTo(s * 0.666, s * 0.5);
        ctx.moveTo(s * 0.833, 0); ctx.lineTo(s * 0.833, s * 0.5);
        ctx.moveTo(s * 0.166, s * 0.5); ctx.lineTo(s * 0.166, s);
        ctx.moveTo(s * 0.333, s * 0.5); ctx.lineTo(s * 0.333, s);
        ctx.stroke();
        break;

      case 'pavers': // Interlocking street/patio pavers
        ctx.beginPath();
        ctx.moveTo(0, 0); ctx.lineTo(s, 0);
        ctx.moveTo(0, s * 0.333); ctx.lineTo(s, s * 0.333);
        ctx.moveTo(0, s * 0.666); ctx.lineTo(s, s * 0.666);
        ctx.moveTo(0, s); ctx.lineTo(s, s);
        ctx.moveTo(s * 0.5, 0); ctx.lineTo(s * 0.5, s * 0.333);
        ctx.moveTo(s * 0.2, s * 0.333); ctx.lineTo(s * 0.2, s * 0.666);
        ctx.moveTo(s * 0.7, s * 0.333); ctx.lineTo(s * 0.7, s * 0.666);
        ctx.moveTo(s * 0.4, s * 0.666); ctx.lineTo(s * 0.4, s);
        ctx.moveTo(s * 0.9, s * 0.666); ctx.lineTo(s * 0.9, s);
        ctx.stroke();
        break;

      case 'cobblestone': // Belgian Block / Cobblestone pavers
        ctx.beginPath();
        ctx.moveTo(0, 0); ctx.lineTo(s, 0);
        ctx.moveTo(0, s * 0.5); ctx.lineTo(s, s * 0.5);
        ctx.moveTo(0, s); ctx.lineTo(s, s);
        // Rounded joints
        ctx.moveTo(0, 0); ctx.lineTo(0, s * 0.5);
        ctx.moveTo(s * 0.5, 0); ctx.lineTo(s * 0.5, s * 0.5);
        ctx.moveTo(s, 0); ctx.lineTo(s, s * 0.5);
        ctx.moveTo(s * 0.25, s * 0.5); ctx.lineTo(s * 0.25, s);
        ctx.moveTo(s * 0.75, s * 0.5); ctx.lineTo(s * 0.75, s);
        ctx.stroke();
        break;

      case 'grass': // Architectural lawn & grass blades stipple
        ctx.beginPath();
        const grassTufts = [
          [0.2, 0.3], [0.7, 0.2], [0.45, 0.5], [0.8, 0.7], [0.25, 0.8]
        ];
        grassTufts.forEach(([gx, gy]) => {
          const x = gx * s, y = gy * s;
          ctx.moveTo(x, y); ctx.lineTo(x - s * 0.05, y - s * 0.12);
          ctx.moveTo(x, y); ctx.lineTo(x, y - s * 0.15);
          ctx.moveTo(x, y); ctx.lineTo(x + s * 0.05, y - s * 0.12);
        });
        ctx.stroke();
        break;

      case 'turf_grid': // Porous turf grid pavers
        ctx.beginPath();
        ctx.moveTo(0, 0); ctx.lineTo(s, 0); ctx.lineTo(s, s); ctx.lineTo(0, s); ctx.closePath();
        ctx.moveTo(s * 0.5, 0); ctx.lineTo(s * 0.5, s);
        ctx.moveTo(0, s * 0.5); ctx.lineTo(s, s * 0.5);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(s * 0.25, s * 0.25, s * 0.1, 0, Math.PI * 2);
        ctx.arc(s * 0.75, s * 0.25, s * 0.1, 0, Math.PI * 2);
        ctx.arc(s * 0.25, s * 0.75, s * 0.1, 0, Math.PI * 2);
        ctx.arc(s * 0.75, s * 0.75, s * 0.1, 0, Math.PI * 2);
        ctx.stroke();
        break;

      case 'carpet':
      case 'carpet_loop': // Textured loop carpet weave
        ctx.beginPath();
        for (let y = s * 0.125; y < s; y += s * 0.25) {
          for (let x = s * 0.125; x < s; x += s * 0.25) {
            ctx.moveTo(x + s * 0.06, y);
            ctx.arc(x, y, s * 0.06, 0, Math.PI * 2);
          }
        }
        ctx.stroke();
        break;

      case 'carpet_tile': // Modular carpet tile grid with alternating direction
        ctx.beginPath();
        ctx.moveTo(0, 0); ctx.lineTo(s, 0); ctx.lineTo(s, s); ctx.lineTo(0, s); ctx.closePath();
        ctx.moveTo(s * 0.5, 0); ctx.lineTo(s * 0.5, s);
        ctx.moveTo(0, s * 0.5); ctx.lineTo(s, s * 0.5);
        // Top-left horizontal lines
        ctx.moveTo(0, s * 0.25); ctx.lineTo(s * 0.5, s * 0.25);
        // Top-right vertical lines
        ctx.moveTo(s * 0.75, 0); ctx.lineTo(s * 0.75, s * 0.5);
        // Bottom-left vertical lines
        ctx.moveTo(s * 0.25, s * 0.5); ctx.lineTo(s * 0.25, s);
        // Bottom-right horizontal lines
        ctx.moveTo(s * 0.5, s * 0.75); ctx.lineTo(s, s * 0.75);
        ctx.stroke();
        break;

      case 'hex':
      case 'hexagon': // Honeycomb tiles
        ctx.beginPath();
        const r = s * 0.3;
        const hr = r * Math.sqrt(3) / 2;
        const drawHex = (cx, cy) => {
          for (let i = 0; i < 6; i++) {
            const a = (i * 60 * Math.PI) / 180;
            const x = cx + r * Math.cos(a);
            const y = cy + r * Math.sin(a);
            if (i === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.closePath();
        };
        drawHex(s * 0.5, s * 0.5);
        drawHex(0, 0); drawHex(s, 0); drawHex(0, s); drawHex(s, s);
        ctx.stroke();
        break;

      case 'zigzag':
      case 'herringbone': // Herringbone 90°
        ctx.beginPath();
        ctx.moveTo(0, s * 0.25); ctx.lineTo(s * 0.5, 0); ctx.lineTo(s, s * 0.25);
        ctx.moveTo(0, s * 0.75); ctx.lineTo(s * 0.5, s * 0.5); ctx.lineTo(s, s * 0.75);
        ctx.moveTo(0, s * 1.25); ctx.lineTo(s * 0.5, s); ctx.lineTo(s, s * 1.25);
        ctx.stroke();
        break;

      case 'chevron': // French Chevron 45° angled parquet
        ctx.beginPath();
        ctx.moveTo(0, s * 0.333); ctx.lineTo(s * 0.5, 0); ctx.lineTo(s, s * 0.333);
        ctx.moveTo(0, s * 0.666); ctx.lineTo(s * 0.5, s * 0.333); ctx.lineTo(s, s * 0.666);
        ctx.moveTo(0, s); ctx.lineTo(s * 0.5, s * 0.666); ctx.lineTo(s, s);
        ctx.moveTo(s * 0.5, 0); ctx.lineTo(s * 0.5, s);
        ctx.stroke();
        break;

      case 'earth': // Soil / Ground
        ctx.beginPath();
        for (let y = 0; y <= s; y += s / 2) {
          ctx.moveTo(0, y); ctx.lineTo(s * 0.25, y + s * 0.25);
          ctx.moveTo(s * 0.3, y); ctx.lineTo(s * 0.55, y + s * 0.25);
          ctx.moveTo(s * 0.6, y); ctx.lineTo(s * 0.85, y + s * 0.25);
        }
        ctx.stroke();
        break;

      case 'plywood': // Cross-grain plywood layers
        ctx.beginPath();
        // Horizontal face grain lines
        ctx.moveTo(0, s * 0.33); ctx.lineTo(s, s * 0.33);
        ctx.moveTo(0, s * 0.66); ctx.lineTo(s, s * 0.66);
        ctx.moveTo(0, s); ctx.lineTo(s, s);
        // Vertical cross-grain short ticks
        for (let x = s * 0.15; x < s; x += s * 0.3) {
          ctx.moveTo(x, 0); ctx.lineTo(x, s * 0.33);
          ctx.moveTo(x + s * 0.15, s * 0.33); ctx.lineTo(x + s * 0.15, s * 0.66);
        }
        ctx.stroke();
        break;

      case 'osb': // OSB / Particle board — scattered strand chips
        ctx.beginPath();
        const chipCoords = [
          [0.15, 0.15, 0.4, 0.0], [0.5, 0.1, 0.35, 0.18],
          [0.7, 0.3, 0.1, 0.4], [0.2, 0.5, 0.45, 0.05],
          [0.6, 0.55, 0.38, 0.12], [0.1, 0.75, 0.4, 0.02],
          [0.45, 0.8, 0.3, 0.3], [0.8, 0.75, 0.15, 0.38]
        ];
        chipCoords.forEach(([x, y, len, angle]) => {
          const ca = Math.cos(angle * Math.PI), sa = Math.sin(angle * Math.PI);
          const hl = len * 0.5 * s;
          ctx.moveTo(x * s - ca * hl, y * s - sa * hl);
          ctx.lineTo(x * s + ca * hl, y * s + sa * hl);
        });
        ctx.stroke();
        break;

      case 'gwb': // Gypsum wall board / drywall — diagonal short hatches
        ctx.beginPath();
        // Diagonal lines like ANSI31 but widely spaced
        ctx.moveTo(0, s); ctx.lineTo(s, 0);
        ctx.moveTo(-s, s); ctx.lineTo(0, 0);
        ctx.moveTo(0, 2 * s); ctx.lineTo(2 * s, 0);
        // Perpendicular cross lines at 1/3 intervals
        ctx.moveTo(s * 0.33, 0); ctx.lineTo(0, s * 0.33);
        ctx.moveTo(s * 0.66, 0); ctx.lineTo(0, s * 0.66);
        ctx.moveTo(s, s * 0.33); ctx.lineTo(s * 0.33, s);
        ctx.moveTo(s, s * 0.66); ctx.lineTo(s * 0.66, s);
        ctx.stroke();
        break;

      case 'batt_insulation': // Fibrous batt insulation — wavy horizontal lines
        ctx.beginPath();
        const waveH = s / 3;
        for (let row = 0; row < 3; row++) {
          const baseY = (row + 0.5) * waveH;
          const amp = waveH * 0.28;
          const segs = 6;
          for (let i = 0; i <= segs; i++) {
            const px = (i / segs) * s;
            const py = baseY + amp * Math.sin((i / segs) * 2 * Math.PI);
            if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
          }
        }
        ctx.stroke();
        break;

      case 'loose_insulation': // Loose fill / ceramic tile — horizontal wavy rows
        ctx.beginPath();
        for (let row = 0; row < 2; row++) {
          const baseY = (row + 0.5) * s * 0.5;
          const amp = s * 0.1;
          const segs = 8;
          for (let i = 0; i <= segs; i++) {
            const px = (i / segs) * s;
            const py = baseY + amp * Math.sin((i / segs) * 4 * Math.PI);
            if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
          }
        }
        ctx.stroke();
        break;

      case 'rock': // Bedrock / Stone — irregular polygonal shapes
        ctx.beginPath();
        ctx.moveTo(s * 0.1, s * 0.15); ctx.lineTo(s * 0.45, s * 0.08); ctx.lineTo(s * 0.52, s * 0.38); ctx.lineTo(s * 0.18, s * 0.42); ctx.closePath();
        ctx.moveTo(s * 0.55, s * 0.1); ctx.lineTo(s * 0.9, s * 0.15); ctx.lineTo(s * 0.92, s * 0.45); ctx.lineTo(s * 0.58, s * 0.42); ctx.closePath();
        ctx.moveTo(s * 0.05, s * 0.55); ctx.lineTo(s * 0.48, s * 0.52); ctx.lineTo(s * 0.45, s * 0.88); ctx.lineTo(s * 0.08, s * 0.92); ctx.closePath();
        ctx.moveTo(s * 0.55, s * 0.55); ctx.lineTo(s * 0.88, s * 0.52); ctx.lineTo(s * 0.92, s * 0.85); ctx.lineTo(s * 0.55, s * 0.9); ctx.closePath();
        ctx.stroke();
        break;

      case 'rigid_insulation': // Rigid insulation board — horizontal lines with brick joints
        ctx.beginPath();
        ctx.moveTo(0, s * 0.5); ctx.lineTo(s, s * 0.5);
        ctx.moveTo(0, s); ctx.lineTo(s, s);
        ctx.moveTo(s * 0.5, 0); ctx.lineTo(s * 0.5, s * 0.5);
        ctx.moveTo(0, 0); ctx.lineTo(0, s * 0.5);
        ctx.moveTo(s, 0); ctx.lineTo(s, s * 0.5);
        ctx.moveTo(0, s * 0.5); ctx.lineTo(0, s);
        ctx.moveTo(s, s * 0.5); ctx.lineTo(s, s);
        ctx.stroke();
        break;

      case 'ornamental_metal': // Ornamental dashed diagonal
        ctx.beginPath();
        ctx.setLineDash([s * 0.4, s * 0.2]);
        ctx.moveTo(0, s); ctx.lineTo(s, 0);
        ctx.moveTo(-s, s); ctx.lineTo(0, 0);
        ctx.moveTo(0, 2 * s); ctx.lineTo(2 * s, 0);
        ctx.stroke();
        ctx.setLineDash([]);
        break;

      case 'curtains': // Fabric / Drapery — vertical wavy columns
        ctx.beginPath();
        for (let col = 0; col < 3; col++) {
          const baseX = (col + 0.5) * s / 3;
          const amp = s * 0.06;
          const segs = 8;
          for (let i = 0; i <= segs; i++) {
            const py = (i / segs) * s;
            const px = baseX + amp * Math.sin((i / segs) * 4 * Math.PI);
            if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
          }
        }
        ctx.stroke();
        break;

      default: // Fallback single diagonal
        ctx.beginPath();
        ctx.moveTo(0, s); ctx.lineTo(s, 0);
        ctx.moveTo(-s, s); ctx.lineTo(0, 0);
        ctx.moveTo(0, 2 * s); ctx.lineTo(2 * s, 0);
        ctx.stroke();
        break;
    }

    return canvas;
  }

  /**
   * Clears the pattern cache (e.g. on theme toggle or reset).
   */
  static clearCache() {
    this._tileCanvasCache.clear();
    this._patternCache.clear();
  }
}
