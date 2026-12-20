import { describe, it, expect, vi } from 'vitest';
import { KitchenParametricEntity, KITCHEN_HANDLE_STYLES, KITCHEN_MODULE_TYPES } from './KitchenParametricEntity.js';
import { Vec2 } from '../math/Vec2.js';

describe('KitchenParametricEntity Unit Tests', () => {
  it('should instantiate default parametric kitchen with standard modules', () => {
    const kitchen = new KitchenParametricEntity({
      points: [new Vec2(0, 0), new Vec2(3600, 0)]
    });

    expect(kitchen.type).toBe('KITCHEN_PARAMETRIC');
    expect(kitchen.counterDepth).toBe(650);
    expect(kitchen.counterHeight).toBe(900);
    expect(kitchen.modules.length).toBeGreaterThanOrEqual(4);

    // Verify key appliance modules generated
    const fridge = kitchen.modules.find(m => m.type === 'tall_fridge');
    expect(fridge).toBeDefined();
    expect(fridge.width).toBe(900);

    const cooktop = kitchen.modules.find(m => m.type === 'cooktop_base');
    expect(cooktop).toBeDefined();

    const sink = kitchen.modules.find(m => m.type === 'sink_base');
    expect(sink).toBeDefined();
  });

  it('should handle L-Shaped polyline baselines with multiple runs', () => {
    const lKitchen = new KitchenParametricEntity({
      points: [new Vec2(0, 0), new Vec2(3600, 0), new Vec2(3600, 2400)]
    });

    expect(lKitchen.points.length).toBe(3);
    const run0Mods = lKitchen.getModulesForRun(0);
    const run1Mods = lKitchen.getModulesForRun(1);

    expect(run0Mods.length).toBeGreaterThan(0);
    expect(run1Mods.length).toBeGreaterThan(0);
  });

  it('should update module widths and parameters accurately', () => {
    const kitchen = new KitchenParametricEntity({
      points: [new Vec2(0, 0), new Vec2(3600, 0)]
    });

    const firstMod = kitchen.modules[0];
    const origW = firstMod.width;

    kitchen.setModuleWidth(firstMod.id, 1000);
    expect(firstMod.width).toBe(1000);

    kitchen.updateModule(firstMod.id, { drawerCount: 4, type: 'drawer_bank' });
    expect(firstMod.drawerCount).toBe(4);
    expect(firstMod.type).toBe('drawer_bank');
  });

  it('should generate interactive grips for vertices, module dividers, and elevation heights', () => {
    const kitchen = new KitchenParametricEntity({
      points: [new Vec2(0, 0), new Vec2(3600, 0)],
      hasElevation: true
    });

    const grips = kitchen.getGrips({ scale: 1.0 });
    expect(grips.length).toBeGreaterThanOrEqual(5);

    // Check vertex grips
    const vGrips = grips.filter(g => g.type === 'vertex');
    expect(vGrips.length).toBe(2);

    // Check divider grips
    const divGrips = grips.filter(g => g.type === 'module_separator');
    expect(divGrips.length).toBeGreaterThan(0);

    // Check elevation grips
    const elevHGrip = grips.find(g => g.type === 'elevation_counter_h');
    expect(elevHGrip).toBeDefined();

    // Test dragging elevation height grip
    const elevIndex = grips.indexOf(elevHGrip);
    kitchen.setGrip(elevIndex, new Vec2(0, kitchen.getElevationOffset(0).y + 950), { scale: 1.0 });
    expect(kitchen.counterHeight).toBe(950);
  });

  it('should hit test both floor plan and front elevation regions', () => {
    const kitchen = new KitchenParametricEntity({
      points: [new Vec2(0, 0), new Vec2(3600, 0)],
      hasElevation: true
    });

    // Point inside countertop (Y = 300)
    expect(kitchen.hitTest(new Vec2(1000, 300))).toBe(true);

    // Point far away
    expect(kitchen.hitTest(new Vec2(10000, 10000))).toBe(false);

    // Point inside front elevation
    const elevBase = kitchen.getElevationOffset(0);
    expect(kitchen.hitTest(new Vec2(1000, elevBase.y + 500))).toBe(true);
  });

  it('should render plan and elevation cleanly to Canvas 2D context without errors', () => {
    const kitchen = new KitchenParametricEntity({
      points: [new Vec2(0, 0), new Vec2(3600, 0), new Vec2(3600, 2400)],
      hasElevation: true
    });

    const mockCtx = {
      save: vi.fn(),
      restore: vi.fn(),
      translate: vi.fn(),
      rotate: vi.fn(),
      beginPath: vi.fn(),
      closePath: vi.fn(),
      moveTo: vi.fn(),
      lineTo: vi.fn(),
      bezierCurveTo: vi.fn(),
      rect: vi.fn(),
      strokeRect: vi.fn(),
      fillRect: vi.fn(),
      stroke: vi.fn(),
      fill: vi.fn(),
      clip: vi.fn(),
      arc: vi.fn(),
      setLineDash: vi.fn(),
      fillText: vi.fn(),
      font: '',
      textAlign: '',
      strokeStyle: '',
      fillStyle: '',
      lineWidth: 1
    };

    const mockTf = {
      scale: 1.0,
      worldToScreen: (p) => ({ x: p.x + 400, y: -p.y + 300 })
    };

    expect(() => kitchen.draw(mockCtx, mockTf)).not.toThrow();
    expect(mockCtx.strokeRect).toHaveBeenCalled();
    expect(mockCtx.fillText).toHaveBeenCalled();
  });

  it('should serialize to JSON and deserialize back losslessly', () => {
    const original = new KitchenParametricEntity({
      points: [new Vec2(0, 0), new Vec2(3600, 0)],
      counterDepth: 700,
      counterHeight: 920,
      upperHeight: 850,
      stylePreset: 'japandi_minimal',
      handleStyle: 'handleless'
    });

    const json = original.toJSON();
    const restored = KitchenParametricEntity.fromJSON(json);

    expect(restored.type).toBe('KITCHEN_PARAMETRIC');
    expect(restored.counterDepth).toBe(700);
    expect(restored.counterHeight).toBe(920);
    expect(restored.upperHeight).toBe(850);
    expect(restored.stylePreset).toBe('japandi_minimal');
    expect(restored.handleStyle).toBe('handleless');
    expect(restored.modules.length).toBe(original.modules.length);
  });
});
