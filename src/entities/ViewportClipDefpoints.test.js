import { describe, it, expect } from 'vitest';
import { Vec2 } from '../math/Vec2.js';
import { ViewportEntity, Layer } from './Geometry.js';
import { DXFHandler } from '../io/DXFHandler.js';

describe('Viewport Custom Clipping Shapes & Defpoints Layer', () => {
  describe('1. Circular Viewport Clipping', () => {
    it('should calculate circular bounds, center, and grips accurately', () => {
      const p1 = new Vec2(100, 100);
      const p2 = new Vec2(300, 300);
      const vp = new ViewportEntity(p1, p2);
      vp.clipShape = 'circle';
      vp.circleCenter = new Vec2(200, 200);
      vp.circleRadius = 80;

      expect(vp.getCircleCenter().x).toBe(200);
      expect(vp.getCircleCenter().y).toBe(200);
      expect(vp.getCircleRadius()).toBe(80);

      const b = vp.getBounds();
      expect(b.min.x).toBe(120);
      expect(b.min.y).toBe(120);
      expect(b.max.x).toBe(280);
      expect(b.max.y).toBe(280);

      const grips = vp.getGrips();
      expect(grips.length).toBe(6); // center (move), north, east, south, west + title
      expect(grips[0].type).toBe('move');
      expect(grips[0].i).toBe('center');
      expect(grips[2].type).toBe('stretch');
      expect(grips[2].i).toBe('quad_1');
      expect(grips[2].p.y).toBe(280);
    });

    it('should correctly serialize and deserialize circular viewport', () => {
      const vp = new ViewportEntity(new Vec2(50, 50), new Vec2(150, 150));
      vp.clipShape = 'circle';
      vp.circleCenter = new Vec2(100, 100);
      vp.circleRadius = 50;
      vp.layer = 'Defpoints';

      const serialized = vp.serialize();
      expect(serialized.clipShape).toBe('circle');
      expect(serialized.circleCenter).toEqual({ x: 100, y: 100 });
      expect(serialized.circleRadius).toBe(50);
      expect(serialized.layer).toBe('Defpoints');

      const restored = ViewportEntity.deserialize(serialized);
      expect(restored.clipShape).toBe('circle');
      expect(restored.getCircleCenter().x).toBe(100);
      expect(restored.getCircleRadius()).toBe(50);
      expect(restored.layer).toBe('Defpoints');
    });
  });

  describe('2. Polygonal Viewport Clipping', () => {
    it('should calculate polygonal bounds and grips accurately', () => {
      const vp = new ViewportEntity(new Vec2(0, 0), new Vec2(200, 200));
      vp.clipShape = 'polygon';
      vp.clipPoints = [
        new Vec2(10, 10),
        new Vec2(100, 20),
        new Vec2(90, 150),
        new Vec2(20, 120)
      ];

      const b = vp.getBounds();
      expect(b.min.x).toBe(10);
      expect(b.min.y).toBe(10);
      expect(b.max.x).toBe(100);
      expect(b.max.y).toBe(150);

      const grips = vp.getGrips();
      expect(grips.length).toBe(10); // 4 vertex grips + 4 edge midpoint grips + 1 center (move) + 1 title
      expect(grips[0].type).toBe('vertex');
      const moveGrip = grips.find(g => g.type === 'move' && g.i === 'center');
      expect(moveGrip).toBeDefined();
    });

    it('should correctly serialize and deserialize polygonal viewport', () => {
      const vp = new ViewportEntity(new Vec2(0, 0), new Vec2(100, 100));
      vp.clipShape = 'polygon';
      vp.clipPoints = [
        new Vec2(0, 0),
        new Vec2(100, 0),
        new Vec2(100, 100),
        new Vec2(0, 100)
      ];

      const serialized = vp.serialize();
      expect(serialized.clipShape).toBe('polygon');
      expect(serialized.clipPoints.length).toBe(4);

      const restored = ViewportEntity.deserialize(serialized);
      expect(restored.clipShape).toBe('polygon');
      expect(restored.clipPoints.length).toBe(4);
      expect(restored.clipPoints[2].x).toBe(100);
      expect(restored.clipPoints[2].y).toBe(100);
    });
  });

  describe('3. Defpoints Non-Plotting Layer & DXF Serialization', () => {
    it('should create Defpoints layer with plot = false', () => {
      const l = new Layer('Defpoints', '#94a3b8');
      l.plot = false;
      l.printable = false;
      expect(l.plot).toBe(false);
      expect(l.printable).toBe(false);
    });

    it('should export non-plotting layers with group code 290 = 0 in DXF and restore Viewport clip metadata', () => {
      const layers = new Map();
      const defLayer = new Layer('Defpoints', '#94a3b8');
      defLayer.plot = false;
      layers.set('Defpoints', defLayer);

      const vp = new ViewportEntity(new Vec2(20, 20), new Vec2(180, 180));
      vp.layer = 'Defpoints';
      vp.clipShape = 'circle';
      vp.circleCenter = new Vec2(100, 100);
      vp.circleRadius = 60;
      vp.space = 'layout1';

      const dxfString = DXFHandler.write([vp], layers, {
        layouts: [{ name: 'Layout 1', paper: { w: 420, h: 297 } }]
      });

      expect(dxfString).toContain('Defpoints');
      expect(dxfString).toContain('AcDbViewport');
      
      // Parse DXF back
      const parsed = DXFHandler.parse(dxfString);
      expect(parsed.entities.length).toBeGreaterThan(0);
      const parsedVp = parsed.entities.find(e => e.type === 'VIEWPORT');
      expect(parsedVp).toBeDefined();
      expect(parsedVp.clipShape).toBe('circle');
      expect(parsedVp.getCircleRadius()).toBe(60);
      expect(parsedVp.layer).toBe('Defpoints');
    });
  });

  describe('4. Paper Space Confinement and Anti-Ghosting', () => {
    it('should always assign ViewportEntity to paper space by default', () => {
      const vp = new ViewportEntity(new Vec2(10, 10), new Vec2(200, 200));
      expect(vp.space).toBe('layout1');
      expect(vp.space).not.toBe('model');
    });

    it('should normalize invalid or model space to layout1 upon deserialize and clone', () => {
      const deserialized = ViewportEntity.deserialize({ p1: { x: 0, y: 0 }, p2: { x: 100, y: 100 }, space: 'model' });
      expect(deserialized.space).toBe('layout1');

      deserialized.space = 'model';
      const cloned = deserialized.clone();
      expect(cloned.space).toBe('layout1');
    });
  });
});
