import { describe, it, expect, beforeEach, vi } from 'vitest';
import { Vec2 } from '../math/Vec2.js';
import {
  LineEntity,
  CircleEntity,
  ArcEntity,
  PolylineEntity,
  RectangleEntity
} from '../entities/Geometry.js';
import { CADApplication } from './CADApplication.js';

describe('Quick Geometry Transform Suite - Entities', () => {
  it('PolylineEntity.rotate correctly rotates vertices, preserves bulges, and invalidates caches', () => {
    const p1 = new Vec2(10, 0);
    const p2 = new Vec2(20, 0);
    const poly = new PolylineEntity([p1, p2]);
    poly.bulges = [0.5];
    poly.hatchAngle = 15;
    poly._cachedBounds = { min: new Vec2(10, 0), max: new Vec2(20, 0) };
    poly._cachedCurvePoints = [p1, p2];

    const center = new Vec2(0, 0);
    poly.rotate(center, Math.PI / 2);

    expect(poly.points[0].x).toBeCloseTo(0, 5);
    expect(poly.points[0].y).toBeCloseTo(10, 5);
    expect(poly.points[1].x).toBeCloseTo(0, 5);
    expect(poly.points[1].y).toBeCloseTo(20, 5);
    // Bulge should remain preserved for uniform circular arc segments
    expect(poly.bulges[0]).toBe(0.5);
    // Hatch angle rotated by 90 deg (15 + 90 = 105)
    expect(poly.hatchAngle).toBeCloseTo(105, 5);
    // Caches must be invalidated
    expect(poly._cachedBounds).toBeNull();
    expect(poly._cachedCurvePoints).toBeNull();
  });

  it('PolylineEntity.scale correctly scales vertices, preserves bulges, and invalidates caches', () => {
    const p1 = new Vec2(10, 10);
    const p2 = new Vec2(30, 10);
    const poly = new PolylineEntity([p1, p2]);
    poly.bulges = [-0.414];
    poly._cachedBounds = { min: new Vec2(10, 10), max: new Vec2(30, 10) };
    poly._cachedCurvePoints = [p1, p2];

    const center = new Vec2(10, 10);
    poly.scale(center, 2.0);

    expect(poly.points[0].x).toBeCloseTo(10, 5);
    expect(poly.points[0].y).toBeCloseTo(10, 5);
    expect(poly.points[1].x).toBeCloseTo(50, 5);
    expect(poly.points[1].y).toBeCloseTo(10, 5);
    expect(poly.bulges[0]).toBe(-0.414);
    // Caches must be cleared
    expect(poly._cachedBounds).toBeNull();
    expect(poly._cachedCurvePoints).toBeNull();
  });

  it('ArcEntity.rotate normalizes start and end angles modulo 2pi', () => {
    const arc = new ArcEntity(new Vec2(10, 0), 5, Math.PI * 1.75, Math.PI * 0.25);
    const center = new Vec2(0, 0);

    // Rotate by Math.PI (180 deg)
    arc.rotate(center, Math.PI);

    // Center was (10, 0) -> now (-10, 0)
    expect(arc.center.x).toBeCloseTo(-10, 5);
    expect(arc.center.y).toBeCloseTo(0, 5);

    // Angles must be in [0, 2pi)
    expect(arc.startAngle).toBeGreaterThanOrEqual(0);
    expect(arc.startAngle).toBeLessThan(Math.PI * 2);
    expect(arc.startAngle).toBeCloseTo((Math.PI * 2.75) % (Math.PI * 2), 5);

    expect(arc.endAngle).toBeGreaterThanOrEqual(0);
    expect(arc.endAngle).toBeLessThan(Math.PI * 2);
    expect(arc.endAngle).toBeCloseTo((Math.PI * 1.25) % (Math.PI * 2), 5);
  });

  it('ArcEntity.scale scales center and radius', () => {
    const arc = new ArcEntity(new Vec2(20, 20), 10, 0, Math.PI);
    const center = new Vec2(0, 0);

    arc.scale(center, 1.5);

    expect(arc.center.x).toBeCloseTo(30, 5);
    expect(arc.center.y).toBeCloseTo(30, 5);
    expect(arc.radius).toBeCloseTo(15, 5);
  });
});

