# ArchitectCAD Product & Licensing Roadmap

This document outlines the product architecture, licensing tiers, and monetization roadmap for **ArchitectCAD**.

---

## 1. Product Editions (Open-Core Model)

ArchitectCAD adopts the proven **Open-Core** architecture (similar to QCAD, GitLab, and Blender), providing a comprehensive, unrestrained 2D/3D drafting experience for free users while reserving large-scale commercial publishing and proprietary exchange formats for **ArchitectCAD Pro**.

```
┌─────────────────────────────────────────────────────────────┐
│                   ArchitectCAD Core (Free)                  │
│  • 100% Full 2D & 3D Drafting Tools (Home, Architecture,   │
│    Structural, MEP, Site, Presenter, 3D Engine)             │
│  • Full Precision Snaps, Ortho, Polar, Layers & Blocks      │
│  • Native Project Files (.acp) & Open DXF Export            │
│  • Up to 3 Layout Sheets per PDF Export                     │
│  • Subtle "Free Edition" Footer Watermark                   │
└──────────────────────────────┬──────────────────────────────┘
                               │ Upgrades to
                               ▼
┌─────────────────────────────────────────────────────────────┐
│                    ArchitectCAD Pro                         │
│  • Unlimited Multi-Sheet PDF Export (Full 50+ Page CD Sets) │
│  • Direct Native AutoCAD DWG Export (acadrust / DWG engine) │
│  • Revit-Style Clean Exploded Wall Pipeline (Miters & Cuts) │
│  • Native AutoCAD Hatch & TrueColor Poche Translation       │
│  • Automated Drawing Index & Sheet Set Manager              │
│  • Watermark-Free Professional Submittals                   │
│  • Team Cloud Collaboration & Priority Support              │
└─────────────────────────────────────────────────────────────┘
```

---

## 2. Feature Matrix: Free vs. Pro

| Feature Area | Free Edition | Pro Edition |
| :--- | :--- | :--- |
| **2D Drafting & Modeling** | Full & Unrestricted (All 44+ tools) | Full & Unrestricted |
| **Architecture / BIM Tools** | Parametric Walls, Doors, Windows, Stairs | Parametric Walls, Doors, Windows, Stairs |
| **Structural & MEP Tools** | Beams, Columns, Footings, Ducts, Pipes | Beams, Columns, Footings, Ducts, Pipes |
| **3D Visualization** | Integrated Three.js 3D Viewport | Integrated Three.js 3D Viewport |
| **Drawing Formats** | `.acp` (Native) & `.dxf` (Universal CAD) | `.acp`, `.dxf`, and **`.dwg` (Native Binary)** |
| **PDF Sheet Printing** | **Up to 3 Sheets / Pages per set** | **Unlimited Sheets / Batch Printing** |
| **PDF Watermark** | Subtle footer: *"Created with ArchitectCAD Free Edition"* | **None (100% Clean Commercial Submittals)** |
| **Wall CAD Decomposition** | Basic DXF polylines | **Clean Exploded Mitered Lines, Jamb Cuts & Hatches** |
| **AutoCAD Hatch Mapping** | Solid boundary fill | **Native Patterns (`ANSI31`, `AR-CONC`, `SOLID` TrueColor)** |

---

## 3. Commercial Rationale

1. **Viral Bottom-Up Adoption**:
   - Students, hobbyists, makers, and DIY builders rarely need more than 1–2 sheets for their drawings (e.g. Sheet 1: Floor Plan; Sheet 2: Elevations).
   - Because drafting tools are completely free without artificial cripples, users love the software and champion it on forums, universities, and social media.

2. **Natural Commercial Conversion**:
   - Real-world architectural construction documentation sets (CD Sets) are **15 to 60+ sheets** (Cover, Site, Plans, Sections, Elevations, Schedules, MEP, Structural).
   - Commercial architectural and engineering firms have billable rates of $120–$250/hour and cannot submit 3-page sets or watermarked drawings to municipal permit authorities or clients.
   - Pro pricing ($25–$45/month or $299 perpetual) pays for itself in less than 30 minutes of firm billable time.

---

## 4. Four-Layer Anti-Tamper Security Architecture

To prevent casual reverse-engineering or circumvention of licensing restrictions without degrading offline software usability:

1. **Layer 1: Subtle Footer Watermark (Primary Deterrent)**:
   - Free exports place a clean, professional micro-text string below the border line:
     `"Created with ArchitectCAD Free Edition — www.architectcad.com"`
   - Even if a user manually stitches multiple 3-page PDFs together with external tools, the watermark remains on every sheet. Commercial firms cannot legally submit watermarked drawings for municipal permits or client reviews.
2. **Layer 2: V8 Bytecode Compilation (`bytenode`)**:
   - In production Electron desktop builds, critical licensing checks, PDF multi-page collation, and DWG export bridges are compiled into V8 binary bytecode (`.jsc` files) instead of plain-text JavaScript.
   - Prevents casual text-editor patches in `app.asar`.
3. **Layer 3: Cryptographic Digital Signatures (Ed25519 / RSA)**:
   - Pro license keys are cryptographically signed payloads:
     `{ email, tier: "pro", expires: "2027-12-31", features: ["unlimited_pdf", "dwg_export"], signature: "..." }`
   - The application validates the signature against ArchitectCAD’s public key. Offline validation is 100% secure against key generators.
4. **Layer 4: Server-Side Validation in Cloud / SaaS**:
   - For web and cloud-connected users, `CloudManager` verifies active subscription status via Supabase Edge Functions before granting multi-sheet batch generation.

---

## 5. Development Milestones

