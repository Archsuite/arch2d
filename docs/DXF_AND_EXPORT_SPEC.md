# ZyneCAD DXF, Serialization & Vector Export Specification (Single Source of Truth)

This document defines the DXF file format implementation, custom `999` comment metadata schema, native jsPDF vector export engine ([`Canvas2PDFContext.js`](file:///d:/myCADapp/src/io/Canvas2PDFContext.js)), and SVG batch printing pipeline in **ZyneCAD**.

---

## 1. DXF Compatibility & Group Code Architecture

ZyneCAD generates and parses industry-standard **AutoCAD Release 12 (AC1009)** DXF files with modern layout extensions, guaranteeing seamless two-way interoperability with AutoCAD, BricsCAD, LibreCAD, and CNC/CAM toolpaths.

```mermaid
graph TD
    DXF[DXF File Stream] --> SEC_HEADER[SECTION: HEADER]
    DXF --> SEC_TABLES[SECTION: TABLES - LTYPE, LAYER, STYLE, VIEW]
    DXF --> SEC_BLOCKS[SECTION: BLOCKS - Block Definitions]
    DXF --> SEC_ENTITIES[SECTION: ENTITIES - Model & Paper Space Geometry]
    DXF --> SEC_META[999 plinth_metadata JSON Comment Block]
```

### Standard Group Codes Used:

| Group Code | Type | Description |
| :--- | :--- | :--- |
| `0` | String | Entity Type (`LINE`, `POLYLINE`, `CIRCLE`, `ARC`, `TEXT`, `INSERT`, `VIEWPORT`, etc.) |
| `8` | String | Layer Name (e.g. `0`, `A-WALL`, `S-COLS`, `A-ANNO-DIMS`) |
| `6` | String | Linetype Name (`CONTINUOUS`, `DASHED`, `CENTER`, `HIDDEN`) |
| `62` | Integer | AutoCAD Color Index (ACI: $1=\text{Red}, 2=\text{Yellow}, 3=\text{Green}, 4=\text{Cyan}, 5=\text{Blue}, 6=\text{Magenta}, 7=\text{White}, 256=\text{ByLayer}$) |
| `67` | Integer | Space Flag: `0` = Model Space, `1` = Paper Space |
| `410` | String | **Layout Tab Name:** Human-readable sheet name (e.g. `"Layout 1"`, `"Layout 2"`). Mandatory for AutoCAD paper space compatibility. |
| `10, 20, 30` | Float | Primary coordinate $(X, Y, Z)$ |
| `11, 21, 31` | Float | Secondary coordinate $(X_2, Y_2, Z_2)$ (e.g. Line end point, Text alignment point) |
| `40` | Float | Radius, Text Height, or Viewport Height |
| `41` | Float | Viewport Width |
| `50` | Float | Rotation Angle or Arc Start Angle in degrees |
| `51` | Float | Arc End Angle in degrees |
| `999` | String | **Comment Field:** Used for ZyneCAD High-Level Parametric Metadata JSON |

---

## 2. The `999 plinth_metadata` Custom JSON Schema

To preserve rich parametric attributes (multi-layer wall assemblies, dynamic window sash division trees, column profiles, MLeader branches, and annotative scales) without corrupting legacy DXF parsers, ZyneCAD serializes a compressed JSON metadata block into DXF `999` comment records.

### Metadata Schema Structure:

```json
{
  "version": "0.1.0-beta.11",
  "generator": "ZyneCAD",
  "timestamp": 1787037600000,
  "appSettings": {
    "dimScale": 100,
    "globalDimFont": "Inter",
    "dimPrecision": 0,
    "linetypeScale": 1.0
  },
  "layoutTabs": [
    { "id": "layout1", "name": "Layout 1", "paper": { "w": 420, "h": 297, "name": "A3" } },
    { "id": "layout2", "name": "Layout 2", "paper": { "w": 297, "h": 210, "name": "A4" } }
  ],
  "entityMetadata": {
    "uuid-wall-1": {
      "type": "WALL",
      "thickness": 200,
      "alignment": "center",
      "pochePattern": "ar-conc",
      "layers": [
        { "name": "Exterior Brick", "thickness": 100, "pochePattern": "ansi31" },
        { "name": "Interior Concrete", "thickness": 100, "pochePattern": "ar-conc" }
      ],
      "hostedOpenings": ["uuid-door-1"]
    },
    "uuid-door-1": {
      "type": "OPENING",
      "doorType": "single",
      "panelStyle": "6panel",
      "hardwareStyle": "lever",
      "transomHeight": 300,
      "swingAngle": 90
    },
    "uuid-column-1": {
      "type": "COLUMN",
      "shape": "ibeam",
      "width": 300,
      "depth": 300,
      "pochePattern": "steel",
      "flangeThickness": 15,
      "webThickness": 10
    },
    "uuid-leader-1": {
      "type": "LEADER",
      "terminator": "archtick",
      "frameType": "capsule",
      "landingAttachment": "underline",
      "branches": [
        [[1000, 2000], [1200, 2100]],
        [[1000, 1800], [1200, 2100]]
      ]
    }
  }
}
```

### Loading & Fallback Behavior:
- **In ZyneCAD:** The parser reads DXF geometry, matches entities by UUID / coordinate index, and hydrates full parametric entity classes (`ParametricWallEntity`, `LeaderEntity`, `ColumnEntity`, etc.).
- **In AutoCAD / Other CAD Software:** AutoCAD ignores the `999` comment lines and renders the native standard entities (`LINE`, `CIRCLE`, `HATCH`, `TEXT`) with 100% geometric accuracy.

---

## 3. Native jsPDF Vector Export Pipeline (`Canvas2PDFContext.js`)

ZyneCAD exports high-resolution, vector-accurate PDF documents using a custom virtual canvas context that bridges `e.draw(pdfCtx, virtualTf)` directly to native **jsPDF** vector operations.

```mermaid
graph LR
    DrawCall["e.draw(pdfCtx, virtualTf, null, drawPass)"] --> VCtx["Canvas2PDFContext.js"]
    VCtx --> ColorRes["Color Resolver: Hex / ByLayer / RGBA -> #rrggbb"]
    VCtx --> UnitConv["Unit Converter: mm * 2.83465 -> PDF Points"]
    VCtx --> LineClip["Sutherland-Hodgman Midpoint Line Clipper"]
    VCtx --> jsPDF["jsPDF Vector Document: doc.line, doc.text, doc.path"]
```

### Critical Vector Export Rules:

#### 1. Zero `doc.clip()` in jsPDF
> [!CAUTION]
> **Anti-Pattern Warning:** `doc.clip()` is broken in the jsPDF core module and will wipe out all rendered geometry inside the viewport.
> **Solution:** ZyneCAD uses a mathematical **Sutherland-Hodgman midpoint line and polygon clipper** (`clipLineToPoly`, `clipPolygonToPoly`) in JavaScript before emitting vector strokes to jsPDF.

#### 2. Millimeter to Point Metric Conversion
All spatial coordinates and font sizes in millimeters are converted to PDF typographical points ($1\text{ pt} = 1/72\text{ inch}$):
$$\text{PDF Points} = \text{mm} \cdot 2.83465 \quad (1\text{ mm} = 2.83465\text{ pt})$$

#### 3. Strict Color String Resolution (`_resolveColor`)
Entities with `e.color = 'bylayer'`, `e.color = 'byblock'`, or CSS string formats (`rgba(...)`, `hsl(...)`) are safely resolved to clean `#rrggbb` hex values. Passing unresolved strings like `'bylayer'` directly to jsPDF causes fatal encode exceptions.

#### 4. Viewport Text & Dimension Clipping
Text labels and dimension strings cannot be geometrically sliced by line clippers. The exporter calculates the text insertion bounding box against `pClipPoly` and completely discards any text call whose origin falls outside the active viewport boundary.

#### 5. Linear Dimension Vertical Angle Override
When exporting vertical linear dimensions (`e.orientation === 'vertical'`), the native arctangent angle calculation is strictly overridden to $\pi/2$ ($90^\circ$) to preserve 100% visual parity with the canvas renderer.

---

## 4. SVG Document & Batch Print Engine

The application includes a dual-engine SVG printer for one-click plotting of full multi-page drawing sets:

### Plot Style Table (CTB) Simulation:
- **`acad.ctb` (True Color):** Prints linework in authentic layer and entity colors.
- **`monochrome.ctb` (Black & White):** Forces all geometric linework to `#000000` while preserving lineweights and pattern transparency.
- **`grayscale.ctb` (Grayscale):** Converts RGB color values to luminance shades ($Y = 0.299R + 0.587G + 0.114B$).

### Batch Print Execution (`executeBatchPrint`):
Iterates through all active paper space layout sheets, applies sheet-specific title blocks and viewport transforms, generates scalable vector `<svg>` markup, and triggers the native browser/OS print dialogue or multi-page PDF generator.
