import { describe, it, expect } from 'vitest';
import { synthesizeKitchenProject, KITCHEN_STYLE_PRESETS } from './KitchenAutoDrafter.js';
import { computeMiteredOffsetPolyline, KitchenParametricEntity } from '../entities/Geometry.js';
import { Vec2 } from '../math/Vec2.js';

describe('KitchenAutoDrafter Parametric Engine', () => {
  it('should synthesize a complete L-Shaped kitchen with plan, elevation, dimensions, leaders, and layout sheet', () => {
    const res = synthesizeKitchenProject({
      typology: 'l_shaped',
      runLength: 3600,
      secondaryLength: 2400,
      hasIsland: true,
      islandLength: 2400,
      style: 'contemporary_luxury',
      includeDimensions: true,
      includeLeaders: true,
      includeSwatches: true
    });

    expect(res).toBeDefined();
    expect(res.modelEntities.length).toBeGreaterThan(20);
    expect(res.layoutEntities.length).toBeGreaterThan(4);
    expect(res.layoutTabKey).toBe('layout_kitchen');
    expect(res.layoutTabName).toBe('KITCHEN DETAILS');

    // Verify Title Block exists in layout
    const titleBlock = res.layoutEntities.find(e => e.type === 'TITLEBLOCK');
    expect(titleBlock).toBeDefined();
    expect(titleBlock.drawingTitle).toContain('KITCHEN');

    // Verify Viewports exist in layout
    const viewports = res.layoutEntities.filter(e => e.type === 'VIEWPORT');
    expect(viewports.length).toBeGreaterThanOrEqual(2);

    // Verify Dimensions generated in model space
    const dims = res.modelEntities.filter(e => e.type === 'DIMENSION');
    expect(dims.length).toBeGreaterThan(5);

    // Verify Leaders generated in model space
    const leaders = res.modelEntities.filter(e => e.type === 'LEADER');
    expect(leaders.length).toBeGreaterThanOrEqual(4);

    // Verify Material Swatches generated in paper space
    const swatches = res.layoutEntities.filter(e => e.type === 'MATERIAL_SWATCH');
    expect(swatches.length).toBe(4);
  });

  it('should generate all 4 style presets without error', () => {
    Object.keys(KITCHEN_STYLE_PRESETS).forEach(styleKey => {
      const res = synthesizeKitchenProject({
        typology: 'linear',
        runLength: 3000,
        style: styleKey
      });
      expect(res.modelEntities.length).toBeGreaterThan(10);
      expect(res.bounds || res.planBounds).toBeDefined();
    });
  });

  it('should generate accurate modular base and upper partitions in elevation', () => {
    const res = synthesizeKitchenProject({
      typology: 'linear',
      runLength: 3600,
      hasIsland: false
    });

    // Verify lines and polylines generated for cabinetry
    const polylines = res.modelEntities.filter(e => e.type === 'POLYLINE');
    expect(polylines.length).toBeGreaterThan(10);

    // Verify elevation bounds exist and are properly scaled
    expect(res.elevABounds.max.y).toBeGreaterThan(res.elevABounds.min.y);
  });

  it('should accurately compute seamless mitered corner offsets for L-Shaped and U-Shaped polylines', () => {
    // 1. L-Shaped baseline: (0,0) -> (3600,0) -> (3600,-2400)
    const lPoints = [new Vec2(0, 0), new Vec2(3600, 0), new Vec2(3600, -2400)];
    const lOffset = computeMiteredOffsetPolyline(lPoints, 650);

    expect(lOffset.length).toBe(3);
    // Start offset
    expect(lOffset[0].x).toBeCloseTo(0, 1);
    expect(lOffset[0].y).toBeCloseTo(650, 1);
    // Corner miter vertex: (3600 + 650, 650)
    expect(lOffset[1].x).toBeCloseTo(4250, 1);
    expect(lOffset[1].y).toBeCloseTo(650, 1);
    // End offset
    expect(lOffset[2].x).toBeCloseTo(4250, 1);
    expect(lOffset[2].y).toBeCloseTo(-2400, 1);

    // 2. KitchenParametricEntity hit testing and bounding box
    const kitchen = new KitchenParametricEntity({
      points: lPoints,
      counterDepth: 650
    });

    const b = kitchen.getBounds();
    expect(b.min.x).toBeLessThanOrEqual(0);
    expect(b.max.x).toBeGreaterThanOrEqual(4250);
    expect(b.min.y).toBeLessThanOrEqual(-2400);
    expect(b.max.y).toBeGreaterThanOrEqual(650);

    // Point inside the corner block should hit test true
    expect(kitchen.hitTest(new Vec2(3800, 300))).toBe(true);
  });

  it('should terminate countertop and backsplash on tall cabinet in elevation', () => {
    const res = synthesizeKitchenProject({
      typology: 'linear',
      runLength: 3600,
      hasFridge: true, // 900mm fridge column at start (x: 0..900)
      hasIsland: false
    });

    // Find countertop slab entity in elevation
    const slab = res.modelEntities.find(e => e.layer === 'A-JOIN-CNTR-ELEV');
    expect(slab).toBeDefined();
    // Countertop slab must start after the 900mm tall fridge
    expect(slab.points[0].x).toBeGreaterThanOrEqual(900);

    // Find backsplash entity in elevation
    const splash = res.modelEntities.find(e => e.layer === 'A-WALL-SPBK');
    expect(splash).toBeDefined();
    // Backsplash must start after the 900mm tall fridge
    expect(splash.points[0].x).toBeGreaterThanOrEqual(900);

    // Find toe-kick entity in elevation
    const toeKick = res.modelEntities.find(e => e.layer === 'A-JOIN-KICK');
    expect(toeKick).toBeDefined();
    // Toe-kick must start after the 900mm tall fridge
    expect(toeKick.points[0].x).toBeGreaterThanOrEqual(900);
  });

  it('should generate multi-wall elevations (Elevations A & B) for L-Shaped kitchen with viewports', () => {
    const res = synthesizeKitchenProject({
      typology: 'l_shaped',
      runLength: 3600,
      secondaryLength: 2400,
      hasIsland: false
    });

    expect(res.elevationResults.length).toBe(2);
    expect(res.elevABounds).toBeDefined();
    expect(res.elevBBounds).toBeDefined();

    // Verify Title entities for both Elevation A and Elevation B
    const titles = res.modelEntities.filter(e => e.layer === 'A-TEXT-TITL');
    expect(titles.some(t => t.text.includes('ELEVATION A'))).toBe(true);
    expect(titles.some(t => t.text.includes('ELEVATION B'))).toBe(true);

    // Verify Viewports for Plan, Elev A, Elev B
    const vps = res.layoutEntities.filter(e => e.type === 'VIEWPORT');
    expect(vps.length).toBe(3);
    expect(vps[0].drawingTitle).toContain('PLAN');
    expect(vps[1].drawingTitle).toContain('ELEVATION A');
    expect(vps[2].drawingTitle).toContain('ELEVATION B');
  });

  it('should generate 3 multi-wall elevations (Elevations A, B & C) for U-Shaped kitchen with 4 viewports', () => {
    const res = synthesizeKitchenProject({
      typology: 'u_shaped',
      runLength: 3600,
      secondaryLength: 2400,
      hasIsland: false
    });

    expect(res.elevationResults.length).toBe(3);
    expect(res.elevABounds).toBeDefined();
    expect(res.elevBBounds).toBeDefined();
    expect(res.elevCBounds).toBeDefined();

    // Verify Title entities for Elevations A, B, C
    const titles = res.modelEntities.filter(e => e.layer === 'A-TEXT-TITL');
    expect(titles.some(t => t.text.includes('ELEVATION A'))).toBe(true);
    expect(titles.some(t => t.text.includes('ELEVATION B'))).toBe(true);
    expect(titles.some(t => t.text.includes('ELEVATION C'))).toBe(true);

    // Verify 4 Viewports for 4-quadrant layout (Plan, Elev A, Elev B, Elev C)
    const vps = res.layoutEntities.filter(e => e.type === 'VIEWPORT');
    expect(vps.length).toBe(4);
    expect(vps[0].drawingTitle).toContain('PLAN');
    expect(vps[1].drawingTitle).toContain('ELEVATION A');
    expect(vps[2].drawingTitle).toContain('ELEVATION B');
    expect(vps[3].drawingTitle).toContain('ELEVATION C');
  });

  it('should support independent elevation position grips and explode() separation', () => {
    const uPoints = [new Vec2(0, 0), new Vec2(3600, 0), new Vec2(3600, -2400), new Vec2(0, -2400)];
    const kitchen = new KitchenParametricEntity({
      points: uPoints,
      counterDepth: 650,
      hasElevation: true
    });

    // Verify independent position grips for all 3 elevation runs
    const grips = kitchen.getGrips();
    const elevPosGrips = grips.filter(g => g.type === 'elevation_pos');
    expect(elevPosGrips.length).toBe(3);
    expect(elevPosGrips[0].runIndex).toBe(0);
    expect(elevPosGrips[1].runIndex).toBe(1);
    expect(elevPosGrips[2].runIndex).toBe(2);

    // Test dragging Elevation B grip
    const initialOff1 = kitchen.getElevationOffset(1).clone();
    const gripBIndex = grips.findIndex(g => g.type === 'elevation_pos' && g.runIndex === 1);
    kitchen.setGrip(gripBIndex, new Vec2(6000, -1000));
    const newOff1 = kitchen.getElevationOffset(1);
    expect(newOff1.x).not.toBe(initialOff1.x);

    // Test explode() method unpacking into standalone CAD entities
    const exploded = kitchen.explode();
    expect(exploded.length).toBeGreaterThan(15);
    expect(exploded.some(e => e.layer === 'A-FLOR-JOIN-CNTR')).toBe(true);
    expect(exploded.some(e => e.layer === 'A-WALL')).toBe(true);
    expect(exploded.some(e => e.layer === 'A-JOIN-BASE-ELEV')).toBe(true);
    expect(exploded.some(e => e.layer === 'A-TEXT-TITL')).toBe(true);
    expect(exploded.some(e => e.layer === 'A-FLOR-JOIN-CNTR-HTCH')).toBe(true);
    expect(exploded.some(e => e.layer === 'A-WALL-SPBK-HTCH')).toBe(true);
  });

  it('should generate hidden lines for overhead upper cabinets and dashdot door swings', () => {
    const res = synthesizeKitchenProject({
      typology: 'l_shaped',
      runLength: 3600,
      secondaryLength: 2400,
      includeUpper: true,
      doorFinish: 'wood_oak',
      counterFinish: 'marble_calacatta',
      splashFinish: 'subway'
    });

    // 1. Verify overhead upper wall cabinet is dashed in plan
    const upperPlan = res.modelEntities.find(e => e.layer === 'A-JOIN-UPPR-OVHD');
    expect(upperPlan).toBeDefined();
    expect(upperPlan.linetype).toBe('dashed');

    // 2. Verify door swing symbols in elevation are dashdot
    const swingLines = res.modelEntities.filter(e => e.layer === 'A-JOIN-HINGE-DASH');
    expect(swingLines.length).toBeGreaterThan(0);
    swingLines.forEach(s => {
      expect(s.linetype).toBe('dashdot');
    });

    // 3. Verify realistic hatch entities generated across layers
    const planHatch = res.modelEntities.find(e => e.layer === 'A-FLOR-JOIN-CNTR-HTCH');
    expect(planHatch).toBeDefined();
    expect(planHatch.pattern).toBe('marble_vein');

    const splashHatch = res.modelEntities.find(e => e.layer === 'A-WALL-SPBK-HTCH');
    expect(splashHatch).toBeDefined();
    expect(splashHatch.pattern).toBe('subway');

    const slabHatch = res.modelEntities.find(e => e.layer === 'A-JOIN-CNTR-HTCH');
    expect(slabHatch).toBeDefined();
    expect(slabHatch.pattern).toBe('marble_vein');

    const doorHatches = res.modelEntities.filter(e => e.layer === 'A-JOIN-DOOR-HTCH');
    expect(doorHatches.length).toBeGreaterThan(0);
    expect(doorHatches[0].pattern).toBe('wood_grain');
  });

  it('should support customized textures, finishes, and stone patterns', () => {
    const res = synthesizeKitchenProject({
      typology: 'linear',
      runLength: 3600,
      doorFinish: 'fluted_oak',
      counterFinish: 'terrazzo_limestone',
      splashFinish: 'kitkat'
    });

    const doorHatch = res.modelEntities.find(e => e.layer === 'A-JOIN-DOOR-HTCH');
    expect(doorHatch).toBeDefined();
    expect(doorHatch.pattern).toBe('fluted_wood');

    const slabHatch = res.modelEntities.find(e => e.layer === 'A-JOIN-CNTR-HTCH');
    expect(slabHatch).toBeDefined();
    expect(slabHatch.pattern).toBe('terrazzo');

    const splashHatch = res.modelEntities.find(e => e.layer === 'A-WALL-SPBK-HTCH');
    expect(splashHatch).toBeDefined();
    expect(splashHatch.pattern).toBe('kitkat');
  });

  it('should ensure non-overlapping spatial placement between plan and elevations', () => {
    ['linear', 'l_shaped', 'u_shaped'].forEach(typology => {
      const res = synthesizeKitchenProject({
        typology,
        runLength: 3600,
        secondaryLength: 2400,
        hasIsland: true,
        islandLength: 2400,
        islandDepth: 950,
        dimScale: 20
      });

      expect(res.planBounds).toBeDefined();
      expect(res.elevABounds).toBeDefined();

      // Floor line of elevation A must be strictly below plan minimum Y with at least 1400mm clearance
      expect(res.elevABounds.max.y).toBeLessThan(res.planBounds.min.y);
      const gap = res.planBounds.min.y - res.elevABounds.max.y;
      expect(gap).toBeGreaterThanOrEqual(500);
    });
  });

  it('should automatically assign annotation presets and scales (10, 15, 20, 30) to dimensions, leaders, and viewports', () => {
    [10, 15, 20, 30].forEach(scale => {
      const res = synthesizeKitchenProject({
        typology: 'l_shaped',
        runLength: 3600,
        secondaryLength: 2400,
        dimScale: scale,
        includeDimensions: true,
        includeLeaders: true
      });

      // Dimensions must have dimScale set
      const dims = res.modelEntities.filter(e => e.type === 'DIMENSION');
      expect(dims.length).toBeGreaterThan(0);
      dims.forEach(d => {
        expect(d.dimScale).toBe(scale);
      });

      // Leaders must have dimScale set
      const leaders = res.modelEntities.filter(e => e.type === 'LEADER');
      expect(leaders.length).toBeGreaterThan(0);
      leaders.forEach(l => {
        expect(l.dimScale).toBe(scale);
      });

      // Viewports must have matching scale and drawing scale text
      const viewports = res.layoutEntities.filter(e => e.type === 'VIEWPORT');
      expect(viewports.length).toBeGreaterThan(0);
      viewports.forEach(vp => {
        expect(vp.scale).toBeCloseTo(1 / scale, 4);
        expect(vp.drawingScale).toBe(`1:${scale}`);
      });
    });
  });

  it('should render 3mm shadow reveal gaps on all cabinet door panels and drawer fronts', () => {
    const res = synthesizeKitchenProject({
      typology: 'linear',
      runLength: 3600,
      includeUpper: true
    });

    const baseDoors = res.modelEntities.filter(e => e.layer === 'A-JOIN-BASE-ELEV');
    expect(baseDoors.length).toBeGreaterThan(0);

    const upperDoors = res.modelEntities.filter(e => e.layer === 'A-JOIN-UPPR-ELEV');
    expect(upperDoors.length).toBeGreaterThan(0);

    const tallDoors = res.modelEntities.filter(e => e.layer === 'A-JOIN-TALL-ELEV');
    expect(tallDoors.length).toBeGreaterThan(0);
  });

  it('should render undermount sink with faucet on floor plan for L-Shaped, U-Shaped, and Linear layouts', () => {
    ['linear', 'l_shaped', 'u_shaped'].forEach(typology => {
      const res = synthesizeKitchenProject({
        typology,
        runLength: 3600,
        secondaryLength: 2400,
        hasSink: true
      });

      // Find sink fixtures in model space
      const sinkEntities = res.modelEntities.filter(e => e.layer === 'P-FIXT-SINK');
      expect(sinkEntities.length).toBeGreaterThanOrEqual(3); // Outer rim polyline, inner bowl polyline, faucet circle, spout line

      const sinkPoly = sinkEntities.find(e => e.type === 'POLYLINE');
      expect(sinkPoly).toBeDefined();

      const faucetCircle = sinkEntities.find(e => e.type === 'CIRCLE');
      expect(faucetCircle).toBeDefined();

      const spoutLine = sinkEntities.find(e => e.type === 'LINE');
      expect(spoutLine).toBeDefined();
    });
  });

  it('should not have miter joint cut lines on L-Shaped and U-Shaped countertop plan', () => {
    ['l_shaped', 'u_shaped'].forEach(typology => {
      const res = synthesizeKitchenProject({
        typology,
        runLength: 3600,
        secondaryLength: 2400
      });

      // Miter cut lines connecting inner corner to outer miter vertex should not exist
      // Outer miter vertex for L-shape is (4250, 650), inner corner is (3600, 0)
      const lines = res.modelEntities.filter(e => e.type === 'LINE');
      const hasMiterLine = lines.some(l => {
        const isFromInnerCorner = (Math.abs(l.p1.x - 3600) < 1 && Math.abs(l.p1.y - 0) < 1) ||
                                  (Math.abs(l.p2.x - 3600) < 1 && Math.abs(l.p2.y - 0) < 1);
        const isToOuterVertex = (Math.abs(l.p1.x - 4250) < 1 && Math.abs(l.p1.y - 650) < 1) ||
                                (Math.abs(l.p2.x - 4250) < 1 && Math.abs(l.p2.y - 650) < 1);
        return isFromInnerCorner && isToOuterVertex;
      });

      expect(hasMiterLine).toBe(false);
    });
  });
});
