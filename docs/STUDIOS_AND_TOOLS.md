# ZyneCAD Interactive Studios & Architectural Tools (Single Source of Truth)

This document details the specialized architectural and structural studios, preset managers, and paper space layout engines integrated into **ZyneCAD**.

---

## 1. Dynamic Door Studio (`#doorStudioOverlay`)

The Dynamic Door Studio allows interactive configuration of parametric swing and sliding doors in both 2D Floor Plan and 2D Front Elevation views.

```mermaid
graph LR
    Style[Door Style: Single / French / BiFold / Pocket / Pivot] --> Leaf[Leaf Panel Style & Finish]
    Leaf --> Trim[Hardware Trim & Knobs]
    Trim --> Transom[Transom Window Height]
    Transom --> Preview[Live High-Res WYSIWYG Canvas]
    Preview --> Place[Place in Wall or Place Elevation on Canvas]
```

### Architectural Door Types:
1. **Single Swing (`'single'`):** Standard hinged interior/exterior door with parametric opening swing arc ($0^\circ - 180^\circ$).
2. **Double Swing / French (`'double'`):** Equal meeting stiles with dual synchronized swing arcs.
3. **Bi-Fold (`'bifold'`):** Accordion $45^\circ$ hinged folding leaf panels for closets and utility rooms.
4. **Sliding / Pocket Bypass (`'sliding'`):** Multi-track bypass sliding panels with directional glide arrows.
5. **Pocket Door (`'pocket'`):** Recessed wall cavity slider with hidden pocket jamb line.
6. **Barn Door (`'barn'`):** Surface-mounted top track, exposed sliding guide rail, and decorative hanging rollers.
7. **Modern Pivot Door (`'pivot'`):** Offset hinge axis ($20\%$ inset from jamb) with counter swing arc.
8. **Cased Opening (`'cased'`):** Clean trimmed architectural pass-through with no door leaf.

### Leaf & Hardware Styles:
- **Leaf Panel Styles:** `Flush` (Minimalist flat), `1-Panel`, `2-Panel`, `4-Panel`, `6-Panel Colonial`, `Glass Lite` (Full glazing), `French Muntin Grid` (Divided lites), `Louver Slats` (Ventilation).
- **Hardware Trims:** `Lever Handle` (Modern ergonomic), `Round Knob` (Traditional), `Modern Pull Bar` (Commercial/Entry), `Flush Recessed Cup` (Sliding/Pocket), `None / Push Plate`.
- **Transom Windows:** Parametric transom height ($0 - 1000\text{mm}$) with single or divided lite glazing.
- **Swing Linework:** Configurable swing linetype (`hidden`, `dashed`, `continuous`) and swing color.

### 1-Click "Place 2D Elevation on Canvas":
Invoking `createElevationBlockEntities()` converts the door configuration into true CAD linework (`LineEntity`, `RectangleEntity`, `HatchEntity`) and places a facade elevation block directly in model space.

---

## 2. Window Creator Studio & Recursive Panel Division Engine (`#windowStudioOverlay`)

The Window Creator Studio features a recursive binary space partitioning (BSP) engine that allows designing custom multi-panel window assemblies with independent sash operations.

```mermaid
flowchart TD
    Root[Root Window Frame: Width x Height] --> Split{Split Action}
    Split -->|Split V| VPanels[Left Panel & Right Panel]
    Split -->|Split H| HPanels[Top Transom & Bottom Panel]
    VPanels --> SubSplit[Recursive Sub-Panel Division]
    SubSplit --> Operations[Assign Per-Panel Sash Operation & ISO Swing Triangles]
```

### Recursive Multi-Panel Division Engine (`panelTree`):
- **Interactive Mini Drawing Canvas:** Clicking any leaf panel highlights it with bounding dimensions and selection handles.
- **Directional Splitting:**
  - `Split V`: Divides the selected panel into Left and Right sub-panels using the dynamic split ratio slider ($10\% - 90\%$).
  - `Split H`: Divides the selected panel into Top and Bottom sub-panels.
  - `Merge`: Collapses selected sub-panels back into their parent frame.

### Per-Panel Sash Operations & ISO Annotations:
Each leaf panel can be independently assigned an architectural operation:
- **Fixed Lite:** Non-operable direct glazed picture window.
- **Awning:** Top-hinged, projecting outward (ISO dashed swing apex at sill).
- **Casement Left / Casement Right:** Side-hinged swing sash (ISO dashed swing apex at latch jamb).
- **Hopper:** Bottom-hinged, projecting inward (ISO dashed swing apex at head).
- **Sliding Glider:** Horizontal bypass slider with directional movement arrows.
- **Double-Hung Sash:** Vertically sliding counter-balanced sashes.
- **Louver Slats:** Operable glass/aluminum jalousie slats.

