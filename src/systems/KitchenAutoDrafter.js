/**
 * KitchenAutoDrafter.js — ZyneCAD Automated Parametric Kitchen Layout & Joinery Elevation Engine
 * Copyright 2026 David Paul Sales
 *
 * Fully automated generator for:
 * 1. Parametric Kitchen Floor Plans (Base, Upper, Tall, Island, Appliances, Sinks, Cooktops, Swings).
 * 2. Front & Island Millwork Elevations (Cabinet doors, drawers, reveals, hinge dashes, backsplash, range hood, toe-kick).
 * 3. Automatic Continuous Chain Dimensions (Horizontal module width strings & Vertical height datum strings).
 * 4. Architectural Multileader Callouts for Finishing Materials (Countertop, Cabinetry, Splashback, Toe-Kick, Appliances).
 * 5. One-Click Layout Sheet Assembly ('KITCHEN DETAILS' / 'A-401') with pre-calibrated Viewports, TitleBlock, and Material Swatches.
 */

import { Vec2 } from '../math/Vec2.js';
import {
  LineEntity,
  PolylineEntity,
  RectangleEntity,
  CircleEntity,
  ArcEntity,
  PolygonEntity,
  HatchEntity,
  DimensionEntity,
  LeaderEntity,
  TextEntity,
  ViewportEntity,
  TitleBlockEntity,
  MaterialSwatchEntity,
  computeMiteredOffsetPolyline
} from '../entities/Geometry.js';

export const KITCHEN_STYLE_PRESETS = {
  contemporary_luxury: {
    name: 'Contemporary Luxury',
    countertop: '20mm Engineered Quartz Slab / Calacatta Gold with Mitered 40mm Apron',
    countertopColor: '#f8fafc',
    countertopPattern: 'marble_vein',
    baseCabinets: 'Flat Panel Warm Walnut Wood Veneer / Soft-Close Push-to-Open Drawers',
    baseColor: '#78350f',
    basePattern: 'wood_grain',
    upperCabinets: 'Matte Warm White Polyurethane Lacquer / Concealed LED Strip Lighting',
    upperColor: '#f8f6f0',
    upperPattern: 'solid',
    backsplash: 'Full-Height Matching Calacatta Quartz Slab (h=600mm)',
    backsplashPattern: 'marble_vein',
    backsplashColor: '#f8fafc',
    toeKick: '100mm Recessed Matte Black Aluminum Kickboard',
    toeKickColor: '#0f172a',
    appliances: 'Integrated 4-Zone Induction Cooktop & Ducted Range Hood',
    sinkFaucet: 'Undermount Single Bowl 304 Stainless Sink w/ Brushed Brass Mixer',
    hardware: 'Concealed J-Pull / Push Latches'
  },
  japandi_minimal: {
    name: 'Japandi Warm Minimal',
    countertop: '20mm Fluted Limestone Quartz / Eased Edge Profile',
    countertopColor: '#faf8f5',
    countertopPattern: 'terrazzo',
    baseCabinets: 'Natural White Oak Slat Panels / J-Pull Finger Grooves & Soft-Close',
    baseColor: '#d4a373',
    basePattern: 'fluted_wood',
    upperCabinets: 'Natural Sand Lacquer / Open Fluted Glass Display Shelving',
    upperColor: '#fef3c7',
    upperPattern: 'wood_grain',
    backsplash: '50x200mm Kit-Kat Finger Tiles in Matte Cream with 2mm Grout',
    backsplashPattern: 'kitkat',
    backsplashColor: '#fef3c7',
    toeKick: '100mm Recessed Natural Oak Kickboard with Shadow Line',
    toeKickColor: '#78350f',
    appliances: 'Flush-Mount Induction Hob & Concealed Extractor',
    sinkFaucet: 'Undermount Composite Sand Stone Sink w/ Matte Black Tapware',
    hardware: 'Integrated Oak Finger Grooves'
  },
  modern_industrial: {
    name: 'Modern Industrial',
    countertop: '30mm Cast Concrete Composite Slab / Chiseled Edge Detail',
    countertopColor: '#cbd5e1',
    countertopPattern: 'concrete',
    baseCabinets: 'Matte Charcoal Steel-Framed Millwork w/ Dark Ash Infill Panels',
    baseColor: '#2b2d42',
    basePattern: 'solid',
    upperCabinets: 'Black Powdercoated Steel & Fluted Reeded Glass Cupboards',
    upperColor: '#475569',
    upperPattern: 'fluted_wood',
    backsplash: '75x300mm Glazed Ceramic Subway Tile in 45° Herringbone Pattern',
    backsplashPattern: 'herringbone',
    backsplashColor: '#e2e8f0',
    toeKick: '120mm Recessed Black Steel Channel Base Rail',
    toeKickColor: '#0f172a',
    appliances: 'Commercial 6-Burner Gas Range & Stainless Canopy Hood',
    sinkFaucet: 'Apron-Front Farmhouse Stainless Sink w/ Industrial Spring Coil Faucet',
    hardware: 'Matte Black Knurled Bar Pulls'
  },
  classic_shaker: {
    name: 'Classic Shaker',
    countertop: '30mm Honed Carrara Marble Slab / Ogee Edge Profile',
    countertopColor: '#f1f5f9',
    countertopPattern: 'marble_vein',
    baseCabinets: 'Classic Recessed Panel Shaker in Sage Green / Dovetail Drawers',
    baseColor: '#588157',
    basePattern: 'solid',
    upperCabinets: 'Glazed Shaker Mullion Door Wall Units in Antique White',
    upperColor: '#f8fafc',
    upperPattern: 'solid',
    backsplash: '75x300mm Subway Ceramic Tiles in Running Bond',
    backsplashPattern: 'subway',
    backsplashColor: '#f8fafc',
    toeKick: '100mm Shaker Bracketed Base Plinth Kickboard',
    toeKickColor: '#2d3748',
    appliances: 'Freestanding Dual-Fuel Range Cooker & Custom Shaker Mantle Hood',
    sinkFaucet: 'Belfast White Fireclay Ceramic Sink w/ Antique Brass Bridge Mixer',
    hardware: 'Aged Brushed Brass Mushroom Knobs'
  }
};

/**
 * Synthesizes a complete kitchen project including floor plan, elevation, dimensions, leader annotations, and layout sheet setup.
 *
 * @param {Object} config Kitchen parameters
 * @returns {Object} { modelEntities, layoutEntities, layoutTabKey, layoutTabName, planBounds, elevABounds, elevBBounds }
 */
