import { describe, it, expect } from 'vitest';
import { Vec2 } from '../math/Vec2.js';
import { LineEntity, CircleEntity, SnapSystem, Transform, SectionLineEntity, DimensionEntity, ParametricWallEntity, isCoreLayer, BlockEntity, InsertEntity, WipeoutEntity } from './Geometry.js';

describe('Geometry Snapping Engine', () => {
  it('should snap to midpoint of a line', () => {
    const snap = new SnapSystem();
    snap.enabled = true;
    snap.midpoint = true;
    snap.endpoint = false;

    const l = new LineEntity(new Vec2(0, 0), new Vec2(10, 10));
    const tf = new Transform();
    
    // Test findSnap within 0.8 tolerance
    const best = snap.findSnap(new Vec2(4.5, 5.5), [l], tf);
    
    expect(best).not.toBeNull();
    expect(best.type).toBe('midpoint');
    expect(best.point.x).toBeCloseTo(5);
    expect(best.point.y).toBeCloseTo(5);
  });

  it('should snap to endpoint of a line', () => {
    const snap = new SnapSystem();
    snap.enabled = true;
    snap.midpoint = false;
    snap.endpoint = true;

    const l = new LineEntity(new Vec2(0, 0), new Vec2(10, 10));
    const tf = new Transform();
    
    const best = snap.findSnap(new Vec2(0.5, 0), [l], tf);
    
    expect(best).not.toBeNull();
    expect(best.type).toBe('endpoint');
    expect(best.point.x).toBeCloseTo(0);
    expect(best.point.y).toBeCloseTo(0);
  });

  it('should snap to center of a circle', () => {
    const snap = new SnapSystem();
    snap.enabled = true;
    snap.center = true;

    const c = new CircleEntity(new Vec2(5, 5), 10);
    const tf = new Transform();
    
    const best = snap.findSnap(new Vec2(4.5, 5), [c], tf);
    
    expect(best).not.toBeNull();
    expect(best.type).toBe('center');
    expect(best.point.x).toBeCloseTo(5);
    expect(best.point.y).toBeCloseTo(5);
  });
});

describe('SectionLineEntity and Broken Line Segment Features', () => {
  it('should construct SectionLineEntity with default and custom break properties', () => {
    const p1 = new Vec2(0, 0);
    const p2 = new Vec2(10000, 0);
    const sec = new SectionLineEntity(p1, p2, 'A', 'A-301', 'forward');

    expect(sec.brokenLine).toBe(false);
    expect(sec.endSegmentLength).toBe(2000);
    expect(sec.startSegmentLength).toBeNull();
    expect(sec.sectionLetter).toBe('A');
    expect(sec.sheetNumber).toBe('A-301');
    expect(sec.direction).toBe('forward');
  });

  it('should serialize and deserialize SectionLineEntity with brokenLine and fixed end distances', () => {
    const p1 = new Vec2(1000, 2000);
    const p2 = new Vec2(9000, 2000);
    const sec = new SectionLineEntity(p1, p2, 'B', 'A-302', 'backward');
    sec.brokenLine = true;
    sec.endSegmentLength = 1800;
    sec.startSegmentLength = 1500;
    sec.headPlacement = 'both';

    const serialized = sec.serialize();
    expect(serialized.type).toBe('SECTION_LINE');
    expect(serialized.brokenLine).toBe(true);
    expect(serialized.endSegmentLength).toBe(1800);
    expect(serialized.startSegmentLength).toBe(1500);
    expect(serialized.sectionLetter).toBe('B');
    expect(serialized.sheetNumber).toBe('A-302');

    const deserialized = SectionLineEntity.deserialize(serialized);
    expect(deserialized.brokenLine).toBe(true);
    expect(deserialized.endSegmentLength).toBe(1800);
    expect(deserialized.startSegmentLength).toBe(1500);
    expect(deserialized.sectionLetter).toBe('B');
    expect(deserialized.sheetNumber).toBe('A-302');
    expect(deserialized.direction).toBe('backward');
    expect(deserialized.p1.x).toBe(1000);
    expect(deserialized.p2.x).toBe(9000);
  });

  it('should clone SectionLineEntity with all broken line properties preserved', () => {
    const sec = new SectionLineEntity(new Vec2(0, 0), new Vec2(8000, 0), 'C', 'A-401');
    sec.brokenLine = true;
    sec.endSegmentLength = 2200;
    sec.startSegmentLength = 2200;

    const cloned = sec.clone();
    expect(cloned.brokenLine).toBe(true);
    expect(cloned.endSegmentLength).toBe(2200);
    expect(cloned.startSegmentLength).toBe(2200);
    expect(cloned.sectionLetter).toBe('C');
    expect(cloned.sheetNumber).toBe('A-401');
    expect(cloned.p1).not.toBe(sec.p1);
    expect(cloned.p1.x).toBe(0);
    expect(cloned.p2.x).toBe(8000);
  });

  it('should provide interactive stretch grips for segment ends when brokenLine is true', () => {
    const sec = new SectionLineEntity(new Vec2(0, 0), new Vec2(10000, 0));
    sec.brokenLine = true;
    sec.endSegmentLength = 2000;

    const grips = sec.getGrips();
    expect(grips.some(g => g.id === 'p1')).toBe(true);
    expect(grips.some(g => g.id === 'p2')).toBe(true);
    expect(grips.some(g => g.id === 'toggle_break')).toBe(true);
    expect(grips.some(g => g.id === 'seg1')).toBe(true);
    expect(grips.some(g => g.id === 'seg2')).toBe(true);

    // Test toggle_break action grip
    sec.executeActionGrip('toggle_break');
    expect(sec.brokenLine).toBe(false);
    expect(sec.getGrips().some(g => g.id === 'seg1')).toBe(false);

    sec.executeActionGrip('toggle_break');
    expect(sec.brokenLine).toBe(true);
  });

  it('should accurately hit-test broken section line segments and middle gap', () => {
    const sec = new SectionLineEntity(new Vec2(0, 0), new Vec2(10000, 0));
    sec.brokenLine = true;
    sec.endSegmentLength = 2000;
    sec.startSegmentLength = 2000;

    // Hit test near start head
    expect(sec.hitTest(new Vec2(10, 0), 15)).toBe(true);
    // Hit test along start segment (e.g. at x = 1000)
    expect(sec.hitTest(new Vec2(1000, 0), 15)).toBe(true);
    // Hit test along end segment (e.g. at x = 9000)
    expect(sec.hitTest(new Vec2(9000, 0), 15)).toBe(true);
    // In middle break gap (e.g. at x = 5000), line is broken so it should not hit
    expect(sec.hitTest(new Vec2(5000, 0), 15)).toBe(false);
  });
});

