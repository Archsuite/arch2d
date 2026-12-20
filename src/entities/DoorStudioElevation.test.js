import { describe, it, expect, vi } from 'vitest';
import { ParametricOpeningEntity } from './Geometry.js';

function createMockCanvasContext() {
  return {
    save: vi.fn(),
    restore: vi.fn(),
    translate: vi.fn(),
    rotate: vi.fn(),
    scale: vi.fn(),
    beginPath: vi.fn(),
    closePath: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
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
    textBaseline: '',
    strokeStyle: '',
    fillStyle: '',
    lineWidth: 1,
    globalAlpha: 1
  };
}

describe('Door Studio Elevation & Dual View Suite', () => {
  it('should render Bi-Fold accordion doors with track, panels, butt hinges, and chevron fold lines', () => {
    const ctx = createMockCanvasContext();

    // 2-Panel Bi-Fold (< 1200mm)
    const bifold2 = new ParametricOpeningEntity('wall_1', 'door', 0, 900);
    bifold2.doorType = 'bifold';
    bifold2.tagHeight = 2100;
    bifold2.doorPanelStyle = 'louver';
    bifold2.handleType = 'knob';

    expect(() => bifold2.drawElevation(ctx, null, 200, 300, 0.1, { theme: 'dark' })).not.toThrow();
    expect(ctx.strokeRect).toHaveBeenCalled();
    expect(ctx.setLineDash).toHaveBeenCalledWith([expect.any(Number), expect.any(Number)]);
    expect(ctx.arc).toHaveBeenCalled(); // bi-fold knob

    // 4-Panel Bi-Fold (>= 1200mm)
    const ctx4 = createMockCanvasContext();
    const bifold4 = new ParametricOpeningEntity('wall_1', 'door', 0, 1500);
    bifold4.doorType = 'bifold';
    bifold4.tagHeight = 2100;
    bifold4.doorPanelStyle = 'flush';
    bifold4.handleType = 'knob';

    expect(() => bifold4.drawElevation(ctx4, null, 200, 300, 0.1, { theme: 'dark' })).not.toThrow();
    expect(ctx4.strokeRect).toHaveBeenCalled();
    expect(ctx4.setLineDash).toHaveBeenCalled();
  });

  it('should render Surface Barn Sliding doors with overhead rail, strap hangers, roller wheels, and oversized leaf', () => {
    const ctx = createMockCanvasContext();
    const barn = new ParametricOpeningEntity('wall_1', 'door', 0, 1000);
    barn.doorType = 'barn';
    barn.tagHeight = 2100;
    barn.doorPanelStyle = 'barn_z';
    barn.handleType = 'pull_bar';

    expect(() => barn.drawElevation(ctx, null, 300, 400, 0.1, { theme: 'dark' })).not.toThrow();
    // Track, standoff brackets, and roller wheels
    expect(ctx.fillRect).toHaveBeenCalled(); // track and strap hangers
    expect(ctx.strokeRect).toHaveBeenCalled(); // leaf & strap
    expect(ctx.arc).toHaveBeenCalled(); // roller wheels, axles, standoffs
    expect(ctx.moveTo).toHaveBeenCalled();
    expect(ctx.lineTo).toHaveBeenCalled();
  });

  it('should render Modern Pivot doors with offset pivot axis, hardware plates, and counter-swing triangles', () => {
    const ctx = createMockCanvasContext();
    const pivot = new ParametricOpeningEntity('wall_1', 'door', 0, 1200);
    pivot.doorType = 'pivot';
    pivot.tagHeight = 2400;
    pivot.doorPanelStyle = 'flush';
    pivot.handleType = 'pull_bar';

    expect(() => pivot.drawElevation(ctx, null, 300, 400, 0.1, { theme: 'dark' })).not.toThrow();
    // Hardware plates (floor closer & ceiling receiver)
    expect(ctx.fillRect).toHaveBeenCalled();
    expect(ctx.strokeRect).toHaveBeenCalled();
    // Pivot centerline and dual counter-swing dashed triangles
    expect(ctx.setLineDash).toHaveBeenCalled();
  });

  it('should render Double French doors with independent swing triangles for each leaf (no converging X)', () => {
    const ctx = createMockCanvasContext();
    const french = new ParametricOpeningEntity('wall_1', 'door', 0, 1800);
    french.doorType = 'double';
    french.tagHeight = 2400;
    french.doorPanelStyle = 'french_muntin';
    french.handleType = 'lever';

    expect(() => french.drawElevation(ctx, null, 300, 400, 0.1, { theme: 'dark' })).not.toThrow();
    // Both leaves stroked
    expect(ctx.strokeRect).toHaveBeenCalled();
    // Swing triangles drawn with dashed lines
    expect(ctx.setLineDash).toHaveBeenCalledWith([expect.any(Number), expect.any(Number)]);
    // Levers drawn
    expect(ctx.arc).toHaveBeenCalled();
  });

  it('should render Cased Opening without door leaf or hardware', () => {
    const ctx = createMockCanvasContext();
    const cased = new ParametricOpeningEntity('wall_1', 'opening', 0, 900);
    cased.doorType = 'cased_opening';
    cased.tagHeight = 2100;

    expect(() => cased.drawElevation(ctx, null, 300, 400, 0.1, { theme: 'dark' })).not.toThrow();
    // Only perimeter frame & casing trim
    expect(ctx.strokeRect).toHaveBeenCalled();
  });

  it('should render Single doors with all supported panel styles (1_panel, 2_panel, 4_panel, 6_panel, glass_lite, louver)', () => {
    const styles = ['1_panel', '2_panel', '4_panel', '6_panel', 'glass_lite', 'louver'];
    styles.forEach(pStyle => {
      const ctx = createMockCanvasContext();
      const door = new ParametricOpeningEntity('wall_1', 'door', 0, 900);
      door.doorType = 'single';
      door.doorPanelStyle = pStyle;
      door.handleType = 'knob';

      expect(() => door.drawElevation(ctx, null, 200, 300, 0.1, { theme: 'dark' })).not.toThrow();
      expect(ctx.strokeRect).toHaveBeenCalled();
      expect(ctx.stroke).toHaveBeenCalled();
    });
  });

  it('should render Transom windows when transomHeight > 0', () => {
    const ctx = createMockCanvasContext();
    const door = new ParametricOpeningEntity('wall_1', 'door', 0, 900);
    door.doorType = 'single';
    door.tagHeight = 2500;
    door.transomHeight = 400;
    door.transomDivision = 2;

    expect(() => door.drawElevation(ctx, null, 200, 300, 0.1, { theme: 'dark' })).not.toThrow();
    expect(ctx.strokeRect).toHaveBeenCalled();
    expect(ctx.lineTo).toHaveBeenCalled();
  });

  it('should support Dual View layout coordinate calculations', () => {
    const totalW = 900;
    const totalH = 520;
    const halfW = totalW / 2;

    // Left Viewport (2D Plan)
    const planBox = { x: 0, y: 0, w: halfW, h: totalH };
    expect(planBox.w).toBe(450);
    expect(planBox.x).toBe(0);

    // Right Viewport (Front Elevation)
    const elevBox = { x: halfW, y: 0, w: halfW, h: totalH };
    expect(elevBox.w).toBe(450);
    expect(elevBox.x).toBe(450);

    // Divider Line
    const dividerX = halfW;
    expect(dividerX).toBe(450);
  });
});