export function synthesizeKitchenProject(config = {}) {
  const typology = config.typology || 'l_shaped'; // 'linear', 'l_shaped', 'u_shaped', 'galley', 'island_only'
  const styleKey = config.style || 'contemporary_luxury';
  const basePreset = KITCHEN_STYLE_PRESETS[styleKey] || KITCHEN_STYLE_PRESETS.contemporary_luxury;
  const stylePreset = { ...basePreset };

  if (config.doorFinish) {
    const df = config.doorFinish;
    if (df === 'wood_oak') {
      stylePreset.basePattern = 'wood_grain';
      stylePreset.baseColor = '#d4a373';
      stylePreset.upperPattern = 'wood_grain';
      stylePreset.upperColor = '#fef3c7';
      stylePreset.baseCabinets = 'Natural White Oak Timber Grain / Soft-Close';
    } else if (df === 'wood_walnut') {
      stylePreset.basePattern = 'wood_grain';
      stylePreset.baseColor = '#78350f';
      stylePreset.upperPattern = 'solid';
      stylePreset.upperColor = '#f8f6f0';
      stylePreset.baseCabinets = 'Smoked Walnut Wood Veneer Panels';
    } else if (df === 'fluted_oak') {
      stylePreset.basePattern = 'fluted_wood';
      stylePreset.baseColor = '#d4a373';
      stylePreset.upperPattern = 'fluted_wood';
      stylePreset.upperColor = '#d4a373';
      stylePreset.baseCabinets = 'Vertical Fluted Oak Slat Tambours';
    } else if (df === 'paint_anthracite') {
      stylePreset.basePattern = 'solid';
      stylePreset.baseColor = '#2b2d42';
      stylePreset.upperPattern = 'solid';
      stylePreset.upperColor = '#475569';
      stylePreset.baseCabinets = 'Matte Anthracite Charcoal Polyurethane';
    } else if (df === 'paint_sage') {
      stylePreset.basePattern = 'solid';
      stylePreset.baseColor = '#588157';
      stylePreset.upperPattern = 'solid';
      stylePreset.upperColor = '#f8fafc';
      stylePreset.baseCabinets = 'Architectural Sage Green Shaker';
    } else if (df === 'paint_alabaster') {
      stylePreset.basePattern = 'solid';
      stylePreset.baseColor = '#f8f6f0';
      stylePreset.upperPattern = 'solid';
      stylePreset.upperColor = '#f8f6f0';
      stylePreset.baseCabinets = 'Warm Alabaster White Satin Finish';
    } else if (df === 'paint_navy') {
      stylePreset.basePattern = 'solid';
      stylePreset.baseColor = '#1d3557';
      stylePreset.upperPattern = 'solid';
      stylePreset.upperColor = '#f8fafc';
      stylePreset.baseCabinets = 'Midnight Navy Deep Blue Lacquer';
    }
  }

  if (config.counterFinish) {
    const cf = config.counterFinish;
    if (cf === 'marble_calacatta') {
      stylePreset.countertopPattern = 'marble_vein';
      stylePreset.countertopColor = '#f8fafc';
      stylePreset.countertop = 'Engineered Quartz / Calacatta Gold Marble Veins';
    } else if (cf === 'marble_carrara') {
      stylePreset.countertopPattern = 'marble_vein';
      stylePreset.countertopColor = '#f1f5f9';
      stylePreset.countertop = 'Honed Carrara White Marble Slab';
    } else if (cf === 'marble_nero') {
      stylePreset.countertopPattern = 'marble_vein';
      stylePreset.countertopColor = '#1a1d20';
      stylePreset.countertop = 'Nero Marquina Black Stone with White Veining';
    } else if (cf === 'quartz_white') {
      stylePreset.countertopPattern = 'solid';
      stylePreset.countertopColor = '#ffffff';
      stylePreset.countertop = 'Pure White Engineered Quartz Slab';
    } else if (cf === 'terrazzo_limestone') {
      stylePreset.countertopPattern = 'terrazzo';
      stylePreset.countertopColor = '#faf8f5';
      stylePreset.countertop = 'Terrazzo Limestone Aggregate Slab';
    } else if (cf === 'concrete_cast') {
      stylePreset.countertopPattern = 'concrete';
      stylePreset.countertopColor = '#cbd5e1';
      stylePreset.countertop = 'Cast Concrete Composite Finished Slab';
    }
  }

  if (config.splashFinish) {
    stylePreset.backsplashPattern = config.splashFinish;
  }
  
  // Primary Run Dimensions (mm)
  const runLength = parseFloat(config.runLength) || 3600; // Total length of primary run
  const counterDepth = parseFloat(config.counterDepth) || 650; // Countertop depth (mm)
  const baseDepth = counterDepth - 50; // Cabinet carcass depth
  const counterHeight = parseFloat(config.counterHeight) || 900; // Countertop finished height
  const toeKickHeight = parseFloat(config.toeKickHeight) || 100; // Kickboard height
  const slabThickness = parseFloat(config.slabThickness) || 40; // Countertop thickness
  const baseCabinetHeight = counterHeight - toeKickHeight - slabThickness; // e.g. 760mm
  
  // Upper Cabinets Dimensions (mm)
  const includeUpper = config.includeUpper !== false;
  const upperDepth = parseFloat(config.upperDepth) || 350;
  const upperHeight = parseFloat(config.upperHeight) || 800;
  const splashbackHeight = parseFloat(config.splashbackHeight) || 600; // Clearance above counter
  const totalCeilingHeight = parseFloat(config.ceilingHeight) || 2400;
  const upperBottomElevation = counterHeight + splashbackHeight; // e.g. 1500mm
  const upperTopElevation = upperBottomElevation + upperHeight; // e.g. 2300mm
  const soffitGap = Math.max(0, totalCeilingHeight - upperTopElevation); // e.g. 100mm
  
  // Secondary Run Dimensions (for L-Shape or U-Shape)
  const secondaryLength = parseFloat(config.secondaryLength) || 2400;
  
  // Island Dimensions (if applicable)
  const hasIsland = config.hasIsland !== false && (typology === 'l_shaped' || typology === 'linear' || typology === 'island_only');
  const islandLength = parseFloat(config.islandLength) || 2400;
  const islandDepth = parseFloat(config.islandDepth) || 950;
  const islandAisle = parseFloat(config.islandAisle) || 1100;

  // Door Handle Style
  const handleType = config.handleType || 'bar_type';
  const hardwareDescriptions = {
    knob: 'Minimalist Architectural Round Knob Dots (Solid Brass / Matte Black)',
    bar_type: 'Modern Linear Precision Bar Pulls (160mm Centers)',
    hidden: 'Integrated Touch-Latch / Concealed Push-to-Open Millwork',
    aluminum_profile: 'Recessed Aluminum J-Profile Continuous Gola Channel Rails'
  };
  stylePreset.handleType = handleType;
  stylePreset.hardware = hardwareDescriptions[handleType] || stylePreset.hardware;
  
  // Origin in Model Space
  const originX = parseFloat(config.originX) || 0;
  const originY = parseFloat(config.originY) || 0;
  
  const modelEntities = [];
  const layoutEntities = [];
  
  // -------------------------------------------------------------
  // 1. CALCULATE MODULAR BASE & UPPER CABINET PARTITIONING ACROSS RUNS
  // -------------------------------------------------------------
  const typologyRuns = (config.customRuns && config.customRuns.length > 0)
    ? config.customRuns
    : partitionTypologyRuns(typology, runLength, secondaryLength, {
        hasFridge: config.hasFridge !== false,
        hasCooktop: config.hasCooktop !== false,
        hasSink: config.hasSink !== false,
        hasDishwasher: config.hasDishwasher !== false
      });

  const primaryModules = typologyRuns[0] ? typologyRuns[0].modules : [];
  
  // -------------------------------------------------------------
  // 2. GENERATE 2D KITCHEN FLOOR PLAN (Model Space)
  // -------------------------------------------------------------
  const dimScale = parseFloat(config.annotationScale || config.dimScale) || 20;
  const planOrigin = new Vec2(originX, originY);
  const planResult = generateKitchenFloorPlan({
    origin: planOrigin,
    typology,
    runLength,
    secondaryLength,
    counterDepth,
    baseDepth,
    upperDepth,
    runs: typologyRuns,
    primaryModules,
    hasIsland,
    islandLength,
    islandDepth,
    islandAisle,
    stylePreset,
    includeUpper,
    dimScale
  });
  
  modelEntities.push(...planResult.entities);
  
  // -------------------------------------------------------------
  // 3. GENERATE 2D MULTI-WALL ELEVATIONS (Model Space)
  // Positioned completely below the lowest point of the floor plan with clear architectural buffer
  // -------------------------------------------------------------
  const planBounds = planResult.bounds;
  const clearBuffer = Math.max(1400, 45 * dimScale);
  const elevFloorY = planBounds.min.y - clearBuffer - totalCeilingHeight;
  
  const elevationResults = [];
  let curElevX = originX;

  typologyRuns.forEach((rInfo, rIdx) => {
    const elevOrigin = new Vec2(curElevX, elevFloorY);
    const elevRes = generateKitchenElevationA({
      origin: elevOrigin,
      runIndex: rIdx,
      runName: rInfo.runName || `ELEVATION ${String.fromCharCode(65 + rIdx)}`,
      runLength: rInfo.length,
      primaryModules: rInfo.modules,
      counterHeight,
      toeKickHeight,
      slabThickness,
      baseCabinetHeight,
      splashbackHeight,
      upperHeight,
      totalCeilingHeight,
      stylePreset,
      includeUpper,
      dimScale
    });
    
    modelEntities.push(...elevRes.entities);
    elevationResults.push(elevRes);

    // Continuous Dimensions for this elevation
    if (config.includeDimensions !== false) {
      const elevDims = generateElevationDimensions(elevRes, elevOrigin, {
        toeKickHeight,
        counterHeight,
        slabThickness,
        splashbackHeight,
        upperHeight,
        totalCeilingHeight
      }, dimScale);
      modelEntities.push(...elevDims);
    }

    curElevX += rInfo.length + Math.max(1200, 45 * dimScale);
  });

  const elevAResult = elevationResults[0] || null;
  const elevBResult = elevationResults[1] || null;
  const elevCResult = elevationResults[2] || null;
  
  // -------------------------------------------------------------
  // 4. GENERATE 2D ISLAND ELEVATION (if island exists)
  // -------------------------------------------------------------
  let islandElevResult = null;
  if (hasIsland) {
    const islandOrigin = new Vec2(curElevX, elevFloorY);
    islandElevResult = generateIslandElevationB({
      origin: islandOrigin,
      islandLength,
      islandDepth,
      counterHeight,
      toeKickHeight,
      slabThickness,
      stylePreset,
      dimScale
    });
    modelEntities.push(...islandElevResult.entities);
  }
  
  // -------------------------------------------------------------
  // 5. AUTOMATIC FLOOR PLAN CONTINUOUS CHAIN DIMENSIONS
  // -------------------------------------------------------------
  if (config.includeDimensions !== false) {
    const planDims = generatePlanDimensions(planResult, planOrigin, counterDepth, dimScale);
    modelEntities.push(...planDims);
  }
  
  // -------------------------------------------------------------
  // 6. AUTOMATIC MATERIAL FINISHING MULTILEADERS
  // -------------------------------------------------------------
  if (config.includeLeaders !== false && elevAResult) {
    const leaderEntities = generateMaterialLeaders({
      planResult,
      elevAResult,
      elevBResult: elevBResult || islandElevResult,
      stylePreset
    }, dimScale);
    modelEntities.push(...leaderEntities);
  }
  
  // -------------------------------------------------------------
  // 7. CREATE DEDICATED LAYOUT SHEET SETUP ('KITCHEN DETAILS' / 'A-401')
  // -------------------------------------------------------------
  const layoutTabKey = 'layout_kitchen';
  const layoutTabName = 'KITCHEN DETAILS';
  
  // Assign 'space = "model"' to all model entities
  modelEntities.forEach(e => {
    e.space = 'model';
  });
  
  // Create Paper Space Title Block (A3: 420 x 297 mm)
  const titleBlock = new TitleBlockEntity('iso_a3', 'arch', layoutTabKey);
  titleBlock.projectName = config.projectName || 'MODERN RESIDENCE';
  titleBlock.drawingTitle = 'KITCHEN PLAN & JOINERY ELEVATIONS';
  titleBlock.sheetNumber = 'A-401';
  titleBlock.scaleText = `1:${dimScale}`;
  titleBlock.drawnBy = 'Narra2D Millwork';
  titleBlock.checkedBy = 'QC/ARCH';
  titleBlock.space = layoutTabKey;
  layoutEntities.push(titleBlock);
  
  // Configure Paper Space Viewports based on elevation count and dimScale
  const vpScale = 1.0 / dimScale;
  const planCenter = new Vec2((planBounds.min.x + planBounds.max.x) / 2, (planBounds.min.y + planBounds.max.y) / 2);
  
  if (elevationResults.length >= 3) {
    // 4-Quadrant Viewport Layout (Plan, Elev A, Elev B, Elev C)
    const scale = vpScale;
    const vpPlan = new ViewportEntity(new Vec2(25, 145), new Vec2(200, 275), scale, planCenter, layoutTabKey);
    vpPlan.drawingTitle = '1 / KITCHEN FLOOR PLAN';
    vpPlan.drawingScale = `1:${dimScale}`;
    layoutEntities.push(vpPlan);

    const bA = elevAResult.bounds;
    const cA = new Vec2((bA.min.x + bA.max.x) / 2, (bA.min.y + bA.max.y) / 2);
    const vpA = new ViewportEntity(new Vec2(215, 145), new Vec2(395, 275), scale, cA, layoutTabKey);
    vpA.drawingTitle = '2 / JOINERY ELEVATION A';
    vpA.drawingScale = `1:${dimScale}`;
    layoutEntities.push(vpA);

    const bB = elevBResult.bounds;
    const cB = new Vec2((bB.min.x + bB.max.x) / 2, (bB.min.y + bB.max.y) / 2);
    const vpB = new ViewportEntity(new Vec2(25, 25), new Vec2(200, 135), scale, cB, layoutTabKey);
    vpB.drawingTitle = '3 / JOINERY ELEVATION B';
    vpB.drawingScale = `1:${dimScale}`;
    layoutEntities.push(vpB);

    const bC = elevCResult.bounds;
    const cC = new Vec2((bC.min.x + bC.max.x) / 2, (bC.min.y + bC.max.y) / 2);
    const vpC = new ViewportEntity(new Vec2(215, 25), new Vec2(395, 135), scale, cC, layoutTabKey);
    vpC.drawingTitle = '4 / JOINERY ELEVATION C';
    vpC.drawingScale = `1:${dimScale}`;
    layoutEntities.push(vpC);
  } else if (elevationResults.length === 2) {
    // 3 Viewports: Plan, Elev A, Elev B
    const scale = vpScale;
    const vpPlan = new ViewportEntity(new Vec2(25, 145), new Vec2(230, 275), scale, planCenter, layoutTabKey);
    vpPlan.drawingTitle = '1 / KITCHEN FLOOR PLAN';
    vpPlan.drawingScale = `1:${dimScale}`;
    layoutEntities.push(vpPlan);

    const bA = elevAResult.bounds;
    const cA = new Vec2((bA.min.x + bA.max.x) / 2, (bA.min.y + bA.max.y) / 2);
    const vpA = new ViewportEntity(new Vec2(25, 25), new Vec2(205, 135), scale, cA, layoutTabKey);
    vpA.drawingTitle = '2 / JOINERY ELEVATION A';
    vpA.drawingScale = `1:${dimScale}`;
    layoutEntities.push(vpA);

    const bB = elevBResult.bounds;
    const cB = new Vec2((bB.min.x + bB.max.x) / 2, (bB.min.y + bB.max.y) / 2);
    const vpB = new ViewportEntity(new Vec2(215, 25), new Vec2(395, 135), scale, cB, layoutTabKey);
    vpB.drawingTitle = '3 / JOINERY ELEVATION B';
    vpB.drawingScale = `1:${dimScale}`;
    layoutEntities.push(vpB);
  } else {
    // Single Wall Elevation (+ Optional Island)
    const vp1 = new ViewportEntity(new Vec2(25, 145), new Vec2(230, 275), vpScale, planCenter, layoutTabKey);
    vp1.drawingTitle = '1 / KITCHEN FLOOR PLAN';
    vp1.drawingScale = `1:${dimScale}`;
    layoutEntities.push(vp1);

    if (elevAResult) {
      const elevABounds = elevAResult.bounds;
      const elevACenter = new Vec2((elevABounds.min.x + elevABounds.max.x) / 2, (elevABounds.min.y + elevABounds.max.y) / 2);
      const vp2 = new ViewportEntity(new Vec2(25, 25), new Vec2(265, 135), vpScale, elevACenter, layoutTabKey);
      vp2.drawingTitle = '2 / KITCHEN JOINERY ELEVATION A';
      vp2.drawingScale = `1:${dimScale}`;
      layoutEntities.push(vp2);
    }

    if (hasIsland && islandElevResult) {
      const elevBBounds = islandElevResult.bounds;
      const elevBCenter = new Vec2((elevBBounds.min.x + elevBBounds.max.x) / 2, (elevBBounds.min.y + elevBBounds.max.y) / 2);
      const vp3 = new ViewportEntity(new Vec2(240, 145), new Vec2(395, 275), vpScale, elevBCenter, layoutTabKey);
      vp3.drawingTitle = '3 / ISLAND JOINERY ELEVATION B';
      vp3.drawingScale = `1:${dimScale}`;
      layoutEntities.push(vp3);
    }
  }
  
  // 1:1 Material Swatches on Sheet (Paper Space)
  if (config.includeSwatches !== false) {
    const swatches = generateLayoutMaterialSwatches(layoutTabKey, stylePreset);
    layoutEntities.push(...swatches);
  }
  
  return {
    modelEntities,
    layoutEntities,
    layoutTabKey,
    layoutTabName,
    planBounds,
    elevABounds: elevAResult ? elevAResult.bounds : null,
    elevBBounds: elevBResult ? elevBResult.bounds : (islandElevResult ? islandElevResult.bounds : null),
    elevCBounds: elevCResult ? elevCResult.bounds : null,
    elevationResults
  };
}