describe('DimensionEntity Paper Space and Hit Testing', () => {
  it('should include dimension line offset and text bounds in getBounds()', () => {
    const p1 = new Vec2(15, 15);
    const p2 = new Vec2(282, 15);
    const dim = new DimensionEntity('linear', p1, p2, 10);
    dim.textHeight = 2.5;

    const bounds = dim.getBounds();
    expect(bounds.min.x).toBeLessThanOrEqual(15);
    expect(bounds.max.x).toBeGreaterThanOrEqual(282);
    // Dimension line is offset by 10 above or below, plus text height padding
    expect(bounds.min.y).toBeLessThan(15);
    expect(bounds.max.y).toBeGreaterThan(25);
  });

  it('should hit-test both dimension line and dimension text position', () => {
    const p1 = new Vec2(20, 50);
    const p2 = new Vec2(200, 50);
    // Offset +20
    const dim = new DimensionEntity('aligned', p1, p2, 20);
    dim.textHeight = 2.5;

    // Normal to (200-20, 0) is (0, 1) or (0, -1) depending on convention
    // Midpoint is at x = 110. Offset line is at y = 50 + offset or 50 - offset
    // Check hit near definition points
    expect(dim.hitTest(new Vec2(20, 50), 5)).toBe(true);
    expect(dim.hitTest(new Vec2(200, 50), 5)).toBe(true);

    // Far point should not hit
    expect(dim.hitTest(new Vec2(110, 500), 5)).toBe(false);
  });

  it('should render at 1:1 true paper mm scale when isPaperSpace is active', () => {
    const p1 = new Vec2(15, 15);
    const p2 = new Vec2(282, 15);
    const dim = new DimensionEntity('linear', p1, p2, 10);
    dim.textHeight = 2.5;

    const mockCtx = {
      save: () => {},
      restore: () => {},
      beginPath: () => {},
      stroke: () => {},
      fill: () => {},
      moveTo: () => {},
      lineTo: () => {},
      fillText: () => {},
      measureText: () => ({ width: 12 }),
      setLineDash: () => {},
      font: '',
      lineWidth: 1,
      strokeStyle: '',
      fillStyle: '',
      textAlign: '',
      textBaseline: ''
    };

    // Paper space transform with scale = 2, globalDimScale = 100
    const paperTf = {
      scale: 2,
      isPaperSpace: true,
      globalDimScale: 100,
      worldToScreen: (p) => new Vec2(p.x * 2, p.y * 2)
    };

    dim.draw(mockCtx, paperTf);

    // In paper space, font should be 2.5mm * 2 = 5px, NOT blown up by 100x (500px)
    expect(mockCtx.font).toContain('5px');
    expect(mockCtx.font).not.toContain('500px');
  });
});

