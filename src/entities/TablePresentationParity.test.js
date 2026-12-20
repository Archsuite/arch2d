import { describe, it, expect } from 'vitest';
import { Vec2 } from '../math/Vec2.js';
import {
  getTableEntityScaleMultiplier,
  MoodboardEntity,
  DrawingIndexEntity,
  InteriorScheduleEntity,
  StructuralScheduleEntity,
  DoorWindowScheduleEntity
} from './Geometry.js';

describe('Table & Moodboard WYSIWYG Parity between Model and Layout Viewports', () => {
  it('should maintain identical model dimensions in Model Space and inside Viewports to prevent overlapping', () => {
    const mb = new MoodboardEntity(new Vec2(0, 0), {
      columns: 3,
      cards: MoodboardEntity.getDefaultCards('japandi'),
      tableScale: 1.0
    });
    mb.space = 'model';

    // In direct Model Space
    const modelTf = { scale: 0.5 };
    const dimModel = mb.getDimensions(modelTf);

    // Inside a 1:100 Layout Viewport
    const vpTf100 = { scale: 1.8 * 0.01, viewportScale: 0.01, isViewport: true };
    const dimVp100 = mb.getDimensions(vpTf100);

    // Inside a 1:50 Layout Viewport
    const vpTf50 = { scale: 1.8 * 0.02, viewportScale: 0.02, isViewport: true };
    const dimVp50 = mb.getDimensions(vpTf50);

    // Model world dimensions MUST be identical across all viewports so side-by-side spacing is preserved!
    expect(dimModel.totalW).toBe(dimVp100.totalW);
    expect(dimModel.totalH).toBe(dimVp100.totalH);
    expect(dimVp100.totalW).toBe(dimVp50.totalW);
    expect(dimVp100.totalH).toBe(dimVp50.totalH);
  });

  it('should use true paper millimeter scale (1.0) when placed directly on a Layout Paper Sheet', () => {
    const mbPaper = new MoodboardEntity(new Vec2(0, 0), {
      columns: 3,
      cards: MoodboardEntity.getDefaultCards('japandi'),
      tableScale: 1.0
    });
    mbPaper.space = 'layout1';

    const paperTf = { scale: 1.5, isPaperSpace: true };
    const dimPaper = mbPaper.getDimensions(paperTf);

    // In paper space, pScale should be 1.0 * tableScale
    expect(dimPaper.pScale).toBe(1.0);
    expect(dimPaper.totalW).toBeLessThan(300); // Fits on standard paper sheet
  });

  it('should maintain consistent DrawingIndex and Schedule dimensions across Model and Viewports', () => {
    const idx = new DrawingIndexEntity(new Vec2(0, 0), { tableScale: 1.0 });
    idx.space = 'model';

    const dimModel = idx.getDimensions({ scale: 1.0 });
    const dimVp = idx.getDimensions({ scale: 0.01, viewportScale: 0.01, isViewport: true });

    expect(dimModel.totalW).toBe(dimVp.totalW);
    expect(dimModel.totalH).toBe(dimVp.totalH);
  });
});
