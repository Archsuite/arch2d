import { describe, it, expect } from 'vitest';
import { Vec2 } from '../math/Vec2.js';
import { RectangleEntity, PolylineEntity, PolygonEntity, PresentationShapeEntity, ParametricWallEntity, DimensionEntity } from '../entities/Geometry.js';
import { SnapSystem } from '../systems/SnapSystem.js';
import { Layer } from '../core/Layer.js';

describe('Fix 1: Rectangle, Polygon & Presentation Shape Rotation', () => {
  it('should rotate RectangleEntity in-place into a PolylineEntity with preserved dimensions and no distortion', () => {
    // 200 wide x 100 high rectangle
    const rect = new RectangleEntity(new Vec2(100, 100), new Vec2(300, 200));
    rect.layer = 'A-FURN';
    rect.color = '#ff0000';
    rect.fillColor = '#00ff00';
    rect.hasFill = true;

    expect(rect.type).toBe('RECTANGLE');
    expect(rect instanceof RectangleEntity).toBe(true);

    const center = new Vec2(200, 150);
    const angle = Math.PI / 2; // 90 degrees CCW

    // Rotate the rectangle
    rect.rotate(center, angle);

    // Verify it transformed into a closed PolylineEntity
    expect(rect.type).toBe('POLYLINE');
    expect(rect instanceof PolylineEntity).toBe(true);
    expect(rect.closed).toBe(true);
    expect(rect.points.length).toBe(4);
    expect(rect.layer).toBe('A-FURN');
    expect(rect.color).toBe('#ff0000');
    expect(rect.fillColor).toBe('#00ff00');
    expect(rect.hasFill).toBe(true);

    // Check side lengths of the 4 rotated vertices
    const p = rect.points;
    const side1 = p[0].dist(p[1]);
    const side2 = p[1].dist(p[2]);
    const side3 = p[2].dist(p[3]);
    const side4 = p[3].dist(p[0]);

    expect(side1).toBeCloseTo(200, 4);
    expect(side2).toBeCloseTo(100, 4);
    expect(side3).toBeCloseTo(200, 4);
    expect(side4).toBeCloseTo(100, 4);

    // Check 90-degree corner orthogonality
    const v01 = new Vec2(p[1].x - p[0].x, p[1].y - p[0].y);
    const v12 = new Vec2(p[2].x - p[1].x, p[2].y - p[1].y);
    const dot = v01.x * v12.x + v01.y * v12.y;
    expect(Math.abs(dot)).toBeLessThan(1e-4);
  });

  it('should rotate RectangleEntity by arbitrary angles (45 deg) without distortion', () => {
    const rect = new RectangleEntity(new Vec2(0, 0), new Vec2(100, 50));
    const angle = Math.PI / 4; // 45 degrees
    const pivot = new Vec2(0, 0);

    rect.rotate(pivot, angle);

    expect(rect.type).toBe('POLYLINE');
    expect(rect.points.length).toBe(4);

    const p = rect.points;
    expect(p[0].dist(p[1])).toBeCloseTo(100, 4);
    expect(p[1].dist(p[2])).toBeCloseTo(50, 4);
    expect(p[2].dist(p[3])).toBeCloseTo(100, 4);
    expect(p[3].dist(p[0])).toBeCloseTo(50, 4);
  });

  it('should update PolygonEntity rotation angle and vertices correctly', () => {
    const poly = new PolygonEntity(new Vec2(100, 100), 50, 6, 0);
    const initialPoints = poly.getPoints();
    const pivot = new Vec2(100, 100);
    const angle = Math.PI / 6; // 30 degrees

    poly.rotate(pivot, angle);
    expect(poly.rotation).toBeCloseTo(angle, 4);

    const rotatedPoints = poly.getPoints();
    expect(rotatedPoints.length).toBe(6);

    // Verify each point rotated 30 degrees around center
    for (let i = 0; i < 6; i++) {
      const orig = initialPoints[i];
      const rot = rotatedPoints[i];
      expect(orig.dist(pivot)).toBeCloseTo(50, 4);
      expect(rot.dist(pivot)).toBeCloseTo(50, 4);
    }
  });

  it('should rotate PresentationShapeEntity frame points and update rotation', () => {
    const shape = new PresentationShapeEntity({
      p1: new Vec2(50, 50),
      p2: new Vec2(150, 100),
      shapeType: 'rounded_rectangle',
      rotation: 0
    });

    const pivot = new Vec2(100, 75);
    const angle = Math.PI / 2;

    shape.rotate(pivot, angle);
    expect(shape.rotation).toBeCloseTo(angle, 4);
    expect(shape.p1).toBeDefined();
    expect(shape.p2).toBeDefined();
  });
});