describe('Revit-Style Parametric Wall System', () => {
  it('should initialize with default BIM constraints and centerline location line', () => {
    const wall = new ParametricWallEntity(new Vec2(0, 0), new Vec2(5000, 0), 200, 2800);
    expect(wall.locationLine).toBe('wall_centerline');
    expect(wall.isFlipped).toBe(false);
    expect(wall.baseConstraint).toBe('Level 1');
    expect(wall.topConstraint).toBe('Unconnected');
    expect(wall.unconnectedHeight).toBe(2800);
    expect(wall.baseOffset).toBe(0);
    expect(wall.topOffset).toBe(0);
    expect(wall.roomBounding).toBe(true);
    expect(wall.structuralUsage).toBe('non_bearing');
    expect(wall.thickness).toBe(200);
    expect(wall.getLocationLineOffset()).toBe(0);
  });

  it('should calculate location line offsets accurately for finish and core faces', () => {
    const layers = [
      { name: 'Brick', thickness: 110, type: 'finish' },
      { name: 'Air Gap', thickness: 50, type: 'thermal' },
      { name: 'Block', thickness: 100, type: 'structural' }
    ];
    const wall = new ParametricWallEntity(new Vec2(0, 0), new Vec2(5000, 0), layers, 3000);
    expect(wall.thickness).toBe(260);

    // Wall Centerline -> offset 0
    wall.locationLine = 'wall_centerline';
    expect(wall.getLocationLineOffset()).toBe(0);

    // Finish Face Exterior -> offset -130 (half thickness)
    wall.locationLine = 'finish_face_exterior';
    expect(wall.getLocationLineOffset()).toBeCloseTo(-130);

    // Finish Face Interior -> offset +130
    wall.locationLine = 'finish_face_interior';
    expect(wall.getLocationLineOffset()).toBeCloseTo(130);

    // Flip wall -> exterior / interior offsets reverse
    wall.flipOrientation();
    expect(wall.isFlipped).toBe(true);
    expect(wall.getLocationLineOffset()).toBeCloseTo(-130); // when flipped, finishFaceInterior becomes -130
  });

  it('should provide Revit action_flip grip and toggle isFlipped via executeActionGrip', () => {
    const wall = new ParametricWallEntity(new Vec2(0, 0), new Vec2(4000, 0), 200, 2700);
    const grips = wall.getGrips();
    const flipGrip = grips.find(g => g.i === 'action_flip' || g.actionId === 'action_flip');
    expect(flipGrip).toBeDefined();
    expect(flipGrip.shape).toBe('flip_arrows');

    expect(wall.isFlipped).toBe(false);
    wall.executeActionGrip('action_flip');
    expect(wall.isFlipped).toBe(true);
    wall.executeActionGrip('action_flip');
    expect(wall.isFlipped).toBe(false);
  });

  it('should serialize and deserialize Revit BIM properties and locationLine', () => {
    const wall = new ParametricWallEntity(new Vec2(100, 200), new Vec2(600, 200), 250, 3200);
    wall.locationLine = 'finish_face_exterior';
    wall.isFlipped = true;
    wall.baseConstraint = 'Level 2';
    wall.topConstraint = 'Level 3';
    wall.baseOffset = 150;
    wall.topOffset = -50;
    wall.unconnectedHeight = 3500;
    wall.roomBounding = false;
    wall.structuralUsage = 'bearing';

    const data = wall.serialize();
    expect(data.locationLine).toBe('finish_face_exterior');
    expect(data.isFlipped).toBe(true);
    expect(data.baseConstraint).toBe('Level 2');
    expect(data.topConstraint).toBe('Level 3');
    expect(data.baseOffset).toBe(150);
    expect(data.topOffset).toBe(-50);
    expect(data.unconnectedHeight).toBe(3500);
    expect(data.roomBounding).toBe(false);
    expect(data.structuralUsage).toBe('bearing');

    const restored = ParametricWallEntity.deserialize(data);
    expect(restored.locationLine).toBe('finish_face_exterior');
    expect(restored.isFlipped).toBe(true);
    expect(restored.baseConstraint).toBe('Level 2');
    expect(restored.topConstraint).toBe('Level 3');
    expect(restored.baseOffset).toBe(150);
    expect(restored.topOffset).toBe(-50);
    expect(restored.unconnectedHeight).toBe(3500);
    expect(restored.roomBounding).toBe(false);
    expect(restored.structuralUsage).toBe('bearing');
  });
});

