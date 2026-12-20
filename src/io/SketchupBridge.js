/**
 * SketchupBridge.js
 * 
 * High-performance bidirectional CAD-to-3D Bridge between ZyneCAD and Trimble SketchUp.
 * 
 * 1. ZyneCAD -> SketchUp: Extracts 2D Parametric Walls, hosted Doors/Windows, Structural Columns,
 *    and Slabs into clean JSON descriptors (.zyne3d) for watertight 3D extrusion in SketchUp.
 * 2. SketchUp -> ZyneCAD: Imports 2D Orthographic Elevations & Section Cuts, auto-generates
 *    architectural CAD layers (A-WALL-CUT, A-WALL-ELEV, A-OPEN-ELEV, A-ANNO-LEVL), and places
 *    drawings onto Paper Space Layout Sheets at true architectural scales (1:50, 1:100, 1:200).
 */

import { Vec2 } from '../math/Vec2.js';
import {
  LineEntity,
  PolylineEntity,
  RectangleEntity,
  CircleEntity,
  ArcEntity,
  TextEntity,
  DimensionEntity,
  FloorLevelTagEntity,
  ViewportEntity,
  TitleBlockEntity,
  ParametricWallEntity,
  ParametricOpeningEntity,
  ColumnEntity
} from '../entities/Geometry.js';

export class SketchupBridge {
  constructor(app) {
    this.app = app;
    this.defaultWallHeight = 2800; // 2.80m in mm
    this.defaultWallThickness = 150; // 150mm
    this.defaultDoorHeight = 2100; // 2.10m
    this.defaultWindowSill = 900; // 900mm
    this.defaultWindowHeight = 1200; // 1.20m
    this.defaultSlabThickness = 200; // 200mm
  }