/**
 * Partitions runs into architectural standard cabinet modules according to typology
 */
export function partitionTypologyRuns(typology, runLength, secondaryLength, opts = {}) {
  const runs = [];

  if (typology === 'l_shaped') {
    // Run 0: Primary Cooking Wall (e.g. Fridge + Drawers + Cooktop/Oven + Landing)
    const run0Mods = [];
    let rem0 = runLength - 650;
    if (opts.hasFridge && rem0 >= 900) {
      run0Mods.push({ type: 'fridge_tall', width: 900, label: '900 TALL FRIDGE', isTall: true });
      rem0 -= 900;
    }
    if (rem0 >= 600) {
      run0Mods.push({ type: 'drawers_3', width: 600, label: '600 3-DRAWER BANK' });
      rem0 -= 600;
    }
    if (opts.hasCooktop && rem0 >= 900) {
      run0Mods.push({ type: 'cooktop_oven', width: 900, label: '900 HOB / OVEN BASE', hasCooktop: true });
      rem0 -= 900;
    } else if (opts.hasCooktop && rem0 >= 600) {
      run0Mods.push({ type: 'cooktop_oven', width: 600, label: '600 HOB / OVEN BASE', hasCooktop: true });
      rem0 -= 600;
    }
    while (rem0 >= 300) {
      const w = Math.min(600, rem0);
      run0Mods.push({ type: 'base_2door', width: w, label: `${w} 2-DOOR BASE` });
      rem0 -= w;
    }
    if (rem0 > 0 && run0Mods.length > 0) {
      run0Mods[run0Mods.length - 1].width += rem0;
    }
    run0Mods.push({ type: 'corner_blind', width: 650, label: '650 CORNER RETURN' });

    // Run 1: Return Wet Prep Wall (Sink + Dishwasher + Drawers)
    const secLen = secondaryLength || 2400;
    const run1Mods = [];
    let rem1 = secLen - 650;
    run1Mods.push({ type: 'corner_blind', width: 650, label: '650 CORNER BASE' });
    if (rem1 >= 600) {
      run1Mods.push({ type: 'drawers_3', width: 600, label: '600 PREP DRAWERS' });
      rem1 -= 600;
    }
    if (opts.hasSink && rem1 >= 600) {
      const sw = Math.min(800, rem1);
      run1Mods.push({ type: 'sink_base', width: sw, label: `${sw} UNDERMOUNT SINK`, hasSink: true });
      rem1 -= sw;
    }
    if (opts.hasDishwasher && rem1 >= 600) {
      run1Mods.push({ type: 'dishwasher', width: 600, label: '600 DISHWASHER' });
      rem1 -= 600;
    }
    while (rem1 >= 300) {
      const w = Math.min(600, rem1);
      run1Mods.push({ type: 'base_2door', width: w, label: `${w} BASE UNIT` });
      rem1 -= w;
    }
    if (rem1 > 0 && run1Mods.length > 0) {
      run1Mods[run1Mods.length - 1].width += rem1;
    }

    runs.push(
      { runIndex: 0, runName: 'ELEVATION A (PRIMARY COOKING RUN)', length: runLength, modules: run0Mods },
      { runIndex: 1, runName: 'ELEVATION B (RETURN SINK RUN)', length: secLen, modules: run1Mods }
    );
  } else if (typology === 'u_shaped') {
    const secLen = secondaryLength || 2400;

    // Run 0: Left Storage Wall (Tall Fridge + Tall Pantry + Base)
    const run0Mods = [];
    let rem0 = secLen - 650;
    if (opts.hasFridge && rem0 >= 900) {
      run0Mods.push({ type: 'fridge_tall', width: 900, label: '900 TALL FRIDGE', isTall: true });
      rem0 -= 900;
    }
    if (rem0 >= 600) {
      run0Mods.push({ type: 'tall_pantry', width: 600, label: '600 PANTRY TOWER', isTall: true });
      rem0 -= 600;
    }
    while (rem0 >= 300) {
      const w = Math.min(600, rem0);
      run0Mods.push({ type: 'base_2door', width: w, label: `${w} BASE` });
      rem0 -= w;
    }
    if (rem0 > 0 && run0Mods.length > 0) {
      run0Mods[run0Mods.length - 1].width += rem0;
    }
    run0Mods.push({ type: 'corner_blind', width: 650, label: '650 CORNER' });

    // Run 1: Center Wet Prep Wall (Sink + Dishwasher + Flanking Prep)
    const run1Mods = [];
    let rem1 = runLength - 1300;
    run1Mods.push({ type: 'corner_blind', width: 650, label: '650 CORNER L' });
    if (rem1 >= 600) {
      run1Mods.push({ type: 'drawers_3', width: 600, label: '600 PREP DRAWERS' });
      rem1 -= 600;
    }
    if (opts.hasSink && rem1 >= 600) {
      const sw = Math.min(800, rem1);
      run1Mods.push({ type: 'sink_base', width: sw, label: `${sw} SINK UNIT`, hasSink: true });
      rem1 -= sw;
    }
    if (opts.hasDishwasher && rem1 >= 600) {
      run1Mods.push({ type: 'dishwasher', width: 600, label: '600 DISHWASHER' });
      rem1 -= 600;
    }
    while (rem1 >= 300) {
      const w = Math.min(600, rem1);
      run1Mods.push({ type: 'base_2door', width: w, label: `${w} BASE` });
      rem1 -= w;
    }
    if (rem1 > 0 && run1Mods.length > 0) {
      run1Mods[run1Mods.length - 1].width += rem1;
    }
    run1Mods.push({ type: 'corner_blind', width: 650, label: '650 CORNER R' });

    // Run 2: Right Cooking Wall (Hob + Oven + Canopy Hood + Prep)
    const run2Mods = [];
    let rem2 = secLen - 650;
    run2Mods.push({ type: 'corner_blind', width: 650, label: '650 CORNER' });
    if (rem2 >= 600) {
      run2Mods.push({ type: 'drawers_3', width: 600, label: '600 PREP DRAWERS' });
      rem2 -= 600;
    }
    if (opts.hasCooktop && rem2 >= 600) {
      const cw = Math.min(900, rem2);
      run2Mods.push({ type: 'cooktop_oven', width: cw, label: `${cw} HOB / OVEN`, hasCooktop: true });
      rem2 -= cw;
    }
    while (rem2 >= 300) {
      const w = Math.min(600, rem2);
      run2Mods.push({ type: 'base_2door', width: w, label: `${w} BASE` });
      rem2 -= w;
    }
    if (rem2 > 0 && run2Mods.length > 0) {
      run2Mods[run2Mods.length - 1].width += rem2;
    }

    runs.push(
      { runIndex: 0, runName: 'ELEVATION A (LEFT STORAGE WALL)', length: secLen, modules: run0Mods },
      { runIndex: 1, runName: 'ELEVATION B (CENTER SINK WALL)', length: runLength, modules: run1Mods },
      { runIndex: 2, runName: 'ELEVATION C (RIGHT COOKING WALL)', length: secLen, modules: run2Mods }
    );
  } else {
    // Linear, Island or Galley
    const pMods = partitionRunModules(runLength, opts);
    runs.push(
      { runIndex: 0, runName: 'ELEVATION A (MAIN WALL RUN)', length: runLength, modules: pMods }
    );
  }

  return runs;
}

/**
 * Partitions a run length into architectural standard cabinet modules
 */
export function partitionRunModules(runLength, opts = {}) {
  const modules = [];
  let remaining = runLength;
  
  // 1. Tall Refrigerator/Pantry Unit at start (Left)
  if (opts.hasFridge && remaining >= 900) {
    modules.push({ type: 'fridge_tall', width: 900, label: '900 TALL FRIDGE / PANTRY', isTall: true });
    remaining -= 900;
  }
  
  // 2. Prep Drawer Bank
  if (remaining >= 600) {
    modules.push({ type: 'drawers_3', width: 600, label: '600 3-DRAWER BANK' });
    remaining -= 600;
  }
  
  // 3. Cooktop / Oven Base
  if (opts.hasCooktop && remaining >= 900) {
    modules.push({ type: 'cooktop_oven', width: 900, label: '900 INDUCTION / OVEN BASE', hasCooktop: true });
    remaining -= 900;
  } else if (opts.hasCooktop && remaining >= 600) {
    modules.push({ type: 'cooktop_oven', width: 600, label: '600 INDUCTION / OVEN BASE', hasCooktop: true });
    remaining -= 600;
  }
  
  // 4. Integrated Dishwasher
  if (opts.hasDishwasher && remaining >= 600) {
    modules.push({ type: 'dishwasher', width: 600, label: '600 DISHWASHER' });
    remaining -= 600;
  }
  
  // 5. Under-Sink Double Door Unit
  if (opts.hasSink && remaining >= 600) {
    const sinkWidth = remaining >= 800 ? 800 : (remaining >= 600 ? 600 : remaining);
    modules.push({ type: 'sink_base', width: sinkWidth, label: `${sinkWidth} SINK UNIT`, hasSink: true });
    remaining -= sinkWidth;
  }
  
  // 6. Fill remaining length with 2-door or pullout bases
  while (remaining >= 300) {
    const w = Math.min(600, remaining);
    modules.push({ type: 'base_2door', width: w, label: `${w} 2-DOOR BASE` });
    remaining -= w;
  }
  
  // If tiny remaining filler (<300mm), expand the last module
  if (remaining > 0 && modules.length > 0) {
    modules[modules.length - 1].width += remaining;
    modules[modules.length - 1].label = `${modules[modules.length - 1].width} BASE UNIT`;
  }
  
  return modules;
}

