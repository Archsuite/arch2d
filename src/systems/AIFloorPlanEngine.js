/**
 * Narra2D — Architectural AI Floor Plan & MCP Synthesis Engine
 * Copyright 2026 David Paul Sales
 *
 * Implements:
 * 1. Standardized Model Context Protocol (MCP) tool-calling action schema.
 * 2. Deterministic rule-based architectural topology solver (0ms latency offline fast-path).
 * 3. Natural language prompt interpreter (extracts area, rooms, style, amenities).
 * 4. LLM API Bridge (Gemini 2.0 Flash / Custom Endpoints).
 * 5. Parametric CAD Entity conversion pipeline.
 */

export const MCP_ACTION_SCHEMA = {
  name: 'narra2d_floor_plan_generator',
  description: 'Generates coordinated 2D architectural CAD floor plans consisting of parametric walls, hosted openings, room area tags, floor finishes, and outer dimension chains.',
  parameters: {
    type: 'object',
    properties: {
      meta: {
        type: 'object',
        properties: {
          title: { type: 'string', description: 'Project or plan title' },
          targetAreaSqm: { type: 'number', description: 'Calculated gross floor area in square meters' },
          style: { type: 'string', enum: ['modern_minimalist', 'scandinavian', 'contemporary', 'industrial', 'tropical_villa'] },
          unit: { type: 'string', enum: ['mm', 'm'], default: 'mm' }
        },
        required: ['title', 'targetAreaSqm']
      },
      actions: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            action: { 
              type: 'string', 
              enum: ['create_wall', 'insert_opening', 'create_room', 'create_floor_hatch', 'place_column', 'create_dimension'] 
            },
            id: { type: 'string' },
            // create_wall
            p1: { type: 'array', items: { type: 'number' }, minItems: 2, maxItems: 2 },
            p2: { type: 'array', items: { type: 'number' }, minItems: 2, maxItems: 2 },
            thickness: { type: 'number', default: 200 },
            isExterior: { type: 'boolean', default: false },
            wallLayers: { type: 'array' },
            // insert_opening
            wallId: { type: 'string' },
            kind: { type: 'string', enum: ['door', 'window', 'pocket', 'opening'] },
            offset: { type: 'number' },
            width: { type: 'number' },
            doorType: { type: 'string' },
            windowShape: { type: 'string' },
            tagLabel: { type: 'string' },
            flipX: { type: 'boolean' },
            flipY: { type: 'boolean' },
            // create_room
            name: { type: 'string' },
            roomNumber: { type: 'string' },
            boundary: { type: 'array', items: { type: 'array', items: { type: 'number' } } },
            floorFinish: { type: 'string' },
            areaSqm: { type: 'number' },
            position: { type: 'array', items: { type: 'number' } },
            // place_column
            position: { type: 'array', items: { type: 'number' } },
            columnShape: { type: 'string' },
            columnWidth: { type: 'number' },
            columnDepth: { type: 'number' },
            // create_dimension
            dimP1: { type: 'array', items: { type: 'number' } },
            dimP2: { type: 'array', items: { type: 'number' } },
            dimOffset: { type: 'number' },
            dimOrientation: { type: 'string', enum: ['horizontal', 'vertical', 'aligned'] }
          },
          required: ['action']
        }
      }
    }
  }
};

