import { describe, it, expect, beforeEach, vi } from 'vitest';
import { Vec2 } from '../math/Vec2.js';
import {
  LineEntity,
  PolylineEntity,
  RectangleEntity
} from '../entities/Geometry.js';
import { SpatialIndex } from '../systems/SpatialIndex.js';
import { CADApplication } from './CADApplication.js';

describe('Mirror and Rotate Selection & Spatial Index Invalidation', () => {
  describe('Geometry Hit Testing & Tolerances', () => {
    it('PolylineEntity.hitTest detects edge with 15px screen-adaptive aperture', () => {
      // Polyline along y=100 from x=100 to x=200
      const poly = new PolylineEntity([new Vec2(100, 100), new Vec2(200, 100)], false);
      const tf = { scale: 1.0 };

      // Point at y=112 is 12 units away (within 15px at scale 1.0)
      expect(poly.hitTest(new Vec2(150, 112), 10, tf)).toBe(true);

      // Point at y=120 is 20 units away (outside 15px)
      expect(poly.hitTest(new Vec2(150, 120), 10, tf)).toBe(false);

      // At scale 2.0 (zoomed in), 15px aperture corresponds to 7.5 drawing units
      const tfZoomed = { scale: 2.0 };
      expect(poly.hitTest(new Vec2(150, 106), 0, tfZoomed)).toBe(true); // 6 units <= 7.5
      expect(poly.hitTest(new Vec2(150, 110), 0, tfZoomed)).toBe(false); // 10 units > 7.5
    });

    it('PolylineEntity.hitTest allows interior selection for filled polylines, and edge selection for unfilled', () => {
      // Filled closed polyline
      const filledSquare = new PolylineEntity([
        new Vec2(0, 0),
        new Vec2(100, 0),
        new Vec2(100, 100),
        new Vec2(0, 100)
      ], true);
      filledSquare.filled = true;

      // Click right in the center (50, 50) of filled polyline
      expect(filledSquare.hitTest(new Vec2(50, 50), 10)).toBe(true);

      // Unfilled closed polyline (wireframe only catches edges, not hollow interior)
      const wireSquare = new PolylineEntity([
        new Vec2(0, 0),
        new Vec2(100, 0),
        new Vec2(100, 100),
        new Vec2(0, 100)
      ], true);
      wireSquare.filled = false;

      // Interior click on unfilled wireframe should pass through (return false)
      expect(wireSquare.hitTest(new Vec2(50, 50), 10)).toBe(false);
      // Edge click should hit
      expect(wireSquare.hitTest(new Vec2(100, 50), 10)).toBe(true);

      // Click outside (150, 150)
      expect(wireSquare.hitTest(new Vec2(150, 150), 10)).toBe(false);

      // Open polyline with same points does NOT allow interior selection
      const openPoly = new PolylineEntity([
        new Vec2(0, 0),
        new Vec2(100, 0),
        new Vec2(100, 100),
        new Vec2(0, 100)
      ], false);
      expect(openPoly.hitTest(new Vec2(50, 50), 10)).toBe(false);
    });

    it('RectangleEntity.hitTest supports 15px adaptive aperture, edge clicks, and filled interior clicks', () => {
      const rect = new RectangleEntity(new Vec2(0, 0), new Vec2(100, 100));
      const tf = { scale: 1.0 };

      // Wireframe (unfilled): interior click passes through
      expect(rect.hitTest(new Vec2(50, 50), 10, tf)).toBe(false);

      // Edge click near x=100 (e.g. x=112, 12px away within 15px aperture)
      expect(rect.hitTest(new Vec2(112, 50), 10, tf)).toBe(true);

      // Filled rectangle catches interior clicks
      rect.filled = true;
      expect(rect.hitTest(new Vec2(50, 50), 10, tf)).toBe(true);

      // Outside click (x=130, 30px away)
      expect(rect.hitTest(new Vec2(130, 50), 10, tf)).toBe(false);
    });
  });

  describe('Spatial Index Invalidation on Transforms', () => {
    it('SpatialIndex.getEntityBBox clears cached scalar bounds and evaluates new transformed position', () => {
      const rect = new RectangleEntity(new Vec2(0, 0), new Vec2(100, 100));
      const spatial = new SpatialIndex(50);

      // Initial bounds
      const b1 = spatial.getEntityBBox(rect);
      expect(b1.minX).toBe(0);
      expect(b1.maxX).toBe(100);

      // Simulate stale cache before fix: rect gets manually translated or modified
      rect.p1 = new Vec2(500, 500);
      rect.p2 = new Vec2(600, 600);

      // getEntityBBox should wipe stale bounds and return 500..600
      const b2 = spatial.getEntityBBox(rect);
      expect(b2.minX).toBe(500);
      expect(b2.maxX).toBe(600);
      expect(b2.minY).toBe(500);
      expect(b2.maxY).toBe(600);
    });
  });

  describe('CADApplication Mirror and Rotate Selection Flow', () => {
    let app;

    beforeEach(() => {
      document.body.innerHTML = `
        <div id="canvasContainer" style="width: 800px; height: 600px;">
          <canvas id="cadCanvas"></canvas>
        </div>
        <div id="cmdOutput"></div>
        <div id="cmdPrompt"></div>
        <input id="cmdInput" type="text" />
        <div id="entityCount"></div>
        <span id="zoomLevel"></span>
        <span id="toolStatus"></span>
        <input id="snapEndpoint" type="checkbox" checked />
        <input id="snapMidpoint" type="checkbox" checked />
        <input id="snapCenter" type="checkbox" checked />
        <input id="snapIntersection" type="checkbox" checked />
        <input id="snapNearest" type="checkbox" />
        <input type="checkbox" id="mirrorEraseSourceCheck" />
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
        canvas: document.getElementById('cadCanvas'),
        save: vi.fn(),
        restore: vi.fn(),
        beginPath: vi.fn(),
        closePath: vi.fn(),
        moveTo: vi.fn(),
        lineTo: vi.fn(),
        arc: vi.fn(),
        stroke: vi.fn(),
        fill: vi.fn(),
        clearRect: vi.fn(),
        fillRect: vi.fn(),
        strokeRect: vi.fn(),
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
      app.transform = { x: 0, y: 0, scale: 1.0 };
    });

    it('Rotated rectangle can be selected along edges and interior at new position', () => {
      // Rectangle from (100, 0) to (200, 100)
      const rect = new RectangleEntity(new Vec2(100, 0), new Vec2(200, 100));
      app.addEntity(rect);
      app.selectedEntities = [rect];

      // Pre-warm scalar bounds
      rect.getScalarBounds();
      expect(rect._bboxMinX).toBe(100);

      // Rotate 90 degrees around origin (0, 0)
      // New position should be:
      // (100, 0) -> (0, 100)
      // (200, 100) -> (-100, 200)
      app.rotateEntity(rect, new Vec2(0, 0), Math.PI / 2);

      // Old bounds cache must be cleared
      expect(rect._bboxMinX).toBeUndefined();

      app.rebuildSpatialIndex();

      // Test selection along rotated edge: (0, 150)
      const edgeHits = app.getAllHitsAtPoint(new Vec2(0, 150));
      expect(edgeHits.length).toBeGreaterThan(0);
      expect(edgeHits[0]).toBe(rect);

      // When filled, interior at (-50, 150) also hits
      rect.filled = true;
      const interiorHits = app.getAllHitsAtPoint(new Vec2(-50, 150));
      expect(interiorHits.length).toBeGreaterThan(0);
      expect(interiorHits[0]).toBe(rect);

      // Old position (150, 50) should NOT hit
      const oldHits = app.getAllHitsAtPoint(new Vec2(150, 50));
      expect(oldHits.length).toBe(0);
    });

    it('Mirrored polyline can be selected at its mirrored location', () => {
      // Polyline at x = 100..200, y = 50
      const poly = new PolylineEntity([new Vec2(100, 50), new Vec2(200, 50)], false);
      app.addEntity(poly);
      app.selectedEntities = [poly];

      // Pre-cache bounds
      poly.getScalarBounds();

      // Mirror across vertical line at x = 300
      // 100 -> 500, 200 -> 400 (so mirrored polyline is at x = 400..500, y = 50)
      const p1 = new Vec2(300, 0);
      const p2 = new Vec2(300, 100);
      const mirrored = app.mirrorEntity(poly, p1, p2);
      expect(mirrored).not.toBeNull();
      app.addEntity(mirrored);
      app.rebuildSpatialIndex();

      // Selecting at (450, 50) should hit the mirrored polyline
      const hits = app.getAllHitsAtPoint(new Vec2(450, 50));
      expect(hits.length).toBeGreaterThan(0);
      expect(hits).toContain(mirrored);

      // Near edge with 12px offset (450, 62)
      const nearHits = app.getAllHitsAtPoint(new Vec2(450, 62));
      expect(nearHits.length).toBeGreaterThan(0);
      expect(nearHits).toContain(mirrored);
    });

    it('getAllHitsAtPoint falls back to full workspace scan if spatial index pruning yields 0 hits', () => {
      const line = new LineEntity(new Vec2(500, 500), new Vec2(600, 500));
      app.addEntity(line);

      // Deliberately corrupt or mock spatial index search returning an empty array
      if (app.spatialIndex) {
        app.spatialIndex.search = vi.fn().mockReturnValue([]);
      }

      // Even though spatial index returned empty, evaluatePool evaluates all entities and finds the line
      const hits = app.getAllHitsAtPoint(new Vec2(550, 500));
      expect(hits.length).toBe(1);
      expect(hits[0]).toBe(line);
    });
  });
});
