import { describe, it, expect } from 'vitest';
import { LineEntity, CircleEntity, ArcEntity, RectangleEntity, PolylineEntity, ParametricWallEntity } from '../entities/Geometry.js';
import { Vec2 } from '../math/Vec2.js';
import { CADApplication } from './CADApplication.js';

describe('Advanced Offset Tool Logic', () => {
  const app = {
    offsetEntity: CADApplication.prototype.offsetEntity,
    getPerpendicularDistToEntity: CADApplication.prototype.getPerpendicularDistToEntity,
    lineIntersection: CADApplication.prototype.lineIntersection
  };

  it('offsets a LINE to the correct side', () => {
    const line = new LineEntity(new Vec2(0, 0), new Vec2(100, 0));
    // Click above the line (y > 0)
    const offsetAbove = app.offsetEntity(line, 20, new Vec2(50, 10));
    expect(offsetAbove).not.toBeNull();
    expect(offsetAbove.p1.x).toBeCloseTo(0, 4);
    expect(offsetAbove.p1.y).toBeCloseTo(20, 4);
    expect(offsetAbove.p2.x).toBeCloseTo(100, 4);
    expect(offsetAbove.p2.y).toBeCloseTo(20, 4);

    // Click below the line (y < 0)
    const offsetBelow = app.offsetEntity(line, 20, new Vec2(50, -10));
    expect(offsetBelow).not.toBeNull();
    expect(offsetBelow.p1.y).toBeCloseTo(-20, 4);
    expect(offsetBelow.p2.y).toBeCloseTo(-20, 4);
  });

  it('offsets a CIRCLE outward and inward', () => {
    const circle = new CircleEntity(new Vec2(0, 0), 50);
    // Click outside
    const outCircle = app.offsetEntity(circle, 10, new Vec2(100, 0));
    expect(outCircle).not.toBeNull();
    expect(outCircle.radius).toBe(60);

    // Click inside
    const inCircle = app.offsetEntity(circle, 10, new Vec2(10, 0));
    expect(inCircle).not.toBeNull();
    expect(inCircle.radius).toBe(40);

    // Offset inward past 0 returns null
    const tooSmall = app.offsetEntity(circle, 60, new Vec2(0, 0));
    expect(tooSmall).toBeNull();
  });

  it('offsets a WALL preserving thickness and attributes', () => {
    const wall = new ParametricWallEntity(new Vec2(0, 0), new Vec2(0, 200), 150, 3000);
    wall.layer = 'A-WALL';
    wall.color = '#ff0000';

    // Click to the right (x > 0)
    const offsetRight = app.offsetEntity(wall, 50, new Vec2(20, 100));
    expect(offsetRight).not.toBeNull();
    expect(offsetRight.thickness).toBe(150);
    expect(offsetRight.height).toBe(3000);
    expect(offsetRight.p1.x).toBeCloseTo(50, 4);
    expect(offsetRight.p2.x).toBeCloseTo(50, 4);
  });

  it('offsets a RECTANGLE outward and inward', () => {
    const rect = new RectangleEntity(new Vec2(0, 0), new Vec2(100, 100));
    // Click outside
    const outRect = app.offsetEntity(rect, 10, new Vec2(200, 50));
    expect(outRect).not.toBeNull();
    expect(outRect.p1.x).toBeCloseTo(-10, 4);
    expect(outRect.p1.y).toBeCloseTo(-10, 4);
    expect(outRect.p2.x).toBeCloseTo(110, 4);
    expect(outRect.p2.y).toBeCloseTo(110, 4);

    // Click inside
    const inRect = app.offsetEntity(rect, 10, new Vec2(50, 50));
    expect(inRect).not.toBeNull();
    expect(inRect.p1.x).toBeCloseTo(10, 4);
    expect(inRect.p1.y).toBeCloseTo(10, 4);
    expect(inRect.p2.x).toBeCloseTo(90, 4);
    expect(inRect.p2.y).toBeCloseTo(90, 4);
  });

  it('offsets a multi-segment POLYLINE', () => {
    const poly = new PolylineEntity([new Vec2(0, 0), new Vec2(100, 0), new Vec2(100, 100)]);
    const offPoly = app.offsetEntity(poly, 10, new Vec2(50, 10));
    expect(offPoly).not.toBeNull();
    expect(offPoly.points.length).toBeGreaterThanOrEqual(3);
  });

  it('computes perpendicular distance for Through mode correctly', () => {
    const line = new LineEntity(new Vec2(0, 0), new Vec2(100, 0));
    const dist = app.getPerpendicularDistToEntity(line, new Vec2(50, 42.5));
    expect(dist).toBeCloseTo(42.5, 4);
  });
});
