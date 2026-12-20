import { describe, it, expect } from 'vitest';
import { Vec2 } from '../math/Vec2.js';
import {
  ArcEntity,
  CircleEntity,
  PolylineEntity,
  LineEntity,
  BlockEntity,
  InsertEntity
} from './Geometry.js';
import { DXFHandler } from '../io/DXFHandler.js';
import * as fs from 'fs';

describe('Block Rotation & Arc Transformation', () => {
  it('ArcEntity has clone, serialize, and deserialize methods', () => {
    const arc = new ArcEntity(new Vec2(100, 200), 50, 0, Math.PI / 2);
    arc.layer = 'FURNITURE';
    arc.color = '#38bdf8';

    const cloned = arc.clone();
    expect(cloned).toBeInstanceOf(ArcEntity);
    expect(cloned.center.x).toBe(100);
    expect(cloned.center.y).toBe(200);
    expect(cloned.radius).toBe(50);
    expect(cloned.startAngle).toBe(0);
    expect(cloned.endAngle).toBe(Math.PI / 2);
    expect(cloned.layer).toBe('FURNITURE');

    const serialized = arc.serialize();
    expect(serialized.type).toBe('ARC');
    expect(serialized.radius).toBe(50);

    const deserialized = ArcEntity.deserialize(serialized);
    expect(deserialized).toBeInstanceOf(ArcEntity);
    expect(deserialized.radius).toBe(50);
    expect(deserialized.startAngle).toBe(0);
    expect(deserialized.endAngle).toBe(Math.PI / 2);
  });

  it('Rotates ArcEntity child entities inside an InsertEntity cleanly by 90 degrees', () => {
    // Tank corner fillet arc: centered at (100, 100), radius 20, sweeping 0 to 90 degrees (pi/2)
    // In local space:
    // startPoint: (120, 100)
    // endPoint: (100, 120)
    const arc = new ArcEntity(new Vec2(100, 100), 20, 0, Math.PI / 2);
    const blockDef = new BlockEntity('TestCorner', [arc], new Vec2(0, 0));

    // 1. Unrotated Insert at (0, 0)
    const ins0 = new InsertEntity('TestCorner', new Vec2(0, 0), 1, 0);
    const trans0 = ins0.getTransformedEntities(blockDef);
    expect(trans0).toHaveLength(1);
    const tArc0 = trans0[0];
    expect(tArc0.center.x).toBeCloseTo(100);
    expect(tArc0.center.y).toBeCloseTo(100);
    expect(tArc0.startAngle).toBeCloseTo(0);
    expect(tArc0.endAngle).toBeCloseTo(Math.PI / 2);

    // 2. Rotated 90 degrees (pi/2)
    // In world coordinates rotated 90 deg around (0,0):
    // (x, y) -> (-y, x)
    // Center: (100, 100) -> (-100, 100)
    // StartPoint: (120, 100) -> (-100, 120) (angle = pi/2 from center)
    // EndPoint: (100, 120) -> (-120, 100) (angle = pi from center)
    const ins90 = new InsertEntity('TestCorner', new Vec2(0, 0), 1, Math.PI / 2);
    const trans90 = ins90.getTransformedEntities(blockDef);
    expect(trans90).toHaveLength(1);
    const tArc90 = trans90[0];
    expect(tArc90.center.x).toBeCloseTo(-100);
    expect(tArc90.center.y).toBeCloseTo(100);
    expect(tArc90.startAngle).toBeCloseTo(Math.PI / 2);
    expect(tArc90.endAngle).toBeCloseTo(Math.PI);

    // Start point and end point of transformed arc must match rotated geometry
    const sp90 = new Vec2(
      tArc90.center.x + tArc90.radius * Math.cos(tArc90.startAngle),
      tArc90.center.y + tArc90.radius * Math.sin(tArc90.startAngle)
    );
    const ep90 = new Vec2(
      tArc90.center.x + tArc90.radius * Math.cos(tArc90.endAngle),
      tArc90.center.y + tArc90.radius * Math.sin(tArc90.endAngle)
    );
    expect(sp90.x).toBeCloseTo(-100);
    expect(sp90.y).toBeCloseTo(120);
    expect(ep90.x).toBeCloseTo(-120);
    expect(ep90.y).toBeCloseTo(100);
  });

  it('Rotates ArcEntity child entities by 180, 270, and arbitrary angles', () => {
    const arc = new ArcEntity(new Vec2(50, 0), 30, Math.PI / 4, (3 * Math.PI) / 4);
    const blockDef = new BlockEntity('TestArcSweep', [arc], new Vec2(0, 0));

    // Rotate 180 degrees (Math.PI)
    const ins180 = new InsertEntity('TestArcSweep', new Vec2(200, 200), 1, Math.PI);
    const trans180 = ins180.getTransformedEntities(blockDef);
    const tArc180 = trans180[0];
    expect(tArc180.center.x).toBeCloseTo(150); // 200 - 50
    expect(tArc180.center.y).toBeCloseTo(200);
    expect(tArc180.startAngle).toBeCloseTo((5 * Math.PI) / 4);
    expect(tArc180.endAngle).toBeCloseTo((7 * Math.PI) / 4);

    // Rotate 270 degrees (3 * Math.PI / 2)
    const ins270 = new InsertEntity('TestArcSweep', new Vec2(0, 0), 1, (3 * Math.PI) / 2);
    const trans270 = ins270.getTransformedEntities(blockDef);
    const tArc270 = trans270[0];
    expect(tArc270.center.x).toBeCloseTo(0);
    expect(tArc270.center.y).toBeCloseTo(-50);
    expect(tArc270.startAngle).toBeCloseTo((7 * Math.PI) / 4);
    expect(tArc270.endAngle).toBeCloseTo(Math.PI / 4);
  });

  it('Preserves counterclockwise sweep direction when block is mirrored', () => {
    // Arc in 1st quadrant: (0 to pi/2)
    const arc = new ArcEntity(new Vec2(0, 0), 40, 0, Math.PI / 2);
    const blockDef = new BlockEntity('TestMirror', [arc], new Vec2(0, 0));

    // Mirror horizontally: scale.x = -1, scale.y = 1
    const insMirrorX = new InsertEntity('TestMirror', new Vec2(100, 100), { x: -1, y: 1 }, 0);
    const transMirrorX = insMirrorX.getTransformedEntities(blockDef);
    const tArcMX = transMirrorX[0];
    // In local space, (40, 0) reflected across Y becomes (-40, 0) (angle pi)
    // (0, 40) stays (0, 40) (angle pi/2)
    // Counterclockwise sweep from pi/2 to pi covers the 2nd quadrant!
    expect(tArcMX.startAngle).toBeCloseTo(Math.PI / 2);
    expect(tArcMX.endAngle).toBeCloseTo(Math.PI);

    // Points on arc:
    const sp = new Vec2(
      tArcMX.center.x + tArcMX.radius * Math.cos(tArcMX.startAngle),
      tArcMX.center.y + tArcMX.radius * Math.sin(tArcMX.startAngle)
    );
    const ep = new Vec2(
      tArcMX.center.x + tArcMX.radius * Math.cos(tArcMX.endAngle),
      tArcMX.center.y + tArcMX.radius * Math.sin(tArcMX.endAngle)
    );
    expect(sp.x).toBeCloseTo(100);
    expect(sp.y).toBeCloseTo(140);
    expect(ep.x).toBeCloseTo(60);
    expect(ep.y).toBeCloseTo(100);
  });

  it('Polyline with bulges rotates without distortion', () => {
    const p1 = new Vec2(0, 0);
    const p2 = new Vec2(100, 0);
    const poly = new PolylineEntity([p1, p2], false);
    poly.bulges = [1.0]; // semicircle bulge

    const blockDef = new BlockEntity('BulgeBlock', [poly], new Vec2(0, 0));
    const ins = new InsertEntity('BulgeBlock', new Vec2(0, 0), 1, Math.PI / 2);

    const trans = ins.getTransformedEntities(blockDef);
    expect(trans).toHaveLength(1);
    const tPoly = trans[0];
    expect(tPoly.points[0].x).toBeCloseTo(0);
    expect(tPoly.points[0].y).toBeCloseTo(0);
    expect(tPoly.points[1].x).toBeCloseTo(0);
    expect(tPoly.points[1].y).toBeCloseTo(100);
    expect(tPoly.bulges[0]).toBe(1.0);
  });

  it('Real block with ARC entities rotates cleanly without disjoint or rogue arcs', () => {
    const dxfPath = 'Blocks/Shower_Enclosures/Shower_Comfort_Rect_1200x900.dxf';
    if (!fs.existsSync(dxfPath)) return;

    const content = fs.readFileSync(dxfPath, 'utf8');
    const parsed = DXFHandler.parse(content);
    const arcCount = parsed.entities.filter(e => e.type === 'ARC').length;
    expect(arcCount).toBeGreaterThan(0);

    const blockDef = new BlockEntity('ShowerBlock', parsed.entities, new Vec2(0, 0));

    // Rotate block by 90 degrees
    const ins = new InsertEntity('ShowerBlock', new Vec2(500, 500), 1, Math.PI / 2);
    const transformed = ins.getTransformedEntities(blockDef);

    const origArcs = parsed.entities.filter(e => e.type === 'ARC');
    const transArcs = transformed.filter(e => e.type === 'ARC');
    expect(transArcs.length).toBe(origArcs.length);

    for (let i = 0; i < origArcs.length; i++) {
      const orig = origArcs[i];
      const trans = transArcs[i];

      // Transformed center should match rotated original center
      const expectedCenter = new Vec2(
        500 + (-orig.center.y),
        500 + (orig.center.x)
      );
      expect(trans.center.x).toBeCloseTo(expectedCenter.x, 1);
      expect(trans.center.y).toBeCloseTo(expectedCenter.y, 1);

      // Transformed start and end angles should be rotated by 90 deg (pi/2)
      let expectedSa = ((orig.startAngle + Math.PI / 2) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
      let expectedEa = ((orig.endAngle + Math.PI / 2) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
      expect(trans.startAngle).toBeCloseTo(expectedSa, 3);
      expect(trans.endAngle).toBeCloseTo(expectedEa, 3);
    }
  });
});