- [x] **Milestone 1**: 2D/3D Drafting Core, Parametric Walls, Layers, Dimensioning, PDF Vector Engine (`Canvas2PDFContext`).
- [x] **Milestone 2**: **Native AutoCAD DWG/DXF Offline Pipeline** (`dwgdxf`/WASM binary conversion, MText formatting sanitization, TrueColor 420 support, and automatic dimension offset alignment).
- [ ] **Milestone 3**: **Custom AutoCAD `.pat` Hatch File Ingestion** (Parse custom `.pat` hatch files, render complex architectural poche patterns on canvas, and export vector geometry to PDF).
- [ ] **Milestone 4**: **Advanced Dynamic Block Action Matrices** (Support multi-axis stretching, visibility states, array actions, and lookup parameter matrices in nested blocks).
- [ ] **Milestone 5**: **Core Monolith Decoupling & Modular Domain Architecture** (Decompose `CADApplication.js` into modular controllers for Viewport, Dimensions, Snaps, Selection, and I/O to improve maintainability and parallel testing).
- [ ] **Milestone 6**: **Clean Exploded Wall Geometry Pipeline** (Parametric walls decomposed into clean mitered face lines, suppressed T-junction end caps, door/window jamb cuts, centerlines, and AutoCAD hatches in `AutoCADExporter.js`).
- [ ] **Milestone 7**: **`acadrust` DWG Export Integration** (Seamless binary `.dwg` generation bridge via `acadrust` / WASM / Electron helper).
- [ ] **Milestone 8**: **Freemium PDF Sheet Set Limit (3 Sheets)** with polite upgrade modal and free footer watermark.
- [ ] **Milestone 9**: **Pro Licensing & License Key Manager** (Ed25519 signature validator + CloudManager subscription sync).

---

## 6. Technical Excellence Milestones (Road to 10/10)

Detailed specifications for the three major architectural and engineering upgrades required to achieve world-class commercial CAD parity:

### 1. Custom AutoCAD `.pat` Hatch File Ingestion & Procedural Poche Rendering
- **Problem**: Drawings currently rely on solid, diagonal, and cross hatches. Real architectural submittals require industry-standard architectural poche patterns (e.g. concrete aggregate, earth, brick running bond, roof shake, gravel, parquet).
- **Architecture & Implementation Plan**:
  - **`.pat` Parser (`src/utils/HatchPatternParser.js`)**: Parse standard AutoCAD pattern syntax:
    ```
    *PATTERN_NAME, Description
    angle, x-origin, y-origin, delta-x, delta-y, dash1, dash2, ...
    ```
  - **Canvas Renderer**: Dynamically compute repeating vector stroke families clipped against boundary loops using Sutherland-Hodgman polygon clipping with pattern rotation (`angle`) and scale (`hatchScale`).
  - **Vector PDF Parity**: Delegate `.pat` vector line generation directly through `Canvas2PDFContext.js` without rasterizing to pixelated bitmaps.
  - **Bundled Architectural Library**: Pre-bundle standard architectural patterns (`AR-CONC`, `AR-B816`, `AR-RSHKE`, `EARTH`, `GRAVEL`, `ANSI31`, `ANSI32`, `SOLID`).

### 2. Advanced Dynamic Block Action Matrices & Parameter Sets
- **Problem**: Many commercial architectural, structural, and MEP blocks require dynamic parameters beyond simple single-axis linear stretching (e.g., doors with multiple swing angles, structural beams with stretch + array, plumbing fixtures with flip states).
- **Architecture & Implementation Plan**:
  - **Action-Parameter Relationship Graph (`src/entities/DynamicBlockEngine.js`)**:
    - **Visibility Parameter**: Allow multiple named visibility states (e.g. `"Plan - Swing 90°"`, `"Plan - Swing 45°"`, `"Plan - Closed"`) toggling child entity visibility.
    - **Polar Stretch Action**: Allow simultaneous stretching and rotation of sub-elements (e.g. adjustable architectural louvers or directional tags).
    - **Array Action**: Dynamically repeat sub-entities (e.g. balusters, rebar stirrups, parking stalls) as an offset parameter increases.
    - **Lookup Tables**: Provide pre-defined dimension sets (e.g. Standard Door Widths: 700mm, 800mm, 900mm, 1000mm) accessible via an on-canvas grip dropdown.
  - **Property Panel & Grip Integration**: Display dynamic parameter handles (cyan arrows, blue grips, visibility flip arrows) directly on selected `InsertEntity` instances.

### 3. Core Monolith Decoupling & Modular Domain Controllers (`CADApplication.js`)
- **Problem**: `CADApplication.js` has grown past 69,000 lines (3.2 MB). While fast and robust, having tool event handlers, geometry mutation, canvas rendering passes, UI modals, and file I/O intertwined in one file slows down code inspection and increases cross-system regression risk for developers and AI agents.
- **Architecture & Implementation Plan**:
  - **Domain Controller Decomposition**: Extract cohesive sub-systems into dedicated controller classes instantiated by and bound to the root application:
    - **`DimensionController`**: Dimension entity creation, associative snap tracking, offset calculations, text formatting, and grip alignment.
    - **`ViewportController`**: Model/Paper space transforms, frustum culling calculations, pan/zoom animations, zoom-extents math, and multi-sheet layout tab switching.
    - **`SnapController`**: OSNAP spatial indexing (BVH/QuadTree), point projection, polar tracking ray intersections, and ortho constraint locks.
    - **`SelectionController`**: Hit-testing, single/window/crossing selection marquees, grip drag states, and batch property mutations.
    - **`IOPipelineController`**: Orchestration of DWG/DXF/PDF/SVG file reading, worker task dispatch, and format conversions.
  - **Preserve Single Canvas Invariant**: Maintain the unified synchronous `renderFrame()` loop while delegating pass-specific rendering logic cleanly to domain modules.

