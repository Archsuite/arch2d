/**
 * AutoCADExporter.js
 * Professional 1-way non-destructive AutoCAD (.dxf / .dwg) export pipeline.
 * Translates parametric architectural BIM entities into standard AutoCAD CAD primitives:
 * - Walls: Clean exploded individual LINEs with mitered L/T/X joints, opening cuts, jambs, and dead-end caps
 * - Wall Centerlines: Dedicated A-WALL-CNTR layer with CENTER linetype & 0.05mm lineweight
 * - Wall Poche / Hatches: Native AutoCAD HATCH on A-WALL-PATT (SOLID TrueColor or ANSI31 patterns)
 * - Dimensions: Native AutoCAD DIMENSION entities (aligned and linear) on A-ANNO-DIMS
 * - Text & Leaders: Native AutoCAD TEXT/MTEXT and LEADER with vector arrowheads on A-ANNO-NOTE / A-ANNO-LEDR
 * - Doors & Windows: Clean door leaf lines, swing arcs on A-DOOR-SWNG, glazing lines on A-GLAZ, and tags
 * - Symbols: Grid lines, room tags, columns, beams, stairs, section lines, and titleblocks
 * - Blocks: Standard AutoCAD BLOCKS definitions and INSERT references
 * 
 * STRICT ARCHITECTURAL RULE:
 * This module is strictly a 1-WAY GENERATOR. It takes a read-only snapshot of entities
 * and NEVER mutates the active drawing, this.entities, or the working .acp file.
 */

import { lineweightToDxf } from '../utils/lineweights.js';

export class AutoCADExporter {
  static LAYER_STANDARDS = {
    AIA: {
      wall: { name: 'A-WALL', color: 7, linetype: 'CONTINUOUS', lineweight: 35, desc: 'Wall - Full Height Interior & Exterior' },
      wallCenterline: { name: 'A-WALL-CNTR', color: 1, linetype: 'CENTER', lineweight: 5, desc: 'Wall - Centerlines' },
      wallPatt: { name: 'A-WALL-PATT', color: 8, linetype: 'CONTINUOUS', lineweight: 15, desc: 'Wall - Core Hatch / Poche' },
      door: { name: 'A-DOOR', color: 3, linetype: 'CONTINUOUS', lineweight: 25, desc: 'Doors' },
      doorSwing: { name: 'A-DOOR-SWNG', color: 8, linetype: 'CONTINUOUS', lineweight: 15, desc: 'Door - Swings' },
      window: { name: 'A-GLAZ', color: 4, linetype: 'CONTINUOUS', lineweight: 25, desc: 'Windows & Glazing' },
      dims: { name: 'A-ANNO-DIMS', color: 2, linetype: 'CONTINUOUS', lineweight: 18, desc: 'Dimensions' },
      text: { name: 'A-ANNO-NOTE', color: 7, linetype: 'CONTINUOUS', lineweight: 25, desc: 'Text & Notes' },
      leader: { name: 'A-ANNO-LEDR', color: 7, linetype: 'CONTINUOUS', lineweight: 25, desc: 'Leaders & Callouts' },
      tags: { name: 'A-ANNO-TAGS', color: 7, linetype: 'CONTINUOUS', lineweight: 18, desc: 'Door & Window Tags' },
      area: { name: 'A-AREA-TAGS', color: 7, linetype: 'CONTINUOUS', lineweight: 18, desc: 'Room & Area Tags' },
      grid: { name: 'S-GRID', color: 1, linetype: 'CENTER', lineweight: 18, desc: 'Structural Grid Lines' },
      cols: { name: 'S-COLS', color: 3, linetype: 'CONTINUOUS', lineweight: 35, desc: 'Structural Columns' },
      beam: { name: 'S-BEAM', color: 3, linetype: 'CONTINUOUS', lineweight: 35, desc: 'Structural Beams' },
      foot: { name: 'S-FOOT', color: 3, linetype: 'CONTINUOUS', lineweight: 35, desc: 'Structural Footings' },
      sect: { name: 'A-ANNO-SECT', color: 4, linetype: 'PHANTOM', lineweight: 35, desc: 'Section Cut Lines' },
      ttlb: { name: 'A-ANNO-TTLB', color: 7, linetype: 'CONTINUOUS', lineweight: 35, desc: 'Title Block & Border' }
    }
  };

