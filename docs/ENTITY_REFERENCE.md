# ZyneCAD Entity & Geometry Reference (Single Source of Truth)

This document provides the exhaustive specification for all geometric, architectural, structural, and annotation entities implemented in [`src/entities/Geometry.js`](file:///d:/myCADapp/src/entities/Geometry.js).

---

## 1. Common Entity Base Interface

Every entity class in ZyneCAD inherits common state properties and implements the core interface:

```typescript
interface Entity {
  id: string;                    // Unique UUID identifier
  type: string;                  // Canonical Type ('LINE', 'WALL', 'LEADER', etc.)
  layer: string;                 // Target Layer (Default '0')
  color: string;                 // Hex color or 'bylayer'
  linetype: string;              // 'continuous' | 'dashed' | 'dashdot' | 'dotted' | 'bylayer'
  lineweight: number;            // Lineweight in mm (0.25 default) or -1 for bylayer
  selected: boolean;             // Selection state
  space: string;                 // 'model' | 'layout1' | 'layout2' | ...
  metadata: Record<string, any>; // Arbitrary extensible metadata serialized to DXF 999
  
  // Core Lifecycle Methods
  draw(ctx: CanvasRenderingContext2D, tf: Transform, preview?: boolean, pass?: number): void;
  getBounds(): { minX: number, minY: number, maxX: number, maxY: number };
  hitTest(p: Vec2, tol: number): boolean;
  getGrips(): Array<{ id: string | number, pos: Vec2, type?: string }>;
  setGrip(id: string | number, newPos: Vec2): void;
  clone(): Entity;
  serialize(): Record<string, any>;
}
```

---

## 2. 2D Drafting Primitives

### `LineEntity`
Represents a straight 2D geometric line segment between two points.
- **Properties:**
  - `p1: Vec2` — Start coordinate.
  - `p2: Vec2` — End coordinate.
- **Grip Handles:**
  - `0 ('p1')`: Translates start point.
  - `1 ('p2')`: Translates end point.
  - `2 ('mid')`: Translates the entire line preserving angle and length.
- **Hit Test Math:** Point-to-segment perpendicular distance $\le \text{tol}$.

---

### `PolylineEntity`
Represents an open or closed contiguous sequence of connected line/arc segments.
- **Properties:**
  - `points: Vec2[]` — Ordered vertex array.
  - `closed: boolean` — Whether the terminal segment connects back to `points[0]`.
  - `bulges: number[]` — Arc bulge factors for curved segments ($\text{bulge} = \tan(\theta/4)$).
- **Grip Handles:** One grip per vertex `points[i]` + midpoint grips for segment insertion/stretching.

---

### `RectangleEntity`
Represents an axis-aligned or rotated rectangular boundary.
- **Properties:**
  - `p1: Vec2` — Corner 1 (Minimum).
  - `p2: Vec2` — Corner 2 (Maximum).
- **Grip Handles:** 4 corner grips (`p1`, `p2`, `(p2.x, p1.y)`, `(p1.x, p2.y)`) + 4 midpoint edge grips.

---

### `CircleEntity`
Represents a 2D circle defined by center and radial extent.
- **Properties:**
  - `center: Vec2` — Origin coordinate.
  - `radius: number` — Radial dimension in world units.
- **Grip Handles:**
  - Center grip (`'center'`): Moves the circle.
  - 4 Quadrant grips (`0°`, `90°`, `180°`, `270°`): Dynamically resizes the radius.

---

### `ArcEntity`
Represents a circular arc segment.
- **Properties:**
  - `center: Vec2` — Center coordinate.
  - `radius: number` — Arc radius.
  - `startAngle: number` — Starting angle in radians (counter-clockwise).
  - `endAngle: number` — Ending angle in radians.
- **Grip Handles:** Center grip, Start-point grip, End-point grip, Mid-arc chord grip.

---

### `EllipseEntity`
Represents a full or partial ellipse.
- **Properties:**
  - `center: Vec2` — Center coordinate.
  - `rx: number` — Major semi-axis.
  - `ry: number` — Minor semi-axis.
  - `rotation: number` — Angle of major axis in radians.

---

### `SplineEntity`
Represents a smooth, non-uniform curve interpolated through control points.
- **Properties:**
  - `points: Vec2[]` — Control / fit points.
  - `degree: number` — Curve degree (default 3, cubic Catmull-Rom/NURBS interpolation).

---

### `XLineEntity`
Represents an infinite construction guide line.
- **Properties:**
  - `p1: Vec2` — Through-point coordinate.
  - `p2: Vec2` — Direction reference point.
- **Rules:** Automatically created on layer `A-CONSTR` with `linetype = 'dashed'`. Renders edge-to-edge across the visible screen bounds.

---

## 3. Architectural BIM Entities

### `ParametricWallEntity`
Represents an intelligent multi-layer architectural wall with automatic end capping, hosted opening cutouts, and material poche patterns.

- **Constructor / Core Properties:**
  - `p1: Vec2, p2: Vec2` — Wall baseline endpoints.
  - `thickness: number` — Total wall thickness (default `200mm`).
  - `height: number` — Wall height for 3D extrusion (`2800mm` default).
  - `alignment: 'center' | 'left' | 'right'` — Baseline offset behavior.
  - `layers: WallLayer[]` — Multi-layer composite assembly:
    ```typescript
    interface WallLayer {
      name: string;      // e.g. 'Exterior Brick', 'Core Concrete', 'Interior Plaster'
      thickness: number; // e.g. 100, 150, 15
      pochePattern: string; // 'solid', 'ar-conc', 'ansi31', 'none'
      pocheColor: string;
      lineColor: string;
    }
    ```
  - `pochePattern: string` — Overall fill pattern (`'solid'`, `'ansi31'`, `'ar-conc'`, `'cross'`).
  - `pocheColor: string` — Fill tone (e.g. `'rgba(100, 116, 139, 0.25)'`).
  - `hostedOpenings: string[]` — Array of hosted `ParametricOpeningEntity` IDs.

- **Hosted Opening Cutout Algorithm (`frame(wall)`):**
  When rendering a wall, the engine computes intervals $[t_{start}, t_{end}]$ along the baseline $[p1 \rightarrow p2]$ for every hosted opening. The wall body is mathematically partitioned into solid sub-polygons around each opening, rendering outer jamb caps and omitting Poche hatch fills across the opening void.

---

### `ParametricOpeningEntity` (Doors & Windows)
Represents a parametric door or window hosted inside a `ParametricWallEntity`.

- **Constructor / Core Properties:**
  - `wallId: string` — Host wall entity ID.
  - `offset: number` — Parametric distance along the host wall baseline from `p1`.
  - `width: number` — Clear opening width (e.g. `900mm` for doors, `1200mm` for windows).
  - `height: number` — Clear opening height (e.g. `2100mm`).
  - `sillHeight: number` — Distance from floor to opening bottom (`0mm` for doors, `900mm` for windows).
  - `openingCategory: 'door' | 'window'`
  - `doorType: string` — 8 Architectural Door Styles:
    `'single'` (Single Swing), `'double'` (French Double Swing), `'bifold'` (Bi-Fold Accordion), `'sliding'` (Pocket/Bypass), `'pocket'` (Wall Cavity Slider), `'barn'` (Top Surface Track), `'pivot'` (Offset Hinge Pivot), `'cased'` (Trimmed Opening).
  - `panelStyle: string` — `'flush'`, `'1panel'`, `'2panel'`, `'4panel'`, `'6panel'`, `'glass_lite'`, `'french_grid'`, `'louver'`.
  - `hardwareStyle: string` — `'lever'`, `'knob'`, `'pull_bar'`, `'cup_flush'`, `'none'`.
  - `transomHeight: number` — Transom window height ($0 - 1000\text{mm}$).
  - `swingAngle: number` — Swing arc opening angle (typically $90^\circ$ or $45^\circ$).
  - `flipX: boolean` — Mirrors swing interior/exterior.
  - `flipY: boolean` — Mirrors hinge left/right.
  - `panelTree: PanelTreeNode` — Recursive Multi-Panel Sash Division Tree for windows.
  - `glassStyle: string` — `'sheen'` (Double diagonal sheen), `'tint'` (Cyan wash), `'double_glaze'`, `'clear'`.

- **2D Elevation CAD Generator (`createElevationBlockEntities(ox, oy)`):**
  Generates true 2D CAD linework (`LineEntity`, `RectangleEntity`, `HatchEntity`) representing the front facade/interior elevation of the configured door or window for construction drawing sheets.

---

### `RoomTagEntity`
Represents an architectural room zone with boundary polygon wash, name badge, room number, calculated area, and calculated perimeter.

- **Properties:**
  - `name: string` — Room designation (e.g. `"Master Bedroom"`, `"Kitchen"`, `"Office"`).
  - `number: string` — Room identifier (e.g. `"101"`, `"A-02"`).
  - `boundaryPolygon: Vec2[]` — Array of 2D vertices defining the room boundary.
  - `center: Vec2` — Text badge insertion position.
  - `showBadge: boolean` — Whether to draw the text badge overlay.
  - `showFill: boolean` — Whether to render the soft pastel zone wash.
  - `fillColor: string` — Zone wash color (e.g. `'rgba(59, 130, 246, 0.08)'`).
  - `lockModelTagScale: boolean` — If true, locks tag size to `modelDisplayScale` in model space.

- **Dual-Space Annotative Sizing:**
  - In **Model Space**, badge height scales by `modelDisplayScale` (default `75`) to remain readable while drafting.
  - In **Layout Paper Space**, badge dimensions are strictly annotative via $S = 1/\text{viewportScale}$, maintaining a constant physical printed height of **`2.4mm`** for room titles and **`1.8mm`** for area sub-labels.

---

### `FloorEntity`
Represents a procedural architectural floor finish applied to a room boundary polygon.

- **Properties:**
  - `boundaryPolygon: Vec2[]` — Floor boundary polygon.
  - `patternType: string` — `'wood_plank'`, `'marble_tile'`, `'terrazzo'`, `'concrete'`, `'chevron'`, `'herringbone'`.
  - `tileWidth: number` — Joint width (e.g. `150mm` plank, `600mm` tile).
  - `tileHeight: number` — Joint length (e.g. `900mm` plank, `600mm` tile).
  - `angle: number` — Pattern rotation angle in radians.
  - `baseColor: string` — Material base wash (e.g. `'#d97706'` oak, `'#f1f5f9'` marble).
  - `jointColor: string` — Joint line stroke color.
  - `jointWidth: number` — Physical joint line stroke weight ($0.13\text{mm} - 0.25\text{mm}$).
  - `opacity: number` — Fill transparency ($0.0 - 1.0$).

---

## 4. Structural BIM Entities

### `ColumnEntity`
Represents a parametric structural column with standard architectural poche patterns.

- **Properties:**
  - `position: Vec2` — Center coordinate.
  - `shape: string` — 5 Standard Cross-Section Profiles:
    1. `'rect'` — Reinforced Concrete / Timber Rectangle ($W \times D$).
    2. `'circle'` — Round Reinforced Pier / Spiral Column ($\text{Diameter } D$).
    3. `'ibeam'` — Structural Steel Wide Flange / I-Beam ($W, D, t_{flange}, t_{web}$).
    4. `'lshape'` — Corner L-Column ($W, D, t_1, t_2$).
    5. `'tshape'` — Junction T-Column ($W, D, t_{stem}, t_{flange}$).
  - `width: number, depth: number` — Overall cross-section bounding dimensions.
  - `rotation: number` — Orientation angle in radians.
  - `pochePattern: string` — `'ar-conc'` (Concrete stippling), `'solid'`, `'ansi31'` ($45^\circ$ diagonal), `'cross'` ($X$-tie), `'steel'`, `'none'`.
  - `layer: string` — Standard layer `S-COLS` (or `A-COLS`).

- **Grip Handles:**
  - Center grip (`'center'`): Translates the column.
  - Width grip (`'width'`), Depth grip (`'depth'`): Interactively resizes cross-section dimensions.

---

### `GridLineEntity`
Represents a structural column centerline with alphanumeric bubble identifiers.

- **Properties:**
  - `p1: Vec2, p2: Vec2` — Structural centerline endpoints.
  - `label: string` — Bubble alphanumeric tag (`'1'`, `'2'`, `'3'` for X-bays; `'A'`, `'B'`, `'C'` for Y-bays).
  - `bubbleRadius: number` — Bubble circle radius in world units ($250\text{mm} - 500\text{mm}$).
  - `bubblePlacement: 'both' | 'end' | 'start' | 'none'` — Bubble placement mode.
  - `linetype: string` — Standard ISO linetype `'center'` or `'dashdot'`.
  - `textHeight: number` — Bubble label text height.

- **Synchronized Multi-Bubble Dragging:**
  When grabbing an endpoint handle grip of any `GridLineEntity`, the engine scans for all parallel collinear gridlines sharing the same extent line. Dragging moves all linked grid bubbles in unison and commits the modification in an atomic `modify_batch` undo transaction.

---

## 5. Annotation Entities

### `DimensionEntity`
Represents an associative or explicit dimension annotation.

- **Properties:**
  - `type: 'linear' | 'aligned' | 'radial' | 'angular' | 'arc_length' | 'ordinate'`
  - `p1: Vec2, p2: Vec2` — Measured definition points.
  - `offset: number` — Perpendicular distance from measurement axis to dimension line.
  - `textOverride: string` — Custom text override (or empty for automatic measured value).
  - `dimScale: number` — Global dimension scale factor.
  - `textRole: string` — `'title'` ($4.0\text{mm}$), `'subtitle'` ($3.0\text{mm}$), `'body'` ($2.0\text{mm}$), `'minor'` ($1.5\text{mm}$), `'custom'`.
  - `precision: number` — Decimal places (`0`, `1`, `2`, `3`, `4`).
  - `arrowType: string` — `'tick'` (Architectural tick), `'arrow'` (Closed filled arrow), `'dot'`.
  - `orientation: 'horizontal' | 'vertical'` (For linear dimensions).

---

### `LeaderEntity` (Multi-Leader / MLeader)
Represents a parametric multi-leader annotation with multiple converging branch arrowheads, landing shelves, and keynote frames.

- **Properties:**
  - `points: Vec2[]` — Main spine: `[arrowTip, shoulder/knee]`.
  - `landingPoint: Vec2` — Terminal point of horizontal landing shelf.
  - `branches: Vec2[][]` — Array of secondary arrowhead branches: `[[tipA, shoulderA], [tipB, shoulderB], ...]`. All branches converge to the shared landing shelf.
  - `text: string` — Multiline annotation note string (`\n` separated).
  - `textRole: string` — Text hierarchy role.
  - `textHeight: number` — Text height in millimeters (default `2.0mm`).
  - `terminator: string` — 8 Terminator Types:
    `'arrow'` (Filled barb), `'tick'` (Oblique slash), `'archtick'` (ARCH-D tick), `'filled_dot'`, `'open_dot'`, `'filled_square'`, `'open_square'`, `'none'`.
  - `frameType: string` — 4 Keynote Frame Types:
    `'none'`, `'rectangle'`, `'circle'` (Keynote bubble), `'capsule'`. (Drawn with background wipeout mask).
  - `landingAttachment: 'underline' | 'middle' | 'top' | 'bottom'` — Text vertical registration.
  - `landingDistance: number` — Horizontal dogleg shelf length ($5\text{mm} - 20\text{mm}$).

- **Grip Handles:**
  - `'tip'`: Moves main arrowhead.
  - `'knee'`: Moves shoulder/knee intersection.
  - `'landing'`: Moves landing text insertion point.
  - `'branch_N'`: Moves branch $N$'s arrowhead tip independently.

---

### `TextEntity`
Represents single-line or multi-line architectural text.

- **Properties:**
  - `position: Vec2` — Insertion origin.
  - `text: string` — Content string.
  - `height: number` — Text height in millimeters.
  - `rotation: number` — Rotation angle in radians.
  - `font: string` — Font family (`'Inter'`, `'Plus Jakarta Sans'`, `'JetBrains Mono'`, `'Arial'`).
  - `alignment: 'left' | 'center' | 'right'`
  - `textRole: 'title' | 'subtitle' | 'body' | 'minor' | 'custom'`
  - `isBold: boolean, isItalic: boolean, isUnderline: boolean`

---

## 6. Paper Space Layout Entities

### `ViewportEntity`
Represents a layout paper space viewport window displaying model space geometry.

- **Properties:**
  - `p1: Vec2, p2: Vec2` — Viewport bounding box on the paper sheet.
  - `viewCenter: Vec2` — Model space coordinate centered in the viewport.
  - `viewScale: number` — Drawing scale ratio ($1/50 = 0.02$, $1/100 = 0.01$, etc.).
  - `space: string` — Parent layout sheet key (`'layout1'`, `'layout2'`, etc.).
  - `title: string` — Viewport title (e.g. `"GROUND FLOOR PLAN"`).
  - `scaleLabel: string` — Formatted scale string (e.g. `"SCALE 1:100"`).
  - `isLocked: boolean` — Prevents accidental pan/zoom modification inside viewport.
  - `clipPoly: Vec2[]` — Polygonal clipping boundary (rectangular by default).

- **Hit-Testing & Dragging:**
  - `hitTest(wp, tol)`: Returns `true` if clicked anywhere inside the bounding box, on the title label, or on the center move grip.
  - Inter-sheet dragging automatically re-assigns `e.space` to the destination sheet when dropped.

---

## 7. Block References & Groups

### `BlockEntity`
Defines a reusable named collection of geometric entities.
- **Properties:** `name: string`, `basePoint: Vec2`, `entities: Entity[]`.

### `InsertEntity`
Represents an instance of a `BlockEntity` placed in model or paper space.
- **Properties:**
  - `blockName: string` — Name of referenced block definition.
  - `position: Vec2` — World insertion coordinate.
  - `scale: Vec2 | number` — Uniform or non-uniform scale factors.
  - `rotation: number` — Rotation angle in radians.
- **`getTransformedEntities()`:** Evaluates and returns deep-cloned child entities multiplied by the instance's transformation matrix.

---

## 8. Architectural Annotation & Datum Entities

All architectural annotation entities feature dual-space annotative scaling ($S = \text{scale} / \text{viewportScale}$ in Paper Space viewports to preserve exact physical paper millimeters, and locked scaling in Model Space).

### `ElevationMarkerEntity` (`EL`, `ELEV`)
Represents an elevation benchmark datum target with 4 alternating quadrants and directional arrowheads.
- **Properties:** `p: Vec2`, `label: string`, `height: number`, `scale: number`, `direction: 'top' | 'right' | 'bottom' | 'left'`.

### `ElevationTargetEntity` (`ELEVTARGET`)
Exterior architectural elevation callout target with view and sheet reference identifiers.
- **Properties:** `p1: Vec2` (origin), `p2: Vec2` (target direction), `viewNumber: string`, `sheetNumber: string`, `scale: number`.

### `InteriorElevationTargetEntity` (`INTELEV`)
4-way room elevation callout target circle with active quadrant pointer indicators (A, B, C, D) and sheet number.
- **Properties:** `p: Vec2`, `sheetNumber: string`, `views: { top: string, right: string, bottom: string, left: string }`, `scale: number`.

### `FloorLevelTagEntity` (`LEVEL`, `LVL`)
Elevation level benchmark with horizontal datum line, datum triangle symbol, level name, and elevation metric height.
- **Properties:** `p1: Vec2`, `p2: Vec2`, `levelName: string`, `elevation: number | string`, `scale: number`.

### `CeilingLevelTagEntity` (`CEILING`, `RCP`)
Reflected ceiling plan height tag with hexagonal boundary geometry.
- **Properties:** `p: Vec2`, `heightText: string`, `prefix: string` (e.g. `"CH"`), `scale: number`.

### `SectionLineEntity` (`SECTION`, `SECT`)
Full architectural cutting plane line with dual section bubbles, view arrows, and section/sheet identification.
- **Properties:** `p1: Vec2`, `p2: Vec2`, `sectionName: string`, `sheetNumber: string`, `arrowDirection: 1 | -1`, `scale: number`.

### `CalloutTargetEntity` (`CALLOUT`)
Smart detail callout boundary with leader neck and circular detail reference target.
- **Properties:** `p1: Vec2, p2: Vec2` (boundary), `targetPoint: Vec2`, `detailNumber: string`, `sheetNumber: string`, `scale: number`.

### `RevisionCloudEntity` (`REVCLOUD`)
Polygonal revision cloud composed of contiguous circular arcs for tracking drawings revisions.
- **Properties:** `points: Vec2[]`, `arcRadius: number`, `revisionNumber: string`, `scale: number`.

### `BreakSymbolEntity` (`BREAKLINE`)
Architectural break line symbol with zig-zag break and automated background wipeout to interrupt continuous construction elements.
- **Properties:** `p1: Vec2, p2: Vec2`, `breakSize: number`, `wipeout: boolean`, `scale: number`.