### Parametric Architectural Window Shapes:
- `Standard Rectangle`, `Flat Top Arch`, `Roman Semi-Circular Arch`, `Segmental Arch`, `Gothic Pointed Arch`, `Full-Height Ribbon Window`.

### Glazing Reflection Styles:
- `Diagonal Sheen` (Modern architectural dual reflection lines), `Soft Cyan Tint` ($10\%$ tinted glass wash), `Double Glaze` (Insulated glass unit lines), `Clear Glass`.

---

## 3. Parametric Structural Column Studio (`#columnModalOverlay`)

The Column Studio enables instant generation and batch editing of structural columns with standardized cross-section geometry and material poche hatching.

### 5 Standard Cross-Section Profiles:

| Profile Shape | Code | Geometric Parameters | Common Applications |
| :--- | :--- | :--- | :--- |
| **Rectangular** | `'rect'` | Width ($W$), Depth ($D$) | Reinforced concrete columns, timber posts, masonry piers. |
| **Circular** | `'circle'` | Diameter ($D$) | Round reinforced concrete columns, spiral columns, round steel pipes. |
| **I / H-Beam** | `'ibeam'` | Depth ($D$), Flange Width ($B$), Flange Thickness ($t_f$), Web Thickness ($t_w$) | Structural steel wide-flange columns (e.g. W12x65, W14x90, UC columns). |
| **L-Corner** | `'lshape'` | Width ($W$), Depth ($D$), Leg Thickness ($t_1, t_2$) | Structural corner columns, building perimeter junctions. |
| **T-Junction** | `'tshape'` | Width ($W$), Depth ($D$), Stem Thickness ($t_s$), Flange Thickness ($t_f$) | Structural party-wall column junctions. |

### Architectural Concrete & Steel Poche Patterns:
- `AR-CONC`: Architectural concrete stippling (triangles + speckles).
- `Solid Poche`: Solid dark tone fill for high-contrast presentation drawings.
- `ANSI31`: $45^\circ$ diagonal structural cross-hatch.
- `Structural Cross (X)`: Dual diagonal cross ties for reinforced columns.
- `Steel Fill`: Solid fill for structural steel cross-sections.

### 1-Click Architectural Presets:
`RC 400x400`, `RC 500x500`, `RC 300x600`, `Circular D450`, `Circular D600`, `Steel W12 (300x300)`, `Steel W14 (350x370)`, `L-Corner 450x450`.

---

## 4. Structural Grid & Multi-Bay Matrix Generator (`#gridModalOverlay`)

The Multi-Bay Matrix Generator creates entire structural grid layouts in a single operation.

```mermaid
graph TD
    Inputs["Inputs: X-Bays (e.g. 6000, 6000, 6000) & Y-Bays (e.g. 8000, 8000)"] --> Gen[Matrix Engine]
    Gen --> Grids[Creates GridLineEntities with Alphanumeric Bubbles 1, 2, 3... and A, B, C...]
    Gen --> AutoCol[Optional: Auto-Insert ColumnEntity at Every Intersection]
```

### Key Capabilities:
- **Comma-Separated Bay Spacings:** Enter arbitrary bay dimensions for X (e.g. `6000, 7500, 6000`) and Y (e.g. `8000, 8000`).
- **Alphanumeric Bubble Tagging:** Automatically labels vertical X-bays numerically (`1, 2, 3...`) and horizontal Y-bays alphabetically (`A, B, C...`).
- **Dual Grid Bubbles:** Configurable bubble placement (`'both'`, `'end'`, `'start'`, `'none'`).
- **Auto-Place Structural Columns:** Automatically places the active structural column profile at every resulting grid line intersection on layer `S-COLS`.
- **Synchronized Multi-Bubble Dragging:** Dragging any grid bubble stretches all aligned collinear grid lines in unison.

---

## 5. Floor Pattern Studio (`#floorStudioOverlay`)

The Floor Pattern Studio applies procedural architectural floor finishes and joint patterns to room boundary polygons.

### Material Finish Presets:
- **Wood Plank (`'wood_plank'`):** Staggered hardwood planks with authentic wood grain base wash (`#d97706`).
- **Marble Tile (`'marble_tile'`):** Large format marble slabs (`600x600mm`, `800x800mm`) with soft stone tone.
- **Terrazzo (`'terrazzo'`):** Seamless composite flooring with subtle mineral aggregates.
- **Concrete Slab (`'concrete'`):** Industrial polished concrete with construction joint scoring.
- **Chevron & Herringbone:** $45^\circ$ angled parquet flooring joints.