  /**
   * Main entry point: Generates a complete, standard AutoCAD DXF file string
   * @param {Array} entities Array of drawing entities (read-only)
   * @param {Map|Object} layers Application layers
   * @param {Object} metadata Project metadata (blocks, layouts, units)
   * @param {Object} options Export options (explodeWalls, exportCenterline, exportPoche, wallMode)
   * @returns {string} Clean AutoCAD DXF content
   */
  static exportDrawing(entities = [], layers = new Map(), metadataOrOptions = {}, maybeOptions = {}) {
    let metadata = metadataOrOptions || {};
    let options = maybeOptions || {};
    if (metadataOrOptions && (metadataOrOptions.exportCenterline !== undefined || metadataOrOptions.exportPoche !== undefined || metadataOrOptions.explodeWalls !== undefined || metadataOrOptions.wallMode !== undefined || metadataOrOptions.explodeDimensions !== undefined)) {
      options = { ...metadataOrOptions, ...maybeOptions };
      metadata = {};
    }

    const std = AutoCADExporter.LAYER_STANDARDS.AIA;
    const exportCenterline = options.exportCenterline !== false;
    const exportPoche = options.exportPoche === true;
    const wallMode = options.wallMode || (options.asPolyline ? 'polyline' : 'lines'); // 'lines' = exploded single lines (Revit style), 'polyline' = closed boundary

    let handleCounter = 1;
    const nextHandle = () => (handleCounter++).toString(16).toUpperCase();

    const nl = '\r\n';
    let out = '';
    const pair = (code, val) => {
      out += `${String(code).padStart(3, ' ')}${nl}${val}${nl}`;
    };

    // Pre-allocate required system table and object handles
    const appidTableHandle = nextHandle();
    const acadAppidHandle = nextHandle();
    const dimstyleTableHandle = nextHandle();
    const standardDimstyleHandle = nextHandle();
    const ltypeTableHandle = nextHandle();
    const styleTableHandle = nextHandle();
    const standardStyleHandle = nextHandle();
    const vportTableHandle = nextHandle();
    const activeVportHandle = nextHandle();
    const viewTableHandle = nextHandle();
    const ucsTableHandle = nextHandle();
    const blockRecordTableHandle = nextHandle();
    const modelSpaceRecordHandle = nextHandle();
    const paperSpaceRecordHandle = nextHandle();
    const dimBlockRecordHandle = nextHandle();
    const layerTableHandle = nextHandle();
    const rootDictHandle = nextHandle();
    const layoutDictHandle = nextHandle();
    const modelLayoutHandle = nextHandle();
    const paperLayoutHandle = nextHandle();

    // =========================================================================
    // 1. HEADER SECTION
    // =========================================================================
    pair(0, 'SECTION');
    pair(2, 'HEADER');
    pair(9, '$ACADVER');
    pair(1, 'AC1015'); // AutoCAD 2000 format: universally compatible across AutoCAD 2000-2026
    pair(9, '$INSUNITS');
    pair(70, 4); // 4 = Millimeters
    pair(9, '$MEASUREMENT');
    pair(70, 1); // 1 = Metric ISO
    pair(9, '$LUNITS');
    pair(70, 2); // Decimal
    pair(9, '$LUPREC');
    pair(70, 2);
    pair(9, '$AUNITS');
    pair(70, 0); // Decimal degrees
    pair(9, '$AUPREC');
    pair(70, 2);
    pair(9, '$LTSCALE');
    pair(40, (metadata?.ltScale || 1.0).toString());
    pair(9, '$DIMSCALE');
    pair(40, (metadata?.dimScale || 1.0).toString());
    pair(9, '$TEXTSIZE');
    pair(40, '250.0');
    pair(9, '$CELTYPE');
    pair(6, 'ByLayer');
    pair(9, '$CLAYER');
    pair(8, '0');
    pair(9, '$CECOLOR');
    pair(62, '256');
    pair(9, '$HANDSEED');
    pair(5, 'FFFF');
    pair(0, 'ENDSEC');

    // =========================================================================
    // 2. CLASSES SECTION
    // =========================================================================
    pair(0, 'SECTION');
    pair(2, 'CLASSES');
    pair(0, 'ENDSEC');

    // =========================================================================
    // 3. TABLES SECTION
    // =========================================================================
    pair(0, 'SECTION');
    pair(2, 'TABLES');

    // --- VPORT TABLE ---
    pair(0, 'TABLE');
    pair(2, 'VPORT');
    pair(5, vportTableHandle);
    pair(330, '0');
    pair(100, 'AcDbSymbolTable');
    pair(70, 1);
    pair(0, 'VPORT');
    pair(5, activeVportHandle);
    pair(330, vportTableHandle);
    pair(100, 'AcDbSymbolTableRecord');
    pair(100, 'AcDbViewportTableRecord');
    pair(2, '*ACTIVE');
    pair(70, 0);
    pair(10, '0.0'); pair(20, '0.0');
    pair(11, '1.0'); pair(21, '1.0');
    pair(12, '0.0'); pair(22, '0.0');
    pair(13, '0.0'); pair(23, '0.0');
    pair(14, '10.0'); pair(24, '10.0');
    pair(15, '10.0'); pair(25, '10.0');
    pair(16, '0.0'); pair(26, '0.0'); pair(36, '1.0');
    pair(17, '0.0'); pair(27, '0.0'); pair(37, '0.0');
    pair(40, '1000.0');
    pair(41, '1.5');
    pair(42, '50.0');
    pair(43, '0.0'); pair(44, '0.0');
    pair(50, '0.0'); pair(51, '0.0');
    pair(71, 0); pair(72, 100); pair(73, 1); pair(74, 3);
    pair(75, 1); pair(76, 1); pair(77, 0); pair(78, 0);
    pair(281, 0); pair(65, 1);
    pair(110, '0.0'); pair(120, '0.0'); pair(130, '0.0');
    pair(111, '1.0'); pair(121, '0.0'); pair(131, '0.0');
    pair(112, '0.0'); pair(122, '1.0'); pair(132, '0.0');
    pair(79, 0); pair(146, '0.0');
    pair(0, 'ENDTAB');

    // --- LTYPE TABLE ---
    pair(0, 'TABLE');
    pair(2, 'LTYPE');
    pair(5, ltypeTableHandle);
    pair(330, '0');
    pair(100, 'AcDbSymbolTable');
    pair(70, 7);

    const writeLtype = (name, desc, totalLen, elements) => {
      pair(0, 'LTYPE');
      pair(5, nextHandle());
      pair(330, ltypeTableHandle);
      pair(100, 'AcDbSymbolTableRecord');
      pair(100, 'AcDbLinetypeTableRecord');
      pair(2, name);
      pair(70, 0);
      pair(3, desc);
      pair(72, 65); // Alignment code 'A'
      pair(73, elements.length);
      pair(40, Number(totalLen).toFixed(4));
      elements.forEach(len => {
        pair(49, Number(len).toFixed(4));
        pair(74, 0);
      });
    };

    writeLtype('ByBlock', '', 0, []);
    writeLtype('ByLayer', '', 0, []);
    writeLtype('CONTINUOUS', 'Solid line', 0, []);
    writeLtype('CENTER', 'Centerline ____ _ ____', 50.0, [30.0, -5.0, 10.0, -5.0]);
    writeLtype('DASHED', 'Dashed __ __ __', 20.0, [15.0, -5.0]);
    writeLtype('HIDDEN', 'Hidden _ _ _', 10.0, [6.0, -4.0]);
    writeLtype('PHANTOM', 'Phantom ___ _ _ ___', 60.0, [35.0, -5.0, 8.0, -5.0, 8.0, -5.0]);
    pair(0, 'ENDTAB');

    // --- LAYER TABLE ---
    const exportLayers = new Map();
    exportLayers.set('0', { name: '0', color: 7, linetype: 'CONTINUOUS', lineweight: -3 });
    for (const [k, ldef] of Object.entries(std)) {
      exportLayers.set(ldef.name, ldef);
    }

    const layerEntries = (layers instanceof Map) ? layers.entries() : Object.entries(layers || {});
    for (const [name, l] of layerEntries) {
      if (l && !exportLayers.has(name)) {
        exportLayers.set(name, {
          name,
          color: AutoCADExporter.resolveACI(l.color) || 7,
          linetype: (l.linetype || 'CONTINUOUS').toUpperCase(),
          lineweight: lineweightToDxf(l.lineweight)
        });
      }
    }

    pair(0, 'TABLE');
    pair(2, 'LAYER');
    pair(5, layerTableHandle);
    pair(330, '0');
    pair(100, 'AcDbSymbolTable');
    pair(70, exportLayers.size);

    for (const [, lay] of exportLayers.entries()) {
      pair(0, 'LAYER');
      pair(5, nextHandle());
      pair(330, layerTableHandle);
      pair(100, 'AcDbSymbolTableRecord');
      pair(100, 'AcDbLayerTableRecord');
      pair(2, lay.name);
      pair(70, 0);
      pair(62, lay.color || 7);
      let lt = (lay.linetype || 'CONTINUOUS').trim();
      if (lt.toLowerCase() === 'bylayer' || lt.toLowerCase() === 'solid' || !lt) lt = 'CONTINUOUS';
      else if (lt.toLowerCase() === 'byblock') lt = 'ByBlock';
      else lt = lt.toUpperCase();
      pair(6, lt);
      if (lay.name.toLowerCase() === 'defpoints') pair(290, 0);
      pair(370, lineweightToDxf(lay.lineweight));
      pair(390, '0');
    }
    pair(0, 'ENDTAB');

    // --- STYLE TABLE ---
    pair(0, 'TABLE');
    pair(2, 'STYLE');
    pair(5, styleTableHandle);
    pair(330, '0');
    pair(100, 'AcDbSymbolTable');
    pair(70, 1);
    pair(0, 'STYLE');
    pair(5, standardStyleHandle);
    pair(330, styleTableHandle);
    pair(100, 'AcDbSymbolTableRecord');
    pair(100, 'AcDbTextStyleTableRecord');
    pair(2, 'Standard');
    pair(70, 0);
    pair(40, '0.0');
    pair(41, '1.0');
    pair(50, '0.0');
    pair(71, 0);
    pair(42, '2.5');
    pair(3, 'txt');
    pair(4, '');
    pair(0, 'ENDTAB');

    // --- VIEW TABLE ---
    pair(0, 'TABLE');
    pair(2, 'VIEW');
    pair(5, viewTableHandle);
    pair(330, '0');
    pair(100, 'AcDbSymbolTable');
    pair(70, 0);
    pair(0, 'ENDTAB');

    // --- UCS TABLE ---
    pair(0, 'TABLE');
    pair(2, 'UCS');
    pair(5, ucsTableHandle);
    pair(330, '0');
    pair(100, 'AcDbSymbolTable');
    pair(70, 0);
    pair(0, 'ENDTAB');

    // --- APPID TABLE ---
    pair(0, 'TABLE');
    pair(2, 'APPID');
    pair(5, appidTableHandle);
    pair(330, '0');
    pair(100, 'AcDbSymbolTable');
    pair(70, 1);
    pair(0, 'APPID');
    pair(5, acadAppidHandle);
    pair(330, appidTableHandle);
    pair(100, 'AcDbSymbolTableRecord');
    pair(100, 'AcDbRegAppTableRecord');
    pair(2, 'ACAD');
    pair(70, 0);
    pair(0, 'ENDTAB');

    // --- DIMSTYLE TABLE ---
    pair(0, 'TABLE');
    pair(2, 'DIMSTYLE');
    pair(5, dimstyleTableHandle);
    pair(330, '0');
    pair(100, 'AcDbSymbolTable');
    pair(100, 'AcDbDimStyleTable');
    pair(70, 1);
    pair(0, 'DIMSTYLE');
    pair(105, standardDimstyleHandle);
    pair(330, dimstyleTableHandle);
    pair(100, 'AcDbSymbolTableRecord');
    pair(100, 'AcDbDimStyleTableRecord');
    pair(2, 'Standard');
    pair(70, 0);
    pair(3, ''); pair(4, ''); pair(5, ''); pair(6, ''); pair(7, '');
    pair(140, '2.5');
    pair(141, '2.5');
    pair(40, '1.0');
    pair(0, 'ENDTAB');

    // --- BLOCK_RECORD TABLE ---
    const blockRecordMap = {};
    if (metadata?.blocks) {
      for (const [blkName] of Object.entries(metadata.blocks)) {
        blockRecordMap[blkName] = nextHandle();
      }
    }

    pair(0, 'TABLE');
    pair(2, 'BLOCK_RECORD');
    pair(5, blockRecordTableHandle);
    pair(330, '0');
    pair(100, 'AcDbSymbolTable');
    pair(70, 3 + Object.keys(blockRecordMap).length);

    pair(0, 'BLOCK_RECORD');
    pair(5, modelSpaceRecordHandle);
    pair(330, blockRecordTableHandle);
    pair(100, 'AcDbSymbolTableRecord');
    pair(100, 'AcDbBlockTableRecord');
    pair(2, '*Model_Space');

    pair(0, 'BLOCK_RECORD');
    pair(5, paperSpaceRecordHandle);
    pair(330, blockRecordTableHandle);
    pair(100, 'AcDbSymbolTableRecord');
    pair(100, 'AcDbBlockTableRecord');
    pair(2, '*Paper_Space');

    pair(0, 'BLOCK_RECORD');
    pair(5, dimBlockRecordHandle);
    pair(330, blockRecordTableHandle);
    pair(100, 'AcDbSymbolTableRecord');
    pair(100, 'AcDbBlockTableRecord');
    pair(2, '*D0');

    if (metadata?.blocks) {
      for (const [blkName] of Object.entries(metadata.blocks)) {
        const brHandle = blockRecordMap[blkName];
        pair(0, 'BLOCK_RECORD');
        pair(5, brHandle);
        pair(330, blockRecordTableHandle);
        pair(100, 'AcDbSymbolTableRecord');
        pair(100, 'AcDbBlockTableRecord');
        pair(2, blkName);
      }
    }
    pair(0, 'ENDTAB');

    pair(0, 'ENDSEC'); // END TABLES

    // =========================================================================
    // 4. BLOCKS SECTION
    // =========================================================================
    pair(0, 'SECTION');
    pair(2, 'BLOCKS');

    // *Model_Space Block definition
    pair(0, 'BLOCK');
    pair(5, nextHandle());
    pair(330, modelSpaceRecordHandle);
    pair(100, 'AcDbEntity');
    pair(8, '0');
    pair(100, 'AcDbBlockBegin');
    pair(2, '*Model_Space');
    pair(70, 0);
    pair(10, '0.0'); pair(20, '0.0'); pair(30, '0.0');
    pair(3, '*Model_Space');
    pair(1, '');
    pair(0, 'ENDBLK');
    pair(5, nextHandle());
    pair(330, modelSpaceRecordHandle);
    pair(100, 'AcDbEntity');
    pair(8, '0');
    pair(100, 'AcDbBlockEnd');

    // *Paper_Space Block definition
    pair(0, 'BLOCK');
    pair(5, nextHandle());
    pair(330, paperSpaceRecordHandle);
    pair(100, 'AcDbEntity');
    pair(8, '0');
    pair(100, 'AcDbBlockBegin');
    pair(2, '*Paper_Space');
    pair(70, 0);
    pair(10, '0.0'); pair(20, '0.0'); pair(30, '0.0');
    pair(3, '*Paper_Space');
    pair(1, '');
    pair(0, 'ENDBLK');
    pair(5, nextHandle());
    pair(330, paperSpaceRecordHandle);
    pair(100, 'AcDbEntity');
    pair(8, '0');
    pair(100, 'AcDbBlockEnd');

    // *D0 Dimension Block definition
    pair(0, 'BLOCK');
    pair(5, nextHandle());
    pair(330, dimBlockRecordHandle);
    pair(100, 'AcDbEntity');
    pair(8, '0');
    pair(100, 'AcDbBlockBegin');
    pair(2, '*D0');
    pair(70, 1);
    pair(10, '0.0'); pair(20, '0.0'); pair(30, '0.0');
    pair(3, '*D0');
    pair(1, '');
    pair(0, 'ENDBLK');
    pair(5, nextHandle());
    pair(330, dimBlockRecordHandle);
    pair(100, 'AcDbEntity');
    pair(8, '0');
    pair(100, 'AcDbBlockEnd');

    // Custom Block definitions
    if (metadata?.blocks) {
      for (const [blkName, blkDef] of Object.entries(metadata.blocks)) {
        const brH = blockRecordMap[blkName] || modelSpaceRecordHandle;
        pair(0, 'BLOCK');
        pair(5, nextHandle());
        pair(330, brH);
        pair(100, 'AcDbEntity');
        pair(8, '0');
        pair(100, 'AcDbBlockBegin');
        pair(2, blkName);
        pair(70, 0);
        const bp = blkDef.basePoint || { x: 0, y: 0 };
        pair(10, (parseFloat(bp.x) || 0).toFixed(4));
        pair(20, (parseFloat(bp.y) || 0).toFixed(4));
        pair(30, '0.0');
        pair(3, blkName);
        pair(1, '');

        if (Array.isArray(blkDef.entities)) {
          blkDef.entities.forEach(be => {
            AutoCADExporter.exportGenericEntity(be, pair, nextHandle, brH, std);
          });
        }

        pair(0, 'ENDBLK');
        pair(5, nextHandle());
        pair(330, brH);
        pair(100, 'AcDbEntity');
        pair(8, '0');
        pair(100, 'AcDbBlockEnd');
      }
    }

    pair(0, 'ENDSEC'); // END BLOCKS

    // =========================================================================
    // 5. ENTITIES SECTION
    // =========================================================================
    pair(0, 'SECTION');
    pair(2, 'ENTITIES');

    // Separate walls and openings from general entities
    const walls = [];
    const openings = [];
    const otherEntities = [];

    (entities || []).forEach(ent => {
      if (!ent) return;
      if (ent.type === 'WALL' || ent.type === 'PARAMETRIC_WALL') {
        walls.push(ent);
      } else if (ent.type === 'OPENING' || ent.type === 'PARAMETRIC_OPENING' || ent.type === 'DOOR' || ent.type === 'WINDOW') {
        openings.push(ent);
      } else {
        otherEntities.push(ent);
      }
    });

    // --- A. Export Walls (Revit-Style Clean Exploded Lines, Centerlines & Opening Cuts) ---
    AutoCADExporter.exportWallsToDXF({
      walls,
      openings,
      std,
      pair,
      nextHandle,
      ownerHandle: modelSpaceRecordHandle,
      exportCenterline,
      exportPoche,
      wallMode
    });

    // --- B. Export Hosted Openings (Doors & Windows Linework, Swings, Glazing & Tags) ---
    openings.forEach(op => {
      AutoCADExporter.exportOpeningGeometry(op, walls, pair, nextHandle, modelSpaceRecordHandle, std);
    });

    // --- C. Export Standard Primitives & Annotations (Dims, Text, Leaders, Blocks, Symbols) ---
    otherEntities.forEach(e => {
      AutoCADExporter.exportGenericEntity(e, pair, nextHandle, modelSpaceRecordHandle, std, metadata, paperSpaceRecordHandle, options);
    });

    pair(0, 'ENDSEC'); // END ENTITIES

    // =========================================================================
    // 6. OBJECTS SECTION
    // =========================================================================
    pair(0, 'SECTION');
    pair(2, 'OBJECTS');

    pair(0, 'DICTIONARY');
    pair(5, rootDictHandle);
    pair(330, '0');
    pair(100, 'AcDbDictionary');
    pair(281, 1);
    pair(3, 'ACAD_LAYOUT');
    pair(350, layoutDictHandle);

    pair(0, 'DICTIONARY');
    pair(5, layoutDictHandle);
    pair(330, rootDictHandle);
    pair(100, 'AcDbDictionary');
    pair(281, 1);
    pair(3, 'Model');
    pair(350, modelLayoutHandle);
    pair(3, 'Layout 1');
    pair(350, paperLayoutHandle);

    // Model Layout Object
    pair(0, 'LAYOUT');
    pair(5, modelLayoutHandle);
    pair(100, 'AcDbPlotSettings');
    pair(100, 'AcDbLayout');
    pair(1, 'Model');
    pair(70, 1); // Active layout tab
    pair(71, 0); // Tab order 0
    pair(10, '0'); pair(20, '0');
    pair(11, '420'); pair(21, '297');
    pair(12, '0'); pair(22, '0'); pair(32, '0');
    pair(14, '0'); pair(24, '0'); pair(34, '0');
    pair(15, '0'); pair(25, '0'); pair(35, '0');
    pair(146, '0');
    pair(13, '0'); pair(23, '0'); pair(33, '0');
    pair(16, '1'); pair(26, '0'); pair(36, '0');
    pair(17, '0'); pair(27, '1'); pair(37, '0');
    pair(76, 0);
    pair(330, modelSpaceRecordHandle);
    pair(10, '0'); pair(20, '0');
    pair(11, '0'); pair(21, '0');
    pair(12, '0'); pair(22, '0');
    pair(14, '0'); pair(24, '0');
    pair(15, '0'); pair(25, '0');
    pair(146, '0'); pair(147, '0');

    // Layout 1 Object
    pair(0, 'LAYOUT');
    pair(5, paperLayoutHandle);
    pair(100, 'AcDbPlotSettings');
    pair(100, 'AcDbLayout');
    pair(1, 'Layout 1');
    pair(70, 0);
    pair(71, 1);
    pair(10, '0'); pair(20, '0');
    pair(11, '297'); pair(21, '210');
    pair(12, '0'); pair(22, '0'); pair(32, '0');
    pair(14, '0'); pair(24, '0'); pair(34, '0');
    pair(15, '0'); pair(25, '0'); pair(35, '0');
    pair(146, '0');
    pair(13, '0'); pair(23, '0'); pair(33, '0');
    pair(16, '1'); pair(26, '0'); pair(36, '0');
    pair(17, '0'); pair(27, '1'); pair(37, '0');
    pair(76, 0);
    pair(330, paperSpaceRecordHandle);
    pair(10, '0'); pair(20, '0');
    pair(11, '0'); pair(21, '0');
    pair(12, '0'); pair(22, '0');
    pair(14, '0'); pair(24, '0');
    pair(15, '0'); pair(25, '0');
    pair(146, '0'); pair(147, '0');

    pair(0, 'ENDSEC'); // END OBJECTS

    // =========================================================================
    // 7. EOF
    // =========================================================================
    pair(0, 'EOF');

    return out;
  }