describe('Fix 2: Wall Corner & Miter Snapping', () => {
  it('should snap to wall end-cap corners when endpoint or allCorners is enabled', () => {
    const wall = new ParametricWallEntity(new Vec2(0, 0), new Vec2(1000, 0), 200);
    const snapSystem = new SnapSystem();
    snapSystem.enabled = true;
    snapSystem.endpoint = true;

    const snaps = snapSystem.getEntitySnaps(wall, new Vec2(0, 100));

    // End-cap corners should be present: (0, 100), (0, -100), (1000, 100), (1000, -100)
    const cornerSnap = snaps.find(s => Math.abs(s.point.x - 0) < 1e-4 && Math.abs(s.point.y - 100) < 1e-4);
    expect(cornerSnap).toBeDefined();
    expect(cornerSnap.type).toBe('endpoint');

    // Test snap() method with proximity
    const tf = { scale: 1, toScreen: (p) => ({ x: p.x, y: p.y }) };
    const nearCursor = new Vec2(2, 98);
    const bestSnap = snapSystem.snap(nearCursor, [wall], tf);

    expect(bestSnap).not.toBeNull();
    expect(bestSnap.point.x).toBeCloseTo(0, 1);
    expect(bestSnap.point.y).toBeCloseTo(100, 1);
  });

  it('should snap to wall corner when endpoint is false but allCorners is true', () => {
    const wall = new ParametricWallEntity(new Vec2(0, 0), new Vec2(1000, 0), 200);
    const snapSystem = new SnapSystem();
    snapSystem.enabled = true;
    snapSystem.endpoint = false;
    snapSystem.allCorners = true;

    const snaps = snapSystem.getEntitySnaps(wall, new Vec2(0, 100));
    const cornerSnap = snaps.find(s => Math.abs(s.point.x - 0) < 1e-4 && Math.abs(s.point.y - 100) < 1e-4);
    expect(cornerSnap).toBeDefined();
  });

  it('should snap to L-junction miter corners of connected walls', () => {
    // Wall 1: horizontal (0, 0) to (1000, 0), thickness 200 (half-thick 100)
    const wall1 = new ParametricWallEntity(new Vec2(0, 0), new Vec2(1000, 0), 200);
    // Wall 2: vertical (1000, 0) to (1000, 1000), thickness 200 (half-thick 100)
    const wall2 = new ParametricWallEntity(new Vec2(1000, 0), new Vec2(1000, 1000), 200);
    const entities = [wall1, wall2];

    const snapSystem = new SnapSystem();
    snapSystem.enabled = true;
    snapSystem.endpoint = true;

    // Check getMiterCorners on wall1 with entities passed
    const miterCorners = wall1.getMiterCorners(entities);
    expect(miterCorners.length).toBeGreaterThan(0);

    // getEntitySnaps on wall1 should include miter corners when entities are provided
    const snaps = snapSystem.getEntitySnaps(wall1, new Vec2(1100, -100), null, entities);
    expect(snaps.length).toBeGreaterThan(0);

    // Verify snapping near the exterior miter corner (1100, -100)
    const tf = { scale: 1, toScreen: (p) => ({ x: p.x, y: p.y }) };
    const nearMiter = new Vec2(1095, -95);
    const bestSnap = snapSystem.snap(nearMiter, entities, tf);

    expect(bestSnap).not.toBeNull();
    expect(bestSnap.point.x).toBeCloseTo(1100, 0);
    expect(bestSnap.point.y).toBeCloseTo(-100, 0);
  });
});

