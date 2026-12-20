import { describe, it, expect } from 'vitest';
import { Vec2 } from '../math/Vec2.js';
import {
  AttdefEntity,
  AttribEntity,
  InsertEntity,
  BlockEntity,
  LineEntity,
  TextEntity
} from './Geometry.js';
import { DXFHandler } from '../io/DXFHandler.js';

describe('Block Attributes and Dynamic Block System', () => {
  describe('1. AttdefEntity (Attribute Definition)', () => {
    it('initializes with correct defaults and uppercase tag', () => {
      const att = new AttdefEntity('door_no', 'Enter Door Number:', 'D-101', new Vec2(100, 200), 150, 0, 'center', 0);
      expect(att.type).toBe('ATTDEF');
      expect(att.tag).toBe('DOOR_NO');
      expect(att.prompt).toBe('Enter Door Number:');
      expect(att.defaultValue).toBe('D-101');
      expect(att.position.x).toBe(100);
      expect(att.position.y).toBe(200);
      expect(att.textHeight).toBe(150);
      expect(att.alignment).toBe('center');
      expect(att.flags).toBe(0);
      expect(att.invisible).toBe(false);
      expect(att.constant).toBe(false);
    });

    it('correctly decodes standard AutoCAD bitwise flags', () => {
      // 1: invisible, 2: constant, 4: verify, 8: preset
      const att = new AttdefEntity('TAG', 'Prompt:', 'Val', new Vec2(0, 0), 100, 0, 'left', 1 | 2 | 4 | 8);
      expect(att.invisible).toBe(true);
      expect(att.constant).toBe(true);
      expect(att.verify).toBe(true);
      expect(att.preset).toBe(true);

      const plain = new AttdefEntity('TAG', 'Prompt:', 'Val', new Vec2(0, 0), 100, 0, 'left', 0);
      expect(plain.invisible).toBe(false);
      expect(plain.constant).toBe(false);
      expect(plain.verify).toBe(false);
      expect(plain.preset).toBe(false);
    });

    it('serializes to JSON and reconstructs identically via fromJSON', () => {
      const att = new AttdefEntity('ROOM_NAME', 'Room Name:', 'LIVING', new Vec2(500, 300), 200, Math.PI / 4, 'right', 1);
      att.layer = 'A-ANNO';
      att.color = '#ffaa00';

      const json = att.toJSON();
      expect(json.type).toBe('ATTDEF');
      expect(json.tag).toBe('ROOM_NAME');
      expect(json.flags).toBe(1);

      const clone = AttdefEntity.fromJSON(json);
      expect(clone.type).toBe('ATTDEF');
      expect(clone.tag).toBe('ROOM_NAME');
      expect(clone.prompt).toBe('Room Name:');
      expect(clone.defaultValue).toBe('LIVING');
      expect(clone.position.x).toBe(500);
      expect(clone.position.y).toBe(300);
      expect(clone.textHeight).toBe(200);
      expect(clone.rotation).toBeCloseTo(Math.PI / 4);
      expect(clone.alignment).toBe('right');
      expect(clone.flags).toBe(1);
      expect(clone.invisible).toBe(true);
      expect(clone.layer).toBe('A-ANNO');
      expect(clone.color).toBe('#ffaa00');
    });

    it('creates an independent clone', () => {
      const att = new AttdefEntity('TAG', 'Prompt:', 'Val', new Vec2(10, 20), 100);
      const cloned = att.clone();
      expect(cloned.tag).toBe('TAG');
      cloned.position.x = 999;
      expect(att.position.x).toBe(10);
    });

    it('computes valid bounding box and grip points', () => {
      const att = new AttdefEntity('TAG', 'Prompt:', 'Val', new Vec2(50, 50), 100);
      const bbox = att.getBoundingBox();
      expect(bbox.minX).toBeLessThanOrEqual(50);
      expect(bbox.maxX).toBeGreaterThanOrEqual(50);

      const grips = att.getGrips();
      expect(grips.length).toBeGreaterThanOrEqual(1);
      expect(grips[0].type).toBe('position');
      expect(grips[0].point.x).toBe(50);
      expect(grips[0].point.y).toBe(50);
    });
  });

  describe('2. AttribEntity (Instance Block Attribute)', () => {
    it('initializes with tag, value, position and flags', () => {
      const attrib = new AttribEntity('COST', '$2500', new Vec2(30, 40), 120, 0, 'center', 1);
      expect(attrib.type).toBe('ATTRIB');
      expect(attrib.tag).toBe('COST');
      expect(attrib.value).toBe('$2500');
      expect(attrib.position.x).toBe(30);
      expect(attrib.position.y).toBe(40);
      expect(attrib.textHeight).toBe(120);
      expect(attrib.flags).toBe(1);
      expect(attrib.invisible).toBe(true);
      expect(attrib.constant).toBe(false);
    });

    it('serializes to JSON and round-trips through fromJSON', () => {
      const attrib = new AttribEntity('FIRE_RATING', '2HR', new Vec2(100, 150), 150, 0, 'left', 0);
      const json = attrib.toJSON();
      expect(json.type).toBe('ATTRIB');
      expect(json.tag).toBe('FIRE_RATING');
      expect(json.value).toBe('2HR');

      const restored = AttribEntity.fromJSON(json);
      expect(restored.tag).toBe('FIRE_RATING');
      expect(restored.value).toBe('2HR');
      expect(restored.position.x).toBe(100);
      expect(restored.position.y).toBe(150);
    });
  });

  describe('3. InsertEntity Block Attributes Management', () => {
    it('aggregates block definition ATTDEFs and defaults', () => {
      const attdef1 = new AttdefEntity('ROOM_NO', 'Room No:', '101', new Vec2(0, 0), 150);
      const attdef2 = new AttdefEntity('ROOM_NAME', 'Room Name:', 'OFFICE', new Vec2(0, -200), 150);
      const blockDef = new BlockEntity('RoomTagBlock', [attdef1, attdef2], new Vec2(0, 0));

      const insert = new InsertEntity('RoomTagBlock', new Vec2(1000, 2000), 1, 0);
      expect(insert.hasAttributes(blockDef)).toBe(true);

      const attrs = insert.getBlockAttributes(blockDef);
      expect(attrs.length).toBe(2);
      expect(attrs[0].tag).toBe('ROOM_NO');
      expect(attrs[0].value).toBe('101');
      expect(attrs[1].tag).toBe('ROOM_NAME');
      expect(attrs[1].value).toBe('OFFICE');
    });

    it('allows setting and reading custom instance attribute values', () => {
      const attdef = new AttdefEntity('TAG', 'Prompt:', 'Default', new Vec2(0, 0), 150);
      const blockDef = new BlockEntity('TestBlock', [attdef], new Vec2(0, 0));

      const insert = new InsertEntity('TestBlock', new Vec2(0, 0), 1, 0);
      expect(insert.getAttributeValue('TAG')).toBe('');

      insert.setAttributeValue('TAG', 'Custom-42');
      expect(insert.getAttributeValue('TAG')).toBe('Custom-42');

      const attrs = insert.getBlockAttributes(blockDef);
      expect(attrs.find(a => a.tag === 'TAG').value).toBe('Custom-42');
    });

    it('supports instance attributeEntities (from imported DXF ATTRIB records)', () => {
      const insert = new InsertEntity('ImportedBlock', new Vec2(500, 500), 1, 0);
      insert.attributeEntities = [
        new AttribEntity('ELEVATION', '3000mm', new Vec2(510, 520), 120),
        new AttribEntity('MATERIAL', 'CONCRETE', new Vec2(510, 500), 120)
      ];

      expect(insert.hasAttributes()).toBe(true);
      expect(insert.getAttributeValue('ELEVATION')).toBe('3000mm');
      expect(insert.getAttributeValue('MATERIAL')).toBe('CONCRETE');

      // Update value
      insert.setAttributeValue('ELEVATION', '3500mm');
      expect(insert.getAttributeValue('ELEVATION')).toBe('3500mm');
      expect(insert.attributeEntities[0].value).toBe('3500mm');
    });

    it('serializes and deserializes attribute state, effectiveBlockName, and visibilityState', () => {
      const insert = new InsertEntity('*U12', new Vec2(100, 200), 1.5, Math.PI / 2);
      insert.effectiveBlockName = 'DoorDynamic';
      insert.visibilityState = 'Elevation';
      insert.instanceAttributes = { 'WIDTH': '900', 'HEIGHT': '2100' };
      insert.attributeEntities = [
        new AttribEntity('WIDTH', '900', new Vec2(100, 200), 150),
        new AttribEntity('HEIGHT', '2100', new Vec2(100, 250), 150)
      ];

      const json = insert.toJSON();
      expect(json.blockName).toBe('*U12');
      expect(json.effectiveBlockName).toBe('DoorDynamic');
      expect(json.visibilityState).toBe('Elevation');
      expect(json.instanceAttributes.WIDTH).toBe('900');
      expect(json.attributeEntities.length).toBe(2);

      const restored = InsertEntity.fromJSON(json);
      expect(restored.blockName).toBe('*U12');
      expect(restored.effectiveBlockName).toBe('DoorDynamic');
      expect(restored.visibilityState).toBe('Elevation');
      expect(restored.instanceAttributes.WIDTH).toBe('900');
      expect(restored.attributeEntities.length).toBe(2);
      expect(restored.attributeEntities[0].tag).toBe('WIDTH');
      expect(restored.attributeEntities[0].value).toBe('900');
    });
  });

  describe('4. Dynamic Block Parameters & Grips', () => {
    it('executes flip action grips inverting scale and normalizes dimensions', () => {
      const insert = new InsertEntity('DoorBlock', new Vec2(100, 100), 1, 0);
      expect(insert.scale).toBe(1);

      insert.executeActionGrip('flip_x');
      expect(typeof insert.scale).toBe('object');
      expect(insert.scale.x).toBe(-1);
      expect(insert.scale.y).toBe(1);

      insert.executeActionGrip('flip_y');
      expect(insert.scale.x).toBe(-1);
      expect(insert.scale.y).toBe(-1);

      insert.executeActionGrip('flip_x');
      expect(insert.scale.x).toBe(1);
      expect(insert.scale.y).toBe(-1);
    });

    it('generates dynamic grips for visibility dropdown and flip actions', () => {
      const blockDef = {
        name: 'ParametricChair',
        visibilityStates: ['Top Plan', 'Front Elevation', 'Side Profile'],
        hasFlip: true,
        entities: [new LineEntity(new Vec2(0, 0), new Vec2(500, 500))]
      };

      const insert = new InsertEntity('ParametricChair', new Vec2(1000, 1000), 1, 0);
      const grips = insert.getGrips(blockDef);

      const dropdownGrip = grips.find(g => g.type === 'action' && g.icon === 'dropdown');
      expect(dropdownGrip).toBeDefined();

      const flipX = grips.find(g => g.actionId === 'flip_x');
      const flipY = grips.find(g => g.actionId === 'flip_y');
      expect(flipX).toBeDefined();
      expect(flipY).toBeDefined();
    });

    it('resolves transformed entities using effectiveBlockName and visibilityState', () => {
      const planLine = new LineEntity(new Vec2(0, 0), new Vec2(100, 0));
      const elevLine = new LineEntity(new Vec2(0, 0), new Vec2(0, 100));

      const multiViewBlock = {
        name: 'MultiViewWindow',
        views: {
          plan: [planLine],
          elevation: [elevLine]
        }
      };

      const blocksMap = new Map();
      blocksMap.set('MultiViewWindow', multiViewBlock);

      const insert = new InsertEntity('*U5', new Vec2(200, 300), 1, 0);
      insert.effectiveBlockName = 'MultiViewWindow';
      insert.visibilityState = 'elevation';

      const transformed = insert.getTransformedEntities(blocksMap);
      expect(transformed.length).toBeGreaterThanOrEqual(1);
      // In elevation, start is (200, 300) and end is (200, 400)
      const line = transformed.find(e => e.type === 'LINE');
      expect(line).toBeDefined();
      expect(line.p1.x).toBeCloseTo(200);
      expect(line.p1.y).toBeCloseTo(300);
      expect(line.p2.y).toBeCloseTo(400);
    });
  });

  describe('5. DXFHandler Round-Trip: ATTDEF, ATTRIB, and Anonymous Blocks', () => {
    it('serializes and parses standalone ATTDEF entities', () => {
      const attdef = new AttdefEntity('GRID_COL', 'Enter Column Label:', 'A-1', new Vec2(150, 250), 200, 0, 'center', 0);
      attdef.layer = 'S-GRID-ANNO';

      const entities = [attdef];
      const layers = new Map([['S-GRID-ANNO', { color: '#ffffff', visible: true, frozen: false }]]);
      const metadata = { layouts: {}, annoData: {}, customEntities: [], blocks: new Map() };

      const dxf = DXFHandler.write(entities, layers, metadata);
      expect(dxf).toContain('ATTDEF');
      expect(dxf).toContain('GRID_COL');
      expect(dxf).toContain('Enter Column Label:');
      expect(dxf).toContain('A-1');

      const parsed = DXFHandler.parse(dxf);
      const parsedAttdef = parsed.entities.find(e => e.type === 'ATTDEF');
      expect(parsedAttdef).toBeDefined();
      expect(parsedAttdef.tag).toBe('GRID_COL');
      expect(parsedAttdef.defaultValue).toBe('A-1');
      expect(parsedAttdef.position.x).toBeCloseTo(150);
      expect(parsedAttdef.position.y).toBeCloseTo(250);
      expect(parsedAttdef.textHeight).toBeCloseTo(200);
      expect(parsedAttdef.layer).toBe('S-GRID-ANNO');
    });

    it('exports INSERT with group 66 1, sequential ATTRIB entities, and terminating SEQEND', () => {
      const insert = new InsertEntity('WindowTag', new Vec2(1000, 2000), 1, 0);
      insert.attributeEntities = [
        new AttribEntity('WIN_TYPE', 'W-1', new Vec2(1000, 2000), 150),
        new AttribEntity('WIDTH', '1200', new Vec2(1000, 2050), 150)
      ];

      const entities = [insert];
      const layers = new Map();
      const metadata = { layouts: {}, annoData: {}, customEntities: [], blocks: new Map() };

      const dxf = DXFHandler.write(entities, layers, metadata);

      // Verify Group 66 is written
      expect(dxf).toMatch(/66\r?\n\s*1/);
      // Verify ATTRIB records are written
      expect(dxf).toContain('ATTRIB');
      expect(dxf).toContain('WIN_TYPE');
      expect(dxf).toContain('W-1');
      expect(dxf).toContain('WIDTH');
      expect(dxf).toContain('1200');
      // Verify SEQEND terminates the block attribute stream
      expect(dxf).toContain('SEQEND');

      // Now read back the DXF and verify the attributes were extracted into the INSERT entity
      const parsed = DXFHandler.parse(dxf);
      const parsedInsert = parsed.entities.find(e => e.type === 'INSERT');
      expect(parsedInsert).toBeDefined();
      expect(parsedInsert.blockName).toBe('WindowTag');
      expect(parsedInsert.attributeEntities).toBeDefined();
      expect(parsedInsert.attributeEntities.length).toBe(2);
      expect(parsedInsert.getAttributeValue('WIN_TYPE')).toBe('W-1');
      expect(parsedInsert.getAttributeValue('WIDTH')).toBe('1200');
    });

    it('resolves anonymous dynamic block (*U...) to effective parent block name via AcDbBlockRepBTag XData', () => {
      // Simulate an AutoCAD DXF snippet containing an anonymous block *U1 with AcDbBlockRepBTag pointing to DOOR_CUSTOM
      const sampleDxf = `0
SECTION
2
HEADER
0
ENDSEC
0
SECTION
2
TABLES
0
ENDSEC
0
SECTION
2
BLOCKS
0
BLOCK
2
*U1
70
1
10
0.0
20
0.0
30
0.0
3
*U1
1
AcDbBlockRepBTag
1001
AcDbBlockRepBTag
1000
DOOR_CUSTOM
0
ENDBLK
0
ENDSEC
0
SECTION
2
ENTITIES
0
INSERT
2
*U1
10
500.0
20
600.0
30
0.0
0
ENDSEC
0
EOF`;

      const parsed = DXFHandler.parse(sampleDxf);
      const insert = parsed.entities.find(e => e.type === 'INSERT');
      expect(insert).toBeDefined();
      expect(insert.blockName).toBe('*U1');
      expect(insert.effectiveBlockName).toBe('DOOR_CUSTOM');
    });

    it('parses BLOCKVISIBILITYPARAMETER in BLOCKS section into visibilityStates', () => {
      const dxfWithVis = `0
SECTION
2
BLOCKS
0
BLOCK
2
DoorDynamic
10
0.0
20
0.0
30
0.0
3
DoorDynamic
0
BLOCKVISIBILITYPARAMETER
300
Visibility
301
Top Plan
301
Front Elevation
301
Side Section
0
ENDBLK
0
ENDSEC
0
SECTION
2
ENTITIES
0
ENDSEC
0
EOF`;

      const parsed = DXFHandler.parse(dxfWithVis);
      const block = parsed.metadata.blocks.get('DoorDynamic');
      expect(block).toBeDefined();
      expect(block.visibilityStates).toBeDefined();
      expect(block.visibilityStates.length).toBe(3);
      expect(block.visibilityStates).toEqual(['Top Plan', 'Front Elevation', 'Side Section']);
    });

    it('parses BLOCKVISIBILITYPARAMETER in OBJECTS section and attaches to corresponding block record', () => {
      const dxfWithObjVis = `0
SECTION
2
TABLES
0
TABLE
2
BLOCK_RECORD
5
10
0
BLOCK_RECORD
2
WindowDynamic
5
100
0
ENDTAB
0
ENDSEC
0
SECTION
2
BLOCKS
0
BLOCK
2
WindowDynamic
10
0.0
20
0.0
30
0.0
0
ENDBLK
0
ENDSEC
0
SECTION
2
ENTITIES
0
ENDSEC
0
SECTION
2
OBJECTS
0
BLOCKVISIBILITYPARAMETER
300
State
301
Glazed
301
Frosted
301
Louvered
330
100
0
ENDSEC
0
EOF`;

      const parsed = DXFHandler.parse(dxfWithObjVis);
      const block = parsed.metadata.blocks.get('WindowDynamic');
      expect(block).toBeDefined();
      expect(block.visibilityStates).toBeDefined();
      expect(block.visibilityStates).toEqual(['Glazed', 'Frosted', 'Louvered']);
    });

    it('handles interactive dynamic linear stretch and action grips via setGrip', () => {
      const blockDef = {
        name: 'DeskStretch',
        basePoint: new Vec2(0, 0),
        stretchParameters: [
          { name: 'Width', axis: 'x', baseDistance: 1200, gripPoint: new Vec2(1200, 0) }
        ],
        entities: [new LineEntity(new Vec2(0, 0), new Vec2(1200, 800))]
      };

      const insert = new InsertEntity('DeskStretch', new Vec2(100, 200), 1, 0);

      // 1. Action grip trigger via setGrip
      insert.setGrip('flip_x', null, blockDef);
      expect(insert.scale.x).toBe(-1);

      // 2. Stretch grip dragging
      insert.setGrip(100, new Vec2(2500, 200), blockDef); // Stretch from 1200 to 2400 (delta = 2400)
      expect(insert.scale.x).toBeCloseTo(2.0, 1);
    });

    it('exports evaluated dynamic block state with flipped scale factors and transformed attributes to DXF', () => {
      const insert = new InsertEntity('FlippedCabinet', new Vec2(500, 500), { x: -1, y: 1 }, 0);
      insert.attributeEntities = [
        new AttribEntity('LABEL', 'CAB-1', new Vec2(100, 50), 100)
      ];

      const dxf = DXFHandler.write([insert], new Map(), { blocks: new Map() });
      // Group 41 must be -1.000000, group 42 must be 1.000000
      expect(dxf).toMatch(/41\r?\n-1\.000000/);
      expect(dxf).toMatch(/42\r?\n1\.000000/);

      // Read back
      const parsed = DXFHandler.parse(dxf);
      const parsedInsert = parsed.entities.find(e => e.type === 'INSERT');
      expect(parsedInsert).toBeDefined();
      expect(parsedInsert.scale.x).toBeCloseTo(-1);
      expect(parsedInsert.scale.y).toBeCloseTo(1);
      expect(parsedInsert.getAttributeValue('LABEL')).toBe('CAB-1');
    });

    it('manages Block Authoring Palette parameters (Flip, Visibility States, Rotation, XY Sets)', () => {
      // Simulate dynamic block authoring parameters schema
      const blockDef = new BlockEntity('AuthDynamicDoor', [
        new LineEntity(new Vec2(0, 0), new Vec2(900, 0))
      ], new Vec2(0, 0));

      blockDef.flipParameters = [
        { name: 'Flip_Horizontal', axis: 'X', label: 'Flip Horizontally' },
        { name: 'Flip_Vertical', axis: 'Y', label: 'Flip Vertically' }
      ];
      blockDef.hasFlip = true;
      blockDef.visibilityStates = ['Plan Closed', 'Plan Open 90°', 'Plan Open 45°'];
      blockDef.activeVisibilityState = 'Plan Open 90°';
      blockDef.rotationParameters = [
        { name: 'SwingAngle', center: new Vec2(0, 0), minAngle: 0, maxAngle: 180 }
      ];

      expect(blockDef.flipParameters.length).toBe(2);
      expect(blockDef.flipParameters[0].axis).toBe('X');
      expect(blockDef.visibilityStates).toContain('Plan Open 90°');
      expect(blockDef.rotationParameters[0].maxAngle).toBe(180);

      // Verify Insert instance inherits and leverages authoring parameters
      const insert = new InsertEntity('AuthDynamicDoor', new Vec2(500, 500), 1, 0);
      const grips = insert.getGrips(blockDef);
      expect(grips.some(g => g.actionId === 'flip_x')).toBe(true);
      expect(grips.some(g => g.actionId === 'flip_y')).toBe(true);
      expect(grips.some(g => g.icon === 'dropdown')).toBe(true);
    });
  });
});