describe('Smart Polar Tracking & Wall Alignment Engine', () => {
  it('should snap to standard orthogonal and 45 degree polar rays', () => {
    // Simulated mock app context for applyPolar
    const mockApp = {
      polarMode: true,
      currentTool: 'wall',
      appSettings: { polarIncrement: 45 },
      transform: { scale: 1.0 },
      entities: [],
      isEntityInCurrentWorkspace: () => true
    };

    // Test horizontal right (approx 2 deg off 0)
    const refPt = new Vec2(100, 100);
    const drawPt1 = new Vec2(100 + 1000 * Math.cos(2 * Math.PI / 180), 100 + 1000 * Math.sin(2 * Math.PI / 180));
    const res1 = CADAppPolarHelper(mockApp, drawPt1, refPt);

    expect(res1.isSnapped).toBe(true);
    expect(res1.angleDeg).toBe(0);
    expect(res1.point.y).toBeCloseTo(100);

    // Test 45 deg (approx 44 deg)
    const drawPt45 = new Vec2(100 + 1000 * Math.cos(44 * Math.PI / 180), 100 + 1000 * Math.sin(44 * Math.PI / 180));
    const res45 = CADAppPolarHelper(mockApp, drawPt45, refPt);

    expect(res45.isSnapped).toBe(true);
    expect(res45.angleDeg).toBe(45);
  });

  it('should harvest parallel and perpendicular angles from existing walls', () => {
    const angledWall = new ParametricWallEntity(new Vec2(0, 0), new Vec2(1000, 577.35), 200); // 30 deg wall
    const mockApp = {
      polarMode: false,
      currentTool: 'wall',
      appSettings: { polarIncrement: 45 },
      transform: { scale: 1.0 },
      entities: [angledWall],
      isEntityInCurrentWorkspace: () => true
    };

    const refPt = new Vec2(2000, 2000);
    // Move cursor near 31 deg (near 30 deg wall)
    const drawPtParallel = new Vec2(2000 + 1000 * Math.cos(31 * Math.PI / 180), 2000 + 1000 * Math.sin(31 * Math.PI / 180));
    const resParallel = CADAppPolarHelper(mockApp, drawPtParallel, refPt);

    expect(resParallel.isSnapped).toBe(true);
    expect(resParallel.type).toBe('wall_parallel');
    expect(resParallel.angleDeg).toBeCloseTo(30, 0);
    expect(resParallel.label).toContain('Parallel');

    // Move cursor near 121 deg (perpendicular to 30 deg wall -> 120 deg)
    const drawPtPerp = new Vec2(2000 + 1000 * Math.cos(121 * Math.PI / 180), 2000 + 1000 * Math.sin(121 * Math.PI / 180));
    const resPerp = CADAppPolarHelper(mockApp, drawPtPerp, refPt);

    expect(resPerp.isSnapped).toBe(true);
    expect(resPerp.type).toBe('wall_perpendicular');
    expect(resPerp.angleDeg).toBeCloseTo(120, 0);
    expect(resPerp.label).toContain('Perpendicular');
  });

  it('should perform O-Track orthogonal alignment with existing wall endpoints', () => {
    const existingWall = new ParametricWallEntity(new Vec2(5000, 0), new Vec2(5000, 4000), 200);
    const mockApp = {
      polarMode: false,
      currentTool: 'wall',
      appSettings: { polarIncrement: 45 },
      transform: { scale: 1.0 },
      entities: [existingWall],
      isEntityInCurrentWorkspace: () => true
    };

    const refPt = new Vec2(1000, 4000);
    // Drafting horizontally right toward x=5000 (y=4000)
    const drawPtNearAlign = new Vec2(4985, 4005);
    const resAlign = CADAppPolarHelper(mockApp, drawPtNearAlign, refPt);

    expect(resAlign.isSnapped).toBe(true);
    expect(resAlign.point.x).toBe(5000);
    expect(resAlign.point.y).toBe(4000);
    expect(resAlign.alignInfo).toBeDefined();
    expect(resAlign.alignInfo.targetEndpoint.x).toBe(5000);
    expect(resAlign.alignInfo.targetEndpoint.y).toBe(4000);
    expect(resAlign.label).toContain('Align: Wall Endpoint');
  });
});