/**
 * Generates 2D Floor Plan CAD Geometry
 */
function generateKitchenFloorPlan(params) {
  const {
    origin,
    typology,
    runLength,
    secondaryLength,
    counterDepth,
    baseDepth,
    upperDepth,
    primaryModules,
    hasIsland,
    islandLength,
    islandDepth,
    islandAisle,
    stylePreset,
    includeUpper
  } = params;
  
  const entities = [];
  const ox = origin.x, oy = origin.y;
  
  // 1. Build continuous baseline points according to typology
  let baselinePts = [];
  if (typology === 'l_shaped') {
    baselinePts = [
      new Vec2(ox, oy),
      new Vec2(ox + runLength, oy),
      new Vec2(ox + runLength, oy - secondaryLength)
    ];
  } else if (typology === 'u_shaped') {
    baselinePts = [
      new Vec2(ox, oy - secondaryLength),
      new Vec2(ox, oy),
      new Vec2(ox + runLength, oy),
      new Vec2(ox + runLength, oy - secondaryLength)
    ];
  } else {
    // linear, galley, island_only
    baselinePts = [
      new Vec2(ox, oy),
      new Vec2(ox + runLength, oy)
    ];
  }

  // 2. Seamless Mitered Countertop Outline & Hatch (Single continuous closed polygon)
  const counterOffsetPts = computeMiteredOffsetPolyline(baselinePts, counterDepth);
  const counterPoly = [ ...baselinePts, ...counterOffsetPts.slice().reverse() ];
  const counterRect = new PolylineEntity(counterPoly, true);
  counterRect.layer = 'A-FLOR-JOIN-CNTR';
  counterRect.color = '#38bdf8';
  counterRect.lineweight = 0.35;
  entities.push(counterRect);

  const planCntrHatch = new HatchEntity(counterPoly, stylePreset.countertopPattern || 'marble_vein');
  planCntrHatch.layer = 'A-FLOR-JOIN-CNTR-HTCH';
  planCntrHatch.fillColor = stylePreset.countertopColor || 'rgba(56,189,248,0.08)';
  planCntrHatch.hatchColor = '#38bdf8';
  planCntrHatch.fillOpacity = 0.5;
  planCntrHatch.hatchScale = 0.6;
  entities.push(planCntrHatch);
  
  // 3. Continuous Back Wall Polyline
  const backWall = new PolylineEntity(baselinePts, false);
  backWall.layer = 'A-WALL';
  backWall.color = '#94a3b8';
  backWall.lineweight = 0.50;
  entities.push(backWall);

  // 4. Continuous Dashed Upper Wall Cabinet Line (Hidden Line)
  if (includeUpper) {
    const upperOffsetPts = computeMiteredOffsetPolyline(baselinePts, upperDepth);
    const upperLine = new PolylineEntity(upperOffsetPts, false);
    upperLine.layer = 'A-JOIN-UPPR-OVHD';
    upperLine.color = '#38bdf8';
    upperLine.linetype = 'dashed';
    upperLine.lineweight = 0.25;
    entities.push(upperLine);
  }

  // 5. Module Carcass & Internal Partitions along ALL Runs (Multi-Wall layout)
  const runsToDraw = params.runs || (params.primaryModules ? [{ runIndex: 0, modules: params.primaryModules }] : []);
  const segmentCount = baselinePts.length - 1;

  runsToDraw.forEach((rInfo, rIdx) => {
    if (rIdx >= segmentCount) return;
    const p1 = baselinePts[rIdx];
    const p2 = baselinePts[rIdx + 1];
    const dir = p2.sub(p1);
    const segLen = dir.len();
    if (segLen < 1e-4) return;
    const u = dir.div(segLen);
    const norm = new Vec2(-u.y, u.x);

    let curDist = 0;
    const runMods = rInfo.modules || [];

    runMods.forEach(mod => {
      const modStart = p1.add(u.mul(curDist));
      const modEnd = p1.add(u.mul(curDist + mod.width));
      curDist += mod.width;

      if (mod.type === 'corner_blind' || mod.type === 'corner_return') {
        return; // Corner void
      }

      // Front carcass line
      const carcassLine = new LineEntity(
        modStart.add(norm.mul(counterDepth - 50)),
        modEnd.add(norm.mul(counterDepth - 50))
      );
      carcassLine.layer = 'A-JOIN-BASE';
      carcassLine.color = '#64748b';
      carcassLine.linetype = 'dashed';
      carcassLine.lineweight = 0.18;
      entities.push(carcassLine);

      // Divider line between modules
      const divLine = new LineEntity(modStart, modStart.add(norm.mul(counterDepth)));
      divLine.layer = 'A-JOIN-DIV';
      divLine.color = '#64748b';
      divLine.lineweight = 0.15;
      entities.push(divLine);

      // Specific fixture representations
      if (mod.type === 'sink_base' || mod.hasSink) {
        // Undermount Sink (e.g. 560 x 420 mm)
        const sinkW = Math.min(560, mod.width - 80);
        const sinkD = Math.min(420, counterDepth - 180);
        const sinkCenter = modStart.add(u.mul(mod.width / 2)).add(norm.mul(counterDepth / 2));

        const uHalf = u.mul(sinkW / 2);
        const nHalf = norm.mul(sinkD / 2);
        const sP1 = sinkCenter.sub(uHalf).sub(nHalf);
        const sP2 = sinkCenter.add(uHalf).sub(nHalf);
        const sP3 = sinkCenter.add(uHalf).add(nHalf);
        const sP4 = sinkCenter.sub(uHalf).add(nHalf);

        const sinkBox = new PolylineEntity([sP1, sP2, sP3, sP4], true);
        sinkBox.layer = 'P-FIXT-SINK';
        sinkBox.color = '#0284c7';
        sinkBox.lineweight = 0.25;
        entities.push(sinkBox);

        // Inner bowl rim
        const inUHalf = u.mul((sinkW - 50) / 2);
        const inNHalf = norm.mul((sinkD - 50) / 2);
        const in1 = sinkCenter.sub(inUHalf).sub(inNHalf);
        const in2 = sinkCenter.add(inUHalf).sub(inNHalf);
        const in3 = sinkCenter.add(inUHalf).add(inNHalf);
        const in4 = sinkCenter.sub(inUHalf).add(inNHalf);
        const innerBowl = new PolylineEntity([in1, in2, in3, in4], true);
        innerBowl.layer = 'P-FIXT-SINK';
        innerBowl.color = '#38bdf8';
        innerBowl.lineweight = 0.18;
        entities.push(innerBowl);

        // Gooseneck Faucet circle & spout
        const faucetCenter = sinkCenter.sub(norm.mul(sinkD / 2 + 35));
        const faucetCircle = new CircleEntity(faucetCenter, 22);
        faucetCircle.layer = 'P-FIXT-SINK';
        faucetCircle.color = '#0284c7';
        entities.push(faucetCircle);

        const spoutLine = new LineEntity(faucetCenter, faucetCenter.add(norm.mul(45)));
        spoutLine.layer = 'P-FIXT-SINK';
        spoutLine.color = '#0284c7';
        spoutLine.lineweight = 0.35;
        entities.push(spoutLine);
      } else if (mod.type === 'cooktop_oven' || mod.hasCooktop) {
        // 4-Burner Induction Cooktop Glass Hob
        const hobW = Math.min(600, mod.width - 60);
        const hobD = Math.min(510, counterDepth - 100);
        const hobCenter = modStart.add(u.mul(mod.width / 2)).add(norm.mul(counterDepth / 2));

        const uHalf = u.mul(hobW / 2);
        const nHalf = norm.mul(hobD / 2);
        const hP1 = hobCenter.sub(uHalf).sub(nHalf);
        const hP2 = hobCenter.add(uHalf).sub(nHalf);
        const hP3 = hobCenter.add(uHalf).add(nHalf);
        const hP4 = hobCenter.sub(uHalf).add(nHalf);

        const hobBox = new PolylineEntity([hP1, hP2, hP3, hP4], true);
        hobBox.layer = 'E-APPL-COOK';
        hobBox.color = '#f59e0b';
        hobBox.lineweight = 0.25;
        entities.push(hobBox);

        // 4 Burner Rings
        const b1 = new CircleEntity(hobCenter.sub(u.mul(hobW * 0.24)).sub(norm.mul(hobD * 0.20)), 75);
        const b2 = new CircleEntity(hobCenter.add(u.mul(hobW * 0.24)).sub(norm.mul(hobD * 0.20)), 90);
        const b3 = new CircleEntity(hobCenter.sub(u.mul(hobW * 0.24)).add(norm.mul(hobD * 0.20)), 85);
        const b4 = new CircleEntity(hobCenter.add(u.mul(hobW * 0.24)).add(norm.mul(hobD * 0.20)), 70);
        [b1, b2, b3, b4].forEach(b => {
          b.layer = 'E-APPL-COOK';
          b.color = '#f59e0b';
          b.lineweight = 0.15;
          entities.push(b);
        });
      } else if (mod.type === 'fridge_tall' || mod.isTall) {
        // Cross lines across tall fridge indicating full-height cabinet
        const xLine1 = new LineEntity(modStart, modEnd.add(norm.mul(counterDepth)));
        const xLine2 = new LineEntity(modStart.add(norm.mul(counterDepth)), modEnd);
        [xLine1, xLine2].forEach(l => {
          l.layer = 'A-JOIN-TALL';
          l.color = '#94a3b8';
          l.linetype = 'dashed';
          l.lineweight = 0.15;
          entities.push(l);
        });
      } else if (mod.type === 'dishwasher') {
        const dwHandle = new LineEntity(
          modStart.add(u.mul(60)).add(norm.mul(counterDepth - 30)),
          modEnd.sub(u.mul(60)).add(norm.mul(counterDepth - 30))
        );
        dwHandle.layer = 'E-APPL-DW';
        dwHandle.color = '#94a3b8';
        dwHandle.lineweight = 0.30;
        entities.push(dwHandle);
      }
    });

    // Rightmost / terminal end divider of cabinetry run
    if (rIdx === segmentCount - 1 || (rIdx === 0 && segmentCount === 1)) {
      const endDiv = new LineEntity(p2, p2.add(norm.mul(counterDepth)));
      endDiv.layer = 'A-JOIN-DIV';
      endDiv.color = '#64748b';
      endDiv.lineweight = 0.15;
      entities.push(endDiv);
    }
  });
  
  // Freestanding Island (if applicable)
  let islandBox = null;
  if (hasIsland) {
    const islandX = ox + (runLength - islandLength) / 2;
    const islandY = oy - islandAisle - islandDepth;
    
    // Island Countertop with Seating Overhang
    const isPoly = [
      new Vec2(islandX, islandY),
      new Vec2(islandX + islandLength, islandY),
      new Vec2(islandX + islandLength, islandY + islandDepth),
      new Vec2(islandX, islandY + islandDepth)
    ];
    islandBox = new PolylineEntity(isPoly, true);
    islandBox.layer = 'A-FLOR-JOIN-ISLD';
    islandBox.color = '#38bdf8';
    islandBox.lineweight = 0.35;
    entities.push(islandBox);
    
    // Undercounter Carcass Line (300mm overhang on back)
    const isCarcass = new LineEntity(
      new Vec2(islandX + 50, islandY + 300),
      new Vec2(islandX + islandLength - 50, islandY + 300)
    );
    isCarcass.layer = 'A-JOIN-BASE';
    isCarcass.linetype = 'dashed';
    isCarcass.color = '#64748b';
    entities.push(isCarcass);
    
    // Bar Stools (3 circles)
    const stoolCount = Math.max(2, Math.floor(islandLength / 700));
    const stoolSpacing = islandLength / (stoolCount + 1);
    for (let k = 1; k <= stoolCount; k++) {
      const stoolCenter = new Vec2(islandX + k * stoolSpacing, islandY - 200);
      const stool = new CircleEntity(stoolCenter, 180);
      stool.layer = 'A-FURN-STOOL';
      stool.color = '#cbd5e1';
      stool.lineweight = 0.18;
      entities.push(stool);
    }
  }
  
  // Compute plan bounding box
  let minX = ox, maxX = ox + runLength;
  let minY = hasIsland ? (oy - islandAisle - islandDepth - 350) : oy;
  let maxY = oy + counterDepth + 200;
  if (typology === 'l_shaped') minX -= counterDepth + 100;
  
  return {
    entities,
    bounds: { min: new Vec2(minX, minY), max: new Vec2(maxX, maxY) },
    origin,
    primaryModules,
    islandBox
  };
}