  /**
   * Translates parametric walls into clean AutoCAD primitives:
   * Supports both exploded single LINEs (with mitered corners & suppressed joints) and clean LWPOLYLINEs.
   */
  static exportWallsToDXF({ walls, openings, std, pair, nextHandle, ownerHandle, exportCenterline, exportPoche, wallMode = 'lines' }) {
    if (!walls || walls.length === 0) return;

    // Separate arc walls from straight walls
    const arcWalls = [];
    const straightWalls = [];

    walls.forEach(w => {
      if (!w) return;
      if (w.isArc && w.center) {
        arcWalls.push(w);
      } else if (w.p1 && w.p2) {
        const dx = w.p2.x - w.p1.x;
        const dy = w.p2.y - w.p1.y;
        const len = Math.hypot(dx, dy);
        if (len >= 1.0) {
          straightWalls.push({
            ...w,
            p1: { x: Number(w.p1.x), y: Number(w.p1.y) },
            p2: { x: Number(w.p2.x), y: Number(w.p2.y) },
            thickness: parseFloat(w.thickness) || 200,
            len,
            ux: dx / len,
            uy: dy / len,
            nx: -dy / len,
            ny: dx / len,
            ht: (parseFloat(w.thickness) || 200) / 2
          });
        }
      }
    });

    // 1. Export Arc Walls
    arcWalls.forEach(wall => {
      AutoCADExporter.exportArcWall(wall, std, pair, nextHandle, ownerHandle, exportCenterline);
    });

    // 2. Export Straight Walls with Network Topology Solver
    straightWalls.forEach(wall => {
      AutoCADExporter.exportStraightWallNetwork({
        wall,
        allWalls: straightWalls,
        openings,
        std,
        pair,
        nextHandle,
        ownerHandle,
        exportCenterline,
        exportPoche,
        wallMode
      });
    });
  }

