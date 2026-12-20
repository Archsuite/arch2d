# ZyneCAD Command & Drafting Reference (Single Source of Truth)

This document provides the complete specification of all Command Line Interface (CLI) commands, aliases, snapping modes, coordinate entry formats, and keyboard shortcuts in **ZyneCAD**.

---

## 1. Command Entry & Dynamic Input System

ZyneCAD features dual-channel command processing:
1. **The Command Bar (`#cmdInput`):** Located at the bottom of the workspace.
2. **On-Canvas Dynamic Input (`#dynInput`):** Follows the mouse cursor with live dimension tooltips.

### Execution Rules:
- **Spacebar Parity:** Pressing `Spacebar` executes the command or commits coordinate input identically to `Enter`.
- **Command Repeating:** Pressing `Spacebar` or `Enter` with an empty command line repeats the last executed command.
- **Continuous Drafting:** Drawing tools (Line, Polyline, Wall, etc.) remain active after finishing a shape.

### Coordinate Input Formats:

| Coordinate Format | Syntax | Example | Description |
| :--- | :--- | :--- | :--- |
| **Absolute Cartesian** | `X,Y` | `5000,3000` | Places point at $(5000, 3000)$ from world origin $(0,0)$. |
| **Relative Cartesian** | `@dX,dY` | `@200,0` | Displaces point by $+200\text{mm}$ in X, $0\text{mm}$ in Y from the last point. |
| **Relative Polar** | `@Dist<Angle` | `@4500<45` | Places point $4500\text{mm}$ away at an angle of $45^\circ$ from the last point. |
| **Direct Distance** | `<Number>` | `3000` | Extends line by $3000\text{mm}$ in the current cursor/tracking direction. |

---

## 2. Comprehensive CLI Commands & Aliases

### Drawing & Geometry Creation

| Command | Aliases | Tool Description |
| :--- | :--- | :--- |
| `LINE` | `L` | Draws contiguous line segments. |
| `PLINE` | `PL`, `POLYLINE` | Draws 2D connected polylines (lines + arc bulges). |
| `RECTANGLE` | `REC`, `RECT` | Draws 2-point rectangular boundaries. |
| `CIRCLE` | `C` | Draws circles by Center/Radius, Center/Diameter, or 2P/3P. |
| `ARC` | `A` | Draws circular arcs (3-Point, Start-Center-End, Start-End-Radius). |
| `ELLIPSE` | `EL` | Draws full ellipses and elliptical arcs. |
| `SPLINE` | `SPL` | Draws smooth cubic spline curves through fit points. |
| `XLINE` | `XL` | Creates infinite construction guide lines on layer `A-CONSTR`. |
| `HATCH` | `H`, `BHATCH` | Fills closed boundary polygons with ANSI/ISO hatch patterns. |

---

### Architectural & Structural BIM Tools

| Command | Aliases | Tool Description |
| :--- | :--- | :--- |
| `WALL` | `PWALL`, `WA` | Draws multi-layer parametric architectural walls with poche fills. |
| `DOOR` | `DR`, `DOORSTUDIO` | Places parametric swing/sliding doors; launches Dynamic Door Studio. |
| `WINDOW` | `WN`, `WINSTUDIO` | Places parametric windows; launches Window Creator Studio. |
| `ROOM` | `RM`, `ZONE` | Detects inner wall boundaries and places room zone badges. |
| `FLOOR` | `FL`, `FINISH` | Applies procedural floor finishes (Wood, Tile, Marble, Terrazzo). |
| `COLUMN` | `COL`, `COLSTUDIO` | Places structural columns; launches Parametric Column Studio. |
| `GRID` | `GRIDLINE`, `MATRIX` | Places structural grid centerlines; launches Multi-Bay Matrix Studio. |
| `STAIR` | `ST` | Places parametric stairs with treads, risers, and walk line. |
| `ELEV` | `EL`, `ELEVATION` | Places 4-quadrant benchmark elevation marker. |
| `ELEVTARGET` | `ELEVATIONTARGET` | Places exterior elevation callout target. |
| `INTELEV` | `INTERIORELEVATION` | Places 4-way interior room elevation callout target. |
| `LEVEL` | `LVL`, `FLOORLEVEL` | Places floor level datum benchmark with elevation height. |
| `CEILING` | `RCP`, `CEILINGTAG` | Places ceiling height tag in reflected ceiling plan. |
| `SECTION` | `SECT`, `SECTIONLINE` | Places dual-bubble architectural section cutting line. |
| `CALLOUT` | `DETAILCALLOUT` | Places detail callout boundary with reference target. |
| `REVCLOUD` | `REVISIONCLOUD` | Places polygonal revision cloud with curved arcs. |
| `BREAKLINE` | `BREAKSYMBOL`, `BS` | Places architectural break line symbol with smart wipeout. |

