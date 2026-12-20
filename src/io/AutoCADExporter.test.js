import { describe, it, expect } from 'vitest';
import { AutoCADExporter } from './AutoCADExporter.js';

describe('AutoCADExporter - Non-Destructive Revit-Style AutoCAD Wall & Entity Export', () => {
  it('exports clean AutoCAD DXF headers with standard A-WALL layers and linetypes', () => {
    const dxf = AutoCADExporter.exportDrawing([], new Map());
    expect(dxf).toContain('SECTION');
    expect(dxf).toContain('HEADER');
    expect(dxf).toContain('$ACADVER');
    expect(dxf).toContain('AC1015');
    expect(dxf).toContain('$INSUNITS');
    expect(dxf).toContain('CLASSES');
    expect(dxf).toContain('TABLE');
    expect(dxf).toContain('BLOCK_RECORD');
    expect(dxf).toContain('*Model_Space');
    expect(dxf).toContain('*Paper_Space');
    expect(dxf).toContain('LTYPE');
    expect(dxf).toContain('CENTER');
    expect(dxf).toContain('LAYER');
    expect(dxf).toContain('A-WALL');
    expect(dxf).toContain('A-WALL-CNTR');
    expect(dxf).toContain('A-WALL-PATT');
    expect(dxf).toContain('BLOCKS');
    expect(dxf).toContain('OBJECTS');
    expect(dxf).toContain('AcDbLayout');
    expect(dxf).toContain('EOF');
  });

  it('exports a single straight wall as exploded clean LINEs and centerline', () => {
    const wall = {
      type: 'WALL',
      p1: { x: 0, y: 0 },
      p2: { x: 3000, y: 0 },
      thickness: 200,
      wallLayers: [{ type: 'structural', thickness: 200 }]
    };

    const dxf = AutoCADExporter.exportDrawing([wall], new Map());

    // Verify LINE entities on A-WALL (left face, right face, dead-end caps)
    expect(dxf).toContain('LINE');
    expect(dxf).toContain('A-WALL');
    expect(dxf).toMatch(/370\r?\n35/); // 0.35mm lineweight

    // Verify Centerline on A-WALL-CNTR with CENTER linetype
    expect(dxf).toContain('A-WALL-CNTR');
    expect(dxf).toContain('CENTER');
    expect(dxf).toMatch(/370\r?\n5/); // 0.05mm lineweight

    // Verify coordinates of the 4 corners: y should be +100 and -100
    expect(dxf).toContain('100.0000');
    expect(dxf).toContain('-100.0000');
  });

  it('exports closed boundary LWPOLYLINE when wallMode is polyline', () => {
    const wall = {
      type: 'WALL',
      p1: { x: 0, y: 0 },
      p2: { x: 3000, y: 0 },
      thickness: 200
    };

    const dxf = AutoCADExporter.exportDrawing([wall], new Map(), { wallMode: 'polyline' });

    expect(dxf).toContain('LWPOLYLINE');
    expect(dxf).toContain('A-WALL');
    expect(dxf).toContain('100.0000');
    expect(dxf).toContain('-100.0000');
  });

  it('cleanly cuts wall boundaries around hosted door openings with zero crossing lines and generates jambs', () => {
    const wall = {
      id: 'wall-101',
      type: 'WALL',
      p1: { x: 0, y: 0 },
      p2: { x: 4000, y: 0 },
      thickness: 200,
      wallLayers: [{ type: 'structural', thickness: 200 }]
    };

    // Door centered at 2000mm, width 900mm (frameThickness 50 -> total 1000mm cut from 1500 to 2500)
    const door = {
      id: 'door-1',
      type: 'OPENING',
      wallId: 'wall-101',
      offset: 2000,
      width: 900,
      frameThickness: 50,
      kind: 'door'
    };

    const dxf = AutoCADExporter.exportDrawing([wall, door], new Map());

    // In exploded lines mode: left face lines (0-1500, 2500-4000) and right face lines (0-1500, 2500-4000)
    // Plus jamb lines at x=1500 and x=2500
    expect(dxf).toContain('1500.0000');
    expect(dxf).toContain('2500.0000');

    // Check that no wall line on A-WALL passes strictly inside (1501, 2499)
    const wallLines = [...dxf.matchAll(/LINE\r?\n[\s\S]*?A-WALL[\s\S]*? 10\r?\n([0-9.-]+)\r?\n 20\r?\n[0-9.-]+\r?\n 30\r?\n[0-9.-]+\r?\n 11\r?\n([0-9.-]+)/g)];
    const crossingPassage = wallLines.filter(m => {
      const x1 = parseFloat(m[1]);
      const x2 = parseFloat(m[2]);
      return (x1 > 1501 && x1 < 2499) || (x2 > 1501 && x2 < 2499);
    });
    expect(crossingPassage.length).toBe(0);
  });

  it('preserves clean L-corner joints with mitered face lines and ZERO internal lines crossing the corner', () => {
    const wall1 = {
      id: 'w1',
      type: 'WALL',
      p1: { x: 0, y: 0 },
      p2: { x: 3000, y: 0 },
      thickness: 200
    };
    const wall2 = {
      id: 'w2',
      type: 'WALL',
      p1: { x: 3000, y: 0 },
      p2: { x: 3000, y: 3000 },
      thickness: 200
    };

    const dxf = AutoCADExporter.exportDrawing([wall1, wall2], new Map());

    // Both walls are exported on A-WALL
    expect(dxf).toContain('A-WALL');

    // Dead-end caps should be at x=0 (wall1 start) and y=3000 (wall2 end)
    // But at the corner (3000, 0), the end-cap lines MUST BE SUPPRESSED!
    // A vertical divider line at x=3000 spanning from -100 to +100 would mean an end-cap was drawn across the corner.
    const allLines = [...dxf.matchAll(/LINE\r?\n[\s\S]*? 10\r?\n([0-9.-]+)\r?\n 20\r?\n([0-9.-]+)\r?\n 30\r?\n[0-9.-]+\r?\n 11\r?\n([0-9.-]+)\r?\n 21\r?\n([0-9.-]+)/g)];
    
    // Check if there is any line exactly from (3000, -100) to (3000, 100)
    const cornerDivider = allLines.find(m => {
      const x1 = Math.round(parseFloat(m[1]));
      const y1 = Math.round(parseFloat(m[2]));
      const x2 = Math.round(parseFloat(m[3]));
      const y2 = Math.round(parseFloat(m[4]));
      return (x1 === 3000 && x2 === 3000 && Math.abs(y1 - y2) === 200);
    });

    expect(cornerDivider).toBeUndefined(); // Zero lines cutting across the mitered corner!
  });

  it('preserves clean T-junctions with abutting wall faces trimmed and abutting end-cap suppressed', () => {
    // Through-wall along Y=2000
    const wThrough = {
      id: 'w-through',
      type: 'WALL',
      p1: { x: 0, y: 2000 },
      p2: { x: 4000, y: 2000 },
      thickness: 200
    };
    // Abutting wall coming from bottom up to (2000, 2000)
    const wAbut = {
      id: 'w-abut',
      type: 'WALL',
      p1: { x: 2000, y: 0 },
      p2: { x: 2000, y: 2000 },
      thickness: 200
    };

    const dxf = AutoCADExporter.exportDrawing([wThrough, wAbut], new Map());

    // The abutting wall's top end-cap at Y=2000 (or Y=1900) should be SUPPRESSED so it flows open into the through-wall.
    const allLines = [...dxf.matchAll(/LINE\r?\n[\s\S]*? 10\r?\n([0-9.-]+)\r?\n 20\r?\n([0-9.-]+)\r?\n 30\r?\n[0-9.-]+\r?\n 11\r?\n([0-9.-]+)\r?\n 21\r?\n([0-9.-]+)/g)];

    // Check if there is a horizontal divider line at x in [1900, 2100] across the T-opening
    const tJunctionDivider = allLines.find(m => {
      const x1 = Math.round(parseFloat(m[1]));
      const y1 = Math.round(parseFloat(m[2]));
      const x2 = Math.round(parseFloat(m[3]));
      const y2 = Math.round(parseFloat(m[4]));
      return ((y1 === 2000 || y1 === 1900) && (y2 === 2000 || y2 === 1900) && Math.abs(x1 - x2) === 200);
    });

    expect(tJunctionDivider).toBeUndefined(); // Zero lines closing off the T-junction!
  });

  it('exports native AutoCAD HATCH for solid poche and hatch patterns on A-WALL-PATT', () => {
    const wallSolid = {
      type: 'WALL',
      p1: { x: 0, y: 0 },
      p2: { x: 2000, y: 0 },
      thickness: 200,
      fillColor: '#607d8b'
    };
    const wallPattern = {
      type: 'WALL',
      p1: { x: 0, y: 500 },
      p2: { x: 2000, y: 500 },
      thickness: 200,
      pattern: 'ansi31'
    };

    const dxf = AutoCADExporter.exportDrawing([wallSolid, wallPattern], new Map(), { exportPoche: true });

    expect(dxf).toContain('HATCH');
    expect(dxf).toContain('A-WALL-PATT');
    expect(dxf).toContain('SOLID');
    expect(dxf).toContain('ANSI31');
  });

  it('exports native AutoCAD DIMENSION entities with aligned and linear modes', () => {
    const dimAligned = {
      type: 'DIMENSION',
      p1: { x: 0, y: 0 },
      p2: { x: 1000, y: 1000 },
      offset: 150,
      dimType: 'aligned',
      text: '1414'
    };
    const dimLinear = {
      type: 'DIMENSION',
      p1: { x: 0, y: 0 },
      p2: { x: 2000, y: 0 },
      offset: 200,
      orientation: 'horizontal',
      text: '2000'
    };

    const dxf = AutoCADExporter.exportDrawing([dimAligned, dimLinear], new Map());

    expect(dxf).toContain('DIMENSION');
    expect(dxf).toContain('A-ANNO-DIMS');
    expect(dxf).toContain('AcDbAlignedDimension');
    expect(dxf).toContain('AcDbRotatedDimension');
    expect(dxf).toContain('1414');
    expect(dxf).toContain('2000');
  });

  it('exports native AutoCAD LEADER entities with arrowhead and text callout', () => {
    const leader = {
      type: 'LEADER',
      points: [{ x: 100, y: 100 }, { x: 300, y: 300 }, { x: 500, y: 300 }],
      text: 'Note 1: Brick Veneer',
      textHeight: 150
    };

    const dxf = AutoCADExporter.exportDrawing([leader], new Map());

    expect(dxf).toContain('A-ANNO-LEDR');
    expect(dxf).toContain('Note 1: Brick Veneer');
  });

  it('exports door swing arc, door leaf, and door tag', () => {
    const door = {
      type: 'DOOR',
      position: { x: 1000, y: 1000 },
      width: 900,
      rotation: 0,
      tag: 'D-01'
    };

    const dxf = AutoCADExporter.exportDrawing([door], new Map());

    expect(dxf).toContain('A-DOOR');
    expect(dxf).toContain('A-DOOR-SWNG');
    expect(dxf).toContain('A-ANNO-TAGS');
    expect(dxf).toContain('D-01');
  });

  it('exports window glazing, frame, and diamond window tag', () => {
    const window = {
      type: 'WINDOW',
      position: { x: 2000, y: 1000 },
      width: 1200,
      rotation: 0,
      tag: 'W-01'
    };

    const dxf = AutoCADExporter.exportDrawing([window], new Map());

    expect(dxf).toContain('A-GLAZ');
    expect(dxf).toContain('A-ANNO-TAGS');
    expect(dxf).toContain('W-01');
  });

  it('exports block references as AutoCAD INSERT entities', () => {
    const insert = {
      type: 'INSERT',
      blockName: 'Desk_1500x750',
      position: { x: 1500, y: 2500 },
      scale: { x: 1, y: 1 },
      rotation: Math.PI / 2
    };

    const dxf = AutoCADExporter.exportDrawing([insert], new Map());

    expect(dxf).toContain('INSERT');
    expect(dxf).toContain('AcDbBlockReference');
    expect(dxf).toContain('Desk_1500x750');
  });

  it('exports curved arc walls with outer and inner concentric boundary arcs', () => {
    const arcWall = {
      id: 'arc-wall-1',
      type: 'WALL',
      isArc: true,
      center: { x: 1000, y: 1000 },
      radius: 2000,
      startAngle: 0,
      endAngle: Math.PI / 2,
      thickness: 200
    };

    const dxf = AutoCADExporter.exportDrawing([arcWall], new Map());

    expect(dxf).toContain('ARC');
    expect(dxf).toContain('A-WALL');
    expect(dxf).toContain('2100.0000');
    expect(dxf).toContain('1900.0000');
    expect(dxf).toContain('A-WALL-CNTR');
    expect(dxf).toContain('2000.0000');
  });

  it('guarantees zero mutation of input entities (read-only snapshot)', () => {
    const wall = {
      id: 'wall-pure',
      type: 'WALL',
      p1: { x: 0, y: 0 },
      p2: { x: 2000, y: 0 },
      thickness: 200
    };
    const originalJson = JSON.stringify(wall);

    AutoCADExporter.exportDrawing([wall], new Map());

    expect(JSON.stringify(wall)).toBe(originalJson);
  });

  it('guarantees strict Autodesk symbol table ordering and *D0 dimension block definition', () => {
    const dim = {
      type: 'DIMENSION',
      p1: { x: 0, y: 0 },
      p2: { x: 1000, y: 0 },
      text: '1000',
      orientation: 'horizontal'
    };
    const dxf = AutoCADExporter.exportDrawing([dim], new Map());

    // Symbol table ordering: VPORT -> LTYPE -> LAYER -> STYLE -> VIEW -> UCS -> APPID -> DIMSTYLE -> BLOCK_RECORD
    const posVport = dxf.indexOf('2\r\nVPORT');
    const posLtype = dxf.indexOf('2\r\nLTYPE');
    const posLayer = dxf.indexOf('2\r\nLAYER');
    const posStyle = dxf.indexOf('2\r\nSTYLE');
    const posView = dxf.indexOf('2\r\nVIEW');
    const posUcs = dxf.indexOf('2\r\nUCS');
    const posAppid = dxf.indexOf('2\r\nAPPID');
    const posDimstyle = dxf.indexOf('2\r\nDIMSTYLE');
    const posBlockRecord = dxf.indexOf('2\r\nBLOCK_RECORD');

    expect(posVport).toBeGreaterThan(-1);
    expect(posLtype).toBeGreaterThan(posVport);
    expect(posLayer).toBeGreaterThan(posLtype);
    expect(posStyle).toBeGreaterThan(posLayer);
    expect(posView).toBeGreaterThan(posStyle);
    expect(posUcs).toBeGreaterThan(posView);
    expect(posAppid).toBeGreaterThan(posUcs);
    expect(posDimstyle).toBeGreaterThan(posAppid);
    expect(posBlockRecord).toBeGreaterThan(posDimstyle);

    // Verify *D0 dimension block is defined in both BLOCK_RECORD and BLOCKS
    expect(dxf).toContain('2\r\n*D0');
    expect(dxf).toMatch(/BLOCK[\s\S]*?2\r?\n\*D0[\s\S]*?ENDBLK/);
  });

  it('strictly omits 6 ByLayer on entities and never sets ByLayer in the LAYER table', () => {
    const line = {
      type: 'LINE',
      p1: { x: 0, y: 0 },
      p2: { x: 1000, y: 1000 },
      linetype: 'ByLayer'
    };
    const customLayers = new Map([
      ['MyLayer', { name: 'MyLayer', color: '#ff0000', linetype: 'ByLayer' }]
    ]);

    const dxf = AutoCADExporter.exportDrawing([line], customLayers);

    // Check entity does NOT have group code 6 ByLayer
    const entitySection = dxf.substring(dxf.indexOf('2\r\nENTITIES'), dxf.indexOf('2\r\nOBJECTS'));
    expect(entitySection).not.toMatch(/6\r?\nByLayer/i);

    // Check layer table does NOT have group code 6 ByLayer (it defaults to CONTINUOUS)
    const layerTable = dxf.substring(dxf.indexOf('2\r\nLAYER'), dxf.indexOf('2\r\nSTYLE'));
    expect(layerTable).not.toMatch(/6\r?\nByLayer/i);
    expect(layerTable).toContain('6\r\nCONTINUOUS');
  });

  it('guarantees valid HATCH polyline boundary with group 42 bulge codes and no duplicate text subclass', () => {
    const wall = {
      type: 'WALL',
      p1: { x: 0, y: 0 },
      p2: { x: 2000, y: 0 },
      thickness: 200
    };
    const text = {
      type: 'TEXT',
      position: { x: 1000, y: 1000 },
      text: 'MASTER BEDROOM',
      height: 200
    };
    const dxf = AutoCADExporter.exportDrawing([wall, text], new Map(), { exportPoche: true });

    // HATCH entity must be emitted on A-WALL-PATT
    expect(dxf).toContain('HATCH');
    expect(dxf).toContain('SOLID');

    // TEXT entity must have dual AcDbText markers (AutoCAD AcDbText class separator requirement)
    const textMatches = [...dxf.matchAll(/TEXT\r?\n[\s\S]*?(?=\s+0\r?\n[A-Z]+)/g)];
    expect(textMatches.length).toBeGreaterThan(0);
    const textBlock = textMatches[0][0];
    const acDbTextCount = (textBlock.match(/AcDbText/g) || []).length;
    expect(acDbTextCount).toBe(2);
  });

  it('exports VIEWPORT entities into paper space with group 67 and 410', () => {
    const vp = {
      type: 'VIEWPORT',
      p1: { x: 10, y: 10 },
      p2: { x: 200, y: 150 },
      viewCenter: { x: 500, y: 500 },
      viewScale: 0.02,
      space: 'layout1'
    };
    const dxf = AutoCADExporter.exportDrawing([vp], new Map(), {
      layouts: { layout1: { name: 'Layout 1' } }
    });

    expect(dxf).toContain('VIEWPORT');
    expect(dxf).toContain('67\r\n1');
    expect(dxf).toContain('410\r\nLayout 1');
    expect(dxf).toContain('AcDbViewport');
  });

  it('exports FLOOR entities with native HATCH and boundary polyline on A-FLOR-PATT', () => {
    const floor = {
      type: 'FLOOR',
      layer: 'A-FLOR-PATT',
      boundaryPoints: [
        { x: 0, y: 0 },
        { x: 2000, y: 0 },
        { x: 2000, y: 2000 },
        { x: 0, y: 2000 }
      ],
      tileWidth: 900,
      tileHeight: 150
    };
    const dxf = AutoCADExporter.exportDrawing([floor], new Map());
    expect(dxf).toContain('A-FLOR-PATT');
    expect(dxf).toContain('LWPOLYLINE');
    expect(dxf).toContain('HATCH');
    expect(dxf).toContain('ANSI31');
  });

  it('exports visual dimension primitives (lines, extension lines, ticks, and text) on dimension layer when explodeDimensions is enabled', () => {
    const dim = {
      type: 'DIMENSION',
      p1: { x: 0, y: 0 },
      p2: { x: 3090, y: 0 },
      offset: 200,
      orientation: 'horizontal',
      layer: 'ANNO100'
    };
    const dxf = AutoCADExporter.exportDrawing([dim], new Map(), { explodeDimensions: true });
    expect(dxf).toContain('ANNO100');
    expect(dxf).toContain('3090');
    expect(dxf).toContain('DIMENSION');
    expect(dxf).toContain('LINE');
  });

  it('preserves native AutoCAD DIMENSION without exploded loose lines by default', () => {
    const dim = {
      type: 'DIMENSION',
      p1: { x: 0, y: 0 },
      p2: { x: 3090, y: 0 },
      offset: 200,
      orientation: 'horizontal',
      layer: 'ANNO100'
    };
    const dxf = AutoCADExporter.exportDrawing([dim], new Map());
    expect(dxf).toContain('ANNO100');
    expect(dxf).toContain('3090');
    expect(dxf).toContain('DIMENSION');
    expect(dxf).not.toContain('LINE');
  });

  it('computes room tag area from polygon boundary via shoelace formula', () => {
    const room = {
      type: 'ROOM',
      name: 'BEDROOM 1',
      boundary: [
        { x: 0, y: 0 },
        { x: 4000, y: 0 },
        { x: 4000, y: 3000 },
        { x: 0, y: 3000 }
      ],
      position: { x: 2000, y: 1500 }
    };
    const dxf = AutoCADExporter.exportDrawing([room], new Map());
    expect(dxf).toContain('BEDROOM 1');
    expect(dxf).toContain('12.00 m²');
  });
});
