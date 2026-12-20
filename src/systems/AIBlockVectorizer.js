/**
 * AIBlockVectorizer.js — Narra2D Architectural AI Image-to-Vector CAD Block Synthesizer
 * Copyright 2026 David Paul Sales
 *
 * Implements:
 * 1. Standardized MCP Schema for 2D Parametric CAD Block generation.
 * 2. Multi-view geometry generator producing synchronized Top (Plan), Front (Elevation), and Side (Profile) projections.
 * 3. Procedural geometric synthesizer with analytical corner fillets, curved wipeouts, and standard CAD layers.
 * 4. Image/Prompt interpreter with Gemini Vision bridge and deterministic offline fallback.
 * 5. Direct Object Library integration for instant placement.
 */

import { Vec2 } from '../math/Vec2.js';
import { 
  LineEntity, 
  PolylineEntity, 
  ArcEntity, 
  CircleEntity, 
  RectangleEntity, 
  HatchEntity, 
  PolygonEntity 
} from '../entities/Geometry.js';

export const MCP_BLOCK_SCHEMA = {
  name: 'narra2d_block_vectorizer',
  description: 'Synthesizes clean, parametric 2D vector CAD blocks in standard architectural projections (Plan, Front, Side) with wipeout masks and real-world millimeter dimensions.',
  parameters: {
    type: 'object',
    properties: {
      meta: {
        type: 'object',
        properties: {
          name: { type: 'string', description: 'Name of the block (e.g. Minotti 3-Seater Sofa)' },
          category: { 
            type: 'string', 
            enum: ['living', 'bedroom', 'dining', 'office', 'sanitary', 'kitchen', 'lighting', 'vehicles', 'landscape', 'symbols'] 
          },
          widthMm: { type: 'number', description: 'Overall width (X dimension in Plan) in mm' },
          depthMm: { type: 'number', description: 'Overall depth (Y dimension in Plan) in mm' },
          heightMm: { type: 'number', description: 'Overall height (Z dimension in Front/Side) in mm' },
          style: { type: 'string', enum: ['modern_minimalist', 'contemporary', 'scandinavian', 'classic', 'luxury'] }
        },
        required: ['name', 'category', 'widthMm', 'depthMm', 'heightMm']
      },
      views: {
        type: 'object',
        properties: {
          plan: { type: 'array', description: 'Entities for Top Plan view' },
          front: { type: 'array', description: 'Entities for Front Elevation view' },
          side: { type: 'array', description: 'Entities for Side Profile view' }
        },
        required: ['plan']
      }
    }
  }
};

