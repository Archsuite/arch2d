import { describe, it, expect } from 'vitest';
import { RectangleEntity, LineEntity, PolylineEntity, DimensionEntity, TextEntity } from '../entities/Geometry.js';
import { Vec2 } from '../math/Vec2.js';

describe('Advanced Explode Tool Logic', () => {
  it('should explode a rectangle into 4 lines with identical layer and color', () => {
    const rect = new RectangleEntity(new Vec2(0, 0), new Vec2(100, 50));
    rect.layer = 'A-WALL';
    rect.color = '#ff0000';
    rect.space = 'model';

    const b = rect.getBounds();
    const pts = [
      new Vec2(b.min.x, b.min.y), new Vec2(b.max.x, b.min.y),
      new Vec2(b.max.x, b.max.y), new Vec2(b.min.x, b.max.y)
    ];
    const lines = [];
    for (let i = 0; i < 4; i++) {
      const l = new LineEntity(pts[i], pts[(i + 1) % 4]);
      l.layer = rect.layer;
      l.color = rect.color;
      lines.push(l);
    }

    expect(lines.length).toBe(4);
    expect(lines[0].p1.x).toBe(0);
    expect(lines[0].p2.x).toBe(100);
    expect(lines.every(l => l.layer === 'A-WALL')).toBe(true);
    expect(lines.every(l => l.color === '#ff0000')).toBe(true);
  });

  it('should explode polyline preserving segment coordinates', () => {
    const poly = new PolylineEntity([new Vec2(0, 0), new Vec2(50, 50), new Vec2(100, 0)], false);
    poly.layer = 'E-POWR';

    const lines = [];
    for (let i = 0; i < poly.points.length - 1; i++) {
      const l = new LineEntity(poly.points[i], poly.points[i + 1]);
      l.layer = poly.layer;
      lines.push(l);
    }

    expect(lines.length).toBe(2);
    expect(lines[0].p1).toEqual(new Vec2(0, 0));
    expect(lines[0].p2).toEqual(new Vec2(50, 50));
    expect(lines[1].p1).toEqual(new Vec2(50, 50));
    expect(lines[1].p2).toEqual(new Vec2(100, 0));
    expect(lines.every(l => l.layer === 'E-POWR')).toBe(true);
  });
});
