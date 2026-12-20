/**
 * ZyneCAD 3D Material & Texture Studio
 * High-Resolution Procedural Architectural PBR Materials & Textures
 */

import * as THREE from 'three';

export const MATERIAL_CATEGORIES = {
  floors: [
    { id: 'wood_oak', name: 'Scandinavian Light Oak', type: 'wood', roughness: 0.35, metalness: 0.05, repeat: [4, 4] },
    { id: 'wood_walnut', name: 'American Dark Walnut', type: 'wood', roughness: 0.3, metalness: 0.05, repeat: [4, 4] },
    { id: 'wood_parquet', name: 'Herringbone Parquet', type: 'wood', roughness: 0.35, metalness: 0.05, repeat: [6, 6] },
    { id: 'marble_carrara', name: 'Carrara White Marble', type: 'stone', roughness: 0.15, metalness: 0.1, repeat: [3, 3] },
    { id: 'marble_nero', name: 'Nero Marquina Black Marble', type: 'stone', roughness: 0.15, metalness: 0.1, repeat: [3, 3] },
    { id: 'terrazzo', name: 'Venetian Terrazzo', type: 'stone', roughness: 0.25, metalness: 0.05, repeat: [4, 4] },
    { id: 'tile_hex', name: 'Hexagonal Matte Tile', type: 'tile', roughness: 0.4, metalness: 0.05, repeat: [8, 8] },
    { id: 'tile_slate', name: 'Dark Slate Stone', type: 'stone', roughness: 0.6, metalness: 0.05, repeat: [4, 4] },
    { id: 'concrete_polished', name: 'Polished Concrete', type: 'concrete', roughness: 0.2, metalness: 0.05, repeat: [3, 3] }
  ],
  walls: [
    { id: 'plaster_white', name: 'Smooth Matte Plaster', type: 'plaster', roughness: 0.85, metalness: 0.0, repeat: [2, 2] },
    { id: 'brick_red', name: 'Weathered Red Brick', type: 'brick', roughness: 0.8, metalness: 0.0, repeat: [6, 6] },
    { id: 'brick_charcoal', name: 'Modern Charcoal Brick', type: 'brick', roughness: 0.75, metalness: 0.05, repeat: [6, 6] },
    { id: 'concrete_board', name: 'Board-Formed Concrete', type: 'concrete', roughness: 0.65, metalness: 0.0, repeat: [4, 4] },
    { id: 'wood_slats', name: 'Vertical Acoustic Wood Slats', type: 'wood', roughness: 0.4, metalness: 0.05, repeat: [10, 4] },
    { id: 'stucco_white', name: 'Architectural Stucco', type: 'plaster', roughness: 0.9, metalness: 0.0, repeat: [4, 4] },
    { id: 'tile_subway', name: 'White Subway Tile', type: 'tile', roughness: 0.15, metalness: 0.05, repeat: [8, 8] }
  ],
  roofs: [
    { id: 'roof_shingles', name: 'Charcoal Asphalt Shingles', type: 'roof', roughness: 0.85, metalness: 0.05, repeat: [6, 6] },
    { id: 'roof_standing_seam', name: 'Standing Seam Metal', type: 'metal', roughness: 0.35, metalness: 0.6, repeat: [8, 4] },
    { id: 'roof_terracotta', name: 'Spanish Terracotta Tiles', type: 'roof', roughness: 0.8, metalness: 0.0, repeat: [8, 8] }
  ],
  metals: [
    { id: 'metal_black_alum', name: 'Matte Black Anodized Aluminum', type: 'metal', roughness: 0.35, metalness: 0.8, color: '#1e293b' },
    { id: 'metal_brass', name: 'Champagne Satin Brass', type: 'metal', roughness: 0.25, metalness: 0.85, color: '#d4af37' },
    { id: 'metal_steel', name: 'Brushed Stainless Steel', type: 'metal', roughness: 0.3, metalness: 0.9, color: '#cbd5e1' }
  ],
  glass: [
    { id: 'glass_clear', name: 'Architectural Clear Float Glass', type: 'glass', roughness: 0.05, transmission: 0.95, ior: 1.52, color: '#ffffff' },
    { id: 'glass_tinted', name: 'Solar Low-E Tinted Bronze', type: 'glass', roughness: 0.05, transmission: 0.75, ior: 1.52, color: '#334155' },
    { id: 'glass_fluted', name: 'Fluted Ribbed Privacy Glass', type: 'glass', roughness: 0.25, transmission: 0.85, ior: 1.52, color: '#ffffff' }
  ]
};

