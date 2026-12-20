import { describe, it, expect } from 'vitest';
import { Vec2 } from '../math/Vec2.js';

describe('Smart Orthogonal Corner Preservation on Wall Stretch', () => {
  function simulateCornerUpdate(corn, smartWp, allowFreeformSkew = false) {
    if (allowFreeformSkew || !corn.startOtherPos) {
      corn.entity[corn.pointKey] = smartWp.clone();
    } else {
      const pStart = corn.startPos;
      const pOther = corn.startOtherPos;
      const dx = Math.abs(pStart.x - pOther.x);
      const dy = Math.abs(pStart.y - pOther.y);
      const isHoriz = dy < 1.0 || (dy / (dx || 1) < 0.02);
      const isVert = dx < 1.0 || (dx / (dy || 1) < 0.02);

      if (isHoriz) {
        corn.entity[corn.pointKey] = new Vec2(smartWp.x, smartWp.y);
        corn.entity[corn.otherKey] = new Vec2(pOther.x, smartWp.y);
      } else if (isVert) {
        corn.entity[corn.pointKey] = new Vec2(smartWp.x, smartWp.y);
        corn.entity[corn.otherKey] = new Vec2(smartWp.x, pOther.y);
      } else {
        corn.entity[corn.pointKey] = smartWp.clone();
      }
    }
  }

  it('keeps connected horizontal wall 100% horizontal when vertical wall is stretched along Y', () => {
    const horizWall = {
      p1: new Vec2(0, 100),
      p2: new Vec2(200, 100)
    };

    const corn = {
      entity: horizWall,
      pointKey: 'p2',
      otherKey: 'p1',
      startPos: new Vec2(200, 100),
      startOtherPos: new Vec2(0, 100)
    };

    const smartWp = new Vec2(200, 150);
    simulateCornerUpdate(corn, smartWp, false);

    expect(horizWall.p2.x).toBe(200);
    expect(horizWall.p2.y).toBe(150);
    expect(horizWall.p1.x).toBe(0);
    expect(horizWall.p1.y).toBe(150);
    expect(horizWall.p1.y).toBe(horizWall.p2.y);
  });

  it('keeps connected vertical wall 100% vertical when horizontal wall is stretched along X', () => {
    const vertWall = {
      p1: new Vec2(200, 100),
      p2: new Vec2(200, 0)
    };

    const corn = {
      entity: vertWall,
      pointKey: 'p1',
      otherKey: 'p2',
      startPos: new Vec2(200, 100),
      startOtherPos: new Vec2(200, 0)
    };

    const smartWp = new Vec2(250, 100);
    simulateCornerUpdate(corn, smartWp, false);

    expect(vertWall.p1.x).toBe(250);
    expect(vertWall.p1.y).toBe(100);
    expect(vertWall.p2.x).toBe(250);
    expect(vertWall.p2.y).toBe(0);
    expect(vertWall.p1.x).toBe(vertWall.p2.x);
  });

  it('allows intentional freeform skewing if shift or alt is pressed', () => {
    const horizWall = {
      p1: new Vec2(0, 100),
      p2: new Vec2(200, 100)
    };

    const corn = {
      entity: horizWall,
      pointKey: 'p2',
      otherKey: 'p1',
      startPos: new Vec2(200, 100),
      startOtherPos: new Vec2(0, 100)
    };

    const smartWp = new Vec2(200, 150);
    simulateCornerUpdate(corn, smartWp, true);

    expect(horizWall.p2.y).toBe(150);
    expect(horizWall.p1.y).toBe(100);
  });
});
