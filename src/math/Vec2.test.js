import { describe, it, expect } from 'vitest';
import { Vec2 } from './Vec2.js';

describe('Vec2 Math Engine', () => {
  it('should create a vector with correct coordinates', () => {
    const v = new Vec2(3, 4);
    expect(v.x).toBe(3);
    expect(v.y).toBe(4);
  });

  it('should add two vectors', () => {
    const v1 = new Vec2(1, 2);
    const v2 = new Vec2(3, -1);
    const res = v1.add(v2);
    expect(res.x).toBe(4);
    expect(res.y).toBe(1);
  });

  it('should subtract two vectors', () => {
    const v1 = new Vec2(5, 5);
    const v2 = new Vec2(2, 8);
    const res = v1.sub(v2);
    expect(res.x).toBe(3);
    expect(res.y).toBe(-3);
  });

  it('should calculate distance correctly', () => {
    const v1 = new Vec2(0, 0);
    const v2 = new Vec2(3, 4);
    expect(v1.dist(v2)).toBe(5);
  });

  it('should multiply by a scalar', () => {
    const v1 = new Vec2(2, 3);
    const res = v1.mul(2);
    expect(res.x).toBe(4);
    expect(res.y).toBe(6);
  });

  it('should normalize vector', () => {
    const v = new Vec2(3, 4);
    const norm = v.normalize();
    expect(norm.x).toBeCloseTo(0.6);
    expect(norm.y).toBeCloseTo(0.8);
    expect(norm.dist(new Vec2())).toBeCloseTo(1);
  });

  it('should calculate dot product', () => {
    const v1 = new Vec2(1, 2);
    const v2 = new Vec2(3, 4);
    expect(v1.dot(v2)).toBe(11);
  });
});