/**
 * Renders cabinet hardware handles based on selected style (knob, bar_type, hidden, aluminum_profile)
 */
export function renderCabinetHandle(handleType, x1, x2, y1, y2, orientation, entities, edge = 'center_left') {
  if (handleType === 'hidden') return;

  const hType = handleType || 'bar_type';
  if (hType === 'knob') {
    let kX = (x1 + x2) / 2;
    let kY = (y1 + y2) / 2;
    if (orientation === 'vertical') {
      if (edge === 'center_left') kX = x2 - 35;
      else if (edge === 'center_right') kX = x1 + 35;
      else if (edge === 'left_outer') kX = x1 + 35;
      else if (edge === 'right_outer') kX = x2 - 35;
      kY = (y1 > 1200) ? (y1 + 60) : (y2 - 60);
      if (y2 - y1 > 1400) kY = (y1 + y2) / 2;
    } else {
      kX = (x1 + x2) / 2;
      kY = y2 - 25;
    }
    const knob = new CircleEntity(new Vec2(kX, kY), 10);
    knob.layer = 'A-JOIN-HNDL';
    knob.color = '#f59e0b';
    knob.lineweight = 0.35;
    entities.push(knob);
  } else if (hType === 'aluminum_profile') {
    const hY = (orientation === 'vertical' && y1 > 1200) ? (y1 + 15) : (y2 - 15);
    const profLine = new LineEntity(new Vec2(x1 + 4, hY), new Vec2(x2 - 4, hY));
    profLine.layer = 'A-JOIN-HNDL';
    profLine.color = '#cbd5e1';
    profLine.lineweight = 0.35;
    entities.push(profLine);
  } else {
    // Default 'bar_type': Sleek precision linear bar handle
    if (orientation === 'vertical') {
      let hX = (x1 + x2) / 2;
      if (edge === 'center_left') hX = x2 - 35;
      else if (edge === 'center_right') hX = x1 + 35;
      else if (edge === 'left_outer') hX = x1 + 35;
      else if (edge === 'right_outer') hX = x2 - 35;

      const barLen = Math.min(180, (y2 - y1) * 0.4);
      let barY1, barY2;
      if (y2 - y1 > 1400) {
        const midY = (y1 + y2) / 2;
        barY1 = midY - barLen / 2;
        barY2 = midY + barLen / 2;
      } else if (y1 >= 1200) {
        barY1 = y1 + 25;
        barY2 = y1 + 25 + barLen;
      } else {
        barY2 = y2 - 25;
        barY1 = y2 - 25 - barLen;
      }
      const hBar = new LineEntity(new Vec2(hX, barY1), new Vec2(hX, barY2));
      hBar.layer = 'A-JOIN-HNDL';
      hBar.color = '#f59e0b';
      hBar.lineweight = 0.35;
      entities.push(hBar);
    } else {
      const barW = Math.min(220, (x2 - x1) * 0.5);
      const midX = (x1 + x2) / 2;
      const hY = y2 - 25;
      const hBar = new LineEntity(new Vec2(midX - barW / 2, hY), new Vec2(midX + barW / 2, hY));
      hBar.layer = 'A-JOIN-HNDL';
      hBar.color = '#f59e0b';
      hBar.lineweight = 0.35;
      entities.push(hBar);
    }
  }
}

/**
 * Generates 2D Front Elevation A CAD Geometry
 */