---

### Annotation & Measurement

| Command | Aliases | Tool Description |
| :--- | :--- | :--- |
| `DIM` | `D`, `SMARTDIM` | Intelligent smart dimensioning tool. |
| `DIMLINEAR` | `DLI` | Creates orthogonal horizontal or vertical linear dimensions. |
| `DIMALIGNED` | `DAL` | Creates aligned dimensions parallel to the measured baseline. |
| `DIMRADIUS` | `DRA`, `RAD` | Measures and annotates circle or arc radius. |
| `DIMANGULAR` | `DAN`, `ANG` | Measures angle between two intersecting lines. |
| `LEADER` | `LE`, `ML`, `MLEADER`, `QLEADER` | 3-click multi-leader creation with floating multiline textarea. |
| `MLEADERADD` | `AIMLEADERADD` | Adds secondary arrowhead branches converging to an existing leader. |
| `MLEADERREMOVE`| `AIMLEADERREMOVE` | Removes the most recent arrowhead branch from a leader entity. |
| `MLEADERALIGN` | `AIMLEADERALIGN` | Aligns landing points of multiple selected leader annotations. |
| `TEXT` | `T`, `DT`, `TEXTEDIT` | Creates single-line text with architectural hierarchy preset. |
| `MTEXT` | `MT` | Creates multiline formatted text blocks. |
| `DIST` | `DI` | Measures and reports distance, angle, and $\Delta X, \Delta Y$ in console. |
| `AREA` | `AA` | Computes enclosed area and perimeter of a polygon. |

---

### Modification & Manipulation

| Command | Aliases | Tool Description |
| :--- | :--- | :--- |
| `SELECT` | `SEL`, `PICK` | Activates pointer selection mode. |
| `MOVE` | `M` | Translates selected entities from a base point. |
| `COPY` | `CO`, `CP` | Duplicates selected entities from a base point. |
| `ROTATE` | `RO` | Rotates entities around a base point by angle or reference. |
| `SCALE` | `SC` | Scales entities uniformly or by reference length. |
| `MIRROR` | `MI` | Reflects entities across a 2-point mirror axis. |
| `TRIM` | `TR` | Trims entity segments against intersecting cutting edges. |
| `EXTEND` | `EX` | Extends entity endpoints to meet boundary edges. |
| `FILLET` | `F` | Creates rounded arc fillets of specified radius between two lines or polyline corners with fill preservation. |
| `CHAMFER` | `CHA` | Creates beveled chamfer lines of specified distances with fill preservation. |
| `OFFSET` | `O` | Offsets lines, polylines, or circles by a specified distance. |
| `BREAK` | `BR`, `BREAKSEG` | Splits lines or polylines at a clicked point or between two points. |
| `ALIGN` | `AL` | Translates, rotates, and optionally scales entities to match target points. |
| `ERASE` | `E`, `DEL`, `DELETE` | Removes selected entities from the drawing. |
| `EXPLODE` | `X` | Breaks composite blocks, polylines, or rectangles into basic lines. |
| `ARRAY` | `AR`, `ARRAYRECT` | Generates rectangular or polar arrays of selected entities. |
| `MATCHPROP` | `MA` | Copies layer, color, linetype, and lineweight from source to target. |

---

### Layout & Paper Space

| Command | Aliases | Tool Description |
| :--- | :--- | :--- |
| `MVIEW` | `MV`, `VP`, `VIEWPORT` | Creates a new model-space viewport window on a paper layout. |
| `LAYOUT` | `LO`, `SHEET` | Opens Paper Space Layout Grid manager / creates new sheets. |
| `PSPACE` | `PS` | Switches active focus to Paper Space (Sheet drafting). |
| `MSPACE` | `MS` | Activates in-viewport Model Space drafting. |

---

### File & Application Management