describe('Multilayer Wall Core-to-Core Connection Engine', () => {
  it('should correctly classify core and non-core/finish layers', () => {
    expect(isCoreLayer({ type: 'structural', name: 'Core' })).toBe(true);
    expect(isCoreLayer({ type: 'structural', name: 'Concrete Block' })).toBe(true);
    expect(isCoreLayer({ name: 'Stud' })).toBe(true);
    expect(isCoreLayer({ type: 'finish', name: 'Plaster' })).toBe(false);
    expect(isCoreLayer({ type: 'airgap', name: 'Air Gap' })).toBe(false);
    expect(isCoreLayer({ name: 'Brick Finish' })).toBe(false);
  });

  it('should calculate accurate core offset range and core thickness', () => {
    const layers = [
      { name: 'Exterior Finish', type: 'finish', thickness: 20 },
      { name: 'Core Concrete', type: 'structural', thickness: 160 },
      { name: 'Interior Plaster', type: 'finish', thickness: 20 }
    ];
    const wall = new ParametricWallEntity(new Vec2(0, 0), new Vec2(4000, 0), layers, 2800);
    expect(wall.thickness).toBe(200);
    expect(wall.getCoreThickness()).toBe(160);
    
    const coreRange = wall.getCoreRange();
    expect(coreRange.max).toBe(80);
    expect(coreRange.min).toBe(-80);
  });

  it('should connect core layers and draw without errors at multi-layer T-junctions', () => {
    const horizontalLayers = [
      { name: 'Ext Finish', type: 'finish', thickness: 25, color: '#ecf0f1', pattern: 'none' },
      { name: 'Structural Core', type: 'structural', thickness: 150, color: '#607d8b', pattern: 'ansi31' },
      { name: 'Int Finish', type: 'finish', thickness: 25, color: '#ecf0f1', pattern: 'none' }
    ];
    const verticalLayers = [
      { name: 'Left Plaster', type: 'finish', thickness: 15, color: '#ecf0f1', pattern: 'none' },
      { name: 'Stud Core', type: 'structural', thickness: 100, color: '#f1c40f', pattern: 'ansi31' },
      { name: 'Right Plaster', type: 'finish', thickness: 15, color: '#ecf0f1', pattern: 'none' }
    ];

    // Through-wall along X axis
    const w1 = new ParametricWallEntity(new Vec2(0, 2000), new Vec2(4000, 2000), horizontalLayers, 2800);
    // Abutting wall along Y axis meeting w1 at (2000, 2000)
    const w2 = new ParametricWallEntity(new Vec2(2000, 0), new Vec2(2000, 2000), verticalLayers, 2800);

    const mockCtx = {
      save: () => {},
      restore: () => {},
      beginPath: () => {},
      closePath: () => {},
      moveTo: () => {},
      lineTo: () => {},
      stroke: () => {},
      fill: () => {},
      setLineDash: () => {},
      clip: () => {},
      translate: () => {},
      rotate: () => {},
      strokeStyle: '#000000',
      fillStyle: '#000000',
      lineWidth: 1,
      globalAlpha: 1
    };

    const mockTf = new Transform();
    mockTf.scale = 1.0;
    mockTf.offset = new Vec2(0, 0);

    let strokeCount = 0;
    mockCtx.stroke = () => { strokeCount++; };

    // Render both walls in cores, finishes, and strokes passes
    expect(() => {
      w1.draw(mockCtx, mockTf, [w1, w2], 'cores');
      w1.draw(mockCtx, mockTf, [w1, w2], 'finishes');
      w1.draw(mockCtx, mockTf, [w1, w2], 'strokes');
      
      w2.draw(mockCtx, mockTf, [w1, w2], 'cores');
      w2.draw(mockCtx, mockTf, [w1, w2], 'finishes');
      w2.draw(mockCtx, mockTf, [w1, w2], 'strokes');
    }).not.toThrow();

    // Verify stroke lines (outer outlines + internal core divider lines + end-caps) were drawn
    expect(strokeCount).toBeGreaterThan(0);
  });

  it('should cleanly miter corner wall joints without gaps at outer and inner corners', () => {
    const w1 = new ParametricWallEntity(new Vec2(0, 500), new Vec2(500, 500), 200);
    const w2 = new ParametricWallEntity(new Vec2(500, 500), new Vec2(500, 0), 200);
    w1.id = 'w1';
    w2.id = 'w2';
    const walls = [w1, w2];

    const drawnPolys = [];
    const mockCtx = {
      save: () => {},
      restore: () => {},
      beginPath: () => {
        mockCtx.currentPath = [];
        drawnPolys.push(mockCtx.currentPath);
      },
      closePath: () => {},
      moveTo: (x, y) => { mockCtx.currentPath.push({ x: Math.round(x), y: Math.round(y) }); },
      lineTo: (x, y) => { mockCtx.currentPath.push({ x: Math.round(x), y: Math.round(y) }); },
      stroke: () => {},
      fill: () => {},
      setLineDash: () => {},
      clip: () => {}
    };

    const mockTf = {
      scale: 1,
      worldToScreen: (p) => ({ x: p.x, y: p.y })
    };

    // Draw in solid display mode
    w1.draw(mockCtx, mockTf, walls, 'all');
    w2.draw(mockCtx, mockTf, walls, 'all');

    // Verify both walls generated a solid fill polygon reaching (600, 600) and (400, 400)
    const w1Fill = drawnPolys[0];
    const w2Fill = drawnPolys[2];

    const hasPoint = (poly, x, y) => poly.some(p => Math.abs(p.x - x) <= 1 && Math.abs(p.y - y) <= 1);

    expect(hasPoint(w1Fill, 600, 600)).toBe(true);
    expect(hasPoint(w1Fill, 400, 400)).toBe(true);
    expect(hasPoint(w2Fill, 600, 600)).toBe(true);
    expect(hasPoint(w2Fill, 400, 400)).toBe(true);

    // Verify getMiterCorners includes both inner and outer miter points
    const w1MiterCorners = w1.getMiterCorners(walls);
    expect(w1MiterCorners.some(p => Math.abs(p.x - 600) <= 1 && Math.abs(p.y - 600) <= 1)).toBe(true);
    expect(w1MiterCorners.some(p => Math.abs(p.x - 400) <= 1 && Math.abs(p.y - 400) <= 1)).toBe(true);
  });
});

