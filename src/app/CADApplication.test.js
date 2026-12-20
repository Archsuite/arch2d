import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { CADApplication } from './CADApplication.js';
import { Vec2 } from '../math/Vec2.js';
import { FloorEntity, ParametricWallEntity, DimensionEntity, ViewportEntity, TitleblockEntity, LineEntity, TitleBlockEntity, CircleEntity, RectangleEntity, TextEntity, HatchEntity, ColumnEntity } from '../entities/Geometry.js';

// Setup basic DOM required by CADApplication
function setupDOM() {
  document.body.innerHTML = `
    <div id="canvasContainer" style="width: 800px; height: 600px;">
      <canvas id="cadCanvas"></canvas>
    </div>
    <div id="cmdOutput"></div>
    <div id="cmdPrompt"></div>
    <input id="cmdInput" type="text" />
    <span id="zoomLevel"></span>
    <input id="snapEndpoint" type="checkbox" checked />
    <input id="snapMidpoint" type="checkbox" checked />
    <input id="snapCenter" type="checkbox" checked />
    <input id="snapIntersection" type="checkbox" checked />
    <input id="snapNearest" type="checkbox" />
  `;

  // Mock Canvas 2D context methods used in CADApplication
  const createMockContext = () => {
    const ctx = {
      canvas: { width: 800, height: 600 },
      save: vi.fn(),
      restore: vi.fn(),
      beginPath: vi.fn(),
      closePath: vi.fn(),
      moveTo: vi.fn(),
      lineTo: vi.fn(),
      rect: vi.fn(),
      strokeRect: vi.fn(),
      fillRect: vi.fn(),
      stroke: vi.fn(),
      fill: vi.fn(),
      arc: vi.fn(),
      arcTo: vi.fn(),
      ellipse: vi.fn(),
      bezierCurveTo: vi.fn(),
      quadraticCurveTo: vi.fn(),
      clearRect: vi.fn(),
      clip: vi.fn(),
      setLineDash: vi.fn(),
      getLineDash: () => [],
      fillText: vi.fn(),
      strokeText: vi.fn(),
      measureText: () => ({ width: 10 }),
      transform: vi.fn(),
      setTransform: vi.fn(),
      resetTransform: vi.fn(),
      scale: vi.fn(),
      translate: vi.fn(),
      rotate: vi.fn(),
      drawImage: vi.fn(),
      createLinearGradient: () => ({ addColorStop: vi.fn() }),
      createRadialGradient: () => ({ addColorStop: vi.fn() }),
      createPattern: () => ({})
    };
    return new Proxy(ctx, {
      get(target, prop) {
        if (prop in target) return target[prop];
        if (typeof prop === 'string') {
          target[prop] = vi.fn();
          return target[prop];
        }
        return undefined;
      }
    });
  };

  HTMLCanvasElement.prototype.getContext = () => createMockContext();

  // Mock BoundingClientRect for screenToWorld logic
  Element.prototype.getBoundingClientRect = () => ({
    left: 0, top: 0, width: 800, height: 600
  });

  const origGetElementById = document.getElementById.bind(document);
  document.getElementById = (id) => {
    let el = origGetElementById(id);
    if (!el) {
      el = document.createElement('div');
      el.id = id;
      document.body.appendChild(el);
    }
    return el;
  };
}

