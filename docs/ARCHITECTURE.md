# ZyneCAD Core Engine & Rendering Architecture

This document specifies the internal architecture, rendering pipeline, coordinate systems, mathematical transforms, state management, and transaction models of **ZyneCAD**.

---

## 1. System Architecture Overview

ZyneCAD is engineered around a centralized orchestrator pattern. The primary controller, [`CADApplication.js`](file:///d:/myCADapp/src/app/CADApplication.js), coordinates drafting tools, event handling, canvas rendering, viewport transformations, and I/O serialization.

```mermaid
flowchart TD
    subgraph Browser / OS Environment
        Canvas[HTML5 Canvas: #cadCanvas]
        DOM[DOM Controls & Right Dock Presets]
        Inputs[Mouse / Keyboard / Pointer Events]
    end

    subgraph Core Engine [CADApplication.js]
        EventBus[Event Dispatcher: onMouseDown, onMouseMove, onKeyDown]
        ToolSM[Tool State Machine: currentTool, toolState]
        Tf[Transform Matrix: offsetX, offsetY, scale]
        LayerTbl[Layer Table: Map<name, Layer>]
        EntityList[Entity Store: this.entities Array]
        UndoMgr[UndoManager: Action Stack]
    end

    subgraph Geometry Engine [Geometry.js]
        Entities[15+ Parametric Entity Classes]
        DrawPasses[e.draw: Canvas2D / PDF / SVG]
        HitTest[e.hitTest & e.getGrips]
    end

    subgraph Render Pipeline [renderFrame Loop]
        Clear[1. Clear Buffer & Set DPR]
        DrawGrid[2. Render World Grid / Paper Sheets]
        DrawEnts[3. Render Entities in Priority Draw Order]
        DrawDraft[4. Render Active Tool Previews]
        DrawSnaps[5. Render Snap Markers & Crosshair HUD]
    end

    Inputs --> EventBus
    EventBus --> ToolSM
    ToolSM --> EntityList
    ToolSM --> UndoMgr
    DOM <--> EventBus
    
    EntityList --> Entities
    Entities --> DrawPasses
    
    RenderPipeline --> Canvas
```

---

## 2. The Single-Canvas Rendering Pipeline

### Cardinal Rule: Zero Dual-Canvas Separation
ZyneCAD strictly enforces a **single `cadCanvas`** rendering architecture. A previous experimental attempt to split rendering into a static `cadCanvas` and an interactive `draftCanvas` resulted in race conditions where moving the mouse caused committed entities to disappear or flicker because the two contexts fell out of synchronization.

All committed geometry, drafting previews, snap indicators, selection marquees, and cursor reticles render in a **single synchronous pass** inside `renderFrame()`.

### The `renderFrame()` Lifecycle (Executed Every Frame via `requestAnimationFrame`)

```mermaid
sequenceDiagram
    autonumber
    participant Loop as renderFrame()
    participant Ctx as cadCanvas 2D Context
    participant Ents as this.entities Store
    participant Tool as Tool Engine
    participant Snap as SnapSystem

    Loop->>Ctx: 1. clearRect(0, 0, width, height)
    Loop->>Ctx: 2. Set HiDPI Transform (scale by dpr)
    Loop->>Ctx: 3. Draw Background & Mode Grid (Model Grid / Paper Sheets)
    Loop->>Ents: 4. Single-Pass O(N) Draw Order Partitioning
    Ents->>Ctx: 5. Draw Categorized Passes: Walls -> Openings -> Rooms -> Blocks -> Floors -> Hatches -> Linework -> Annotations
    Loop->>Tool: 6. drawDraft(ctx) -> Draw Tool Preview & Rubberband Geometry
    Loop->>Snap: 7. Draw Snap Marker & Alignment Guides (Polar / Ortho / Extension)
    Loop->>Ctx: 8. Draw Cursor HUD (Crosshair, Pickbox, Pen Icon, Selection Marquee)
```

### High-Performance Draw Order Partitioning
Rather than executing 10 separate `.filter()` array scans over `this.entities`, `renderEntitiesWithDrawOrder()` executes a **single-pass $O(N)$ zero-allocation bucket sort**:
1. **Pass 0 (Base poche & walls):** `ParametricWallEntity`
2. **Pass 1 (Wall hosted openings):** `ParametricOpeningEntity` (Doors, Windows)
3. **Pass 2 (Room zones):** `RoomTagEntity` (Polygon fills and background washes)
4. **Pass 3 (Blocks & Inserts):** `InsertEntity`, `BlockEntity`
5. **Pass 4 (Floor patterns):** `FloorEntity` (Wood, tile, marble, concrete joints)
6. **Pass 5 (Hatch fills):** `HatchEntity`
7. **Pass 6 (General CAD Linework):** `Line`, `Polyline`, `Arc`, `Circle`, `Rectangle`, `Spline`, `Ellipse`, `XLine`, `ColumnEntity`, `GridLineEntity`
8. **Pass 7 (Top Annotations):** `DimensionEntity`, `LeaderEntity` (MLeader), `TextEntity`, `TableEntity`
9. **Pass 8 (Paper Space Viewports):** `ViewportEntity` (Includes interior model-space rendering & clipping)

---

## 3. Coordinate Systems & Mathematical Transformations

ZyneCAD manages four distinct coordinate spaces:

```mermaid
graph LR
    Screen["Screen Space (Pixels) [sx, sy]"] <-->|"Transform (offsetX, offsetY, scale)"| World["Model / World Space (mm) [wx, wy]"]
    World <-->|"Sheet Offset (ox, oy)"| Paper["Paper Layout Space (mm) [px, py]"]
    Paper <-->|"Viewport Matrix (viewCenter, viewScale)"| VpModel["Viewport Model Clip Window [vx, vy]"]
```

### 1. Screen Space $\leftrightarrow$ World (Model) Space
The HTML5 canvas native origin $(0,0)$ resides at the **top-left corner**, with $+Y$ pointing downward. CAD world space uses standard Cartesian coordinates where $+Y$ points **upward**.

#### Screen to World (`screenToWorld(sx, sy)`):
$$W_x = \frac{S_x - \text{offsetX}}{\text{scale}}$$
$$W_y = -\frac{S_y - \text{offsetY}}{\text{scale}}$$

#### World to Screen (`worldToScreen(wx, wy)`):
$$S_x = W_x \cdot \text{scale} + \text{offsetX}$$
$$S_y = -W_y \cdot \text{scale} + \text{offsetY}$$

---

### 2. Dimension & Offset Normal Vector Math (Critical Rule)
Because Canvas $Y$ is inverted relative to mathematical Cartesian space, perpendicular normal vectors $(n_x, n_y)$ for dimension lines, leader landings, and offset grips must strictly use:

$$n_x = -\frac{dy}{L}, \quad n_y = \frac{dx}{L} \quad \text{where } L = \sqrt{dx^2 + dy^2}$$

> [!WARNING]
> **Anti-Pattern Warning:** Using standard textbook Cartesian normals $(\frac{dy}{L}, -\frac{dx}{L})$ will cause dimension offset grips to drag in the **exact opposite direction** of the mouse cursor.

---

### 3. Paper Space Layout Grid Coordinates
In Paper Space (Layout mode), multiple drawing sheets (Page 1, Page 2, Page 3) are arranged in a horizontal/vertical grid with individual origin offsets $(ox_K, oy_K)$:

$$oy_K = \text{topY} - \text{layout.paper.h}$$

Entities placed on a paper sheet carry `e.space = layoutKey` and store coordinates relative to the sheet origin:
$$\text{WorldPos} = (P_x + ox_K, P_y + oy_K)$$

#### Inter-Sheet Drag & Drop:
When an entity or viewport is dragged from Sheet A $(ox_A, oy_A)$ to Sheet B $(ox_B, oy_B)$, the engine computes:
$$\Delta x_{adj} = dx + ox_A - ox_B$$
$$\Delta y_{adj} = dy + oy_A - oy_B$$
$$e.\text{space} = \text{destKey}$$

---

### 4. Viewport Model-Space Transformation & Frustum Culling
A `ViewportEntity` bridges Paper Space to Model Space. Geometry inside the viewport renders through a virtual transformation matrix:

$$S_{scale} = \text{canvasScale} \cdot \text{vp.viewScale}$$
$$S_{offX} = (ox + vp.p1.x - vp.viewCenter.x \cdot vp.viewScale) \cdot \text{canvasScale} + \text{screenOffsetX}$$
$$S_{offY} = (oy + vp.p1.y + vp.viewCenter.y \cdot vp.viewScale) \cdot \text{canvasScale} + \text{screenOffsetY}$$

#### Frustum Culling Window:
For maximum performance, the visible model-space bounding box is computed:
$$X_{min} = vp.viewCenter.x - \frac{vp.w}{2 \cdot vp.viewScale}$$
$$X_{max} = vp.viewCenter.x + \frac{vp.w}{2 \cdot vp.viewScale}$$
$$Y_{min} = vp.viewCenter.y - \frac{vp.h}{2 \cdot vp.viewScale}$$
$$Y_{max} = vp.viewCenter.y + \frac{vp.h}{2 \cdot vp.viewScale}$$

Entities whose axis-aligned bounding boxes (AABB) do not intersect this window skip all drawing and clipping calculations.

---

## 4. State Management: DOM as the Single Source of Truth

To ensure absolute synchronization between user interface controls and drawing tools:

1. **The DOM is the definitive state holder for annotation and drafting properties.**
   - Properties like `dimScale`, `globalDimFont`, `dimPrecision`, `wallThickness`, `layerColor`, and `doorType` are stored directly in their corresponding HTML elements (e.g., `#presetDimScale`, `#propWallThickness`).
2. **Drawing tools fetch values directly from the DOM upon entity creation.**
   - Tools never read from an isolated, disconnected JavaScript state mirror.
3. **Preset Changes:**
   - When applying presets (such as selecting a 1:50 scale preset or a 4.0mm Title text hierarchy), the system updates the `.value` of the DOM elements and immediately invokes `this.updateGlobalDimStyle()` and `this.renderFrame()`.

---

## 5. Transaction & Undo/Redo Architecture (`UndoManager.js`)

All geometry modifications, creations, deletions, and batch property changes must be recorded through `this.undoManager.push(action)`.

### Supported Transaction Action Types:

| Action Type | Structure | Description |
| :--- | :--- | :--- |
| `add` | `{ type: 'add', entity: e }` | New entity created by a drawing tool. |
| `remove` | `{ type: 'remove', entity: e, index: idx }` | Entity erased via `Erase` or `Delete`. |
| `replace` | `{ type: 'replace', removed: [e1], added: [e2] }` | Entity substituted (e.g. Block creation, Trim, Fillet). |
| `modify` | `{ type: 'modify', entity: e, before: snapshot, after: snapshot }` | Single entity property or geometry edit. |
| `modify_batch`| `{ type: 'modify_batch', before: [s1, s2], after: [s1', s2'] }` | Multi-entity transformations (Move, Rotate, Scale, Align). |

```javascript
// Example: Moving selected entities atomically
const beforeSnapshots = selectedEntities.map(e => e.clone());
applyTranslation(selectedEntities, dx, dy);
const afterSnapshots = selectedEntities.map(e => e.clone());

this.undoManager.push({
  type: 'modify_batch',
  before: beforeSnapshots,
  after: afterSnapshots
});
```

---

## 6. Layer Management Model (`Layer.js`)

Layers control color, linetype, lineweight, and visibility for all entities assigned to them.

### Layer Data Structure:
```typescript
interface Layer {
  name: string;        // Unique Layer identifier (e.g. 'A-WALL', 'S-COLS')
  color: string;       // Default Hex color (e.g. '#2563eb')
  linetype: string;    // 'continuous' | 'dashed' | 'dashdot' | 'dotted' | 'hidden'
  lineweight: number;  // Lineweight in mm (0.05, 0.13, 0.25, 0.35, 0.50, 0.70)
  visible: boolean;    // Render toggle (On/Off)
  frozen: boolean;     // Excluded from render passes and spatial hit-tests
  locked: boolean;     // Visible but protected from selection and modification
  printable: boolean;  // Included in PDF/SVG plot exports
}
```

---

## 7. Anti-Regression Rules & Architectural Constraints

1. **`VIEWPORT` Storage Unification:** `VIEWPORT` entities must ALWAYS be stored in the main `this.entities` array alongside all other geometry. Never separate viewports into `this.viewports` during file save/load.
2. **Continuous Drawing State:** Continuous drawing tools (Line, Polyline, Wall, Arc, etc.) must remain active after completing a shape. At completion, call `this.setTool(this.currentTool)` instead of resetting to `'select'`.
3. **Spacebar Command Execution:** Event listeners on `#cmdInput` and dynamic inputs must treat `e.key === ' '` identically to `e.key === 'Enter'`.
4. **InsertEntity Matrix Transformation:** When transforming block instances (`INSERT`), modify the `InsertEntity`'s `position`, `rotation`, and `scale` directly rather than mutating inner block definition entities.