export const BLOCK_CATEGORY_PRESETS = {
  living_sofa_3seat: {
    id: 'living_sofa_3seat',
    name: 'Modern 3-Seater Sofa',
    category: 'living',
    layer: 'A-FURN',
    widthMm: 2300,
    depthMm: 950,
    heightMm: 820,
    color: '#38bdf8',
    description: 'Contemporary deep-seat 3-cushion sofa with slim armrests and back cushions.'
  },
  living_armchair: {
    id: 'living_armchair',
    name: 'Lounge Club Armchair',
    category: 'living',
    layer: 'A-FURN',
    widthMm: 900,
    depthMm: 880,
    heightMm: 780,
    color: '#38bdf8',
    description: 'Designer upholstered club lounge chair with plush back cushion.'
  },
  dining_table_6seat: {
    id: 'dining_table_6seat',
    name: 'Dining Table (6-Seater)',
    category: 'dining',
    layer: 'A-FURN',
    widthMm: 1800,
    depthMm: 900,
    heightMm: 750,
    color: '#10b981',
    description: 'Rectangular timber dining table with 6 dining chairs arranged around perimeter.'
  },
  bedroom_king_bed: {
    id: 'bedroom_king_bed',
    name: 'King Platform Bed & Nightstands',
    category: 'bedroom',
    layer: 'A-FURN',
    widthMm: 2800,
    depthMm: 2150,
    heightMm: 1100,
    color: '#ec4899',
    description: 'King size bed (1800x2000) with extended headboard panel and dual floating nightstands.'
  },
  office_executive_desk: {
    id: 'office_executive_desk',
    name: 'Executive Workstation Desk',
    category: 'office',
    layer: 'A-FURN',
    widthMm: 1800,
    depthMm: 800,
    heightMm: 750,
    color: '#3b82f6',
    description: 'Modern executive office desk with modesty panel, wire grommets and task chair.'
  },
  sanitary_toilet_wallhung: {
    id: 'sanitary_toilet_wallhung',
    name: 'Wall-Hung Elongated Toilet',
    category: 'sanitary',
    layer: 'P-FIXT',
    widthMm: 380,
    depthMm: 560,
    heightMm: 400,
    color: '#8b5cf6',
    description: 'Architectural wall-hung elongated porcelain water closet with dual-flush plate.'
  },
  sanitary_freestanding_tub: {
    id: 'sanitary_freestanding_tub',
    name: 'Oval Freestanding Soaking Tub',
    category: 'sanitary',
    layer: 'P-FIXT',
    widthMm: 1700,
    depthMm: 800,
    heightMm: 580,
    color: '#8b5cf6',
    description: 'Modern oval acrylic freestanding soaking bathtub with floor-mounted mixer.'
  },
  kitchen_island_cooktop: {
    id: 'kitchen_island_cooktop',
    name: 'Kitchen Island with Induction Cooktop',
    category: 'kitchen',
    layer: 'P-FIXT',
    widthMm: 2400,
    depthMm: 1000,
    heightMm: 900,
    color: '#f59e0b',
    description: 'Waterfall edge kitchen island with integrated 4-zone induction cooktop and bar stools.'
  },
  vehicle_luxury_suv: {
    id: 'vehicle_luxury_suv',
    name: 'Luxury Midsize SUV',
    category: 'vehicles',
    layer: 'A-SITE-VEHC',
    widthMm: 2000,
    depthMm: 4950,
    heightMm: 1750,
    color: '#64748b',
    description: 'Standard modern luxury SUV footprint with windshield, roof rails, and mirrors.'
  },
  landscape_canopy_tree: {
    id: 'landscape_canopy_tree',
    name: 'Architectural Canopy Shade Tree',
    category: 'landscape',
    layer: 'A-SITE-LAND',
    widthMm: 4000,
    depthMm: 4000,
    heightMm: 6000,
    color: '#10b981',
    description: 'Plan view architectural tree symbol with organic scalloped canopy and center trunk.'
  }
};

/**
 * Creates a rounded rectangle Polyline with analytical fillet bulges.
 * @param {number} x - Left coordinate
 * @param {number} y - Bottom coordinate
 * @param {number} w - Width
 * @param {number} h - Height
 * @param {number} r - Corner radius
 * @param {string} layer - CAD layer
 * @param {string} color - Stroke color
 */
export function createFilletPolyline(x, y, w, h, r, layer = '0', color = 'ByLayer') {
  r = Math.min(r, w / 2, h / 2);
  if (r <= 0.1) {
    const pts = [
      new Vec2(x, y),
      new Vec2(x + w, y),
      new Vec2(x + w, y + h),
      new Vec2(x, y + h)
    ];
    return new PolylineEntity(pts, true, 0, false, 0, layer, color);
  }

  // 8-point polygon with bulges for 90-degree corner arcs
  // Bulge for a 90 deg counter-clockwise arc: tan(90° / 4) = tan(22.5°) ≈ 0.41421356
  const b = Math.tan(Math.PI / 8);
  const pts = [
    new Vec2(x + r, y),
    new Vec2(x + w - r, y),
    new Vec2(x + w, y + r),
    new Vec2(x + w, y + h - r),
    new Vec2(x + w - r, y + h),
    new Vec2(x + r, y + h),
    new Vec2(x, y + h - r),
    new Vec2(x, y + r)
  ];
  const bulges = [0, b, 0, b, 0, b, 0, b];

  const pl = new PolylineEntity(pts, true, 0, false, 0, layer, color);
  pl.bulges = bulges;
  return pl;
}

