import { describe, it, expect, vi } from 'vitest';
import { Vec2 } from '../math/Vec2.js';
import { RevisionCloudEntity } from './Geometry.js';
import { DXFHandler } from '../io/DXFHandler.js';
import { jsPDF } from 'jspdf';
import { Canvas2PDFContext } from '../io/Canvas2PDFContext.js';

describe('RevisionCloudEntity Suite', () => {
  const rectPts = [
    new Vec2(100, 100),
    new Vec2(500, 100),
    new Vec2(500, 400),
    new Vec2(100, 400)
  ];

  describe('1. Construction and Default Properties', () => {
    it('should initialize with default architectural parameters', () => {
      const cloud = new RevisionCloudEntity(rectPts);
      expect(cloud.type).toBe('REVCLOUD');
      expect(cloud.points.length).toBe(4);
      expect(cloud.revisionNumber).toBe('1');
      expect(cloud.arcLength).toBe(120);
      expect(cloud.paperArcLength).toBe(3.2);
      expect(cloud.paperDeltaSize).toBe(2.2);
      expect(cloud.showDelta).toBe(true);
      expect(cloud.deltaPosition).toBeNull();
      expect(cloud.inverted).toBe(false);
      expect(cloud.style).toBe('normal');
      expect(cloud.annotative).toBe(true);
      expect(cloud.layer).toBe('A-ANNO-REVC');
    });

    it('should accept custom parameters', () => {
      const cloud = new RevisionCloudEntity(rectPts, 'B', 150, 4.0, 3.0);
      cloud.inverted = true;
      cloud.style = 'calligraphy';
      expect(cloud.revisionNumber).toBe('B');
      expect(cloud.arcLength).toBe(150);
      expect(cloud.paperArcLength).toBe(4.0);
      expect(cloud.paperDeltaSize).toBe(3.0);
      expect(cloud.inverted).toBe(true);
      expect(cloud.style).toBe('calligraphy');
    });
  });

  describe('2. Bounds & Hit Testing', () => {
    it('should compute bounding box enclosing all points with margin', () => {
      const cloud = new RevisionCloudEntity(rectPts);
      const bounds = cloud.getBounds();
      expect(bounds.min.x).toBeLessThanOrEqual(100);
      expect(bounds.min.y).toBeLessThanOrEqual(100);
      expect(bounds.max.x).toBeGreaterThanOrEqual(500);
      expect(bounds.max.y).toBeGreaterThanOrEqual(400);
    });

    it('should hit test points along the perimeter edges', () => {
      const cloud = new RevisionCloudEntity(rectPts);
      // Point on the segment (100,100) -> (500,100)
      expect(cloud.hitTest(new Vec2(300, 105), 10)).toBe(true);
      // Point far away
      expect(cloud.hitTest(new Vec2(1000, 1000), 10)).toBe(false);
    });
  });

  describe('3. Grips & Delta Badge Manipulation', () => {
    it('should generate vertex grips and delta badge grip', () => {
      const cloud = new RevisionCloudEntity(rectPts);
      const grips = cloud.getGrips();
      expect(grips.length).toBe(5); // 4 vertices + 1 delta
      const deltaGrip = grips.find(g => g.id === 'delta');
      expect(deltaGrip).toBeDefined();
      expect(deltaGrip.type).toBe('move');
      // Default delta position is (maxX + 40, maxY + 40)
      expect(deltaGrip.p.x).toBeCloseTo(540);
      expect(deltaGrip.p.y).toBeCloseTo(440);
    });

    it('should omit delta grip when showDelta is false', () => {
      const cloud = new RevisionCloudEntity(rectPts);
      cloud.showDelta = false;
      const grips = cloud.getGrips();
      expect(grips.length).toBe(4);
      expect(grips.find(g => g.id === 'delta')).toBeUndefined();
    });

    it('should reposition delta badge when setting delta grip', () => {
      const cloud = new RevisionCloudEntity(rectPts);
      const customPos = new Vec2(600, 500);
      cloud.setGrip('delta', customPos);
      expect(cloud.deltaPosition).toBeDefined();
      expect(cloud.deltaPosition.x).toBe(600);
      expect(cloud.deltaPosition.y).toBe(500);

      const grips = cloud.getGrips();
      const deltaGrip = grips.find(g => g.id === 'delta');
      expect(deltaGrip.p.x).toBe(600);
      expect(deltaGrip.p.y).toBe(500);
    });

    it('should modify vertex when setting vertex grip', () => {
      const cloud = new RevisionCloudEntity(rectPts);
      cloud.setGrip('0', new Vec2(50, 50));
      expect(cloud.points[0].x).toBe(50);
      expect(cloud.points[0].y).toBe(50);
    });
  });

  describe('4. Serialization, Clone, and JSON Round-trip', () => {
    it('should serialize and deserialize cleanly via fromJSON', () => {
      const cloud = new RevisionCloudEntity(rectPts, '3', 140, 3.5, 2.5);
      cloud.inverted = true;
      cloud.style = 'calligraphy';
      cloud.deltaPosition = new Vec2(550, 450);
      cloud.layer = 'A-ANNO-REVC';
      cloud.color = '#ffaa00';

      const json = cloud.serialize();
      expect(json.type).toBe('REVCLOUD');
      expect(json.revisionNumber).toBe('3');
      expect(json.inverted).toBe(true);
      expect(json.style).toBe('calligraphy');
      expect(json.deltaPosition).toEqual({ x: 550, y: 450 });

      const restored = RevisionCloudEntity.fromJSON(json);
      expect(restored).toBeInstanceOf(RevisionCloudEntity);
      expect(restored.points.length).toBe(4);
      expect(restored.revisionNumber).toBe('3');
      expect(restored.inverted).toBe(true);
      expect(restored.style).toBe('calligraphy');
      expect(restored.deltaPosition.x).toBe(550);
      expect(restored.deltaPosition.y).toBe(450);
      expect(restored.layer).toBe('A-ANNO-REVC');
      expect(restored.color).toBe('#ffaa00');
    });

    it('should clone accurately', () => {
      const cloud = new RevisionCloudEntity(rectPts, 'A');
      cloud.inverted = true;
      cloud.style = 'calligraphy';
      cloud.deltaPosition = new Vec2(520, 420);

      const copy = cloud.clone();
      expect(copy).not.toBe(cloud);
      expect(copy.points).not.toBe(cloud.points);
      expect(copy.points[0].x).toBe(cloud.points[0].x);
      expect(copy.revisionNumber).toBe('A');
      expect(copy.inverted).toBe(true);
      expect(copy.style).toBe('calligraphy');
      expect(copy.deltaPosition.x).toBe(520);
    });
  });

  describe('5. Rendering & Calligraphy Passes', () => {
    it('should render both normal and calligraphy styles on Mock Canvas', () => {
      const cloud = new RevisionCloudEntity(rectPts, '1');
      const ctx = {
        save: vi.fn(),
        restore: vi.fn(),
        beginPath: vi.fn(),
        moveTo: vi.fn(),
        quadraticCurveTo: vi.fn(),
        lineTo: vi.fn(),
        closePath: vi.fn(),
        stroke: vi.fn(),
        fill: vi.fn(),
        fillText: vi.fn(),
        translate: vi.fn(),
        rotate: vi.fn(),
        scale: vi.fn(),
        arc: vi.fn(),
        setLineDash: vi.fn()
      };
      const tf = {
        scale: 1,
        worldToScreen: p => p.clone()
      };

      // Normal style
      cloud.draw(ctx, tf);
      expect(ctx.stroke).toHaveBeenCalled();
      expect(ctx.fillText).toHaveBeenCalledWith('1', expect.any(Number), expect.any(Number));

      // Calligraphy style (executes 3 passes)
      ctx.stroke.mockClear();
      cloud.style = 'calligraphy';
      cloud.draw(ctx, tf);
      expect(ctx.stroke.mock.calls.length).toBeGreaterThan(1);
    });

    it('should render RevisionCloudEntity into Canvas2PDFContext without errors', () => {
      const doc = new jsPDF();
      const pdfCtx = new Canvas2PDFContext(doc, { colorMode: 'color' });
      const cloud = new RevisionCloudEntity(rectPts, '2');
      const tf = {
        scale: 0.1,
        viewportScale: 0.1,
        isViewport: true,
        isPaperSpaceViewport: true,
        isPdf: true,
        __isPdf: true,
        worldToScreen: p => new Vec2(p.x * 0.1, p.y * 0.1)
      };

      expect(() => {
        cloud.draw(pdfCtx, tf);
      }).not.toThrow();
    });
  });

  describe('6. DXF Export and Import Round-trip', () => {
    it('should export RevisionCloudEntity as bulge LWPOLYLINE and delta tag, and restore custom entity', () => {
      const cloud = new RevisionCloudEntity(rectPts, '5', 120, 3.2, 2.2);
      cloud.layer = 'A-ANNO-REVC';
      cloud.color = '#f59e0b';
      cloud.inverted = false;
      cloud.style = 'calligraphy';

      const entities = [cloud];
      const layers = new Map([
        ['A-ANNO-REVC', { color: '#f59e0b', visible: true, frozen: false }]
      ]);
      const metadata = {
        customEntities: [cloud.serialize()]
      };

      const dxf = DXFHandler.write(entities, layers, metadata);
      expect(dxf).toContain('POLYLINE');
      expect(dxf).toContain('A-ANNO-REVC');
      // Bulge code 42 with 0.700000
      expect(dxf).toMatch(/42\r?\n\s*0\.700000/);
      // Revision text
      expect(dxf).toMatch(/1\r?\n5/);

      // Parse back
      const parsed = DXFHandler.parse(dxf);
      expect(parsed.entities.length).toBe(1);
      const restored = parsed.entities[0];
      expect(restored).toBeInstanceOf(RevisionCloudEntity);
      expect(restored.revisionNumber).toBe('5');
      expect(restored.style).toBe('calligraphy');
      expect(restored.inverted).toBe(false);
    });

    it('should export inverted bulge (-0.7) when inverted is true', () => {
      const cloud = new RevisionCloudEntity(rectPts, '6');
      cloud.inverted = true;
      const entities = [cloud];
      const layers = new Map([
        ['A-ANNO-REVC', { color: '#f59e0b', visible: true, frozen: false }]
      ]);
      const metadata = { customEntities: [cloud.serialize()] };

      const dxf = DXFHandler.write(entities, layers, metadata);
      expect(dxf).toMatch(/42\r?\n-0\.700000/);
    });
  });
});