export const TYPOLOGY_PRESETS = {
  bungalow_3bed: {
    id: 'bungalow_3bed',
    name: 'Modern 3-Bed Bungalow',
    areaSqm: 120,
    widthMm: 14000,
    depthMm: 9500,
    description: 'Master Suite with Ensuite, 2 Bedrooms, Common Bath, Open-Concept Living/Dining, Island Kitchen, Laundry, Porch & 2-Car Garage.',
    style: 'Modern Minimalist',
    rooms: [
      { id: 'foyer', name: 'ENTRY / FOYER', x: 4500, y: 0, w: 2500, h: 2000, finish: 'Marble Tile', color: '#f59e0b' },
      { id: 'porch', name: 'FRONT PORCH', x: 4500, y: -2000, w: 2500, h: 2000, finish: 'Concrete Finish', color: '#94a3b8' },
      { id: 'living', name: 'GREAT ROOM / LIVING', x: 2500, y: 2000, w: 6500, h: 4500, finish: 'Hardwood Oak', color: '#38bdf8' },
      { id: 'dining', name: 'DINING AREA', x: 2500, y: 6500, w: 4000, h: 3000, finish: 'Hardwood Oak', color: '#38bdf8' },
      { id: 'kitchen', name: 'CHEF KITCHEN', x: 6500, y: 6500, w: 4500, h: 3000, finish: 'Porcelain Tile', color: '#10b981' },
      { id: 'laundry', name: 'LAUNDRY / UTILITY', x: 11000, y: 6500, w: 3000, h: 3000, finish: 'Ceramic Tile', color: '#64748b' },
      { id: 'master_bed', name: 'MASTER BEDROOM', x: 9000, y: 0, w: 5000, h: 4200, finish: 'Hardwood Oak', color: '#ec4899' },
      { id: 'master_bath', name: 'MASTER ENSUITE', x: 9000, y: 4200, w: 5000, h: 2300, finish: 'Porcelain Marble', color: '#a855f7' },
      { id: 'bed2', name: 'BEDROOM 2', x: 0, y: 0, w: 4500, h: 3800, finish: 'Hardwood Oak', color: '#3b82f6' },
      { id: 'bed3', name: 'BEDROOM 3', x: 0, y: 3800, w: 2500, h: 3800, finish: 'Hardwood Oak', color: '#06b6d4' },
      { id: 'bath_common', name: 'COMMON BATH', x: 0, y: 7600, w: 2500, h: 1900, finish: 'Ceramic Tile', color: '#8b5cf6' },
      { id: 'garage', name: '2-CAR GARAGE', x: 7000, y: -5800, w: 6000, h: 5800, finish: 'Polished Concrete', color: '#475569' }
    ]
  },
  modern_villa: {
    id: 'modern_villa',
    name: 'Luxury Villa Suite',
    areaSqm: 240,
    widthMm: 18000,
    depthMm: 14000,
    description: 'Double-Height Foyer, Expansive Living, Formal Dining, Chef Kitchen + Pantry, Master Suite with W.I.C., 3 Guest Suites, Covered Lanai & 2-Car Garage.',
    style: 'Contemporary Luxury',
    rooms: [
      { id: 'foyer', name: 'GRAND FOYER', x: 6500, y: 0, w: 4500, h: 3500, finish: 'Polished Marble', color: '#f59e0b' },
      { id: 'living', name: 'GREAT ROOM / LIVING', x: 5000, y: 3500, w: 8000, h: 6500, finish: 'Natural Oak', color: '#38bdf8' },
      { id: 'dining', name: 'FORMAL DINING', x: 13000, y: 3500, w: 5000, h: 4500, finish: 'Natural Oak', color: '#38bdf8' },
      { id: 'kitchen', name: 'CHEF KITCHEN', x: 13000, y: 8000, w: 5000, h: 6000, finish: 'Terrazzo Slabs', color: '#10b981' },
      { id: 'lanai', name: 'COVERED LANAI / PATIO', x: 5000, y: 10000, w: 8000, h: 4000, finish: 'Exterior Travertine', color: '#94a3b8' },
      { id: 'master_bed', name: 'MASTER SUITE', x: 0, y: 6500, w: 5000, h: 5000, finish: 'Chevron Wood', color: '#ec4899' },
      { id: 'master_bath', name: 'MASTER SPA BATH', x: 0, y: 11500, w: 5000, h: 2500, finish: 'Italian Calacatta', color: '#a855f7' },
      { id: 'bed2', name: 'GUEST SUITE 1', x: 0, y: 0, w: 4500, h: 4000, finish: 'Natural Oak', color: '#3b82f6' },
      { id: 'bath2', name: 'ENSUITE 2', x: 4500, y: 0, w: 2000, h: 3500, finish: 'Porcelain Tile', color: '#8b5cf6' },
      { id: 'bed3', name: 'GUEST SUITE 2', x: 11000, y: 0, w: 4500, h: 3500, finish: 'Natural Oak', color: '#06b6d4' },
      { id: 'garage', name: '2-CAR GARAGE', x: 15500, y: -6000, w: 6500, h: 6000, finish: 'Epoxy Concrete', color: '#475569' }
    ]
  },
  compact_urban: {
    id: 'compact_urban',
    name: 'Compact Urban Home',
    areaSqm: 85,
    widthMm: 10000,
    depthMm: 8500,
    description: 'Efficient 2-Bedroom Layout with Open Living & Kitchen, Central Bathroom, Laundry Nook & Balcony.',
    style: 'Scandinavian Minimalist',
    rooms: [
      { id: 'entry', name: 'ENTRY / HALL', x: 4000, y: 0, w: 2000, h: 2000, finish: 'Ceramic Tile', color: '#f59e0b' },
      { id: 'living_dining', name: 'OPEN LIVING & DINING', x: 0, y: 2000, w: 6000, h: 4500, finish: 'Light Birch Wood', color: '#38bdf8' },
      { id: 'kitchen', name: 'KITCHENETTE', x: 0, y: 6500, w: 4000, h: 2000, finish: 'Tile Flooring', color: '#10b981' },
      { id: 'balcony', name: 'BALCONY', x: 4000, y: 6500, w: 2000, h: 2000, finish: 'Exterior Composite', color: '#94a3b8' },
      { id: 'master_bed', name: 'BEDROOM 1', x: 6000, y: 4000, w: 4000, h: 4500, finish: 'Light Birch Wood', color: '#ec4899' },
      { id: 'bed2', name: 'BEDROOM 2', x: 6000, y: 0, w: 4000, h: 4000, finish: 'Light Birch Wood', color: '#3b82f6' },
      { id: 'bath', name: 'BATHROOM', x: 2000, y: 0, w: 2000, h: 2000, finish: 'Porcelain Tile', color: '#8b5cf6' }
    ]
  },
  studio_loft: {
    id: 'studio_loft',
    name: 'Modern Studio Loft',
    areaSqm: 45,
    widthMm: 7500,
    depthMm: 6000,
    description: 'Open Living & Sleeping Space, Linear Kitchenette, Enclosed Bathroom & Walk-In Closet.',
    style: 'Industrial Loft',
    rooms: [
      { id: 'entry', name: 'ENTRY', x: 0, y: 0, w: 2000, h: 2000, finish: 'Polished Concrete', color: '#f59e0b' },
      { id: 'bath', name: 'BATHROOM', x: 0, y: 2000, w: 2200, h: 2200, finish: 'Charcoal Tile', color: '#8b5cf6' },
      { id: 'closet', name: 'W.I.C.', x: 0, y: 4200, w: 2200, h: 1800, finish: 'Polished Concrete', color: '#64748b' },
      { id: 'kitchen', name: 'LINEAR KITCHEN', x: 2200, y: 0, w: 3300, h: 2000, finish: 'Polished Concrete', color: '#10b981' },
      { id: 'main_space', name: 'LIVING & SLEEPING LOUNGE', x: 2200, y: 2000, w: 5300, h: 4000, finish: 'Warm Oak Plank', color: '#38bdf8' }
    ]
  },
  office_suite: {
    id: 'office_suite',
    name: 'Executive Office Suite',
    areaSqm: 180,
    widthMm: 15000,
    depthMm: 12000,
    description: 'Reception & Client Waiting, Conference Boardroom, 4 Executive Offices, Open Workstation Hub, Pantry & Restrooms.',
    style: 'Commercial Modern',
    rooms: [
      { id: 'reception', name: 'RECEPTION & LOBBY', x: 5000, y: 0, w: 5000, h: 4000, finish: 'Commercial Terrazzo', color: '#f59e0b' },
      { id: 'boardroom', name: 'CONFERENCE BOARDROOM', x: 10000, y: 0, w: 5000, h: 5000, finish: 'Carpet Tile', color: '#3b82f6' },
      { id: 'open_office', name: 'OPEN WORKSTATIONS HUB', x: 4000, y: 4000, w: 7000, h: 5000, finish: 'Carpet Tile', color: '#38bdf8' },
      { id: 'office1', name: 'EXECUTIVE OFFICE 1', x: 0, y: 0, w: 5000, h: 3500, finish: 'Carpet Tile', color: '#10b981' },
      { id: 'office2', name: 'EXECUTIVE OFFICE 2', x: 0, y: 3500, w: 4000, h: 3500, finish: 'Carpet Tile', color: '#10b981' },
      { id: 'office3', name: 'EXECUTIVE OFFICE 3', x: 0, y: 7000, w: 4000, h: 5000, finish: 'Carpet Tile', color: '#10b981' },
      { id: 'pantry', name: 'PANTRY & BREAKROOM', x: 11000, y: 5000, w: 4000, h: 4000, finish: 'Porcelain Tile', color: '#ec4899' },
      { id: 'restrooms', name: 'RESTROOM CORE', x: 11000, y: 9000, w: 4000, h: 3000, finish: 'Ceramic Tile', color: '#8b5cf6' }
    ]
  }
};