  /**
   * Extracts all floor plan geometry from ZyneCAD into a structured SketchUp exchange payload
   */
  exportFloorPlan(options = {}) {
    const app = this.app;
    const targetSpace = options.space || (app.workspaceMode === 'model' ? 'model' : app.activePaperKey || 'model');
    const wallHeight = parseFloat(options.wallHeight) || this.defaultWallHeight;
    const unitScale = options.unit === 'meters' ? 0.001 : 1.0; // SketchUp Ruby prefers meters or mm

    const entities = (app.entities || []).filter(e => {
      if (!e) return false;
      const sp = e.space || 'model';
      return sp === targetSpace || sp === 'model';
    });

    const payload = {
      version: '1.0',
      generator: 'Narra2D SketchUp Bridge',
      timestamp: new Date().toISOString(),
      projectName: app.fileName || 'Untitled Project',
      units: options.unit || 'mm',
      unitScale: unitScale,
      defaults: {
        wallHeight: wallHeight * unitScale,
        wallThickness: (options.wallThickness || this.defaultWallThickness) * unitScale,
        doorHeight: (options.doorHeight || this.defaultDoorHeight) * unitScale,
        windowSill: (options.windowSill || this.defaultWindowSill) * unitScale,
        windowHeight: (options.windowHeight || this.defaultWindowHeight) * unitScale,
        slabThickness: (options.slabThickness || this.defaultSlabThickness) * unitScale
      },
      walls: [],
      columns: [],
      slabs: [],
      furniture: []
    };

    // 1. Filter and classify entities
    const rawWalls = [];
    const rawOpenings = [];
    const rawColumns = [];
    const rawRooms = [];
    const rawInserts = [];

    for (const e of entities) {
      if (!e) continue;
      const type = (e.type || '').toUpperCase();
      if (type === 'WALL' || e instanceof ParametricWallEntity) {
        rawWalls.push(e);
      } else if (type === 'OPENING' || e instanceof ParametricOpeningEntity || type === 'DOOR' || type === 'WINDOW') {
        rawOpenings.push(e);
      } else if (type === 'COLUMN' || e instanceof ColumnEntity) {
        rawColumns.push(e);
      } else if (type === 'ROOM') {
        rawRooms.push(e);
      } else if (type === 'INSERT') {
        rawInserts.push(e);
      }
    }

    // 2. Build wall map & associate hosted openings
    const wallMap = new Map();
    rawWalls.forEach((w, idx) => {
      const p1 = { x: (w.p1?.x || 0) * unitScale, y: (w.p1?.y || 0) * unitScale };
      const p2 = { x: (w.p2?.x || 0) * unitScale, y: (w.p2?.y || 0) * unitScale };
      
      let thickness = w.thickness;
      if (!thickness && w.wallLayers && Array.isArray(w.wallLayers)) {
        thickness = w.wallLayers.reduce((s, l) => s + (parseFloat(l.thickness) || 0), 0);
      }
      thickness = (thickness || this.defaultWallThickness) * unitScale;
      const h = (w.height || wallHeight) * unitScale;
      const id = w.id || `wall_${idx + 1}`;

      wallMap.set(id, {
        id,
        p1,
        p2,
        thickness,
        height: h,
        wallType: w.wallType || 'generic',
        wallLayers: (w.wallLayers || []).map(l => ({
          type: l.type || 'finish',
          thickness: (parseFloat(l.thickness) || 20) * unitScale,
          pattern: l.pattern || 'none',
          color: l.color || '#cccccc'
        })),
        openings: []
      });
    });

    // 3. Match openings to walls
    rawOpenings.forEach((op, opIdx) => {
      let rawKind = op.kind || op.openingType || (op.type === 'WINDOW' ? 'window' : 'door');
      if (typeof rawKind !== 'string') rawKind = 'door';
      const kind = rawKind.toLowerCase();
      const isDoor = (kind === 'door' || kind === 'pocket' || kind === 'bifold' || kind === 'barn');
      
      const width = ((op.width || (isDoor ? 900 : 1200))) * unitScale;
      const height = ((op.height || (isDoor ? this.defaultDoorHeight : this.defaultWindowHeight))) * unitScale;
      const rawSill = op.tagSill !== undefined ? op.tagSill : (op.sillHeight !== undefined ? op.sillHeight : (isDoor ? 0 : this.defaultWindowSill));
      const sillHeight = (parseFloat(rawSill) || 0) * unitScale;

      const normOp = {
        id: op.id || `opening_${opIdx + 1}`,
        kind: isDoor ? 'door' : 'window',
        doorType: op.doorType || 'single',
        windowShape: op.windowShape || 'rectangle',
        width,
        height,
        sillHeight,
        headerHeight: sillHeight + height,
        tag: op.tag || op.tagLabel || op.tagDoorMark || op.tagWindowMark || (isDoor ? `D${opIdx + 1}` : `W${opIdx + 1}`),
        flipX: !!op.flipX,
        flipY: !!(op.flipY || op.flip),
        offset: (op.offset || 0) * unitScale,
        position: op.position ? { x: op.position.x * unitScale, y: op.position.y * unitScale } : null
      };

      if (op.wallId && wallMap.has(op.wallId)) {
        wallMap.get(op.wallId).openings.push(normOp);
      } else {
        // Proximity geometric matching
        let bestWall = null;
        let minDist = 1.0 * unitScale; // 1 meter tolerance
        const opX = (op.position?.x || op.x || 0) * unitScale;
        const opY = (op.position?.y || op.y || 0) * unitScale;

        for (const [id, w] of wallMap.entries()) {
          const d = this._distToSegment(opX, opY, w.p1.x, w.p1.y, w.p2.x, w.p2.y);
          if (d < minDist) {
            minDist = d;
            bestWall = w;
          }
        }

        if (bestWall) {
          // Calculate parametric offset along wall
          const dx = bestWall.p2.x - bestWall.p1.x;
          const dy = bestWall.p2.y - bestWall.p1.y;
          const len = Math.hypot(dx, dy);
          if (len > 1e-4) {
            const uX = dx / len;
            const uY = dy / len;
            const relX = opX - bestWall.p1.x;
            const relY = opY - bestWall.p1.y;
            normOp.offset = Math.max(0, Math.min(len, relX * uX + relY * uY));
          }
          bestWall.openings.push(normOp);
        }
      }
    });

    // 4. Populate clean walls payload
    for (const [id, w] of wallMap.entries()) {
      payload.walls.push(w);
    }

    // 5. Structural columns
    rawColumns.forEach((c, idx) => {
      const posX = (c.position?.x || 0) * unitScale;
      const posY = (c.position?.y || 0) * unitScale;
      const width = (c.width || 400) * unitScale;
      const depth = (c.depth || 400) * unitScale;
      const height = (c.height || wallHeight) * unitScale;

      payload.columns.push({
        id: c.id || `col_${idx + 1}`,
        shape: c.shape || 'rectangular',
        position: { x: posX, y: posY },
        width,
        depth,
        height,
        rotation: (c.rotation || 0) * (Math.PI / 180),
        material: 'concrete'
      });
    });

    // 6. Floor Slabs & Rooms
    rawRooms.forEach((r, idx) => {
      const boundary = r.boundary || r.poly || r.points || [];
      if (Array.isArray(boundary) && boundary.length >= 3) {
        payload.slabs.push({
          id: r.id || `room_${idx + 1}`,
          name: r.roomName || `Room ${idx + 1}`,
          area: r.area || '',
          thickness: (options.slabThickness || this.defaultSlabThickness) * unitScale,
          points: boundary.map(p => ({ x: (p.x || 0) * unitScale, y: (p.y || 0) * unitScale }))
        });
      }
    });

    return payload;
  }