### Boundary Detection Engine (`detectRoomBoundary`):
1. **Existing Room Boundary Adoption:** Clicking inside an existing `RoomTagEntity` instantly adopts its verified boundary polygon.
2. **Raycasting Boundary Detection:** Shoots 360 radial rays from the click point to find inner wall surfaces, calculating exact geometric corner intersections for L-shaped and irregular rooms.

---

## 6. Annotation & Scale Presets Manager (`#presetPanel`)

The Right Dock Presets Manager controls global drafting scales, dimension styles, and the 4-tier architectural text hierarchy.

### 4-Tier Architectural Text Hierarchy:

```mermaid
graph TD
    T[Title: 4.0mm] --- SheetTitles["Sheet Titles, Drawing Titles (1:100 -> 400mm)"]
    ST[Subtitle: 3.0mm] --- RoomTitles["Room Names, Section Titles (1:100 -> 300mm)"]
    B[Body: 2.0mm] --- Dims["Standard Dimensions, Notes (1:100 -> 200mm) [Default]"]
    M[Minor: 1.5mm] --- Secondary["Sub-labels, Material Tags (1:100 -> 150mm)"]
```

### Dual-Space Annotative Sizing Rules:
- **Model Space:** Annotation text and arrowheads scale by `dimScale` (e.g. at 1:100 scale, a 2.0mm body dimension draws with 200mm world text height).
- **Layout Paper Space:** Annotations render at constant physical paper millimeters via $S = 1/\text{viewportScale}$, guaranteeing exact physical sizing on printed sheets regardless of viewport zoom.

---

## 7. Multi-Sheet Paper Space Layout Grid

ZyneCAD supports multi-sheet drawing sets (Page 1, Page 2, Page 3, ...) organized in a continuous Paper Space layout canvas.

