import { describe, it, expect, beforeEach } from 'vitest';
import { CADApplication } from './CADApplication.js';
import {
  LineEntity,
  PolylineEntity,
  RectangleEntity,
  DimensionEntity,
  ParametricWallEntity,
  ParametricBeamEntity,
  ColumnEntity,
  FloorEntity,
  ParametricCeilingEntity,
  DuctEntity,
  PipeEntity,
  PipeFittingEntity
} from '../entities/Geometry.js';
import { Vec2 } from '../math/Vec2.js';

describe('Comprehensive Multi-Entity Stretch Engine with Angle Preservation', () => {
  let app;

  beforeEach(() => {
    app = {
      entities: [],
      layers: new Map([
        ['0', { visible: true, frozen: false, locked: false }],
        ['A-WALL', { visible: true, frozen: false, locked: false }],
        ['S-COLS', { visible: true, frozen: false, locked: false }],
        ['S-BEAM', { visible: true, frozen: false, locked: false }],
        ['M-DUCT', { visible: true, frozen: false, locked: false }],
        ['P-PIPE', { visible: true, frozen: false, locked: false }]
      ]),
      toolState: {},
      transform: { scale: 1, worldToScreen: (p) => p, screenToWorld: (p) => p },
      workspaceMode: 'model',
      orthoMode: false,
      _shiftPressed: false,
      isEntityInCurrentWorkspace: () => true,
      getStretchGripsInBox: CADApplication.prototype.getStretchGripsInBox,
      clusterConnectedGrips: CADApplication.prototype.clusterConnectedGrips,
      getStrictStretchOffset: CADApplication.prototype.getStrictStretchOffset,
      applyStretchToEntity: CADApplication.prototype.applyStretchToEntity,
      commitStretch: CADApplication.prototype.commitStretch,
      serializeEntity: () => ({}),
      undoManager: { push: () => {} },
      cmdLog: () => {},
      setTool: () => {}
    };
  });

  describe('1. Box Selection Parity Across Entity Types', () => {
    it('correctly identifies stretch grips for lines, walls, beams, ducts, pipes, columns, floors, ceilings, and dimensions', () => {
      const line = new LineEntity(new Vec2(0, 1000), new Vec2(2000, 1000));
      const wall = new ParametricWallEntity(new Vec2(0, 500), new Vec2(2000, 500));
      const beam = new ParametricBeamEntity(new Vec2(0, 200), new Vec2(2000, 200));
      const duct = new DuctEntity(new Vec2(0, 0), new Vec2(2000, 0));
      const pipe = new PipeEntity(new Vec2(0, -200), new Vec2(2000, -200));
      const col = new ColumnEntity(new Vec2(2000, 500), 'rect', 400, 400);
      const floor = new FloorEntity([
        new Vec2(0, 0),
        new Vec2(2000, 0),
        new Vec2(2000, 1000),
        new Vec2(0, 1000)
      ]);
      const ceiling = new ParametricCeilingEntity([
        new Vec2(0, 0),
        new Vec2(2000, 0),
        new Vec2(2000, 1000),
        new Vec2(0, 1000)
      ]);
      const dim = new DimensionEntity('linear', new Vec2(0, 1000), new Vec2(2000, 1000), 100);

      app.entities = [line, wall, beam, duct, pipe, col, floor, ceiling, dim];

      // Crossing box capturing right side (x: 1800 to 2200, y: -500 to 1500)
      const box = {
        min: new Vec2(1800, -500),
        max: new Vec2(2200, 1500)
      };

      const grips = app.getStretchGripsInBox(box);

      // Line, Wall, Beam, Duct, Pipe should each have grip 1 enclosed
      expect(grips.some(g => g.entity === line && g.index === 1)).toBe(true);
      expect(grips.some(g => g.entity === wall && g.index === 1)).toBe(true);
      expect(grips.some(g => g.entity === beam && g.index === 1)).toBe(true);
      expect(grips.some(g => g.entity === duct && g.index === 1)).toBe(true);
      expect(grips.some(g => g.entity === pipe && g.index === 1)).toBe(true);

      // Dimension should have p2 (grip 1) enclosed
      expect(grips.some(g => g.entity === dim && g.index === 1)).toBe(true);

      // Column should have center enclosed
      expect(grips.some(g => g.entity === col && g.index === 'center')).toBe(true);

      // Floor should have corners at (2000, 0) [idx 1] and (2000, 1000) [idx 2] enclosed, but NOT midpoints
      const floorGrips = grips.filter(g => g.entity === floor);
      expect(floorGrips.length).toBe(2);
      expect(floorGrips.some(g => g.index === 1)).toBe(true);
      expect(floorGrips.some(g => g.index === 2)).toBe(true);

      // Ceiling should have boundary vertices at (2000, 0) and (2000, 1000) enclosed
      const ceilingGrips = grips.filter(g => g.entity === ceiling);
      expect(ceilingGrips.length).toBe(2);
    });
  });

  describe('2. Angle Preservation During Horizontal and Vertical Stretch', () => {
    it('stretches a horizontal line horizontally without any vertical drift or angle distortion', () => {
      const line = new LineEntity(new Vec2(0, 500), new Vec2(2000, 500));
      const grips = [{ entity: line, index: 1, startPos: new Vec2(2000, 500) }];

      // Horizontal offset of +500mm along X
      const offset = new Vec2(500, 0);
      app.applyStretchToEntity(line, grips, offset, true, false);

      expect(line.p1.x).toBe(0);
      expect(line.p1.y).toBe(500);
      expect(line.p2.x).toBe(2500);
      expect(line.p2.y).toBe(500); // Strictly identical Y coordinate!
      expect(line.p2.y - line.p1.y).toBe(0);
    });

    it('stretches a vertical wall vertically without any horizontal drift or angle distortion', () => {
      const wall = new ParametricWallEntity(new Vec2(1000, 0), new Vec2(1000, 3000));
      const grips = [{ entity: wall, index: 1, startPos: new Vec2(1000, 3000) }];

      // Vertical offset of +600mm along Y
      const offset = new Vec2(0, 600);
      app.applyStretchToEntity(wall, grips, offset, false, true);

      expect(wall.p1.x).toBe(1000);
      expect(wall.p1.y).toBe(0);
      expect(wall.p2.x).toBe(1000); // Strictly identical X coordinate!
      expect(wall.p2.y).toBe(3600);
      expect(wall.p2.x - wall.p1.x).toBe(0);
    });

    it('translates a horizontal wall rigidly without changing angle when both endpoints move vertically', () => {
      const wall = new ParametricWallEntity(new Vec2(0, 1000), new Vec2(2000, 1000));
      const grips = [
        { entity: wall, index: 0, startPos: new Vec2(0, 1000) },
        { entity: wall, index: 1, startPos: new Vec2(2000, 1000) }
      ];

      // Moving the entire horizontal wall vertically by +300mm
      const offset = new Vec2(0, 300);
      app.applyStretchToEntity(wall, grips, offset, false, true);

      expect(wall.p1.x).toBe(0);
      expect(wall.p1.y).toBe(1300);
      expect(wall.p2.x).toBe(2000);
      expect(wall.p2.y).toBe(1300);
      expect(wall.p2.y - wall.p1.y).toBe(0); // Perfect 0.000° horizontal orientation preserved!
    });
  });

  describe('3. Structural & MEP Entity Stretch Parity', () => {
    it('stretches structural ParametricBeamEntity preserving beam width and alignment', () => {
      const beam = new ParametricBeamEntity(new Vec2(0, 0), new Vec2(3000, 0), 250, 450);
      const grips = [{ entity: beam, index: 1, startPos: new Vec2(3000, 0) }];

      const offset = new Vec2(1000, 0);
      app.applyStretchToEntity(beam, grips, offset, true, false);

      expect(beam.p1.x).toBe(0);
      expect(beam.p1.y).toBe(0);
      expect(beam.p2.x).toBe(4000);
      expect(beam.p2.y).toBe(0);
      expect(beam.width).toBe(250); // Cross-section preserved
      expect(beam.depth).toBe(450);
    });

    it('translates structural ColumnEntity without altering cross-sectional dimensions', () => {
      const col = new ColumnEntity(new Vec2(1000, 1000), 'rect', 400, 500);
      const grips = [{ entity: col, index: 'center', startPos: new Vec2(1000, 1000) }];

      const offset = new Vec2(500, 200);
      app.applyStretchToEntity(col, grips, offset, false, false);

      expect(col.center.x).toBe(1500);
      expect(col.center.y).toBe(1200);
      expect(col.width).toBe(400); // Dimensions intact
      expect(col.depth).toBe(500);
    });

    it('stretches MEP DuctEntity and PipeEntity cleanly along cardinal axes', () => {
      const duct = new DuctEntity(new Vec2(0, 2000), new Vec2(4000, 2000), 600, 350);
      const pipe = new PipeEntity(new Vec2(0, 1500), new Vec2(4000, 1500), 'sanitary', 100);

      const ductGrips = [{ entity: duct, index: 1, startPos: new Vec2(4000, 2000) }];
      const pipeGrips = [{ entity: pipe, index: 1, startPos: new Vec2(4000, 1500) }];

      const offset = new Vec2(1500, 0); // 1.5m stretch along X
      app.applyStretchToEntity(duct, ductGrips, offset, true, false);
      app.applyStretchToEntity(pipe, pipeGrips, offset, true, false);

      expect(duct.p2.x).toBe(5500);
      expect(duct.p2.y).toBe(2000);
      expect(duct.width).toBe(600);

      expect(pipe.p2.x).toBe(5500);
      expect(pipe.p2.y).toBe(1500);
      expect(pipe.dn).toBe(100);
    });

    it('translates PipeFittingEntity along with connecting pipes', () => {
      const fitting = new PipeFittingEntity(new Vec2(4000, 1500), 'elbow_90', 100, 100);
      const grips = [{ entity: fitting, index: 'position', startPos: new Vec2(4000, 1500) }];

      const offset = new Vec2(1000, 0);
      app.applyStretchToEntity(fitting, grips, offset, true, false);

      expect(fitting.position.x).toBe(5000);
      expect(fitting.position.y).toBe(1500);
    });
  });

  describe('4. Dimensions & Architectural Shapes Parity', () => {
    it('stretches linear dimension and maintains dimension line elevation when only one end is moved', () => {
      const dim = new DimensionEntity('linear', new Vec2(0, 0), new Vec2(2000, 0), 150);
      dim.orientation = 'horizontal';
      const grips = [{ entity: dim, index: 1, startPos: new Vec2(2000, 0) }];

      const offset = new Vec2(500, 0);
      app.applyStretchToEntity(dim, grips, offset, true, false);

      expect(dim.p1.x).toBe(0);
      expect(dim.p1.y).toBe(0);
      expect(dim.p2.x).toBe(2500);
      expect(dim.p2.y).toBe(0);
      expect(dim.offset).toBe(150); // Dimension line distance preserved
    });

    it('translates linear dimension completely when both ends are enclosed in the crossing window', () => {
      const dim = new DimensionEntity('linear', new Vec2(0, 1000), new Vec2(2000, 1000), 200);
      dim.orientation = 'horizontal';
      const grips = [
        { entity: dim, index: 0, startPos: new Vec2(0, 1000) },
        { entity: dim, index: 1, startPos: new Vec2(2000, 1000) }
      ];

      const offset = new Vec2(300, 400);
      app.applyStretchToEntity(dim, grips, offset, false, false);

      expect(dim.p1.x).toBe(300);
      expect(dim.p1.y).toBe(1400);
      expect(dim.p2.x).toBe(2300);
      expect(dim.p2.y).toBe(1400);
      expect(dim.offset).toBe(200); // Offset between line and points preserved!
    });

    it('stretches RectangleEntity edge without distorting right angles', () => {
      const rect = new RectangleEntity(new Vec2(0, 0), new Vec2(1000, 800));
      // Right edge grip index 5
      const grips = [{ entity: rect, index: 5, startPos: new Vec2(1000, 400) }];

      const offset = new Vec2(400, 0);
      app.applyStretchToEntity(rect, grips, offset, true, false);

      expect(rect.p1.x).toBe(0);
      expect(rect.p1.y).toBe(0);
      expect(rect.p2.x).toBe(1400);
      expect(rect.p2.y).toBe(800);
    });

    it('stretches FloorEntity boundary vertices cleanly', () => {
      const floor = new FloorEntity([
        new Vec2(0, 0),
        new Vec2(2000, 0),
        new Vec2(2000, 1500),
        new Vec2(0, 1500)
      ]);

      const grips = [
        { entity: floor, index: 1, startPos: new Vec2(2000, 0) },
        { entity: floor, index: 2, startPos: new Vec2(2000, 1500) }
      ];

      const offset = new Vec2(500, 0);
      app.applyStretchToEntity(floor, grips, offset, true, false);

      expect(floor.boundaryPoints[0].x).toBe(0);
      expect(floor.boundaryPoints[1].x).toBe(2500);
      expect(floor.boundaryPoints[1].y).toBe(0);
      expect(floor.boundaryPoints[2].x).toBe(2500);
      expect(floor.boundaryPoints[2].y).toBe(1500);
      expect(floor.boundaryPoints[3].x).toBe(0);
    });

    it('stretches ParametricCeilingEntity boundary vertices and updates centroid', () => {
      const ceiling = new ParametricCeilingEntity([
        new Vec2(0, 0),
        new Vec2(2000, 0),
        new Vec2(2000, 2000),
        new Vec2(0, 2000)
      ]);

      const grips = [
        { entity: ceiling, index: 1, startPos: new Vec2(2000, 0) },
        { entity: ceiling, index: 2, startPos: new Vec2(2000, 2000) }
      ];

      const offset = new Vec2(1000, 0);
      app.applyStretchToEntity(ceiling, grips, offset, true, false);

      expect(ceiling.boundary[1].x).toBe(3000);
      expect(ceiling.boundary[2].x).toBe(3000);
      // New centroid should be at x = 1500, y = 1000
      expect(ceiling.position.x).toBeCloseTo(1500, 1);
      expect(ceiling.position.y).toBeCloseTo(1000, 1);
    });
  });

  describe('5. Magnetic Cardinal Snapping & Strict Ortho Constraints', () => {
    it('snaps near-horizontal drag vectors strictly to horizontal with zero Y drift', () => {
      const bp = new Vec2(100, 100);
      // User drags cursor to (600, 102) -> 2mm drift on Y
      const rawWp = new Vec2(600, 102);

      const { offset, snappedWp, isH, isV } = app.getStrictStretchOffset(rawWp, bp);

      expect(isH).toBe(true);
      expect(isV).toBe(false);
      expect(offset.x).toBe(500);
      expect(offset.y).toBe(0); // Strictly snapped to 0!
      expect(snappedWp.y).toBe(100);
    });

    it('snaps near-vertical drag vectors strictly to vertical with zero X drift', () => {
      const bp = new Vec2(200, 200);
      // User drags cursor to (203, 900) -> 3mm drift on X
      const rawWp = new Vec2(203, 900);

      const { offset, snappedWp, isH, isV } = app.getStrictStretchOffset(rawWp, bp);

      expect(isH).toBe(false);
      expect(isV).toBe(true);
      expect(offset.x).toBe(0); // Strictly snapped to 0!
      expect(offset.y).toBe(700);
      expect(snappedWp.x).toBe(200);
    });

    it('forces strict orthogonal axes when orthoMode is true', () => {
      app.orthoMode = true;
      const bp = new Vec2(0, 0);
      const rawWp = new Vec2(800, 300); // absX > absY -> Horizontal lock

      const { offset, snappedWp, isH } = app.getStrictStretchOffset(rawWp, bp);

      expect(isH).toBe(true);
      expect(offset.x).toBe(800);
      expect(offset.y).toBe(0);
      expect(snappedWp.y).toBe(0);
    });
  });
});
