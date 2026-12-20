import { describe, it, expect } from 'vitest';
import { Vec2 } from '../math/Vec2.js';
import { LineEntity, BlockEntity, InsertEntity, Transform } from './Geometry.js';

describe('External Reference (XREF) and Clipping (XCLIP) Suite', () => {
  it('should initialize InsertEntity with XREF and clipping defaults and custom options', () => {
    const defaultInsert = new InsertEntity('WALL_REF', new Vec2(0, 0));
    expect(defaultInsert.isXref).toBe(false);
    expect(defaultInsert.xrefPath).toBeNull();
    expect(defaultInsert.xrefFade).toBe(0.5);
    expect(defaultInsert.showClipFrame).toBe(true);
    expect(defaultInsert.clipBoundary).toBeNull();

    const xrefInsert = new InsertEntity('SITE_DWG', new Vec2(0, 0), 1, 0, 'ARCH|WALL', {
      isXref: true,
      xrefPath: 'C:/Projects/Site.dwg',
      xrefFade: 0.65,
      showClipFrame: false,
      clipBoundary: {
        type: 'polygon',
        inverted: true,
        points: [
          { x: 0, y: 0 },
          { x: 1000, y: 0 },
          { x: 1000, y: 1000 },
          { x: 0, y: 1000 }
        ]
      }
    });

    expect(xrefInsert.isXref).toBe(true);
    expect(xrefInsert.xrefPath).toBe('C:/Projects/Site.dwg');
    expect(xrefInsert.xrefFade).toBe(0.65);
    expect(xrefInsert.showClipFrame).toBe(false);
    expect(xrefInsert.clipBoundary).not.toBeNull();
    expect(xrefInsert.clipBoundary.type).toBe('polygon');
    expect(xrefInsert.clipBoundary.inverted).toBe(true);
    expect(xrefInsert.clipBoundary.points.length).toBe(4);
  });

  it('should serialize and deserialize XREF and clipping boundary properties accurately', () => {
    const original = new InsertEntity('ARCH_XREF', new Vec2(150, 300), 1.5, Math.PI / 4, 'XREF|0', {
      isXref: true,
      xrefPath: '/drawings/arch_plan.dxf',
      xrefFade: 0.4,
      showClipFrame: true,
      clipBoundary: {
        type: 'rectangular',
        inverted: false,
        points: [
          { x: 100, y: 200 },
          { x: 500, y: 200 },
          { x: 500, y: 600 },
          { x: 100, y: 600 }
        ]
      }
    });

    const serialized = original.serialize();
    expect(serialized.isXref).toBe(true);
    expect(serialized.xrefPath).toBe('/drawings/arch_plan.dxf');
    expect(serialized.xrefFade).toBe(0.4);
    expect(serialized.showClipFrame).toBe(true);
    expect(serialized.clipBoundary).toBeDefined();
    expect(serialized.clipBoundary.points.length).toBe(4);

    const rehydrated = InsertEntity.deserialize(serialized);
    expect(rehydrated.isXref).toBe(true);
    expect(rehydrated.xrefPath).toBe('/drawings/arch_plan.dxf');
    expect(rehydrated.xrefFade).toBe(0.4);
    expect(rehydrated.showClipFrame).toBe(true);
    expect(rehydrated.clipBoundary).toBeDefined();
    expect(rehydrated.clipBoundary.type).toBe('rectangular');
    expect(rehydrated.clipBoundary.inverted).toBe(false);
    expect(rehydrated.clipBoundary.points[1].x).toBe(500);
    expect(rehydrated.clipBoundary.points[2].y).toBe(600);
  });

  it('should clone an InsertEntity preserving deep copies of clipping boundaries', () => {
    const original = new InsertEntity('STRUCT_XREF', new Vec2(0, 0), 1, 0, 'STRUCT|BEAMS', {
      isXref: true,
      xrefPath: 'C:/Structural.dxf',
      xrefFade: 0.7,
      showClipFrame: false,
      clipBoundary: {
        type: 'polygon',
        inverted: true,
        points: [{ x: 10, y: 10 }, { x: 50, y: 10 }, { x: 50, y: 50 }]
      }
    });

    const cloned = original.clone();
    expect(cloned).not.toBe(original);
    expect(cloned.isXref).toBe(true);
    expect(cloned.xrefPath).toBe('C:/Structural.dxf');
    expect(cloned.xrefFade).toBe(0.7);
    expect(cloned.showClipFrame).toBe(false);
    expect(cloned.clipBoundary).not.toBe(original.clipBoundary);
    expect(cloned.clipBoundary.points).not.toBe(original.clipBoundary.points);
    expect(cloned.clipBoundary.points.length).toBe(3);

    // Mutating cloned points should not affect original
    cloned.clipBoundary.points[0].x = 999;
    expect(original.clipBoundary.points[0].x).toBe(10);
  });

  it('should respect unloaded block state when drawing', () => {
    const ins = new InsertEntity('TEST_UNLOADED', new Vec2(0, 0), 1, 0, '0', {
      isXref: true
    });

    let saveCalled = false;
    let restoreCalled = false;
    const mockCtx = {
      save: () => { saveCalled = true; },
      restore: () => { restoreCalled = true; },
      beginPath: () => {},
      stroke: () => {}
    };

    const blocksMap = new Map();
    const blockDef = new BlockEntity('TEST_UNLOADED', [
      new LineEntity(new Vec2(0, 0), new Vec2(100, 100))
    ], new Vec2(0, 0));
    blockDef._unloaded = true;
    blocksMap.set('TEST_UNLOADED', blockDef);

    const tf = new Transform();
    ins.draw(mockCtx, tf, blocksMap);

    // When unloaded, drawing should be completely suppressed
    expect(saveCalled).toBe(false);
    expect(restoreCalled).toBe(false);
  });

  it('should apply clipping frame drawing when clipBoundary is defined and showClipFrame is true', () => {
    const ins = new InsertEntity('CLIPPED_INSERT', new Vec2(0, 0), 1, 0, '0', {
      showClipFrame: true,
      clipBoundary: {
        type: 'rectangular',
        points: [
          { x: 0, y: 0 },
          { x: 200, y: 0 },
          { x: 200, y: 150 },
          { x: 0, y: 150 }
        ]
      }
    });

    let strokes = 0;
    const mockCtx = {
      save: () => {},
      restore: () => {},
      beginPath: () => {},
      moveTo: () => {},
      lineTo: () => {},
      closePath: () => {},
      stroke: () => { strokes++; },
      setLineDash: () => {},
      strokeStyle: '',
      lineWidth: 1
    };

    const tf = new Transform();
    ins.drawClipFrame(mockCtx, tf);

    expect(strokes).toBe(1);
  });

  it('should suppress clipping frame drawing when showClipFrame is false', () => {
    const ins = new InsertEntity('CLIPPED_INSERT', new Vec2(0, 0), 1, 0, '0', {
      showClipFrame: false,
      clipBoundary: {
        type: 'rectangular',
        points: [{ x: 0, y: 0 }, { x: 100, y: 100 }]
      }
    });

    let strokes = 0;
    const mockCtx = {
      stroke: () => { strokes++; }
    };
    const tf = new Transform();
    ins.drawClipFrame(mockCtx, tf);

    expect(strokes).toBe(0);
  });
});
