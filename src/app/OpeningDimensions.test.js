import { describe, it, expect } from 'vitest';
import { Vec2 } from '../math/Vec2.js';

describe('Window & Door Opening Guidelines & Temporary Dimensions', () => {
  it('calculates clear distances from wall endpoints to opening jambs', () => {
    const wallP1 = new Vec2(0, 0);
    const wallP2 = new Vec2(5000, 0);
    const wallLen = wallP1.dist(wallP2);
    const openingOffset = 2000;
    const openingWidth = 900;
    const halfWidth = openingWidth / 2;

    const leftDist = (openingOffset - halfWidth) - 0;
    const rightDist = wallLen - (openingOffset + halfWidth);

    expect(leftDist).toBe(1550);
    expect(rightDist).toBe(2550);
    expect(leftDist + openingWidth + rightDist).toBe(5000);
  });

  it('calculates clear distance between adjacent sibling openings on the same wall', () => {
    // Wall 6000mm long
    // Opening 1 at offset 1500, width 900 -> occupies 1050 to 1950
    // Opening 2 at offset 4000, width 1200 -> occupies 3400 to 4600
    const op1 = { offset: 1500, width: 900 };
    const op2 = { offset: 4000, width: 1200 };

    const op1RightJamb = op1.offset + op1.width / 2; // 1950
    const op2LeftJamb = op2.offset - op2.width / 2;   // 3400

    const clearGap = op2LeftJamb - op1RightJamb;
    expect(clearGap).toBe(1450);
  });

  it('correctly updates opening offset when left distance is edited', () => {
    const wallLen = 5000;
    const opening = { offset: 2000, width: 900 };
    const halfWidth = opening.width / 2; // 450
    const refOffset = 0; // wall start
    const newDesiredDist = 1000; // user wants 1000mm from corner to jamb

    const newCenterOffset = refOffset + newDesiredDist + halfWidth;
    opening.offset = newCenterOffset;

    expect(opening.offset).toBe(1450);
    expect(opening.offset - halfWidth).toBe(1000);
  });
});
