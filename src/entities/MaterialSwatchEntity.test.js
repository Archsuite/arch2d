import { describe, it, expect } from 'vitest';
import { Vec2 } from '../math/Vec2.js';
import { MaterialSwatchEntity } from './Geometry.js';
import { DXFHandler } from '../io/DXFHandler.js';

describe('MaterialSwatchEntity 1:1 Scale Freeform Layout Moodboards', () => {
  it('should construct with default values and calculate correct bounds', () => {
    const pos = new Vec2(50, 100);
    const swatch = new MaterialSwatchEntity(pos, 60, 80, {
      shape: 'rounded',
      code: 'WD-01',
      title: 'White Natural Oak',
      subtitle: 'Quarter-Sawn Engineered Plank',
      finish: 'Matte Hardwax Oil',
      imageSrc: 'data:image/png;base64,sampleImageData'
    });

    expect(swatch.type).toBe('MATERIAL_SWATCH');
    expect(swatch.width).toBe(60);
    expect(swatch.height).toBe(80);
    expect(swatch.shape).toBe('rounded');
    expect(swatch.code).toBe('WD-01');

    const bounds = swatch.getBounds();
    expect(bounds.min.x).toBe(50);
    expect(bounds.min.y).toBe(20); // 100 - 80
    expect(bounds.max.x).toBe(110); // 50 + 60
    expect(bounds.max.y).toBe(100);

    expect(swatch.hitTest(new Vec2(70, 50))).toBe(true);
    expect(swatch.hitTest(new Vec2(200, 200))).toBe(false);
  });

  it('should return grips for rectangular and circular swatch shapes', () => {
    const rectSwatch = new MaterialSwatchEntity(new Vec2(0, 100), 60, 80, { shape: 'rounded' });
    const rectGrips = rectSwatch.getGrips();
    expect(rectGrips.length).toBe(9);
    expect(rectGrips.find(g => g.id === 'center')).toBeDefined();
    expect(rectGrips.find(g => g.id === 'bottom-right')).toBeDefined();

    const circleSwatch = new MaterialSwatchEntity(new Vec2(0, 100), 60, 60, { shape: 'circle' });
    const circleGrips = circleSwatch.getGrips();
    expect(circleGrips.length).toBe(5);
    expect(circleGrips.find(g => g.id === 'center')).toBeDefined();
    expect(circleGrips.find(g => g.id === 'right')).toBeDefined();
  });

  it('should interactively resize and move via setGrip', () => {
    const swatch = new MaterialSwatchEntity(new Vec2(100, 200), 60, 80);
    
    // Test moving center
    swatch.setGrip('center', new Vec2(150, 180));
    expect(swatch.position.x).toBe(120); // Moved +20 in x
    expect(swatch.position.y).toBe(220); // Moved +60 in y

    // Test stretching bottom-right
    swatch.setGrip('bottom-right', new Vec2(240, 100));
    expect(swatch.width).toBe(120);
    expect(swatch.height).toBe(120);
  });

  it('should losslessly serialize and deserialize via DXFHandler', () => {
    const original = new MaterialSwatchEntity(new Vec2(25, 75), 110, 70, {
      shape: 'rect',
      borderRadius: 4.5,
      code: 'STN-02',
      title: 'Calacatta Viola',
      subtitle: 'Bookmatched Honed Slab',
      finish: 'Satin Honed',
      manufacturer: 'Antolini Italy',
      captionStyle: 'card',
      imageSrc: 'data:image/jpeg;base64,textureMock',
      fallbackColor: '#543d46',
      borderWidth: 0.35,
      space: 'Layout 1'
    });

    const serialized = original.serialize();
    expect(serialized.type).toBe('MATERIAL_SWATCH');
    expect(serialized.code).toBe('STN-02');
    expect(serialized.imageSrc).toBe('data:image/jpeg;base64,textureMock');
    expect(serialized.space).toBe('Layout 1');

    const deserialized = DXFHandler.deserializeEntity(serialized);
    expect(deserialized).not.toBeNull();
    expect(deserialized instanceof MaterialSwatchEntity).toBe(true);
    expect(deserialized.title).toBe('Calacatta Viola');
    expect(deserialized.manufacturer).toBe('Antolini Italy');
    expect(deserialized.width).toBe(110);
    expect(deserialized.height).toBe(70);
    expect(deserialized.captionStyle).toBe('card');
  });

  it('should draw on mock canvas context without exceptions', () => {
    const swatch = new MaterialSwatchEntity(new Vec2(10, 50), 60, 80, {
      code: 'WD-01',
      title: 'Oak Plank',
      captionStyle: 'card'
    });

    const mockCtx = {
      save: () => {},
      restore: () => {},
      translate: () => {},
      beginPath: () => {},
      closePath: () => {},
      arc: () => {},
      rect: () => {},
      roundRect: () => {},
      fill: () => {},
      stroke: () => {},
      clip: () => {},
      fillRect: () => {},
      strokeRect: () => {},
      moveTo: () => {},
      lineTo: () => {},
      measureText: (text) => ({ width: text.length * 6 }),
      fillText: () => {}
    };

    const mockTf = {
      scale: 1.0,
      worldToScreen: (p) => ({ x: p.x, y: p.y })
    };

    expect(() => swatch.draw(mockCtx, mockTf)).not.toThrow();
  });
});