function CADAppPolarHelper(app, drawPt, refPt) {
  const isWallTool = (app.currentTool === 'wall' || (typeof app.currentTool === 'string' && app.currentTool.startsWith('wall_')));
  if ((!app.polarMode && !isWallTool) || !refPt) return { point: drawPt, isSnapped: false };
  
  const dx = drawPt.x - refPt.x;
  const dy = drawPt.y - refPt.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 1e-4) return { point: drawPt, isSnapped: false };

  let angle = Math.atan2(dy, dx) * 180 / Math.PI;
  if (angle < 0) angle += 360;

  const inc = app.appSettings?.polarIncrement || 45;
  const candidateAngles = [];
  
  for (let a = 0; a <= 360; a += inc) {
    const aNorm = ((a % 360) + 360) % 360;
    let label = `${aNorm}°`;
    if (aNorm === 90 || aNorm === 270) label = `Vertical / Perpendicular (${aNorm}°)`;
    else if (aNorm === 0 || aNorm === 180) label = `Horizontal (${aNorm}°)`;
    
    candidateAngles.push({
      angle: aNorm,
      type: 'preset',
      label: label,
      priority: (aNorm % 90 === 0) ? 1 : 2
    });
  }

  const scale = app.transform?.scale || 1.0;
  const existingWalls = (app.entities || []).filter(e => 
    e && (e.type === 'WALL' || e.isWall) && 
    e.p1 && e.p2 && 
    app.isEntityInCurrentWorkspace(e) &&
    e.p1.dist(e.p2) > 10
  );

  for (const w of existingWalls) {
    const wdx = w.p2.x - w.p1.x;
    const wdy = w.p2.y - w.p1.y;
    const wLen = Math.hypot(wdx, wdy);
    if (wLen < 1e-3) continue;

    let wAng = Math.atan2(wdy, wdx) * 180 / Math.PI;
    if (wAng < 0) wAng += 360;

    const isOrthogonal = (Math.abs(wAng % 90) < 0.1 || Math.abs((wAng % 90) - 90) < 0.1);
    
    const angParallel1 = Math.round(wAng * 100) / 100;
    const angParallel2 = Math.round(((wAng + 180) % 360) * 100) / 100;
    const angPerp1 = Math.round(((wAng + 90) % 360) * 100) / 100;
    const angPerp2 = Math.round(((wAng + 270) % 360) * 100) / 100;

    candidateAngles.push({
      angle: angParallel1,
      type: 'wall_parallel',
      label: `// Parallel to Wall (${angParallel1.toFixed(1)}°)`,
      refEntity: w,
      priority: isOrthogonal ? 3 : 1
    });
    candidateAngles.push({
      angle: angParallel2,
      type: 'wall_parallel',
      label: `// Parallel to Wall (${angParallel2.toFixed(1)}°)`,
      refEntity: w,
      priority: isOrthogonal ? 3 : 1
    });
    candidateAngles.push({
      angle: angPerp1,
      type: 'wall_perpendicular',
      label: `⟂ Perpendicular to Wall (${angPerp1.toFixed(1)}°)`,
      refEntity: w,
      priority: isOrthogonal ? 3 : 1
    });
    candidateAngles.push({
      angle: angPerp2,
      type: 'wall_perpendicular',
      label: `⟂ Perpendicular to Wall (${angPerp2.toFixed(1)}°)`,
      refEntity: w,
      priority: isOrthogonal ? 3 : 1
    });
  }

  const SNAP_TOLERANCE_DEG = 5.0;
  let bestCandidate = null;
  let minDiff = Infinity;

  for (const cand of candidateAngles) {
    let diff = Math.abs(angle - cand.angle);
    if (diff > 180) diff = 360 - diff;
    if (diff <= SNAP_TOLERANCE_DEG) {
      if (diff < minDiff - 0.2 || (Math.abs(diff - minDiff) <= 0.2 && (bestCandidate ? cand.priority < bestCandidate.priority : true))) {
        minDiff = diff;
        bestCandidate = cand;
      }
    }
  }

  if (bestCandidate) {
    const closestAngle = bestCandidate.angle;
    const rad = closestAngle * Math.PI / 180;
    let px = refPt.x + dist * Math.cos(rad);
    let py = refPt.y + dist * Math.sin(rad);

    if (Math.abs(closestAngle) < 1e-4 || Math.abs(closestAngle - 360) < 1e-4) {
      py = refPt.y;
    } else if (Math.abs(closestAngle - 90) < 1e-4) {
      px = refPt.x;
    } else if (Math.abs(closestAngle - 180) < 1e-4) {
      py = refPt.y;
    } else if (Math.abs(closestAngle - 270) < 1e-4) {
      px = refPt.x;
    }

    let snappedPt = new Vec2(px, py);
    let currentDist = dist;
    let label = bestCandidate.label;
    let alignInfo = null;

    const isOrthogonalRay = (
      Math.abs(closestAngle) < 1e-4 || 
      Math.abs(closestAngle - 90) < 1e-4 || 
      Math.abs(closestAngle - 180) < 1e-4 || 
      Math.abs(closestAngle - 270) < 1e-4
    );

    if (isOrthogonalRay) {
      const alignToleranceWorld = Math.max(12 / scale, 60);
      let bestAlignDist = Infinity;
      let bestEndpointDist = Infinity;
      let alignSnapPoint = null;
      let alignTargetEndpoint = null;
      let alignType = null;

      for (const w of existingWalls) {
        const endpoints = [w.p1, w.p2];
        for (const ep of endpoints) {
          if (!ep || ep.dist(refPt) < 1) continue;

          if (Math.abs(closestAngle) < 1e-4 || Math.abs(closestAngle - 180) < 1e-4) {
            const dxAlign = Math.abs(drawPt.x - ep.x);
            const sign = (Math.abs(closestAngle) < 1e-4) ? 1 : -1;
            const projectedDist = (ep.x - refPt.x) * sign;
            if (dxAlign <= alignToleranceWorld && projectedDist > 10) {
              const epDist = drawPt.dist(ep);
              if (dxAlign < bestAlignDist - 1 || (Math.abs(dxAlign - bestAlignDist) <= 1 && epDist < bestEndpointDist)) {
                bestAlignDist = dxAlign;
                bestEndpointDist = epDist;
                alignSnapPoint = new Vec2(ep.x, refPt.y);
                alignTargetEndpoint = ep.clone();
                alignType = 'horizontal';
              }
            }
          } else if (Math.abs(closestAngle - 90) < 1e-4 || Math.abs(closestAngle - 270) < 1e-4) {
            const dyAlign = Math.abs(drawPt.y - ep.y);
            const sign = (Math.abs(closestAngle - 90) < 1e-4) ? 1 : -1;
            const projectedDist = (ep.y - refPt.y) * sign;
            if (dyAlign <= alignToleranceWorld && projectedDist > 10) {
              const epDist = drawPt.dist(ep);
              if (dyAlign < bestAlignDist - 1 || (Math.abs(dyAlign - bestAlignDist) <= 1 && epDist < bestEndpointDist)) {
                bestAlignDist = dyAlign;
                bestEndpointDist = epDist;
                alignSnapPoint = new Vec2(refPt.x, ep.y);
                alignTargetEndpoint = ep.clone();
                alignType = 'vertical';
              }
            }
          }
        }
      }

      if (alignSnapPoint && alignTargetEndpoint) {
        snappedPt = alignSnapPoint;
        currentDist = refPt.dist(snappedPt);
        label = `Align: Wall Endpoint (${currentDist.toFixed(1)} mm < ${closestAngle.toFixed(0)}°)`;
        alignInfo = {
          targetEndpoint: alignTargetEndpoint,
          snapPoint: alignSnapPoint,
          alignType: alignType
        };
      }
    }

    return {
      point: snappedPt,
      isSnapped: true,
      angleDeg: closestAngle,
      rad,
      dist: currentDist,
      label,
      type: bestCandidate.type,
      refEntity: bestCandidate.refEntity || null,
      alignInfo: alignInfo,
      origin: refPt
    };
  }

  return { point: drawPt, isSnapped: false };
}