export class AIFloorPlanEngine {
  constructor() {
    this.currentPreset = 'bungalow_3bed';
    this.apiEndpoint = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent';
    this.apiKey = '';
  }

  /**
   * Natural Language Prompt Parser
   * Extracts architectural constraints from free-form user text
   */
  static parseNaturalLanguagePrompt(promptText) {
    if (!promptText || typeof promptText !== 'string') {
      return { presetKey: 'bungalow_3bed', targetAreaSqm: 120, style: 'Modern Minimalist' };
    }
    const text = promptText.toLowerCase();
    
    // 1. Detect target area in sqm or sqft
    let targetAreaSqm = null;
    const sqmMatch = text.match(/(\d+(?:\.\d+)?)\s*(?:sqm|sq\s*m|m2|square\s*meters?)/i);
    if (sqmMatch) {
      targetAreaSqm = parseFloat(sqmMatch[1]);
    } else {
      const sqftMatch = text.match(/(\d+(?:\.\d+)?)\s*(?:sqft|sq\s*ft|ft2|square\s*feet)/i);
      if (sqftMatch) {
        targetAreaSqm = Math.round(parseFloat(sqftMatch[1]) * 0.092903);
      }
    }

    // 2. Detect typology preset match
    let presetKey = 'bungalow_3bed';
    if (text.includes('office') || text.includes('commercial') || text.includes('workstation') || text.includes('boardroom')) {
      presetKey = 'office_suite';
      if (!targetAreaSqm) targetAreaSqm = 180;
    } else if (text.includes('studio') || text.includes('loft') || text.includes('bachelor') || (targetAreaSqm && targetAreaSqm <= 55)) {
      presetKey = 'studio_loft';
      if (!targetAreaSqm) targetAreaSqm = 45;
    } else if (text.includes('villa') || text.includes('mansion') || text.includes('luxury') || (targetAreaSqm && targetAreaSqm >= 200)) {
      presetKey = 'modern_villa';
      if (!targetAreaSqm) targetAreaSqm = 240;
    } else if (text.includes('compact') || text.includes('apartment') || text.includes('condo') || text.includes('urban') || (targetAreaSqm && targetAreaSqm <= 90)) {
      presetKey = 'compact_urban';
      if (!targetAreaSqm) targetAreaSqm = 85;
    } else {
      presetKey = 'bungalow_3bed';
      if (!targetAreaSqm) targetAreaSqm = 120;
    }

    // 3. Detect architectural style
    let style = 'Modern Minimalist';
    if (text.includes('scandinavian') || text.includes('nordic') || text.includes('japandi')) {
      style = 'Scandinavian Minimalist';
    } else if (text.includes('luxury') || text.includes('contemporary')) {
      style = 'Contemporary Luxury';
    } else if (text.includes('industrial') || text.includes('loft') || text.includes('concrete')) {
      style = 'Industrial Modern';
    } else if (text.includes('tropical') || text.includes('resort')) {
      style = 'Tropical Villa';
    }

    // 4. Extract explicit room counts if mentioned
    const bedMatch = text.match(/(\d+)\s*(?:bed|bedroom|br)/i);
    const bathMatch = text.match(/(\d+)\s*(?:bath|bathroom|ba|wc)/i);
    const roomCounts = {
      bedrooms: bedMatch ? parseInt(bedMatch[1]) : (presetKey === 'bungalow_3bed' ? 3 : (presetKey === 'modern_villa' ? 4 : (presetKey === 'compact_urban' ? 2 : 1))),
      baths: bathMatch ? parseInt(bathMatch[1]) : (presetKey === 'bungalow_3bed' ? 2 : (presetKey === 'modern_villa' ? 3 : (presetKey === 'compact_urban' ? 1 : 1)))
    };

    return {
      presetKey,
      typology: TYPOLOGY_PRESETS[presetKey]?.name || presetKey,
      targetAreaSqm: targetAreaSqm || TYPOLOGY_PRESETS[presetKey].areaSqm,
      style,
      roomCounts,
      rawPrompt: promptText
    };
  }