| Command | Aliases | Tool Description |
| :--- | :--- | :--- |
| `SAVE` | `QSAVE`, `Ctrl+S` | Saves drawing to local `.plinth` / cloud Supabase project. |
| `EXPORT` | `EXP`, `PDF` | Opens High-Fidelity jsPDF Vector Export dialog. |
| `PRINT` | `PLOT`, `Ctrl+P` | Opens SVG Batch Print and Plot dialog. |
| `LAYER` | `LA` | Opens the Layer Properties Manager. |
| `PROPERTIES` | `PR`, `CH` | Opens the Object Properties Inspector dock. |
| `PURGE` | `PU` | Cleans unreferenced layers, block definitions, and linetypes. |
| `REGEN` | `RE` | Forces complete redraw and recalculation of all canvas buffers. |

---

## 3. Precision Snapping Engine (`SnapSystem.js`)

ZyneCAD includes an intelligent Object Snap (OSNAP) system accelerated by spatial bounding-box indexing:

```mermaid
graph LR
    Cursor[Mouse Coordinate] --> FastAABB[_isNear Fast Window Filter]
    FastAABB --> Evaluator[Snap Point Evaluator]
    Evaluator --> Marker[Visual Marker & HUD Alignment Guide]
```

### Supported Snap Modes:
- **Endpoint (`F3`):** Snaps to start and end vertices of lines, arcs, polylines, and walls. (Marker: Square $\Box$).
- **Midpoint:** Snaps to the exact geometric center of lines, arc spans, and wall segments. (Marker: Triangle $\triangle$).
- **Center:** Snaps to the center point of circles, arcs, and column piers. (Marker: Circle $\bigcirc$).
- **Intersection:** Snaps to the geometric intersection point of any two overlapping entities. (Marker: Cross $\times$).
- **Quadrant:** Snaps to the $0^\circ, 90^\circ, 180^\circ, 270^\circ$ extents of circles and arcs. (Marker: Diamond $\diamond$).
- **Perpendicular:** Snaps normal to an existing entity from the active base point. (Marker: Right Angle $\llcorner$).
- **Tangent:** Snaps to the tangential tangent point on circles and arcs. (Marker: Tangent Circle $\odot$).
- **Nearest:** Snaps to the nearest point on any entity stroke. (Marker: Hourglass $\bowtie$).

---

## 4. Drafting Alignment Modes

### Ortho Mode (`F8`):
Restricts cursor movement strictly to $0^\circ, 90^\circ, 180^\circ, 270^\circ$ orthogonal axes.

### Polar Tracking (`F10`):
Displays magnetic cyan dotted alignment rays at configurable angular increments ($15^\circ, 30^\circ, 45^\circ, 90^\circ$).

### Isometric Drafting Mode:
Reorients grid lines and crosshair reticles along isometric isometric projection axes ($30^\circ, 90^\circ, 150^\circ$) across three active planes: `Isoplane Left`, `Isoplane Top`, `Isoplane Right`.

---

## 5. Selection Engine & Marquees

1. **Window Selection (Blue Box):** Click and drag from **Left to Right**. Selects only entities that lie **entirely inside** the selection rectangle.
2. **Crossing Selection (Green Box):** Click and drag from **Right to Left**. Selects all entities that lie inside **or intersect/touch** the selection boundary.
3. **Direct Pickbox Click:** Click directly on an entity's stroke or interior fill.
4. **Shift-Click:** Toggles selection state (adds or removes entity from selection set).
5. **Grip Editing:** Clicking an entity with no active tool activates blue grip handles. Clicking a grip turns it hot red for instant stretching/translating.

---

## 6. Global Keyboard Shortcuts Matrix

| Hotkey | Action / Command |
| :--- | :--- |
| **`Spacebar` / `Enter`** | Execute command / Commit input / Repeat last command |
| **`Escape`** | Cancel current tool / Deselect all / Close floating modals |
| **`F3`** | Toggle Object Snap (OSNAP) On/Off |
| **`F8`** | Toggle Ortho Mode On/Off |
| **`F10`** | Toggle Polar Tracking On/Off |
| **`F11`** | Toggle Fullscreen Mode (Native Electron & Web HTML5) |
| **`Ctrl + Z`** | Undo last action |
| **`Ctrl + Y` / `Ctrl + Shift + Z`** | Redo last action |
| **`Ctrl + S`** | Quick Save & Cloud Sync |
| **`Ctrl + P`** | Open Print & PDF Export dialog |
| **`Ctrl + A`** | Select all entities in active space |
| **`Delete` / `Backspace`** | Erase selected entities |
| **`Mouse Wheel`** | Dynamic Zoom In / Zoom Out (Centered at cursor) |
| **`Middle Mouse Drag`** | Pan canvas view |
| **`Shift + Middle Mouse Drag`** | Orbit 3D perspective view (when in 3D plugin) |