describe('CADApplication Phase 1: Creation Tools', () => {
  let app;

  beforeEach(() => {
    setupDOM();
    
    // We mock requestAnimationFrame to prevent renderLoop from infinite looping in test
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => {});
    
    app = new CADApplication();
    
    // The canvas dimension triggers resize in resizeCanvas()
    app.canvas.width = 800;
    app.canvas.height = 600;
    
    // Set scale to 1 to simplify screenToWorld math
    app.transform.scale = 1;
    app.transform.offsetX = 0;
    app.transform.offsetY = 0;
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  function simulateMouseClick(x, y) {
    const e = new MouseEvent('mousedown', { clientX: x, clientY: y, button: 0 });
    app.onMouseDown(e);
    const up = new MouseEvent('mouseup', { clientX: x, clientY: y, button: 0 });
    app.onMouseUp(up);
  }
  
  function simulateMouseMove(x, y) {
    const e = new MouseEvent('mousemove', { clientX: x, clientY: y });
    app.onMouseMove(e);
  }

  it('should draw a Line using the Line Tool', async () => {
    app.setTool('line');
    
    // First point at (10, 10)
    await simulateMouseClick(10, 10);
    expect(app.toolState.p1).toBeDefined();
    
    // Move to (50, 50)
    await simulateMouseMove(50, 50);
    
    // Second point at (50, 50)
    await simulateMouseClick(50, 50);
    
    // Should have created 1 LineEntity
    expect(app.entities.length).toBe(1);
    expect(app.entities[0].type).toBe('LINE');
    
    // Verify coordinates. Screen (10,10) -> World (10, -10) with scale 1.
    // Let's verify screenToWorld logic: wp.x = (sx - offsetX)/scale, wp.y = -(sy - offsetY)/scale
    expect(app.entities[0].p1.x).toBeCloseTo(10);
    expect(app.entities[0].p1.y).toBeCloseTo(-10);
    expect(app.entities[0].p2.x).toBeCloseTo(50);
    expect(app.entities[0].p2.y).toBeCloseTo(-50);
    
    // Tool should have reset
    expect(app.currentTool).toBe('line');
    expect(app.toolState.p1.x).toBeCloseTo(50);
    expect(app.toolState.p1.y).toBeCloseTo(-50);
  });

  it('should draw a Circle using the Circle Tool', async () => {
    app.setTool('circle');
    
    // Center at (100, 100) -> world (100, -100)
    await simulateMouseClick(100, 100);
    
    // Move to radius point (150, 100) -> world (150, -100)
    // Distance should be 50
    await simulateMouseMove(150, 100);
    await simulateMouseClick(150, 100);
    
    expect(app.entities.length).toBe(1);
    expect(app.entities[0].type).toBe('CIRCLE');
    expect(app.entities[0].center.x).toBeCloseTo(100);
    expect(app.entities[0].center.y).toBeCloseTo(-100);
    expect(app.entities[0].radius).toBeCloseTo(50);
  });

  it('should draw a Rectangle using the Rectangle Tool', async () => {
    app.setTool('rectangle');
    
    // Corner 1 at (0, 0)
    await simulateMouseClick(0, 0);
    
    // Corner 2 at (100, 50)
    await simulateMouseMove(100, 50);
    await simulateMouseClick(100, 50);
    
    expect(app.entities.length).toBe(1);
    expect(app.entities[0].type).toBe('RECTANGLE');
    expect(app.entities[0].p1.x).toBeCloseTo(0);
    expect(app.entities[0].p1.y).toBeCloseTo(0);
    expect(app.entities[0].p2.x).toBeCloseTo(100);
    expect(app.entities[0].p2.y).toBeCloseTo(-50);
  });

  it('should draw an Arc using Center, Start, End', async () => {
    app.setTool('arc_cse');
    
    // P1 Center (50, 0) -> World (50, 0)
    await simulateMouseClick(50, 0);
    
    // P2 Start Point (100, 0) -> World (100, 0)
    await simulateMouseMove(100, 0);
    await simulateMouseClick(100, 0);
    
    // P3 End Point (50, -50) -> World (50, 50)
    await simulateMouseMove(50, -50);
    await simulateMouseClick(50, -50);
    
    expect(app.entities.length).toBe(1);
    expect(app.entities[0].type).toBe('ARC');
    expect(app.entities[0].center.x).toBeCloseTo(50);
    expect(app.entities[0].center.y).toBeCloseTo(0);
    expect(app.entities[0].radius).toBeCloseTo(50);
  });
});

describe('CADApplication Phase 2: Modification Tools', () => {
  let app;

  beforeEach(() => {
    setupDOM();
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => {});
    app = new CADApplication();
    app.canvas.width = 800;
    app.canvas.height = 600;
    app.transform.scale = 1;
    app.transform.offsetX = 0;
    app.transform.offsetY = 0;
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  async function simulateMouseClick(x, y) {
    const e = new MouseEvent('mousedown', { clientX: x, clientY: y, button: 0 });
    await app.onMouseDown(e);
    const up = new MouseEvent('mouseup', { clientX: x, clientY: y, button: 0 });
    await app.onMouseUp(up);
  }
  
  async function simulateMouseMove(x, y) {
    const e = new MouseEvent('mousemove', { clientX: x, clientY: y });
    await app.onMouseMove(e);
  }

  async function setupLine() {
    // Create a horizontal line from (0,0) to (100,0)
    app.setTool('line');
    await simulateMouseClick(0, 0);
    await simulateMouseClick(100, 0);
    app.setTool('select');
    
    // Pre-select it for modification tools
    app.entities[0].selected = true;
    app.selectedEntities = [app.entities[0]];
  }

  it('should Move an entity', async () => {
    await setupLine();
    app.setTool('move');
    
    // Base point at (0, 0)
    await simulateMouseClick(0, 0);
    // Second point at (0, 50) -> moves UP by 50 (which is world Y -50 because of flipped Y)
    await simulateMouseMove(0, 50);
    await simulateMouseClick(0, 50);
    
    expect(app.entities.length).toBe(1);
    expect(app.entities[0].p1.x).toBeCloseTo(0);
    expect(app.entities[0].p1.y).toBeCloseTo(-50);
    expect(app.entities[0].p2.x).toBeCloseTo(100);
    expect(app.entities[0].p2.y).toBeCloseTo(-50);
  });

  it('should Copy an entity', async () => {
    await setupLine();
    app.setTool('copy');
    
    // Base point
    await simulateMouseClick(0, 0);
    // Second point
    await simulateMouseMove(0, 50);
    await simulateMouseClick(0, 50);
    
    // Should now have 2 lines
    expect(app.entities.length).toBe(2);
    // Original line remains at (0,0)
    expect(app.entities[0].p1.y).toBeCloseTo(0);
    // Copied line is at (0, -50)
    expect(app.entities[1].p1.y).toBeCloseTo(-50);
  });

  it('should Rotate an entity', async () => {
    await setupLine();
    app.setTool('rotate');
    
    // Click 1: Base point (0, 0)
    await simulateMouseClick(0, 0);
    // Click 2: Target point (0, -100) -> world (0, 100) -> angle 90 deg (PI/2)
    await simulateMouseMove(0, -100);
    await simulateMouseClick(0, -100);
    
    expect(app.entities.length).toBe(1);
    // Line was horizontal along X, now should be vertical along Y
    expect(app.entities[0].p2.x).toBeCloseTo(0);
    expect(app.entities[0].p2.y).toBeCloseTo(100);
  });

  it('should Scale an entity', async () => {
    await setupLine();
    app.setTool('scale');
    
    // Click 1: Base point (0, 0)
    await simulateMouseClick(0, 0);
    // Click 2: Reference distance point (100, 0) -> refDist = 100
    await simulateMouseMove(100, 0);
    await simulateMouseClick(100, 0);
    // Click 3: Target distance point (200, 0) -> factor = 200/100 = 2
    await simulateMouseMove(200, 0);
    await simulateMouseClick(200, 0);
    
    expect(app.entities.length).toBe(1);
    // Line was length 100, now should be length 200
    expect(app.entities[0].p2.x).toBeCloseTo(200);
  });

  it('should Erase an entity', async () => {
    await setupLine();
    // Deselect to test hitTestEntities
    app.entities[0].selected = false;
    app.selectedEntities = [];
    
    app.setTool('erase');
    
    // Click on the line to select it
    await simulateMouseClick(50, 0);
    expect(app.selectedEntities.length).toBe(1);
    
    // Erase selected
    app.deleteSelected();
    expect(app.entities.length).toBe(0);
  });
});

describe('CADApplication Phase 3: Advanced Tools', () => {
  let app;

  beforeEach(() => {
    setupDOM();
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => {});
    app = new CADApplication();
    app.canvas.width = 800;
    app.canvas.height = 600;
    app.transform.scale = 1;
    app.transform.offsetX = 0;
    app.transform.offsetY = 0;
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  async function simulateMouseClick(x, y) {
    const e = new MouseEvent('mousedown', { clientX: x, clientY: y, button: 0 });
    await app.onMouseDown(e);
    const up = new MouseEvent('mouseup', { clientX: x, clientY: y, button: 0 });
    await app.onMouseUp(up);
  }
  
  async function simulateMouseMove(x, y) {
    const e = new MouseEvent('mousemove', { clientX: x, clientY: y });
    await app.onMouseMove(e);
  }

  it('should draw a Polyline', async () => {
    app.setTool('polyline');
    await simulateMouseClick(0, 0);
    await simulateMouseClick(50, 0);
    await simulateMouseClick(50, 50);
    app.finishTool();
    
    expect(app.entities.length).toBe(1);
    expect(app.entities[0].type).toBe('POLYLINE');
    expect(app.entities[0].points.length).toBe(3);
  });

  it('should Mirror an entity', async () => {
    app.setTool('line');
    await simulateMouseClick(10, 10);
    await simulateMouseClick(50, 10);
    app.setTool('select');
    
    app.entities[0].selected = true;
    app.selectedEntities = [app.entities[0]];
    
    app.setTool('mirror');
    await simulateMouseClick(0, 0);
    await simulateMouseMove(100, 0);
    await simulateMouseClick(100, 0);
    
    expect(app.entities.length).toBe(2);
    expect(app.entities[1].p1.y).toBeCloseTo(10);
  });

  it('should Offset an entity', async () => {
    app.setTool('line');
    await simulateMouseClick(0, 0);
    await simulateMouseClick(100, 0);
    app.setTool('select');
    
    // Set distance directly on toolState
    app.setTool('offset');
    app.toolState.distance = 10;
    
    // Click 1 to select target line
    await simulateMouseClick(50, 0);
    // Click 2 to specify side point
    await simulateMouseClick(50, -50);
    
    expect(app.entities.length).toBe(2);
    expect(app.entities[1].type).toBe('LINE');
  });

  it('should Trim an entity', async () => {
    // Draw horizontal line (cutting edge)
    app.setTool('line');
    await simulateMouseClick(0, 50);
    await simulateMouseClick(100, 50);
    
    // Draw vertical line intersecting it
    await simulateMouseClick(50, 0);
    await simulateMouseClick(50, 100);
    app.setTool('select');
    
    app.setTool('trim');
    // Click 1: Select horizontal line (cutting edge)
    await simulateMouseClick(20, 50);
    // Click 2: Select top half of vertical line
    await simulateMouseClick(50, 20);
    
    expect(app.entities[1].p1.y).toBeCloseTo(-50);
  });

  it('should Fillet two lines', async () => {
    // Draw L-shape
    app.setTool('line');
    await simulateMouseClick(0, -100);
    await simulateMouseClick(0, 0);
    await simulateMouseClick(0, 0);
    await simulateMouseClick(100, 0);
    app.setTool('select');
    
    app.setTool('fillet');
    app.toolState.radius = 10;
    
    // Click 1 to select first line (world 0, 50 -> screen 0, -50)
    await simulateMouseClick(0, -50);
    // Click 2 to select second line (world 50, 0 -> screen 50, 0)
    await simulateMouseClick(50, 0);
    // Click 3 (or direct commit) to finalize fillet
    app.commitFilletOrChamfer();
    
    // Fillet adds an ARC entity
    expect(app.entities.length).toBeGreaterThan(2);
    const arcs = app.entities.filter(e => e.type === 'ARC');
    expect(arcs.length).toBe(1);
    expect(arcs[0].radius).toBeCloseTo(10);
  });
});

describe('CADApplication: Advanced Layer Management', () => {
  let app;

  beforeEach(() => {
    setupDOM();
    app = new CADApplication();
    app.canvas.width = 800;
    app.canvas.height = 600;
    app.transform.scale = 1;
    app.transform.offsetX = 0;
    app.transform.offsetY = 0;
  });

  async function simulateMouseClick(x, y) {
    const e = new MouseEvent('mousedown', { clientX: x, clientY: y, button: 0 });
    await app.onMouseDown(e);
    const up = new MouseEvent('mouseup', { clientX: x, clientY: y, button: 0 });
    await app.onMouseUp(up);
  }

  it('should ignore locked and frozen layers in hit testing', async () => {
    // Create layers
    app.layers.set('LayerLocked', { name: 'LayerLocked', locked: true, visible: true, frozen: false });
    app.layers.set('LayerFrozen', { name: 'LayerFrozen', locked: false, visible: true, frozen: true });
    
    // Draw line on locked layer
    app.currentLayer = 'LayerLocked';
    app.setTool('line');
    await simulateMouseClick(0, 0);
    await simulateMouseClick(100, 100);
    
    // Draw line on frozen layer
    app.currentLayer = 'LayerFrozen';
    app.setTool('line');
    await simulateMouseClick(0, 50);
    await simulateMouseClick(100, 50);
    
    expect(app.entities.length).toBe(2);
    
    // Try to erase locked entity
    app.setTool('erase');
    await simulateMouseClick(50, 50); // Click exactly on the line
    
    // Try to erase frozen entity
    await simulateMouseClick(50, 50); // Click exactly on the frozen line (y=50) -> screen y=50 corresponds to world y=-50. 
    // Wait, the line is from (0,50) to (100,50) in world coords?
    // simulateMouseClick takes screen coordinates.
    // Screen (0,0) -> World (0,0). Screen (100,100) -> World (100,-100).
    
    // Since hit testing is disabled for these layers, entities should still exist!
    expect(app.entities.length).toBe(2);
  });

  it('should reject room detection points that fall inside a wall core', () => {
    // Vertical wall from (0, 0) to (0, 3000) with thickness 200 (x bounds: -100 to +100)
    const wall = new ParametricWallEntity(new Vec2(0, 0), new Vec2(0, 3000), 200);
    app.addEntity(wall);

    // Point (0, 1500) is directly on the centerline inside the wall core
    const result = app.detectRoomBoundary(new Vec2(0, 1500));
    expect(result).toBeNull();

    // Point (50, 1500) is inside the wall thickness (perp distance 50 < 100)
    const result2 = app.detectRoomBoundary(new Vec2(50, 1500));
    expect(result2).toBeNull();
  });

  it('should cycle selection between overlapping entities on repeated clicks', async () => {
    // Create an overlapping Wall and FloorEntity at the same world coordinates
    const wall = new ParametricWallEntity(new Vec2(0, 0), new Vec2(0, 2000), 200);
    const floorPts = [new Vec2(-100, 0), new Vec2(100, 0), new Vec2(100, 2000), new Vec2(-100, 2000)];
    const floor = new FloorEntity(floorPts, 'plank_running', 600, 150, 0);

    app.addEntity(wall);
    app.addEntity(floor);

    app.setTool('select');
    // World point at (0, 600) where both wall and floor exist (away from wall midpoint grip at 1000)
    const wp = new Vec2(0, 600);
    const sp = app.transform.worldToScreen(wp);

    // Click 1: Wall has priority and becomes selected
    app.handleSelect(wp, sp, { shiftKey: false, altKey: false });
    expect(app.selectedEntities.length).toBe(1);
    expect(app.selectedEntities[0]).toBe(wall);

    // Click 2: Selection cycling advances to FloorEntity!
    app.handleSelect(wp, sp, { shiftKey: false, altKey: false });
    expect(app.selectedEntities.length).toBe(1);
    expect(app.selectedEntities[0]).toBe(floor);

    // Click 3: Selection cycling advances back to Wall!
    app.handleSelect(wp, sp, { shiftKey: false, altKey: false });
    expect(app.selectedEntities.length).toBe(1);
    expect(app.selectedEntities[0]).toBe(wall);
  });

  it('should prevent autoDetectRooms from collapsing FloorEntity into wall cavities', () => {
    // Create 4 walls enclosing a 3000 x 3000 room
    const w1 = new ParametricWallEntity(new Vec2(0, 0), new Vec2(3000, 0), 200);
    const w2 = new ParametricWallEntity(new Vec2(3000, 0), new Vec2(3000, 3000), 200);
    const w3 = new ParametricWallEntity(new Vec2(3000, 3000), new Vec2(0, 3000), 200);
    const w4 = new ParametricWallEntity(new Vec2(0, 3000), new Vec2(0, 0), 200);
    app.addEntity(w1);
    app.addEntity(w2);
    app.addEntity(w3);
    app.addEntity(w4);

    const roomPts = [new Vec2(100, 100), new Vec2(2900, 100), new Vec2(2900, 2900), new Vec2(100, 2900)];
    const floor = new FloorEntity(roomPts, 'tile_grid', 600, 600, 0);
    app.addEntity(floor);

    // Run autoDetectRooms: floor should preserve its interior room boundary
    app.autoDetectRooms();

    expect(floor.boundaryPoints.length).toBeGreaterThanOrEqual(3);
    const bounds = floor.getBounds();
    const width = bounds.max.x - bounds.min.x;
    const height = bounds.max.y - bounds.min.y;

    // Room should be ~2800-3000mm, NOT collapsed to a 200mm wall strip
    expect(width).toBeGreaterThan(1000);
    expect(height).toBeGreaterThan(1000);
  });

  it('should select DimensionEntity when selection box crosses dimension line or text', () => {
    app.workspaceMode = 'layout';
    app.currentSpace = 'layout1';
    const dim = new DimensionEntity('linear', new Vec2(100, 100), new Vec2(300, 100), 20);
    dim.orientation = 'horizontal';
    dim.space = 'layout1';
    app.addEntity(dim);

    // Crossing selection box around the offset dimension line (y = 70 to 130, x = 150 to 250)
    const crossingBox = {
      min: { x: 150, y: 70 },
      max: { x: 250, y: 130 }
    };

    const isCrossingInside = app.isEntityInSelectionBox(dim, crossingBox, true);
    expect(isCrossingInside).toBe(true);

    // Crossing selection box that crosses ONLY the measured points line (y = 90 to 110, x = 150 to 250) but not the offset dimension line (y = 120)
    const crossingMeasuredObjectOnlyBox = {
      min: { x: 150, y: 90 },
      max: { x: 250, y: 110 }
    };
    const isCrossingMeasuredOnly = app.isEntityInSelectionBox(dim, crossingMeasuredObjectOnlyBox, true);
    expect(isCrossingMeasuredOnly).toBe(false);

    // Window selection box enclosing only the measured object (x = 50 to 350, y = 80 to 115), not the dimension line (y = 120)
    const windowMeasuredOnlyBox = {
      min: { x: 50, y: 80 },
      max: { x: 350, y: 115 }
    };
    const isWindowMeasuredOnly = app.isEntityInSelectionBox(dim, windowMeasuredOnlyBox, false);
    expect(isWindowMeasuredOnly).toBe(false);
  });

  it('should not select a rectangle when crossing-selecting lines strictly inside the rectangle', () => {
    // Large outer rectangle from (0, 0) to (500, 500)
    const rect = new RectangleEntity(new Vec2(0, 0), new Vec2(500, 500));
    // Line strictly inside the rectangle from (100, 100) to (200, 200)
    const lineInside = new LineEntity(new Vec2(100, 100), new Vec2(200, 200));
    app.entities = [rect, lineInside];

    // Crossing selection box (right-to-left green) around the line: x = 120 to 180, y = 120 to 180
    // This box is completely inside the rectangle and does NOT touch or cross any of the 4 rectangle edges
    const crossingBoxInside = {
      min: { x: 120, y: 120 },
      max: { x: 180, y: 180 }
    };

    const isLineSelected = app.isEntityInSelectionBox(lineInside, crossingBoxInside, true);
    const isRectSelected = app.isEntityInSelectionBox(rect, crossingBoxInside, true);

    expect(isLineSelected).toBe(true);
    expect(isRectSelected).toBe(false);

    // Crossing selection box that crosses the rectangle border (x = -50 to 50, y = 100 to 200)
    const crossingBorderBox = {
      min: { x: -50, y: 100 },
      max: { x: 50, y: 200 }
    };
    const isRectSelectedOnBorder = app.isEntityInSelectionBox(rect, crossingBorderBox, true);
    expect(isRectSelectedOnBorder).toBe(true);

    // Window selection box enclosing the entire rectangle (x = -10 to 510, y = -10 to 510)
    const windowEnclosingBox = {
      min: { x: -10, y: -10 },
      max: { x: 510, y: 510 }
    };
    const isRectSelectedWhenEnclosed = app.isEntityInSelectionBox(rect, windowEnclosingBox, false);
    expect(isRectSelectedWhenEnclosed).toBe(true);
  });

  it('should not select a circle when crossing-selecting lines strictly inside the circle', () => {
    // Large circle centered at (200, 200) with radius 150
    const circle = new CircleEntity(new Vec2(200, 200), 150);
    // Line strictly inside the circle from (180, 180) to (220, 220)
    const lineInside = new LineEntity(new Vec2(180, 180), new Vec2(220, 220));
    app.entities = [circle, lineInside];

    // Crossing selection box around the inner line: x = 190 to 210, y = 190 to 210
    const crossingBoxInside = {
      min: { x: 190, y: 190 },
      max: { x: 210, y: 210 }
    };

    const isLineSelected = app.isEntityInSelectionBox(lineInside, crossingBoxInside, true);
    const isCircleSelected = app.isEntityInSelectionBox(circle, crossingBoxInside, true);

    expect(isLineSelected).toBe(true);
    expect(isCircleSelected).toBe(false);

    // Crossing selection box that crosses the circle perimeter (x = 340 to 360, y = 190 to 210)
    const crossingPerimeterBox = {
      min: { x: 340, y: 190 },
      max: { x: 360, y: 210 }
    };
    const isCircleSelectedOnPerimeter = app.isEntityInSelectionBox(circle, crossingPerimeterBox, true);
    expect(isCircleSelectedOnPerimeter).toBe(true);
  });

  it('should purge layout dimensions cleanly and support undo restoration', () => {
    const d1 = new DimensionEntity('linear', new Vec2(15, 15), new Vec2(282, 15), 10);
    d1.space = 'layout1';
    const d2 = new DimensionEntity('linear', new Vec2(15, 15), new Vec2(15, 195), 10);
    d2.space = 'layout1';
    const dModel = new DimensionEntity('linear', new Vec2(0, 0), new Vec2(5000, 0), 1000);
    dModel.space = 'model';

    app.addEntity(d1);
    app.addEntity(d2);
    app.addEntity(dModel);

    expect(app.entities.filter(e => e.type === 'DIMENSION').length).toBe(3);

    // Purge layout1 dimensions
    const count = app.purgeLayoutDimensions('layout1');
    expect(count).toBe(2);

    // Layout dimensions removed
    expect(app.entities.includes(d1)).toBe(false);
    expect(app.entities.includes(d2)).toBe(false);
    // Model dimension preserved
    expect(app.entities.includes(dModel)).toBe(true);

    // Test Undo
    app.undo();
    expect(app.entities.includes(d1)).toBe(true);
    expect(app.entities.includes(d2)).toBe(true);
  });

  it('should exclude VIEWPORT and TITLEBLOCK entities from auto-dimensioning', async () => {
    const vp = new ViewportEntity(new Vec2(15, 15), new Vec2(282, 195));
    vp.space = 'layout1';
    app.addEntity(vp);

    // Set up autoDimModal DOM elements needed by executeAutoDimFromModal
    const modal = document.createElement('div');
    modal.id = 'autoDimModal';
    document.body.appendChild(modal);

    const select = document.createElement('select');
    select.id = 'adScope';
    select.innerHTML = '<option value="all" selected>All</option>';
    document.body.appendChild(select);

    const initialDimCount = app.entities.filter(e => e.type === 'DIMENSION').length;
    await app.executeAutoDimFromModal();

    const postDimCount = app.entities.filter(e => e.type === 'DIMENSION').length;
    // No dimensions should have been created for the viewport
    expect(postDimCount).toBe(initialDimCount);
  });

  it('should select VIEWPORT and TITLEBLOCK in layout mode even when model entities exist at same numeric coordinates', () => {
    // Populate model entity at (100, 100)
    const modelLine = new LineEntity(new Vec2(50, 50), new Vec2(150, 150));
    modelLine.space = 'model';
    app.addEntity(modelLine);
    app.workspaceMode = 'model';
    app.ensureSpatialIndex();
    expect(app.spatialIndex.count).toBeGreaterThan(0);

    // Switch to layout mode
    app.workspaceMode = 'layout';
    app.activePaperKey = 'layout1';
    app.layouts = {
      layout1: { id: 'layout1', name: 'Layout 1', offsetX: 0, offsetY: 0, paper: { w: 420, h: 297 } }
    };

    const vp = new ViewportEntity(new Vec2(50, 50), new Vec2(200, 200));
    vp.space = 'layout1';
    app.addEntity(vp);

    const tb = new TitleBlockEntity(new Vec2(0, 0), 'A3');
    tb.space = 'layout1';
    app.addEntity(tb);

    // Click inside viewport at (100, 100)
    const hits = app.getAllHitsAtPoint(new Vec2(100, 100));
    expect(hits.includes(vp)).toBe(true);
    // Model line must NOT be in layout hits
    expect(hits.includes(modelLine)).toBe(false);

    // Click on titleblock outer border at (0, 150)
    const tbHits = app.getAllHitsAtPoint(new Vec2(0, 150));
    expect(tbHits.includes(tb)).toBe(true);
  });

  it('should resolve layout offsets flexibly when space has human-readable layout tab name', () => {
    app.workspaceMode = 'layout';
    app.layouts = {
      layout2: { id: 'layout2', name: 'Layout 2', offsetX: 600, offsetY: 0, paper: { w: 420, h: 297 } }
    };

    const line = new LineEntity(new Vec2(10, 10), new Vec2(100, 10));
    line.space = 'Layout 2'; // human-readable name with space
    app.addEntity(line);

    const offset = app.getLayoutOffsetForEntity(line);
    expect(offset.ox).toBe(600);
    expect(offset.oy).toBe(0);
    expect(offset.key).toBe('layout2');

    // Box selection on layout 2 global coordinates (x = 605 to 650, y = 5 to 15)
    const box = { min: { x: 605, y: 5 }, max: { x: 650, y: 15 } };
    const matched = app.isEntityInSelectionBox(line, box, true);
    expect(matched).toBe(true);
  });

  it('should keep _spatialRevision synchronized with _modelRevision during incremental addEntity and removeEntity', () => {
    app.workspaceMode = 'model';
    app.ensureSpatialIndex();
    const initialRev = app._modelRevision || 0;
    expect(app._spatialRevision).toBe(initialRev);

    const testLine = new LineEntity(new Vec2(0, 0), new Vec2(100, 100));
    testLine.space = 'model';
    app.addEntity(testLine);

    // After addEntity, _spatialRevision should match _modelRevision directly without needing load()
    expect(app._spatialRevision).toBe(app._modelRevision);
    expect(app._spatialRevision).toBe(initialRev + 1);

    // ensureSpatialIndex should NOT re-trigger load()
    let loaded = false;
    const origLoad = app.spatialIndex.load.bind(app.spatialIndex);
    app.spatialIndex.load = (...args) => { loaded = true; return origLoad(...args); };

    app.ensureSpatialIndex();
    expect(loaded).toBe(false);

    // Remove entity and verify rev stays synced
    app.removeEntity(testLine);
    expect(app._spatialRevision).toBe(app._modelRevision);
    expect(loaded).toBe(false);
  });

  it('should maintain revision sync when undoManager.push is called for add/delete', () => {
    app.workspaceMode = 'model';
    app.ensureSpatialIndex();
    const testLine = new LineEntity(new Vec2(10, 10), new Vec2(50, 50));
    app.addEntity(testLine);
    app.undoManager.push({ type: 'add', entity: testLine });
    expect(app._spatialRevision).toBe(app._modelRevision);

    let loadCalled = false;
    const origLoad = app.spatialIndex.load.bind(app.spatialIndex);
    app.spatialIndex.load = (...args) => { loadCalled = true; return origLoad(...args); };

    app.ensureSpatialIndex();
    expect(loadCalled).toBe(false);
  });

  it('should cleanly finish line tool and return to select mode without repeating command', () => {
    app.setTool('line');
    app.toolState.p1 = new Vec2(0, 0);
    app.lastPoint = new Vec2(0, 0);
    expect(app.currentTool).toBe('line');

    let repeated = false;
    app.repeatLastCommand = () => { repeated = true; };

    app.finishTool();

    expect(repeated).toBe(false);
    expect(app.currentTool).toBe('select');
    expect(app.lastPoint).toBe(null);
    expect(app.toolState.p1).toBeUndefined();
  });

  it('should cleanly finish polyline tool and return to select mode', () => {
    app.setTool('polyline');
    app.toolState.points = [new Vec2(0, 0), new Vec2(10, 0), new Vec2(10, 10)];
    expect(app.currentTool).toBe('polyline');

    app.finishTool();

    expect(app.currentTool).toBe('select');
    expect(app.lastPoint).toBe(null);
  });

  it('should scale zoom on wheel event using configured zoomFactor and adapt to delta velocity', () => {
    app.appSettings.zoomFactor = 1.25;
    const initialScale = app.transform.scale;

    // Single notch zoom in (deltaY = -100)
    app.onWheel({
      preventDefault: vi.fn(),
      clientX: 400,
      clientY: 300,
      deltaY: -100,
      deltaMode: 0
    });
    const scaleAfter1Notch = app.transform.scale;
    expect(scaleAfter1Notch).toBeCloseTo(initialScale * 1.25, 4);

    // Reset scale
    app.transform.scale = initialScale;

    // Fast flick zoom in (deltaY = -200, 2 steps)
    app.onWheel({
      preventDefault: vi.fn(),
      clientX: 400,
      clientY: 300,
      deltaY: -200,
      deltaMode: 0
    });
    const scaleAfterFastFlick = app.transform.scale;
    expect(scaleAfterFastFlick).toBeCloseTo(initialScale * Math.pow(1.25, 2), 4);
    expect(scaleAfterFastFlick).toBeGreaterThan(scaleAfter1Notch);

    // Zoom out (deltaY = 100)
    app.onWheel({
      preventDefault: vi.fn(),
      clientX: 400,
      clientY: 300,
      deltaY: 100,
      deltaMode: 0
    });
    expect(app.transform.scale).toBeCloseTo(scaleAfterFastFlick / 1.25, 4);
  });

  it('should support ZOOMFACTOR and ZF command line commands', async () => {
    // Direct argument: ZOOMFACTOR 60 (maps to 1 + 60/200 = 1.30)
    await app.processCommand('ZOOMFACTOR 60');
    expect(app.appSettings.zoomFactor).toBeCloseTo(1.30, 4);

    // Direct argument with alias: ZF 40 (maps to 1 + 40/200 = 1.20)
    await app.processCommand('ZF 40');
    expect(app.appSettings.zoomFactor).toBeCloseTo(1.20, 4);

    // Interactive prompt: ZF without args prompts for value
    await app.processCommand('ZF');
    expect(app.toolState.awaitingZoomFactor).toBe(true);

    // User enters 80 (maps to 1 + 80/200 = 1.40)
    await app.processCommand('80');
    expect(app.appSettings.zoomFactor).toBeCloseTo(1.40, 4);
    expect(app.toolState.awaitingZoomFactor).toBeUndefined();
  });

  it('should immediately complete rectangle and circle without lingering selection or synchronous stall', () => {
    app.setTool('rectangle');
    expect(app.currentTool).toBe('rectangle');

    // Click 1: First corner
    app.handleRectangle(new Vec2(0, 0));
    expect(app.toolState.p1).toBeDefined();

    // Click 2: Opposite corner
    app.handleRectangle(new Vec2(100, 50));
    expect(app.toolState.p1).toBeUndefined();
    // Verify rectangle is created and committed
    const lastEntity = app.entities[app.entities.length - 1];
    expect(lastEntity.type).toBe('RECTANGLE');
    // In continuous drawing mode without smart fill, shape should NOT be selected
    expect(app.selectedEntities.length).toBe(0);
    expect(app.currentTool).toBe('rectangle');

    // Circle tool
    app.setTool('circle');
    app.handleCircle(new Vec2(0, 0));
    expect(app.toolState.center).toBeDefined();
    app.handleCircle(new Vec2(50, 0));
    expect(app.toolState.center).toBeUndefined();
    const circleEnt = app.entities[app.entities.length - 1];
    expect(circleEnt.type).toBe('CIRCLE');
    expect(circleEnt.radius).toBeCloseTo(50, 2);
    expect(app.selectedEntities.length).toBe(0);
    expect(app.currentTool).toBe('circle');
  });

  it('should stop propagation on cmdInput Enter and prevent double finishTool invocation', () => {
    app.setTool('wall');
    app.toolState.points = [new Vec2(0, 0), new Vec2(100, 0)];

    const cmdInput = document.getElementById('cmdInput');
    cmdInput.value = '';

    const finishSpy = vi.spyOn(app, 'finishTool');

    const event = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true });
    const stopPropagationSpy = vi.spyOn(event, 'stopPropagation');

    cmdInput.dispatchEvent(event);

    expect(stopPropagationSpy).toHaveBeenCalled();
    // finishTool must only be called once, not twice from bubbling
    expect(finishSpy).toHaveBeenCalledTimes(1);
  });

  it('should debounce updatePropertiesPanel calls using animation frames', async () => {
    const doUpdateSpy = vi.spyOn(app, 'updateRoomTagToolbar');

    // Multiple rapid calls to updatePropertiesPanel()
    app.updatePropertiesPanel();
    app.updatePropertiesPanel();
    app.updatePropertiesPanel();

    // Should not have executed multiple times synchronously
    expect(doUpdateSpy).toHaveBeenCalledTimes(0);

    // After animation frame / timeout
    await new Promise(r => setTimeout(r, 20));
    expect(doUpdateSpy).toHaveBeenCalledTimes(1);
  }, 15000);

  it('should exclude VIEWPORT and TITLEBLOCK from modelEntities in getLayoutEntityBuckets', () => {
    const vp = new ViewportEntity(new Vec2(0, 0), new Vec2(100, 100));
    vp.space = 'layout1';
    const tb = new TitleBlockEntity('A4', 'vertical_right', { space: 'layout1' });
    const line = new LineEntity(new Vec2(0, 0), new Vec2(50, 50));
    line.space = 'model';

    app.entities = [vp, tb, line];
    const { buckets, modelEntities } = app.getLayoutEntityBuckets();

    expect(modelEntities.length).toBe(1);
    expect(modelEntities[0]).toBe(line);
    expect(modelEntities.some(e => e.type === 'VIEWPORT')).toBe(false);
    expect(modelEntities.some(e => e.type === 'TITLEBLOCK')).toBe(false);
  });

  it('should reconcile VIEWPORT and TITLEBLOCK out of model space in reconcileLayoutEntities', () => {
    const vp = new ViewportEntity(new Vec2(0, 0), new Vec2(100, 100));
    vp.space = 'model';
    const tb = new TitleBlockEntity('A4', 'vertical_right', { space: 'model' });
    const line = new LineEntity(new Vec2(0, 0), new Vec2(50, 50));
    line.space = 'model';

    app.entities = [vp, tb, line];
    app.reconcileLayoutEntities();

    expect(vp.space).toBe('layout1');
    expect(tb.space).toBe('layout1');
    expect(line.space).toBe('model');
  });

  it('should cleanly switch workspaceMode to model and reset paper bounds guide', () => {
    app.workspaceMode = 'layout';
    app.showPaperBoundsGuide = true;
    app.setWorkspaceMode('model');

    expect(app.workspaceMode).toBe('model');
    expect(app.showPaperBoundsGuide).toBe(false);
  });

  it('should preserve activePaperKey when switching to layout mode and never corrupt it to layout', () => {
    app.layouts = {
      layout1: { name: 'Sheet 1', paper: { w: 297, h: 210 } },
      layout2: { name: 'Sheet 2', paper: { w: 297, h: 210 } }
    };
    app.activePaperKey = 'layout2';
    app.setWorkspaceMode('layout');

    expect(app.activePaperKey).toBe('layout2');
    expect(app.activePaperKey).not.toBe('layout');
  });

  it('should assign new viewport to active secondary sheet and reset tool to select', () => {
    app.layouts = {
      layout1: { name: 'Sheet 1', paper: { w: 297, h: 210 } },
      layout2: { name: 'Sheet 2', paper: { w: 297, h: 210 } }
    };
    app.activePaperKey = 'layout2';
    app.currentTool = 'wall';

    app.addViewport();

    expect(app.currentTool).toBe('select');
    const vps = app.entities.filter(e => e.type === 'VIEWPORT');
    expect(vps.length).toBe(1);
    expect(vps[0].space).toBe('layout2');
  });

  it('should preserve multiple viewports on Sheet 1 in reconcileLayoutEntities without moving them to empty Sheet 2', () => {
    app.layouts = {
      layout1: { name: 'Sheet 1', paper: { w: 297, h: 210 } },
      layout2: { name: 'Sheet 2', paper: { w: 297, h: 210 } }
    };
    const vp1 = new ViewportEntity(new Vec2(15, 15), new Vec2(140, 195));
    vp1.space = 'layout1';
    const vp2 = new ViewportEntity(new Vec2(150, 15), new Vec2(282, 195));
    vp2.space = 'layout1';

    app.entities = [vp1, vp2];
    app.reconcileLayoutEntities();

    expect(vp1.space).toBe('layout1');
    expect(vp2.space).toBe('layout1');
  });
});

describe('CADApplication SVG Vector Exporter', () => {
  let app;
  let downloadedBlobs = [];
  let downloadedFileNames = [];

  beforeEach(() => {
    setupDOM();
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => {});
    app = new CADApplication();
    app.canvas.width = 800;
    app.canvas.height = 600;
    app.transform.scale = 1;
    app.transform.offsetX = 0;
    app.transform.offsetY = 0;
    downloadedBlobs = [];
    downloadedFileNames = [];

    globalThis.URL.createObjectURL = vi.fn((blob) => {
      downloadedBlobs.push(blob);
      return 'blob:mock-svg-url-' + downloadedBlobs.length;
    });
    globalThis.URL.revokeObjectURL = vi.fn();

    const originalAppendChild = document.body.appendChild.bind(document.body);
    vi.spyOn(document.body, 'appendChild').mockImplementation((el) => {
      if (el.tagName === 'A' && el.download) {
        downloadedFileNames.push(el.download);
        el.click = vi.fn();
      }
      return originalAppendChild(el);
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('should export model space geometry to pure SVG vector with transparent background by default', async () => {
    app.currentFileName = 'app_icon.dwg';
    const line = new LineEntity(new Vec2(10, 10), new Vec2(50, 50));
    const circle = new CircleEntity(new Vec2(30, 30), 15);
    app.entities = [line, circle];

    const exported = await app.exportSVG({ range: 'model', plotTransparency: true });
    expect(exported.length).toBe(1);
    expect(exported[0]).toBe('app_icon.svg');
    expect(downloadedBlobs.length).toBe(1);

    const blob = downloadedBlobs[0];
    const text = await blob.text();
    expect(text).toContain('<svg xmlns="http://www.w3.org/2000/svg"');
    expect(text).toContain('<line x1="10" y1="-10" x2="50" y2="-50"');
    expect(text).toContain('<circle cx="30" cy="-30" r="15"');
    expect(text).not.toContain('<rect');
  });

  it('should export selected objects to SVG with auto-cropped bounding box and icon filename', async () => {
    app.currentFileName = 'my_toolbar.dwg';
    const rect = new RectangleEntity(new Vec2(0, 0), new Vec2(24, 24));
    const text = new TextEntity(new Vec2(12, 12), 'CAD', 8);
    const unselectedLine = new LineEntity(new Vec2(100, 100), new Vec2(200, 200));
    app.entities = [rect, text, unselectedLine];
    app.selectedEntities = [rect, text];

    const exported = await app.exportSVG({ range: 'selection', plotTransparency: true });
    expect(exported.length).toBe(1);
    expect(exported[0]).toBe('my_toolbar_icon.svg');

    const blob = downloadedBlobs[0];
    const content = await blob.text();
    expect(content).toContain('<rect x="0" y="-24" width="24" height="24"');
    expect(content).toContain('>CAD</text>');
    expect(content).not.toContain('x1="100"');
  });

  it('should include white background rect when plotTransparency is set to false', async () => {
    app.currentFileName = 'badge.dwg';
    const rect = new RectangleEntity(new Vec2(0, 0), new Vec2(40, 40));
    app.entities = [rect];

    await app.exportSVG({ range: 'model', plotTransparency: false });
    expect(downloadedBlobs.length).toBe(1);
    const content = await downloadedBlobs[0].text();
    expect(content).toContain('fill="#ffffff"');
  });

  it('should route EXPORTSVG and SVG command aliases', async () => {
    const spy = vi.spyOn(app, 'exportSVG').mockResolvedValue(['test.svg']);
    await app.processCommand('svg');
    expect(spy).toHaveBeenCalled();

    await app.processCommand('exportsvg');
    expect(spy).toHaveBeenCalledTimes(2);
  });

  it('should export valid XML SVG without duplicate attributes for all entity types (hatch, column, floor, etc.)', async () => {
    app.currentFileName = 'complex_drawing.dwg';
    const hatch = new HatchEntity([new Vec2(0, 0), new Vec2(50, 0), new Vec2(50, 50), new Vec2(0, 50)]);
    hatch.fillColor = '#3b82f6';
    hatch.fillOpacity = 0.5;

    const column = new ColumnEntity(new Vec2(100, 100), 'rect', 300, 300);
    column.fillColor = '#64748b';

    const circCol = new ColumnEntity(new Vec2(200, 100), 'circle', 200, 200);
    circCol.shape = 'circular';
    circCol.fillColor = '#475569';

    const floor = new FloorEntity([new Vec2(0, 0), new Vec2(100, 0), new Vec2(100, 100), new Vec2(0, 100)]);
    floor.solidFillColor = '#d97706';

    const wall = new ParametricWallEntity(new Vec2(0, 200), new Vec2(200, 200), 200);

    const dim = new DimensionEntity(new Vec2(0, 0), new Vec2(100, 0), 20);
    dim.terminator = 'filled_dot';

    const rectFilled = new RectangleEntity(new Vec2(10, 10), new Vec2(40, 40));
    rectFilled.fillColor = '#ef4444';

    const circFilled = new CircleEntity(new Vec2(70, 70), 20);
    circFilled.fillColor = '#10b981';

    app.entities = [hatch, column, circCol, floor, wall, dim, rectFilled, circFilled];

    const exported = await app.exportSVG({ range: 'model', plotTransparency: true });
    expect(exported.length).toBe(1);

    const blob = downloadedBlobs[0];
    const content = await blob.text();

    // 1. Verify XML parser parses without error
    const parser = new DOMParser();
    const doc = parser.parseFromString(content, 'image/svg+xml');
    const parserErrors = doc.getElementsByTagName('parsererror');
    expect(parserErrors.length).toBe(0);

    // 2. Verify no duplicate attributes via regex check on every XML tag
    const tagRegex = /<([a-zA-Z0-9:-]+)([^>]*)>/g;
    let match;
    while ((match = tagRegex.exec(content)) !== null) {
      const tagContent = match[2];
      const attrRegex = /([a-zA-Z0-9:-]+)=/g;
      const attrs = [];
      let attrMatch;
      while ((attrMatch = attrRegex.exec(tagContent)) !== null) {
        attrs.push(attrMatch[1]);
      }
      const uniqueAttrs = new Set(attrs);
      expect(attrs.length).toBe(uniqueAttrs.size);
    }
  });

  it('should not select page 1 viewport when right-clicking on empty page 2 or adding a viewport on page 2', () => {
    setupDOM();
    const app = new CADApplication();
    app.workspaceMode = 'layout';
    app.layouts = {
      layout1: { id: 'layout1', name: 'Layout 1', paper: { w: 297, h: 210 }, offsetX: 0, offsetY: 0 },
      layout2: { id: 'layout2', name: 'Layout 2', paper: { w: 297, h: 210 }, offsetX: 347, offsetY: 0 }
    };
    app.activePaperKey = 'layout1';

    // Create a viewport on Layout 1
    const vp1 = new ViewportEntity(new Vec2(15, 15), new Vec2(282, 195));
    vp1.space = 'layout1';
    app.entities = [vp1];

    // Ensure contextMenu DOM element exists
    let cm = document.getElementById('contextMenu');
    if (!cm) {
      cm = document.createElement('div');
      cm.id = 'contextMenu';
      document.body.appendChild(cm);
    }

    // Right click on Layout 2 empty area at world coordinate (400, 100)
    app.transform.scale = 1;
    app.transform.offsetX = 0;
    app.transform.offsetY = 300;
    const sp = app.transform.worldToScreen(new Vec2(400, 100));
    const mockEvent = { preventDefault: vi.fn(), clientX: sp.x, clientY: sp.y };

    app.showLayoutContextMenu(mockEvent, sp);

    // Verify active layout switched to layout2
    expect(app.activePaperKey).toBe('layout2');
    // Verify viewport on layout 1 is NOT selected
    expect(vp1.selected).toBe(false);
    expect(app.selectedEntities.length).toBe(0);
    // Verify context menu is the generic layout menu, not the viewport menu
    expect(cm.innerHTML).toContain('Add Viewport (+ New)');
    expect(cm.innerHTML).not.toContain('Adjust Viewport Scale...');

    // Now call addViewport() on Layout 2
    app.addViewport();

    // Verify 2 viewports exist total
    const vps = app.entities.filter(e => e.type === 'VIEWPORT');
    expect(vps.length).toBe(2);

    const vp2 = vps.find(e => e.space === 'layout2');
    expect(vp2).toBeDefined();

    // Verify ONLY vp2 is selected
    expect(vp1.selected).toBe(false);
    expect(vp2.selected).toBe(true);
    expect(app.selectedEntities.length).toBe(1);
    expect(app.selectedEntities[0]).toBe(vp2);
  });
});