  /**
   * Network Topology Solver for Straight Walls:
   * Decomposes walls into clean segments, calculates mitered corners, cuts openings with jambs,
   * suppresses internal dividing lines at L/T/X joints, and outputs exploded LINEs or LWPOLYLINEs.
   */
  static exportStraightWallNetwork({ wall, allWalls, openings, std, pair, nextHandle, ownerHandle, exportCenterline, exportPoche, wallMode }) {
    const p1 = wall.p1;
    const p2 = wall.p2;
    const wallLen = wall.len;
    const ux = wall.ux;
    const uy = wall.uy;
    const nx = wall.nx;
    const ny = wall.ny;
    const ht = wall.ht;
    const wallLayer = wall.layer || std.wall.name;
    const wallColor = AutoCADExporter.resolveACI(wall.color) || 256;

    // A. Gather hosted openings along this wall
    const hostedOpenings = openings.filter(o => {
      if (!o) return false;
      if (o.wallId && (o.wallId === wall.id || String(o.wallId) === String(wall.id))) return true;
      if (o.wall && (o.wall.id === wall.id || String(o.wall.id) === String(wall.id))) return true;
      if (o.position) {
        const vx = o.position.x - p1.x;
        const vy = o.position.y - p1.y;
        const proj = vx * ux + vy * uy;
        const dist = Math.abs(vx * nx + vy * ny);
        return dist <= ht + 10 && proj >= -10 && proj <= wallLen + 10;
      }
      return false;
    });

    // B. Compute opening intervals along centerline
    const openingIntervals = [];
    hostedOpenings.forEach(op => {
      let opOffset = op.offset;
      let opWidth = op.width || 900;
      const ft = op.frameThickness !== undefined ? op.frameThickness : 50;

      if (opOffset === undefined && op.position) {
        const vx = op.position.x - p1.x;
        const vy = op.position.y - p1.y;
        opOffset = vx * ux + vy * uy;
      }
      if (opOffset === undefined) opOffset = wallLen / 2;

      const totalOpeningWidth = opWidth + (ft * 2);
      const start = Math.max(0, opOffset - totalOpeningWidth / 2);
      const end = Math.min(wallLen, opOffset + totalOpeningWidth / 2);

      if (end > start + 1.0) {
        openingIntervals.push({ start, end });
      }
    });

    // Sort and merge overlapping openings
    openingIntervals.sort((a, b) => a.start - b.start);
    const mergedOpenings = [];
    for (const inv of openingIntervals) {
      if (mergedOpenings.length === 0) {
        mergedOpenings.push(inv);
      } else {
        const last = mergedOpenings[mergedOpenings.length - 1];
        if (inv.start <= last.end + 1.0) {
          last.end = Math.max(last.end, inv.end);
        } else {
          mergedOpenings.push(inv);
        }
      }
    }

    // C. Gather junction nodes along this wall's centerline
    const nodes = [ { x: p1.x, y: p1.y, t: 0 }, { x: p2.x, y: p2.y, t: wallLen } ];

    allWalls.forEach(other => {
      if (other === wall || other.id === wall.id) return;

      // Check line-line intersection
      const cross = ux * other.uy - uy * other.ux;
      if (Math.abs(cross) > 1e-4) {
        const vx = other.p1.x - p1.x;
        const vy = other.p1.y - p1.y;
        const t1 = (vx * other.uy - vy * other.ux) / cross;
        const t2 = (vx * uy - vy * ux) / cross;

        if (t1 >= -5.0 && t1 <= wallLen + 5.0 && t2 >= -5.0 && t2 <= other.len + 5.0) {
          const clampedT = Math.max(0, Math.min(wallLen, t1));
          nodes.push({
            x: p1.x + ux * clampedT,
            y: p1.y + uy * clampedT,
            t: clampedT
          });
        }
      } else {
        // Collinear / parallel touching checks
        [other.p1, other.p2].forEach(pt => {
          const vx = pt.x - p1.x;
          const vy = pt.y - p1.y;
          const proj = vx * ux + vy * uy;
          const dist = Math.abs(vx * nx + vy * ny);
          if (dist <= ht + 5.0 && proj >= -5.0 && proj <= wallLen + 5.0) {
            const clampedT = Math.max(0, Math.min(wallLen, proj));
            nodes.push({
              x: p1.x + ux * clampedT,
              y: p1.y + uy * clampedT,
              t: clampedT
            });
          }
        });
      }
    });

    // Inject opening boundaries into nodes
    mergedOpenings.forEach(inv => {
      nodes.push({ x: p1.x + ux * inv.start, y: p1.y + uy * inv.start, t: inv.start, isOpeningStart: true });
      nodes.push({ x: p1.x + ux * inv.end, y: p1.y + uy * inv.end, t: inv.end, isOpeningEnd: true });
    });

    // Sort nodes along centerline and deduplicate
    nodes.sort((a, b) => a.t - b.t);
    const uniqueNodes = [];
    nodes.forEach(n => {
      if (uniqueNodes.length === 0 || Math.abs(n.t - uniqueNodes[uniqueNodes.length - 1].t) > 1.0) {
        uniqueNodes.push(n);
      }
    });

    // Helper: Checks if an endpoint connects to another wall
    const hasConnectionAt = (pt) => {
      const tol = Math.max(2.0, ht * 0.25);
      return allWalls.some(ow => {
        if (ow === wall || ow.id === wall.id) return false;
        const vx = pt.x - ow.p1.x;
        const vy = pt.y - ow.p1.y;
        const proj = vx * ow.ux + vy * ow.uy;
        const dist = Math.abs(vx * ow.nx + vy * ow.ny);
        return dist <= ow.ht + tol && proj >= -tol && proj <= ow.len + tol;
      });
    };

    // Helper: Computes true mitered / clean layer corners at a junction node
    const getTrueCorner = (pt, dir, off) => {
      const myNorm = { x: -dir.y, y: dir.x };
      const defaultPt = { x: pt.x + myNorm.x * off, y: pt.y + myNorm.y * off };

      // Find all wall branches meeting at pt
      const branches = [];
      const tol = Math.max(2.0, ht * 0.25);

      allWalls.forEach(ow => {
        const vx = pt.x - ow.p1.x;
        const vy = pt.y - ow.p1.y;
        const proj = vx * ow.ux + vy * ow.uy;
        const dist = Math.abs(vx * ow.nx + vy * ow.ny);

        if (dist <= ow.ht + tol && proj >= -tol && proj <= ow.len + tol) {
          const dP2 = Math.hypot(ow.p2.x - pt.x, ow.p2.y - pt.y);
          if (dP2 > 2.0) {
            branches.push({
              wall: ow,
              d: { x: (ow.p2.x - pt.x) / dP2, y: (ow.p2.y - pt.y) / dP2 },
              ht: ow.ht
            });
          }
          const dP1 = Math.hypot(ow.p1.x - pt.x, ow.p1.y - pt.y);
          if (dP1 > 2.0) {
            branches.push({
              wall: ow,
              d: { x: (ow.p1.x - pt.x) / dP1, y: (ow.p1.y - pt.y) / dP1 },
              ht: ow.ht
            });
          }
        }
      });

      if (!branches.some(b => b.wall === wall && Math.hypot(b.d.x - dir.x, b.d.y - dir.y) < 1e-3)) {
        branches.push({ wall, d: dir, ht });
      }

      // Line intersection helper
      const lineIntersect = (l1P, l1D, l2P, l2D, maxDist) => {
        const cr = l1D.x * l2D.y - l1D.y * l2D.x;
        if (Math.abs(cr) < 1e-4) return defaultPt;
        const t = ((l2P.x - l1P.x) * l2D.y - (l2P.y - l1P.y) * l2D.x) / cr;
        if (Math.abs(t) > maxDist) return defaultPt;
        return { x: l1P.x + l1D.x * t, y: l1P.y + l1D.y * t };
      };

      // 1. Through-wall priority: Collinear opposite branch exists
      const hasOpposite = branches.some(b => (b.d.x * dir.x + b.d.y * dir.y) < -0.99);
      if (hasOpposite) {
        return defaultPt;
      }

      // 2. Abutting wall meeting a through-wall
      const throughBranch = branches.find(b => branches.some(b2 => b !== b2 && (b.d.x * b2.d.x + b.d.y * b2.d.y) < -0.99));
      if (throughBranch) {
        const thNorm = { x: -throughBranch.d.y, y: throughBranch.d.x };
        const myDot = dir.x * thNorm.x + dir.y * thNorm.y;
        const sgn = Math.sign(myDot) || 1;
        const thFaceP = { x: pt.x + thNorm.x * (sgn * throughBranch.ht), y: pt.y + thNorm.y * (sgn * throughBranch.ht) };
        return lineIntersect(defaultPt, dir, thFaceP, throughBranch.d, Math.max(wall.thickness, throughBranch.ht * 2) * 2.5);
      }

      // 3. L-Corner Miter (2 branches)
      if (branches.length >= 2) {
        branches.forEach(b => { b.ang = Math.atan2(b.d.y, b.d.x); });
        branches.sort((a, b) => a.ang - b.ang);
        const myIdx = branches.findIndex(b => b.wall === wall && Math.hypot(b.d.x - dir.x, b.d.y - dir.y) < 1e-3);
        if (myIdx !== -1) {
          const nextB = branches[(myIdx + 1) % branches.length];
          const prevB = branches[(myIdx - 1 + branches.length) % branches.length];
          const adj = (off >= 0) ? nextB : prevB;
          if (adj && adj !== branches[myIdx]) {
            const adjNorm = { x: -adj.d.y, y: adj.d.x };
            const adjOff = (off >= 0) ? -adj.ht : adj.ht;
            const adjLineP = { x: pt.x + adjNorm.x * adjOff, y: pt.y + adjNorm.y * adjOff };
            return lineIntersect(defaultPt, dir, adjLineP, adj.d, Math.max(wall.thickness, adj.ht * 2) * 2.5);
          }
        }
      }

      return defaultPt;
    };

    // D. Iterate segments between adjacent nodes
    for (let i = 0; i < uniqueNodes.length - 1; i++) {
      const n1 = uniqueNodes[i];
      const n2 = uniqueNodes[i + 1];
      const segLen = n2.t - n1.t;
      if (segLen < 1.0) continue;

      const midT = (n1.t + n2.t) / 2;
      const isOpeningPassage = mergedOpenings.some(inv => midT > inv.start + 0.5 && midT < inv.end - 0.5);

      if (isOpeningPassage) {
        // Opening Cut: Do not emit wall face lines. Clean open passage!
        continue;
      }

      // Solid Wall Segment
      const dir1 = { x: ux, y: uy };
      const dir2 = { x: -ux, y: -uy };

      const c1L = getTrueCorner(n1, dir1, ht);
      const c1R = getTrueCorner(n1, dir1, -ht);
      const c2L = getTrueCorner(n2, dir2, -ht);
      const c2R = getTrueCorner(n2, dir2, ht);

      // Check if end caps should be drawn
      const isStartOpeningBound = mergedOpenings.some(inv => Math.abs(n1.t - inv.end) < 2.0);
      const isEndOpeningBound = mergedOpenings.some(inv => Math.abs(n2.t - inv.start) < 2.0);

      const isWallStart = n1.t <= 2.0;
      const isWallEnd = n2.t >= wallLen - 2.0;

      const drawStartCap = isStartOpeningBound || (isWallStart && !hasConnectionAt(n1));
      const drawEndCap = isEndOpeningBound || (isWallEnd && !hasConnectionAt(n2));

      // Output Option: Exploded Single Lines (Revit / Chief Architect style)
      if (wallMode === 'lines') {
        // 1. Left Face Line
        AutoCADExporter.writeLine({ pair, nextHandle, ownerHandle, p1: c1L, p2: c2L, layer: wallLayer, color: wallColor, lineweight: std.wall.lineweight });
        // 2. Right Face Line
        AutoCADExporter.writeLine({ pair, nextHandle, ownerHandle, p1: c1R, p2: c2R, layer: wallLayer, color: wallColor, lineweight: std.wall.lineweight });

        // 3. Start Cap / Jamb Line (drawn only if open end or opening jamb; suppressed at joints)
        if (drawStartCap) {
          AutoCADExporter.writeLine({ pair, nextHandle, ownerHandle, p1: c1L, p2: c1R, layer: wallLayer, color: wallColor, lineweight: std.wall.lineweight });
        }

        // 4. End Cap / Jamb Line (drawn only if open end or opening jamb; suppressed at joints)
        if (drawEndCap) {
          AutoCADExporter.writeLine({ pair, nextHandle, ownerHandle, p1: c2L, p2: c2R, layer: wallLayer, color: wallColor, lineweight: std.wall.lineweight });
        }
      } else {
        // Output Option: Closed Boundary LWPOLYLINE
        const polyPts = [c1L, c2L, c2R, c1R];
        AutoCADExporter.writeLWPolyline({
          pair,
          nextHandle,
          ownerHandle,
          points: polyPts,
          closed: true,
          layer: wallLayer,
          color: wallColor,
          lineweight: std.wall.lineweight
        });
      }

      // 5. Centerline (A-WALL-CNTR with CENTER linetype)
      if (exportCenterline) {
        AutoCADExporter.writeLine({
          pair,
          nextHandle,
          ownerHandle,
          p1: { x: n1.x, y: n1.y },
          p2: { x: n2.x, y: n2.y },
          layer: std.wallCenterline.name,
          color: std.wallCenterline.color,
          linetype: std.wallCenterline.linetype,
          lineweight: std.wallCenterline.lineweight
        });
      }

      // 6. Wall Poche / Hatch (A-WALL-PATT)
      if (exportPoche || wall.filled || (wall.fillColor && wall.fillColor !== 'none') || wall.pattern) {
        const polyPts = [c1L, c2L, c2R, c1R];
        const pat = String(wall.pattern || wall.fillPattern || '').toLowerCase();
        let patName = 'SOLID';
        if (pat === 'ansi31' || pat === 'diagonal') patName = 'ANSI31';
        else if (pat === 'ansi37' || pat === 'cross') patName = 'ANSI37';
        else if (pat === 'brick' || pat === 'ar-b816') patName = 'AR-B816';
        else if (pat === 'concrete' || pat === 'ar-conc') patName = 'AR-CONC';
        else if (pat === 'earth') patName = 'EARTH';

        if (patName === 'SOLID') {
          AutoCADExporter.writeSolidHatch({
            pair,
            nextHandle,
            ownerHandle,
            points: polyPts,
            layer: std.wallPatt.name,
            color: std.wallPatt.color
          });
        } else {
          AutoCADExporter.writePatternHatch({
            pair,
            nextHandle,
            ownerHandle,
            points: polyPts,
            patternName: patName,
            scale: parseFloat(wall.hatchScale) || 20.0,
            angle: parseFloat(wall.hatchAngle) || 45.0,
            layer: std.wallPatt.name,
            color: std.wallPatt.color
          });
        }
      }
    }
  }

  /**
   * Exports an arc wall to AutoCAD as outer/inner concentric ARCs with radial end-caps
   */
  static exportArcWall(wall, std, pair, nextHandle, ownerHandle, exportCenterline) {
    const c = wall.center;
    const r = wall.radius || 1000;
    const thickness = wall.thickness || 200;
    const ht = thickness / 2;

    const sa = (wall.startAngle * 180 / Math.PI) % 360;
    const ea = (wall.endAngle * 180 / Math.PI) % 360;

    // Outer Arc
    AutoCADExporter.writeArc({
      pair,
      nextHandle,
      ownerHandle,
      center: c,
      radius: r + ht,
      startAngle: sa,
      endAngle: ea,
      layer: std.wall.name,
      color: 256,
      lineweight: std.wall.lineweight
    });

    // Inner Arc
    AutoCADExporter.writeArc({
      pair,
      nextHandle,
      ownerHandle,
      center: c,
      radius: Math.max(1, r - ht),
      startAngle: sa,
      endAngle: ea,
      layer: std.wall.name,
      color: 256,
      lineweight: std.wall.lineweight
    });

    // Radial End-Caps
    const a1 = wall.startAngle;
    const a2 = wall.endAngle;
    const p1Outer = { x: c.x + (r + ht) * Math.cos(a1), y: c.y + (r + ht) * Math.sin(a1) };
    const p1Inner = { x: c.x + (r - ht) * Math.cos(a1), y: c.y + (r - ht) * Math.sin(a1) };
    const p2Outer = { x: c.x + (r + ht) * Math.cos(a2), y: c.y + (r + ht) * Math.sin(a2) };
    const p2Inner = { x: c.x + (r - ht) * Math.cos(a2), y: c.y + (r - ht) * Math.sin(a2) };

    AutoCADExporter.writeLine({ pair, nextHandle, ownerHandle, p1: p1Inner, p2: p1Outer, layer: std.wall.name, color: 256, lineweight: std.wall.lineweight });
    AutoCADExporter.writeLine({ pair, nextHandle, ownerHandle, p1: p2Inner, p2: p2Outer, layer: std.wall.name, color: 256, lineweight: std.wall.lineweight });

    // Arc Centerline
    if (exportCenterline) {
      AutoCADExporter.writeArc({
        pair,
        nextHandle,
        ownerHandle,
        center: c,
        radius: r,
        startAngle: sa,
        endAngle: ea,
        layer: std.wallCenterline.name,
        color: std.wallCenterline.color,
        linetype: std.wallCenterline.linetype,
        lineweight: std.wallCenterline.lineweight
      });
    }
  }

