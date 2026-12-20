import { describe, it, expect } from 'vitest';
import { FloorLevelTagEntity, formatElevation } from './Geometry.js';
import { Vec2 } from '../math/Vec2.js';

describe('FloorLevelTagEntity Parametric Level Marker & Elbow System', () => {
  it('should format elevations according to architectural standards', () => {
    expect(formatElevation(0)).toBe('+0.00');
    expect(formatElevation(3000)).toBe('+3.00');
    expect(formatElevation(100)).toBe('+0.10');
    expect(formatElevation(-1500)).toBe('-1.50');
    expect(formatElevation('+2.80')).toBe('+2.80');
    expect(formatElevation('3.5m')).toBe('3.5m');
  });

  it('should initialize with default properties including elbow support', () => {
    const level = new FloorLevelTagEntity(new Vec2(0, 3000), new Vec2(10000, 3000), 'LEVEL 2', '+3.00', 'right', 'bubble');
    expect(level.type).toBe('FLOOR_LEVEL_TAG');
    expect(level.p1.y).toBe(3000);
    expect(level.p2.y).toBe(3000);
    expect(level.levelName).toBe('LEVEL 2');
    expect(level.elevation).toBe('+3.00');
    expect(level.hasElbow).toBe(false);
    expect(level.elbowOffset).toEqual({ dx: 0, dy: 500 });
  });

  it('should provide action_toggle_elbow grip and allow toggling elbow', () => {
    const level = new FloorLevelTagEntity(new Vec2(0, 3000), new Vec2(10000, 3000), 'LEVEL 2', '+3.00', 'right', 'bubble');
    const grips = level.getGrips();

    const toggleGrip = grips.find(g => g.i === 'action_toggle_elbow');
    expect(toggleGrip).toBeDefined();
    expect(toggleGrip.label).toContain('Elbow');

    // Toggle on
    level.setGrip('action_toggle_elbow', new Vec2(0, 0));
    expect(level.hasElbow).toBe(true);

    // Toggle off
    level.setGrip('action_toggle_elbow', new Vec2(0, 0));
    expect(level.hasElbow).toBe(false);
  });

  it('should provide elbow_offset drag grip when hasElbow is true', () => {
    const level = new FloorLevelTagEntity(new Vec2(0, 3000), new Vec2(10000, 3000), 'LEVEL 2', '+3.00', 'right', 'bubble');
    level.hasElbow = true;
    level.elbowOffset = { dx: 0, dy: 500 };

    const grips = level.getGrips();
    const elbowGrip = grips.find(g => g.i === 'elbow_offset');
    expect(elbowGrip).toBeDefined();
    expect(elbowGrip.label).toContain('Jog');

    // Drag elbow grip to new position
    const targetY = 3800;
    level.setGrip('elbow_offset', new Vec2(10000, targetY));
    expect(level.elbowOffset.dy).toBe(800);
  });

  it('should correctly serialize and clone with elbow properties', () => {
    const level = new FloorLevelTagEntity(new Vec2(0, 3000), new Vec2(10000, 3000), 'ROOF', '+6.00', 'both', 'triangle');
    level.hasElbow = true;
    level.elbowOffset = { dx: 50, dy: -450 };
    level.elbowJogDistance = 750;

    const serialized = level.serialize();
    expect(serialized.hasElbow).toBe(true);
    expect(serialized.elbowOffset.dy).toBe(-450);
    expect(serialized.elbowJogDistance).toBe(750);
    expect(serialized.headStyle).toBe('triangle');
    expect(serialized.headSide).toBe('both');

    const cloned = level.clone();
    expect(cloned.hasElbow).toBe(true);
    expect(cloned.elbowOffset.dy).toBe(-450);
    expect(cloned.elbowJogDistance).toBe(750);
    expect(cloned.headStyle).toBe('triangle');
    expect(cloned.levelName).toBe('ROOF');
  });
});