  /**
   * Deterministic Spatial Topology Solver
   * Computes rooms, walls, doors, windows, and outer dimensions
   */
  static synthesizeFloorPlan(config = {}) {
    const presetKey = config.presetKey || 'bungalow_3bed';
    const basePreset = TYPOLOGY_PRESETS[presetKey] || TYPOLOGY_PRESETS.bungalow_3bed;
    const targetArea = config.targetAreaSqm || basePreset.areaSqm;
    const scaleFactor = Math.sqrt(targetArea / basePreset.areaSqm);

    const extThick = config.wallThicknessExt || 200; // mm
    const intThick = config.wallThicknessInt || 100; // mm
    const wallHeight = config.wallHeight || 2800; // mm
    const autoDims = config.autoDimensions !== false;
    const autoTags = config.autoRoomTags !== false;
    const autoFloor = config.autoFloorPoche !== false;

    // Scale room coordinates
    const scaledRooms = basePreset.rooms.map(r => {
      const rx = Math.round(r.x * scaleFactor);
      const ry = Math.round(r.y * scaleFactor);
      const rw = Math.round(r.w * scaleFactor);
      const rh = Math.round(r.h * scaleFactor);
      const area = ((rw / 1000) * (rh / 1000)).toFixed(1);
      return {
        ...r,
        x: rx,
        y: ry,
        w: rw,
        h: rh,
        areaSqm: parseFloat(area),
        poly: [
          [rx, ry],
          [rx + rw, ry],
          [rx + rw, ry + rh],
          [rx, ry + rh]
        ]
      };
    });

    // 1. Extract Unique Edges for Walls
    // Identify interior partitions vs exterior boundaries
    const rawSegments = [];
    scaledRooms.forEach(room => {
      const p = room.poly;
      for (let i = 0; i < p.length; i++) {
        const pA = p[i];
        const pB = p[(i + 1) % p.length];
        rawSegments.push({
          p1: pA,
          p2: pB,
          roomId: room.id
        });
      }
    });

    // Clean & Deduplicate Wall Segments
    const initialWallSegments = [];
    const segmentCounts = new Map();

    const segKey = (p1, p2) => {
      const k1 = `${Math.round(p1[0])},${Math.round(p1[1])}`;
      const k2 = `${Math.round(p2[0])},${Math.round(p2[1])}`;
      return k1 < k2 ? `${k1}_${k2}` : `${k2}_${k1}`;
    };

    rawSegments.forEach(seg => {
      const k = segKey(seg.p1, seg.p2);
      if (!segmentCounts.has(k)) {
        segmentCounts.set(k, { count: 1, seg });
      } else {
        segmentCounts.get(k).count++;
      }
    });

    segmentCounts.forEach((val, key) => {
      const isExterior = val.count === 1;
      const thick = isExterior ? extThick : intThick;
      initialWallSegments.push({
        p1: val.seg.p1,
        p2: val.seg.p2,
        thickness: thick,
        height: wallHeight,
        isExterior: isExterior,
        length: Math.hypot(val.seg.p2[0] - val.seg.p1[0], val.seg.p2[1] - val.seg.p1[1])
      });
    });

    // Run geometric deduplication and collinear merging
    const dedupedWalls = AIFloorPlanEngine.deduplicateWallSegments(initialWallSegments, 5.0);
    let wallIdCounter = 1;
    const wallSegments = dedupedWalls.map(w => ({
      ...w,
      id: `wall_${wallIdCounter++}`
    }));

    // 2. Synthesize Openings (Doors & Windows)
    const openings = [];
    let openingIdCounter = 1;

    wallSegments.forEach(wall => {
      const len = wall.length;
      if (len < 1200) return; // Skip very short walls for openings

      if (wall.isExterior) {
        // Place Exterior Windows or Entry Doors
        const isMainFoyer = wall.p1[1] === 0 && (wall.p1[0] >= 3000 && wall.p1[0] <= 8000);
        if (isMainFoyer && wall.length >= 2000) {
          // Entry Door
          openings.push({
            id: `op_${openingIdCounter++}`,
            wallId: wall.id,
            kind: 'door',
            offset: Math.round(len / 2),
            width: 1000,
            doorType: 'single',
            tagLabel: 'D01',
            flipX: false,
            flipY: false
          });
        } else if (len >= 2400) {
          // Exterior Window (Double / Large)
          openings.push({
            id: `op_${openingIdCounter++}`,
            wallId: wall.id,
            kind: 'window',
            offset: Math.round(len / 2),
            width: Math.min(1800, Math.round(len * 0.55)),
            windowShape: 'rectangle',
            tagLabel: `W0${openings.filter(o => o.kind === 'window').length + 1}`
          });
        } else if (len >= 1400) {
          // Standard Window
          openings.push({
            id: `op_${openingIdCounter++}`,
            wallId: wall.id,
            kind: 'window',
            offset: Math.round(len / 2),
            width: 1000,
            windowShape: 'rectangle',
            tagLabel: `W0${openings.filter(o => o.kind === 'window').length + 1}`
          });
        }
      } else {
        // Interior Room Passage Doors
        if (len >= 1500) {
          const isBath = wall.id.includes('bath');
          openings.push({
            id: `op_${openingIdCounter++}`,
            wallId: wall.id,
            kind: 'door',
            offset: Math.min(len - 550, Math.max(550, Math.round(len * 0.35))),
            width: isBath ? 800 : 900,
            doorType: 'single',
            tagLabel: `D0${openings.filter(o => o.kind === 'door').length + 1}`,
            flipX: false,
            flipY: true
          });
        }
      }
    });

    // 3. Synthesize Outer Dimensions
    const dimensions = [];
    if (autoDims) {
      let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
      scaledRooms.forEach(r => {
        minX = Math.min(minX, r.x);
        minY = Math.min(minY, r.y);
        maxX = Math.max(maxX, r.x + r.w);
        maxY = Math.max(maxY, r.y + r.h);
      });

      const dimOffset = 1400; // mm offset outside building footprint
      // Overall Horizontal Top
      dimensions.push({
        dimP1: [minX, maxY],
        dimP2: [maxX, maxY],
        dimOffset: dimOffset,
        dimOrientation: 'horizontal'
      });
      // Overall Vertical Left
      dimensions.push({
        dimP1: [minX, minY],
        dimP2: [minX, maxY],
        dimOffset: dimOffset,
        dimOrientation: 'vertical'
      });
    }

    // 4. Assemble Complete MCP Payload
    const calculatedGrossArea = scaledRooms.reduce((sum, r) => sum + r.areaSqm, 0);

    const payload = {
      meta: {
        title: config.title || basePreset.name,
        typology: basePreset.name,
        presetKey: presetKey,
        targetAreaSqm: parseFloat(calculatedGrossArea.toFixed(1)),
        totalAreaSqm: parseFloat(calculatedGrossArea.toFixed(1)),
        efficiency: 0.86,
        style: config.style || basePreset.style,
        unit: 'mm',
        roomCount: scaledRooms.length
      },
      actions: [
        // Walls
        ...wallSegments.map(w => ({
          action: 'create_wall',
          id: w.id,
          p1: w.p1,
          p2: w.p2,
          thickness: w.thickness,
          height: w.height,
          isExterior: w.isExterior
        })),
        // Openings
        ...openings.map(o => ({
          action: 'insert_opening',
          id: o.id,
          wallId: o.wallId,
          kind: o.kind,
          offset: o.offset,
          width: o.width,
          doorType: o.doorType || 'single',
          windowShape: o.windowShape || 'rectangle',
          tagLabel: o.tagLabel,
          flipX: !!o.flipX,
          flipY: !!o.flipY
        })),
        // Rooms
        ...scaledRooms.map((r, idx) => ({
          action: 'create_room',
          id: r.id,
          name: r.name,
          roomNumber: `10${idx + 1}`,
          boundary: r.poly,
          areaSqm: r.areaSqm,
          floorFinish: r.finish,
          position: [r.x + r.w / 2, r.y + r.h / 2],
          color: r.color
        })),
        // Dimensions
        ...dimensions.map(d => ({
          action: 'create_dimension',
          p1: d.dimP1,
          p2: d.dimP2,
          dimP1: d.dimP1,
          dimP2: d.dimP2,
          dimOffset: d.dimOffset,
          dimOrientation: d.dimOrientation
        }))
      ]
    };

    return payload;
  }

