import { describe, it, expect } from 'vitest';
import { DWGExporter } from './DWGExporter.js';

describe('DWGExporter - AutoCAD DWG & DXF Bridge', () => {
  it('exports drawing via DWGExporter bridge with clean exploded walls and metadata', async () => {
    const wall = {
      id: 'w1',
      type: 'WALL',
      p1: { x: 0, y: 0 },
      p2: { x: 3000, y: 0 },
      thickness: 200
    };

    const res = await DWGExporter.exportDrawing([wall], new Map(), {}, { format: 'dwg' });
    expect(res.success).toBe(true);
    expect(res.format).toBe('dwg');
    expect(res.dxfText).toContain('A-WALL');
    expect(res.dxfText).toContain('A-WALL-CNTR');
    expect(res.dxfText).toContain('EOF');
  });

  it('generates standard AutoCAD default file names for DWG and DXF', () => {
    const nameDwg = DWGExporter.getDefaultFileName('FloorPlan.acp', 'dwg');
    expect(nameDwg).toBe('FloorPlan_AutoCAD.dwg');

    const nameDxf = DWGExporter.getDefaultFileName('FloorPlan.acp', 'dxf');
    expect(nameDxf).toBe('FloorPlan_AutoCAD.dxf');
  });
});
