import { describe, it, expect } from 'vitest';
import { WasmGeometryEngine, wasmGeometryEngine } from './WasmGeometryEngine.js';

describe('WasmGeometryEngine', () => {
  it('should export a singleton instance and class', () => {
    expect(wasmGeometryEngine).toBeInstanceOf(WasmGeometryEngine);
    const engine = new WasmGeometryEngine();
    expect(engine).toBeDefined();
    expect(engine.memory).toBeInstanceOf(ArrayBuffer);
  });

  describe('polygonArea', () => {
    it('calculates the area of simple polygons correctly', () => {
      const square = [
        { x: 0, y: 0 },
        { x: 100, y: 0 },
        { x: 100, y: 100 },
        { x: 0, y: 100 }
      ];
      expect(wasmGeometryEngine.polygonArea(square)).toBeCloseTo(10000, 2);

      const triangle = [
        { x: 0, y: 0 },
        { x: 100, y: 0 },
        { x: 0, y: 100 }
      ];
      expect(wasmGeometryEngine.polygonArea(triangle)).toBeCloseTo(5000, 2);
    });

    it('returns 0 for degenerate polygons', () => {
      expect(wasmGeometryEngine.polygonArea([])).toBe(0);
      expect(wasmGeometryEngine.polygonArea([{ x: 0, y: 0 }, { x: 10, y: 10 }])).toBe(0);
    });
  });

  describe('pointInPolygon', () => {
    const polygon = [
      { x: 0, y: 0 },
      { x: 200, y: 0 },
      { x: 200, y: 200 },
      { x: 0, y: 200 }
    ];

    it('identifies points inside the polygon', () => {
      expect(wasmGeometryEngine.pointInPolygon({ x: 100, y: 100 }, polygon)).toBe(true);
      expect(wasmGeometryEngine.pointInPolygon({ x: 50, y: 50 }, polygon)).toBe(true);
    });

    it('identifies points outside the polygon', () => {
      expect(wasmGeometryEngine.pointInPolygon({ x: 300, y: 100 }, polygon)).toBe(false);
      expect(wasmGeometryEngine.pointInPolygon({ x: -10, y: 50 }, polygon)).toBe(false);
      expect(wasmGeometryEngine.pointInPolygon({ x: 100, y: 250 }, polygon)).toBe(false);
    });
  });

  describe('fastSegmentIntersection', () => {
    it('finds intersection of crossing line segments', () => {
      const hit = wasmGeometryEngine.fastSegmentIntersection(
        0, 50, 100, 50,
        50, 0, 50, 100
      );
      expect(hit).not.toBeNull();
      expect(hit.x).toBeCloseTo(50, 2);
      expect(hit.y).toBeCloseTo(50, 2);
    });

    it('returns null for non-intersecting or parallel segments', () => {
      const parallel = wasmGeometryEngine.fastSegmentIntersection(
        0, 0, 100, 0,
        0, 10, 100, 10
      );
      expect(parallel).toBeNull();

      const nonCrossing = wasmGeometryEngine.fastSegmentIntersection(
        0, 0, 40, 0,
        50, -10, 50, 10
      );
      expect(nonCrossing).toBeNull();
    });
  });

  describe('clipPolygonToHalfPlane & splitPolygonByLine', () => {
    const boundary = [
      { x: 0, y: 0 },
      { x: 1000, y: 0 },
      { x: 1000, y: 1000 },
      { x: 0, y: 1000 }
    ];

    it('clips a polygon along a vertical half-plane', () => {
      const p1 = { x: 500, y: -100 };
      const p2 = { x: 500, y: 1100 };
      const leftHalf = wasmGeometryEngine.clipPolygonToHalfPlane(boundary, p1, p2, 1);
      const rightHalf = wasmGeometryEngine.clipPolygonToHalfPlane(boundary, p1, p2, -1);

      expect(leftHalf.length).toBeGreaterThanOrEqual(3);
      expect(rightHalf.length).toBeGreaterThanOrEqual(3);

      const areaLeft = wasmGeometryEngine.polygonArea(leftHalf);
      const areaRight = wasmGeometryEngine.polygonArea(rightHalf);

      expect(areaLeft).toBeCloseTo(500000, 1);
      expect(areaRight).toBeCloseTo(500000, 1);
      expect(areaLeft + areaRight).toBeCloseTo(1000000, 1);
    });

    it('splits polygon into two sub-polygons with splitPolygonByLine', () => {
      const p1 = { x: -100, y: 500 };
      const p2 = { x: 1100, y: 500 };
      const split = wasmGeometryEngine.splitPolygonByLine(boundary, p1, p2);

      expect(split).not.toBeNull();
      expect(split.polyA.length).toBeGreaterThanOrEqual(3);
      expect(split.polyB.length).toBeGreaterThanOrEqual(3);
      expect(split.areaA + split.areaB).toBeCloseTo(1000000, 1);
    });
  });

  describe('clipLineToPolygon', () => {
    const polygon = [
      { x: 100, y: 100 },
      { x: 300, y: 100 },
      { x: 300, y: 300 },
      { x: 100, y: 300 }
    ];

    it('returns the entire line if fully inside', () => {
      const segments = wasmGeometryEngine.clipLineToPolygon(150, 150, 250, 250, polygon);
      expect(segments.length).toBe(1);
      expect(segments[0].x1).toBeCloseTo(150, 2);
      expect(segments[0].y1).toBeCloseTo(150, 2);
      expect(segments[0].x2).toBeCloseTo(250, 2);
      expect(segments[0].y2).toBeCloseTo(250, 2);
    });

    it('returns empty array if fully outside', () => {
      const segments = wasmGeometryEngine.clipLineToPolygon(0, 0, 50, 50, polygon);
      expect(segments.length).toBe(0);
    });

    it('clips a line traversing through the polygon to the bounded segment', () => {
      const segments = wasmGeometryEngine.clipLineToPolygon(0, 200, 400, 200, polygon);
      expect(segments.length).toBe(1);
      const seg = segments[0];
      expect(Math.min(seg.x1, seg.x2)).toBeCloseTo(100, 2);
      expect(Math.max(seg.x1, seg.x2)).toBeCloseTo(300, 2);
      expect(seg.y1).toBeCloseTo(200, 2);
      expect(seg.y2).toBeCloseTo(200, 2);
    });
  });
});