describe('InsertEntity Cache Invalidation & Block Revision Reactivity', () => {
  it('should recalculate transformed entities when block._rev changes', () => {
    const l1 = new LineEntity(new Vec2(0, 0), new Vec2(100, 0));
    const block = new BlockEntity('TestChair', [l1], new Vec2(0, 0));
    block._rev = 1;

    const insert = new InsertEntity('TestChair', new Vec2(50, 50));
    const transformed1 = insert.getTransformedEntities(block);
    expect(transformed1).toHaveLength(1);
    expect(transformed1[0].p2.x).toBeCloseTo(150);

    // Update block definition: add a second line and bump revision
    const l2 = new LineEntity(new Vec2(0, 0), new Vec2(0, 100));
    block.entities.push(l2);
    block._rev = 2;

    // Transformed entities should immediately update to 2 entities without stale cache
    const transformed2 = insert.getTransformedEntities(block);
    expect(transformed2).toHaveLength(2);
    expect(transformed2[1].p2.y).toBeCloseTo(150);
  });

  it('should clear cached transformed entities and bounds on invalidateCache()', () => {
    const l1 = new LineEntity(new Vec2(0, 0), new Vec2(50, 50));
    const block = new BlockEntity('TestDesk', [l1], new Vec2(0, 0));
    block._rev = 1;

    const insert = new InsertEntity('TestDesk', new Vec2(10, 10));
    const transformed1 = insert.getTransformedEntities(block);
    expect(transformed1).toHaveLength(1);
    expect(insert._cachedTransformed).not.toBeNull();

    insert.invalidateCache();
    expect(insert._cachedTransformed).toBeNull();
    expect(insert._cachedTransformedKey).toBeNull();
    expect(insert._cachedBounds).toBeNull();
    expect(insert._cachedBoundsKey).toBeNull();
  });
});