  /**
   * Exports hosted doors and windows into standard AutoCAD linework and tags
   */
  static exportOpeningGeometry(op, walls, pair, nextHandle, ownerHandle, std) {
    if (!op) return;
    const isDoor = (op.openingType === 'door' || op.type === 'DOOR' || op.kind === 'door' || op.kind === 'pocket' || op.kind === 'opening');
    let pos = op.position || { x: 0, y: 0 };
    let width = parseFloat(op.width) || 900;
    let rot = parseFloat(op.rotation) || 0;

    if (op.wallId) {
      const wall = walls.find(w => w && (w.id === op.wallId || String(w.id) === String(op.wallId)));
      if (wall && wall.p1 && wall.p2) {
        const dx = wall.p2.x - wall.p1.x;
        const dy = wall.p2.y - wall.p1.y;
        const len = Math.hypot(dx, dy);
        if (len > 1e-3) {
          const off = parseFloat(op.offset) || len / 2;
          pos = { x: wall.p1.x + (dx / len) * off, y: wall.p1.y + (dy / len) * off };
          rot = Math.atan2(dy, dx);
        }
      }
    }

    const cos = Math.cos(rot);
    const sin = Math.sin(rot);

    if (isDoor) {
      const layer = (op.layer && op.layer !== '0') ? op.layer : std.door.name;
      const j1 = { x: pos.x - (width / 2) * cos, y: pos.y - (width / 2) * sin };
      const j2 = { x: pos.x + (width / 2) * cos, y: pos.y + (width / 2) * sin };

      const isFlipY = !!(op.flipY || op.flip);
      const isFlipX = !!op.flipX;
      // In World space (positive Y up):
      // Wall normal (to the left of wall vector): (-sin, cos).
      // flipM = isFlipY ? 1 : -1 (swings into room along -normal by default)
      const swingSign = isFlipY ? 1 : -1;
      const sx = -sin * swingSign;
      const sy = cos * swingSign;

      const dType = op.doorType || 'single';

      const make90Arc = (center, pA, pB) => {
        let aA = (Math.atan2(pA.y - center.y, pA.x - center.x) * 180 / Math.PI + 360) % 360;
        let aB = (Math.atan2(pB.y - center.y, pB.x - center.x) * 180 / Math.PI + 360) % 360;
        const ccwDiff = (aB - aA + 360) % 360;
        return ccwDiff <= 180 ? { startAngle: aA, endAngle: aB } : { startAngle: aB, endAngle: aA };
      };

      if (dType === 'double' || dType === 'french') {
        const halfW = width / 2;
        // Left Leaf
        const leaf1End = { x: j1.x + sx * halfW, y: j1.y + sy * halfW };
        AutoCADExporter.writeLine({ pair, nextHandle, ownerHandle, p1: j1, p2: leaf1End, layer, color: std.door.color, lineweight: std.door.lineweight });
        const arcL = make90Arc(j1, pos, leaf1End);
        AutoCADExporter.writeArc({
          pair, nextHandle, ownerHandle, center: j1, radius: halfW,
          startAngle: arcL.startAngle, endAngle: arcL.endAngle,
          layer: std.doorSwing.name, color: std.doorSwing.color, lineweight: std.doorSwing.lineweight
        });

        // Right Leaf
        const leaf2End = { x: j2.x + sx * halfW, y: j2.y + sy * halfW };
        AutoCADExporter.writeLine({ pair, nextHandle, ownerHandle, p1: j2, p2: leaf2End, layer, color: std.door.color, lineweight: std.door.lineweight });
        const arcR = make90Arc(j2, pos, leaf2End);
        AutoCADExporter.writeArc({
          pair, nextHandle, ownerHandle, center: j2, radius: halfW,
          startAngle: arcR.startAngle, endAngle: arcR.endAngle,
          layer: std.doorSwing.name, color: std.doorSwing.color, lineweight: std.doorSwing.lineweight
        });
      } else {
        // Single swing door
        const hinge = isFlipX ? j2 : j1;
        const leafEnd = { x: hinge.x + sx * width, y: hinge.y + sy * width };
        AutoCADExporter.writeLine({ pair, nextHandle, ownerHandle, p1: hinge, p2: leafEnd, layer, color: std.door.color, lineweight: std.door.lineweight });
        const arcS = make90Arc(hinge, pos, leafEnd);
        AutoCADExporter.writeArc({
          pair, nextHandle, ownerHandle, center: hinge, radius: width,
          startAngle: arcS.startAngle, endAngle: arcS.endAngle,
          layer: std.doorSwing.name, color: std.doorSwing.color, lineweight: std.doorSwing.lineweight
        });
      }

      // Door Tag
      if (op.tag || op.mark || op.tagLabel) {
        const tagText = String(op.tag || op.mark || op.tagLabel);
        const tagPos = { x: pos.x + sx * (width * 0.35), y: pos.y + sy * (width * 0.35) };
        AutoCADExporter.writeCircle({ pair, nextHandle, ownerHandle, center: tagPos, radius: 150, layer: std.tags.name, color: 7, lineweight: 18 });
        AutoCADExporter.writeText({ pair, nextHandle, ownerHandle, position: tagPos, text: tagText, height: 120, layer: std.tags.name, color: 7 });
      }
    } else {
      // Window: Glazing line & frame
      const layer = (op.layer && op.layer !== '0') ? op.layer : std.window.name;
      const w1 = { x: pos.x - (width / 2) * cos, y: pos.y - (width / 2) * sin };
      const w2 = { x: pos.x + (width / 2) * cos, y: pos.y + (width / 2) * sin };
      AutoCADExporter.writeLine({ pair, nextHandle, ownerHandle, p1: w1, p2: w2, layer, color: std.window.color, lineweight: std.window.lineweight });

      const off = 25;
      const nx = -sin * off, ny = cos * off;
      AutoCADExporter.writeLine({ pair, nextHandle, ownerHandle, p1: { x: w1.x + nx, y: w1.y + ny }, p2: { x: w2.x + nx, y: w2.y + ny }, layer, color: std.window.color, lineweight: 18 });
      AutoCADExporter.writeLine({ pair, nextHandle, ownerHandle, p1: { x: w1.x - nx, y: w1.y - ny }, p2: { x: w2.x - nx, y: w2.y - ny }, layer, color: std.window.color, lineweight: 18 });

      // Window Tag
      if (op.tag || op.mark || op.tagLabel) {
        const tagText = String(op.tag || op.mark || op.tagLabel);
        const rad = 150;
        const dPts = [
          { x: pos.x, y: pos.y + rad },
          { x: pos.x + rad, y: pos.y },
          { x: pos.x, y: pos.y - rad },
          { x: pos.x - rad, y: pos.y }
        ];
        AutoCADExporter.writeLWPolyline({ pair, nextHandle, ownerHandle, points: dPts, closed: true, layer: std.tags.name, color: 7, lineweight: 18 });
        AutoCADExporter.writeText({ pair, nextHandle, ownerHandle, position: pos, text: tagText, height: 120, layer: std.tags.name, color: 7 });
      }
    }
  }

