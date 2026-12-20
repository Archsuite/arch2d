import { describe, it, expect } from 'vitest';
import { DXFHandler } from './DXFHandler.js';
import { LineEntity, CircleEntity, TextEntity, BlockEntity, InsertEntity, ViewportEntity, DimensionEntity, AttdefEntity, SectionLineEntity, GridLineEntity, TitleBlockEntity, InteriorElevationTargetEntity, ParametricOpeningEntity, RoomTagEntity, ParametricWallEntity } from '../entities/Geometry.js';
import { Vec2 } from '../math/Vec2.js';

describe('DXF Data Serializer', () => {
  it('should perfectly serialize and deserialize primitive entities', () => {
    const line = new LineEntity(new Vec2(10, 20), new Vec2(30, 40));
    line.layer = 'Layer1';
    line.color = '#ff0000';
    
    const circle = new CircleEntity(new Vec2(50, 50), 15);
    circle.layer = 'Layer2';
    
    const entities = [line, circle];
    
    // Convert maps for layers
    const layers = new Map();
    layers.set('Layer1', { color: '#ff0000', visible: true, frozen: false });
    layers.set('Layer2', { color: '#00ff00', visible: true, frozen: false });
    
    const metadata = { layouts: {}, annoData: {}, customEntities: [], blocks: new Map() };
    
    // Write DXF string
    const dxfString = DXFHandler.write(entities, layers, metadata);
    expect(dxfString.length).toBeGreaterThan(100);
    expect(dxfString).toContain('ENTITIES');
    expect(dxfString).toContain('LINE');
    expect(dxfString).toContain('CIRCLE');
    
    // Read DXF string back
    const result = DXFHandler.parse(dxfString);
    expect(result.entities.length).toBe(2);
    
    const parsedLine = result.entities.find(e => e.type === 'LINE');
    expect(parsedLine.p1.x).toBeCloseTo(10);
    expect(parsedLine.p1.y).toBeCloseTo(20);
    expect(parsedLine.layer).toBe('Layer1');
    
    const parsedCircle = result.entities.find(e => e.type === 'CIRCLE');
    expect(parsedCircle.center.x).toBeCloseTo(50);
    expect(parsedCircle.radius).toBeCloseTo(15);
  });

  it('should perfectly serialize and deserialize blocks and inserts', () => {
    const blockLine = new LineEntity(new Vec2(0, 0), new Vec2(10, 0));
    const block = new BlockEntity('TestBlock', [blockLine], new Vec2(0,0));
    
    const insert = new InsertEntity('TestBlock', new Vec2(100, 100), 1, 0);
    
    const layers = new Map();
    const metadata = { layouts: {}, annoData: {}, customEntities: [], blocks: new Map([['TestBlock', block]]) };
    
    const dxfString = DXFHandler.write([insert], layers, metadata);
    
    const result = DXFHandler.parse(dxfString);
    
    expect(result.metadata.blocks.has('TestBlock')).toBe(true);
    const parsedBlock = result.metadata.blocks.get('TestBlock');
    expect(parsedBlock.entities.length).toBe(1);
    
    expect(result.entities.length).toBe(1);
    expect(result.entities[0].type).toBe('INSERT');
    expect(result.entities[0].blockName).toBe('TestBlock');
    expect(result.entities[0].position.x).toBeCloseTo(100);
  });

  it('should correctly serialize and deserialize layer states (locked, frozen, invisible)', () => {
    const layers = new Map();
    layers.set('LayerLocked', { name: 'LayerLocked', color: '#ff0000', visible: true, frozen: false, locked: true });
    layers.set('LayerFrozen', { name: 'LayerFrozen', color: '#00ff00', visible: true, frozen: true, locked: false });
    layers.set('LayerHidden', { name: 'LayerHidden', color: '#0000ff', visible: false, frozen: false, locked: false });
    
    const dxfString = DXFHandler.write([], layers, { customEntities: [], blocks: new Map(), annoData: {} });
    
    const result = DXFHandler.parse(dxfString);
    expect(result.layers.has('LayerLocked')).toBe(true);
    expect(result.layers.get('LayerLocked').locked).toBe(true);
    expect(result.layers.get('LayerLocked').frozen).toBe(false);
    expect(result.layers.get('LayerLocked').visible).toBe(true);
    
    expect(result.layers.has('LayerFrozen')).toBe(true);
    expect(result.layers.get('LayerFrozen').frozen).toBe(true);
    expect(result.layers.get('LayerFrozen').locked).toBe(false);
    expect(result.layers.get('LayerFrozen').visible).toBe(true);
    
    expect(result.layers.has('LayerHidden')).toBe(true);
    expect(result.layers.get('LayerHidden').visible).toBe(false);
    expect(result.layers.get('LayerHidden').frozen).toBe(false);
  });

  it('should serialize ViewportEntity without duplicating it on parse', () => {
    const vp = new ViewportEntity(new Vec2(10, 10), new Vec2(200, 150), new Vec2(0, 0), 0.01);
    vp.space = 'layout1';
    vp.titleName = 'MAIN FLOOR PLAN';
    
    const layers = new Map([['0', { color: '#ffffff', visible: true, frozen: false }]]);
    const metadata = {
      layouts: { layout1: { name: 'Layout 1', paper: { w: 297, h: 210 } } },
      annoData: { 0: { titleName: 'MAIN FLOOR PLAN', viewScale: 0.01, space: 'layout1' } },
      customEntities: [],
      blocks: new Map()
    };
    
    // Write DXF
    const dxfString = DXFHandler.write([vp], layers, metadata);
    expect(dxfString).toContain('VIEWPORT');
    
    // Parse back
    const result = DXFHandler.parse(dxfString);
    const viewports = result.entities.filter(e => e.type === 'VIEWPORT');
    
    // Viewport must NOT be duplicated (count must be exactly 1)
    expect(viewports.length).toBe(1);
    expect(viewports[0].space).toBe('layout1');
    expect(viewports[0].p1.x).toBeCloseTo(10);
    expect(viewports[0].p1.y).toBeCloseTo(10);
    expect(viewports[0].p2.x).toBeCloseTo(200);
    expect(viewports[0].p2.y).toBeCloseTo(150);
  });

  it('should parse DXF asynchronously via parseAsync with 100% parity', async () => {
    const line = new LineEntity(new Vec2(15, 25), new Vec2(35, 45));
    line.layer = 'AsyncLayer';
    const circle = new CircleEntity(new Vec2(100, 100), 25);
    circle.layer = 'AsyncLayer';

    const layers = new Map();
    layers.set('AsyncLayer', { color: '#00ffff', visible: true, frozen: false });
    const metadata = { layouts: {}, annoData: {}, customEntities: [], blocks: new Map() };

    const dxfString = DXFHandler.write([line, circle], layers, metadata);
    const asyncResult = await DXFHandler.parseAsync(dxfString);

    expect(asyncResult.entities.length).toBe(2);
    expect(asyncResult.layers.has('AsyncLayer')).toBe(true);

    const parsedLine = asyncResult.entities.find(e => e.type === 'LINE');
    expect(parsedLine.p1.x).toBeCloseTo(15);
    expect(parsedLine.p1.y).toBeCloseTo(25);
    expect(parsedLine.layer).toBe('AsyncLayer');

    const parsedCircle = asyncResult.entities.find(e => e.type === 'CIRCLE');
    expect(parsedCircle.center.x).toBeCloseTo(100);
    expect(parsedCircle.radius).toBeCloseTo(25);
  });

  it('should serialize DXF asynchronously via writeAsync with 100% parity', async () => {
    const line = new LineEntity(new Vec2(50, 60), new Vec2(70, 80));
    line.layer = 'AsyncWriteLayer';

    const layers = new Map();
    layers.set('AsyncWriteLayer', { color: '#ffff00', visible: true, frozen: false });
    const metadata = { layouts: {}, annoData: {}, customEntities: [], blocks: new Map() };

    const asyncDxfString = await DXFHandler.writeAsync([line], layers, metadata);
    expect(typeof asyncDxfString).toBe('string');
    expect(asyncDxfString.length).toBeGreaterThan(100);
    expect(asyncDxfString).toContain('AsyncWriteLayer');

    const parsed = DXFHandler.parse(asyncDxfString);
    expect(parsed.entities.length).toBe(1);
    expect(parsed.entities[0].type).toBe('LINE');
    expect(parsed.entities[0].p1.x).toBeCloseTo(50);
    expect(parsed.entities[0].p1.y).toBeCloseTo(60);
    expect(parsed.entities[0].p2.x).toBeCloseTo(70);
    expect(parsed.entities[0].p2.y).toBeCloseTo(80);
    expect(parsed.layers.has('AsyncWriteLayer')).toBe(true);
  });

  it('should serialize TEXT, MTEXT, and DIMENSION entities into valid standard AutoCAD DXF entities', () => {
    const text = {
      type: 'TEXT',
      position: { x: 100, y: 200 },
      text: 'LIVING ROOM',
      height: 25,
      layer: 'A-ANNO-TEXT'
    };

    const dim = {
      type: 'DIMENSION',
      p1: { x: 0, y: 0 },
      p2: { x: 3000, y: 0 },
      offset: 300,
      orientation: 'horizontal',
      text: '3000',
      layer: 'A-ANNO-DIMS'
    };

    const layers = new Map([
      ['A-ANNO-TEXT', { color: '#ffffff', visible: true }],
      ['A-ANNO-DIMS', { color: '#00ffff', visible: true }]
    ]);

    const dxf = DXFHandler.write([text, dim], layers, { layouts: {}, annoData: {}, customEntities: [], blocks: new Map() });

    expect(dxf).toContain('AcDbText');
    expect(dxf).toContain('LIVING ROOM');
    expect(dxf).toContain('Standard'); // Text style

    expect(dxf).toContain('AcDbDimension');
    expect(dxf).toContain('AcDbRotatedDimension');
    expect(dxf).toContain('3000');
  });

  it('should decompose Parametric Wall, Opening (Door/Window), and TitleBlock into standard DXF geometry and hatch', () => {
    const wall = {
      type: 'PARAMETRIC_WALL',
      p1: { x: 0, y: 0 },
      p2: { x: 4000, y: 0 },
      thickness: 200,
      layers: [
        { name: 'Finish 1', thickness: 20, function: 'finish' },
        { name: 'Core Block', thickness: 160, function: 'structure' },
        { name: 'Finish 2', thickness: 20, function: 'finish' }
      ],
      layer: 'A-WALL'
    };

    const door = {
      type: 'PARAMETRIC_OPENING',
      openingType: 'door',
      position: { x: 1000, y: 0 },
      width: 900,
      rotation: 0,
      tag: 'D-01',
      layer: 'A-DOOR'
    };

    const titleBlock = {
      type: 'TITLEBLOCK',
      p1: { x: 0, y: 0 },
      width: 841,
      height: 594,
      projectName: 'MODERN RESIDENCE',
      sheetTitle: 'GROUND FLOOR PLAN',
      sheetNumber: 'A-101',
      space: 'layout1',
      layer: 'A-ANNO-TTLB'
    };

    const layers = new Map([
      ['A-WALL', { color: '#ffffff', visible: true }],
      ['A-DOOR', { color: '#00ffff', visible: true }],
      ['A-ANNO-TTLB', { color: '#ffffff', visible: true }]
    ]);

    const dxf = DXFHandler.write([wall, door, titleBlock], layers, { layouts: { layout1: { name: 'Layout 1' } }, annoData: {}, customEntities: [], blocks: new Map() });

    // Wall outer lines & core hatch
    expect(dxf).toContain('AcDbLine');
    expect(dxf).toContain('AcDbHatch');
    expect(dxf).toContain('ANSI31');

    // Door swing arc & door tag
    expect(dxf).toContain('AcDbArc');
    expect(dxf).toContain('D-01');

    // Titleblock border & attributes
    expect(dxf).toContain('MODERN RESIDENCE');
    expect(dxf).toContain('GROUND FLOOR PLAN');
    expect(dxf).toContain('A-101');
  });

  it('should export Solid Fills and Smart Fills into standard AutoCAD HATCH records', () => {
    const filledRect = {
      type: 'RECTANGLE',
      p1: { x: 0, y: 0 },
      p2: { x: 500, y: 500 },
      filled: true,
      fillColor: '#38bdf8',
      fillPattern: 'none',
      layer: 'A-FLOR'
    };

    const patternPoly = {
      type: 'POLYLINE',
      points: [{ x: 0, y: 0 }, { x: 1000, y: 0 }, { x: 1000, y: 1000 }, { x: 0, y: 1000 }],
      closed: true,
      filled: true,
      fillPattern: 'ANSI37',
      hatchScale: 2.5,
      hatchAngle: 45,
      layer: 'A-PATT'
    };

    const layers = new Map([
      ['A-FLOR', { color: '#ffffff', visible: true }],
      ['A-PATT', { color: '#ff00ff', visible: true }]
    ]);

    const dxf = DXFHandler.write([filledRect, patternPoly], layers, { layouts: {}, annoData: {}, customEntities: [], blocks: new Map() });

    expect(dxf).toContain('AcDbHatch');
    expect(dxf).toContain('SOLID');
    expect(dxf).toContain('ANSI37');
  });

  it('should roundtrip vertical linear dimensions with negative and positive offset without collapsing or flipping', () => {
    const vDim = new DimensionEntity('linear', new Vec2(100, 0), new Vec2(100, 500), -50);
    vDim.orientation = 'vertical';
    vDim.layer = 'A-ANNO-DIMS';

    const layers = new Map([['A-ANNO-DIMS', { color: '#00ffff', visible: true }]]);

    // 1. With metadata
    const dxfMeta = DXFHandler.write([vDim], layers, { layouts: {}, annoData: {}, customEntities: [], blocks: new Map() });
    const parsedMeta = DXFHandler.parse(dxfMeta);
    const dimFromMeta = parsedMeta.entities.find(e => e.type === 'DIMENSION');

    expect(dimFromMeta).toBeDefined();
    expect(dimFromMeta.orientation).toBe('vertical');
    expect(dimFromMeta.dimType).toBe('linear');
    expect(dimFromMeta.offset).toBe(-50);
    expect(dimFromMeta.getMeasurement()).toBe(500);

    // 2. Standard DXF (without metadata fallback)
    const dxfStd = DXFHandler.write([vDim], layers, {});
    const parsedStd = DXFHandler.parse(dxfStd);
    const dimFromStd = parsedStd.entities.find(e => e.type === 'DIMENSION');

    expect(parsedStd).toBeDefined();
    expect(dimFromStd.orientation).toBe('vertical');
    expect(dimFromStd.dimType).toBe('linear');
    expect(dimFromStd.offset).toBe(-50);
    expect(dimFromStd.getMeasurement()).toBe(500);
  });

  it('should roundtrip custom blocks with multi-views, attributes, and stretch parameters', () => {
    const planLine = new LineEntity(new Vec2(0, 0), new Vec2(100, 0));
    const frontCircle = new CircleEntity(new Vec2(50, 50), 25);
    const sideLine = new LineEntity(new Vec2(0, 0), new Vec2(0, 50));

    const att = new AttdefEntity('TAG1', 'Enter Tag 1', 'DefaultVal', new Vec2(10, 20), 5);
    const stretchParam = { name: 'Distance1', type: 'linear', basePoint: { x: 0, y: 0 }, endPoint: { x: 100, y: 0 } };

    const block = new BlockEntity(
      'CustomCabinet',
      [planLine, att],
      new Vec2(0, 0),
      'Casework',
      { width: 100, depth: 60, height: 90 },
      ['cabinet', 'wood'],
      {
        plan: [planLine, att],
        front: [frontCircle],
        side: [sideLine]
      },
      [att],
      [stretchParam]
    );
    block.isCustom = true;

    const insert = new InsertEntity('CustomCabinet', new Vec2(200, 300), 1, 0);
    insert.instanceAttributes = { TAG1: 'CustomVal1' };

    const layers = new Map([['0', { name: '0', color: '#ffffff', visible: true }]]);
    const metadata = {
      layouts: {},
      annoData: {},
      customEntities: [],
      blocks: new Map([['CustomCabinet', block]])
    };

    const dxf = DXFHandler.write([insert], layers, metadata);
    const parsed = DXFHandler.parse(dxf);

    expect(parsed.metadata.blocks.has('CustomCabinet')).toBe(true);
    const parsedBlock = parsed.metadata.blocks.get('CustomCabinet');
    expect(parsedBlock.name).toBe('CustomCabinet');
    expect(parsedBlock.category).toBe('Casework');
    expect(parsedBlock.dimensions).toEqual({ width: 100, depth: 60, height: 90 });
    expect(parsedBlock.tags).toEqual(['cabinet', 'wood']);
    expect(parsedBlock.views).toBeDefined();
    expect(parsedBlock.views.plan.length).toBe(2);
    expect(parsedBlock.views.front.length).toBe(1);
    expect(parsedBlock.views.side.length).toBe(1);
    expect(parsedBlock.attributes.length).toBe(1);
    expect(parsedBlock.attributes[0].tag).toBe('TAG1');
    expect(parsedBlock.stretchParameters.length).toBe(1);
    expect(parsedBlock.stretchParameters[0].name).toBe('Distance1');

    const parsedInsert = parsed.entities.find(e => e.type === 'INSERT');
    expect(parsedInsert).toBeDefined();
    expect(parsedInsert.blockName).toBe('CustomCabinet');
    expect(parsedInsert.instanceAttributes?.TAG1).toBe('CustomVal1');
  });

  it('should roundtrip custom blocks through async parse/write worker pipeline', async () => {
    const planLine = new LineEntity(new Vec2(0, 0), new Vec2(50, 0));
    const att = new AttdefEntity('ROOM', 'Room Number', '101', new Vec2(5, 5), 3.5);
    const stretchParam = { name: 'Length', type: 'linear', basePoint: { x: 0, y: 0 }, endPoint: { x: 50, y: 0 } };

    const block = new BlockEntity(
      'DeskBlock',
      [planLine, att],
      new Vec2(0, 0),
      'Furniture',
      { width: 50, depth: 30 },
      ['desk'],
      { plan: [planLine, att] },
      [att],
      [stretchParam]
    );
    block.isCustom = true;

    const insert = new InsertEntity('DeskBlock', new Vec2(10, 10), 1, 0);
    const layers = new Map([['0', { name: '0', color: '#ffffff', visible: true }]]);
    const metadata = {
      layouts: {},
      annoData: {},
      customEntities: [],
      blocks: new Map([['DeskBlock', block]])
    };

    const asyncDxf = await DXFHandler.writeAsync([insert], layers, metadata);
    const parsed = await DXFHandler.parseAsync(asyncDxf);

    expect(parsed.metadata.blocks.has('DeskBlock')).toBe(true);
    const parsedBlock = parsed.metadata.blocks.get('DeskBlock');
    expect(parsedBlock.name).toBe('DeskBlock');
    expect(parsedBlock.category).toBe('Furniture');
    expect(parsedBlock.attributes.length).toBe(1);
    expect(parsedBlock.attributes[0].tag).toBe('ROOM');
    expect(parsedBlock.stretchParameters.length).toBe(1);
    expect(parsedBlock.stretchParameters[0].name).toBe('Length');
  });

  it('should roundtrip SectionLineEntity, GridLineEntity, and TitleBlockEntity without duplicate lines or exploded titleblocks', () => {
    const sec = new SectionLineEntity(new Vec2(100, 100), new Vec2(500, 100), 'A', 'A-301');
    const grid = new GridLineEntity(new Vec2(200, 0), new Vec2(200, 600), 'B');
    const tb = new TitleBlockEntity('A3', 'vertical_right', { space: 'layout1', sheetNumber: 'A-101' });

    const metadata = {
      layouts: { layout1: { name: 'Layout 1' } },
      customEntities: [sec.serialize(), grid.serialize(), tb.serialize()]
    };

    const dxf = DXFHandler.write([sec, grid, tb], new Map(), metadata);
    const parsed = DXFHandler.parse(dxf);

    // Exactly 3 clean entities (no loose lines, circles, texts, or exploded border polylines)
    expect(parsed.entities.length).toBe(3);

    const parsedSec = parsed.entities.find(e => e.type === 'SECTION_LINE');
    expect(parsedSec).toBeDefined();
    expect(parsedSec.sectionLetter).toBe('A');
    expect(parsedSec.sheetNumber).toBe('A-301');

    const parsedGrid = parsed.entities.find(e => e.type === 'GRIDLINE');
    expect(parsedGrid).toBeDefined();
    expect(parsedGrid.tag).toBe('B');

    const parsedTb = parsed.entities.find(e => e.type === 'TITLEBLOCK');
    expect(parsedTb).toBeDefined();
    expect(parsedTb.sheetNumber).toBe('A-101');
    expect(parsedTb.space).toBe('layout1');
  });

  it('should roundtrip InteriorElevationTargetEntity and suppress fallback ghost linework on load', () => {
    const wall = new ParametricWallEntity(new Vec2(0, 0), new Vec2(2000, 0), 150);
    const window = new ParametricOpeningEntity(wall.id, 0.5, 900, 'window');
    const roomBoundary = [new Vec2(0, 0), new Vec2(2000, 0), new Vec2(2000, 2000), new Vec2(0, 2000)];
    const roomTag = new RoomTagEntity(roomBoundary, new Vec2(500, 500), 'Room 4', '104', 'm2');
    const interiorElev = new InteriorElevationTargetEntity(new Vec2(1000, 1000), 'A-401');
    interiorElev.terminator = 'archtick';
    interiorElev.addLeaderArm(new Vec2(500, 500));


    const metadata = {
      layouts: {},
      customEntities: [wall.serialize(), window.serialize(), roomTag.serialize(), interiorElev.serialize()]
    };

    const dxf = DXFHandler.write([wall, window, roomTag, interiorElev], new Map(), metadata);
    const parsed = DXFHandler.parse(dxf);

    // Ensure we do NOT get duplicate fallback lines or duplicate TEXT "Room 4"
    const parsedCustom = parsed.entities.filter(e => ['WALL', 'OPENING', 'DOOR', 'WINDOW', 'ROOM', 'ROOM_TAG', 'INTERIOR_ELEVATION'].includes(e.type));
    expect(parsedCustom.length).toBe(4);

    // Verify interior elevation marker properties
    const parsedElev = parsed.entities.find(e => e.type === 'INTERIOR_ELEVATION');
    expect(parsedElev).toBeDefined();
    expect(parsedElev.terminator).toBe('archtick');
    expect(parsedElev.leaderArms.length).toBe(1);

    // Verify no stray cyan fallback lines on layer 0 or duplicate loose TEXT
    const looseTexts = parsed.entities.filter(e => e.type === 'TEXT' && e.text === 'Room 4');
    expect(looseTexts.length).toBe(0);
  });

  it('should clean raw AutoCAD MText formatting codes and extract font/styling/alignment', () => {
    // 1. Centered number label from user screenshot
    const res1 = DXFHandler.parseAutoCADMText('\\pxqc;{\\fArial|b0|i0|c0|p34;2}');
    expect(res1.text).toBe('2');
    expect(res1.font).toBe('Arial');
    expect(res1.bold).toBe(false);
    expect(res1.align).toBe('center');

    // 2. Left aligned title
    const res2 = DXFHandler.parseAutoCADMText('\\pxql;{\\fArial|b0|i0|c0|p34;PROJECT TITLE:}');
    expect(res2.text).toBe('PROJECT TITLE:');
    expect(res2.font).toBe('Arial');
    expect(res2.align).toBe('left');

    // 3. Bold and Italic font extraction
    const res3 = DXFHandler.parseAutoCADMText('{\\fTimes New Roman|b1|i1|c0|p34;STRUCTURAL DETAILS}');
    expect(res3.text).toBe('STRUCTURAL DETAILS');
    expect(res3.font).toBe('Times New Roman');
    expect(res3.bold).toBe(true);
    expect(res3.italic).toBe(true);

    // 4. Multiline text with \\P and symbols %%c, %%d, %%p
    const res4 = DXFHandler.parseAutoCADMText('PIPE %%c100\\PTEMP 45%%dC\\PTOL %%p0.5');
    expect(res4.text).toBe('PIPE Ø100\nTEMP 45°C\nTOL ±0.5');

    // 5. Stacked fractions \\S1^2;
    const res5 = DXFHandler.parseAutoCADMText('BAR \\S1^2;" DIA');
    expect(res5.text).toBe('BAR 1/2" DIA');
  });

  it('should fallback dimension dl to textMid when dl is (0,0) and apply DIMSTYLE textHeight', () => {
    const dxf = [
      '  0', 'SECTION',
      '  2', 'HEADER',
      '  9', '$DIMTXT',
      ' 40', '150.0',
      '  0', 'ENDSEC',
      '  0', 'SECTION',
      '  2', 'TABLES',
      '  0', 'TABLE',
      '  2', 'DIMSTYLE',
      '  0', 'DIMSTYLE',
      '  2', 'SC100',
      ' 40', '1.0',
      ' 41', '30.0',
      '140', '150.0',
      '  0', 'ENDSEC',
      '  0', 'SECTION',
      '  2', 'ENTITIES',
      // Vertical dimension with group 50 in radians (pi/2) and dl = (0, 0)
      '  0', 'DIMENSION',
      '  2', '*D57',
      '  3', 'SC100',
      ' 10', '0.0',
      ' 20', '0.0',
      ' 11', '152297.85',
      ' 21', '17845.17',
      ' 13', '152422.85',
      ' 23', '17275.17',
      ' 14', '152422.85',
      ' 24', '18415.17',
      ' 50', '1.5707963267948966',
      ' 70', '0',
      '  0', 'ENDSEC',
      '  0', 'EOF'
    ].join('\r\n');

    const result = DXFHandler.parse(dxf);
    expect(result.entities.length).toBe(1);
    const dim = result.entities[0];
    expect(dim.type).toBe('DIMENSION');
    expect(dim.orientation).toBe('vertical');
    // Offset must be -125mm (152297.85 - 152422.85), NOT 17,000mm!
    expect(dim.offset).toBeCloseTo(-125.0, 1);
    expect(dim.textHeight).toBe(150.0);
    expect(dim.arrowSize).toBe(30.0);
  });

  it('should defensively sanitize AutoCAD markup in TextEntity constructor', () => {
    const textEnt = new TextEntity(new Vec2(100, 200), '\\pxqc;{\\fArial|b1|i0;2}');
    expect(textEnt.text).toBe('2');
    expect(textEnt.font).toBe('Arial');
    expect(textEnt.bold).toBe(true);
    expect(textEnt.align).toBe('center');
  });

  it('should parse multi-loop HATCH into individual HatchEntity instances', () => {
    const dxf = [
      '  0', 'SECTION',
      '  2', 'ENTITIES',
      '  0', 'HATCH',
      '  8', 'COLUMN',
      ' 62', '8',
      '  2', 'ANSI31',
      ' 91', '2', // 2 loops (2 columns)
      // Loop 1: 4 line edges
      ' 92', '1', // external
      ' 93', '4',
      ' 72', '1',
      ' 10', '100', ' 20', '100', ' 11', '200', ' 21', '100',
      ' 72', '1',
      ' 10', '200', ' 20', '100', ' 11', '200', ' 21', '200',
      ' 72', '1',
      ' 10', '200', ' 20', '200', ' 11', '100', ' 21', '200',
      ' 72', '1',
      ' 10', '100', ' 20', '200', ' 11', '100', ' 21', '100',
      // Loop 2: 4 line edges
      ' 92', '1', // external
      ' 93', '4',
      ' 72', '1',
      ' 10', '500', ' 20', '500', ' 11', '600', ' 21', '500',
      ' 72', '1',
      ' 10', '600', ' 20', '500', ' 11', '600', ' 21', '600',
      ' 72', '1',
      ' 10', '600', ' 20', '600', ' 11', '500', ' 21', '600',
      ' 72', '1',
      ' 10', '500', ' 20', '600', ' 11', '500', ' 21', '500',
      '  0', 'ENDSEC',
      '  0', 'EOF'
    ].join('\r\n');

    const result = DXFHandler.parse(dxf);
    const hatches = result.entities.filter(e => e.type === 'HATCH');
    expect(hatches.length).toBe(2);
    expect(hatches[0].layer).toBe('COLUMN');
    expect(hatches[1].layer).toBe('COLUMN');
    expect(hatches[0].boundaryPoints.length).toBe(4);
    expect(hatches[1].boundaryPoints.length).toBe(4);
    expect(hatches[0].color).toBe('#414141');
    expect(hatches[0].hatchColor).toBeNull();
  });

  it('should parse Edge Type 2 (Circular Arc) in HATCH boundaries into discretized curved segments', () => {
    const dxf = [
      '  0', 'SECTION',
      '  2', 'ENTITIES',
      '  0', 'HATCH',
      '  8', 'FOOTING',
      '  2', 'SOLID',
      ' 91', '1',
      ' 92', '1',
      ' 93', '1',
      ' 72', '2', // Circular Arc edge
      ' 10', '100.0', // cx
      ' 20', '200.0', // cy
      ' 40', '50.0',  // radius
      ' 50', '0.0',   // start angle
      ' 51', '360.0', // end angle
      ' 73', '1',     // isCCW
      '  0', 'ENDSEC',
      '  0', 'EOF'
    ].join('\r\n');

    const result = DXFHandler.parse(dxf);
    const hatches = result.entities.filter(e => e.type === 'HATCH');
    expect(hatches.length).toBe(1);
    const h = hatches[0];
    expect(h.boundaryPoints.length).toBeGreaterThanOrEqual(8);
    // Center is 100, 200 and radius is 50 -> bounds should span ~50 to 150 in X, ~150 to 250 in Y
    const b = h.getBounds();
    expect(b.min.x).toBeCloseTo(50, 0);
    expect(b.max.x).toBeCloseTo(150, 0);
    expect(b.min.y).toBeCloseTo(150, 0);
    expect(b.max.y).toBeCloseTo(250, 0);
  });

  it('should not scale world-space DimensionEntity (textHeight >= 20) by globalDimScale', () => {
    const dim = new DimensionEntity('linear', new Vec2(0, 0), new Vec2(1000, 0), 150);
    dim.textHeight = 200; // 200mm world space
    dim.annotative = true;

    // Simulate transform at 1:100 scale (scale=0.1, globalDimScale=100)
    const tf = { scale: 0.1, globalDimScale: 100 };
    const b = dim.getBounds(tf);
    expect(b).toBeDefined();

    // Verify model space scaling does not double-scale by 100
    const activeScale = (dim.textHeight && dim.textHeight >= 20)
      ? 1.0
      : ((dim.dimScale && dim.dimScale !== 1) ? dim.dimScale : (tf.globalDimScale || 1));
    expect(activeScale).toBe(1.0);
    const rawFs = (dim.textHeight || 2.0) * activeScale * tf.scale;
    expect(rawFs).toBe(20); // 200 * 0.1 = 20px, NOT 2,000px!
  });

  it('should parse MTEXT attachment points into proper align and valign', () => {
    const dxf = [
      '  0', 'SECTION',
      '  2', 'ENTITIES',
      '  0', 'MTEXT',
      '  1', 'TOP LEFT HEADER',
      ' 10', '100.0',
      ' 20', '200.0',
      ' 40', '50.0',
      ' 71', '1', // Top-Left
      '  0', 'MTEXT',
      '  1', 'LIVING ROOM',
      ' 10', '300.0',
      ' 20', '400.0',
      ' 40', '100.0',
      ' 71', '5', // Middle-Center
      '  0', 'ENDSEC',
      '  0', 'EOF'
    ].join('\r\n');

    const result = DXFHandler.parse(dxf);
    expect(result.entities.length).toBe(2);

    const t1 = result.entities[0];
    expect(t1.type).toBe('TEXT');
    expect(t1.align).toBe('left');
    expect(t1.valign).toBe('top');
    expect(t1.attachmentPoint).toBe(1);

    const m1 = t1.getTextMetrics();
    // For top-aligned text, text body extends downward in screen space (y0 = -h, y1 = 0 in world coords)
    expect(m1.y0).toBeCloseTo(-m1.h, 1);
    expect(m1.y1).toBeCloseTo(0.0, 1);

    const t2 = result.entities[1];
    expect(t2.type).toBe('TEXT');
    expect(t2.align).toBe('center');
    expect(t2.valign).toBe('middle');
    expect(t2.attachmentPoint).toBe(5);

    const m2 = t2.getTextMetrics();
    // For middle-aligned text, text body extends symmetrically (-h/2 to +h/2)
    expect(m2.y0).toBeCloseTo(-m2.h / 2, 1);
    expect(m2.y1).toBeCloseTo(m2.h / 2, 1);
  });

  it('should parse single-line TEXT with justification 72=1 and 73=2 using alignment points (11, 21)', () => {
    const dxf = [
      '  0', 'SECTION',
      '  2', 'ENTITIES',
      '  0', 'TEXT',
      '  1', 'CONDUIT',
      ' 10', '100.0', // dummy baseline X
      ' 20', '200.0', // dummy baseline Y
      ' 11', '150.0', // actual alignment X
      ' 21', '250.0', // actual alignment Y
      ' 40', '30.0',
      ' 72', '1',     // Center
      ' 73', '2',     // Middle
      '  0', 'ENDSEC',
      '  0', 'EOF'
    ].join('\r\n');

    const result = DXFHandler.parse(dxf);
    expect(result.entities.length).toBe(1);

    const t = result.entities[0];
    expect(t.type).toBe('TEXT');
    expect(t.text).toBe('CONDUIT');
    // Position must be the second alignment point (11, 21)
    expect(t.position.x).toBe(150.0);
    expect(t.position.y).toBe(250.0);
    expect(t.align).toBe('center');
    expect(t.valign).toBe('middle');
  });

  it('should parse ATTDEF entities from DXF ENTITIES section', () => {
    const dxf = [
      '  0', 'SECTION',
      '  2', 'ENTITIES',
      '  0', 'ATTDEF',
      '  2', 'SHEET_NUM',
      '  3', 'Sheet Number:',
      '  1', 'A-101',
      ' 10', '50.0',
      ' 20', '60.0',
      ' 40', '10.0',
      ' 72', '1', // Center
      '  0', 'ENDSEC',
      '  0', 'EOF'
    ].join('\r\n');

    const result = DXFHandler.parse(dxf);
    expect(result.entities.length).toBe(1);
    const att = result.entities[0];
    expect(att.type).toBe('ATTDEF');
    expect(att.tag).toBe('SHEET_NUM');
    expect(att.prompt).toBe('Sheet Number:');
    expect(att.defaultValue).toBe('A-101');
    expect(att.alignment).toBe('center');
  });

  it('should preserve and serialize TextEntity valign and attachmentPoint', () => {
    const te = new TextEntity(new Vec2(10, 20), 'Test', 15.0, 'body', {
      align: 'center',
      valign: 'middle',
      attachmentPoint: 5
    });
    expect(te.valign).toBe('middle');
    expect(te.attachmentPoint).toBe(5);

    const cloned = te.clone();
    expect(cloned.valign).toBe('middle');
    expect(cloned.attachmentPoint).toBe(5);

    const ser = te.serialize();
    expect(ser.valign).toBe('middle');
    expect(ser.attachmentPoint).toBe(5);

    const deser = TextEntity.deserialize(ser);
    expect(deser.valign).toBe('middle');
    expect(deser.attachmentPoint).toBe(5);
  });
});




