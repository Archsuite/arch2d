import { describe, it, expect, beforeEach } from 'vitest';
import { CADApplication } from './CADApplication.js';
import { DefaultLibrary } from './DefaultLibrary.js';
import { LineEntity, RectangleEntity, BlockEntity, AttdefEntity, InsertEntity, TextEntity } from '../entities/Geometry.js';
import { Vec2 } from '../math/Vec2.js';

describe('Block Editor 3-Way Orthographic Multi-View & Auto-Project', () => {
  let app;

  beforeEach(() => {
    // Mock DOM elements required for block editor UI
    document.body.innerHTML = `
      <div id="objectEditorBar" style="display:none;">
        <span id="objectEditorName"></span>
        <button id="blockEditTab_plan" class="room-pill-btn active"></button>
        <span id="blockEditCount_plan">(0)</span>
        <button id="blockEditTab_front" class="room-pill-btn"></button>
        <span id="blockEditCount_front">(0)</span>
        <button id="blockEditTab_side" class="room-pill-btn"></button>
        <span id="blockEditCount_side">(0)</span>
        <button id="blockEditTab_multi" class="room-pill-btn"></button>
      </div>
    `;

    app = {
      blocks: new Map(),
      entities: [],
      blockEditMode: null,
      workspaceMode: 'model',
      transform: { offsetX: 0, offsetY: 0, scale: 1 },
      switchBlockEditView: CADApplication.prototype.switchBlockEditView,
      updateBlockEditTabsUI: CADApplication.prototype.updateBlockEditTabsUI,
      setupMultiViewEntities: CADApplication.prototype.setupMultiViewEntities,
      commitMultiViewEntities: CADApplication.prototype.commitMultiViewEntities,
      autoProjectBlockElevations: CADApplication.prototype.autoProjectBlockElevations,
      _applyOffsetToEntityGeom: CADApplication.prototype._applyOffsetToEntityGeom,
      rebuildSpatialIndex: CADApplication.prototype.rebuildSpatialIndex,
      ensureSpatialIndex: CADApplication.prototype.ensureSpatialIndex,
      showToast: () => {},
      cmdLog: () => {},
      zoomExtents: () => {},
      clearSelection: () => {},
      render: () => {},
      hideDynamicInput: () => {},
      openBlockEditor: CADApplication.prototype.openBlockEditor,
      toggleBlockAuthoringPalette: () => {},
      closeSmartBlockStudio: () => {},
      closeBeditModal: () => {},
      updatePropertiesPanel: () => {}
    };
  });

  it('correctly enters block editor and sets up initial plan projection', () => {
    const planLines = [
      new LineEntity(new Vec2(0, 0), new Vec2(600, 0)),
      new LineEntity(new Vec2(600, 0), new Vec2(600, 400)),
      new LineEntity(new Vec2(600, 400), new Vec2(0, 400)),
      new LineEntity(new Vec2(0, 400), new Vec2(0, 0))
    ];
    const testBlock = new BlockEntity('TestCabinet', planLines, new Vec2(300, 200), 'Furniture', { width: 600, depth: 400, height: 850 });
    app.blocks.set('TestCabinet', testBlock);

    app.openBlockEditor('TestCabinet');

    expect(app.blockEditMode).toBeTruthy();
    expect(app.blockEditMode.blockName).toBe('TestCabinet');
    expect(app.blockEditMode.activeView).toBe('plan');
    expect(app.entities.length).toBe(4);

    const countPlan = document.getElementById('blockEditCount_plan');
    expect(countPlan.textContent).toBe('(4)');
  });

  it('auto-projects Front Elevation and Side Profile linework from Top Plan geometry', () => {
    // Top Plan with an interior vertical division divider at X = 300
    const planLines = [
      new RectangleEntity(new Vec2(0, 0), new Vec2(600, 400)),
      new LineEntity(new Vec2(300, 0), new Vec2(300, 400))
    ];
    const testBlock = new BlockEntity('BaseCabinet', planLines, new Vec2(0, 0), 'Kitchen', { width: 600, depth: 400, height: 850 });
    app.blocks.set('BaseCabinet', testBlock);

    app.openBlockEditor('BaseCabinet');
    app.autoProjectBlockElevations();

    expect(app.blockEditMode.views.front.length).toBeGreaterThanOrEqual(4);
    expect(app.blockEditMode.views.side.length).toBeGreaterThanOrEqual(3);

    // Front elevation should have carcass, ground line, plinth, counter line, and vertical divider at X = 300
    const frontEnts = app.blockEditMode.views.front;
    const hasDivider = frontEnts.some(e => e.type === 'LINE' && Math.abs(e.p1.x - 300) < 5 && Math.abs(e.p2.x - 300) < 5);
    expect(hasDivider).toBe(true);

    // Side elevation should have carcass and ground line
    const sideEnts = app.blockEditMode.views.side;
    expect(sideEnts.some(e => e.type === 'RECTANGLE')).toBe(true);
  });

  it('switches to 3-Way Multi-View mode, partitions views, and renders alignment projection offsets', () => {
    const planLines = [
      new RectangleEntity(new Vec2(0, 0), new Vec2(600, 400))
    ];
    const testBlock = new BlockEntity('MultiDesk', planLines, new Vec2(0, 0), 'Furniture', { width: 600, depth: 400, height: 750 });
    app.blocks.set('MultiDesk', testBlock);

    app.openBlockEditor('MultiDesk');
    app.autoProjectBlockElevations();

    // Switch to 3-Way Multi-View
    app.switchBlockEditView('multi');

    expect(app.blockEditMode.activeView).toBe('multi');
    expect(app.blockEditMode.multiOffsets).toBeTruthy();

    const mo = app.blockEditMode.multiOffsets;
    expect(mo.W).toBe(600);
    expect(mo.D).toBe(400);
    expect(mo.H).toBe(750);

    // Check that Top Plan sits vertically above Front Elevation (offsetX = 0, offsetY > 750)
    expect(mo.plan.x).toBe(0);
    expect(mo.plan.y).toBeGreaterThanOrEqual(mo.H + mo.gapY);

    // Check that Side Profile sits horizontally to the right (offsetX >= 600 + gapX, offsetY = 0)
    expect(mo.side.x).toBeGreaterThanOrEqual(600 + mo.gapX);
    expect(mo.side.y).toBe(0);

    // All entities from plan, front, and side should be assembled into this.entities
    const expectedTotal = app.blockEditMode.views.plan.length + app.blockEditMode.views.front.length + app.blockEditMode.views.side.length;
    expect(app.entities.length).toBe(expectedTotal);

    // Verify entities are tagged with their source projection view
    const planCount = app.entities.filter(e => e._blockView === 'plan').length;
    const frontCount = app.entities.filter(e => e._blockView === 'front').length;
    const sideCount = app.entities.filter(e => e._blockView === 'side').length;
    expect(planCount).toBe(app.blockEditMode.views.plan.length);
    expect(frontCount).toBe(app.blockEditMode.views.front.length);
    expect(sideCount).toBe(app.blockEditMode.views.side.length);
  });

  it('cleanly commits multi-view edits back to individual projection views without coordinate drift', () => {
    const planLines = [
      new RectangleEntity(new Vec2(0, 0), new Vec2(600, 400))
    ];
    const testBlock = new BlockEntity('ShelfUnit', planLines, new Vec2(0, 0), 'Furniture', { width: 600, depth: 400, height: 900 });
    app.blocks.set('ShelfUnit', testBlock);

    app.openBlockEditor('ShelfUnit');
    app.autoProjectBlockElevations();

    // Switch to multi-view
    app.switchBlockEditView('multi');

    // Switch back to Top Plan
    app.switchBlockEditView('plan');

    expect(app.blockEditMode.activeView).toBe('plan');
    expect(app.entities.length).toBe(1);

    // Top plan rectangle should be exactly at local [0, 0] to [600, 400]
    const b = app.entities[0].getBounds();
    expect(b.min.x).toBeCloseTo(0, 1);
    expect(b.min.y).toBeCloseTo(0, 1);
    expect(b.max.x).toBeCloseTo(600, 1);
    expect(b.max.y).toBeCloseTo(400, 1);

    // Switch to Front Elevation
    app.switchBlockEditView('front');
    expect(app.blockEditMode.activeView).toBe('front');
    expect(app.entities.length).toBe(app.blockEditMode.views.front.length);

    // Front ground line should be at Y = 0
    const groundLine = app.entities.find(e => e.type === 'LINE' && Math.abs(e.p1.y) < 1e-4 && Math.abs(e.p2.y) < 1e-4);
    expect(groundLine).toBeTruthy();
  });

  it('creates and saves a brand new custom block into blocks and DefaultLibrary', () => {
    let savedCustomCalled = false;
    let renderCatalogCalled = false;

    app.saveObjectEdit = CADApplication.prototype.saveObjectEdit;
    app.saveCustomBlocks = () => { savedCustomCalled = true; };
    app.renderLibraryCatalog = () => { renderCatalogCalled = true; };
    app.renderPopupLibraryCatalog = () => {};
    app.rebuildSpatialIndex = () => {};

    // 1. Open Block Editor with a new non-existing block name
    app.openBlockEditor('BrandNewSofa');
    expect(app.blockEditMode).toBeTruthy();
    expect(app.blockEditMode.blockName).toBe('BrandNewSofa');

    // 2. Draw a rectangle in the block editor
    const rect = new RectangleEntity(new Vec2(0, 0), new Vec2(1800, 900));
    app.entities.push(rect);

    // 3. Save block
    app.saveObjectEdit();

    // 4. Verify state
    expect(app.blockEditMode).toBeNull();
    const savedBlock = app.blocks.get('BrandNewSofa');
    expect(savedBlock).toBeTruthy();
    expect(savedBlock.isCustom).toBe(true);
    expect(savedBlock.category).toBe('Custom');
    expect(savedBlock.dimensions.width).toBe(1800);
    expect(savedBlock.dimensions.depth).toBe(900);

    // 5. Verify DefaultLibrary synchronization
    const libBlock = DefaultLibrary.blocks.find(b => b.name === 'BrandNewSofa');
    expect(libBlock).toBeTruthy();
    expect(savedCustomCalled).toBe(true);
    expect(renderCatalogCalled).toBe(true);
  });

  it('handles Bedit modal input for creating a new block name', () => {
    document.body.innerHTML += `
      <div id="beditModal" style="display:none;">
        <input type="text" id="beditNewBlockName" value="">
        <select id="beditBlockSelect">
          <option value="" disabled selected>No blocks defined yet</option>
        </select>
        <canvas id="beditPreviewCanvas" width="240" height="240"></canvas>
        <div id="beditPreviewLabel"></div>
      </div>
    `;

    app.showBeditModal = CADApplication.prototype.showBeditModal;
    app.confirmBeditModal = CADApplication.prototype.confirmBeditModal;
    app.onBeditSelectChange = CADApplication.prototype.onBeditSelectChange;

    let openedBlockName = null;
    app.openBlockEditor = (name) => { openedBlockName = name; };

    app.showBeditModal();
    const nameInput = document.getElementById('beditNewBlockName');
    expect(nameInput).toBeTruthy();

    nameInput.value = 'Office_Desk_Executive';
    app.confirmBeditModal();

    expect(openedBlockName).toBe('Office_Desk_Executive');
  });

  it('isolates spatial index and entities so prior drawing entities do not leak into block editor', () => {
    // 1. Setup drawing with background model entities
    const drawingEntity1 = new LineEntity(new Vec2(-500, -500), new Vec2(-100, -100));
    const drawingEntity2 = new RectangleEntity(new Vec2(1000, 1000), new Vec2(1500, 1500));
    app.entities = [drawingEntity1, drawingEntity2];
    app.ensureSpatialIndex();
    expect(app.spatialIndex.count).toBe(2);

    // 2. Define a block with 1 entity
    const blockLine = new LineEntity(new Vec2(0, 0), new Vec2(100, 0));
    const customBlock = new BlockEntity('IsolatedBlock', [blockLine], new Vec2(0, 0), 'Custom', { width: 100, depth: 10 });
    app.blocks.set('IsolatedBlock', customBlock);

    // 3. Open block editor
    app.openBlockEditor('IsolatedBlock');

    // 4. Verify entities on canvas in block editor contains ONLY the block's entities
    expect(app.entities.length).toBe(1);
    expect(app.entities[0].type).toBe('LINE');
    expect(app.entities[0].p1.x).toBe(0);

    // 5. Verify spatial index was synchronized and only contains the block's entities
    app.ensureSpatialIndex();
    expect(app.spatialIndex.count).toBe(1);
    const hits = app.spatialIndex.search(-1000, -1000, 2000, 2000);
    expect(hits.length).toBe(1);
    expect(hits[0].p1.x).toBe(0);

    // 6. Save and exit block editor
    app.saveObjectEdit = CADApplication.prototype.saveObjectEdit;
    app.saveCustomBlocks = () => {};
    app.renderLibraryCatalog = () => {};
    app.renderPopupLibraryCatalog = () => {};
    app.saveObjectEdit();

    // 7. Verify model drawing entities are restored and spatial index is resynced
    expect(app.entities.length).toBe(2);
    app.ensureSpatialIndex();
    expect(app.spatialIndex.count).toBe(2);
  });

  it('supports AttdefEntity creation, serialization, and deserialization', () => {
    const attdef = new AttdefEntity('TAG_NO', 'Enter tag number:', 'D-01', new Vec2(100, 50), 3.5, 0, 'center');
    expect(attdef.type).toBe('ATTDEF');
    expect(attdef.tag).toBe('TAG_NO');
    expect(attdef.prompt).toBe('Enter tag number:');
    expect(attdef.defaultValue).toBe('D-01');
    expect(attdef.position.x).toBe(100);
    expect(attdef.position.y).toBe(50);
    expect(attdef.textHeight).toBe(3.5);

    const serialized = attdef.serialize();
    expect(serialized.tag).toBe('TAG_NO');
    expect(serialized.prompt).toBe('Enter tag number:');
    expect(serialized.defaultValue).toBe('D-01');

    const cloned = attdef.clone();
    expect(cloned.tag).toBe('TAG_NO');
    expect(cloned.defaultValue).toBe('D-01');
    expect(cloned.position.x).toBe(100);
  });

  it('renders custom instance attributes and stretch arrow grips on InsertEntity', () => {
    // 1. Create a BlockEntity with base geometry, text attributes, and stretch parameters
    const rect = new RectangleEntity(new Vec2(0, 0), new Vec2(900, 2100));
    const block = new BlockEntity(
      'DynamicDoor',
      [rect],
      new Vec2(0, 0),
      'General',
      { width: 900, depth: 100, height: 2100 },
      [],
      null,
      [
        { tag: 'DOOR_NUM', prompt: 'Door Number', defaultValue: '101', position: { x: 450, y: 1050 }, textHeight: 150 }
      ],
      [
        { name: 'Width Stretch', axis: 'x', baseDistance: 900, gripPos: { x: 900, y: 0 } }
      ]
    );

    expect(block.attributes.length).toBe(1);
    expect(block.stretchParameters.length).toBe(1);

    // 2. Insert the block into canvas with customized instance attribute
    const insert = new InsertEntity('DynamicDoor', new Vec2(500, 500), 1.0, 0, 'plan', { DOOR_NUM: '202A' });
    const transformed = insert.getTransformedEntities(block);

    // Transformed entities should include the rectangle and the resolved TextEntity for DOOR_NUM
    expect(transformed.length).toBe(2);
    const textEnt = transformed.find(e => e.type === 'TEXT');
    expect(textEnt).toBeTruthy();
    expect(textEnt.text).toBe('202A');
    expect(textEnt.position.x).toBe(500 + 450);
    expect(textEnt.position.y).toBe(500 + 1050);

    // 3. Verify stretch grips generation
    const grips = insert.getGrips(block);
    expect(grips.length).toBe(2); // Base insertion grip (idx 0) + stretch parameter grip (idx 100)
    const stretchGrip = grips.find(g => g.index === 100);
    expect(stretchGrip).toBeTruthy();
    expect(stretchGrip.type).toBe('stretch_arrow');
    expect(stretchGrip.axis).toBe('x');
    expect(stretchGrip.x).toBe(500 + 900);
    expect(stretchGrip.y).toBe(500);

    // 4. Drag stretch grip to resize block to width 1350 (scale factor 1.5)
    insert.setGrip(100, new Vec2(500 + 1350, 500), block);
    expect(insert.scale).toBeCloseTo(1.5, 2);
  });
});