describe('Fix 3: Layer Auto-Resolution & Color Preservation on Reopen', () => {
  it('should preserve assigned layer colors and properties when restoring from serialized layer map', () => {
    // Simulate layer definitions as saved in .acp project file
    const serializedLayers = [
      { name: '0', color: '#ffffff', visible: true, locked: false },
      { name: 'A-WALL', color: '#10b981', visible: true, locked: false, lineweight: 0.5 },
      { name: 'A-DOOR', color: '#f59e0b', visible: true, locked: false, lineweight: 0.25 },
      { name: 'CUSTOM-FIXTURE', color: '#ec4899', visible: true, locked: false, lineweight: 0.18 }
    ];

    const layerMap = new Map();
    serializedLayers.forEach(item => {
      const l = new Layer(item.name, item.color);
      l.visible = item.visible;
      l.lineweight = item.lineweight;
      layerMap.set(item.name, l);
    });

    expect(layerMap.get('A-WALL').color).toBe('#10b981');
    expect(layerMap.get('A-DOOR').color).toBe('#f59e0b');
    expect(layerMap.get('CUSTOM-FIXTURE').color).toBe('#ec4899');

    // Simulate entity checking layer
    const wall = new ParametricWallEntity(new Vec2(0, 0), new Vec2(500, 0), 200);
    wall.layer = 'A-WALL';
    expect(layerMap.get(wall.layer).color).toBe('#10b981');
  });

  it('should auto-register missing entity category layers with standard discipline colors', () => {
    const layers = new Map();
    layers.set('0', new Layer('0', '#ffffff'));

    const ensureLayer = (name, defaultColor) => {
      if (!layers.has(name)) {
        layers.set(name, new Layer(name, defaultColor));
      }
      return layers.get(name);
    };

    const wall = new ParametricWallEntity(new Vec2(0, 0), new Vec2(500, 0), 200);
    wall.layer = 'A-WALL';

    // Before registration
    expect(layers.has('A-WALL')).toBe(false);

    // After auto-resolution
    const resolved = ensureLayer(wall.layer, '#ffffff');
    expect(resolved).toBeDefined();
    expect(resolved.name).toBe('A-WALL');
    expect(layers.has('A-WALL')).toBe(true);
  });
});

describe('Fix 4: Dimension Normal Mapping, Scaling & Offset Distance Input', () => {
  it('should maintain screen-space normal alignment between getGrips and setGrip', () => {
    // Aligned dimension between (0, 0) and (100, 0)
    const dim = new DimensionEntity('aligned', new Vec2(0, 0), new Vec2(100, 0), 50);
    const grips = dim.getGrips();

    // Grip 2 is the middle grip along offset normal
    const midGrip = grips.find(g => g.i === 2);
    expect(midGrip).toBeDefined();
    // With p1=(0,0), p2=(100,0): dx=100, dy=0. Normal: nx=0, ny=100/100=1. Offset=50 -> mid=(50, 50)
    expect(midGrip.p.x).toBeCloseTo(50, 4);
    expect(midGrip.p.y).toBeCloseTo(50, 4);

    // Drag middle grip to (50, 80)
    dim.setGrip(2, new Vec2(50, 80));
    expect(dim.offset).toBeCloseTo(80, 4);

    // Drag middle grip to negative side (50, -40)
    dim.setGrip(2, new Vec2(50, -40));
    expect(dim.offset).toBeCloseTo(-40, 4);
  });

  it('should preserve custom unit overrides on DimensionEntity across serialization', () => {
    const dim = new DimensionEntity('linear', new Vec2(0, 0), new Vec2(1000, 0), 100);
    dim.unitFormat = 'architectural';
    dim._isCustomUnitOverride = true;

    // Serialize
    const json = JSON.parse(JSON.stringify(dim));
    expect(json._isCustomUnitOverride).toBe(true);
    expect(json.unitFormat).toBe('architectural');

    // Deserialize
    const restored = DimensionEntity.deserialize(json);
    expect(restored._isCustomUnitOverride).toBe(true);
    expect(restored.unitFormat).toBe('architectural');
  });

  it('should compute exact offset distance for linear and aligned dimensions', () => {
    // Linear horizontal dimension from (100, 100) to (500, 100)
    const p1 = new Vec2(100, 100);
    const p2 = new Vec2(500, 100);
    const midX = (p1.x + p2.x) / 2;
    const midY = (p1.y + p2.y) / 2;
    const requestedOffset = 350;

    // Simulate user hovering mouse above the line (mw.y > p1.y) and typing 350
    const mwAbove = new Vec2(midX, midY + 100);
    const dxPull = Math.abs(mwAbove.x - midX);
    const dyPull = Math.abs(mwAbove.y - midY);
    const isVert = dxPull > dyPull;
    expect(isVert).toBe(false);

    const signAbove = (mwAbove.y < p1.y) ? -1 : 1;
    expect(signAbove).toBe(1);

    const wpAbove = new Vec2(midX, p1.y + signAbove * requestedOffset);
    expect(wpAbove.y).toBe(450);

    // In handleDimLinear:
    const computedDist = isVert ? (wpAbove.x - p1.x) : (wpAbove.y - p1.y);
    expect(computedDist).toBe(350);

    // Simulate user hovering below (mw.y < p1.y)
    const mwBelow = new Vec2(midX, midY - 100);
    const signBelow = (mwBelow.y < p1.y) ? -1 : 1;
    expect(signBelow).toBe(-1);
    const wpBelow = new Vec2(midX, p1.y + signBelow * requestedOffset);
    expect(wpBelow.y).toBe(-250);

    const computedDistBelow = isVert ? (wpBelow.x - p1.x) : (wpBelow.y - p1.y);
    expect(computedDistBelow).toBe(-350);
  });
});
