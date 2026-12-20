import { describe, it, expect } from 'vitest';
import { Vec2 } from '../math/Vec2.js';
import { FloorEntity, HATCH_PATTERN_DEFINITIONS } from './Geometry.js';
import { DXFHandler } from '../io/DXFHandler.js';

describe('Floor Finish & Vector Hatch Engine', () => {
  it('should have all 7 ordered categories in HATCH_PATTERN_DEFINITIONS', () => {
    const categories = HATCH_PATTERN_DEFINITIONS.map(c => c.category);
    expect(categories.slice(0, 7)).toEqual([
      'Wood Floor Patterns',
      'Tile Patterns',
      'Concrete Patterns',
      'Sand Patterns',
      'Pavers Patterns',
      'Grass & Landscape',
      'Carpet & Textiles'
    ]);

    const allPatternIds = HATCH_PATTERN_DEFINITIONS.flatMap(c => c.patterns.map(p => p.id));
    const expectedPatterns = [
      // 1. Wood
      'plank_running', 'herringbone', 'chevron', 'parquet_basket', 'wood_strip',
      // 2. Tile
      'tile_grid', 'subway', 'diagonal_grid', 'hexagon', 'stack_tile',
      // 3. Concrete
      'concrete', 'terrazzo', 'microcement',
      // 4. Sand
      'sand', 'plaster_stipple',
      // 5. Pavers
      'pavers', 'basketweave', 'cobblestone',
      // 6. Grass
      'grass', 'turf_grid',
      // 7. Carpet
      'carpet', 'carpet_tile'
    ];

    expectedPatterns.forEach(pat => {
      expect(allPatternIds).toContain(pat);
    });
  });

  it('should create and clone FloorEntity for all 7 pattern categories', () => {
    const pts = [new Vec2(0, 0), new Vec2(3000, 0), new Vec2(3000, 2000), new Vec2(0, 2000)];
    const patterns = [
      'plank_running', 'herringbone', 'chevron', 'parquet_basket', 'wood_strip',
      'tile_grid', 'subway', 'diagonal_grid', 'hexagon', 'stack_tile',
      'concrete', 'terrazzo', 'microcement',
      'sand', 'plaster_stipple',
      'pavers', 'basketweave', 'cobblestone',
      'grass', 'turf_grid',
      'carpet', 'carpet_tile'
    ];

    patterns.forEach(pat => {
      const floor = new FloorEntity(pts, pat, 600, 600, 0);
      expect(floor.pattern).toBe(pat);
      expect(floor.boundaryPoints.length).toBe(4);
      expect(floor.boundaryPoints[0] instanceof Vec2).toBe(true);

      const clone = floor.clone();
      expect(clone.pattern).toBe(pat);
      expect(clone.boundaryPoints[0] instanceof Vec2).toBe(true);
      expect(clone.boundaryPoints[0].x).toBe(0);
      expect(clone.boundaryPoints[2].x).toBe(3000);
    });
  });

  it('should serialize and deserialize FloorEntity texture and vector settings losslessly', () => {
    const pts = [new Vec2(100, 100), new Vec2(4000, 100), new Vec2(4000, 3000), new Vec2(100, 3000)];
    const floor = new FloorEntity(pts, 'chevron', 900, 150, 45);
    floor.textureMode = 'texture';
    floor.textureImageSrc = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
    floor.fitMode = 'repeat';
    floor.materialName = 'Natural Chevron Oak';
    floor.runningOffset = 0.5;
    floor.fillColor = 'none';
    floor.strokeColor = '#b45309';
    floor.fillOpacity = 0.8;
    floor.origin = new Vec2(200, 200);

    const serialized = floor.serialize();
    expect(serialized.type).toBe('FLOOR');
    expect(serialized.textureMode).toBe('texture');
    expect(serialized.textureImageSrc).toBe(floor.textureImageSrc);
    expect(serialized.fitMode).toBe('repeat');
    expect(serialized.pattern).toBe('chevron');
    expect(serialized.tileWidth).toBe(900);
    expect(serialized.tileHeight).toBe(150);
    expect(serialized.angle).toBe(45);
    expect(serialized.origin).toEqual({ x: 200, y: 200 });

    const deserialized = FloorEntity.deserialize(serialized);
    expect(deserialized.textureMode).toBe('texture');
    expect(deserialized.textureImageSrc).toBe(floor.textureImageSrc);
    expect(deserialized.fitMode).toBe('repeat');
    expect(deserialized.pattern).toBe('chevron');
    expect(deserialized.tileWidth).toBe(900);
    expect(deserialized.tileHeight).toBe(150);
    expect(deserialized.angle).toBe(45);
    expect(deserialized.boundaryPoints[0] instanceof Vec2).toBe(true);
    expect(deserialized.origin instanceof Vec2).toBe(true);
    expect(deserialized.origin.x).toBe(200);
    expect(deserialized.origin.y).toBe(200);
  });

  it('should round-trip FloorEntity through DXFHandler without losing texture or vector coordinates', () => {
    const pts = [new Vec2(0, 0), new Vec2(5000, 0), new Vec2(5000, 4000), new Vec2(0, 4000)];
    const floor = new FloorEntity(pts, 'herringbone', 600, 100, 0);
    floor.textureMode = 'texture';
    floor.textureImageSrc = '/textures/floors/walnut.png';
    floor.fitMode = 'fit';
    floor.materialName = 'Luxury Walnut Herringbone';

    const serialized = floor.serialize();
    const parsed = DXFHandler.deserializeEntity(serialized);

    expect(parsed).not.toBeNull();
    expect(parsed.type).toBe('FLOOR');
    expect(parsed.textureMode).toBe('texture');
    expect(parsed.textureImageSrc).toBe('/textures/floors/walnut.png');
    expect(parsed.fitMode).toBe('fit');
    expect(parsed.materialName).toBe('Luxury Walnut Herringbone');
    expect(parsed.pattern).toBe('herringbone');
    expect(parsed.tileWidth).toBe(600);
    expect(parsed.tileHeight).toBe(100);
    expect(parsed.boundaryPoints.length).toBe(4);
    expect(parsed.boundaryPoints[0] instanceof Vec2).toBe(true);
    expect(parsed.boundaryPoints[2].x).toBe(5000);
    expect(parsed.boundaryPoints[2].y).toBe(4000);
  });

  it('should gracefully handle expired blob URLs and invalid textures without crashing', () => {
    const pts = [new Vec2(0, 0), new Vec2(1000, 0), new Vec2(1000, 1000), new Vec2(0, 1000)];
    const data = {
      type: 'FLOOR',
      boundaryPoints: pts.map(p => ({ x: p.x, y: p.y })),
      textureMode: 'texture',
      textureImageSrc: 'blob:http://localhost:5173/nonexistent-uuid-1234',
      pattern: 'tile_grid',
      tileWidth: 600,
      tileHeight: 600
    };

    const ent = FloorEntity.deserialize(data);
    expect(ent.textureMode).toBe('vector');

    // Simulate mock drawing with invalid image to verify it does not throw
    const mockCtx = {
      save: () => {},
      restore: () => {},
      beginPath: () => {},
      closePath: () => {},
      moveTo: () => {},
      lineTo: () => {},
      rect: () => {},
      fill: () => {},
      stroke: () => {},
      clip: () => {}
    };
    const mockTf = {
      scale: 1,
      worldToScreen: p => ({ x: p.x, y: p.y })
    };

    expect(() => ent.draw(mockCtx, mockTf)).not.toThrow();
  });

  it('should support solid fill color mode on FloorEntity and render correctly', () => {
    const pts = [new Vec2(0, 0), new Vec2(2000, 0), new Vec2(2000, 2000), new Vec2(0, 2000)];
    const floor = new FloorEntity(pts, 'solid', 1000, 1000, 0);
    floor.textureMode = 'solid';
    floor.solidFillColor = '#059669';

    expect(floor.textureMode).toBe('solid');
    expect(floor.solidFillColor).toBe('#059669');

    let filledWith = null;
    let strokeWith = null;
    const mockCtx = {
      save: () => {},
      restore: () => {},
      beginPath: () => {},
      closePath: () => {},
      moveTo: () => {},
      lineTo: () => {},
      fill: () => { filledWith = mockCtx.fillStyle; },
      stroke: () => { strokeWith = mockCtx.strokeStyle; }
    };
    const mockTf = {
      scale: 1,
      worldToScreen: p => ({ x: p.x, y: p.y })
    };

    expect(() => floor.draw(mockCtx, mockTf)).not.toThrow();
    expect(filledWith).toBe('#059669');

    // Test serialization & deserialization in solid mode
    const serialized = floor.serialize();
    expect(serialized.textureMode).toBe('solid');
    expect(serialized.solidFillColor).toBe('#059669');

    const deserialized = FloorEntity.deserialize(serialized);
    expect(deserialized.textureMode).toBe('solid');
    expect(deserialized.solidFillColor).toBe('#059669');
  });
});