/**
 * Generates an opaque white background wipeout mask for clean plan stacking.
 */
export function createWipeoutMask(pts, radius = 0) {
  if (radius > 1 && pts.length === 4) {
    // 4 corners of rectangle
    const minX = Math.min(...pts.map(p => p.x));
    const maxX = Math.max(...pts.map(p => p.x));
    const minY = Math.min(...pts.map(p => p.y));
    const maxY = Math.max(...pts.map(p => p.y));
    const pl = createFilletPolyline(minX, minY, maxX - minX, maxY - minY, radius, '0', '#ffffff');
    pl.fillColor = '#ffffff';
    pl.fillOpacity = 1.0;
    pl.fillType = 'solid';
    pl.filled = true;
    pl.showOutline = false;
    return pl;
  }

  const poly = new PolygonEntity(new Vec2(0, 0), 100, pts.length, '#ffffff', 1.0, false);
  poly.boundary = pts.map(p => new Vec2(p.x, p.y));
  poly.fillColor = '#ffffff';
  poly.fillOpacity = 1.0;
  poly.fillType = 'solid';
  poly.filled = true;
  poly.showOutline = false;
  return poly;
}

/**
 * Procedurally synthesizes a 3-way multi-view CAD Block from metadata.
 * @param {Object} config - { name, category, widthMm, depthMm, heightMm, style }
 * @returns {Object} { id, name, category, basePoint, views: { plan, front, side }, previewThumbnail }
 */
