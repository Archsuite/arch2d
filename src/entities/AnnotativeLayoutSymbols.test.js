import { describe, it, expect } from 'vitest';
import { Vec2 } from '../math/Vec2.js';
import {
  getAnnotativeScaleFactor,
  CalloutTargetEntity,
  SectionLineEntity,
  ElevationTargetEntity,
  ElevationMarkerEntity,
  InteriorElevationTargetEntity,
  ParametricOpeningEntity,
  FloorLevelTagEntity,
  CeilingLevelTagEntity,
  RevisionCloudEntity,
  BreakSymbolEntity
} from './Geometry.js';

describe('Annotative Callout, Section, and Elevation Layout Scaling', () => {
  describe('1. getAnnotativeScaleFactor behavior across spaces', () => {
    it('should return 1.0 in direct paper space PDF export', () => {
      const pdfTf = { isPaperSpace: true, isViewport: false, isPdf: true, scale: 1.0 };
      expect(getAnnotativeScaleFactor(pdfTf, 75)).toBe(1.0);
    });

    it('should return sheet zoom in layout paper viewport on canvas', () => {
      const sheetZoom = 1.8;
      const vpScale = 0.01; // 1:100 viewport
      const canvasVpTf = {
        scale: sheetZoom * vpScale,
        viewportScale: vpScale,
        isViewport: true,
        isPaperSpaceViewport: true
      };
      // (scale / viewportScale) should equal sheetZoom exactly
      expect(getAnnotativeScaleFactor(canvasVpTf, 75)).toBeCloseTo(sheetZoom);
    });

    it('should return 1.0 in PDF vector export inside a viewport', () => {
      const vpScale = 0.02; // 1:50 viewport
      const pdfVpTf = {
        scale: vpScale,
        viewportScale: vpScale,
        isViewport: true,
        isPaperSpaceViewport: true
      };
      // In PDF, scale / viewportScale = 1.0
      expect(getAnnotativeScaleFactor(pdfVpTf, 75)).toBeCloseTo(1.0);
    });

    it('should return modelScale * zoom in Model Space', () => {
      const modelZoom = 0.5;
      const modelTf = { scale: modelZoom };
      expect(getAnnotativeScaleFactor(modelTf, 75)).toBeCloseTo(75 * modelZoom);
    });
  });

  describe('2. Callout Target Entity Annotative Size', () => {
    it('should compute constant physical radius in Layout Viewports at any scale', () => {
      const callout = new CalloutTargetEntity(new Vec2(0, 0), new Vec2(1000, 1000), new Vec2(1200, 1200), '1', 'A-501');
      expect(callout.paperRadius).toBe(4.0);

      const sheetZoom = 2.0;

      // Test at 1:100 scale
      const tf100 = { scale: sheetZoom * 0.01, viewportScale: 0.01, isViewport: true };
      const sFact100 = getAnnotativeScaleFactor(tf100, 75);
      const r100 = Math.max(3, callout.paperRadius * sFact100);
      expect(r100).toBeCloseTo(4.0 * sheetZoom);

      // Test at 1:50 scale
      const tf50 = { scale: sheetZoom * 0.02, viewportScale: 0.02, isViewport: true };
      const sFact50 = getAnnotativeScaleFactor(tf50, 75);
      const r50 = Math.max(3, callout.paperRadius * sFact50);
      expect(r50).toBeCloseTo(4.0 * sheetZoom);

      // Both must match identical physical screen pixel size on the paper sheet
      expect(r100).toBeCloseTo(r50);
    });
  });

  describe('3. Section Line Entity Annotative Head Size', () => {
    it('should compute constant physical section head radius across different viewport scales', () => {
      const section = new SectionLineEntity(new Vec2(0, 0), new Vec2(5000, 0), 'A', 'A-301');
      expect(section.paperHeadRadius).toBe(4.0);

      const sheetZoom = 1.5;

      const tf100 = { scale: sheetZoom * 0.01, viewportScale: 0.01, isViewport: true };
      const sFact100 = getAnnotativeScaleFactor(tf100, 75);
      const r100 = Math.max(4, section.paperHeadRadius * sFact100);
      expect(r100).toBeCloseTo(4.0 * sheetZoom);

      const tf200 = { scale: sheetZoom * 0.005, viewportScale: 0.005, isViewport: true };
      const sFact200 = getAnnotativeScaleFactor(tf200, 75);
      const r200 = Math.max(4, section.paperHeadRadius * sFact200);
      expect(r200).toBeCloseTo(4.0 * sheetZoom);

      expect(r100).toBeCloseTo(r200);
    });
  });

  describe('4. Elevation Target Entity Annotative Size', () => {
    it('should compute constant physical exterior and interior elevation target size', () => {
      const elev = new ElevationTargetEntity(new Vec2(1000, 1000), 0, '1', 'A-201');
      const interiorElev = new InteriorElevationTargetEntity(new Vec2(2000, 2000), 'A-401');

      const sheetZoom = 1.2;
      const tf = { scale: sheetZoom * 0.01, viewportScale: 0.01, isViewport: true };
      const sFact = getAnnotativeScaleFactor(tf, 75);

      const elevR = Math.max(3, elev.paperRadius * sFact);
      const interiorR = Math.max(3, interiorElev.paperRadius * sFact);

      expect(elevR).toBeCloseTo(4.0 * sheetZoom);
      expect(interiorR).toBeCloseTo(4.0 * sheetZoom);
    });

    it('should support multi-segment angled leader arms, elbow grips, and terminators', () => {
      const interiorElev = new InteriorElevationTargetEntity(new Vec2(1000, 1000), 'A-401');
      interiorElev.terminator = 'archtick';
      expect(interiorElev.terminator).toBe('archtick');

      // Add a 2-segment leader arm
      const armIdx = interiorElev.addLeaderArm(new Vec2(500, 500));
      expect(armIdx).toBe(0);
      expect(interiorElev.leaderArms.length).toBe(1);
      expect(interiorElev.leaderArms[0].length).toBe(2);

      // Check grips
      const grips = interiorElev.getGrips();
      const termGrip = grips.find(g => g.id === 'leader_0_0');
      const elbowGrip = grips.find(g => g.id === 'leader_0_1');
      expect(termGrip).toBeDefined();
      expect(elbowGrip).toBeDefined();


      // Test moving the elbow grip
      interiorElev.setGrip(elbowGrip, new Vec2(800, 900));
      expect(interiorElev.leaderArms[0][1].x).toBe(800);
      expect(interiorElev.leaderArms[0][1].y).toBe(900);

      // Test serialization / deserialization roundtrip
      const serialized = interiorElev.serialize();
      expect(serialized.terminator).toBe('archtick');
      expect(serialized.leaderArms.length).toBe(1);
      expect(serialized.leaderArms[0].length).toBe(2);

      const deserialized = InteriorElevationTargetEntity.deserialize(serialized);
      expect(deserialized.terminator).toBe('archtick');
      expect(deserialized.leaderArms.length).toBe(1);
      expect(deserialized.leaderArms[0][1].x).toBe(800);
      expect(deserialized.leaderArms[0][1].y).toBe(900);
    });

  });

  describe('5. PDF Export Physical WYSIWYG Sizing Parity (No Clamping to Pixel Maxes)', () => {
    // Helper to create mock PDF canvas context
    const createMockPdfCtx = () => {
      const drawnArcs = [];
      const drawnTexts = [];
      const lines = [];
      return {
        __isPdf: true,
        isPdf: true,
        _isPdfContext: true,
        save: () => {},
        restore: () => {},
        beginPath: () => {},
        closePath: () => {},
        moveTo: (x, y) => { lines.push({ type: 'move', x, y }); },
        lineTo: (x, y) => { lines.push({ type: 'line', x, y }); },
        quadraticCurveTo: () => {},
        bezierCurveTo: () => {},
        rect: () => {},
        stroke: () => {},
        fill: () => {},
        clip: () => {},
        fillRect: () => {},
        strokeRect: () => {},
        roundRect: () => {},
        ellipse: () => {},
        translate: () => {},
        rotate: () => {},
        scale: () => {},
        setLineDash: () => {},
        arc: (x, y, r, sa, ea) => { drawnArcs.push({ x, y, r, sa, ea }); },
        fillText: (t, x, y) => { drawnTexts.push({ text: t, x, y }); },
        strokeText: () => {},
        measureText: (t) => ({ width: t.length * 2 }),
        drawnArcs,
        drawnTexts,
        lines
      };
    };

    it('should export Door Tag circle in PDF at exact physical 2.0 mm radius (1:100 viewport)', () => {
      const wall = {
        type: 'WALL',
        id: 'wall_1',
        p1: new Vec2(0, 5000),
        p2: new Vec2(10000, 5000),
        thickness: 200,
        length: 10000,
        dir: () => new Vec2(1, 0)
      };
      const door = new ParametricOpeningEntity('wall_1', 'door', 5000, 900);
      door.tagLabel = 'D1';
      door.tagShape = 'circle';

      global.window = {
        app: {
          entities: [wall, door],
          appSettings: {
            showDoorTags: true,
            tagSettings: { doorTagPaperRadius: 2.0, lockModelTagScale: true }
          }
        }
      };

      const mockCtx = createMockPdfCtx();
      const vpScale = 0.01; // 1:100
      const virtualTf = {
        scale: vpScale,
        viewportScale: vpScale,
        isViewport: true,
        isPaperSpaceViewport: true,
        isPdf: true,
        __isPdf: true,
        entities: [wall, door],
        worldToScreen: (pw) => new Vec2(pw.x * vpScale, pw.y * vpScale)
      };

      door.draw(mockCtx, virtualTf);

      // In PDF, door tag circle radius must be exactly 2.0 mm (not clamped to 3.0 px)
      expect(mockCtx.drawnArcs.length).toBeGreaterThan(0);
      const tagArc = mockCtx.drawnArcs.find(a => Math.abs(a.r - 2.0) < 0.01);
      expect(tagArc).toBeDefined();
      expect(tagArc.r).toBeCloseTo(2.0, 2);
    });

    it('should export Elevation Marker circle in PDF at exact physical 1.5 mm radius', () => {
      const elevMarker = new ElevationMarkerEntity(new Vec2(5000, 5000), '+3.000', 'EL.');
      expect(elevMarker.paperRadius).toBe(1.5);

      const mockCtx = createMockPdfCtx();
      const vpScale = 0.01; // 1:100
      const virtualTf = {
        scale: vpScale,
        viewportScale: vpScale,
        isViewport: true,
        isPaperSpaceViewport: true,
        isPdf: true,
        __isPdf: true,
        worldToScreen: (pw) => new Vec2(pw.x * vpScale, pw.y * vpScale)
      };

      elevMarker.draw(mockCtx, virtualTf);

      // In PDF, marker circle radius must be exactly 1.5 mm (not clamped to 3.0 px)
      expect(mockCtx.drawnArcs.length).toBeGreaterThan(0);
      const markerArc = mockCtx.drawnArcs.find(a => Math.abs(a.r - 1.5) < 0.01);
      expect(markerArc).toBeDefined();
      expect(markerArc.r).toBeCloseTo(1.5, 2);
    });

    it('should export Section Line bubble in PDF at exact physical 4.0 mm radius', () => {
      const section = new SectionLineEntity(new Vec2(1000, 1000), new Vec2(5000, 1000), 'A', 'A-101');
      const mockCtx = createMockPdfCtx();
      const vpScale = 0.01; // 1:100
      const virtualTf = {
        scale: vpScale,
        viewportScale: vpScale,
        isViewport: true,
        isPaperSpaceViewport: true,
        isPdf: true,
        __isPdf: true,
        worldToScreen: (pw) => new Vec2(pw.x * vpScale, pw.y * vpScale)
      };

      section.draw(mockCtx, virtualTf);

      expect(mockCtx.drawnArcs.length).toBeGreaterThan(0);
      const bubbleArc = mockCtx.drawnArcs.find(a => Math.abs(a.r - 4.0) < 0.01);
      expect(bubbleArc).toBeDefined();
      expect(bubbleArc.r).toBeCloseTo(4.0, 2);
    });

    it('should export Interior Elevation Target leader dot in PDF at precise sub-millimeter radius', () => {
      const interiorElev = new InteriorElevationTargetEntity(new Vec2(1000, 1000), 'A-401');
      interiorElev.terminator = 'filled_dot';
      interiorElev.addLeaderArm(new Vec2(500, 500));

      const mockCtx = createMockPdfCtx();
      const vpScale = 0.01; // 1:100
      const virtualTf = {
        scale: vpScale,
        viewportScale: vpScale,
        isViewport: true,
        isPaperSpaceViewport: true,
        isPdf: true,
        __isPdf: true,
        worldToScreen: (pw) => new Vec2(pw.x * vpScale, pw.y * vpScale)
      };

      interiorElev.draw(mockCtx, virtualTf);

      // In PDF, leader terminator dot radius should be <= 0.5 mm (diameter <= 1.0 mm), not 1.5mm / 3.0mm
      const dotArc = mockCtx.drawnArcs.find(a => a.r <= 0.5 && a.r >= 0.3);
      expect(dotArc).toBeDefined();
      expect(dotArc.r).toBeLessThanOrEqual(0.5);
    });

    it('should export Interior Elevation Target leader archtick in PDF without thick clamp', () => {
      const interiorElev = new InteriorElevationTargetEntity(new Vec2(1000, 1000), 'A-401');
      interiorElev.terminator = 'archtick';
      interiorElev.addLeaderArm(new Vec2(500, 500));

      const mockCtx = createMockPdfCtx();
      const strokeWidths = [];
      let currentLineWidth = 0;
      Object.defineProperty(mockCtx, 'lineWidth', {
        get() { return currentLineWidth; },
        set(val) { currentLineWidth = val; }
      });
      mockCtx.stroke = () => {
        strokeWidths.push(currentLineWidth);
      };

      const vpScale = 0.01; // 1:100
      const virtualTf = {
        scale: vpScale,
        viewportScale: vpScale,
        isViewport: true,
        isPaperSpaceViewport: true,
        isPdf: true,
        __isPdf: true,
        worldToScreen: (pw) => new Vec2(pw.x * vpScale, pw.y * vpScale)
      };

      interiorElev.draw(mockCtx, virtualTf);

      // Line width for tick in PDF should include fine architectural stroke (0.25 mm), not clamped to 1.5 mm
      const tickLw = strokeWidths.find(w => w <= 0.35 && w >= 0.20);
      expect(tickLw).toBeDefined();
      expect(tickLw).toBeCloseTo(0.25, 2);
    });
  });
});