  /**
   * Distance from point to 2D line segment
   */
  _distToSegment(px, py, x1, y1, x2, y2) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const l2 = dx * dx + dy * dy;
    if (l2 === 0) return Math.hypot(px - x1, py - y1);
    let t = ((px - x1) * dx + (py - y1) * dy) / l2;
    t = Math.max(0, Math.min(1, t));
    return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
  }

  /**
   * Imports 2D Vector Elevation & Section drawings exported from SketchUp
   * and places them into Model Space or automatically formats them onto a Paper Space Layout Sheet.
   */
  importSketchupDrawings(drawingData, options = {}) {
    const app = this.app;
    if (!drawingData || (!drawingData.lines && !drawingData.entities && !drawingData.polylines)) {
      throw new Error('Invalid SketchUp 2D drawing data format.');
    }

    const toMm = drawingData.units === 'meters' || drawingData.units === 'm' ? 1000.0 : 1.0;
    const targetSpace = options.space || 'model';

    // 1. Ensure Standard Architectural CAD Layers Exist in ZyneCAD
    const requiredLayers = [
      { name: 'A-WALL-CUT', color: '#f8fafc', lineweight: 0.50, desc: 'Cut profile through walls & structural slabs' },
      { name: 'A-WALL-ELEV', color: '#94a3b8', lineweight: 0.25, desc: 'Visible exterior wall outlines and projections' },
      { name: 'A-OPEN-ELEV', color: '#38bdf8', lineweight: 0.18, desc: 'Window frames, mullions, and door panels' },
      { name: 'A-ROOF-ELEV', color: '#f59e0b', lineweight: 0.25, desc: 'Roof slope, eaves, and ridges' },
      { name: 'A-FLOR-CUT', color: '#cbd5e1', lineweight: 0.35, desc: 'Floor slab and foundation cut profiles' },
      { name: 'A-ANNO-LEVL', color: '#f97316', lineweight: 0.20, desc: 'Floor level datum marks and elevation tags' },
      { name: 'A-ANNO-DIMS', color: '#f97316', lineweight: 0.18, desc: 'Elevation and vertical height dimensions' }
    ];

    requiredLayers.forEach(l => {
      app.ensureLayerExists(l.name, l.color, 'Continuous', l.lineweight, 'Architectural', l.desc);
    });

    // 2. Measure bounding box to calculate geometry center
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    const lines = drawingData.lines || [];
    lines.forEach(l => {
      const p1x = (l.x1 !== undefined ? l.x1 : l.p1?.x || 0) * toMm;
      const p1y = (l.y1 !== undefined ? l.y1 : l.p1?.y || 0) * toMm;
      const p2x = (l.x2 !== undefined ? l.x2 : l.p2?.x || 0) * toMm;
      const p2y = (l.y2 !== undefined ? l.y2 : l.p2?.y || 0) * toMm;
      minX = Math.min(minX, p1x, p2x);
      minY = Math.min(minY, p1y, p2y);
      maxX = Math.max(maxX, p1x, p2x);
      maxY = Math.max(maxY, p1y, p2y);
    });

    const centerX = isFinite(minX) ? (minX + maxX) / 2 : 0;
    const baseY = isFinite(minY) ? minY : 0;

    // 3. Construct Normalized Drawing Payload (Centered at bottom-center (0, 0))
    const normalizedPayload = {
      title: drawingData.title || 'SketchUp 2D Drawing',
      units: 'mm',
      view: drawingData.view || 'front',
      lines: lines.map(l => ({
        x1: ((l.x1 !== undefined ? l.x1 : l.p1?.x || 0) * toMm) - centerX,
        y1: ((l.y1 !== undefined ? l.y1 : l.p1?.y || 0) * toMm) - baseY,
        x2: ((l.x2 !== undefined ? l.x2 : l.p2?.x || 0) * toMm) - centerX,
        y2: ((l.y2 !== undefined ? l.y2 : l.p2?.y || 0) * toMm) - baseY,
        layer: l.layer || l.tag || 'A-WALL-ELEV'
      })),
      polylines: (drawingData.polylines || []).map(pl => ({
        ...pl,
        points: (pl.points || pl.vertices || []).map(p => ({
          x: ((p.x || 0) * toMm) - centerX,
          y: ((p.y || 0) * toMm) - baseY
        })),
        layer: pl.layer || pl.tag || 'A-WALL-CUT'
      })),
      levels: (drawingData.levels || []).map(lv => ({
        name: lv.name || 'LEVEL',
        value: lv.value || '',
        elevation: ((lv.elevation !== undefined ? lv.elevation : (lv.z !== undefined ? lv.z : (lv.y || 0))) * toMm) - baseY,
        x1: isFinite(minX) ? (minX - centerX - 1500) : -4000,
        x2: isFinite(maxX) ? (maxX - centerX + 1500) : 4000
      }))
    };

    // 4. Interactive Manual Placement or Direct Placement
    if (options.manualPlacement !== false) {
      app.startElevationPlacement(normalizedPayload, options);
      return {
        mode: 'interactive_placement',
        count: lines.length,
        drawingTitle: drawingData.title || 'SketchUp 2D Drawing'
      };
    } else {
      const insPt = options.insertionPoint || new Vec2(0, 0);
      app.commitElevationPlacement(insPt, normalizedPayload, options);
      return {
        count: lines.length,
        drawingTitle: drawingData.title || 'SketchUp 2D Drawing'
      };
    }
  }

  /**
   * Automatically creates a new Paper Space Layout Sheet with an architectural Viewport and Title Block
   */
  _createAutoLayoutSheet(title, bounds, scaleString = '1:100') {
    const app = this.app;
    const layoutKey = `layout_su_${Date.now()}`;
    const layoutName = title.toUpperCase();

    if (!app.layouts) app.layouts = {};

    // Standard A3 Sheet (420 x 297 mm)
    app.layouts[layoutKey] = {
      id: layoutKey,
      key: layoutKey,
      name: layoutName,
      paper: { w: 420, h: 297 },
      preset: 'A3',
      offsetX: 0,
      offsetY: 0,
      viewports: []
    };

    // Calculate Viewport scale
    let vScale = 0.01; // 1:100 default
    if (scaleString === '1:50') vScale = 0.02;
    else if (scaleString === '1:200') vScale = 0.005;
    else if (scaleString === '1:20') vScale = 0.05;

    const centerX = (bounds.minX + bounds.maxX) / 2;
    const centerY = (bounds.minY + bounds.maxY) / 2;

    // Viewport placed on sheet (20mm margins, 360mm wide, 210mm high)
    const vp = new ViewportEntity(
      new Vec2(30, 45),
      new Vec2(390, 255),
      layoutKey
    );
    vp.viewCenter = new Vec2(centerX, centerY);
    vp.viewScale = vScale;
    vp.titleName = layoutName;
    vp.titleScale = scaleString;
    vp.space = layoutKey;

    app.addEntity(vp);
    app.activePaperKey = layoutKey;
    if (typeof app.setWorkspaceMode === 'function') {
      app.setWorkspaceMode('layout');
    }
    if (typeof app.showToast === 'function') {
      app.showToast(`✓ Auto-generated Layout Sheet "${layoutName}" at scale ${scaleString}`, 'success');
    }
  }

  /**
   * Imports a complete multi-sheet Construction Drawing Set booklet (.zynebook)
   * generated from SketchUp, creating formatted Layout Sheets (A-101, A-201, A-301, A-601)
   * with scaled Viewports, Title Blocks, and Schedules.
   */
  importConstructionDrawingSet(bookData, options = {}) {
    const app = this.app;
    if (!bookData || (!bookData.sheets && !bookData.views)) {
      throw new Error('Invalid Construction Drawing Set package format (.narrabook / .zynebook).');
    }

    const scale = options.scale || bookData.scale || '1:100';
    const paperPreset = options.paperSize || bookData.paperSize || 'A3';
    const projectName = bookData.projectName || app.fileName || 'Architectural Project';
    const toMm = bookData.units === 'meters' || bookData.units === 'm' ? 1000.0 : 1.0;

    // 1. Ensure Standard Architectural CAD Layers Exist
    const requiredLayers = [
      { name: 'A-WALL', color: '#f8fafc', lineweight: 0.50, desc: 'Cut profile through walls & structural slabs' },
      { name: 'A-WALL-CUT', color: '#f8fafc', lineweight: 0.50, desc: 'Cut profile through walls & structural slabs' },
      { name: 'A-WALL-ELEV', color: '#94a3b8', lineweight: 0.25, desc: 'Visible exterior wall outlines and projections' },
      { name: 'A-OPEN-ELEV', color: '#38bdf8', lineweight: 0.18, desc: 'Window frames, mullions, and door panels' },
      { name: 'A-ROOF-ELEV', color: '#f59e0b', lineweight: 0.25, desc: 'Roof slope, eaves, and ridges' },
      { name: 'A-FLOR-CUT', color: '#cbd5e1', lineweight: 0.35, desc: 'Floor slab and foundation cut profiles' },
      { name: 'A-ANNO-LEVL', color: '#38bdf8', lineweight: 0.20, desc: 'Floor level datum marks and elevation tags' },
      { name: 'A-ANNO-DIMS', color: '#38bdf8', lineweight: 0.18, desc: 'Elevation and vertical height dimensions' },
      { name: 'A-ANNO-TEXT', color: '#f8fafc', lineweight: 0.18, desc: 'General notes, titles and schedules' },
      { name: 'A-ANNO-TTLB', color: '#38bdf8', lineweight: 0.35, desc: 'Architectural Title Block and Sheet Border' },
      { name: 'A-DOOR', color: '#38bdf8', lineweight: 0.25, desc: 'Door swings, frames, and leaves' },
      { name: 'A-GLAZ', color: '#38bdf8', lineweight: 0.18, desc: 'Window glazing and frames' },
      { name: 'A-COLS', color: '#ec4899', lineweight: 0.50, desc: 'Structural column cut outlines' },
      { name: 'S-SCHED', color: '#38bdf8', lineweight: 0.25, desc: 'Schedule tables and matrices' }
    ];

    requiredLayers.forEach(l => {
      app.ensureLayerExists(l.name, l.color, 'Continuous', l.lineweight, 'Architectural', l.desc);
    });

    const newEntities = [];
    if (!app.layouts) app.layouts = {};

    // 2. Arrange Drawings in Model Space Clusters
    const clusterOrigins = {
      'view_plan_1': new Vec2(0, 0),
      'view_elev_front': new Vec2(35000, 0),
      'view_elev_rear': new Vec2(70000, 0),
      'view_elev_left': new Vec2(35000, -25000),
      'view_elev_right': new Vec2(70000, -25000),
      'view_sec_a': new Vec2(0, -25000),
      'view_sec_b': new Vec2(0, -50000)
    };

    const drawingBounds = {};

    const insertDrawingIntoModel = (drw, origin, viewId) => {
      if (!drw) return { minX: origin.x, minY: origin.y, maxX: origin.x + 10000, maxY: origin.y + 5000 };
      const insX = origin.x;
      const insY = origin.y;
      let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;

      const track = (x, y) => {
        minX = Math.min(minX, x);
        minY = Math.min(minY, y);
        maxX = Math.max(maxX, x);
        maxY = Math.max(maxY, y);
      };

      (drw.lines || []).forEach(l => {
        const x1 = (l.x1 !== undefined ? l.x1 : l.p1?.x || 0) * toMm + insX;
        const y1 = (l.y1 !== undefined ? l.y1 : l.p1?.y || 0) * toMm + insY;
        const x2 = (l.x2 !== undefined ? l.x2 : l.p2?.x || 0) * toMm + insX;
        const y2 = (l.y2 !== undefined ? l.y2 : l.p2?.y || 0) * toMm + insY;

        const line = new LineEntity(new Vec2(x1, y1), new Vec2(x2, y2));
        line.layer = l.layer || 'A-WALL-ELEV';
        line.space = 'model';
        track(x1, y1); track(x2, y2);
        newEntities.push(line);
      });

      (drw.polylines || []).forEach(pl => {
        const rawPts = pl.points || pl.vertices || [];
        if (rawPts.length >= 2) {
          const pts = rawPts.map(p => {
            const px = (p.x || 0) * toMm + insX;
            const py = (p.y || 0) * toMm + insY;
            track(px, py);
            return new Vec2(px, py);
          });
          const poly = new PolylineEntity(pts, !!pl.closed);
          poly.layer = pl.layer || 'A-WALL-CUT';
          poly.space = 'model';
          newEntities.push(poly);
        }
      });

      (drw.levels || []).forEach(lv => {
        const yPos = (lv.elevation !== undefined ? lv.elevation : (lv.z !== undefined ? lv.z : (lv.y || 0))) * toMm + insY;
        const xStart = (minX !== Infinity ? minX - 1500 : insX - 2500);
        const xEnd = (maxX !== -Infinity ? maxX + 1500 : insX + 8000);

        const tag = new FloorLevelTagEntity(
          new Vec2(xStart, yPos),
          new Vec2(xEnd, yPos),
          lv.name || 'LEVEL',
          lv.value || `+${(yPos / 1000).toFixed(2)}m`
        );
        tag.layer = 'A-ANNO-LEVL';
        tag.space = 'model';
        newEntities.push(tag);
      });

      if (drw.title) {
        const titleY = (minY !== Infinity ? minY - 800 : insY - 800);
        const titleX = (minX !== Infinity && maxX !== -Infinity ? (minX + maxX) / 2 : insX + 4000);
        const tEnt = new TextEntity(new Vec2(titleX, titleY), drw.title.toUpperCase(), 350);
        tEnt.layer = 'A-ANNO-TEXT';
        tEnt.alignment = 'center';
        tEnt.space = 'model';
        newEntities.push(tEnt);
      }

      const res = {
        minX: isFinite(minX) ? minX : insX,
        minY: isFinite(minY) ? minY : insY,
        maxX: isFinite(maxX) ? maxX : insX + 12000,
        maxY: isFinite(maxY) ? maxY : insY + 6000
      };
      if (viewId) drawingBounds[viewId] = res;
      return res;
    };

    // 3. Process All Sheets & Views
    const sheets = bookData.sheets || [];
    let paperDims = { w: 420, h: 297 }; // A3 default
    if (paperPreset === 'A1') paperDims = { w: 841, h: 594 };
    else if (paperPreset === 'A2') paperDims = { w: 594, h: 420 };
    else if (paperPreset === 'A4') paperDims = { w: 297, h: 210 };
    else if (paperPreset === 'Arch D') paperDims = { w: 914.4, h: 609.6 };

    let vScale = 0.01; // 1:100 default
    if (scale === '1:50') vScale = 0.02;
    else if (scale === '1:200') vScale = 0.005;
    else if (scale === '1:20') vScale = 0.05;

    sheets.forEach((sheet, sIdx) => {
      const sheetNum = sheet.sheetNumber || `A-${101 + sIdx * 100}`;
      const sheetTitle = sheet.sheetTitle || 'DRAWING SHEET';
      const layoutKey = `layout_${sheetNum.toLowerCase().replace(/[^a-z0-9]/g, '_')}`;

      // Create Layout Sheet Configuration
      app.layouts[layoutKey] = {
        id: layoutKey,
        key: layoutKey,
        name: `${sheetNum} ${sheetTitle}`,
        paper: { w: paperDims.w, h: paperDims.h },
        preset: paperPreset,
        offsetX: 0,
        offsetY: 0,
        viewports: []
      };

      // Add Standard Architectural Title Block
      const tb = new TitleBlockEntity(new Vec2(0, 0), {
        paperSize: paperPreset,
        style: 'vertical_right',
        borderStyle: 'double',
        projectTitle: projectName,
        sheetTitle: sheetTitle,
        sheetNumber: sheetNum,
        scale: sheet.scale || scale,
        date: bookData.date || new Date().toISOString().slice(0, 10),
        firmName: 'ARCHITECTURAL CAD STUDIO'
      });
      tb.space = layoutKey;
      newEntities.push(tb);

      // Add Viewports or Schedules based on sheet contents
      const views = sheet.views || [];
      if (views.length === 1) {
        // Single Full-Sheet Viewport (e.g. A-101 Ground Floor Plan)
        const v = views[0];
        const origin = clusterOrigins[v.id] || new Vec2(0, 0);
        const b = insertDrawingIntoModel(v.drawing, origin, v.id);

        const vp = new ViewportEntity(new Vec2(25, 30), new Vec2(paperDims.w - 85, paperDims.h - 25), layoutKey);
        vp.viewCenter = new Vec2((b.minX + b.maxX) / 2, (b.minY + b.maxY) / 2);
        vp.viewScale = vScale;
        vp.titleName = v.name || sheetTitle;
        vp.titleScale = sheet.scale || scale;
        vp.space = layoutKey;
        newEntities.push(vp);

      } else if (views.length === 4) {
        // 4 Quad Viewports (e.g. A-201 Elevations: Front, Rear, Left, Right)
        const marginL = 25, marginR = paperDims.w - 85;
        const marginB = 25, marginT = paperDims.h - 25;
        const halfW = (marginR - marginL) / 2 - 8;
        const halfH = (marginT - marginB) / 2 - 8;

        const quadRects = [
          { p1: new Vec2(marginL, marginB + halfH + 12), p2: new Vec2(marginL + halfW, marginT) }, // Top-Left
          { p1: new Vec2(marginL + halfW + 12, marginB + halfH + 12), p2: new Vec2(marginR, marginT) }, // Top-Right
          { p1: new Vec2(marginL, marginB), p2: new Vec2(marginL + halfW, marginB + halfH) }, // Bottom-Left
          { p1: new Vec2(marginL + halfW + 12, marginB), p2: new Vec2(marginR, marginB + halfH) }  // Bottom-Right
        ];

        views.forEach((v, vIdx) => {
          const origin = clusterOrigins[v.id] || new Vec2(35000 + (vIdx % 2) * 35000, -Math.floor(vIdx / 2) * 25000);
          const b = insertDrawingIntoModel(v.drawing, origin, v.id);
          const rect = quadRects[vIdx] || quadRects[0];

          const vp = new ViewportEntity(rect.p1, rect.p2, layoutKey);
          vp.viewCenter = new Vec2((b.minX + b.maxX) / 2, (b.minY + b.maxY) / 2);
          vp.viewScale = vScale;
          vp.titleName = v.name || 'ELEVATION';
          vp.titleScale = sheet.scale || scale;
          vp.space = layoutKey;
          newEntities.push(vp);
        });

      } else if (views.length === 2) {
        // 2 Stacked Horizontal Viewports (e.g. A-301 Sections: Sec A-A, Sec B-B)
        const marginL = 25, marginR = paperDims.w - 85;
        const marginB = 25, marginT = paperDims.h - 25;
        const halfH = (marginT - marginB) / 2 - 8;

        const stackRects = [
          { p1: new Vec2(marginL, marginB + halfH + 12), p2: new Vec2(marginR, marginT) }, // Top
          { p1: new Vec2(marginL, marginB), p2: new Vec2(marginR, marginB + halfH) }  // Bottom
        ];

        views.forEach((v, vIdx) => {
          const origin = clusterOrigins[v.id] || new Vec2(0, -25000 * (vIdx + 1));
          const b = insertDrawingIntoModel(v.drawing, origin, v.id);
          const rect = stackRects[vIdx] || stackRects[0];

          const vp = new ViewportEntity(rect.p1, rect.p2, layoutKey);
          vp.viewCenter = new Vec2((b.minX + b.maxX) / 2, (b.minY + b.maxY) / 2);
          vp.viewScale = vScale;
          vp.titleName = v.name || 'BUILDING SECTION';
          vp.titleScale = sheet.scale || scale;
          vp.space = layoutKey;
          newEntities.push(vp);
        });

      } else if (sheet.schedules) {
        // Sheet A-601: Schedule Tables
        this._buildScheduleTablesOnSheet(newEntities, layoutKey, sheet.schedules, paperDims);
      }
    });

    // 4. Commit All Entities
    newEntities.forEach(ent => app.addEntity(ent));
    app.undoManager.push({ type: 'add_batch', entities: newEntities });
    app.updateEntityCount();

    // 5. Arrange Layouts & Switch to Layout Mode
    if (typeof app.arrangeLayoutsInGrid === 'function') {
      app.arrangeLayoutsInGrid(2, 20);
    }
    app.activePaperKey = Object.keys(app.layouts)[0] || 'layout_a101';
    if (typeof app.setWorkspaceMode === 'function') {
      app.setWorkspaceMode('layout');
    }

    if (typeof app.showToast === 'function') {
      app.showToast(`✓ Generated ${sheets.length}-Sheet Construction Blueprint Set (${projectName})!`, 'success');
    }
    app.render();

    return {
      success: true,
      sheetsCount: sheets.length,
      entitiesCount: newEntities.length,
      projectName: projectName
    };
  }

  /**
   * Generates CAD schedule tables and notes on Sheet A-601
   */
  _buildScheduleTablesOnSheet(entities, layoutKey, schedules, paperDims) {
    const marginL = 25;
    const marginR = paperDims.w - 85;
    const marginT = paperDims.h - 30;

    const doors = schedules.doors || [];
    const windows = schedules.windows || [];

    // 1. Door Schedule Table
    let curY = marginT;
    const dTableW = (marginR - marginL);
    const rowH = 6.5;

    // Header Title
    const dTitle = new TextEntity(new Vec2(marginL, curY), 'SCHEDULE OF DOORS', 4.0);
    dTitle.layer = 'A-ANNO-TEXT';
    dTitle.space = layoutKey;
    entities.push(dTitle);
    curY -= 8.0;

    // Column Widths
    const dCols = [
      { name: 'MARK', w: 20 },
      { name: 'QTY', w: 15 },
      { name: 'WIDTH', w: 25 },
      { name: 'HEIGHT', w: 25 },
      { name: 'TYPE', w: 75 },
      { name: 'MATERIAL', w: 65 },
      { name: 'REMARKS', w: dTableW - 225 }
    ];

    // Header Row Line & Text
    let colX = marginL;
    dCols.forEach(col => {
      const colText = new TextEntity(new Vec2(colX + 2, curY - 4.5), col.name, 2.4);
      colText.layer = 'A-ANNO-TEXT';
      colText.space = layoutKey;
      entities.push(colText);
      colX += col.w;
    });

    // Header border
    const dHdrBox = new RectangleEntity(new Vec2(marginL, curY), new Vec2(marginR, curY - rowH));
    dHdrBox.layer = 'S-SCHED';
    dHdrBox.space = layoutKey;
    entities.push(dHdrBox);
    curY -= rowH;

    // Data Rows
    doors.forEach(dr => {
      let cellX = marginL;
      const vals = [
        dr.tag || 'D1',
        String(dr.count || 1),
        `${dr.width || 900} mm`,
        `${dr.height || 2100} mm`,
        dr.type || 'Single Swing Door',
        dr.material || 'Timber / Hardwood',
        dr.remarks || 'Standard'
      ];

      dCols.forEach((col, cIdx) => {
        const valText = new TextEntity(new Vec2(cellX + 2, curY - 4.5), vals[cIdx] || '', 2.2);
        valText.layer = 'A-ANNO-TEXT';
        valText.space = layoutKey;
        entities.push(valText);
        cellX += col.w;
      });

      const rowBox = new RectangleEntity(new Vec2(marginL, curY), new Vec2(marginR, curY - rowH));
      rowBox.layer = 'S-SCHED';
      rowBox.space = layoutKey;
      entities.push(rowBox);
      curY -= rowH;
    });

    curY -= 12.0;

    // 2. Window Schedule Table
    const wTitle = new TextEntity(new Vec2(marginL, curY), 'SCHEDULE OF WINDOWS', 4.0);
    wTitle.layer = 'A-ANNO-TEXT';
    wTitle.space = layoutKey;
    entities.push(wTitle);
    curY -= 8.0;

    const wCols = [
      { name: 'MARK', w: 20 },
      { name: 'QTY', w: 15 },
      { name: 'WIDTH', w: 25 },
      { name: 'HEIGHT', w: 25 },
      { name: 'SILL HT', w: 25 },
      { name: 'TYPE', w: 65 },
      { name: 'GLAZING', w: 50 },
      { name: 'REMARKS', w: dTableW - 225 }
    ];

    let wColX = marginL;
    wCols.forEach(col => {
      const colText = new TextEntity(new Vec2(wColX + 2, curY - 4.5), col.name, 2.4);
      colText.layer = 'A-ANNO-TEXT';
      colText.space = layoutKey;
      entities.push(colText);
      wColX += col.w;
    });

    const wHdrBox = new RectangleEntity(new Vec2(marginL, curY), new Vec2(marginR, curY - rowH));
    wHdrBox.layer = 'S-SCHED';
    wHdrBox.space = layoutKey;
    entities.push(wHdrBox);
    curY -= rowH;

    windows.forEach(wr => {
      let cellX = marginL;
      const vals = [
        wr.tag || 'W1',
        String(wr.count || 1),
        `${wr.width || 1200} mm`,
        `${wr.height || 1200} mm`,
        `${wr.sill || 900} mm`,
        wr.type || 'Sliding Aluminum',
        wr.glazing || '6mm Tempered',
        wr.remarks || 'Standard'
      ];

      wCols.forEach((col, cIdx) => {
        const valText = new TextEntity(new Vec2(cellX + 2, curY - 4.5), vals[cIdx] || '', 2.2);
        valText.layer = 'A-ANNO-TEXT';
        valText.space = layoutKey;
        entities.push(valText);
        cellX += col.w;
      });

      const rowBox = new RectangleEntity(new Vec2(marginL, curY), new Vec2(marginR, curY - rowH));
      rowBox.layer = 'S-SCHED';
      rowBox.space = layoutKey;
      entities.push(rowBox);
      curY -= rowH;
    });

    // 3. General Architectural Notes Box
    curY -= 10.0;
    const notesBox = new RectangleEntity(new Vec2(marginL, curY), new Vec2(marginR, 25));
    notesBox.layer = 'S-SCHED';
    notesBox.space = layoutKey;
    entities.push(notesBox);

    const note1 = new TextEntity(new Vec2(marginL + 4, curY - 6), 'GENERAL CONSTRUCTION NOTES:', 2.8);
    note1.layer = 'A-ANNO-TEXT';
    note1.space = layoutKey;
    entities.push(note1);

    const note2 = new TextEntity(new Vec2(marginL + 4, curY - 12), '1. ALL DIMENSIONS ARE IN MILLIMETERS UNLESS SPECIFIED OTHERWISE.', 2.1);
    note2.layer = 'A-ANNO-TEXT'; note2.space = layoutKey; entities.push(note2);

    const note3 = new TextEntity(new Vec2(marginL + 4, curY - 17), '2. DO NOT SCALE DRAWINGS. USE ONLY FIGURED DIMENSIONS FOR CONSTRUCTION.', 2.1);
    note3.layer = 'A-ANNO-TEXT'; note3.space = layoutKey; entities.push(note3);

    const note4 = new TextEntity(new Vec2(marginL + 4, curY - 22), '3. VERIFY ALL FIELD CONDITIONS PRIOR TO FABRICATION OF DOORS AND WINDOWS.', 2.1);
    note4.layer = 'A-ANNO-TEXT'; note4.space = layoutKey; entities.push(note4);
  }
}
