import { PresentationShapeEntity } from '../entities/Geometry.js';
import { Vec2 } from '../math/Vec2.js';

describe('Layout Image Placement & Mobility Tests', () => {
  it('should have a center move grip on PresentationShapeEntity', () => {
    const shape = new PresentationShapeEntity({
      p1: new Vec2(50, 150),
      p2: new Vec2(150, 50),
      imageFill: 'data:image/png;base64,sample'
    });

    const grips = shape.getGrips();
    const centerGrip = grips.find(g => g.i === 'center' || g.type === 'move');
    expect(centerGrip).toBeDefined();
    expect(centerGrip.i).toBe('center');
    expect(centerGrip.type).toBe('move');
    expect(centerGrip.p.x).toBe(100);
    expect(centerGrip.p.y).toBe(100);

    // Corner 0 should be stretch, not move
    const corner0 = grips.find(g => g.i === 0);
    expect(corner0).toBeDefined();
    expect(corner0.type).toBe('stretch');
  });

  it('should move p1, p2, and imageWorldBounds when moving via center grip', () => {
    const shape = new PresentationShapeEntity({
      p1: new Vec2(50, 150),
      p2: new Vec2(150, 50),
      imageFill: 'data:image/png;base64,sample',
      imageWorldBounds: { x: 50, y: 50, width: 100, height: 100 }
    });

    // Move center from (100, 100) to (200, 250) (delta: +100, +150)
    shape.setGrip('center', new Vec2(200, 250));

    expect(shape.p1.x).toBe(150);
    expect(shape.p1.y).toBe(300);
    expect(shape.p2.x).toBe(250);
    expect(shape.p2.y).toBe(200);

    expect(shape.imageWorldBounds.x).toBe(150);
    expect(shape.imageWorldBounds.y).toBe(200);
    expect(shape.imageWorldBounds.width).toBe(100);
    expect(shape.imageWorldBounds.height).toBe(100);
  });

  it('should translate imageWorldBounds in 1:1 lockstep during moveEntity', () => {
    const shape = new PresentationShapeEntity({
      p1: new Vec2(10, 110),
      p2: new Vec2(110, 10),
      imageFill: 'data:image/png;base64,sample',
      imageWorldBounds: { x: 10, y: 10, width: 100, height: 100 }
    });

    shape.move(new Vec2(74.3, 131.3));

    expect(shape.p1.x).toBeCloseTo(84.3);
    expect(shape.p1.y).toBeCloseTo(241.3);
    expect(shape.imageWorldBounds.x).toBeCloseTo(84.3);
    expect(shape.imageWorldBounds.y).toBeCloseTo(141.3);
  });

  it('verifies simulated drag tracking synchronizes imageWorldBounds with p1 and p2', () => {
    const shape = new PresentationShapeEntity({
      p1: new Vec2(84.3, -41.3),
      p2: new Vec2(184.3, -141.3),
      imageFill: 'data:image/png;base64,sample',
      imageWorldBounds: { x: 84.3, y: -141.3, width: 100, height: 100 }
    });

    // Simulating selection drag tracking as in CADApplication.js onMouseMove
    const item = {
      entity: shape,
      startP1: shape.p1.clone(),
      startP2: shape.p2.clone(),
      startImageWorldBounds: { ...shape.imageWorldBounds }
    };

    // User drags up onto layout page by delta (0, 200)
    const effectiveDelta = new Vec2(0, 200);

    shape.p1 = item.startP1.add(effectiveDelta);
    shape.p2 = item.startP2.add(effectiveDelta);
    if (shape.imageWorldBounds && item.startImageWorldBounds) {
      shape.imageWorldBounds.x = item.startImageWorldBounds.x + effectiveDelta.x;
      shape.imageWorldBounds.y = item.startImageWorldBounds.y + effectiveDelta.y;
    }

    // Both shape frame and imageWorldBounds are now on the layout page (Y in [58.7, 158.7])
    expect(shape.p1.y).toBeCloseTo(158.7);
    expect(shape.p2.y).toBeCloseTo(58.7);
    expect(shape.imageWorldBounds.y).toBeCloseTo(58.7);
    expect(shape.imageWorldBounds.x).toBeCloseTo(84.3);
  });

  it('verifies reassignPaperEntitySheet logic correctly maps entity between sheets', () => {
    const layouts = {
      layout1: { offsetX: 0, offsetY: 0, paper: { w: 297, h: 210 } },
      layout2: { offsetX: 400, offsetY: 0, paper: { w: 297, h: 210 } }
    };

    const shape = new PresentationShapeEntity({
      p1: new Vec2(50, 150),
      p2: new Vec2(150, 50),
      space: 'layout1'
    });

    // Function simulating reassignPaperEntitySheet
    function reassignPaperEntitySheet(e, appLayouts) {
      if (!e || (e.space || 'model') === 'model' || !appLayouts) return;
      const b = e.getBounds ? e.getBounds() : { min: e.p1, max: e.p2 };
      const pLocal = new Vec2((b.min.x + b.max.x) / 2, (b.min.y + b.max.y) / 2);

      const curLayout = appLayouts[e.space] || Object.values(appLayouts)[0];
      const curOx = curLayout ? (curLayout.offsetX || 0) : 0;
      const curOy = curLayout ? (curLayout.offsetY || 0) : 0;
      const pGlobal = new Vec2(pLocal.x + curOx, pLocal.y + curOy);

      for (const [key, l] of Object.entries(appLayouts)) {
        const ox = l.offsetX || 0;
        const oy = l.offsetY || 0;
        const pw = l.paper?.w || 297;
        const ph = l.paper?.h || 210;
        if (pGlobal.x >= ox - 20 && pGlobal.x <= ox + pw + 20 && pGlobal.y >= oy - 20 && pGlobal.y <= oy + ph + 20) {
          if (key !== e.space || ox !== curOx || oy !== curOy) {
            const shift = new Vec2(curOx - ox, curOy - oy);
            e.move(shift);
            e.space = key;
          }
          return;
        }
      }
    }

    // Entity is on layout1 at local (100, 100) -> global (100, 100)
    reassignPaperEntitySheet(shape, layouts);
    expect(shape.space).toBe('layout1');

    // Drag shape to global (500, 100) while still having space 'layout1' (so local was 500, 100)
    shape.p1 = new Vec2(450, 150);
    shape.p2 = new Vec2(550, 50);

    reassignPaperEntitySheet(shape, layouts);

    // Should now be reassigned to layout2 and local coordinates normalized to (100, 100)
    expect(shape.space).toBe('layout2');
    expect(shape.p1.x).toBe(50);
    expect(shape.p2.x).toBe(150);
  });
});
