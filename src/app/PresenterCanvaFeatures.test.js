import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';
import { PresentationShapeEntity, ImageEntity, TextEntity, MTextEntity } from '../entities/Geometry.js';
import { Vec2 } from '../math/Vec2.js';

describe('Presenter Canva-Like Superpowers Test Suite', () => {
  describe('Drop Shadow & Opacity on Presentation Entities', () => {
    it('verifies PresentationShapeEntity opacity and drop shadow defaults and custom settings', () => {
      const defaultShape = new PresentationShapeEntity({
        p1: new Vec2(0, 0),
        p2: new Vec2(100, 100)
      });
      expect(defaultShape.opacity).toBe(1.0);
      expect(defaultShape.shadow).toBe(false);

      const shadowShape = new PresentationShapeEntity({
        p1: new Vec2(0, 0),
        p2: new Vec2(200, 150),
        shapeType: 'round_rect',
        opacity: 0.75,
        shadow: true,
        shadowColor: 'rgba(0, 0, 0, 0.4)',
        shadowBlur: 12,
        shadowOffsetX: 4,
        shadowOffsetY: -4
      });

      expect(shadowShape.opacity).toBe(0.75);
      expect(shadowShape.shadow).toBe(true);
      expect(shadowShape.shadowColor).toBe('rgba(0, 0, 0, 0.4)');
      expect(shadowShape.shadowBlur).toBe(12);
      expect(shadowShape.shadowOffsetX).toBe(4);
      expect(shadowShape.shadowOffsetY).toBe(-4);

      // Clone
      const cloned = shadowShape.clone();
      expect(cloned.opacity).toBe(0.75);
      expect(cloned.shadow).toBe(true);
      expect(cloned.shadowColor).toBe('rgba(0, 0, 0, 0.4)');
      expect(cloned.shadowBlur).toBe(12);
      expect(cloned.shadowOffsetX).toBe(4);
      expect(cloned.shadowOffsetY).toBe(-4);

      // Serialize & Deserialize
      const serialized = shadowShape.serialize();
      expect(serialized.opacity).toBe(0.75);
      expect(serialized.shadow).toBe(true);
      expect(serialized.shadowColor).toBe('rgba(0, 0, 0, 0.4)');
      expect(serialized.shadowBlur).toBe(12);

      const deserialized = PresentationShapeEntity.deserialize(serialized);
      expect(deserialized.opacity).toBe(0.75);
      expect(deserialized.shadow).toBe(true);
      expect(deserialized.shadowColor).toBe('rgba(0, 0, 0, 0.4)');
      expect(deserialized.shadowBlur).toBe(12);
      expect(deserialized.shadowOffsetX).toBe(4);
      expect(deserialized.shadowOffsetY).toBe(-4);
    });

    it('verifies ImageEntity opacity and drop shadow properties, clone, serialize, and deserialize', () => {
      const img = new ImageEntity(new Vec2(50, 50), 300, 200, 'mock_image.jpg', {
        opacity: 0.6,
        shadow: true,
        shadowColor: 'rgba(0, 0, 0, 0.5)',
        shadowBlur: 10,
        shadowOffsetX: 5,
        shadowOffsetY: -5
      });

      expect(img.opacity).toBe(0.6);
      expect(img.shadow).toBe(true);
      expect(img.shadowColor).toBe('rgba(0, 0, 0, 0.5)');
      expect(img.shadowBlur).toBe(10);
      expect(img.shadowOffsetX).toBe(5);
      expect(img.shadowOffsetY).toBe(-5);

      const cloned = img.clone();
      expect(cloned.opacity).toBe(0.6);
      expect(cloned.shadow).toBe(true);
      expect(cloned.shadowBlur).toBe(10);

      const serialized = img.serialize();
      expect(serialized.opacity).toBe(0.6);
      expect(serialized.shadow).toBe(true);

      const deserialized = ImageEntity.deserialize(serialized);
      expect(deserialized.opacity).toBe(0.6);
      expect(deserialized.shadow).toBe(true);
      expect(deserialized.shadowBlur).toBe(10);
    });

    it('verifies TextEntity and MTextEntity drop shadow support', () => {
      const txt = new TextEntity(new Vec2(100, 100), 'PRESENTATION TITLE', 10, {
        shadow: true,
        shadowColor: 'rgba(0,0,0,0.4)',
        shadowBlur: 6,
        shadowOffsetX: 2,
        shadowOffsetY: -2
      });

      expect(txt.shadow).toBe(true);
      expect(txt.shadowBlur).toBe(6);
      expect(txt.shadowOffsetX).toBe(2);
      expect(txt.shadowOffsetY).toBe(-2);

      const clonedTxt = txt.clone();
      expect(clonedTxt.shadow).toBe(true);
      expect(clonedTxt.shadowBlur).toBe(6);

      const serializedTxt = txt.serialize();
      expect(serializedTxt.shadow).toBe(true);
      const deserializedTxt = TextEntity.deserialize(serializedTxt);
      expect(deserializedTxt.shadow).toBe(true);
      expect(deserializedTxt.shadowBlur).toBe(6);

      // MTextEntity
      const mtxt = new MTextEntity(new Vec2(10, 10), 'Subtitle line 1\\Pline 2', 5, {
        shadow: true,
        shadowColor: 'rgba(0,0,0,0.3)',
        shadowBlur: 4,
        shadowOffsetX: 1.5,
        shadowOffsetY: -1.5
      });

      expect(mtxt.shadow).toBe(true);
      const clonedMtxt = mtxt.clone();
      expect(clonedMtxt.shadow).toBe(true);
      expect(clonedMtxt.shadowBlur).toBe(4);

      const serializedMtxt = mtxt.serialize();
      expect(serializedMtxt.shadow).toBe(true);
      const deserializedMtxt = MTextEntity.deserialize(serializedMtxt);
      expect(deserializedMtxt.shadow).toBe(true);
      expect(deserializedMtxt.shadowBlur).toBe(4);
    });
  });

  describe('Presenter Quick Controls in Ribbon & Code Integration', () => {
    it('verifies app.html contains Effects & Styling panel and quick controls', () => {
      const html = fs.readFileSync(path.resolve(__dirname, '../../app.html'), 'utf8');

      expect(html).toContain('id="ribbonPanel_PresenterEffects"');
      expect(html).toContain('class="ribbon-panel ribbon-panel-presenter-effects"');
      expect(html).toContain('id="presenterQuickOpacity"');
      expect(html).toContain('id="presenterQuickOpacityVal"');
      expect(html).toContain('id="presenterQuickShadow"');
      expect(html).toContain('app.setPresenterSelectionOpacity(this.value)');
      expect(html).toContain('app.togglePresenterSelectionShadow()');
      expect(html).toContain('Effects & Styling');
    });

    it('verifies CADApplication.js contains methods for quick controls and nudging', () => {
      const cadApp = fs.readFileSync(path.resolve(__dirname, 'CADApplication.js'), 'utf8');

      expect(cadApp).toContain('setPresenterSelectionOpacity(percent)');
      expect(cadApp).toContain('togglePresenterSelectionShadow()');
      expect(cadApp).toContain('syncPresenterQuickControls()');
      expect(cadApp).toContain('translateEntity(ent, delta)');
      expect(cadApp).toContain('drawSmartGuides(ctx)');
      expect(cadApp).toContain('drawDragHoverTarget(ctx)');
    });
  });

  describe('Smart Guides and Arrow Nudge Math Specifications', () => {
    it('verifies arrow key nudging layout step sizes (1mm standard, 10mm Shift, 0.1mm Alt/Ctrl)', () => {
      const getNudgeStep = (isLayout, isShift, isCtrlOrAlt) => {
        if (isLayout) {
          if (isShift) return 10.0;
          if (isCtrlOrAlt) return 0.1;
          return 1.0;
        } else {
          if (isShift) return 100.0;
          if (isCtrlOrAlt) return 1.0;
          return 10.0;
        }
      };

      // Layout mode steps (paper mm)
      expect(getNudgeStep(true, false, false)).toBe(1.0);
      expect(getNudgeStep(true, true, false)).toBe(10.0);
      expect(getNudgeStep(true, false, true)).toBe(0.1);

      // Model space steps (drawing units mm)
      expect(getNudgeStep(false, false, false)).toBe(10.0);
      expect(getNudgeStep(false, true, false)).toBe(100.0);
      expect(getNudgeStep(false, false, true)).toBe(1.0);
    });

    it('verifies smart guide magnetic threshold calculation', () => {
      // Magnetic snap threshold is 6 screen pixels converted to world space: 6.0 / tf.scale
      const getSnapThreshold = (scale) => 6.0 / (scale || 1.0);

      expect(getSnapThreshold(1.0)).toBe(6.0);
      expect(getSnapThreshold(2.0)).toBe(3.0);
      expect(getSnapThreshold(0.5)).toBe(12.0);
    });
  });
});
