# ZyneCAD Cloud, SaaS & Plugin Architecture (Single Source of Truth)

This document details the cloud backend architecture, authentication lifecycle, Multi-Page Application (MPA) routing, Progressive Web App (PWA) configuration, and the **Zyne3D Archviz Studio** procedural plugin in **ZyneCAD**.

---

## 1. Cloud Architecture & Provider Pattern (`CloudManager.js`)

All authentication, cloud project persistence, and database interactions route through [`src/systems/CloudManager.js`](file:///d:/myCADapp/src/systems/CloudManager.js). Direct database queries are never written inside `CADApplication.js` or UI scripts.

```mermaid
graph TD
    App[CADApplication / UI Handlers] --> CM[CloudManager.js Interface]
    CM --> ProviderChoice{Provider Strategy}
    ProviderChoice -->|Online SaaS / Cloud Mode| SP[SupabaseProvider.js]
    ProviderChoice -->|Offline / Demo Mode| MP[MockProvider.js / LocalStorage]
    
    SP --> SupabaseDB[(Supabase PostgreSQL & Auth)]
    SP --> Cache[(LocalStorage Fallback Cache)]
```

### Supported Provider Methods:
```typescript
interface ICloudProvider {
  login(email: string, pass: string): Promise<UserSession>;
  signup(email: string, pass: string, name: string): Promise<UserSession>;
  logout(): Promise<void>;
  getActiveUser(): UserSession | null;
  saveProject(id: string, name: string, data: any): Promise<boolean>;
  loadProject(id: string): Promise<any>;
  listProjects(): Promise<ProjectSummary[]>;
  deleteProject(id: string): Promise<boolean>;
}
```

### Critical Resiliency & Security Guardrails:

#### 1. Non-Blocking Sign Out & Timeout Guards
`logout()` wraps external network calls in a strict **1.0s `Promise.race` timeout** and forcefully purges local storage tokens (`sb-*-auth-token`, `zynecad_owner_session`) in a `finally` block. This ensures logout is instantaneous and never freezes the desktop app on spotty network connections.

#### 2. Owner Fast-Path & Offline Developer Bypass
A verified offline fast-path exists in `SupabaseProvider.login()` for the developer/owner account (`dsalesarchitect@gmail.com`) using encrypted local session tokens (`zynecad_owner_session`), guaranteeing uninterrupted development during offline travel or server maintenance.

#### 3. Cloud-First Project Synchronization
When loading or saving projects, the engine always queries Supabase first when online, refreshes the local cache, and gracefully falls back to local storage only if network errors occur.

---

## 2. Multi-Page Application (MPA) Architecture

ZyneCAD is structured as a Multi-Page Application (MPA) bundled via Vite.

```mermaid
graph LR
    Index["index.html (Marketing & Video Hero)"] --> Login["login.html (Auth Portal)"]
    Index --> Signup["signup.html (Registration)"]
    Login --> App["app.html (Main CAD Workspace)"]
    Signup --> App
```

### Entry Point Bundle Mapping (`vite.config.js`):
```javascript
// vite.config.js
export default defineConfig({
  base: './',
  build: {
    rollupOptions: {
      input: {
        main: path.resolve(__dirname, 'index.html'),
        app: path.resolve(__dirname, 'app.html'),
        login: path.resolve(__dirname, 'login.html'),
        signup: path.resolve(__dirname, 'signup.html')
      }
    }
  }
});
```

> [!IMPORTANT]
> **Vite MPA Rule:** All HTML entry points MUST be explicitly declared in `rollupOptions.input`. Failure to list an HTML page will cause Vite to drop the page during production `npm run build`.

---

## 3. Progressive Web App (PWA) & Service Worker

ZyneCAD functions as a standalone Progressive Web App (PWA) on desktop and mobile web browsers.

### Service Worker Strategy (`public/sw.js`):
The service worker uses a **Network-First, fallback to cache** strategy:
```javascript
self.addEventListener('fetch', (event) => {
  event.respondWith(
    fetch(event.request).catch(() => caches.match(event.request))
  );
});
```

> [!NOTE]
> **Why Network-First:** A 'Cache-First' strategy aggressively hijacks Cloudflare Pages and Supabase OAuth callback routes. The Network-First strategy ensures users always receive the latest application code while maintaining offline resilience.

---

## 4. Zyne3D Realtime Parametric Archviz Plugin

The **Zyne3D Archviz Studio** is a procedural 2D-to-3D synthesis engine that transforms 2D CAD floor plans into interactive 3D architectural models in real time.

```mermaid
flowchart TD
    CAD[2D CAD Floor Plan: CADApplication.js] --> Serializer[arch-manage/Zyne3D.js Serializer]
    Serializer --> Synth[Zyne3DGenerator.js 3D Synthesis]
    
    Synth --> Walls[3D Extruded Walls + Sill/Lintel Partitioning]
    Synth --> Openings[3D Door & Window Frames + Translucent PBR Glazing]
    Synth --> Slabs[3D Floor Slabs + Architectural Material Finishes]
    Synth --> Columns[3D Structural Columns & Pillars]
    
    Walls & Openings & Slabs & Columns --> WebGL[Three.js WebGL Scene Studio: plugin/Zyne3D/]
```

### Complete Codebase Isolation:
All Three.js WebGL rendering, PBR shaders, solar lighting, and 3D geometry math reside strictly in [`d:/myCADapp/plugin/Zyne3D/`](file:///d:/myCADapp/plugin/Zyne3D/), completely isolated from core 2D CAD logic.

### Parametric 2D-to-3D Synthesis Engine (`Zyne3DGenerator.js`):
1. **Wall Extrusion & Opening Division:** Extrudes 2D `ParametricWallEntity` segments into $2.80\text{m}$ walls. For hosted doors and windows, it automatically divides the wall body into a **Bottom Sill Wall**, a **Top Lintel Wall**, and an integrated **3D Frame** with translucent glass.
2. **Floor Slab Synthesis:** Converts `RoomEntity` boundary polygons into extruded 3D floor slabs with assigned materials (*Natural Oak Wood, Polished Marble, Terrazzo, Ceramic Tile, Brushed Concrete*).
3. **Structural Column Extrusion (`COLUMN_3D`):** Converts 2D `ColumnEntity` cross-sections into full-height 3D structural columns and steel pillars.
4. **Zero-Idle Rendering Engine:** Replaces continuous animation loops with an event-driven dirty-check render cycle, dropping idle CPU/GPU usage to **$0.0\%$**.
5. **Architectural Sciagraphy & Section Cut:** Includes interactive solar position controls (sun altitude & azimuth), physically-based shadows, ACES color grading, live horizontal/vertical section cut planes, and 1-click **Export 4K Render PNG**.

### Standalone Plugin Packaging:
- Independent `electron-builder.json` configuration in `plugin/Zyne3D/`.
- Build Command: `npm run build:plugin:3d`.
- Output Installer: [`d:/myCADapp/release/Zyne3D-Plugin-Setup.exe`](file:///d:/myCADapp/release/Zyne3D-Plugin-Setup.exe) ($108.4\text{ MB}$).

---

## 5. Trimble SketchUp 3D Parametric Bridge Plugin (`plugin/SketchupBridge/`)

The **ZyneCAD $\longleftrightarrow$ SketchUp Bidirectional Bridge** provides a seamless round-trip CAD-to-BIM modeling and 2D drawing generation pipeline.

```mermaid
flowchart LR
    subgraph ZyneCAD ["ZyneCAD 2D CAD & BIM"]
        Z_Plan["2D Floor Plan (Walls, Openings, Slabs, Columns)"]
        Z_Bridge["SketchupBridge.js (Export .zyne3d / Import .zyne2d)"]
        Z_Sheets["Auto-Generated Paper Space Layout Sheets (1:50, 1:100)"]
    end

    subgraph SketchUp ["Trimble SketchUp (Ruby Extension)"]
        SK_Tool["ZyneCAD 3D Sync Toolbar (zynecad_bridge.rbz)"]
        SK_Builder["wall_builder.rb (Subdivision PushPull Generator)"]
        SK_Model["User 3D Modeling (Roofs, Facades, Massing)"]
        SK_Export["section_exporter.rb (2D Vector Section & Elevation Slicer)"]
    end

    Z_Plan --> Z_Bridge
    Z_Bridge -->|"1. Export Plan (.zyne3d)"| SK_Tool
    SK_Tool --> SK_Builder
    SK_Builder -->|"2. Watertight Extruded Walls"| SK_Model
    SK_Model --> SK_Export
    SK_Export -->|"3. 2D Vector Linework & CAD Layers"| Z_Bridge
    Z_Bridge --> Z_Sheets
```

### 1. Watertight Wall Subdivision with Clean Opening Cuts (`wall_builder.rb`)
- Solves non-manifold mesh collisions and boolean errors by subdividing walls along their baseline before extrusion:
  - **Left & Right Solid Wall Segments:** Extruded from ground to ceiling ($Z = 0 \to H$).
  - **Bottom Window Sill Wall:** Extruded from ground to sill height ($Z = 0 \to \text{Sill}$).
  - **Top Lintel Wall:** Extruded from header height to ceiling ($Z = \text{Header} \to H$).
  - **Parametric 3D Components:** Places door frames/leaves on `A-DOOR` and window sashes/glass on `A-GLAZ`.

### 2. 2D Orthographic Vector Drawings & Automatic CAD Layers (`section_exporter.rb`)
- Projects 3D model edges from any orthographic camera angle (Front, Rear, Left, Right) or active `SectionPlane`.
- Assigns standard architectural CAD layers:
  - `A-WALL-CUT` ($0.50\text{mm}$ cut profiles through solid masonry, concrete, and framing).
  - `A-WALL-ELEV` ($0.25\text{mm}$ exterior wall and projection lines).
  - `A-OPEN-ELEV` ($0.18\text{mm}$ window frames and door panels).
  - `A-ROOF-ELEV` ($0.25\text{mm}$ roof ridges, eaves, and slope linework).
  - `A-ANNO-LEVL` ($0.20\text{mm}$ architectural datum level marks).

### 3. Instant Scaled Paper Space Layout Generation in ZyneCAD
- When importing `.zyne2d` / `.json` / `.dxf` from SketchUp into ZyneCAD:
  - Automatically commits linework to Model Space.
  - Automatically creates a new Paper Space Layout Sheet (e.g. `A3`), adds an architectural Viewport centered on the drawing, sets the target scale (**1:50**, **1:100**, or **1:200**), and creates standard Title Block tags.

### 4. 1-Click Installation Package:
- Packed as a standard SketchUp Extension archive: [`d:/myCADapp/public/zynecad_sketchup_bridge.rbz`](file:///d:/myCADapp/public/zynecad_sketchup_bridge.rbz).
- Install directly inside SketchUp via **Window > Extension Manager > Install Extension**.

