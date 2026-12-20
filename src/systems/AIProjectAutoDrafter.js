/**
 * AIProjectAutoDrafter.js — Narra2D Complete Multi-Sheet Project AutoDrafting Engine
 * Copyright 2026 David Paul Sales
 *
 * Implements Phase 4:
 * 1. Sketch & Prompt Floor Plan Normalization.
 * 2. Mathematical 4-Elevation Projection Synthesizer (Front, Rear, Left, Right).
 * 3. Site Development Plan & Setback Solver (Footprint, setbacks, driveway, landscaping).
 * 4. Multi-Sheet Layout Assembler (A-101 Site Plan, A-102 Floor Plan, A-103 Elevations) with pre-configured TitleBlocks & Viewports.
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
  GridLineEntity,
  FloorLevelTagEntity,
  ViewportEntity,
  TitleBlockEntity,
  ParametricWallEntity,
  ParametricOpeningEntity,
  RoomTagEntity,
  FloorEntity
} from '../entities/Geometry.js';
import { TYPOLOGY_PRESETS, AIFloorPlanEngine } from './AIFloorPlanEngine.js';

export function synthesizeCompleteProject(config = {}) {
  const projectTitle = config.projectTitle || 'Modern Architectural Residence';
  const clientName = config.clientName || 'Private Client';
  const projectNumber = config.projectNumber || 'PRJ-2026-01';
  const typologyKey = config.typology || 'modern_villa';
  const style = config.style || 'Contemporary Luxury';
  const roofStyle = config.roofStyle || 'hip'; // 'hip', 'flat_parapet', 'gable'
  
  // Lot & Site Dimensions (mm)
  const lotW = parseFloat(config.lotWidthMm) || 22000;  // 22m width
  const lotD = parseFloat(config.lotDepthMm) || 32000;  // 32m depth
  const setbackFront = parseFloat(config.setbackFrontMm) || 5000; // 5m
  const setbackRear = parseFloat(config.setbackRearMm) || 4000;  // 4m
  const setbackSide = parseFloat(config.setbackSideMm) || 2500;  // 2.5m

  const floorToCeiling = parseFloat(config.floorToCeilingMm) || 3000;
  const plinthHeight = 450; // mm above natural ground

  // 1. GENERATE SHEET 2: MAIN FLOOR PLAN (at Model Space Origin (0, 0))
  const floorPlanPayload = AIFloorPlanEngine.synthesizeFloorPlan({
    typology: typologyKey,
    presetKey: typologyKey,
    style: style,
    wallThickness: 200,
    includeDims: true,
    includeFloors: true,
    includeColumns: true
  });

  const floorPlanEntities = [];
  const rooms = [];
  const exteriorWalls = [];

  // Convert floor plan actions to CAD entities
  (floorPlanPayload.actions || []).forEach((action, idx) => {
    if (action.action === 'create_wall' && action.p1 && action.p2) {
      const p1 = new Vec2(action.p1[0], action.p1[1]);
      const p2 = new Vec2(action.p2[0], action.p2[1]);
      const w = new ParametricWallEntity(p1, p2, action.thickness || 200, floorToCeiling, action.wallLayers || null);
      w.layer = action.isExterior ? 'A-WALL-EXTR' : 'A-WALL-INTR';
      floorPlanEntities.push(w);
      if (action.isExterior) {
        exteriorWalls.push({ p1, p2, wall: w });
      }
    } else if (action.action === 'insert_opening') {
      const op = new ParametricOpeningEntity(
        action.kind || 'door',
        action.doorType || 'single_swing',
        action.width || 900,
        2100,
        action.offset || 500,
        action.wallId || null
      );
      op.flipX = !!action.flipX;
      op.flipY = !!action.flipY;
      op.tagLabel = action.tagLabel || (action.kind === 'door' ? 'D-01' : 'W-01');
      floorPlanEntities.push(op);
    } else if (action.action === 'create_room' && action.boundary && action.boundary.length >= 3) {
      const poly = action.boundary.map(pt => new Vec2(pt[0], pt[1]));
      const pos = action.position ? new Vec2(action.position[0], action.position[1]) : null;
      const room = new RoomTagEntity(poly, pos, action.name || 'Room', action.roomNumber || '101', 'm2');
      room.fillColor = action.color || '#38bdf8';
      room.fillOpacity = 0.10;
      room.floorFinish = action.floorFinish || 'Standard Finish';
      floorPlanEntities.push(room);
      rooms.push(room);
    } else if (action.action === 'create_floor_hatch' && action.boundary && action.boundary.length >= 3) {
      const poly = action.boundary.map(pt => new Vec2(pt[0], pt[1]));
      const floor = new FloorEntity(poly, action.material || 'Wood', 1.0, 0, action.color || '#38bdf8');
      floor.fillOpacity = 0.15;
      floorPlanEntities.push(floor);
    } else if (action.action === 'create_dimension' && action.dimP1 && action.dimP2) {
      const p1 = new Vec2(action.dimP1[0], action.dimP1[1]);
      const p2 = new Vec2(action.dimP2[0], action.dimP2[1]);
      const dim = new DimensionEntity('linear', p1, p2, action.dimOffset || 1200);
      dim.orientation = action.dimOrientation || 'horizontal';
      dim.layer = 'A-ANNO-DIMS';
      floorPlanEntities.push(dim);
    }
  });

  // Calculate Bounding Box of Floor Plan
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  floorPlanEntities.forEach(e => {
    if (e.getBounds) {
      const b = e.getBounds();
      if (b && b.min && b.max) {
        if (b.min.x < minX) minX = b.min.x;
        if (b.max.x > maxX) maxX = b.max.x;
        if (b.min.y < minY) minY = b.min.y;
        if (b.max.y > maxY) maxY = b.max.y;
      }
    }
  });
  if (minX === Infinity) {
    minX = 0; maxX = 16000; minY = 0; maxY = 12000;
  }
  const buildingW = maxX - minX;
  const buildingD = maxY - minY;
  const buildingCenter = new Vec2((minX + maxX) / 2, (minY + maxY) / 2);

  // 2. GENERATE SHEET 1: SITE DEVELOPMENT PLAN (at offset (0, -45000))
  const siteOffset = new Vec2(0, -45000);
  const sitePlanEntities = [];

  // Property Boundary
  const propMin = siteOffset;
  const propMax = new Vec2(siteOffset.x + lotW, siteOffset.y + lotD);
  const propRect = new RectangleEntity(propMin, propMax, 'none');
  propRect.layer = 'A-PROP-BNDY';
  propRect.color = '#f8fafc';
  sitePlanEntities.push(propRect);

  // Setback Boundary (Dashed)
  const setbMin = new Vec2(propMin.x + setbackSide, propMin.y + setbackFront);
  const setbMax = new Vec2(propMax.x - setbackSide, propMax.y - setbackRear);
  const setbRect = new RectangleEntity(setbMin, setbMax, 'none');
  setbRect.layer = 'A-PROP-SETB';
  setbRect.color = '#f59e0b';
  sitePlanEntities.push(setbRect);

  // Building Footprint Placement on Site
  const footprintOrigin = new Vec2(
    propMin.x + setbackSide + (setbMax.x - setbMin.x - buildingW) / 2,
    propMin.y + setbackFront + (setbMax.y - setbMin.y - buildingD) / 2
  );
  const footprintRect = new RectangleEntity(
    footprintOrigin,
    new Vec2(footprintOrigin.x + buildingW, footprintOrigin.y + buildingD),
    '#38bdf8',
    0.20
  );
  footprintRect.layer = 'A-BLDG-FTPR';
  sitePlanEntities.push(footprintRect);

  // Vehicular Driveway (e.g. 5.5m width from road to building)
  const drivewayW = 5500;
  const drivewayX = footprintOrigin.x + buildingW - drivewayW - 1000;
  const drivewayRect = new RectangleEntity(
    new Vec2(drivewayX, propMin.y),
    new Vec2(drivewayX + drivewayW, footprintOrigin.y),
    '#64748b',
    0.30
  );
  drivewayRect.layer = 'A-SITE-PAVE';
  sitePlanEntities.push(drivewayRect);

  // Pedestrian Walkway from front road to main entrance
  const walkW = 1500;
  const walkX = footprintOrigin.x + (buildingW / 2) - (walkW / 2);
  const walkRect = new RectangleEntity(
    new Vec2(walkX, propMin.y),
    new Vec2(walkX + walkW, footprintOrigin.y),
    '#94a3b8',
    0.20
  );
  walkRect.layer = 'A-SITE-PAVE';
  sitePlanEntities.push(walkRect);

  // Landscape Canopy Trees around perimeter (5 Trees)
  const treePositions = [
    new Vec2(propMin.x + 2500, propMin.y + 2500),
    new Vec2(propMax.x - 2500, propMin.y + 2500),
    new Vec2(propMin.x + 2000, propMax.y - 2500),
    new Vec2(propMax.x - 2000, propMax.y - 2500),
    new Vec2(propMin.x + (lotW / 2), propMax.y - 2500)
  ];
  treePositions.forEach((tp, idx) => {
    const tree = new CircleEntity(tp, 1500, '#10b981', 0.15);
    tree.layer = 'A-SITE-LAND';
    sitePlanEntities.push(tree);
    const trunk = new CircleEntity(tp, 150, '#10b981', 1.0);
    trunk.layer = 'A-SITE-LAND';
    sitePlanEntities.push(trunk);
  });

  // Site Plan Outer Dimensions (Lot width & depth)
  const dimW = new DimensionEntity('linear', propMin, new Vec2(propMax.x, propMin.y), -2500, null, {}, 'horizontal');
  dimW.layer = 'A-ANNO-DIMS';
  sitePlanEntities.push(dimW);

  const dimD = new DimensionEntity('linear', propMin, new Vec2(propMin.x, propMax.y), -2500, null, {}, 'vertical');
  dimD.layer = 'A-ANNO-DIMS';
  sitePlanEntities.push(dimD);

  // 3. GENERATE SHEET 3: 4 COORDINATED ARCHITECTURAL ELEVATIONS (at offset (45000, 0))
  const elevBase = new Vec2(45000, 0);
  const elevationEntities = [];

  const wallH = floorToCeiling;
  const ridgeH = wallH + (roofStyle === 'flat_parapet' ? 600 : 2500);

  // Elevation Facade Definitions: [Title, Width, OffsetVec]
  const facades = [
    { title: 'FRONT (SOUTH) ELEVATION', width: buildingW, offset: elevBase },
    { title: 'REAR (NORTH) ELEVATION', width: buildingW, offset: new Vec2(elevBase.x, elevBase.y + 12000) },
    { title: 'LEFT (WEST) ELEVATION', width: buildingD, offset: new Vec2(elevBase.x, elevBase.y + 24000) },
    { title: 'RIGHT (EAST) ELEVATION', width: buildingD, offset: new Vec2(elevBase.x, elevBase.y + 36000) }
  ];

  facades.forEach(fac => {
    const orig = fac.offset;
    const fW = fac.width;

    // 1. Natural Ground Line (Thick black line extending beyond facade)
    const gndStart = new Vec2(orig.x - 3000, orig.y);
    const gndEnd = new Vec2(orig.x + fW + 3000, orig.y);
    const gndLine = new LineEntity(gndStart, gndEnd);
    gndLine.layer = 'A-WALL';
    gndLine.color = '#f8fafc';
    elevationEntities.push(gndLine);

    // 2. Plinth Base (0.000 to +0.450)
    const plinthRect = new RectangleEntity(new Vec2(orig.x, orig.y), new Vec2(orig.x + fW, orig.y + plinthHeight), '#64748b', 0.25);
    plinthRect.layer = 'A-WALL';
    elevationEntities.push(plinthRect);

    // 3. Main Facade Wall Box (+0.450 to +3.450)
    const wallRect = new RectangleEntity(new Vec2(orig.x, orig.y + plinthHeight), new Vec2(orig.x + fW, orig.y + plinthHeight + wallH), 'none');
    wallRect.layer = 'A-WALL';
    wallRect.color = '#f8fafc';
    elevationEntities.push(wallRect);

    // 4. Roof Geometry
    if (roofStyle === 'hip' || roofStyle === 'gable') {
      const eaveOverhang = 600;
      const roofPts = [
        new Vec2(orig.x - eaveOverhang, orig.y + plinthHeight + wallH),
        new Vec2(orig.x + (fW / 2), orig.y + plinthHeight + ridgeH),
        new Vec2(orig.x + fW + eaveOverhang, orig.y + plinthHeight + wallH)
      ];
      const roofPoly = new PolylineEntity(roofPts, true, 0, false, 0);
      roofPoly.layer = 'A-ROOF';
      roofPoly.color = '#38bdf8';
      elevationEntities.push(roofPoly);
    } else {
      // Flat Parapet Wall with Coping Cap
      const parapetCap = new RectangleEntity(
        new Vec2(orig.x - 200, orig.y + plinthHeight + wallH + 500),
        new Vec2(orig.x + fW + 200, orig.y + plinthHeight + wallH + 650),
        '#38bdf8',
        0.30
      );
      parapetCap.layer = 'A-ROOF';
      elevationEntities.push(parapetCap);
    }

    // 5. Windows & Doors on Facade
    const numWindows = Math.max(2, Math.floor(fW / 4000));
    const winW = 1600;
    const winH = 1500;
    const winSill = 900;
    const winSpacing = fW / (numWindows + 1);

    for (let w = 1; w <= numWindows; w++) {
      const wx = orig.x + (w * winSpacing) - (winW / 2);
      const wy = orig.y + plinthHeight + winSill;
      const winRect = new RectangleEntity(new Vec2(wx, wy), new Vec2(wx + winW, wy + winH), '#38bdf8', 0.15);
      winRect.layer = 'A-GLAZ';
      elevationEntities.push(winRect);

      // Glass divider mullions
      const mullion = new LineEntity(new Vec2(wx + winW / 2, wy), new Vec2(wx + winW / 2, wy + winH));
      mullion.layer = 'A-GLAZ';
      mullion.color = '#38bdf8';
      elevationEntities.push(mullion);
    }

    // 6. Floor Level Datum Markers Left Side
    const lvlX1 = orig.x - 2500;
    const lvlX2 = orig.x - 200;
    elevationEntities.push(new FloorLevelTagEntity(new Vec2(lvlX1, orig.y), new Vec2(lvlX2, orig.y), '0.000', 'NATURAL GROUND', 1.0));
    elevationEntities.push(new FloorLevelTagEntity(new Vec2(lvlX1, orig.y + plinthHeight), new Vec2(lvlX2, orig.y + plinthHeight), '+0.450', 'GROUND FLOOR LEVEL', 1.0));
    elevationEntities.push(new FloorLevelTagEntity(new Vec2(lvlX1, orig.y + plinthHeight + wallH), new Vec2(lvlX2, orig.y + plinthHeight + wallH), `+${((plinthHeight + wallH) / 1000).toFixed(3)}`, 'CEILING / EAVE LEVEL', 1.0));
    elevationEntities.push(new FloorLevelTagEntity(new Vec2(lvlX1, orig.y + plinthHeight + ridgeH), new Vec2(lvlX2, orig.y + plinthHeight + ridgeH), `+${((plinthHeight + ridgeH) / 1000).toFixed(3)}`, 'TOP RIDGE LEVEL', 1.0));
  });

  // 4. MULTI-SHEET LAYOUT CONFIGURATION
  const layouts = {
    layout1: {
      name: 'Site Plan',
      paper: { w: 420, h: 297 }, // A3
      viewScale: 0.005, // 1:200
      offsetX: 0,
      offsetY: 0
    },
    layout2: {
      name: 'Floor Plan',
      paper: { w: 420, h: 297 }, // A3
      viewScale: 0.01, // 1:100
      offsetX: 450,
      offsetY: 0
    },
    layout3: {
      name: 'Elevations',
      paper: { w: 420, h: 297 }, // A3
      viewScale: 0.005, // 1:200
      offsetX: 900,
      offsetY: 0
    }
  };

  // TitleBlocks for Each Sheet
  const titleBlocks = [
    new TitleBlockEntity(new Vec2(0, 0), {
      paperSize: 'A3',
      style: 'vertical_right',
      borderStyle: 'double',
      firmName: 'STUDIO NARRA ARCHITECTURE',
      firmSub: 'ARCHITECTURAL DESIGN & ENGINEERING',
      projectName: projectTitle,
      projectNumber: projectNumber,
      clientName: clientName,
      drawingTitle: 'SITE DEVELOPMENT PLAN & LANDSCAPE',
      sheetNumber: 'A-101',
      scaleText: '1:200 @ A3',
      drawingStatus: 'ISSUED FOR SCHEMATIC REVIEW',
      space: 'layout1'
    }),
    new TitleBlockEntity(new Vec2(450, 0), {
      paperSize: 'A3',
      style: 'vertical_right',
      borderStyle: 'double',
      firmName: 'STUDIO NARRA ARCHITECTURE',
      firmSub: 'ARCHITECTURAL DESIGN & ENGINEERING',
      projectName: projectTitle,
      projectNumber: projectNumber,
      clientName: clientName,
      drawingTitle: 'MAIN GROUND FLOOR PLAN',
      sheetNumber: 'A-102',
      scaleText: '1:100 @ A3',
      drawingStatus: 'ISSUED FOR SCHEMATIC REVIEW',
      space: 'layout2'
    }),
    new TitleBlockEntity(new Vec2(900, 0), {
      paperSize: 'A3',
      style: 'vertical_right',
      borderStyle: 'double',
      firmName: 'STUDIO NARRA ARCHITECTURE',
      firmSub: 'ARCHITECTURAL DESIGN & ENGINEERING',
      projectName: projectTitle,
      projectNumber: projectNumber,
      clientName: clientName,
      drawingTitle: 'COORDINATED BUILDING ELEVATIONS',
      sheetNumber: 'A-103',
      scaleText: '1:200 @ A3',
      drawingStatus: 'ISSUED FOR SCHEMATIC REVIEW',
      space: 'layout3'
    })
  ];

  // Viewports for Each Sheet
  const siteVp = new ViewportEntity(
    new Vec2(15, 15),
    new Vec2(335, 282),
    new Vec2(siteOffset.x + (lotW / 2), siteOffset.y + (lotD / 2)),
    0.005 // 1:200
  );
  siteVp.space = 'layout1';
  siteVp.titleName = 'SITE DEVELOPMENT PLAN';
  siteVp.titleScale = '1:200';
  siteVp.titleNumber = '1';

  const planVp = new ViewportEntity(
    new Vec2(450 + 15, 15),
    new Vec2(450 + 335, 282),
    buildingCenter,
    0.01 // 1:100
  );
  planVp.space = 'layout2';
  planVp.titleName = 'GROUND FLOOR PLAN';
  planVp.titleScale = '1:100';
  planVp.titleNumber = '1';

  const elevVp = new ViewportEntity(
    new Vec2(900 + 15, 15),
    new Vec2(900 + 335, 282),
    new Vec2(elevBase.x + (buildingW / 2), elevBase.y + 18000),
    0.004 // 1:250
  );
  elevVp.space = 'layout3';
  elevVp.titleName = 'BUILDING ELEVATIONS';
  elevVp.titleScale = '1:250';
  elevVp.titleNumber = '1';

  return {
    meta: {
      title: projectTitle,
      client: clientName,
      projectNumber: projectNumber,
      typology: typologyKey,
      totalAreaSqm: floorPlanPayload.meta?.targetAreaSqm || 240,
      lotAreaSqm: (lotW * lotD) / 1e6
    },
    modelEntities: [
      ...sitePlanEntities,
      ...floorPlanEntities,
      ...elevationEntities
    ],
    paperEntities: [
      ...titleBlocks,
      siteVp,
      planVp,
      elevVp
    ],
    layouts: layouts
  };
}