function generateKitchenElevationA(params) {
  const {
    origin,
    runLength,
    primaryModules,
    counterHeight,
    toeKickHeight,
    slabThickness,
    baseCabinetHeight,
    splashbackHeight,
    upperHeight,
    totalCeilingHeight,
    stylePreset,
    includeUpper
  } = params;
  
  const dScale = params.dimScale || 20;
  const entities = [];
  const ox = origin.x, oy = origin.y;
  const handleType = stylePreset?.handleType || 'bar_type';
  
  // 1. Continuous Ground / Floor Datum Line (Line weight 0.50)
  const floorLine = new LineEntity(new Vec2(ox - 300, oy), new Vec2(ox + runLength + 300, oy));
  floorLine.layer = 'A-FLOR-LINE';
  floorLine.color = '#f8fafc';
  floorLine.lineweight = 0.50;
  entities.push(floorLine);
  
  // 2. Ceiling Datum Line (Datum +totalCeilingHeight) & Label
  const ceilingY = oy + totalCeilingHeight;
  const ceilingLine = new LineEntity(new Vec2(ox - 300, ceilingY), new Vec2(ox + runLength + 300, ceilingY));
  ceilingLine.layer = 'A-CLNG-LINE';
  ceilingLine.color = '#94a3b8';
  ceilingLine.linetype = 'dashdot';
  ceilingLine.lineweight = 0.25;
  entities.push(ceilingLine);

  const ceilingText = new TextEntity(new Vec2(ox + runLength + 320, ceilingY), `CEILING +${totalCeilingHeight}`, 2.5);
  ceilingText.layer = 'A-TEXT-DIM';
  ceilingText.color = '#94a3b8';
  ceilingText.dimScale = dScale;
  entities.push(ceilingText);
  
  // 3. Calculate contiguous base/countertop spans (excluding tall units)
  const baseSpans = [];
  let scanX = ox;
  let spanStart = null;
  primaryModules.forEach(mod => {
    const isTall = mod.isTall || mod.type === 'fridge_tall' || mod.type === 'tall_fridge' || mod.type === 'tall_pantry';
    if (!isTall) {
      if (spanStart === null) spanStart = scanX;
    } else {
      if (spanStart !== null) {
        baseSpans.push({ x1: spanStart, x2: scanX });
        spanStart = null;
      }
    }
    scanX += mod.width;
  });
  if (spanStart !== null) {
    baseSpans.push({ x1: spanStart, x2: scanX });
  }

  // 4. Recessed Toe-Kick Board (ONLY over base cabinet runs, terminating on tall units)
  baseSpans.forEach(span => {
    const toeKickRect = new PolylineEntity([
      new Vec2(span.x1, oy),
      new Vec2(span.x2, oy),
      new Vec2(span.x2, oy + toeKickHeight),
      new Vec2(span.x1, oy + toeKickHeight)
    ], true);
    toeKickRect.layer = 'A-JOIN-KICK';
    toeKickRect.color = '#1e293b';
    toeKickRect.lineweight = 0.25;
    entities.push(toeKickRect);
  });

  // 5. Countertop Slab (40mm) (ONLY over base cabinet runs)
  const slabY1 = oy + counterHeight - slabThickness;
  const slabY2 = oy + counterHeight;
  baseSpans.forEach(span => {
    const slabPts = [
      new Vec2(span.x1, slabY1),
      new Vec2(span.x2, slabY1),
      new Vec2(span.x2, slabY2),
      new Vec2(span.x1, slabY2)
    ];
    const slabRect = new PolylineEntity(slabPts, true);
    slabRect.layer = 'A-JOIN-CNTR-ELEV';
    slabRect.color = '#38bdf8';
    slabRect.lineweight = 0.35;
    entities.push(slabRect);

    const slabHatch = new HatchEntity(slabPts, stylePreset.countertopPattern || 'marble_vein');
    slabHatch.layer = 'A-JOIN-CNTR-HTCH';
    slabHatch.fillColor = stylePreset.countertopColor || 'rgba(56,189,248,0.12)';
    slabHatch.hatchColor = '#38bdf8';
    slabHatch.fillOpacity = 0.6;
    slabHatch.hatchScale = 0.5;
    entities.push(slabHatch);
  });

  // 6. Splashback Wall Area & Cladding (ONLY over base cabinet runs)
  const splashY1 = slabY2;
  const splashY2 = slabY2 + splashbackHeight;
  baseSpans.forEach(span => {
    const splashPts = [
      new Vec2(span.x1, splashY1),
      new Vec2(span.x2, splashY1),
      new Vec2(span.x2, splashY2),
      new Vec2(span.x1, splashY2)
    ];
    const splashRect = new PolylineEntity(splashPts, true);
    splashRect.layer = 'A-WALL-SPBK';
    splashRect.color = '#94a3b8';
    splashRect.lineweight = 0.20;
    entities.push(splashRect);

    const splashHatch = new HatchEntity(splashPts, stylePreset.backsplashPattern || 'subway');
    splashHatch.layer = 'A-WALL-SPBK-HTCH';
    splashHatch.fillColor = 'rgba(255, 255, 255, 0.05)';
    splashHatch.hatchColor = '#38bdf8';
    splashHatch.fillOpacity = 0.6;
    splashHatch.hatchScale = 0.6;
    entities.push(splashHatch);
  });
  
  // 7. Modular Front Elevation Generation with 3mm gap for all panels
  let curX = ox;
  primaryModules.forEach(mod => {
    const x1 = curX;
    const x2 = curX + mod.width;
    const gap = 3; // 3mm shadow reveal gap
    
    if (mod.isTall || mod.type === 'fridge_tall' || mod.type === 'tall_fridge' || mod.type === 'tall_pantry') {
      // Full Height Tall Unit (e.g. Fridge / Pantry Tower from floor to upperTop)
      const tallY1 = oy;
      const tallY2 = oy + counterHeight + splashbackHeight + upperHeight;
      const midX = (x1 + x2) / 2;
      const halfGap = gap / 2;

      // Left Tall Door Panel
      const tallLPts = [
        new Vec2(x1 + gap, tallY1 + gap),
        new Vec2(midX - halfGap, tallY1 + gap),
        new Vec2(midX - halfGap, tallY2 - gap),
        new Vec2(x1 + gap, tallY2 - gap)
      ];
      const tallLBox = new PolylineEntity(tallLPts, true);
      tallLBox.layer = 'A-JOIN-TALL-ELEV';
      tallLBox.color = '#e2e8f0';
      tallLBox.lineweight = 0.30;
      entities.push(tallLBox);

      const tallLHatch = new HatchEntity(tallLPts, stylePreset.basePattern || 'wood_grain');
      tallLHatch.layer = 'A-JOIN-DOOR-HTCH';
      tallLHatch.fillColor = stylePreset.baseColor || 'rgba(212, 163, 115, 0.15)';
      tallLHatch.hatchColor = '#94a3b8';
      tallLHatch.fillOpacity = 0.5;
      tallLHatch.hatchScale = 0.5;
      entities.push(tallLHatch);

      // Right Tall Door Panel
      const tallRPts = [
        new Vec2(midX + halfGap, tallY1 + gap),
        new Vec2(x2 - gap, tallY1 + gap),
        new Vec2(x2 - gap, tallY2 - gap),
        new Vec2(midX + halfGap, tallY2 - gap)
      ];
      const tallRBox = new PolylineEntity(tallRPts, true);
      tallRBox.layer = 'A-JOIN-TALL-ELEV';
      tallRBox.color = '#e2e8f0';
      tallRBox.lineweight = 0.30;
      entities.push(tallRBox);

      const tallRHatch = new HatchEntity(tallRPts, stylePreset.basePattern || 'wood_grain');
      tallRHatch.layer = 'A-JOIN-DOOR-HTCH';
      tallRHatch.fillColor = stylePreset.baseColor || 'rgba(212, 163, 115, 0.15)';
      tallRHatch.hatchColor = '#94a3b8';
      tallRHatch.fillOpacity = 0.5;
      tallRHatch.hatchScale = 0.5;
      entities.push(tallRHatch);
      
      // Hinge Swing Dashes
      const swingL = new PolylineEntity([new Vec2(midX - halfGap, tallY1 + gap), new Vec2(x1 + gap, (tallY1 + tallY2) / 2), new Vec2(midX - halfGap, tallY2 - gap)], false);
      const swingR = new PolylineEntity([new Vec2(midX + halfGap, tallY1 + gap), new Vec2(x2 - gap, (tallY1 + tallY2) / 2), new Vec2(midX + halfGap, tallY2 - gap)], false);
      [swingL, swingR].forEach(s => {
        s.layer = 'A-JOIN-HINGE-DASH';
        s.color = '#64748b';
        s.linetype = 'dashdot';
        s.lineweight = 0.15;
        entities.push(s);
      });
      
      // Handles
      renderCabinetHandle(handleType, x1 + gap, midX - halfGap, tallY1 + gap, tallY2 - gap, 'vertical', entities, 'center_left');
      renderCabinetHandle(handleType, midX + halfGap, x2 - gap, tallY1 + gap, tallY2 - gap, 'vertical', entities, 'center_right');
    } else {
      // BASE CABINET ELEVATION
      const baseY1 = oy + toeKickHeight;
      const baseY2 = slabY1;
      
      if (mod.type === 'drawers_2' || mod.type === 'drawers_3' || mod.type === 'drawers_4') {
        // Modular Drawer Banks with 3mm gap between fronts
        const drawerCount = mod.type === 'drawers_2' ? 2 : (mod.type === 'drawers_4' ? 4 : 3);
        const spans = [];
        const totalH = baseY2 - baseY1;
        const halfGap = gap / 2;

        if (drawerCount === 2) {
          const midY = baseY1 + totalH / 2;
          spans.push([baseY1 + gap, midY - halfGap], [midY + halfGap, baseY2 - gap]);
        } else if (drawerCount === 4) {
          const h = totalH / 4;
          for (let k = 0; k < 4; k++) {
            const yb = baseY1 + k * h + (k === 0 ? gap : halfGap);
            const yt = baseY1 + (k + 1) * h - (k === 3 ? gap : halfGap);
            spans.push([yb, yt]);
          }
        } else {
          // 3 Drawers: 1 shallow (25%) + 2 deep (37.5% + 37.5%)
          const dH1 = totalH * 0.25;
          const dH2 = totalH * 0.375;
          const yTop = baseY2;
          const yMid1 = yTop - dH1;
          const yMid2 = yMid1 - dH2;
          const yBot = baseY1;
          spans.push([yBot + gap, yMid2 - halfGap], [yMid2 + halfGap, yMid1 - halfGap], [yMid1 + halfGap, yTop - gap]);
        }
        
        spans.forEach(([by1, by2]) => {
          const drwPts = [
            new Vec2(x1 + gap, by1),
            new Vec2(x2 - gap, by1),
            new Vec2(x2 - gap, by2),
            new Vec2(x1 + gap, by2)
          ];
          const drw = new PolylineEntity(drwPts, true);
          drw.layer = 'A-JOIN-BASE-ELEV';
          drw.color = '#e2e8f0';
          drw.lineweight = 0.25;
          entities.push(drw);

          const drwHatch = new HatchEntity(drwPts, stylePreset.basePattern || 'wood_grain');
          drwHatch.layer = 'A-JOIN-DOOR-HTCH';
          drwHatch.fillColor = stylePreset.baseColor || 'rgba(212, 163, 115, 0.15)';
          drwHatch.hatchColor = '#94a3b8';
          drwHatch.fillOpacity = 0.5;
          drwHatch.hatchScale = 0.5;
          entities.push(drwHatch);
          
          renderCabinetHandle(handleType, x1 + gap, x2 - gap, by1, by2, 'horizontal', entities);
        });
      } else if (mod.type === 'cooktop_oven' || mod.hasCooktop) {
        // Built-in Oven Elevation
        const ovenBox = new PolylineEntity([
          new Vec2(x1 + gap, baseY1 + gap),
          new Vec2(x2 - gap, baseY1 + gap),
          new Vec2(x2 - gap, baseY2 - gap),
          new Vec2(x1 + gap, baseY2 - gap)
        ], true);
        ovenBox.layer = 'E-APPL-OVEN';
        ovenBox.color = '#f59e0b';
        ovenBox.lineweight = 0.30;
        entities.push(ovenBox);
        
        // Oven glass window
        const winBox = new PolylineEntity([
          new Vec2(x1 + 60, baseY1 + 60),
          new Vec2(x2 - 60, baseY1 + 60),
          new Vec2(x2 - 60, baseY2 - 140),
          new Vec2(x1 + 60, baseY2 - 140)
        ], true);
        winBox.layer = 'E-APPL-OVEN';
        winBox.color = '#38bdf8';
        winBox.lineweight = 0.20;
        entities.push(winBox);
        
        // Oven towel-rail handle
        const ovHandle = new LineEntity(new Vec2(x1 + 80, baseY2 - 80), new Vec2(x2 - 80, baseY2 - 80));
        ovHandle.layer = 'A-JOIN-HNDL';
        ovHandle.color = '#f8fafc';
        ovHandle.lineweight = 0.40;
        entities.push(ovHandle);
      } else if (mod.type === 'open_shelf') {
        // Open Base Display Shelf Unit
        const shBox = new PolylineEntity([
          new Vec2(x1 + gap, baseY1 + gap),
          new Vec2(x2 - gap, baseY1 + gap),
          new Vec2(x2 - gap, baseY2 - gap),
          new Vec2(x1 + gap, baseY2 - gap)
        ], true);
        shBox.layer = 'A-JOIN-BASE-ELEV';
        shBox.color = '#94a3b8';
        shBox.lineweight = 0.20;
        entities.push(shBox);

        const midShY = (baseY1 + baseY2) / 2;
        const shLine = new LineEntity(new Vec2(x1 + gap, midShY), new Vec2(x2 - gap, midShY));
        shLine.layer = 'A-JOIN-BASE-ELEV';
        shLine.color = '#94a3b8';
        shLine.lineweight = 0.20;
        entities.push(shLine);
      } else {
        // Standard Base Cupboard (2-Door or 1-Door with 3mm gap for all panels)
        if (mod.width >= 500 && mod.type !== 'base_1door') {
          // Double Door Split with 3mm reveal gap between door panels
          const midX = (x1 + x2) / 2;
          const halfGap = gap / 2;

          // Left Door Panel
          const leftDoorPts = [
            new Vec2(x1 + gap, baseY1 + gap),
            new Vec2(midX - halfGap, baseY1 + gap),
            new Vec2(midX - halfGap, baseY2 - gap),
            new Vec2(x1 + gap, baseY2 - gap)
          ];
          const leftDoorBox = new PolylineEntity(leftDoorPts, true);
          leftDoorBox.layer = 'A-JOIN-BASE-ELEV';
          leftDoorBox.color = '#e2e8f0';
          leftDoorBox.lineweight = 0.25;
          entities.push(leftDoorBox);

          const leftHatch = new HatchEntity(leftDoorPts, stylePreset.basePattern || 'wood_grain');
          leftHatch.layer = 'A-JOIN-DOOR-HTCH';
          leftHatch.fillColor = stylePreset.baseColor || 'rgba(212, 163, 115, 0.15)';
          leftHatch.hatchColor = '#94a3b8';
          leftHatch.fillOpacity = 0.5;
          leftHatch.hatchScale = 0.5;
          entities.push(leftHatch);

          // Right Door Panel
          const rightDoorPts = [
            new Vec2(midX + halfGap, baseY1 + gap),
            new Vec2(x2 - gap, baseY1 + gap),
            new Vec2(x2 - gap, baseY2 - gap),
            new Vec2(midX + halfGap, baseY2 - gap)
          ];
          const rightDoorBox = new PolylineEntity(rightDoorPts, true);
          rightDoorBox.layer = 'A-JOIN-BASE-ELEV';
          rightDoorBox.color = '#e2e8f0';
          rightDoorBox.lineweight = 0.25;
          entities.push(rightDoorBox);

          const rightHatch = new HatchEntity(rightDoorPts, stylePreset.basePattern || 'wood_grain');
          rightHatch.layer = 'A-JOIN-DOOR-HTCH';
          rightHatch.fillColor = stylePreset.baseColor || 'rgba(212, 163, 115, 0.15)';
          rightHatch.hatchColor = '#94a3b8';
          rightHatch.fillOpacity = 0.5;
          rightHatch.hatchScale = 0.5;
          entities.push(rightHatch);
          
          // Hinge Dashes
          const hL = new PolylineEntity([new Vec2(midX - halfGap, baseY1 + gap), new Vec2(x1 + gap, (baseY1 + baseY2) / 2), new Vec2(midX - halfGap, baseY2 - gap)], false);
          const hR = new PolylineEntity([new Vec2(midX + halfGap, baseY1 + gap), new Vec2(x2 - gap, (baseY1 + baseY2) / 2), new Vec2(midX + halfGap, baseY2 - gap)], false);
          [hL, hR].forEach(h => {
            h.layer = 'A-JOIN-HINGE-DASH';
            h.color = '#64748b';
            h.linetype = 'dashdot';
            h.lineweight = 0.15;
            entities.push(h);
          });

          // Handles
          renderCabinetHandle(handleType, x1 + gap, midX - halfGap, baseY1 + gap, baseY2 - gap, 'vertical', entities, 'center_left');
          renderCabinetHandle(handleType, midX + halfGap, x2 - gap, baseY1 + gap, baseY2 - gap, 'vertical', entities, 'center_right');
        } else {
          // Single Door Panel
          const basePts = [
            new Vec2(x1 + gap, baseY1 + gap),
            new Vec2(x2 - gap, baseY1 + gap),
            new Vec2(x2 - gap, baseY2 - gap),
            new Vec2(x1 + gap, baseY2 - gap)
          ];
          const baseBox = new PolylineEntity(basePts, true);
          baseBox.layer = 'A-JOIN-BASE-ELEV';
          baseBox.color = '#e2e8f0';
          baseBox.lineweight = 0.25;
          entities.push(baseBox);

          const baseHatch = new HatchEntity(basePts, stylePreset.basePattern || 'wood_grain');
          baseHatch.layer = 'A-JOIN-DOOR-HTCH';
          baseHatch.fillColor = stylePreset.baseColor || 'rgba(212, 163, 115, 0.15)';
          baseHatch.hatchColor = '#94a3b8';
          baseHatch.fillOpacity = 0.5;
          baseHatch.hatchScale = 0.5;
          entities.push(baseHatch);

          const hS = new PolylineEntity([new Vec2(x2 - gap, baseY1 + gap), new Vec2(x1 + gap, (baseY1 + baseY2) / 2), new Vec2(x2 - gap, baseY2 - gap)], false);
          hS.layer = 'A-JOIN-HINGE-DASH';
          hS.color = '#64748b';
          hS.linetype = 'dashdot';
          hS.lineweight = 0.15;
          entities.push(hS);

          renderCabinetHandle(handleType, x1 + gap, x2 - gap, baseY1 + gap, baseY2 - gap, 'vertical', entities, 'right_outer');
        }
      }
      
      // UPPER CABINET ELEVATION
      if (includeUpper && mod.hasUpper !== false) {
        const upY1 = oy + counterHeight + splashbackHeight;
        const upY2 = upY1 + upperHeight;
        
        if (mod.hasHood || mod.type === 'cooktop_oven') {
          // Ducted Canopy Range Hood
          const hoodW = mod.width;
          const hoodH = upperHeight;
          const hoodPts = [
            new Vec2(x1 + gap, upY1 + gap),
            new Vec2(x2 - gap, upY1 + gap),
            new Vec2(x2 - gap, upY1 + 120),
            new Vec2(x1 + hoodW * 0.7, upY2 - gap),
            new Vec2(x1 + hoodW * 0.3, upY2 - gap),
            new Vec2(x1 + gap, upY1 + 120)
          ];
          const hood = new PolylineEntity(hoodPts, true);
          hood.layer = 'E-APPL-HOOD';
          hood.color = '#f59e0b';
          hood.lineweight = 0.35;
          entities.push(hood);
        } else if (mod.type === 'open_shelf') {
          // Upper Open Shelf
          const shBox = new PolylineEntity([
            new Vec2(x1 + gap, upY1 + gap),
            new Vec2(x2 - gap, upY1 + gap),
            new Vec2(x2 - gap, upY2 - gap),
            new Vec2(x1 + gap, upY2 - gap)
          ], true);
          shBox.layer = 'A-JOIN-UPPR-ELEV';
          shBox.color = '#94a3b8';
          shBox.lineweight = 0.20;
          entities.push(shBox);

          const midShY = (upY1 + upY2) / 2;
          const shLine = new LineEntity(new Vec2(x1 + gap, midShY), new Vec2(x2 - gap, midShY));
          shLine.layer = 'A-JOIN-UPPR-ELEV';
          shLine.color = '#94a3b8';
          shLine.lineweight = 0.20;
          entities.push(shLine);
        } else {
          // 2-Door or 1-Door Upper Cabinet
          if (mod.width >= 500 && mod.type !== 'base_1door') {
            const midX = (x1 + x2) / 2;
            const halfGap = gap / 2;

            // Left Upper Door Panel
            const upLPts = [
              new Vec2(x1 + gap, upY1 + gap),
              new Vec2(midX - halfGap, upY1 + gap),
              new Vec2(midX - halfGap, upY2 - gap),
              new Vec2(x1 + gap, upY2 - gap)
            ];
            const upLBox = new PolylineEntity(upLPts, true);
            upLBox.layer = 'A-JOIN-UPPR-ELEV';
            upLBox.color = '#e2e8f0';
            upLBox.lineweight = 0.25;
            entities.push(upLBox);

            const upLHatch = new HatchEntity(upLPts, stylePreset.upperPattern || 'wood_grain');
            upLHatch.layer = 'A-JOIN-DOOR-HTCH';
            upLHatch.fillColor = stylePreset.upperColor || 'rgba(254, 243, 199, 0.15)';
            upLHatch.hatchColor = '#94a3b8';
            upLHatch.fillOpacity = 0.5;
            upLHatch.hatchScale = 0.5;
            entities.push(upLHatch);

            // Right Upper Door Panel
            const upRPts = [
              new Vec2(midX + halfGap, upY1 + gap),
              new Vec2(x2 - gap, upY1 + gap),
              new Vec2(x2 - gap, upY2 - gap),
              new Vec2(midX + halfGap, upY2 - gap)
            ];
            const upRBox = new PolylineEntity(upRPts, true);
            upRBox.layer = 'A-JOIN-UPPR-ELEV';
            upRBox.color = '#e2e8f0';
            upRBox.lineweight = 0.25;
            entities.push(upRBox);

            const upRHatch = new HatchEntity(upRPts, stylePreset.upperPattern || 'wood_grain');
            upRHatch.layer = 'A-JOIN-DOOR-HTCH';
            upRHatch.fillColor = stylePreset.upperColor || 'rgba(254, 243, 199, 0.15)';
            upRHatch.hatchColor = '#94a3b8';
            upRHatch.fillOpacity = 0.5;
            upRHatch.hatchScale = 0.5;
            entities.push(upRHatch);
            
            // Hinge Dashes
            const hL = new PolylineEntity([new Vec2(midX - halfGap, upY1 + gap), new Vec2(x1 + gap, (upY1 + upY2) / 2), new Vec2(midX - halfGap, upY2 - gap)], false);
            const hR = new PolylineEntity([new Vec2(midX + halfGap, upY1 + gap), new Vec2(x2 - gap, (upY1 + upY2) / 2), new Vec2(midX + halfGap, upY2 - gap)], false);
            [hL, hR].forEach(h => {
              h.layer = 'A-JOIN-HINGE-DASH';
              h.color = '#64748b';
              h.linetype = 'dashdot';
              h.lineweight = 0.15;
              entities.push(h);
            });

            // Upper handles
            renderCabinetHandle(handleType, x1 + gap, midX - halfGap, upY1 + gap, upY2 - gap, 'vertical', entities, 'center_left');
            renderCabinetHandle(handleType, midX + halfGap, x2 - gap, upY1 + gap, upY2 - gap, 'vertical', entities, 'center_right');
          } else {
            // Single Upper Door
            const upPts = [
              new Vec2(x1 + gap, upY1 + gap),
              new Vec2(x2 - gap, upY1 + gap),
              new Vec2(x2 - gap, upY2 - gap),
              new Vec2(x1 + gap, upY2 - gap)
            ];
            const upBox = new PolylineEntity(upPts, true);
            upBox.layer = 'A-JOIN-UPPR-ELEV';
            upBox.color = '#e2e8f0';
            upBox.lineweight = 0.25;
            entities.push(upBox);

            const upHatch = new HatchEntity(upPts, stylePreset.upperPattern || 'wood_grain');
            upHatch.layer = 'A-JOIN-DOOR-HTCH';
            upHatch.fillColor = stylePreset.upperColor || 'rgba(254, 243, 199, 0.15)';
            upHatch.hatchColor = '#94a3b8';
            upHatch.fillOpacity = 0.5;
            upHatch.hatchScale = 0.5;
            entities.push(upHatch);

            const hS = new PolylineEntity([new Vec2(x2 - gap, upY1 + gap), new Vec2(x1 + gap, (upY1 + upY2) / 2), new Vec2(x2 - gap, upY2 - gap)], false);
            hS.layer = 'A-JOIN-HINGE-DASH';
            hS.color = '#64748b';
            hS.linetype = 'dashdot';
            hS.lineweight = 0.15;
            entities.push(hS);

            renderCabinetHandle(handleType, x1 + gap, x2 - gap, upY1 + gap, upY2 - gap, 'vertical', entities, 'right_outer');
          }
        }
      }
    }
    
    curX += mod.width;
  });
  
  // Title Text Entity
  const titleStr = params.runName || `KITCHEN JOINERY ELEVATION ${String.fromCharCode(65 + (params.runIndex || 0))}`;
  const titleText = new TextEntity(new Vec2(ox + runLength / 2, oy - 28 * dScale), titleStr, 3.5);
  titleText.layer = 'A-TEXT-TITL';
  titleText.color = '#38bdf8';
  titleText.align = 'center';
  titleText.dimScale = dScale;
  entities.push(titleText);

  // Compute bounds
  const minX = ox - 35 * dScale;
  const maxX = ox + runLength + 35 * dScale;
  const minY = oy - 32 * dScale;
  const maxY = oy + totalCeilingHeight + 200;
  
  return {
    entities,
    bounds: { min: new Vec2(minX, minY), max: new Vec2(maxX, maxY) },
    origin,
    runLength,
    primaryModules,
    title: titleStr
  };
}