  /**
   * Online Gemini 2.0 Flash / OpenAI API Bridge
   */
  static async callGenerativeModel(apiKey, promptText, options = {}) {
    if (!apiKey) {
      // Offline fallback: Use deterministic spatial solver
      const parsed = AIFloorPlanEngine.parseNaturalLanguagePrompt(promptText);
      return AIFloorPlanEngine.synthesizeFloorPlan({
        ...parsed,
        ...options
      });
    }

    const modelName = options.apiEndpoint || 'gemini-2.0-flash';
    try {
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${apiKey}`;
      const systemInstruction = `You are Narra2D's AI Architect engine. Given a natural language architectural request, output ONLY a valid JSON object strictly matching this schema:
{
  "meta": { "title": "string", "typology": "string", "totalAreaSqm": number, "efficiency": 0.86, "roomCount": number },
  "actions": [
    { "action": "create_wall", "id": number, "p1": [x1, y1], "p2": [x2, y2], "thickness": 200, "height": 2800, "isExterior": boolean },
    { "action": "insert_opening", "id": number, "wallId": number, "kind": "door" | "window", "offset": number, "width": number, "doorType": "single" | "sliding" | "pocket" | "double", "tagLabel": "string" },
    { "action": "create_room", "id": number, "name": "string", "roomNumber": "string", "boundary": [[x,y],...], "areaSqm": number, "floorFinish": "string", "position": [cx, cy], "color": "string" },
    { "action": "create_dimension", "p1": [x1, y1], "p2": [x2, y2], "dimOffset": 1400, "dimOrientation": "horizontal" | "vertical" }
  ]
}
Coordinates must be in millimeters (mm). All rooms must form a clean, contiguous rectangular or orthogonal footprint with zero overlapping walls.`;

      const reqBody = {
        contents: [
          { role: 'user', parts: [{ text: `${systemInstruction}\n\nUser Architectural Request: ${promptText || 'Modern Bungalow Layout'}` }] }
        ],
        generationConfig: {
          responseMimeType: 'application/json',
          temperature: options.temperature !== undefined ? options.temperature : 0.7
        }
      };

      const resp = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(reqBody)
      });

      if (!resp.ok) {
        let errDetail = `${resp.status} ${resp.statusText}`;
        try {
          const errJson = await resp.json();
          if (errJson.error?.message) errDetail = errJson.error.message;
        } catch (_) {}
        throw new Error(`Gemini API Error: ${errDetail}`);
      }

      const json = await resp.json();
      const rawText = json.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!rawText) throw new Error('Empty response received from Gemini');

      let cleaned = rawText.trim();
      if (cleaned.startsWith('```json')) cleaned = cleaned.replace(/^```json\s*/i, '').replace(/```\s*$/, '').trim();
      else if (cleaned.startsWith('```')) cleaned = cleaned.replace(/^```\s*/i, '').replace(/```\s*$/, '').trim();

      const firstBrace = cleaned.indexOf('{');
      const lastBrace = cleaned.lastIndexOf('}');
      if (firstBrace !== -1 && lastBrace !== -1 && lastBrace > firstBrace) {
        cleaned = cleaned.substring(firstBrace, lastBrace + 1);
      }

      let parsedPayload = JSON.parse(cleaned);

      // Normalize payload structure if nested
      if (!parsedPayload.actions && parsedPayload.plan?.actions) {
        parsedPayload = parsedPayload.plan;
      }

      if (!parsedPayload.actions || !Array.isArray(parsedPayload.actions) || parsedPayload.actions.length === 0) {
        throw new Error('Gemini response did not contain architectural actions');
      }

      return parsedPayload;
    } catch (err) {
      console.warn('Gemini API call error:', err);
      // Re-throw so caller can display exact error or toast before fallback
      throw err;
    }
  }