export function synthesizeCADBlock(config) {
  const name = config.name || 'Custom CAD Block';
  const cat = config.category || 'living';
  const W = parseFloat(config.widthMm) || 2000;
  const D = parseFloat(config.depthMm) || 900;
  const H = parseFloat(config.heightMm) || 800;
  const color = config.color || (cat === 'sanitary' ? '#8b5cf6' : (cat === 'dining' || cat === 'landscape' ? '#10b981' : '#38bdf8'));
  const layer = cat === 'sanitary' ? 'P-FIXT' : (cat === 'lighting' ? 'E-LITE' : (cat === 'landscape' ? 'A-SITE-LAND' : 'A-FURN'));

  const plan = [];
  const front = [];
  const side = [];

  const hW = W / 2;
  const hD = D / 2;

  // Base Point at Geometric Center of Top Plan
  const basePoint = new Vec2(0, 0);

  if (cat === 'living' || cat === 'office') {
    // -------------------------------------------------------------
    // ---- UPHOLSTERED SOFA / ARMCHAIR / WORKSTATION ----
    // -------------------------------------------------------------
    const armW = Math.min(180, W * 0.10);
    const backD = Math.min(220, D * 0.24);
    const seatW = W - (armW * 2);
    const seatD = D - backD;
    const cushionCount = W > 1800 ? 3 : (W > 1300 ? 2 : 1);
    const cushionW = seatW / cushionCount;

    // 1. PLAN VIEW
    // Wipeout
    plan.push(createWipeoutMask([
      new Vec2(-hW, -hD), new Vec2(hW, -hD),
      new Vec2(hW, hD), new Vec2(-hW, hD)
    ], 60));

    // Outer Main Frame with rounded corners
    plan.push(createFilletPolyline(-hW, -hD, W, D, 60, layer, color));

    // Backrest Cushion
    plan.push(createFilletPolyline(-hW + armW, hD - backD, seatW, backD - 15, 30, layer, color));

    // Left & Right Armrests
    plan.push(createFilletPolyline(-hW, -hD, armW, D, 40, layer, color));
    plan.push(createFilletPolyline(hW - armW, -hD, armW, D, 40, layer, color));

    // Seat Cushions
    for (let i = 0; i < cushionCount; i++) {
      const cx = -hW + armW + (i * cushionW);
      plan.push(createFilletPolyline(cx + 8, -hD + 20, cushionW - 16, seatD - 30, 30, layer, color));
    }

    // 2. FRONT ELEVATION VIEW
    // Main Body Back & Arms
    front.push(createFilletPolyline(-hW, 0, W, H, 50, layer, color));
    // Seat Platform
    front.push(new LineEntity(new Vec2(-hW, H * 0.45), new Vec2(hW, H * 0.45), layer, color));
    // Armrest indents
    front.push(new LineEntity(new Vec2(-hW + armW, 0), new Vec2(-hW + armW, H * 0.70), layer, color));
    front.push(new LineEntity(new Vec2(hW - armW, 0), new Vec2(hW - armW, H * 0.70), layer, color));
    // Cushion Dividers
    for (let i = 1; i < cushionCount; i++) {
      const cx = -hW + armW + (i * cushionW);
      front.push(new LineEntity(new Vec2(cx, H * 0.45), new Vec2(cx, H * 0.90), layer, color));
    }
    // Legs
    front.push(createFilletPolyline(-hW + 60, -80, 40, 80, 5, layer, color));
    front.push(createFilletPolyline(hW - 100, -80, 40, 80, 5, layer, color));

    // 3. SIDE ELEVATION VIEW
    side.push(createFilletPolyline(-hD, 0, D, H, 40, layer, color));
    // Armrest profile
    side.push(createFilletPolyline(-hD + 20, 40, D - 40, H * 0.65, 30, layer, color));
    // Backrest incline
    side.push(new LineEntity(new Vec2(hD - backD, H * 0.45), new Vec2(hD - 20, H), layer, color));
    // Legs
    side.push(createFilletPolyline(-hD + 40, -80, 35, 80, 5, layer, color));
    side.push(createFilletPolyline(hD - 75, -80, 35, 80, 5, layer, color));

  } else if (cat === 'dining') {
    // -------------------------------------------------------------
    // ---- DINING TABLE & CHAIRS SET ----
    // -------------------------------------------------------------
    // 1. PLAN VIEW
    plan.push(createWipeoutMask([
      new Vec2(-hW - 300, -hD - 300), new Vec2(hW + 300, -hD - 300),
      new Vec2(hW + 300, hD + 300), new Vec2(-hW - 300, hD + 300)
    ], 30));

    // Tabletop
    plan.push(createFilletPolyline(-hW, -hD, W, D, 40, layer, color));

    // 4 Corner Legs
    plan.push(new RectangleEntity(new Vec2(-hW + 40, -hD + 40), new Vec2(-hW + 110, -hD + 110), layer, color));
    plan.push(new RectangleEntity(new Vec2(hW - 110, -hD + 40), new Vec2(hW - 40, -hD + 110), layer, color));
    plan.push(new RectangleEntity(new Vec2(hW - 110, hD - 110), new Vec2(hW - 40, hD - 40), layer, color));
    plan.push(new RectangleEntity(new Vec2(-hW + 40, hD - 110), new Vec2(-hW + 110, hD - 40), layer, color));

    // Surrounding Dining Chairs (e.g. 450x450mm)
    const chairW = 460;
    const chairD = 460;
    const chairsPerSide = Math.max(1, Math.floor(W / 700));
    const spacingX = W / (chairsPerSide + 1);

    // Top & Bottom Chairs
    for (let i = 1; i <= chairsPerSide; i++) {
      const cx = -hW + (i * spacingX);
      // Top Chair
      plan.push(createFilletPolyline(cx - chairW / 2, hD + 60, chairW, chairD, 20, layer, color));
      plan.push(new LineEntity(new Vec2(cx - chairW / 2 + 30, hD + 60 + chairD - 30), new Vec2(cx + chairW / 2 - 30, hD + 60 + chairD - 30), layer, color));
      // Bottom Chair
      plan.push(createFilletPolyline(cx - chairW / 2, -hD - 60 - chairD, chairW, chairD, 20, layer, color));
      plan.push(new LineEntity(new Vec2(cx - chairW / 2 + 30, -hD - 60 - 30), new Vec2(cx + chairW / 2 - 30, -hD - 60 - 30), layer, color));
    }

    // 2. FRONT ELEVATION VIEW
    front.push(createFilletPolyline(-hW, H - 50, W, 50, 5, layer, color));
    front.push(createFilletPolyline(-hW + 50, 0, 60, H - 50, 5, layer, color));
    front.push(createFilletPolyline(hW - 110, 0, 60, H - 50, 5, layer, color));

    // 3. SIDE ELEVATION VIEW
    side.push(createFilletPolyline(-hD, H - 50, D, 50, 5, layer, color));
    side.push(createFilletPolyline(-hD + 40, 0, 50, H - 50, 5, layer, color));
    side.push(createFilletPolyline(hD - 90, 0, 50, H - 50, 5, layer, color));

  } else if (cat === 'bedroom') {
    // -------------------------------------------------------------
    // ---- KING / QUEEN BED & NIGHTSTANDS ----
    // -------------------------------------------------------------
    const mattressW = Math.min(1800, W * 0.70);
    const mattressD = Math.min(2000, D * 0.90);
    const standW = (W - mattressW) / 2 - 60;
    const standD = 450;

    // 1. PLAN VIEW
    plan.push(createWipeoutMask([
      new Vec2(-hW, -hD), new Vec2(hW, -hD),
      new Vec2(hW, hD), new Vec2(-hW, hD)
    ], 30));

    // Extended Headboard
    plan.push(createFilletPolyline(-hW, hD - 120, W, 120, 20, layer, color));

    // Bed Mattress Frame
    plan.push(createFilletPolyline(-mattressW / 2, -hD, mattressW, mattressD, 40, layer, color));

    // Pillows (2 King Pillows)
    const pW = mattressW * 0.42;
    const pD = 420;
    plan.push(createFilletPolyline(-mattressW / 2 + 30, hD - 120 - pD - 20, pW, pD, 30, layer, color));
    plan.push(createFilletPolyline(mattressW / 2 - pW - 30, hD - 120 - pD - 20, pW, pD, 30, layer, color));

    // Duvet / Blanket Line
    plan.push(new LineEntity(new Vec2(-mattressW / 2, -hD + mattressD * 0.55), new Vec2(mattressW / 2, -hD + mattressD * 0.55), layer, color));

    // Floating Nightstands Left & Right
    if (standW > 250) {
      plan.push(createFilletPolyline(-hW, hD - 120 - standD, standW, standD, 20, layer, color));
      plan.push(createFilletPolyline(hW - standW, hD - 120 - standD, standW, standD, 20, layer, color));
    }

    // 2. FRONT ELEVATION VIEW
    front.push(createFilletPolyline(-hW, 0, W, H, 20, layer, color));
    front.push(createFilletPolyline(-mattressW / 2, 80, mattressW, 450, 25, layer, color));

    // 3. SIDE ELEVATION VIEW
    side.push(createFilletPolyline(-hD, 0, D, H, 20, layer, color));
    side.push(createFilletPolyline(-hD, 80, mattressD, 450, 25, layer, color));

  } else if (cat === 'sanitary') {
    // -------------------------------------------------------------
    // ---- SANITARYWARE (TOILET / BATHTUB / BASIN) ----
    // -------------------------------------------------------------
    if (W > 1200) {
      // Freestanding Bathtub
      plan.push(createWipeoutMask([
        new Vec2(-hW, -hD), new Vec2(hW, -hD),
        new Vec2(hW, hD), new Vec2(-hW, hD)
      ], hD * 0.9));

      // Outer Oval Rim
      plan.push(createFilletPolyline(-hW, -hD, W, D, hD * 0.85, layer, color));
      // Inner Basin Rim
      plan.push(createFilletPolyline(-hW + 70, -hD + 70, W - 140, D - 140, (hD - 70) * 0.85, layer, color));
      // Center Drain
      plan.push(new CircleEntity(new Vec2(0, 0), 30, layer, color));

      // Front
      front.push(createFilletPolyline(-hW, 0, W, H, 60, layer, color));
      // Side
      side.push(createFilletPolyline(-hD, 0, D, H, 60, layer, color));
    } else {
      // Porcelain Toilet
      plan.push(createWipeoutMask([
        new Vec2(-hW, -hD), new Vec2(hW, -hD),
        new Vec2(hW, hD), new Vec2(-hW, hD)
      ], 40));

      // Tank / Wall Cistern
      const tankD = Math.min(180, D * 0.35);
      plan.push(createFilletPolyline(-hW, hD - tankD, W, tankD, 20, layer, color));
      // Flush Buttons
      plan.push(new CircleEntity(new Vec2(-30, hD - tankD / 2), 16, layer, color));
      plan.push(new CircleEntity(new Vec2(30, hD - tankD / 2), 12, layer, color));

      // Elongated Bowl Rim
      const bowlD = D - tankD;
      plan.push(createFilletPolyline(-hW + 15, -hD, W - 30, bowlD, (W - 30) / 2, layer, color));
      // Inner Hole
      plan.push(createFilletPolyline(-hW + 45, -hD + 35, W - 90, bowlD - 70, (W - 90) / 2, layer, color));

      // Front
      front.push(createFilletPolyline(-hW, 0, W, H * 0.9, 30, layer, color));
      // Side
      side.push(createFilletPolyline(-hD, 0, D, H, 30, layer, color));
    }

  } else if (cat === 'vehicles') {
    // -------------------------------------------------------------
    // ---- VEHICLE (CAR / SUV) ----
    // -------------------------------------------------------------
    plan.push(createWipeoutMask([
      new Vec2(-hW, -hD), new Vec2(hW, -hD),
      new Vec2(hW, hD), new Vec2(-hW, hD)
    ], 180));

    // Vehicle Body
    plan.push(createFilletPolyline(-hW, -hD, W, D, 180, layer, color));

    // Windshield (Front)
    plan.push(createFilletPolyline(-hW + 100, hD - 1300, W - 200, 450, 80, layer, color));
    // Rear Window
    plan.push(createFilletPolyline(-hW + 120, -hD + 600, W - 240, 380, 60, layer, color));
    // Roof Panel
    plan.push(createFilletPolyline(-hW + 140, -hD + 1050, W - 280, D - 2450, 80, layer, color));
    // Side Mirrors
    plan.push(createFilletPolyline(-hW - 140, hD - 1500, 140, 180, 30, layer, color));
    plan.push(createFilletPolyline(hW, hD - 1500, 140, 180, 30, layer, color));

    // Front & Side
    front.push(createFilletPolyline(-hW, 0, W, H, 80, layer, color));
    side.push(createFilletPolyline(-hD, 0, D, H, 120, layer, color));

  } else {
    // -------------------------------------------------------------
    // ---- GENERIC ARCHITECTURAL FIXTURE / LANDSCAPE ----
    // -------------------------------------------------------------
    plan.push(createWipeoutMask([
      new Vec2(-hW, -hD), new Vec2(hW, -hD),
      new Vec2(hW, hD), new Vec2(-hW, hD)
    ], 30));

    plan.push(createFilletPolyline(-hW, -hD, W, D, 30, layer, color));
    plan.push(new CircleEntity(new Vec2(0, 0), Math.min(hW, hD) * 0.4, layer, color));
    plan.push(new LineEntity(new Vec2(-hW, 0), new Vec2(hW, 0), layer, color));
    plan.push(new LineEntity(new Vec2(0, -hD), new Vec2(0, hD), layer, color));

    front.push(createFilletPolyline(-hW, 0, W, H, 20, layer, color));
    side.push(createFilletPolyline(-hD, 0, D, H, 20, layer, color));
  }

  return {
    id: `ai_block_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`,
    name: name,
    category: cat,
    widthMm: W,
    depthMm: D,
    heightMm: H,
    basePoint: basePoint,
    layer: layer,
    color: color,
    views: {
      plan: plan,
      front: front.length > 0 ? front : plan,
      side: side.length > 0 ? side : plan
    }
  };
}