/**
 * Generates 2D Island Elevation B CAD Geometry
 */
function generateIslandElevationB(params) {
  const {
    origin,
    islandLength,
    islandDepth,
    counterHeight,
    toeKickHeight,
    slabThickness,
    stylePreset
  } = params;
  
  const dScale = params.dimScale || 20;
  const entities = [];
  const ox = origin.x, oy = origin.y;
  
  // Floor line
  const floorLine = new LineEntity(new Vec2(ox - 200, oy), new Vec2(ox + islandLength + 200, oy));
  floorLine.layer = 'A-FLOR-LINE';
  floorLine.color = '#f8fafc';
  floorLine.lineweight = 0.50;
  entities.push(floorLine);
  
  // Recessed kickboard
  const kickRect = new PolylineEntity([
    new Vec2(ox + 80, oy),
    new Vec2(ox + islandLength - 80, oy),
    new Vec2(ox + islandLength - 80, oy + toeKickHeight),
    new Vec2(ox + 80, oy + toeKickHeight)
  ], true);
  kickRect.layer = 'A-JOIN-KICK';
  kickRect.color = '#1e293b';
  kickRect.lineweight = 0.25;
  entities.push(kickRect);
  
  // Waterfall Countertop Return Ends (Left & Right miters)
  const slabY = oy + counterHeight;
  const wfLeft = new PolylineEntity([
    new Vec2(ox, oy),
    new Vec2(ox + slabThickness, oy),
    new Vec2(ox + slabThickness, slabY - slabThickness),
    new Vec2(ox, slabY)
  ], true);
  const wfRight = new PolylineEntity([
    new Vec2(ox + islandLength, oy),
    new Vec2(ox + islandLength - slabThickness, oy),
    new Vec2(ox + islandLength - slabThickness, slabY - slabThickness),
    new Vec2(ox + islandLength, slabY)
  ], true);
  const topSlab = new PolylineEntity([
    new Vec2(ox, slabY - slabThickness),
    new Vec2(ox + islandLength, slabY - slabThickness),
    new Vec2(ox + islandLength, slabY),
    new Vec2(ox, slabY)
  ], true);
  [wfLeft, wfRight, topSlab].forEach(p => {
    p.layer = 'A-JOIN-CNTR-ELEV';
    p.color = '#38bdf8';
    p.lineweight = 0.35;
    entities.push(p);
  });
  
  // Island Drawer / Cupboard Modules (e.g. 3 equal bays)
  const bayCount = 3;
  const bayW = (islandLength - slabThickness * 2) / bayCount;
  for (let b = 0; b < bayCount; b++) {
    const bx1 = ox + slabThickness + b * bayW;
    const bx2 = bx1 + bayW;
    const by1 = oy + toeKickHeight;
    const by2 = slabY - slabThickness;
    const gap = 3;
    
    // Draw 2 deep pot drawers per bay
    const midY = (by1 + by2) / 2;
    [
      [by1, midY],
      [midY, by2]
    ].forEach(([y1, y2]) => {
      const drw = new PolylineEntity([
        new Vec2(bx1 + gap, y1 + gap),
        new Vec2(bx2 - gap, y1 + gap),
        new Vec2(bx2 - gap, y2 - gap),
        new Vec2(bx1 + gap, y2 - gap)
      ], true);
      drw.layer = 'A-JOIN-BASE-ELEV';
      drw.color = '#e2e8f0';
      drw.lineweight = 0.25;
      entities.push(drw);
      
      renderCabinetHandle(stylePreset?.handleType || 'bar_type', bx1 + gap, bx2 - gap, y1, y2, 'horizontal', entities);
    });
  }

  // Island Title
  const titleText = new TextEntity(new Vec2(ox + islandLength / 2, oy - 28 * dScale), 'ISLAND JOINERY ELEVATION', 3.5);
  titleText.layer = 'A-TEXT-TITL';
  titleText.color = '#38bdf8';
  titleText.align = 'center';
  titleText.dimScale = dScale;
  entities.push(titleText);
  
  return {
    entities,
    bounds: { min: new Vec2(ox - 30 * dScale, oy - 32 * dScale), max: new Vec2(ox + islandLength + 30 * dScale, oy + counterHeight + 250) },
    origin
  };
}

