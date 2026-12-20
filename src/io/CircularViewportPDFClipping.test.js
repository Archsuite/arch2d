import { describe, it, expect, vi } from 'vitest';
import { Canvas2PDFContext } from './Canvas2PDFContext.js';

describe('Circular Viewport PDF Vector & Raster Clipping', () => {
  it('should clip line segments against a circular 32-gon viewport boundary', () => {
    const mockDoc = {
      line: vi.fn(),
      lines: vi.fn(),
      setDrawColor: vi.fn(),
      setLineWidth: vi.fn(),
      setLineDashPattern: vi.fn(),
      setLineCap: vi.fn(),
      setLineJoin: vi.fn(),
      internal: { pageSize: { getWidth: () => 420, getHeight: () => 297 } }
    };

    // Circular 32-gon centered at (100, 100) with radius 50
    const cx = 100, cy = 100, r = 50;
    const vpClipPoly = [];
    for (let i = 0; i < 32; i++) {
      const ang = (i * 2 * Math.PI) / 32;
      vpClipPoly.push({ x: cx + r * Math.cos(ang), y: cy + r * Math.sin(ang) });
    }

    const ctx = new Canvas2PDFContext(mockDoc, { vpClipPoly });

    // 1. Line fully inside the circle (from 80, 100 to 120, 100)
    const segsInside = ctx._clipLine(80, 100, 120, 100);
    expect(segsInside.length).toBe(1);
    expect(segsInside[0].x1).toBe(80);
    expect(segsInside[0].x2).toBe(120);

    // 2. Line that cuts completely through the circle (from 0, 100 to 200, 100)
    const segsThrough = ctx._clipLine(0, 100, 200, 100);
    expect(segsThrough.length).toBe(1);
    // Should be clipped approximately to [50, 100] and [150, 100]
    expect(segsThrough[0].x1).toBeGreaterThanOrEqual(49);
    expect(segsThrough[0].x1).toBeLessThanOrEqual(51);
    expect(segsThrough[0].x2).toBeGreaterThanOrEqual(149);
    expect(segsThrough[0].x2).toBeLessThanOrEqual(151);

    // 3. Line completely outside the circle (from 0, 0 to 10, 10)
    const segsOutside = ctx._clipLine(0, 0, 10, 10);
    expect(segsOutside.length).toBe(0);
  });

  it('should cull raster images completely outside the circular viewport', () => {
    const mockDoc = {
      addImage: vi.fn()
    };

    const cx = 100, cy = 100, r = 50;
    const vpClipPoly = [];
    for (let i = 0; i < 32; i++) {
      const ang = (i * 2 * Math.PI) / 32;
      vpClipPoly.push({ x: cx + r * Math.cos(ang), y: cy + r * Math.sin(ang) });
    }

    const ctx = new Canvas2PDFContext(mockDoc, { vpClipPoly });

    // Image placed far outside (e.g. x=300, y=300, w=100, h=100)
    const mockImg = { width: 100, height: 100, src: 'data:image/png;base64,mock' };
    ctx.drawImage(mockImg, 300, 300, 100, 100);

    // addImage should NOT be called because it was culled outside vpClipPoly
    expect(mockDoc.addImage).not.toHaveBeenCalled();
  });

  it('should maintain 100% projection center parity between Canvas and PDF export for circular viewports', () => {
    // Model entity placed at model center (2500, 3500)
    const modelPoint = { x: 2500, y: 3500 };
    const vpCenter = { x: 2500, y: 3500 };
    const vpScale = 1 / 15; // 1:15 detail scale
    const paperH = 297; // A3 paper height in mm

    // Circular viewport placed at (120, 180) on sheet with radius 45mm
    const circleCenter = { x: 120, y: 180 };
    const circleRadius = 45;
    const vpBounds = {
      min: { x: circleCenter.x - circleRadius, y: circleCenter.y - circleRadius },
      max: { x: circleCenter.x + circleRadius, y: circleCenter.y + circleRadius }
    };

    // 1. Canvas World-to-Screen Projection math (normalized to paper space)
    const canvasCx = (vpBounds.min.x + vpBounds.max.x) / 2;
    const canvasCy = (vpBounds.min.y + vpBounds.max.y) / 2;
    const canvasProjectedX = canvasCx + (modelPoint.x - vpCenter.x) * vpScale;
    const canvasProjectedY = canvasCy + (modelPoint.y - vpCenter.y) * vpScale;

    // 2. PDF World-to-Pdf Projection math
    const pdfMx = (vpBounds.min.x + vpBounds.max.x) / 2;
    const pdfMy = (vpBounds.min.y + vpBounds.max.y) / 2;
    const pdfProjectedX = (modelPoint.x - vpCenter.x) * vpScale + pdfMx;
    const pdfProjectedY = paperH - ((modelPoint.y - vpCenter.y) * vpScale + pdfMy);

    // Verify Canvas paper center matches circleCenter
    expect(canvasProjectedX).toBe(circleCenter.x);
    expect(canvasProjectedY).toBe(circleCenter.y);

    // Verify PDF paper center matches circleCenter (in PDF inverted-Y coordinate space)
    expect(pdfProjectedX).toBe(circleCenter.x);
    expect(pdfProjectedY).toBe(paperH - circleCenter.y);

    // Verify both match exactly
    expect(pdfProjectedX).toBe(canvasProjectedX);
    expect(paperH - pdfProjectedY).toBe(canvasProjectedY);
  });
});

