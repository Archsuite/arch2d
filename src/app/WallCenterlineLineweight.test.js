import { describe, it, expect, vi, beforeEach } from 'vitest';
import { ParametricWallEntity } from '../entities/Geometry.js';
import { Vec2 } from '../math/Vec2.js';
import { AutoCADExporter } from '../io/AutoCADExporter.js';

describe('Wall Centerline Default Lineweight (0.05 mm)', () => {
  let mockCtx;
  let mockTf;

  beforeEach(() => {
    mockCtx = {
      save: vi.fn(),
      restore: vi.fn(),
      beginPath: vi.fn(),
      closePath: vi.fn(),
      moveTo: vi.fn(),
      lineTo: vi.fn(),
      arc: vi.fn(),
      stroke: vi.fn(),
      fill: vi.fn(),
      setLineDash: vi.fn(),
      lineWidth: 1,
      strokeStyle: '#000000',
      fillStyle: '#000000'
    };

    mockTf = {
      scale: 1,
      worldToScreen: vi.fn(p => ({ x: p.x, y: p.y })),
      screenToWorld: vi.fn(p => ({ x: p.x, y: p.y })),
      isPaperSpace: false,
      app: {
        appSettings: {
          wallCenterline: true,
          wallCenterlineColor: '#ff0000',
          wallCenterlineLineweight: 0.05,
          showLineweights: true,
          lineweightScale: 1.0,
          linetypeScale: 1.0
        }
      }
    };

    if (typeof window !== 'undefined') {
      window.app = mockTf.app;
    }
  });

  it('ParametricWallEntity draws linear wall centerline with 0.05 mm * 3.78 in Vector PDF mode', () => {
    const wall = new ParametricWallEntity(new Vec2(0, 0), new Vec2(1000, 0), 200);
    const pdfCtx = {
      ...mockCtx,
      __isPdf: true,
      lineWidth: 1
    };

    wall.draw(pdfCtx, mockTf, null, 'all');

    // 0.05 mm * 3.78 px/mm = 0.189
    expect(pdfCtx.lineWidth).toBeCloseTo(0.05 * 3.78, 4);
    expect(pdfCtx.strokeStyle).toBe('#ff0000');
  });

  it('ParametricWallEntity draws circular wall centerline with 0.05 mm * 3.78 in Vector PDF mode', () => {
    const wall = new ParametricWallEntity(null, null, 200);
    wall.isCircle = true;
    wall.center = new Vec2(500, 500);
    wall.radius = 300;

    const pdfCtx = {
      ...mockCtx,
      __isPdf: true,
      lineWidth: 1
    };

    wall.draw(pdfCtx, mockTf, null, 'all');

    expect(pdfCtx.lineWidth).toBeCloseTo(0.05 * 3.78, 4);
    expect(pdfCtx.strokeStyle).toBe('#ff0000');
  });

  it('ParametricWallEntity draws curved wall centerline with 0.05 mm * 3.78 in Vector PDF mode', () => {
    const wall = new ParametricWallEntity(null, null, 200);
    wall.isArc = true;
    wall.center = new Vec2(500, 500);
    wall.radius = 300;
    wall.startAngle = 0;
    wall.endAngle = Math.PI / 2;

    const pdfCtx = {
      ...mockCtx,
      __isPdf: true,
      lineWidth: 1
    };

    wall.draw(pdfCtx, mockTf, null, 'all');

    expect(pdfCtx.lineWidth).toBeCloseTo(0.05 * 3.78, 4);
    expect(pdfCtx.strokeStyle).toBe('#ff0000');
  });

  it('ParametricWallEntity scales centerline lineweight on screen when showLineweights is enabled', () => {
    const wall = new ParametricWallEntity(new Vec2(0, 0), new Vec2(1000, 0), 200);
    mockTf.app.appSettings.showLineweights = true;
    mockTf.app.appSettings.lineweightScale = 2.0;

    wall.draw(mockCtx, mockTf, null, 'all');

    // Math.max(0.5, 0.05 * 3.78 * 2.0) = Math.max(0.5, 0.378) = 0.5 minimum floor
    expect(mockCtx.lineWidth).toBe(0.5);
  });

  it('ParametricWallEntity respects entity-specific centerlineLineweight override', () => {
    const wall = new ParametricWallEntity(new Vec2(0, 0), new Vec2(1000, 0), 200);
    wall.centerlineLineweight = 0.35;

    const pdfCtx = {
      ...mockCtx,
      __isPdf: true,
      lineWidth: 1
    };

    wall.draw(pdfCtx, mockTf, null, 'all');

    expect(pdfCtx.lineWidth).toBeCloseTo(0.35 * 3.78, 4);
  });

  it('AutoCADExporter sets A-WALL-CNTR layer lineweight to 5 (0.05 mm)', () => {
    const wall = {
      type: 'WALL',
      p1: { x: 0, y: 0 },
      p2: { x: 2000, y: 0 },
      thickness: 200,
      wallLayers: [{ type: 'structural', thickness: 200 }]
    };

    const dxf = AutoCADExporter.exportDrawing([wall], new Map());

    expect(dxf).toContain('A-WALL-CNTR');
    expect(dxf).toContain('CENTER');
    // Group 370 with value 5
    expect(dxf).toMatch(/370\r?\n5/);
  });
});