  /**
   * Translates standard 2D primitives, dimensions, text, leaders, blocks, and symbols
   */
  static exportGenericEntity(e, pair, nextHandle, defaultOwnerHandle, std, metadata = {}, paperSpaceRecordHandle = null, options = {}) {
    if (!e || e.visible === false) return;

    const isPaperSpace = (e.space && e.space !== 'model');
    const layoutName = isPaperSpace ? ((metadata?.layouts && metadata.layouts[e.space]?.name) || 'Layout 1') : '';
    const ownerHandle = isPaperSpace ? (paperSpaceRecordHandle || defaultOwnerHandle) : defaultOwnerHandle;

    const layer = e.layer || '0';
    const color = AutoCADExporter.resolveACI(e.color);
    let linetype = (e.linetype || 'ByLayer').toUpperCase();
    const lineweight = lineweightToDxf(e.lineweight);

    switch (e.type) {
      case 'LINE': {
        if (!e.p1 || !e.p2) return;
        AutoCADExporter.writeLine({ pair, nextHandle, ownerHandle, p1: e.p1, p2: e.p2, layer, color, linetype, lineweight, isPaperSpace, layoutName });
        break;
      }
      case 'CIRCLE': {
        if (!e.center || !e.radius) return;
        AutoCADExporter.writeCircle({ pair, nextHandle, ownerHandle, center: e.center, radius: e.radius, layer, color, linetype, lineweight, isPaperSpace, layoutName });
        break;
      }
      case 'ARC': {
        if (!e.center || !e.radius) return;
        const sa = (e.startAngle * 180 / Math.PI) % 360;
        const ea = (e.endAngle * 180 / Math.PI) % 360;
        AutoCADExporter.writeArc({ pair, nextHandle, ownerHandle, center: e.center, radius: e.radius, startAngle: sa, endAngle: ea, layer, color, linetype, lineweight, isPaperSpace, layoutName });
        break;
      }
      case 'LWPOLYLINE':
      case 'POLYLINE':
      case 'RECTANGLE':
      case 'POLYGON': {
        const pts = e.points || (typeof e.getPoints === 'function' ? e.getPoints() : null) || (e.corners ? e.corners() : null);
        if (Array.isArray(pts) && pts.length >= 2) {
          AutoCADExporter.writeLWPolyline({ pair, nextHandle, ownerHandle, points: pts, closed: (e.closed !== undefined ? !!e.closed : (e.type === 'RECTANGLE' || e.type === 'POLYGON')), layer, color, linetype, lineweight, isPaperSpace, layoutName });
        }
        break;
      }
      case 'TEXT':
      case 'MTEXT': {
        const pos = e.position || e.p1 || { x: 0, y: 0 };
        const textStr = String(e.text || e.textString || '');
        if (!textStr) return;
        const height = parseFloat(e.height || e.textHeight || 250) || 250;
        const rot = parseFloat(e.rotation || 0) * (180 / Math.PI);
        AutoCADExporter.writeText({ pair, nextHandle, ownerHandle, position: pos, text: textStr, height, rotation: rot, layer, color, isPaperSpace, layoutName });
        break;
      }
      case 'DIMENSION': {
        AutoCADExporter.writeDimension({ pair, nextHandle, ownerHandle, dim: e, std, isPaperSpace, layoutName, options });
        break;
      }
      case 'LEADER': {
        AutoCADExporter.writeLeader({ pair, nextHandle, ownerHandle, leader: e, std, isPaperSpace, layoutName });
        break;
      }
      case 'INSERT': {
        AutoCADExporter.writeInsert({ pair, nextHandle, ownerHandle, insert: e, isPaperSpace, layoutName });
        break;
      }
      case 'GRIDLINE': {
        AutoCADExporter.writeGridline({ pair, nextHandle, ownerHandle, grid: e, std, isPaperSpace, layoutName });
        break;
      }
      case 'FLOOR':
      case 'HATCH': {
        const pts = e.points || e.boundaryPoints || (e.boundary && Array.isArray(e.boundary) ? e.boundary : null) || (typeof e.getPoints === 'function' ? e.getPoints() : null);
        if (Array.isArray(pts) && pts.length >= 3) {
          const floorLayer = (e.layer && e.layer !== '0') ? e.layer : 'A-FLOR-PATT';
          const floorColor = AutoCADExporter.resolveACI(e.color) || 8;

          // 1. Boundary Polyline
          AutoCADExporter.writeLWPolyline({
            pair, nextHandle, ownerHandle, points: pts, closed: true,
            layer: floorLayer, color: floorColor, lineweight: 15, isPaperSpace, layoutName
          });

          // 2. Native AutoCAD HATCH Entity
          const patScale = parseFloat(e.tileHeight || e.scale || 150) || 150;
          const patAngle = parseFloat(e.angle || 0) || 0;
          AutoCADExporter.writePatternHatch({
            pair, nextHandle, ownerHandle, points: pts,
            patternName: 'ANSI31', scale: patScale, angle: patAngle,
            layer: floorLayer, color: floorColor, isPaperSpace, layoutName
          });
        }
        break;
      }
      case 'ROOM_TAG':
      case 'ROOM':
      case 'TAG': {
        AutoCADExporter.writeRoomTag({ pair, nextHandle, ownerHandle, tag: e, std, isPaperSpace, layoutName });
        break;
      }
      case 'TITLEBLOCK': {
        AutoCADExporter.writeTitleblock({ pair, nextHandle, ownerHandle, tb: e, std, isPaperSpace, layoutName });
        break;
      }
      case 'COLUMN': {
        AutoCADExporter.writeColumn({ pair, nextHandle, ownerHandle, col: e, std, isPaperSpace, layoutName });
        break;
      }
      case 'BEAM':
      case 'FOOTING': {
        const pts = e.points || (e.p1 && e.p2 ? [e.p1, { x: e.p2.x, y: e.p1.y }, e.p2, { x: e.p1.x, y: e.p2.y }] : []);
        if (pts.length >= 2) {
          const lName = (e.type === 'BEAM') ? std.beam.name : std.foot.name;
          AutoCADExporter.writeLWPolyline({ pair, nextHandle, ownerHandle, points: pts, closed: true, layer: lName, color: std.beam.color, lineweight: std.beam.lineweight, isPaperSpace, layoutName });
        }
        break;
      }
      case 'STAIR': {
        const pts = e.points || (e.p1 && e.p2 ? [e.p1, { x: e.p2.x, y: e.p1.y }, e.p2, { x: e.p1.x, y: e.p2.y }] : []);
        if (pts.length >= 4) {
          AutoCADExporter.writeLWPolyline({ pair, nextHandle, ownerHandle, points: pts, closed: true, layer: 'A-FLOR-STRS', color: 7, lineweight: 35, isPaperSpace, layoutName });
          const treads = parseInt(e.treads) || 12;
          for (let t = 1; t < treads; t++) {
            const frac = t / treads;
            const t1 = { x: pts[0].x + (pts[3].x - pts[0].x) * frac, y: pts[0].y + (pts[3].y - pts[0].y) * frac };
            const t2 = { x: pts[1].x + (pts[2].x - pts[1].x) * frac, y: pts[1].y + (pts[2].y - pts[1].y) * frac };
            AutoCADExporter.writeLine({ pair, nextHandle, ownerHandle, p1: t1, p2: t2, layer: 'A-FLOR-STRS', color: 8, lineweight: 18, isPaperSpace, layoutName });
          }
        }
        break;
      }
      case 'SECTION_LINE': {
        if (e.p1 && e.p2) {
          AutoCADExporter.writeLine({ pair, nextHandle, ownerHandle, p1: e.p1, p2: e.p2, layer: std.sect.name, color: std.sect.color, linetype: 'PHANTOM', lineweight: std.sect.lineweight, isPaperSpace, layoutName });
          AutoCADExporter.writeCircle({ pair, nextHandle, ownerHandle, center: e.p1, radius: 200, layer: std.sect.name, color: std.sect.color, isPaperSpace, layoutName });
          AutoCADExporter.writeCircle({ pair, nextHandle, ownerHandle, center: e.p2, radius: 200, layer: std.sect.name, color: std.sect.color, isPaperSpace, layoutName });
          const tag = e.sectionLetter || e.tag || 'A';
          AutoCADExporter.writeText({ pair, nextHandle, ownerHandle, position: e.p1, text: tag, height: 160, layer: std.sect.name, color: 7, isPaperSpace, layoutName });
          AutoCADExporter.writeText({ pair, nextHandle, ownerHandle, position: e.p2, text: tag, height: 160, layer: std.sect.name, color: 7, isPaperSpace, layoutName });
        }
        break;
      }
      case 'VIEWPORT': {
        const p1 = e.p1 || { x: 0, y: 0 };
        const p2 = e.p2 || { x: 100, y: 100 };
        const cx = ((p1.x + p2.x) / 2).toFixed(4);
        const cy = ((p1.y + p2.y) / 2).toFixed(4);
        const width = Math.abs(p2.x - p1.x).toFixed(4);
        const height = Math.abs(p2.y - p1.y).toFixed(4);
        const vc = e.viewCenter || { x: 0, y: 0 };

        pair(0, 'VIEWPORT');
        pair(5, nextHandle());
        if (ownerHandle) pair(330, ownerHandle);
        pair(100, 'AcDbEntity');
        pair(67, 1);
        pair(410, layoutName || 'Layout 1');
        pair(8, e.layer || '0');
        pair(100, 'AcDbViewport');
        pair(10, cx); pair(20, cy); pair(30, '0.0');
        pair(40, width);
        pair(41, height);
        pair(12, (parseFloat(vc.x) || 0).toFixed(4));
        pair(22, (parseFloat(vc.y) || 0).toFixed(4));
        pair(45, (parseFloat(e.viewScale) || 1).toFixed(4));
        pair(68, 1);
        pair(69, 2);
        break;
      }
      default:
        break;
    }
  }

  // =========================================================================
  // NATIVE AUTOCAD ENTITY WRITERS (DIMENSION, LEADER, INSERT, HATCH, ETC.)
  // =========================================================================

  static writeDimension({ pair, nextHandle, ownerHandle, dim, std, isPaperSpace = false, layoutName = '', options = {} }) {
    if (!dim.p1 || !dim.p2) return;
    const p1 = dim.p1;
    const p2 = dim.p2;
    const off = parseFloat(dim.offset) || 200;
    const dx = p2.x - p1.x;
    const dy = p2.y - p1.y;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len, ny = dx / len;

    let dimLineX = (p1.x + p2.x) / 2 + nx * off;
    let dimLineY = (p1.y + p2.y) / 2 + ny * off;
    let dimP1, dimP2, measuredLen;

    if (dim.orientation === 'vertical') {
      dimLineX = p1.x + off;
      dimLineY = (p1.y + p2.y) / 2;
      dimP1 = { x: p1.x + off, y: p1.y };
      dimP2 = { x: p1.x + off, y: p2.y };
      measuredLen = Math.abs(p2.y - p1.y);
    } else if (dim.orientation === 'horizontal') {
      dimLineX = (p1.x + p2.x) / 2;
      dimLineY = p1.y + off;
      dimP1 = { x: p1.x, y: p1.y + off };
      dimP2 = { x: p2.x, y: p1.y + off };
      measuredLen = Math.abs(p2.x - p1.x);
    } else {
      dimP1 = { x: p1.x + nx * off, y: p1.y + ny * off };
      dimP2 = { x: p2.x + nx * off, y: p2.y + ny * off };
      measuredLen = len;
    }

    const isAligned = (dim.dimType === 'aligned' || dim.orientation === 'aligned');
    const layer = (dim.layer && dim.layer !== '0') ? dim.layer : std.dims.name;
    const color = AutoCADExporter.resolveACI(dim.color) || std.dims.color;
    const lineweight = std.dims.lineweight;

    let textVal = '';
    if (dim.text) {
      textVal = String(dim.text);
    } else if (dim.textOverride) {
      textVal = dim.textOverride.includes('<>') ? dim.textOverride.replace('<>', Math.round(measuredLen)) : dim.textOverride;
    } else {
      const prefix = dim.prefix || '';
      const suffix = dim.dimSuffix || dim.suffix || '';
      textVal = `${prefix}${Math.round(measuredLen)}${suffix}`;
    }

    // Text position calculation
    const midX = (dimP1.x + dimP2.x) / 2;
    const midY = (dimP1.y + dimP2.y) / 2;
    let textPos, rot = 0;
    if (dim.orientation === 'vertical') {
      textPos = { x: midX - 100, y: midY };
      rot = 90;
    } else if (dim.orientation === 'horizontal') {
      textPos = { x: midX, y: midY + (dimP1.y >= p1.y ? 80 : -260) };
      rot = 0;
    } else {
      let rotDeg = (Math.atan2(dimP2.y - dimP1.y, dimP2.x - dimP1.x) * 180 / Math.PI + 360) % 360;
      if (rotDeg > 90 && rotDeg <= 270) rotDeg = (rotDeg + 180) % 360;
      rot = rotDeg;
      const rad = rot * Math.PI / 180;
      textPos = { x: midX - Math.sin(rad) * 100, y: midY + Math.cos(rad) * 100 };
    }

    // Explicit CAD Primitives (only if explodeDimensions option is enabled)
    if (options?.explodeDimensions === true) {
      // A. Dimension Line
      AutoCADExporter.writeLine({ pair, nextHandle, ownerHandle, p1: dimP1, p2: dimP2, layer, color, lineweight, isPaperSpace, layoutName });

      // B. Extension Lines with overshoot
      const gap = 60, over = 150;
      if (dim.orientation === 'vertical') {
        const dir = Math.sign(off) || 1;
        AutoCADExporter.writeLine({ pair, nextHandle, ownerHandle, p1: { x: p1.x + dir * gap, y: p1.y }, p2: { x: dimP1.x + dir * over, y: p1.y }, layer, color, lineweight, isPaperSpace, layoutName });
        AutoCADExporter.writeLine({ pair, nextHandle, ownerHandle, p1: { x: p2.x + dir * gap, y: p2.y }, p2: { x: dimP2.x + dir * over, y: p2.y }, layer, color, lineweight, isPaperSpace, layoutName });
      } else if (dim.orientation === 'horizontal') {
        const dir = Math.sign(off) || 1;
        AutoCADExporter.writeLine({ pair, nextHandle, ownerHandle, p1: { x: p1.x, y: p1.y + dir * gap }, p2: { x: p1.x, y: dimP1.y + dir * over }, layer, color, lineweight, isPaperSpace, layoutName });
        AutoCADExporter.writeLine({ pair, nextHandle, ownerHandle, p1: { x: p2.x, y: p2.y + dir * gap }, p2: { x: p2.x, y: dimP2.y + dir * over }, layer, color, lineweight, isPaperSpace, layoutName });
      } else {
        const dir = Math.sign(off) || 1;
        AutoCADExporter.writeLine({ pair, nextHandle, ownerHandle, p1: { x: p1.x + nx * dir * gap, y: p1.y + ny * dir * gap }, p2: { x: dimP1.x + nx * dir * over, y: dimP1.y + ny * dir * over }, layer, color, lineweight, isPaperSpace, layoutName });
        AutoCADExporter.writeLine({ pair, nextHandle, ownerHandle, p1: { x: p2.x + nx * dir * gap, y: p2.y + ny * dir * gap }, p2: { x: dimP2.x + nx * dir * over, y: dimP2.y + ny * dir * over }, layer, color, lineweight, isPaperSpace, layoutName });
      }

      // C. 45-degree Architectural Slash Ticks
      const tickHalf = 80;
      const uDiag = 0.70710678;
      AutoCADExporter.writeLine({
        pair, nextHandle, ownerHandle,
        p1: { x: dimP1.x - tickHalf * uDiag, y: dimP1.y - tickHalf * uDiag },
        p2: { x: dimP1.x + tickHalf * uDiag, y: dimP1.y + tickHalf * uDiag },
        layer, color, lineweight: 25, isPaperSpace, layoutName
      });
      AutoCADExporter.writeLine({
        pair, nextHandle, ownerHandle,
        p1: { x: dimP2.x - tickHalf * uDiag, y: dimP2.y - tickHalf * uDiag },
        p2: { x: dimP2.x + tickHalf * uDiag, y: dimP2.y + tickHalf * uDiag },
        layer, color, lineweight: 25, isPaperSpace, layoutName
      });

      // D. Dimension Text
      AutoCADExporter.writeText({
        pair, nextHandle, ownerHandle,
        position: textPos,
        text: textVal,
        height: 180,
        rotation: rot,
        layer, color, isPaperSpace, layoutName
      });
    }

    // --- Native AutoCAD DIMENSION Entity Record ---
    pair(0, 'DIMENSION');
    pair(5, nextHandle());
    if (ownerHandle) pair(330, ownerHandle);
    pair(100, 'AcDbEntity');
    if (isPaperSpace) {
      pair(67, 1);
      pair(410, layoutName || 'Layout 1');
    }
    pair(8, layer);
    if (color !== 256) pair(62, color);
    pair(100, 'AcDbDimension');
    pair(2, '*D0');
    pair(10, dimLineX.toFixed(4));
    pair(20, dimLineY.toFixed(4));
    pair(30, '0.0');
    pair(11, textPos.x.toFixed(4));
    pair(21, textPos.y.toFixed(4));
    pair(31, '0.0');
    pair(70, isAligned ? 1 : 0);
    pair(71, 5);
    pair(42, measuredLen.toFixed(4));
    pair(1, textVal);
    pair(3, 'Standard');

    pair(100, 'AcDbAlignedDimension');
    pair(13, p1.x.toFixed(4)); pair(23, p1.y.toFixed(4)); pair(33, '0.0');
    pair(14, p2.x.toFixed(4)); pair(24, p2.y.toFixed(4)); pair(34, '0.0');

    if (!isAligned) {
      let rotDeg = 0;
      if (dim.orientation === 'vertical') rotDeg = 90;
      else if (dim.orientation === 'horizontal') rotDeg = 0;
      else rotDeg = (Math.atan2(dy, dx) * 180) / Math.PI;
      pair(50, rotDeg.toFixed(4));
      pair(100, 'AcDbRotatedDimension');
    }
  }

