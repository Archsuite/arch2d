import { describe, it, expect } from 'vitest';
import { LineEntity, RectangleEntity, HatchEntity } from '../entities/Geometry.js';
import { Vec2 } from '../math/Vec2.js';

describe('Align Tool Transformation Math', () => {
  it('should compute correct rotation, translation and scale between 2 source and 2 destination points', () => {
    const s1 = new Vec2(0, 0);
    const s2 = new Vec2(10, 0);
    const d1 = new Vec2(100, 100);
    const d2 = new Vec2(100, 120); // 90 deg rotation counterclockwise, length 20 (scale 2.0)

    const srcVec = s2.sub(s1);
    const dstVec = d2.sub(d1);
    const srcLen = srcVec.len();
    const dstLen = dstVec.len();

    const angleSrc = Math.atan2(srcVec.y, srcVec.x);
    const angleDst = Math.atan2(dstVec.y, dstVec.x);
    const rotAngle = angleDst - angleSrc;
    const scaleFactor = dstLen / srcLen;

    expect(rotAngle).toBeCloseTo(Math.PI / 2, 5);
    expect(scaleFactor).toBeCloseTo(2.0, 5);

    // Transform a test line
    const line = new LineEntity(new Vec2(0, 0), new Vec2(5, 0));
    
    // 1. Scale around s1
    const scalePt = (p, center, factor) => center.add(p.sub(center).mul(factor));
    line.p1 = scalePt(line.p1, s1, scaleFactor);
    line.p2 = scalePt(line.p2, s1, scaleFactor);

    // 2. Rotate around s1
    const rotPt = (p, center, angle) => p.sub(center).rotate(angle).add(center);
    line.p1 = rotPt(line.p1, s1, rotAngle);
    line.p2 = rotPt(line.p2, s1, rotAngle);

    // 3. Translate s1 to d1
    const translation = d1.sub(s1);
    line.p1 = line.p1.add(translation);
    line.p2 = line.p2.add(translation);

    expect(line.p1.x).toBeCloseTo(100, 5);
    expect(line.p1.y).toBeCloseTo(100, 5);
    expect(line.p2.x).toBeCloseTo(100, 5);
    expect(line.p2.y).toBeCloseTo(110, 5); // 5 * 2 = 10 units in Y direction
  });

  it('should transform hatch boundaryPoints correctly during alignment', () => {
    const s1 = new Vec2(0, 0);
    const s2 = new Vec2(1, 0);
    const d1 = new Vec2(50, 50);
    const d2 = new Vec2(50, 51);

    const srcVec = s2.sub(s1);
    const dstVec = d2.sub(d1);
    const angleSrc = Math.atan2(srcVec.y, srcVec.x);
    const angleDst = Math.atan2(dstVec.y, dstVec.x);
    const rotAngle = angleDst - angleSrc;

    const hatch = new HatchEntity([new Vec2(0, 0), new Vec2(10, 0), new Vec2(10, 10), new Vec2(0, 10)], 'ansi31');
    
    const rotPt = (p, center, angle) => p.sub(center).rotate(angle).add(center);
    hatch.boundaryPoints = hatch.boundaryPoints.map(p => rotPt(p, s1, rotAngle));
    const translation = d1.sub(s1);
    hatch.boundaryPoints = hatch.boundaryPoints.map(p => p.add(translation));

    expect(hatch.boundaryPoints[0].x).toBeCloseTo(50, 5);
    expect(hatch.boundaryPoints[0].y).toBeCloseTo(50, 5);
    expect(hatch.boundaryPoints[1].x).toBeCloseTo(50, 5);
    expect(hatch.boundaryPoints[1].y).toBeCloseTo(60, 5);
  });
});