export class MaterialStudio {
  constructor() {
    this.textureCache = new Map();
    this.materialCache = new Map();
  }

  /**
   * Generates a dynamic procedural high-res texture canvas
   */
  generateProceduralTexture(textureId, size = 512) {
    if (this.textureCache.has(textureId)) {
      return this.textureCache.get(textureId);
    }

    if (typeof document === 'undefined') {
      return null;
    }

    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    switch (textureId) {
      case 'wood_oak':
        this._drawWoodTexture(ctx, size, '#e2c5a2', '#c9a77e', '#a88458');
        break;
      case 'wood_walnut':
        this._drawWoodTexture(ctx, size, '#4a3525', '#38271a', '#24170d');
        break;
      case 'wood_parquet':
        this._drawParquetTexture(ctx, size);
        break;
      case 'marble_carrara':
        this._drawMarbleTexture(ctx, size, '#f8fafc', '#e2e8f0', '#94a3b8');
        break;
      case 'marble_nero':
        this._drawMarbleTexture(ctx, size, '#0f172a', '#1e293b', '#cbd5e1');
        break;
      case 'terrazzo':
        this._drawTerrazzoTexture(ctx, size);
        break;
      case 'tile_hex':
        this._drawHexTileTexture(ctx, size);
        break;
      case 'tile_subway':
        this._drawSubwayTileTexture(ctx, size);
        break;
      case 'tile_slate':
        this._drawSlateTexture(ctx, size);
        break;
      case 'brick_red':
        this._drawBrickTexture(ctx, size, '#991b1b', '#7f1d1d', '#d6d3d1');
        break;
      case 'brick_charcoal':
        this._drawBrickTexture(ctx, size, '#1e293b', '#0f172a', '#475569');
        break;
      case 'concrete_board':
        this._drawBoardConcreteTexture(ctx, size);
        break;
      case 'concrete_polished':
        this._drawConcreteTexture(ctx, size);
        break;
      case 'wood_slats':
        this._drawWoodSlatsTexture(ctx, size);
        break;
      case 'stucco_white':
        this._drawStuccoTexture(ctx, size);
        break;
      case 'roof_shingles':
        this._drawShinglesTexture(ctx, size);
        break;
      case 'roof_standing_seam':
        this._drawStandingSeamTexture(ctx, size);
        break;
      case 'roof_terracotta':
        this._drawTerracottaTexture(ctx, size);
        break;
      default:
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, size, size);
    }

    const texture = new THREE.CanvasTexture(canvas);
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.needsUpdate = true;