  /**
   * Universal Wall Segment Deduplication & Collinear Merge
   * Purges coincident, reversed, and overlapping collinear wall segments
   */
  static deduplicateWallSegments(segments, tolerance = 5.0) {
    if (!Array.isArray(segments) || segments.length === 0) return [];

    let current = segments.map(s => ({ ...s }));
    let changed = true;
    let iterations = 0;

    while (changed && iterations < 10) {
      changed = false;
      iterations++;
      const result = [];

      for (const seg of current) {
        const p1 = seg.p1;
        const p2 = seg.p2;
        if (!p1 || !p2) continue;
        
        const x1 = p1[0] !== undefined ? p1[0] : p1.x;
        const y1 = p1[1] !== undefined ? p1[1] : p1.y;
        const x2 = p2[0] !== undefined ? p2[0] : p2.x;
        const y2 = p2[1] !== undefined ? p2[1] : p2.y;
        
        const len = Math.hypot(x2 - x1, y2 - y1);
        if (len < tolerance) continue; // Skip zero-length degenerate segments

        const dx = (x2 - x1) / len;
        const dy = (y2 - y1) / len;

        let isDuplicate = false;

        for (let j = 0; j < result.length; j++) {
          const exist = result[j];
          const ex1 = exist.p1[0] !== undefined ? exist.p1[0] : exist.p1.x;
          const ey1 = exist.p1[1] !== undefined ? exist.p1[1] : exist.p1.y;
          const ex2 = exist.p2[0] !== undefined ? exist.p2[0] : exist.p2.x;
          const ey2 = exist.p2[1] !== undefined ? exist.p2[1] : exist.p2.y;
          const eLen = Math.hypot(ex2 - ex1, ey2 - ey1);
          if (eLen < tolerance) continue;

          const edx = (ex2 - ex1) / eLen;
          const edy = (ey2 - ey1) / eLen;

          // 1. Direct or Reversed Endpoint match
          const d11 = Math.hypot(x1 - ex1, y1 - ey1);
          const d22 = Math.hypot(x2 - ex2, y2 - ey2);
          const d12 = Math.hypot(x1 - ex2, y1 - ey2);
          const d21 = Math.hypot(x2 - ex1, y2 - ey1);

          if ((d11 < tolerance && d22 < tolerance) || (d12 < tolerance && d21 < tolerance)) {
            // Exact duplicate found. Preserve exterior/thicker property if present
            if (seg.isExterior) exist.isExterior = true;
            if (seg.thickness && seg.thickness > (exist.thickness || 0)) exist.thickness = seg.thickness;
            isDuplicate = true;
            changed = true;
            break;
          }

          // 2. Collinear Check
          // Are they parallel? Cross product between direction vectors
          const cross = Math.abs(dx * edy - dy * edx);
          if (cross < 0.02) { // Angle < ~1 degree
            // Perpendicular distance from p1 and p2 to line of exist
            const perp1 = Math.abs((x1 - ex1) * (-edy) + (y1 - ey1) * edx);
            const perp2 = Math.abs((x2 - ex1) * (-edy) + (y2 - ey1) * edx);

            if (perp1 < tolerance && perp2 < tolerance) {
              // Segments are collinear! Project onto exist unit axis
              const t1 = (x1 - ex1) * edx + (y1 - ey1) * edy;
              const t2 = (x2 - ex1) * edx + (y2 - ey1) * edy;
              const minT = Math.min(t1, t2);
              const maxT = Math.max(t1, t2);

              // Exist segment spans [0, eLen]
              const ovMin = Math.max(0, minT);
              const ovMax = Math.min(eLen, maxT);
              const overlapLen = ovMax - ovMin;

              if (overlapLen > tolerance) {
                // Overlap or containment detected!
                const mergedMin = Math.min(0, minT);
                const mergedMax = Math.max(eLen, maxT);

                // Update existing segment endpoints to encompass the union
                const newEx1 = ex1 + edx * mergedMin;
                const newEy1 = ey1 + edy * mergedMin;
                const newEx2 = ex1 + edx * mergedMax;
                const newEy2 = ey1 + edy * mergedMax;

                if (exist.p1[0] !== undefined) {
                  exist.p1 = [Math.round(newEx1), Math.round(newEy1)];
                  exist.p2 = [Math.round(newEx2), Math.round(newEy2)];
                } else {
                  exist.p1 = { x: newEx1, y: newEy1 };
                  exist.p2 = { x: newEx2, y: newEy2 };
                }
                exist.length = Math.hypot(newEx2 - newEx1, newEy2 - newEy1);
                if (seg.isExterior) exist.isExterior = true;
                if (seg.thickness && seg.thickness > (exist.thickness || 0)) exist.thickness = seg.thickness;

                isDuplicate = true;
                changed = true;
                break;
              }
            }
          }
        }

        if (!isDuplicate) {
          result.push(seg);
        }
      }
      current = result;
    }

    return current;
  }
}

export default AIFloorPlanEngine;