### Standard Sheet Sizes Supported:
- **ISO A-Series:** `A4` ($297 \times 210\text{mm}$), `A3` ($420 \times 297\text{mm}$), `A2` ($594 \times 420\text{mm}$), `A1` ($841 \times 594\text{mm}$), `A0` ($1189 \times 841\text{mm}$).
- **ANSI / ARCH Series:** `ARCH A` ($9 \times 12"$), `ARCH B` ($12 \times 18"$), `ARCH C` ($18 \times 24"$), `ARCH D` ($24 \times 36"$), `ARCH E` ($36 \times 48"$).

### Layout Arrangement & Viewport Normalization:
- **Grid Layout Algorithm (`arrangeLayoutsInGrid`):** Arranges sheets cleanly with standard margins and negative Y-axis offsets ($oy_K = \text{topY} - \text{paper.h}$).
- **Automatic Misplaced Viewport Normalization (`reconcileLayoutEntities`):** Detects floating viewports created outside valid sheet margins and automatically centers them on their assigned parent sheet.
- **Inter-Sheet Drag & Drop:** Viewports and paper annotations dragged across sheet boundaries are automatically rebound to the destination sheet with corrected origin offsets.

---

## 8. Modern Architectural CAD Home Screen & Workspace Dashboard (`#homeScreen`)

The Home Screen provides a modern, full-screen 3-column architectural project dashboard and management hub, replacing legacy modal dialogues with an interactive AEC workspace.

```mermaid
graph TD
    Home[Home Screen Container: #homeScreen] --> Left[Left Sidebar: Workspaces, Navigation & Resources]
    Home --> Center[Main Area: Search, Sort, Filters, Project Gallery & Templates]
    Home --> Right[Right Panel: Workspace Stats, Quick Actions & Pro Status]

    Left --> NavTabs[My Models / Pinned / Archive]
    Left --> Discover[Templates / Tutorials / Docs]
    Left --> OpenLocal[Open Local File Action]
    
    Center --> SearchSort[Live Filter & Sort Selector]
    Center --> Cards[Interactive Project Cards with Real SVG Floor Plan Previews]
    Center --> Rename[Inline Double-Click Renaming & Minor Revision Bump]
    
    Right --> CloudStatus[Cloud Sync State & Counters]
    Right --> QuickActions[Drafting Settings / Open File / Return to Canvas]
```

### Key Capabilities & Architectural Features:
1. **3-Column Zero-Shadow Architecture:**
   - **Left Navigation Sidebar:** Space switcher dropdown (*Personal Workspace*, *Architecture Studio*), primary filtering tabs (*My models*, *Pinned*, *Archive*), discover resources (*Templates*, *Tutorials*, *Documentation*), and user profile footer.
   - **Top Actions & Filters Bar:** Real-time search query filtering, sort modes (*Last edited*, *Oldest*, *Name A-Z*, *Name Z-A*), grid vs. list view mode switcher, `Open local file` button, `Import` button, and `New model` CTA with starter templates dropdown.
   - **Center Gallery:** High-precision architectural project cards with metadata rows, status badges (*Cloud*, *Local*, *Pinned*, *Sample*), and 3-dots action menus (*Open*, *Pin*, *Duplicate*, *Rename*, *Archive*, *Delete*).
   - **Right Info & Stats Panel:** Active workspace description, live drawing counters, cloud synchronization state, quick actions, and Pro tier feature showcase card.

2. **Direct Inline Project Renaming & Revision Tracking:**
   - Double-clicking any project name (or choosing **Rename** from the 3-dots menu) transforms the title into an inline editable `<input>` field with auto-focus and text selection.
   - Pressing `Enter` or clicking outside (`blur`) commits the new name to `localStorage` / `CloudManager` and increments the minor revision (`v1.0` $\to$ `v1.1`), while `Escape` cleanly cancels editing.

3. **High-Precision Architectural Drawing Thumbnails:**
   - Project cards render crisp architectural vector drawings with double-line cavity walls, room partition walls, dashed door swing arcs, multi-pane windows, modular sectional sofas, dining sets, beds, room tags, and dimension strings (`14,200 mm`, `8,600 mm`).
   - Saved and opened drawings automatically capture high-resolution canvas snapshots via offscreen rasterization (`captureThumbnail`).

4. **Dual Light & Dark Theme System:**
   - Dedicated top-bar `Theme` toggle button switches the workspace seamlessly between Dark Mode and Light Mode (`data-theme="light"`), dynamically updating all cards, sidebars, badges, inputs, and SVG thumbnails.

5. **Desktop Electron (.exe) Window Controls:**
   - Dedicated top-right window controls (`#homeElectronWindowControls`) for the native `.exe` build with **Minimize**, **Maximize / Restore**, and **Close** (`✕`), synchronized with `window:isMaximized-change` IPC events.

6. **Direct "Open Local File" Integration:**
   - Dedicated **Open local file** buttons in the topbar, left sidebar, empty state, and right quick actions panel allow opening local `.dxf`, `.dwg`, and `.json` drawings from disk in 1 click.

---

## 9. Trimble SketchUp 3D Parametric Bridge Studio

The **SketchUp 3D Bridge Studio** provides a bidirectional link between ZyneCAD's precision 2D drafting engine and Trimble SketchUp's 3D freeform BIM environment.

```mermaid
graph TD
    Modal[SketchUp 3D Bridge Modal: #sketchupBridgeModal] --> Tab1[Tab 1: Export Plan to 3D]
    Modal --> Tab2[Tab 2: Import 2D Scaled Drawings]
    Modal --> Tab3[Tab 3: Plugin Setup & Workflow Guide]
    
    Tab1 --> ExportAction[Export .zyne3d with Wall/Opening Subdivision Data]
    Tab1 --> DownloadRBZ[Download zynecad_sketchup_bridge.rbz Extension]
    
    Tab2 --> ImportVector[Import .zyne2d / .json Vector Drawings]
    Tab2 --> AutoLayout[Auto-Generate Paper Space Layout Sheet: 1:50 / 1:100 / 1:200]
    
    Tab3 --> GuideSteps[4-Step Visual Installation & Modeling Walkthrough]
```

### Key Features & Workflow Capabilities:
1. **Parametric Wall Extrusion with Clean Opening Cuts:**
   - Exports wall coordinates, thickness, height, and hosted door/window parameters (width, height, sill height, header height).
   - In SketchUp, `wall_builder.rb` pushpulls solid left/right wall segments, bottom window sill walls, top lintels, and 3D door/window components with zero non-manifold boolean errors.
2. **2D Orthographic Vector Exporter from SketchUp:**
   - SketchUp Ruby script (`section_exporter.rb`) projects 3D model geometry onto 2D planes for Front, Rear, Left, Right Elevations or Section Cuts.
   - Automatically assigns standard CAD layers: `A-WALL-CUT` ($0.50\text{mm}$), `A-WALL-ELEV` ($0.25\text{mm}$), `A-OPEN-ELEV` ($0.18\text{mm}$), `A-ROOF-ELEV` ($0.25\text{mm}$), and `A-ANNO-LEVL` ($0.20\text{mm}$).
3. **Automatic Scaled Paper Space Layout Creation in ZyneCAD:**
   - Importing the 2D drawings into ZyneCAD can automatically generate an **A3/A1 Paper Space Layout Sheet**, insert a scaled **Viewport (1:50, 1:100, 1:200)**, center on the imported drawing, and insert architectural datum level tags!
4. **1-Click Extension Installation:**
   - Extension package available via direct 1-click download: `zynecad_sketchup_bridge.rbz`.