    this.textureCache.set(textureId, texture);
    return texture;
  }

  // --- Procedural Canvas Painters ---

  _drawWoodTexture(ctx, size, base, mid, dark) {
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, size, size);

    const plankCount = 5;
    const plankH = size / plankCount;

    for (let p = 0; p < plankCount; p++) {
      const y = p * plankH;
      ctx.fillStyle = (p % 2 === 0) ? base : mid;
      ctx.fillRect(0, y, size, plankH);

      // Fine wood grain streaks
      for (let i = 0; i < 30; i++) {
        const gy = y + Math.random() * plankH;
        ctx.strokeStyle = dark;
        ctx.globalAlpha = 0.15 + Math.random() * 0.15;
        ctx.lineWidth = 1.5 + Math.random() * 2;
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.bezierCurveTo(size * 0.35, gy + (Math.random() - 0.5) * 8, size * 0.65, gy + (Math.random() - 0.5) * 8, size, gy);
        ctx.stroke();
      }

      // Deep dark plank shadow joint line
      ctx.globalAlpha = 0.85;
      ctx.strokeStyle = '#1e1108';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(size, y);
      ctx.stroke();

      // Top bevel highlight
      ctx.globalAlpha = 0.35;
      ctx.strokeStyle = '#fff8e7';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(0, y + 2);
      ctx.lineTo(size, y + 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1.0;
  }

  _drawParquetTexture(ctx, size) {
    ctx.fillStyle = '#c9a77e';
    ctx.fillRect(0, 0, size, size);

    const step = size / 4;
    for (let x = 0; x < size; x += step) {
      for (let y = 0; y < size; y += step) {
        const isAlt = ((x + y) / step) % 2 === 0;
        ctx.fillStyle = isAlt ? '#d4a373' : '#b08958';
        ctx.fillRect(x, y, step, step);

        // Sub-strips
        const strips = 4;
        const sw = step / strips;
        for (let s = 0; s < strips; s++) {
          ctx.strokeStyle = '#2b1b11';
          ctx.lineWidth = 2;
          ctx.beginPath();
          if (isAlt) {
            ctx.moveTo(x + s * sw, y);
            ctx.lineTo(x + s * sw, y + step);
          } else {
            ctx.moveTo(x, y + s * sw);
            ctx.lineTo(x + step, y + s * sw);
          }
          ctx.stroke();
        }

        ctx.strokeStyle = '#1a0f08';
        ctx.lineWidth = 3;
        ctx.strokeRect(x, y, step, step);
      }
    }
    ctx.globalAlpha = 1.0;
  }

  _drawMarbleTexture(ctx, size, bg, mid, veinColor) {
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, size, size);

    // Soft mineral clouds
    for (let i = 0; i < 20; i++) {
      const grad = ctx.createRadialGradient(
        Math.random() * size, Math.random() * size, 10,
        Math.random() * size, Math.random() * size, size * 0.4
      );
      grad.addColorStop(0, mid);
      grad.addColorStop(1, 'transparent');
      ctx.fillStyle = grad;
      ctx.globalAlpha = 0.4;
      ctx.fillRect(0, 0, size, size);
    }

    // Bold, crisp marble veins
    for (let v = 0; v < 10; v++) {
      ctx.strokeStyle = veinColor;
      ctx.globalAlpha = 0.4 + Math.random() * 0.45;
      ctx.lineWidth = 2 + Math.random() * 4;
      ctx.beginPath();
      let cx = Math.random() * size;
      let cy = Math.random() * size;
      ctx.moveTo(cx, cy);
      for (let seg = 0; seg < 7; seg++) {
        cx += (Math.random() - 0.45) * 140;
        cy += (Math.random() - 0.25) * 140;
        ctx.lineTo(cx, cy);
      }
      ctx.stroke();
    }
    ctx.globalAlpha = 1.0;
  }

  _drawTerrazzoTexture(ctx, size) {
    ctx.fillStyle = '#f1f5f9';
    ctx.fillRect(0, 0, size, size);

    const fleckColors = ['#0284c7', '#ea580c', '#e11d48', '#475569', '#ca8a04', '#16a34a'];
    for (let i = 0; i < 300; i++) {
      const x = Math.random() * size;
      const y = Math.random() * size;
      const r = 2 + Math.random() * 6;
      ctx.fillStyle = fleckColors[Math.floor(Math.random() * fleckColors.length)];
      ctx.globalAlpha = 0.7 + Math.random() * 0.3;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1.0;
  }

  _drawHexTileTexture(ctx, size) {
    ctx.fillStyle = '#1e293b'; // Deep dark grout
    ctx.fillRect(0, 0, size, size);

    const r = 28;
    const h = r * Math.sqrt(3);
    for (let y = -h; y < size + h * 2; y += h) {
      for (let x = -r * 3; x < size + r * 3; x += r * 3) {
        this._drawHex(ctx, x, y, r - 3, '#ffffff');
        this._drawHex(ctx, x + r * 1.5, y + h / 2, r - 3, '#f1f5f9');
      }
    }
  }

  _drawHex(ctx, cx, cy, r, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3;
      const x = cx + r * Math.cos(a);
      const y = cy + r * Math.sin(a);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  _drawSubwayTileTexture(ctx, size) {
    ctx.fillStyle = '#0f172a'; // Bold dark charcoal grout
    ctx.fillRect(0, 0, size, size);

    const tw = size / 4;
    const th = size / 8;
    let row = 0;
    for (let y = 0; y < size; y += th) {
      const offset = (row % 2 === 0) ? 0 : tw / 2;
      for (let x = -tw; x < size + tw; x += tw) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(x + offset + 2.5, y + 2.5, tw - 5, th - 5);
        // Bevel highlight
        ctx.fillStyle = 'rgba(255,255,255,0.8)';
        ctx.fillRect(x + offset + 3.5, y + 3.5, tw - 7, 2);
      }
      row++;
    }
  }

  _drawSlateTexture(ctx, size) {
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 800; i++) {
      ctx.fillStyle = (Math.random() > 0.5) ? '#334155' : '#1e293b';
      ctx.globalAlpha = 0.4;
      ctx.fillRect(Math.random() * size, Math.random() * size, 12 + Math.random() * 32, 4 + Math.random() * 8);
    }
    ctx.globalAlpha = 1.0;
  }

  _drawBrickTexture(ctx, size, c1, c2, mortar) {
    ctx.fillStyle = '#e2e8f0'; // Clean mortar
    ctx.fillRect(0, 0, size, size);

    const bw = size / 4;
    const bh = size / 10;
    let r = 0;
    for (let y = 0; y < size; y += bh) {
      const off = (r % 2 === 0) ? 0 : bw / 2;
      for (let x = -bw; x < size + bw; x += bw) {
        ctx.fillStyle = (Math.random() > 0.4) ? c1 : c2;
        ctx.fillRect(x + off + 3, y + 3, bw - 6, bh - 6);

        // Brick texture noise
        ctx.fillStyle = 'rgba(0,0,0,0.15)';
        ctx.fillRect(x + off + 3, y + bh - 2, bw - 6, 2);
      }
      r++;
    }
  }

  _drawBoardConcreteTexture(ctx, size) {
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(0, 0, size, size);

    const boardH = size / 5;
    for (let b = 0; b < 5; b++) {
      const y = b * boardH;
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(size, y);
      ctx.stroke();

      // Tie holes
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.arc(size * 0.25, y + boardH / 2, 7, 0, Math.PI * 2);
      ctx.arc(size * 0.75, y + boardH / 2, 7, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  _drawConcreteTexture(ctx, size) {
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 600; i++) {
      ctx.fillStyle = '#475569';
      ctx.globalAlpha = 0.25;
      ctx.beginPath();
      ctx.arc(Math.random() * size, Math.random() * size, 1.5 + Math.random() * 4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1.0;
  }

  _drawWoodSlatsTexture(ctx, size) {
    ctx.fillStyle = '#0f172a'; // Deep black acoustic felt backing
    ctx.fillRect(0, 0, size, size);

    const slatCount = 10;
    const slatW = size / slatCount;
    for (let s = 0; s < slatCount; s++) {
      const x = s * slatW;
      ctx.fillStyle = '#c9a77e'; // Oak slat
      ctx.fillRect(x + 5, 0, slatW - 10, size);

      // Slat bevel highlight
      ctx.fillStyle = '#fde68a';
      ctx.fillRect(x + 5, 0, 1.5, size);
      // Slat shadow
      ctx.fillStyle = '#78350f';
      ctx.fillRect(x + slatW - 6.5, 0, 1.5, size);
    }
  }

  _drawStuccoTexture(ctx, size) {
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 800; i++) {
      ctx.fillStyle = '#e2e8f0';
      ctx.globalAlpha = 0.3;
      ctx.fillRect(Math.random() * size, Math.random() * size, 2, 2);
    }
    ctx.globalAlpha = 1.0;
  }

  _drawShinglesTexture(ctx, size) {
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(0, 0, size, size);

    const shingleH = 28;
    const shingleW = 48;
    let r = 0;
    for (let y = 0; y < size; y += shingleH) {
      const off = (r % 2 === 0) ? 0 : shingleW / 2;
      for (let x = -shingleW; x < size + shingleW; x += shingleW) {
        ctx.fillStyle = (Math.random() > 0.5) ? '#334155' : '#0f172a';
        ctx.fillRect(x + off + 1, y + 1, shingleW - 2, shingleH - 2);
      }
      r++;
    }
  }

  _drawStandingSeamTexture(ctx, size) {
    ctx.fillStyle = '#334155';
    ctx.fillRect(0, 0, size, size);

    const seamGap = 32;
    for (let x = 0; x < size; x += seamGap) {
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(x, 0, 3, size);
      ctx.fillStyle = '#64748b';
      ctx.fillRect(x + 3, 0, 1, size);
    }
  }

  _drawTerracottaTexture(ctx, size) {
    ctx.fillStyle = '#9a3412';
    ctx.fillRect(0, 0, size, size);

    const tileW = 40;
    for (let x = 0; x < size; x += tileW) {
      const grad = ctx.createLinearGradient(x, 0, x + tileW, 0);
      grad.addColorStop(0, '#7c2d12');
      grad.addColorStop(0.5, '#ea580c');
      grad.addColorStop(1, '#7c2d12');
      ctx.fillStyle = grad;
      ctx.fillRect(x + 1, 0, tileW - 2, size);
    }
  }

  /**
   * Retrieves or builds a complete PBR material by ID or category
   */
  getMaterial(matId, customColor = null, repeatScale = 1.0) {
    const cacheKey = `${matId}_${customColor || 'default'}_${repeatScale}`;
    if (this.materialCache.has(cacheKey)) {
      return this.materialCache.get(cacheKey);
    }

    // Find in category registry
    let def = null;
    for (const cat of Object.values(MATERIAL_CATEGORIES)) {
      def = cat.find(m => m.id === matId);
      if (def) break;
    }

    if (!def) {
      def = { id: matId, name: matId, type: 'standard', roughness: 0.5, metalness: 0.0 };
    }

    let material;
    if (def.type === 'glass') {
      material = new THREE.MeshPhysicalMaterial({
        color: customColor ? new THREE.Color(customColor) : new THREE.Color(def.color || '#ffffff'),
        roughness: def.roughness || 0.05,
        transmission: def.transmission || 0.9,
        ior: def.ior || 1.52,
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
        side: THREE.DoubleSide
      });
    } else {
      const texKey = `${def.id}_rep${repeatScale}`;
      let tex = this.textureCache.get(texKey);
      if (!tex) {
        const baseTexture = this.generateProceduralTexture(def.id);
        if (baseTexture) {
          tex = baseTexture.clone();
          tex.repeat.set(repeatScale, repeatScale);
          tex.needsUpdate = true;
          this.textureCache.set(texKey, tex);
        }
      }

      if (tex) {
        material = new THREE.MeshStandardMaterial({
          map: tex,
          color: customColor ? new THREE.Color(customColor) : (def.color ? new THREE.Color(def.color) : new THREE.Color('#ffffff')),
          roughness: def.roughness !== undefined ? def.roughness : 0.5,
          metalness: def.metalness !== undefined ? def.metalness : 0.0,
          side: THREE.DoubleSide
        });
      } else {
        material = new THREE.MeshStandardMaterial({
          color: customColor ? new THREE.Color(customColor) : (def.color ? new THREE.Color(def.color) : new THREE.Color('#ffffff')),
          roughness: def.roughness !== undefined ? def.roughness : 0.5,
          metalness: def.metalness !== undefined ? def.metalness : 0.0,
          side: THREE.DoubleSide
        });
      }
    }

    material.userData = { materialId: matId, category: def.type };
    this.materialCache.set(cacheKey, material);
    return material;
  }

  dispose() {
    this.textureCache.forEach(tex => {
      if (tex && typeof tex.dispose === 'function') tex.dispose();
    });
    this.textureCache.clear();

    this.materialCache.forEach(mat => {
      if (mat) {
        if (mat.map && typeof mat.map.dispose === 'function') mat.map.dispose();
        if (typeof mat.dispose === 'function') mat.dispose();
      }
    });
    this.materialCache.clear();
  }
}

export const globalMaterialStudio = new MaterialStudio();
