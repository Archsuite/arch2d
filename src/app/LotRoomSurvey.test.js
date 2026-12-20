import { describe, it, expect } from 'vitest';
import { LotSurveyEntity, RoomTagEntity, NorthSymbolEntity, BearingScheduleEntity } from '../entities/Geometry.js';
import { Vec2 } from '../math/Vec2.js';

describe('Lot Survey & Room Tag Enhancements', () => {
  it('computes bearings, area, perimeter, and closure correctly from arbitrary corner points', () => {
    const pts = [
      new Vec2(0, 0),
      new Vec2(25000, 0),
      new Vec2(25000, 20000),
      new Vec2(0, 20000)
    ];

    const lot = LotSurveyEntity.fromPoints(pts, 'm');
    expect(lot).toBeInstanceOf(LotSurveyEntity);
    expect(lot.bearings.length).toBe(4);
    expect(lot.lotArea).toBeCloseTo(500, 1);
    expect(lot.lotPerimeter).toBeCloseTo(90, 1);
    expect(lot.closingError).toBeDefined();
    expect(lot.closingError.dist).toBeLessThan(1e-10);
  });

  it('calculates polygon Shoelace area and containsPoint accurately for RoomTagEntity', () => {
    const roomBoundary = [
      new Vec2(0, 0),
      new Vec2(6000, 0),
      new Vec2(6000, 4000),
      new Vec2(0, 4000)
    ];

    const room = new RoomTagEntity(roomBoundary, new Vec2(3000, 2000), 'Living Room', '101', 'm2');
    const rawArea = room.calculateRawArea();
    expect(rawArea).toBe(24000000); // 24 sq.m in mm2
    expect(room.getAreaFormatted()).toBe('24.00 m²');

    expect(room.containsPoint(new Vec2(3000, 2000))).toBe(true);
    expect(room.containsPoint(new Vec2(1000, 1000))).toBe(true);
    expect(room.containsPoint(new Vec2(7000, 2000))).toBe(false);
    expect(room.containsPoint(new Vec2(-500, 2000))).toBe(false);
  });

  it('supports transparent fill and invisible boundary for clean architectural wireframe room tags', () => {
    const roomBoundary = [
      new Vec2(0, 0),
      new Vec2(4000, 0),
      new Vec2(4000, 3000),
      new Vec2(0, 3000)
    ];
    const room = new RoomTagEntity(roomBoundary, new Vec2(2000, 1500), 'Kitchen', '102', 'm2');
    room.fillColor = 'none';
    room.fillOpacity = 0;
    room.showBoundary = false;

    expect(room.fillColor).toBe('none');
    expect(room.fillOpacity).toBe(0);
    expect(room.showBoundary).toBe(false);
  });

  it('initializes NorthSymbolEntity and BearingScheduleEntity with robust defaults', () => {
    const north = new NorthSymbolEntity();
    expect(north.style).toBe('architectural');
    expect(north.rotation).toBe(0);

    const sched = new BearingScheduleEntity();
    expect(sched.title).toBe('LOT BOUNDARY BEARING SCHEDULE');
    expect(sched.colWidths).toBeDefined();
    expect(sched.colWidths.length).toBe(5);
  });
});
