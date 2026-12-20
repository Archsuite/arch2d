# ZyneCAD Developer Guide & Architecture Guardrails (Single Source of Truth)

This document establishes the official engineering standards, architectural guardrails, anti-regression rules, testing practices, and build/release workflows for developers and AI agent systems working on **ZyneCAD**.

---

## 1. Directory Structure & Source Code Layout

```
d:/myCADapp/
├── src/
│   ├── app/
│   │   ├── CADApplication.js       # Main orchestrator & monolithic canvas engine
│   │   ├── CADApplication.test.js  # Core application unit tests
│   │   └── DefaultLibrary.js       # Built-in architectural block definitions
│   ├── entities/
│   │   ├── Geometry.js             # All entity classes (Line, Wall, Opening, Column, Leader, etc.)
│   │   ├── TitleBlock.js           # Layout sheet title block generator
│   │   └── Geometry.test.js        # Geometric math and snap tests
│   ├── io/
│   │   ├── Canvas2PDFContext.js    # jsPDF vector exporter & Sutherland-Hodgman clipper
│   │   ├── DXFHandler.js           # DXF AC1009 R12 parser & serializer with 999 metadata
│   │   └── DXFHandler.test.js      # DXF round-trip serialization tests
│   ├── systems/
│   │   ├── SnapSystem.js           # Object snap (OSNAP) and spatial indexing engine
│   │   ├── UndoManager.js          # Atomic undo/redo transaction stack
│   │   ├── CloudManager.js         # Unified cloud/auth provider interface
│   │   ├── FloorTextureGenerator.js# Procedural floor pattern renderer
│   │   └── cloud/
│   │       ├── SupabaseProvider.js # Supabase cloud database & authentication
│   │       └── MockProvider.js     # Offline local storage provider
│   └── math/
│       └── Vec2.js                 # 2D Vector math primitives
├── plugin/
│   └── Zyne3D/                     # Isolated Three.js WebGL Realtime Archviz Studio
├── electron/
│   └── main.cjs                    # Electron native desktop wrapper & IPC handlers
├── public/                         # PWA manifest, service worker, icons
├── docs/                           # Single Source of Truth (SSOT) Documentation
├── dist/                           # Production web bundle output
├── release/                        # Compiled Windows .exe desktop installers
├── HANDOVER.md                     # Chronological session changelog
├── package.json                    # Dependencies & build scripts
└── vite.config.js                  # Multi-Page Application (MPA) configuration
```

---

## 2. Cardinal Architecture Rules & Anti-Regression Guardrails

These rules are derived from verified engineering lessons and must be strictly followed without exception:

### 1. Single Canvas Rendering Architecture
- **Rule:** ALWAYS use the single `cadCanvas` for rendering both committed geometry and active drafting previews/tools.
- **Anti-Pattern:** DO NOT attempt to optimize performance by splitting into a static `cadCanvas` and an interactive `draftCanvas`. Doing so causes frame desynchronization where geometry vanishes on cursor movement.

### 2. Viewport Storage Unification
- **Rule:** `VIEWPORT` entities must ALWAYS reside inside the primary `this.entities` array alongside all other geometry.
- **Anti-Pattern:** Never split viewports into a separate `this.viewports` array during save/load, as this breaks draw order partitioning and causes viewports to disappear from layout sheets.

### 3. Canvas Inverted-Y Normal Vector Math
- **Rule:** Because the HTML5 canvas uses an inverted Y-axis, World-space perpendicular normal vectors $(n_x, n_y)$ for dimension lines and leader shelves must strictly use:
  $$n_x = -\frac{dy}{L}, \quad n_y = \frac{dx}{L}$$
- **Anti-Pattern:** Using standard Cartesian normals $(\frac{dy}{L}, -\frac{dx}{L})$ causes grip handles to pull dimension lines in the exact opposite direction.

### 4. DOM as the Single Source of Truth for Presets
- **Rule:** Drawing tools (e.g. `Wall`, `Auto Dim`, `Text`, `Leader`) fetch formatting values directly from the DOM (`document.getElementById(...)`) during entity creation.
- **Workflow:** When changing presets in UI scripts, update the `.value` of the corresponding DOM elements and call `this.updateGlobalDimStyle()` followed by `this.render()`.

### 5. Vector PDF Export Clipping (Avoid `doc.clip()`)
- **Rule:** Never call `doc.clip()` in jsPDF because it is broken in current package versions and wipes out viewport linework.
- **Solution:** Use the mathematical **Sutherland-Hodgman line and polygon clipping algorithm** in `Canvas2PDFContext.js`.

### 6. Zero Emoji Icons in UI
- **Rule:** NEVER use emoji characters (e.g. 🎨, 🪵, ▦, 🛋️, 🧱, 🚪, 📐, 🏷️, ✂️, ⚙️) in UI buttons, dialogs, presets, or table headers.
- **Standard:** Use modern, precision vector `<svg>` icons (Lucide / Feather style: `width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"`).

### 7. Spacebar Command Execution
- **Rule:** The Spacebar must act identically to the Enter key for executing CLI commands and dynamic coordinate inputs.
- **Guardrail:** Never remove `e.key === ' '` from `#cmdInput` or `#dynInput` keydown event handlers.

### 8. Continuous Drawing State
- **Rule:** Tools like Line, Polyline, Wall, Rectangle, and Column must remain active for continuous drafting after completing an element.
- **Guardrail:** At the end of creation, call `this.setTool(this.currentTool)` instead of resetting to `'select'`.

---

## 3. Quality Assurance & Syntax Verification

Before concluding any code modifications, always verify JavaScript syntax across modified files using `node -c`:

```powershell
# Syntax Check Protocol
node -c src/entities/Geometry.js
node -c src/app/CADApplication.js
node -c src/io/Canvas2PDFContext.js
node -c src/io/DXFHandler.js
node -c src/systems/SnapSystem.js
node -c src/systems/CloudManager.js
```

### Running the Test Suite:
```powershell
npm test
```

---

## 4. Build, Packaging & Release Protocol

### 1. Production Web Bundle (`dist/`):
```powershell
npx vite build
```
*Compiles all MPA entry points (`index.html`, `app.html`, `login.html`, `signup.html`) to `dist/`.*

### 2. Windows Desktop Installer (`release/`):
```powershell
npm run electron:build
```
*Builds the NSIS desktop installer into `C:/Temp/zynecad-build/`. Copy the final `.exe` to [`d:/myCADapp/release/ZyneCAD-0.1.0-beta.11-Setup.exe`](file:///d:/myCADapp/release/).*

### 3. Zyne3D Standalone Archviz Plugin Installer:
```powershell
npm run build:plugin:3d
```
*Builds the dedicated standalone plugin installer to [`d:/myCADapp/release/Zyne3D-Plugin-Setup.exe`](file:///d:/myCADapp/release/Zyne3D-Plugin-Setup.exe).*

---

## 5. End of Session Handover Protocol

At the conclusion of every development session, follow this step-by-step handover sequence:

1. **User Verification Checkpoint:** Launch `start_test_server.bat` ONLY when requested by the user, and ask the user to verify new features.
2. **Update Installers & Web Build:** Execute `npx vite build` and `npm run electron:build`.
3. **Update Handover Notes:** Append a complete session summary, feature breakdown, and next steps to [`HANDOVER.md`](file:///d:/myCADapp/HANDOVER.md).
4. **Synchronize SSOT Documentation:** Update the corresponding specifications in [`docs/`](file:///d:/myCADapp/docs/) whenever entities, commands, or architectural subsystems are modified.
