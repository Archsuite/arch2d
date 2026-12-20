import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';
import { PresentationShapeEntity } from '../entities/Geometry.js';
import { Vec2 } from '../math/Vec2.js';

describe('Presentation Mode Improvements: Pan/Crop Inside Mask & Outline Toggle', () => {
  it('verifies PresentationShapeEntity default properties for outline and crop', () => {
    const shape = new PresentationShapeEntity({
      p1: new Vec2(0, 0),
      p2: new Vec2(200, 150),
      shapeType: 'rect'
    });

    expect(shape.showOutline).toBe(false);
    expect(shape.strokeWidth).toBe(0.18);
    expect(shape.imageCropPan).toEqual({ x: 0, y: 0 });
    expect(shape.imageCropScale).toBe(1.0);
    expect(shape.isCropping).toBe(false);
  });

  it('verifies cropping state lifecycle and mouse pan handling', () => {
    const shape = new PresentationShapeEntity({
      p1: new Vec2(0, 0),
      p2: new Vec2(200, 150),
      shapeType: 'round_rect',
      imageFill: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=='
    });

    // Start cropping
    shape.startCropping();
    expect(shape.isCropping).toBe(true);
    const cropGrips = shape.getGrips();
    expect(cropGrips.length).toBe(8); // 8 crop handles (4 corners + 4 edges)
    expect(cropGrips.every(g => g.type === 'stretch' && g.label.startsWith('Crop'))).toBe(true);

    // Mouse down inside shape
    const mockTf = { scale: 1, worldToScreen: (p) => ({ x: p.x, y: p.y }) };
    const hit = shape.handleCropMouseDown(new Vec2(100, 75), mockTf);
    expect(hit).toBe(true);

    // Mouse drag
    shape.handleCropMouseMove(new Vec2(130, 95), mockTf);
    expect(shape.imageCropPan.x).toBeCloseTo(30, 2);
    expect(shape.imageCropPan.y).toBeCloseTo(20, 2);

    // Mouse up
    const dragFinished = shape.handleCropMouseUp(new Vec2(130, 95), mockTf);
    expect(dragFinished).toBe(true);
    expect(shape.imageCropPan.x).toBeCloseTo(30, 2);
    expect(shape.imageCropPan.y).toBeCloseTo(20, 2);

    // Reset crop
    shape.resetCrop();
    expect(shape.imageCropPan).toEqual({ x: 0, y: 0 });
    expect(shape.imageCropScale).toBe(1.0);

    // Finish cropping
    shape.finishCropping();
    expect(shape.isCropping).toBe(false);
    expect(shape.getGrips().length).toBeGreaterThan(0); // Grips restored
  });

  it('verifies wheel zooming within crop mode and clamping', () => {
    const shape = new PresentationShapeEntity({
      p1: new Vec2(0, 0),
      p2: new Vec2(200, 150),
      shapeType: 'circle',
      imageFill: 'test.jpg'
    });

    const mockTf = { scale: 1, worldToScreen: (p) => ({ x: p.x, y: p.y }) };

    // Zoom in (deltaY < 0)
    shape.handleCropWheel(-100, new Vec2(100, 75), mockTf);
    expect(shape.imageCropScale).toBeGreaterThan(1.0);

    // Multiple zooms in
    for (let i = 0; i < 50; i++) {
      shape.handleCropWheel(-100, new Vec2(100, 75), mockTf);
    }
    expect(shape.imageCropScale).toBeLessThanOrEqual(10.0);

    // Multiple zooms out
    for (let i = 0; i < 100; i++) {
      shape.handleCropWheel(100, new Vec2(100, 75), mockTf);
    }
    expect(shape.imageCropScale).toBeGreaterThanOrEqual(0.1);
  });

  it('verifies clone, serialization, and deserialization preserves crop and outline settings', () => {
    const shape = new PresentationShapeEntity({
      p1: new Vec2(10, 20),
      p2: new Vec2(300, 250),
      shapeType: 'diamond',
      showOutline: true,
      strokeWidth: 0.25,
      strokeColor: '#3b82f6',
      strokeStyle: 'dashed',
      imageFill: 'photo.png',
      imageCropPan: { x: 45, y: -20 },
      imageCropScale: 1.75
    });

    const cloned = shape.clone();
    expect(cloned.showOutline).toBe(true);
    expect(cloned.strokeWidth).toBe(0.25);
    expect(cloned.strokeColor).toBe('#3b82f6');
    expect(cloned.strokeStyle).toBe('dashed');
    expect(cloned.imageCropPan).toEqual({ x: 45, y: -20 });
    expect(cloned.imageCropScale).toBe(1.75);

    const serialized = shape.serialize();
    expect(serialized.showOutline).toBe(true);
    expect(serialized.strokeWidth).toBe(0.25);
    expect(serialized.imageCropPan).toEqual({ x: 45, y: -20 });
    expect(serialized.imageCropScale).toBe(1.75);

    const deserialized = PresentationShapeEntity.deserialize(serialized);
    expect(deserialized.showOutline).toBe(true);
    expect(deserialized.strokeWidth).toBe(0.25);
    expect(deserialized.imageCropPan).toEqual({ x: 45, y: -20 });
    expect(deserialized.imageCropScale).toBe(1.75);
  });

  it('verifies app.html UI updates for Presenter tab ribbon and properties panel', () => {
    const htmlContent = fs.readFileSync(path.resolve(__dirname, '../../app.html'), 'utf8');
    const cadAppContent = fs.readFileSync(path.resolve(__dirname, 'CADApplication.js'), 'utf8');

    // Duplicate button in Arrange panel
    expect(htmlContent).toContain('onclick="app.duplicateSelected()"');
    expect(htmlContent).toContain('Duplicate (Ctrl+D)');

    // Annotations panel in Presenter tab
    expect(htmlContent).toContain('id="ribbonPanel_PresenterAnno"');
    expect(htmlContent).toContain('onclick="app.setTool(\'text\')"');
    expect(htmlContent).toContain('onclick="app.setTool(\'leader\')"');

    // Enlarged media drop zone
    expect(htmlContent).toContain('id="presenterMediaDropZone"');
    expect(htmlContent).toContain('min-height: 140px;');

    // Properties panel outline toggle and pan & crop buttons
    expect(cadAppContent).toContain('Show Outline:');
    expect(cadAppContent).toContain("app.changeEntityProp('showOutline'");
    expect(cadAppContent).toContain('Pan & Crop Image...');
    expect(cadAppContent).toContain('app.startShapeCropping(');
    expect(cadAppContent).toContain('Reset Crop');
  });

  it('verifies grip resizing dynamically updates image bounds for uncropped and cropped images', () => {
    // 1. Uncropped image: resizing frame via grip resets/recalculates image bounds to cover new frame
    const shape = new PresentationShapeEntity({
      p1: new Vec2(0, 100),
      p2: new Vec2(100, 0),
      imageFill: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
      imageWorldBounds: { x: 0, y: 0, width: 100, height: 100 }
    });

    // Drag Bottom-Right grip (i=2) from (100, 0) to (200, -100) -> 2x frame size
    shape.setGrip(2, new Vec2(200, -100));
    expect(shape.p1.x).toBe(0);
    expect(shape.p1.y).toBe(100);
    expect(shape.p2.x).toBe(200);
    expect(shape.p2.y).toBe(-100);
    // For uncropped image, setGrip sets imageWorldBounds to null so next draw recalculates cover bounds
    expect(shape.imageWorldBounds).toBeNull();

    // 2. Cropped image: resizing frame scales imageWorldBounds and imageCropPan proportionally
    const croppedShape = new PresentationShapeEntity({
      p1: new Vec2(0, 100),
      p2: new Vec2(100, 0),
      imageFill: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
      imageWorldBounds: { x: 0, y: 0, width: 100, height: 100 },
      imageCropScale: 1.5,
      imageCropPan: { x: 10, y: 20 }
    });

    // Drag Right edge (i=5) to x=200 -> width doubles from 100 to 200, height stays 100
    croppedShape.setGrip(5, new Vec2(200, 50));
    expect(croppedShape.p2.x).toBe(200);
    expect(croppedShape.imageWorldBounds.width).toBe(200);
    expect(croppedShape.imageWorldBounds.height).toBe(100);
    expect(croppedShape.imageCropPan.x).toBe(20); // 10 * 2 = 20
    expect(croppedShape.imageCropPan.y).toBe(20); // 20 * 1 = 20

    // Reset crop refits to null bounds
    croppedShape.resetCrop();
    expect(croppedShape.imageCropPan).toEqual({ x: 0, y: 0 });
    expect(croppedShape.imageCropScale).toBe(1.0);
    expect(croppedShape.imageWorldBounds).toBeNull();
  });

  it('verifies imageModeSwitcherHUD floating toolbar markup in app.html', () => {
    const htmlContent = fs.readFileSync(path.resolve(__dirname, '../../app.html'), 'utf8');
    expect(htmlContent).toContain('id="imageModeSwitcherHUD"');
    expect(htmlContent).toContain('id="btnImageModeResize"');
    expect(htmlContent).toContain('id="btnImageModeCrop"');
    expect(htmlContent).toContain("app.setImageEntityMode('resize')");
    expect(htmlContent).toContain("app.setImageEntityMode('crop')");
  });

  it('verifies picking and dragging crop handles adjusts crop frame without scaling media, and preserves crop on mode switch', () => {
    const shape = new PresentationShapeEntity({
      p1: new Vec2(0, 100),
      p2: new Vec2(100, 0),
      imageFill: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
      imageWorldBounds: { x: 0, y: 0, width: 100, height: 100 }
    });

    // Enter crop mode
    shape.startCropping();
    expect(shape.isCropping).toBe(true);

    // Pick right edge handle (i=5) and crop inward from x=100 to x=60
    shape.setGrip(5, new Vec2(60, 50));
    expect(shape.p2.x).toBe(60);
    // Crucial: media bounds remain invariant in world space (x=0, width=100) -> image is cropped!
    expect(shape.imageWorldBounds.x).toBe(0);
    expect(shape.imageWorldBounds.width).toBe(100);
    expect(shape.isCustomCropped).toBe(true);

    // Finish cropping (switch back to Resize mode)
    shape.finishCropping();
    expect(shape.isCropping).toBe(false);

    // In Resize mode, dragging handle scales frame AND cropped media proportionally
    // Drag right edge from x=60 to x=120 (2x width from 60 to 120)
    shape.setGrip(5, new Vec2(120, 50));
    expect(shape.p2.x).toBe(120);
    expect(shape.imageWorldBounds.width).toBe(200); // 100 * (120/60) = 200
  });

  it('removes background padding and fill for PNG images and entities with imageFill', () => {
    // 1. New PNG shape entity
    const pngShape = new PresentationShapeEntity({
      p1: new Vec2(0, 0),
      p2: new Vec2(100, 100),
      imageFill: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=='
    });

    expect(pngShape.fillColor).toBe('none');
    expect(pngShape.fillOpacity).toBe(0);
    expect(pngShape.cornerRadius).toBe(0);
    expect(pngShape.showOutline).toBe(false);

    // 2. Empty placeholder shape that later gets imageFill
    const emptyShape = new PresentationShapeEntity({
      p1: new Vec2(0, 0),
      p2: new Vec2(100, 100),
      shapeType: 'round_rect'
    });
    expect(emptyShape.fillColor).toBe('#38bdf8');
    expect(emptyShape.fillOpacity).toBe(0.15);

    // Setting a PNG image on the placeholder shape
    emptyShape.setImageFill('sphere.png');
    expect(emptyShape.fillColor).toBe('none');
    expect(emptyShape.fillOpacity).toBe(0);
    expect(emptyShape.shapeType).toBe('rect');
    expect(emptyShape.cornerRadius).toBe(0);

    // 3. Deserializing legacy shape that had the old default blue fill and round_rect
    const deserialized = PresentationShapeEntity.deserialize({
      type: 'PRESENTATION_SHAPE',
      p1: { x: 0, y: 0 },
      p2: { x: 100, y: 100 },
      shapeType: 'round_rect',
      cornerRadius: 6,
      fillColor: '#38bdf8',
      fillOpacity: 0.15,
      imageFill: 'data:image/png;base64,sample'
    });
    expect(deserialized.fillColor).toBe('none');
    expect(deserialized.fillOpacity).toBe(0);
    expect(deserialized.shapeType).toBe('rect');
    expect(deserialized.cornerRadius).toBe(0);

    // 4. Verify draw suppresses fill pass for PNG
    let filled = false;
    const mockCtx = {
      save: () => {},
      restore: () => {},
      beginPath: () => {},
      rect: () => {},
      clip: () => {},
      setLineDash: () => {},
      drawImage: () => {},
      fill: () => { filled = true; }
    };
    const mockTf = {
      scale: 1,
      worldToScreen: (p) => ({ x: p.x, y: p.y })
    };

    // Even if an entity has fillColor '#38bdf8' manually, having imageFill with PNG suppresses fill
    deserialized.fillColor = '#38bdf8';
    deserialized.fillOpacity = 0.15;
    deserialized.draw(mockCtx, mockTf);
    expect(filled).toBe(false); // Fill pass was suppressed!
  });
});