/**
 * Generates Horizontal Module Chain Dimensions for Floor Plan
 */
function generatePlanDimensions(planResult, origin, counterDepth, dimScale = 20) {
  const dims = [];
  const ox = origin.x, oy = origin.y;
  let curX = ox;
  
  const off1 = -12 * dimScale;
  const off2 = -22 * dimScale;
  const offDepth = -12 * dimScale;

  // Continuous Chain Dimension across front edge of base cabinets
  planResult.primaryModules.forEach(mod => {
    const p1 = new Vec2(curX, oy);
    const p2 = new Vec2(curX + mod.width, oy);
    const d = new DimensionEntity('linear', p1, p2, off1);
    d.orientation = 'horizontal';
    d.textHeight = 2.5;
    d.arrowSize = 2.5;
    d.dimScale = dimScale;
    d.terminator = 'tick';
    dims.push(d);
    curX += mod.width;
  });
  
  // Overall Total Run Dimension
  const totalD = new DimensionEntity('linear', new Vec2(ox, oy), new Vec2(curX, oy), off2);
  totalD.orientation = 'horizontal';
  totalD.textHeight = 2.5;
  totalD.arrowSize = 2.5;
  totalD.dimScale = dimScale;
  totalD.terminator = 'tick';
  dims.push(totalD);
  
  // Counter Depth Dimension on Left Side
  const depthD = new DimensionEntity('linear', new Vec2(ox, oy), new Vec2(ox, oy + counterDepth), offDepth);
  depthD.orientation = 'vertical';
  depthD.textHeight = 2.5;
  depthD.arrowSize = 2.5;
  depthD.dimScale = dimScale;
  depthD.terminator = 'tick';
  dims.push(depthD);
  
  return dims;
}

/**
 * Generates Continuous Chain Dimensions for Elevation A
 */
function generateElevationDimensions(elevResult, origin, heights, dimScale = 20) {
  const dims = [];
  const ox = origin.x, oy = origin.y;
  let curX = ox;
  
  const off1 = -12 * dimScale;
  const off2 = -22 * dimScale;
  const vOff1 = -12 * dimScale;
  const vOff2 = -22 * dimScale;

  // 1. Horizontal Module Chain along Bottom
  elevResult.primaryModules.forEach(mod => {
    const p1 = new Vec2(curX, oy);
    const p2 = new Vec2(curX + mod.width, oy);
    const d = new DimensionEntity('linear', p1, p2, off1);
    d.orientation = 'horizontal';
    d.textHeight = 2.5;
    d.arrowSize = 2.5;
    d.dimScale = dimScale;
    d.terminator = 'tick';
    dims.push(d);
    curX += mod.width;
  });
  
  // Overall Total Horizontal Length
  const totalH = new DimensionEntity('linear', new Vec2(ox, oy), new Vec2(curX, oy), off2);
  totalH.orientation = 'horizontal';
  totalH.textHeight = 2.5;
  totalH.arrowSize = 2.5;
  totalH.dimScale = dimScale;
  totalH.terminator = 'tick';
  dims.push(totalH);
  
  // 2. Cumulative Vertical Height Datum Chain on Left Side
  const {
    toeKickHeight,
    counterHeight,
    slabThickness,
    splashbackHeight,
    upperHeight,
    totalCeilingHeight
  } = heights;
  
  const y0 = oy;
  const yKick = oy + toeKickHeight;
  const yBase = oy + counterHeight - slabThickness;
  const yCounter = oy + counterHeight;
  const yUpperBot = yCounter + splashbackHeight;
  const yUpperTop = yUpperBot + upperHeight;
  const yCeiling = oy + totalCeilingHeight;
  
  const vSteps = [
    [y0, yKick, 'Toe-Kick (100)'],
    [yKick, yBase, 'Base Carcass (760)'],
    [yBase, yCounter, 'Slab (40)'],
    [yCounter, yUpperBot, 'Splashback (600)'],
    [yUpperBot, yUpperTop, 'Upper Cupboard (800)'],
    [yUpperTop, yCeiling, 'Ceiling Infill']
  ];
  
  vSteps.forEach(([yA, yB]) => {
    if (yB > yA) {
      const vd = new DimensionEntity('linear', new Vec2(ox, yA), new Vec2(ox, yB), vOff1);
      vd.orientation = 'vertical';
      vd.textHeight = 2.2;
      vd.arrowSize = 2.5;
      vd.dimScale = dimScale;
      vd.terminator = 'tick';
      dims.push(vd);
    }
  });
  
  // Total Floor to Ceiling Height Dimension
  const totalV = new DimensionEntity('linear', new Vec2(ox, y0), new Vec2(ox, yCeiling), vOff2);
  totalV.orientation = 'vertical';
  totalV.textHeight = 2.5;
  totalV.arrowSize = 2.5;
  totalV.dimScale = dimScale;
  totalV.terminator = 'tick';
  dims.push(totalV);
  
  return dims;
}

/**
 * Generates Architectural Finishing Material Multileaders
 */
function generateMaterialLeaders(params, dimScale = 20) {
  const { planResult, elevAResult, elevBResult, stylePreset } = params;
  const leaders = [];
  
  const eOx = elevAResult.origin.x;
  const eOy = elevAResult.origin.y;
  const runL = elevAResult.runLength;
  
  // 1. Countertop Leader (pointing to slab)
  const l1Target = new Vec2(eOx + runL * 0.45, eOy + 900);
  const l1Shoulder = new Vec2(eOx + runL * 0.45 + 12 * dimScale, eOy + 900 + 10 * dimScale);
  const l1 = new LeaderEntity([l1Target, l1Shoulder], `COUNTERTOP:\n${stylePreset.countertop}`, {
    textHeight: 2.2,
    dimScale: dimScale,
    arrowSize: 2.5,
    maxWrapChars: 28,
    arrowhead: 'arrow'
  });
  leaders.push(l1);
  
  // 2. Base Cabinets Leader (pointing to drawer bank)
  const l2Target = new Vec2(eOx + Math.min(1200, runL * 0.3), eOy + 500);
  const l2Shoulder = new Vec2(eOx + Math.min(1200, runL * 0.3) - 12 * dimScale, eOy + 500 - 8 * dimScale);
  const l2 = new LeaderEntity([l2Target, l2Shoulder], `BASE JOINERY:\n${stylePreset.baseCabinets}`, {
    textHeight: 2.2,
    dimScale: dimScale,
    arrowSize: 2.5,
    maxWrapChars: 28,
    arrowhead: 'arrow'
  });
  leaders.push(l2);
  
  // 3. Upper Cabinets Leader (pointing to wall cupboard)
  const l3Target = new Vec2(eOx + runL * 0.75, eOy + 1800);
  const l3Shoulder = new Vec2(eOx + runL * 0.75 + 12 * dimScale, eOy + 1800 + 9 * dimScale);
  const l3 = new LeaderEntity([l3Target, l3Shoulder], `UPPER CUPBOARDS:\n${stylePreset.upperCabinets}`, {
    textHeight: 2.2,
    dimScale: dimScale,
    arrowSize: 2.5,
    maxWrapChars: 28,
    arrowhead: 'arrow'
  });
  leaders.push(l3);
  
  // 4. Backsplash Leader (pointing to splashback)
  const l4Target = new Vec2(eOx + runL * 0.60, eOy + 1200);
  const l4Shoulder = new Vec2(eOx + runL * 0.60 + 10 * dimScale, eOy + 1200 + 7 * dimScale);
  const l4 = new LeaderEntity([l4Target, l4Shoulder], `SPLASHBACK:\n${stylePreset.backsplash}`, {
    textHeight: 2.2,
    dimScale: dimScale,
    arrowSize: 2.5,
    maxWrapChars: 28,
    arrowhead: 'arrow'
  });
  leaders.push(l4);
  
  // 5. Toe-Kick Leader (pointing to kickboard)
  const l5Target = new Vec2(eOx + runL * 0.20, eOy + 50);
  const l5Shoulder = new Vec2(eOx + runL * 0.20 - 10 * dimScale, eOy + 50 - 6 * dimScale);
  const l5 = new LeaderEntity([l5Target, l5Shoulder], `TOE-KICK:\n${stylePreset.toeKick}`, {
    textHeight: 2.0,
    dimScale: dimScale,
    arrowSize: 2.5,
    maxWrapChars: 28,
    arrowhead: 'arrow'
  });
  leaders.push(l5);
  
  return leaders;
}

/**
 * Creates 1:1 Material Swatches for the Paper Space Sheet
 */
function generateLayoutMaterialSwatches(spaceKey, stylePreset) {
  const swatches = [];
  const startX = 275;
  const startY = 35;
  const cardW = 38;
  const cardH = 26;
  const gapY = 32;
  
  const specs = [
    { title: 'BENCHTOP', finish: 'Engineered Quartz Slab', code: 'QZ-01', color: stylePreset.countertopColor },
    { title: 'BASE JOINERY', finish: 'Warm Walnut Veneer', code: 'WD-01', color: stylePreset.baseColor },
    { title: 'UPPER UNITS', finish: 'Warm White Polyurethane', code: 'PU-01', color: stylePreset.upperColor },
    { title: 'SPLASHBACK', finish: 'Calacatta / Glazed Tile', code: 'TL-01', color: '#38bdf8' }
  ];
  
  specs.forEach((spec, idx) => {
    const p1 = new Vec2(startX, startY + (3 - idx) * gapY);
    const sw = new MaterialSwatchEntity(p1, cardW, cardH, {
      shape: 'rounded',
      title: spec.title,
      finish: spec.finish,
      code: spec.code,
      color: spec.color,
      captionStyle: 'card',
      space: spaceKey
    });
    sw.space = spaceKey;
    swatches.push(sw);
  });
  
  return swatches;
}
