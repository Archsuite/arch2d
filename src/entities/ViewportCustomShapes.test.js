import { describe, it, expect } from 'vitest';
import { Vec2 } from '../math/Vec2.js';
import { ViewportEntity } from './Geometry.js';

describe('Custom Shape Viewport Clipping (Circle & Polyline) & Defpoints Layer', () => {
  it('should create a rectangular viewport with default Defpoints layer', () => {
    const vp = new ViewportEntity(new Vec2(10, 10), new Vec2(110, 80));
    expect(vp.clipShape).toBe('rect');
    expect(vp.layer).toBe('Defpoints');
    const bounds = vp.getBounds();
    expect(bounds.min.x).toBe(10);
    expect(bounds.min.y).toBe(10);
    expect(bounds.max.x).toBe(110);
    expect(bounds.max.y).toBe(80);

    const poly = vp.getClipPolygon();
    expect(poly.length).toBe(4);
  });

  it('should create and handle a circular viewport', () => {
    const center = new Vec2(50, 50);
    const radius = 35;
    const vp = new ViewportEntity(
      new Vec2(15, 15),
      new Vec2(85, 85),
      new Vec2(0, 0),
      1.0,
      'circle',
      null,
      center,
      radius
    );

    expect(vp.clipShape).toBe('circle');
    expect(vp.getCircleRadius()).toBe(35);
    const c = vp.getCircleCenter();
    expect(c.x).toBe(50);
    expect(c.y).toBe(50);

    const bounds = vp.getBounds();
    expect(bounds.min.x).toBe(15);
    expect(bounds.min.y).toBe(15);
    expect(bounds.max.x).toBe(85);
    expect(bounds.max.y).toBe(85);

    const poly = vp.getClipPolygon();
    expect(poly.length).toBe(32); // 32-gon approximation for vector clipping

    // Hit testing
    expect(vp.hitTest(new Vec2(50, 50))).toBe(true);
    expect(vp.hitTest(new Vec2(80, 50))).toBe(true);
    expect(vp.hitTest(new Vec2(95, 95))).toBe(false);

    // Grip points (Center + 4 Quadrants + Title)
    const grips = vp.getGrips();
    expect(grips.some(g => g.i === 'center')).toBe(true);
    expect(grips.some(g => g.i === 'quad_0')).toBe(true);
    expect(grips.some(g => g.i === 'quad_1')).toBe(true);
    expect(grips.some(g => g.i === 'title')).toBe(true);
  });

  it('should create and handle a polygonal viewport', () => {
    const clipPts = [
      new Vec2(10, 10),
      new Vec2(90, 10),
      new Vec2(100, 60),
      new Vec2(50, 90),
      new Vec2(10, 50)
    ];
    const vp = new ViewportEntity(
      new Vec2(10, 10),
      new Vec2(100, 90),
      new Vec2(0, 0),
      1.0,
      'polygon',
      clipPts
    );

    expect(vp.clipShape).toBe('polygon');
    expect(vp.clipPoints.length).toBe(5);

    const bounds = vp.getBounds();
    expect(bounds.min.x).toBe(10);
    expect(bounds.min.y).toBe(10);
    expect(bounds.max.x).toBe(100);
    expect(bounds.max.y).toBe(90);

    const poly = vp.getClipPolygon();
    expect(poly.length).toBe(5);

    // Hit testing
    expect(vp.hitTest(new Vec2(50, 50))).toBe(true);
    expect(vp.hitTest(new Vec2(120, 120))).toBe(false);

    // Serialization & Deserialization
    const data = vp.serialize();
    expect(data.clipShape).toBe('polygon');
    expect(data.clipPoints.length).toBe(5);

    const deserialized = ViewportEntity.deserialize(data);
    expect(deserialized.clipShape).toBe('polygon');
    expect(deserialized.clipPoints.length).toBe(5);
    expect(deserialized.getBounds().max.x).toBe(100);
  });
});
