# Arch2D

<p align="center">
  <img src="public/icon_512.png" alt="Arch2D Logo" width="160"/>
</p>

<p align="center">
  <strong>Professional 2D Computer-Aided Design (CAD) & Parametric Archviz Software</strong><br/>
  Free, open-source, web-first, and native for Windows.
</p>

<p align="center">
  <a href="LICENSE"><img alt="License" src="https://img.shields.io/badge/license-Apache%202.0-blue.svg"/></a>
  <img alt="Version" src="https://img.shields.io/badge/version-0.1.0-green.svg"/>
  <img alt="Platform" src="https://img.shields.io/badge/platform-Windows%20%7C%20Web%20%7C%20PWA-lightgrey.svg"/>
  <img alt="Built with" src="https://img.shields.io/badge/built%20with-HTML5%20Canvas%20%2B%20Electron%20%2B%20Vite-purple.svg"/>
</p>

---

## Download (v0.1.0 · Windows)

- **[Arch2D-0.1.0-Setup.exe (125.6 MB)](https://github.com/Archsuite/arch2d/releases/download/v0.1.0/Arch2D-0.1.0-Setup.exe)** — Windows 10/11 Setup Installer
- **[Arch2D-0.1.0-Setup.msi (139.3 MB)](https://github.com/Archsuite/arch2d/releases/download/v0.1.0/Arch2D-0.1.0-Setup.msi)** — Windows 10/11 MSI Installer
- Website: **[getarchsuite.com](https://getarchsuite.com)**

---

## Single Source of Truth (SSOT) Documentation Hub

Comprehensive architectural, entity, command, and developer specifications are available in the [`docs/`](docs/) directory:

- 🏛️ **[Master Documentation Hub](docs/README.md):** Complete navigation index and system overview.
- ⚙️ **[Core Architecture & Rendering](docs/ARCHITECTURE.md):** Single-canvas pipeline, coordinate transforms, viewport math, and state management.
- 📐 **[Entity & Geometry Reference](docs/ENTITY_REFERENCE.md):** Complete catalog of all 15+ 2D drafting, architectural, structural, and annotation entity classes.
- ⌨️ **[CLI Command & Hotkey Reference](docs/COMMAND_REFERENCE.md):** AutoCAD-compatible command aliases, snapping engine, polar tracking, and shortcuts.
- 🎨 **[Interactive Architectural Studios](docs/STUDIOS_AND_TOOLS.md):** Dynamic Door Studio, Window Creator Studio, Column Studio, Grid Matrix Generator, Floor Pattern Studio, and Layouts.
- 💾 **[DXF & Vector Export Specification](docs/DXF_AND_EXPORT_SPEC.md):** DXF AC1009 / R12 compatibility, 999 JSON metadata, native jsPDF vector pipeline, and SVG batch printing.
- ☁️ **[Cloud & Plugin Architecture](docs/CLOUD_AND_PLUGINS.md):** CloudManager provider pattern, Supabase, MPA/PWA setup, and Arch2D 3D preview.
- 🛠️ **[Developer Guide & Guardrails](docs/DEVELOPER_GUIDE.md):** Engineering standards, anti-regression rules, build workflows, and test execution.

---

## ✨ Key Capabilities & Features

### 1. Precision 2D CAD Drafting Suite
- **Complete 2D Geometry Engine:** Lines, Polylines with arc bulges, Rectangles, Circles, Arcs, Ellipses, Cubic Splines, and infinite construction XLines (`A-CONSTR`).
- **Precision Snapping (OSNAP):** Endpoint, Midpoint, Center, Intersection, Quadrant, Perpendicular, Tangent, and Nearest with spatial bounding-box indexing.
- **Drafting Constraints:** Ortho mode (`F8`), Polar tracking (`F10`) with $15^\circ/30^\circ/45^\circ/90^\circ$ increments, and Isometric drafting planes.
- **Comprehensive Modification Tools:** Move, Copy, Rotate, Scale, Mirror, Trim, Extend, Fillet, Chamfer, Offset, Explode, Array, and Match Properties.

### 2. Parametric Architectural & Structural BIM
- **Parametric Architectural Walls:** Multi-layer wall assemblies, automatic end capping, hosted opening cutout frames, and material poche patterns (`AR-CONC`, `ANSI31`, `Solid`).
- **Dynamic Door Studio:** 8 door styles (*Single, French Double, Bi-Fold, Sliding, Pocket, Barn, Pivot, Cased*), leaf styles, hardware trims, transoms, and 1-click **2D Elevation CAD generation**.
- **Window Creator Studio:** Recursive multi-panel sash division engine (`splitPanel`, `mergePanel`), per-panel operations (*Fixed, Awning, Casement, Hopper, Slider, Double-Hung, Louver*), and ISO dashed swing triangles.
- **Parametric Structural Column Studio:** 5 standard cross-sections (*Rectangular, Round Pier, Steel I/H-Beam, L-Corner, T-Junction*) with architectural poche fills.
- **Structural Grid & Bay Matrix Generator:** 1-click multi-bay structural grid generation with alphanumeric bubble tags and auto-column placement.
- **Floor Pattern Studio:** Procedural architectural floor finishes (*Wood Plank, Marble Tile, Terrazzo, Concrete, Chevron, Herringbone*) with 360-ray inner boundary detection.

### 3. Professional Annotation & Sizing Systems
- **Multi-Leader (MLeader) System:** Parametric leaders with 8 terminators, 4 keynote frames (*rectangle, circle bubble, capsule, none*), multi-branch convergence, and live floating multiline editor.
- **4-Tier Architectural Text Hierarchy:** Standardized typography scale (*Title 4.0mm, Subtitle 3.0mm, Body 2.0mm, Minor 1.5mm*) with dual-space annotative sizing.
- **Associative Dimensioning:** Linear, Aligned, Radial, Angular, Arc Length, and Ordinate dimensions.

### 4. Paper Space, Layouts & Multi-Sheet Publishing
- **Multi-Sheet Layout Canvas:** Support for full drawing sets (A0–A4, ARCH A–E) with automatic misplaced viewport normalization and inter-sheet drag & drop.
- **Infinite-Zoom Vector Pipeline:** Razor-sharp synchronous single-canvas vector rendering with viewport frustum culling.
- **Native jsPDF Vector Exporter:** High-fidelity vector PDF generation via `Canvas2PDFContext.js` with Sutherland-Hodgman mathematical line clipping.
- **SVG Batch Print Engine:** True-scale multi-sheet plotting with CTB plot style simulation (*acad.ctb, monochrome.ctb, grayscale.ctb*).

### 5. Interoperability & Cloud Ecosystem
- **AutoCAD DXF Compatibility:** Reads and writes AutoCAD Release 12 (AC1009) DXF with `999 plinth_metadata` JSON comment preservation for full round-trip parametric fidelity.
- **Arch2D 3D Preview Studio:** Procedural Three.js WebGL 2D-to-3D extrusion studio with PBR materials, solar sciagraphy lighting, section cuts, and PNG export.
- **Cloud Synchronization & PWA:** Supabase cloud database with offline local storage caching, non-blocking authentication, and desktop Electron packaging.

### 6. Modern Architectural Workspace & Project Hub
- **3-Column Project Dashboard:** Space switcher (*Personal Workspace*, *Architecture Studio*), navigation filters (*My models*, *Pinned*, *Archive*), templates hub, and workspace statistics.
- **Direct Inline Renaming & Auto-Versioning:** Double-click card title to edit inline; auto-saves and increments minor revisions (`v1.0` $\to$ `v1.1`).
- **High-Precision Floor Plan Thumbnails:** Real architectural vector previews with double cavity walls, door swing arcs, windows, furniture, room badges, and dimension lines.
- **Dual Light/Dark Theme System:** Instantaneous top-bar theme toggling adhering to CSS variables and zero-shadow architectural aesthetics.
- **Electron Window Controls & Local File Direct Loading:** Native Minimize, Maximize/Restore, and Close controls on the Home Screen, plus direct 1-click **Open local file** integration.

---

## 🚀 Quick Start (Development)

### Prerequisites
- [Node.js](https://nodejs.org/) v18 or newer
- npm

### 1. Clone & Install
```bash
git clone https://github.com/Archsuite/arch2d.git
cd arch2d
npm install
```

### 2. Run Web Development Server
```bash
npm run dev
```
Open `http://localhost:5173` in your browser.

### 3. Run Native Desktop App (Electron)
```bash
npm run electron:dev
```

### 4. Build Production Web Bundle
```bash
npx vite build
```

### 5. Build Windows Desktop Installer (.exe)
```bash
npm run electron:build
```
The installer is generated in `C:/Temp/arch2d-build/` and copied to `release/`.

---

## 📜 License

Copyright © 2026 **David Paul Sales**

Licensed under the **Apache License, Version 2.0**. See [`LICENSE`](LICENSE) for details.