  static writeLeader({ pair, nextHandle, ownerHandle, leader, std, isPaperSpace = false, layoutName = '' }) {
    const pts = leader.points || (leader.p1 && leader.p2 ? [leader.p1, leader.p2] : []);
    if (!pts || pts.length < 2) return;

    const layer = leader.layer || std.leader.name;
    const color = AutoCADExporter.resolveACI(leader.color) || std.leader.color;

    // Leader polyline
    AutoCADExporter.writeLWPolyline({ pair, nextHandle, ownerHandle, points: pts, closed: false, layer, color, lineweight: std.leader.lineweight, isPaperSpace, layoutName });

    // Vector Arrowhead
    const p0 = pts[0], p1 = pts[1];
    const adx = p0.x - p1.x, ady = p0.y - p1.y;
    const alen = Math.hypot(adx, ady) || 1;
    const ax = adx / alen, ay = ady / alen;
    const asize = parseFloat(leader.arrowSize) || 150;
    const aL = { x: p0.x - ax * asize - ay * (asize * 0.35), y: p0.y - ay * asize + ax * (asize * 0.35) };
    const aR = { x: p0.x - ax * asize + ay * (asize * 0.35), y: p0.y - ay * asize - ax * (asize * 0.35) };

    AutoCADExporter.writeLWPolyline({ pair, nextHandle, ownerHandle, points: [p0, aL, aR], closed: true, layer, color, lineweight: std.leader.lineweight, isPaperSpace, layoutName });

    // Annotation text
    if (leader.text) {
      const lastPt = pts[pts.length - 1];
      AutoCADExporter.writeText({ pair, nextHandle, ownerHandle, position: { x: lastPt.x + 10, y: lastPt.y }, text: String(leader.text), height: parseFloat(leader.textHeight) || 150, layer, color, isPaperSpace, layoutName });
    }
  }

  static writeInsert({ pair, nextHandle, ownerHandle, insert, isPaperSpace = false, layoutName = '' }) {
    const pos = insert.position || { x: 0, y: 0 };
    const blkName = insert.blockName || insert.name || 'Block';
    const scX = (insert.scale && typeof insert.scale === 'object') ? (insert.scale.x || 1) : (parseFloat(insert.scale) || 1);
    const scY = (insert.scale && typeof insert.scale === 'object') ? (insert.scale.y || 1) : (parseFloat(insert.scale) || 1);
    const rot = (parseFloat(insert.rotation) || 0) * (180 / Math.PI);
    const layer = insert.layer || '0';
    const color = AutoCADExporter.resolveACI(insert.color);

    pair(0, 'INSERT');
    pair(5, nextHandle());
    if (ownerHandle) pair(330, ownerHandle);
    pair(100, 'AcDbEntity');
    if (isPaperSpace) {
      pair(67, 1);
      pair(410, layoutName || 'Layout 1');
    }
    pair(8, layer);
    if (color !== 256) pair(62, color);
    pair(100, 'AcDbBlockReference');
    pair(2, blkName);
    pair(10, pos.x.toFixed(4));
    pair(20, pos.y.toFixed(4));
    pair(30, '0.0');
    pair(41, Number(scX).toFixed(4));
    pair(42, Number(scY).toFixed(4));
    pair(43, '1.0');
    if (rot !== 0) pair(50, rot.toFixed(4));
  }

  static writeGridline({ pair, nextHandle, ownerHandle, grid, std, isPaperSpace = false, layoutName = '' }) {
    const p1 = grid.p1 || { x: 0, y: 0 };
    const p2 = grid.p2 || { x: 0, y: 1000 };
    const layer = grid.layer || std.grid.name;
    const bubbleRad = parseFloat(grid.bubbleRadius) || 200;
    const tag = grid.tag || grid.label || '1';

    AutoCADExporter.writeLine({ pair, nextHandle, ownerHandle, p1, p2, layer, color: std.grid.color, linetype: 'CENTER', lineweight: std.grid.lineweight, isPaperSpace, layoutName });
    AutoCADExporter.writeCircle({ pair, nextHandle, ownerHandle, center: p2, radius: bubbleRad, layer, color: std.grid.color, lineweight: std.grid.lineweight, isPaperSpace, layoutName });
    AutoCADExporter.writeText({ pair, nextHandle, ownerHandle, position: p2, text: String(tag), height: bubbleRad * 0.9, layer, color: 7, isPaperSpace, layoutName });
  }

  static writeRoomTag({ pair, nextHandle, ownerHandle, tag, std, isPaperSpace = false, layoutName = '' }) {
    const pos = tag.position || tag.p1 || { x: 0, y: 0 };
    const name = tag.name || tag.roomName || tag.text || 'ROOM';
    let areaStr = '';
    if (tag.area !== undefined && tag.area !== null) {
      areaStr = `${Number(tag.area).toFixed(2)} m²`;
    } else if (tag.subText) {
      areaStr = tag.subText;
    } else {
      // Calculate polygon area via shoelace formula
      const pts = tag.boundary || tag.boundaryPoints || tag.points;
      if (Array.isArray(pts) && pts.length >= 3) {
        let a = 0;
        for (let i = 0; i < pts.length; i++) {
          const j = (i + 1) % pts.length;
          a += pts[i].x * pts[j].y - pts[j].x * pts[i].y;
        }
        const areaM2 = (Math.abs(a) / 2) / 1e6;
        areaStr = `${areaM2.toFixed(2)} m²`;
      }
    }
    const layer = (tag.layer && tag.layer !== '0') ? tag.layer : std.area.name;

    AutoCADExporter.writeText({ pair, nextHandle, ownerHandle, position: pos, text: String(name), height: 180, layer, color: 7, isPaperSpace, layoutName });
    if (areaStr) {
      AutoCADExporter.writeText({ pair, nextHandle, ownerHandle, position: { x: pos.x, y: pos.y - 220 }, text: String(areaStr), height: 130, layer, color: 8, isPaperSpace, layoutName });
    }
  }

  static writeTitleblock({ pair, nextHandle, ownerHandle, tb, std, isPaperSpace = false, layoutName = '' }) {
    const p1 = tb.p1 || { x: 0, y: 0 };
    const w = parseFloat(tb.width) || 841;
    const h = parseFloat(tb.height) || 594;
    const p2 = { x: p1.x + w, y: p1.y + h };
    const layer = tb.layer || std.ttlb.name;

    AutoCADExporter.writeLWPolyline({ pair, nextHandle, ownerHandle, points: [p1, { x: p2.x, y: p1.y }, p2, { x: p1.x, y: p2.y }], closed: true, layer, color: 7, lineweight: 70, isPaperSpace, layoutName });

    const mLeft = 20, mOther = 10;
    const mp1 = { x: p1.x + mLeft, y: p1.y + mOther };
    const mp2 = { x: p2.x - mOther, y: p2.y - mOther };
    AutoCADExporter.writeLWPolyline({ pair, nextHandle, ownerHandle, points: [mp1, { x: mp2.x, y: mp1.y }, mp2, { x: mp1.x, y: mp2.y }], closed: true, layer, color: 7, lineweight: 35, isPaperSpace, layoutName });

    const tbW = Math.min(180, w * 0.25);
    const tbH = Math.min(65, h * 0.15);
    const tbp1 = { x: mp2.x - tbW, y: mp1.y };
    const tbp2 = { x: mp2.x, y: mp1.y + tbH };
    AutoCADExporter.writeLWPolyline({ pair, nextHandle, ownerHandle, points: [tbp1, { x: tbp2.x, y: tbp1.y }, tbp2, { x: tbp1.x, y: tbp2.y }], closed: true, layer, color: 7, lineweight: 35, isPaperSpace, layoutName });

    AutoCADExporter.writeText({ pair, nextHandle, ownerHandle, position: { x: tbp1.x + 5, y: tbp2.y - 15 }, text: tb.projectName || 'PROJECT NAME', height: 4.0, layer, color: 7, isPaperSpace, layoutName });
    AutoCADExporter.writeText({ pair, nextHandle, ownerHandle, position: { x: tbp1.x + 5, y: tbp2.y - 30 }, text: tb.sheetTitle || 'FLOOR PLAN', height: 5.0, layer, color: 7, isPaperSpace, layoutName });
    AutoCADExporter.writeText({ pair, nextHandle, ownerHandle, position: { x: tbp2.x - 35, y: tbp1.y + 12 }, text: tb.sheetNumber || 'A-101', height: 8.0, layer, color: 7, isPaperSpace, layoutName });
  }