describe('InsertEntity Ghost / Hidden Line Preview on Copy/Move', () => {
  it('should render child entities with dashed lines [4, 4] and stroke wipeout boundary without solid fill in ghost preview', () => {
    const l1 = new LineEntity(new Vec2(0, 0), new Vec2(100, 0));
    const wipeout = new WipeoutEntity([
      new Vec2(0, 0),
      new Vec2(100, 0),
      new Vec2(100, 100),
      new Vec2(0, 100)
    ]);
    const block = new BlockEntity('TestSofa', [wipeout, l1], new Vec2(0, 0));

    const insert = new InsertEntity('TestSofa', new Vec2(20, 30));

    let lineDash = [];
    let fillCalled = false;
    let strokeCount = 0;

    const mockCtx = {
      save: () => {},
      restore: () => {},
      beginPath: () => {},
      closePath: () => {},
      moveTo: () => {},
      lineTo: () => {},
      stroke: () => { strokeCount++; },
      fill: () => { fillCalled = true; },
      setLineDash: (d) => { lineDash = d; },
      getLineDash: () => lineDash,
      strokeStyle: '',
      fillStyle: '',
      lineWidth: 1
    };

    const tf = {
      scale: 1,
      worldToScreen: (p) => new Vec2(p.x, p.y),
      worldToScreenX: (x) => x,
      worldToScreenY: (y) => y
    };

    // Draw in ghost preview mode with colorOverride (e.g. copying/moving)
    insert.draw(mockCtx, tf, block, 'rgba(56, 189, 248, 0.75)');

    // 1. Dash pattern must be set to [4, 4]
    expect(lineDash).toEqual([4, 4]);

    // 2. Stroke must be called for both the wipeout contour and the line
    expect(strokeCount).toBeGreaterThanOrEqual(2);

    // 3. Wipeout must NOT fill opaque canvas background during copy preview
    expect(fillCalled).toBe(false);
  });

  it('should stroke dashed bounding box fallback if block has no drawable child entities in view', () => {
    const block = new BlockEntity('EmptyBlock', [], new Vec2(0, 0));
    const insert = new InsertEntity('EmptyBlock', new Vec2(10, 10));

    let strokeCalled = false;
    let lineDash = [];
    const mockCtx = {
      save: () => {},
      restore: () => {},
      beginPath: () => {},
      closePath: () => {},
      moveTo: () => {},
      lineTo: () => {},
      stroke: () => { strokeCalled = true; },
      fill: () => {},
      setLineDash: (d) => { lineDash = d; },
      getLineDash: () => lineDash,
      strokeStyle: '',
      fillStyle: '',
      lineWidth: 1
    };

    const tf = {
      scale: 1,
      worldToScreen: (p) => new Vec2(p.x, p.y),
      worldToScreenX: (x) => x,
      worldToScreenY: (y) => y
    };

    insert.draw(mockCtx, tf, block, 'rgba(56, 189, 248, 0.75)');
    expect(lineDash).toEqual([4, 4]);
    expect(strokeCalled).toBe(true);
  });

  it('correctly scales world dimensions (textHeight >= 20) inside a layout viewport', () => {
    const dim = new DimensionEntity('linear', new Vec2(0, 0), new Vec2(1000, 0), 150);
    dim.textHeight = 150; // 150mm world height (e.g. from DWG)
    dim.annotative = true;

    let appliedFont = '';
    const mockCtx = {
      save: () => {},
      restore: () => {},
      beginPath: () => {},
      moveTo: () => {},
      lineTo: () => {},
      stroke: () => {},
      setLineDash: () => {},
      fillText: () => {},
      set font(val) { appliedFont = val; },
      get font() { return appliedFont; },
      measureText: () => ({ width: 50 })
    };

    // Viewport transform at 1:100 scale on paper sheet (screenScale = 2, viewportScale = 0.01)
    const vpTf = {
      scale: 2 * 0.01, // 0.02
      viewportScale: 0.01,
      isViewport: true,
      worldToScreen: (p) => new Vec2(p.x * 0.02, p.y * 0.02)
    };

    dim.draw(mockCtx, vpTf);

    // Font size should be 150 * 0.02 = 3px, NOT 150 * 2 = 300px!
    const match = appliedFont.match(/(\d+(?:\.\d+)?)px/);
    expect(match).not.toBeNull();
    const fontSize = parseFloat(match[1]);
    expect(fontSize).toBeCloseTo(3, 0.1);
  });
});