describe('Quick Geometry Transform Suite - CADApplication Integration', () => {
  let app;

  beforeEach(() => {
    document.body.innerHTML = `
      <div id="canvasContainer" style="width: 800px; height: 600px;">
        <canvas id="cadCanvas"></canvas>
      </div>
      <div id="cmdOutput"></div>
      <div id="cmdPrompt"></div>
      <input id="cmdInput" type="text" />
      <span id="zoomLevel"></span>
      <span id="toolStatus"></span>
      <input id="snapEndpoint" type="checkbox" checked />
      <input id="snapMidpoint" type="checkbox" checked />
      <input id="snapCenter" type="checkbox" checked />
      <input id="snapIntersection" type="checkbox" checked />
      <input id="snapNearest" type="checkbox" />
      <div id="rotateHUD" style="display:none;">
        <input id="rotateAngleInput" type="number" value="90" />
        <input id="rotateCopyCheck" type="checkbox" />
      </div>
      <div id="scaleHUD" style="display:none;">
        <input id="scaleFactorInput" type="number" value="2.0" />
        <input id="scaleCopyCheck" type="checkbox" />
      </div>
    `;

    const createMockContext = () => ({
      canvas: { width: 800, height: 600 },
      save: vi.fn(),
      restore: vi.fn(),
      beginPath: vi.fn(),
      closePath: vi.fn(),
      moveTo: vi.fn(),
      lineTo: vi.fn(),
      rect: vi.fn(),
      strokeRect: vi.fn(),
      fillRect: vi.fn(),
      stroke: vi.fn(),
      fill: vi.fn(),
      arc: vi.fn(),
      arcTo: vi.fn(),
      ellipse: vi.fn(),
      bezierCurveTo: vi.fn(),
      quadraticCurveTo: vi.fn(),
      clearRect: vi.fn(),
      clip: vi.fn(),
      setLineDash: vi.fn(),
      getLineDash: () => [],
      fillText: vi.fn(),
      strokeText: vi.fn(),
      measureText: () => ({ width: 10 }),
      transform: vi.fn(),
      setTransform: vi.fn(),
      resetTransform: vi.fn(),
      scale: vi.fn(),
      translate: vi.fn(),
      rotate: vi.fn(),
      drawImage: vi.fn()
    });

    const canvas = document.getElementById('cadCanvas');
    canvas.getContext = vi.fn().mockReturnValue(createMockContext());
    window.devicePixelRatio = 1;

    app = new CADApplication();
  });

  it('getSelectionCenter calculates correct center for single and multiple entities', () => {
    const l1 = new LineEntity(new Vec2(0, 0), new Vec2(100, 0));
    const l2 = new LineEntity(new Vec2(0, 100), new Vec2(100, 100));
    app.entities = [l1, l2];
    app.selectedEntities = [l1, l2];

    const center = app.getSelectionCenter();
    expect(center).not.toBeNull();
    expect(center.x).toBeCloseTo(50, 4);
    expect(center.y).toBeCloseTo(50, 4);
  });

  it('commitRotate defaults basePoint to selection center when no base point clicked', () => {
    const line = new LineEntity(new Vec2(0, 0), new Vec2(100, 0));
    app.entities = [line];
    app.selectedEntities = [line];
    app.toolState = { basePoint: null };

    // Center is (50, 0)
    // Rotate 90 deg around center (50, 0)
    app.commitRotate(Math.PI / 2);

    expect(line.p1.x).toBeCloseTo(50, 4);
    expect(line.p1.y).toBeCloseTo(-50, 4);
    expect(line.p2.x).toBeCloseTo(50, 4);
    expect(line.p2.y).toBeCloseTo(50, 4);
  });

  it('commitScale defaults basePoint to selection center when no base point clicked', () => {
    const line = new LineEntity(new Vec2(0, 0), new Vec2(100, 0));
    app.entities = [line];
    app.selectedEntities = [line];
    app.toolState = { basePoint: null };

    // Center is (50, 0)
    // Scale 2x around center (50, 0)
    app.commitScale(2.0);

    expect(line.p1.x).toBeCloseTo(-50, 4);
    expect(line.p1.y).toBeCloseTo(0, 4);
    expect(line.p2.x).toBeCloseTo(150, 4);
    expect(line.p2.y).toBeCloseTo(0, 4);
  });
});