/**
 * Natural language interpreter for Block Vectorizer prompt.
 */
export function parseBlockPrompt(promptText) {
  const text = String(promptText || '').toLowerCase();
  
  let category = 'living';
  let name = 'Modern Architectural Block';
  let W = 2000, D = 900, H = 800;

  if (text.includes('sofa') || text.includes('couch') || text.includes('sectional') || text.includes('loveseat')) {
    category = 'living';
    name = text.includes('3') ? '3-Seater Sofa' : (text.includes('2') ? '2-Seater Loveseat' : 'Modern Living Sofa');
    W = text.includes('3') ? 2300 : (text.includes('2') ? 1700 : 2100);
    D = 950;
    H = 820;
  } else if (text.includes('armchair') || text.includes('chair') || text.includes('lounge') || text.includes('recliner')) {
    category = 'living';
    name = 'Lounge Club Chair';
    W = 900;
    D = 880;
    H = 780;
  } else if (text.includes('bed') || text.includes('king') || text.includes('queen') || text.includes('nightstand')) {
    category = 'bedroom';
    name = text.includes('king') ? 'King Platform Bed' : 'Queen Platform Bed';
    W = text.includes('king') ? 2800 : 2400;
    D = 2150;
    H = 1100;
  } else if (text.includes('dining') || text.includes('table') || text.includes('conference')) {
    category = 'dining';
    name = 'Dining Table Set';
    W = 1800;
    D = 900;
    H = 750;
  } else if (text.includes('desk') || text.includes('workstation') || text.includes('office')) {
    category = 'office';
    name = 'Executive Desk';
    W = 1800;
    D = 800;
    H = 750;
  } else if (text.includes('toilet') || text.includes('wc') || text.includes('water closet')) {
    category = 'sanitary';
    name = 'Wall-Hung Toilet';
    W = 380;
    D = 560;
    H = 400;
  } else if (text.includes('tub') || text.includes('bathtub') || text.includes('soaking')) {
    category = 'sanitary';
    name = 'Freestanding Bathtub';
    W = 1700;
    D = 800;
    H = 580;
  } else if (text.includes('car') || text.includes('suv') || text.includes('vehicle') || text.includes('sedan') || text.includes('truck')) {
    category = 'vehicles';
    name = 'Modern SUV';
    W = 2000;
    D = 4950;
    H = 1750;
  } else if (text.includes('tree') || text.includes('plant') || text.includes('landscape') || text.includes('shrub')) {
    category = 'landscape';
    name = 'Canopy Shade Tree';
    W = 3500;
    D = 3500;
    H = 5000;
  }

  // Extract explicit dimensions (e.g. 2400x1000 or 2.4m x 1.0m)
  const dimMatch = text.match(/(\d+(?:\.\d+)?)\s*(?:mm|m|x|\*)\s*(\d+(?:\.\d+)?)/i);
  if (dimMatch) {
    let d1 = parseFloat(dimMatch[1]);
    let d2 = parseFloat(dimMatch[2]);
    if (d1 < 20) d1 *= 1000;
    if (d2 < 20) d2 *= 1000;
    if (d1 > 100 && d2 > 100) {
      W = Math.max(d1, d2);
      D = Math.min(d1, d2);
    }
  }

  return { name, category, widthMm: W, depthMm: D, heightMm: H };
}
