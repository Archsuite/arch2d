# ZyneCAD Documentation Hub (Single Source of Truth)

Welcome to the canonical documentation for **ZyneCAD** (formerly Plinth CAD / DSA CAD), a professional-grade, high-performance 2D Computer-Aided Design (CAD) software built with modern web technologies (HTML5 Canvas, Vanilla JavaScript, Vite) and packaged natively for Windows via Electron, as well as deployable as a high-performance web/PWA SaaS application.

This documentation suite serves as the **Single Source of Truth (SSOT)** for architects, CAD technicians, core developers, plugin authors, and AI agent systems.

---

## 📚 Documentation Index

```
docs/
├── README.md                 # This Index & Master Navigation Hub
├── ARCHITECTURE.md           # Core Engine, Single-Canvas Rendering, Transforms & State Architecture
├── ENTITY_REFERENCE.md       # Complete Entity Catalog (Geometry, Math, Grips, Draw Passes & DXF)
├── COMMAND_REFERENCE.md      # Complete CLI Commands, Shortcuts, Snapping & Drafting Workflows
├── STUDIOS_AND_TOOLS.md      # Interactive Studios (Door, Window, Column, Grid, Floor, Presets, Layouts)
├── DXF_AND_EXPORT_SPEC.md    # DXF R12 + 999 Metadata, jsPDF Vector Exporter & SVG Batch Print
├── CLOUD_AND_PLUGINS.md      # CloudManager Provider Pattern, Supabase, PWA & Zyne3D Plugin
└── DEVELOPER_GUIDE.md        # Architecture Guardrails, Anti-Patterns, Build, Test & Release Protocol
```

---

## 🗺️ System Overview at a Glance

```mermaid
graph TD
    A[UI Layer: Top Ribbon, Left Dock, Bottom Dock, CLI & Dynamic Input] --> B[CADApplication Core Monolith]
    
    B --> C[Single-Canvas Synchronous Vector Rendering Pipeline]
    C --> C1[cadCanvas Context 2D]
    
    B --> D[Geometry & Entity Engine: src/entities/Geometry.js]
    D --> D1[2D Drafting Primitives: Line, Polyline, Arc, Circle, Rect, Spline]
    D --> D2[Architectural BIM: ParametricWall, ParametricOpening, RoomTag, FloorEntity]
    D --> D3[Structural BIM: ColumnEntity, GridLineEntity]
    D --> D4[Annotations: DimensionEntity, LeaderEntity MLeader, TextEntity]
    D --> D5[Paper Space: ViewportEntity]
    
    B --> E[Precision Drafting Systems: src/systems/]
    E --> E1[SnapSystem: End, Mid, Center, Int, Quad, Perpendicular, Polar, Ortho]
    E --> E2[UndoManager: Atomic Transaction Stack]
    E --> E3[ToolManager & UIManager]
    
    B --> F[I/O & Vector Export Engine: src/io/]
    F --> F1[DXFHandler: AutoCAD AC1009 R12 + 999 Comment JSON Metadata]
    F --> F2[Canvas2PDFContext: High-Fidelity jsPDF Vector Exporter]
    F --> F3[SVG Batch Print Engine]
    
    B --> G[Cloud & Backend: src/systems/CloudManager.js]
    G --> G1[SupabaseProvider & Cloud DB / Auth]
    G --> G2[Offline Caching & Local Storage Fast-Path]
    
    B --> H[External Plugins: plugin/ & arch-manage/]
    H --> H1[Zyne3D: Realtime Parametric WebGL 3D Archviz Studio]
```

---

## 🚀 Quick Reference Guides

### For Users & CAD Technicians
- **[Architectural CAD Home Screen & Workspace Hub](STUDIOS_AND_TOOLS.md#8-modern-architectural-cad-home-screen--workspace-dashboard-homescreen):** Modern 3-column project dashboard, workspaces, inline renaming, real floor plan thumbnails, and local file operations.
- **[CLI Command Reference](COMMAND_REFERENCE.md):** Complete AutoCAD-compatible aliases (`L`, `PL`, `REC`, `C`, `A`, `WALL`, `DOOR`, `WINDOW`, `COLUMN`, `GRID`, `DIM`, `LE`, `MLEADER`, `TRIM`, `EXT`, `F`, `O`, `M`, `CP`, `RO`, `SC`, `MI`, etc.).
- **[Architectural Studios](STUDIOS_AND_TOOLS.md):** Guides on using the Dynamic Door Studio, Window Creator Studio, Structural Column Studio, Structural Grid Matrix Generator, Floor Texture Studio, and Annotation Presets.
- **[Paper Space & Multi-Page Layouts](STUDIOS_AND_TOOLS.md#7-multi-sheet-paper-space-layout-grid):** Setting up sheets (A0–A4, ARCH A–E), placing viewports, setting scales (1:50, 1:100), and printing.

### For Developers & Maintainers
- **[Core Architecture & Rendering](ARCHITECTURE.md):** Deep dive into the single-canvas rendering pipeline, screen-to-world coordinate transforms, viewport math, and undo transaction stacks.
- **[Entity Class Catalog](ENTITY_REFERENCE.md):** Technical specification of every entity class in `Geometry.js`, constructor signatures, grip dragging behavior, bounding box math, and serialization.
- **[DXF & Export Specification](DXF_AND_EXPORT_SPEC.md):** Group code standards, layout mapping (`410`), and `999 plinth_metadata` custom JSON serialization.
- **[Developer Guide & Guardrails](DEVELOPER_GUIDE.md):** Critical rules from `.agents/AGENTS.md`, bug prevention principles, build workflows, and test execution.

---

## 🔒 Cardinal Architectural Rules (SSOT Guardrails)
1. **Single Canvas Rendering:** ALWAYS use the single `cadCanvas`. Never split rendering into a draft canvas and main canvas.
2. **DOM as Source of Truth:** Drawing tools read properties from the live DOM (`document.getElementById`). UI presets must update the DOM and invoke `renderFrame()`.
3. **Spacebar Command Execution:** Spacebar must always execute commands identically to the Enter key.
4. **Dimension Dragging Normals:** In HTML Canvas (inverted Y), normal vectors for dimension offsets must strictly be $n_x = -dy/l, n_y = dx/l$.
5. **No `doc.clip()` in jsPDF:** Use Sutherland-Hodgman mathematical line clipping for PDF vector exports.
6. **Zero Emojis in UI:** Use clean, minimal Lucide/Feather vector `<svg>` icons across all buttons, dialogs, and table headers.

---

*Maintainers: Whenever new features, entities, or core engine modifications are committed, update this documentation suite to maintain 100% synchronization with the codebase.*