  static writeColumn({ pair, nextHandle, ownerHandle, col, std, isPaperSpace = false, layoutName = '' }) {
    const pos = col.position || col.p1 || { x: 0, y: 0 };
    const w = parseFloat(col.width) || parseFloat(col.radius) * 2 || 300;
    const h = parseFloat(col.height) || parseFloat(col.radius) * 2 || 300;
    const layer = col.layer || std.cols.name;

    if (col.shape === 'circle' || col.radius) {
      AutoCADExporter.writeCircle({ pair, nextHandle, ownerHandle, center: pos, radius: w / 2, layer, color: std.cols.color, lineweight: std.cols.lineweight, isPaperSpace, layoutName });
    } else {
      const cp1 = { x: pos.x - w / 2, y: pos.y - h / 2 };
      const cp2 = { x: pos.x + w / 2, y: pos.y + h / 2 };
      AutoCADExporter.writeLWPolyline({ pair, nextHandle, ownerHandle, points: [cp1, { x: cp2.x, y: cp1.y }, cp2, { x: cp1.x, y: cp2.y }], closed: true, layer, color: std.cols.color, lineweight: std.cols.lineweight, isPaperSpace, layoutName });
      AutoCADExporter.writeLine({ pair, nextHandle, ownerHandle, p1: cp1, p2: cp2, layer, color: std.cols.color, lineweight: 18, isPaperSpace, layoutName });
      AutoCADExporter.writeLine({ pair, nextHandle, ownerHandle, p1: { x: cp1.x, y: cp2.y }, p2: { x: cp2.x, y: cp1.y }, layer, color: std.cols.color, lineweight: 18, isPaperSpace, layoutName });
    }
  }

  // =========================================================================
  // DXF PRIMITIVE WRITERS (LWPOLYLINE, LINE, ARC, CIRCLE, HATCH, TEXT)
  // =========================================================================

  static writeLWPolyline({ pair, nextHandle, ownerHandle, points, closed = true, layer = '0', color = 256, linetype = 'ByLayer', lineweight = -1, isPaperSpace = false, layoutName = '' }) {
    pair(0, 'LWPOLYLINE');
    pair(5, nextHandle());
    if (ownerHandle) pair(330, ownerHandle);
    pair(100, 'AcDbEntity');
    if (isPaperSpace) {
      pair(67, 1);
      pair(410, layoutName || 'Layout 1');
    }
    pair(8, layer);
    if (color !== 256) pair(62, color);
    if (linetype && linetype.toUpperCase() !== 'BYLAYER') pair(6, linetype);
    if (lineweight !== -1) pair(370, lineweight);
    pair(100, 'AcDbPolyline');
    pair(90, points.length);
    pair(70, closed ? 1 : 0);
    pair(43, 0.0);
    points.forEach(pt => {
      pair(10, pt.x.toFixed(4));
      pair(20, pt.y.toFixed(4));
    });
  }

  static writeLine({ pair, nextHandle, ownerHandle, p1, p2, layer = '0', color = 256, linetype = 'ByLayer', lineweight = -1, isPaperSpace = false, layoutName = '' }) {
    pair(0, 'LINE');
    pair(5, nextHandle());
    if (ownerHandle) pair(330, ownerHandle);
    pair(100, 'AcDbEntity');
    if (isPaperSpace) {
      pair(67, 1);
      pair(410, layoutName || 'Layout 1');
    }
    pair(8, layer);
    if (color !== 256) pair(62, color);
    if (linetype && linetype.toUpperCase() !== 'BYLAYER') pair(6, linetype);
    if (lineweight !== -1) pair(370, lineweight);
    pair(100, 'AcDbLine');
    pair(10, p1.x.toFixed(4));
    pair(20, p1.y.toFixed(4));
    pair(30, '0.0');
    pair(11, p2.x.toFixed(4));
    pair(21, p2.y.toFixed(4));
    pair(31, '0.0');
  }

  static writeCircle({ pair, nextHandle, ownerHandle, center, radius, layer = '0', color = 256, linetype = 'ByLayer', lineweight = -1, isPaperSpace = false, layoutName = '' }) {
    pair(0, 'CIRCLE');
    pair(5, nextHandle());
    if (ownerHandle) pair(330, ownerHandle);
    pair(100, 'AcDbEntity');
    if (isPaperSpace) {
      pair(67, 1);
      pair(410, layoutName || 'Layout 1');
    }
    pair(8, layer);
    if (color !== 256) pair(62, color);
    if (linetype && linetype.toUpperCase() !== 'BYLAYER') pair(6, linetype);
    if (lineweight !== -1) pair(370, lineweight);
    pair(100, 'AcDbCircle');
    pair(10, center.x.toFixed(4));
    pair(20, center.y.toFixed(4));
    pair(30, '0.0');
    pair(40, radius.toFixed(4));
  }

  static writeArc({ pair, nextHandle, ownerHandle, center, radius, startAngle, endAngle, layer = '0', color = 256, linetype = 'ByLayer', lineweight = -1, isPaperSpace = false, layoutName = '' }) {
    pair(0, 'ARC');
    pair(5, nextHandle());
    if (ownerHandle) pair(330, ownerHandle);
    pair(100, 'AcDbEntity');
    if (isPaperSpace) {
      pair(67, 1);
      pair(410, layoutName || 'Layout 1');
    }
    pair(8, layer);
    if (color !== 256) pair(62, color);
    if (linetype && linetype.toUpperCase() !== 'BYLAYER') pair(6, linetype);
    if (lineweight !== -1) pair(370, lineweight);
    pair(100, 'AcDbCircle');
    pair(10, center.x.toFixed(4));
    pair(20, center.y.toFixed(4));
    pair(30, '0.0');
    pair(40, radius.toFixed(4));
    pair(100, 'AcDbArc');
    pair(50, startAngle.toFixed(4));
    pair(51, endAngle.toFixed(4));
  }

  static writeSolidHatch({ pair, nextHandle, ownerHandle, points, layer = '0', color = 256, isPaperSpace = false, layoutName = '' }) {
    if (!points || points.length < 3) return;
    pair(0, 'HATCH');
    pair(5, nextHandle());
    if (ownerHandle) pair(330, ownerHandle);
    pair(100, 'AcDbEntity');
    if (isPaperSpace) {
      pair(67, 1);
      pair(410, layoutName || 'Layout 1');
    }
    pair(8, layer);
    if (color !== 256) pair(62, color);
    pair(100, 'AcDbHatch');
    pair(10, '0.0'); pair(20, '0.0'); pair(30, '0.0');
    pair(210, '0.0'); pair(220, '0.0'); pair(230, '1.0');
    pair(2, 'SOLID');
    pair(70, 1); // Solid fill flag
    pair(71, 0); // Associativity
    pair(91, 1); // Number of boundary loops
    pair(92, 2); // Polyline boundary type
    pair(72, 0); // Has bulge flag
    pair(73, 1); // Closed flag
    pair(93, points.length);
    points.forEach(pt => {
      pair(10, pt.x.toFixed(4));
      pair(20, pt.y.toFixed(4));
    });
    pair(97, 0);
    pair(75, 1);
    pair(76, 1);
    pair(98, 1);
    pair(10, points[0].x.toFixed(4));
    pair(20, points[0].y.toFixed(4));
  }

  static writePatternHatch({ pair, nextHandle, ownerHandle, points, patternName = 'ANSI31', scale = 20.0, angle = 45.0, layer = '0', color = 256, isPaperSpace = false, layoutName = '' }) {
    if (!points || points.length < 3) return;
    pair(0, 'HATCH');
    pair(5, nextHandle());
    if (ownerHandle) pair(330, ownerHandle);
    pair(100, 'AcDbEntity');
    if (isPaperSpace) {
      pair(67, 1);
      pair(410, layoutName || 'Layout 1');
    }
    pair(8, layer);
    if (color !== 256) pair(62, color);
    pair(100, 'AcDbHatch');
    pair(10, '0.0'); pair(20, '0.0'); pair(30, '0.0');
    pair(210, '0.0'); pair(220, '0.0'); pair(230, '1.0');
    pair(2, patternName);
    pair(70, 0); // Pattern fill
    pair(71, 0);
    pair(91, 1);
    pair(92, 2);
    pair(72, 0);
    pair(73, 1);
    pair(93, points.length);
    points.forEach(pt => {
      pair(10, pt.x.toFixed(4));
      pair(20, pt.y.toFixed(4));
    });
    pair(97, 0);
    pair(75, 1);
    pair(76, 1);
    pair(52, angle.toFixed(2));
    pair(41, scale.toFixed(2));
    pair(77, 0);
    pair(78, 1);
    pair(53, (45.0 + angle).toFixed(2));
    pair(43, '0.0');
    pair(44, '0.0');
    pair(45, (-1.767767 * (scale / 20)).toFixed(4));
    pair(46, (1.767767 * (scale / 20)).toFixed(4));
    pair(79, 0);
    pair(98, 1);
    pair(10, points[0].x.toFixed(4));
    pair(20, points[0].y.toFixed(4));
  }

  static writeText({ pair, nextHandle, ownerHandle, position, text, height = 250, rotation = 0, layer = '0', color = 256, isPaperSpace = false, layoutName = '' }) {
    pair(0, 'TEXT');
    pair(5, nextHandle());
    if (ownerHandle) pair(330, ownerHandle);
    pair(100, 'AcDbEntity');
    if (isPaperSpace) {
      pair(67, 1);
      pair(410, layoutName || 'Layout 1');
    }
    pair(8, layer);
    if (color !== 256) pair(62, color);
    pair(100, 'AcDbText');
    pair(10, position.x.toFixed(4));
    pair(20, position.y.toFixed(4));
    pair(30, '0.0');
    pair(40, height.toFixed(2));
    pair(1, text);
    if (rotation !== 0) pair(50, rotation.toFixed(2));
    pair(100, 'AcDbText');
  }

  /**
   * Helper: Resolves hex or named colors to AutoCAD Color Index (ACI 1 - 255)
   */
  static resolveACI(hex) {
    if (!hex || typeof hex !== 'string') return 7;
    const clean = hex.toLowerCase().trim();
    if (clean === 'red' || clean === '#ff0000') return 1;
    if (clean === 'yellow' || clean === '#ffff00') return 2;
    if (clean === 'green' || clean === '#00ff00') return 3;
    if (clean === 'cyan' || clean === '#00ffff') return 4;
    if (clean === 'blue' || clean === '#0000ff') return 5;
    if (clean === 'magenta' || clean === '#ff00ff') return 6;
    if (clean === 'white' || clean === '#ffffff') return 7;
    if (clean === 'gray' || clean === '#888888' || clean === '#808080') return 8;
    return 7;
  }
}
