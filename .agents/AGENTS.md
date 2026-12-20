# CAD Rendering Architecture Rules
1. **Single Canvas Rendering**: ALWAYS use a single `cadCanvas` for rendering both the committed entities and the draft/preview tools. DO NOT attempt to optimize performance by splitting the rendering into a `cadCanvas` and a `draftCanvas`. We previously tried to use a dual-canvas system and it resulted in a severe bug where entities disappeared on mouse movement because the two contexts were out of sync and wiping each other.
2. **State Management**: The `renderFrame()` loop must clear the canvas, draw the grid, draw all entities, and then draw tool previews (like crosshairs and snap markers) in a single synchronous pass.
3. **Viewport State Unification**: `VIEWPORT` entities must always be stored inside the main `this.entities` array alongside all other geometry. Never split viewports into a separate `this.viewports` array during file loading or saving, as this breaks the `renderFrame()` visibility pass and causes viewports to disappear from the layout canvas.

# Code Editing Rules
1. **Target Content Precision**: When replacing file content, ALWAYS ensure that the `TargetContent` does not unintentionally consume and delete adjacent variable declarations, loop initializations, or closing brackets that are not meant to be removed.
2. **Post-Edit Verification**: After editing complex logic blocks, always perform a quick syntax check using `node -c <filename>` to immediately catch any accidental syntax omissions before ending the turn or compiling.


# CAD Export & DXF Serialization Rules
1. **Unified Vector Exporter Pipeline**: All PDF vector exports MUST route through `Canvas2PDFContext.js` which delegates directly to `e.draw(pdfCtx, virtualTf, null, drawPass)` in `src/entities/Geometry.js`. Never write duplicate geometry math in `CADApplication.js`.
2. **Dual Export Engines**: The application uses two output engines: `Export PDF` (Native jsPDF vector exporter via `Canvas2PDFContext`) and `Print` (SVG document exporter).
3. **Viewport Bounding Box Centers**: When serializing `VIEWPORT` entities, their center coordinates (`cx`, `cy`) MUST be calculated using the midpoint `(e.p1.x + e.p2.x) / 2`. Do not calculate the center by adding positive width to `e.p1`, because `e.p1` is not guaranteed to be the minimum corner (e.g., if the user drew the viewport right-to-left).
4. **Multiple Layout Serialization**: DXF supports multiple Paper Space layouts. When writing or parsing DXF `space` properties, do not just read/write group code `67` (Paper Space flag) and hardcode `layout1`. You MUST read and write group code `410` (Layout Tab Name) to ensure entities stay in their correct layouts (e.g. `layout2`, `layout3`).
5. **jsPDF Vertical Baseline & Text Metrics**: In `Canvas2PDFContext.js`, font sizes in millimeters must be converted to PDF points via `mm * 2.83465` (`1 mm = 2.83465 pt`), ensuring text and dimensions render in true millimeter sizes matching layout paper space.
6. **AutoCAD Layout Compatibility**: When writing group code `410` for DXF serialization, you must write the human-readable Layout Name (e.g., `"Layout 1"`) rather than Plinth CAD's internal ID (`layout1`). AutoCAD will reject the entities if the string does not match the layout name exactly. When reading the DXF back, use the `999 plinth_metadata` to map the layout names back to internal IDs to ensure they render correctly in the active workspace.

# General Workflow & Tool Rules
1. **Spacebar Command Execution**: The Spacebar acts exactly like the Enter key to execute commands. Do NOT remove `e.key === ' '` from the `cmdInput` or `dynInput` keydown event listeners.
2. **Continuous Drawing Tools**: Tools like Line, Polyline, Rectangle, etc., must remain active for continuous drawing after completing a shape. Do NOT forcefully call `this.setTool('select')` at the end of drawing actions; instead, call `this.setTool(this.currentTool)` so the user can continue drawing without re-selecting the tool.
3. **Release Installer Location**: The `electron-builder` configuration outputs to `C:\Temp\plinthcad-build`. Ensure you ALWAYS manually copy the final `.exe` installer to the project's local release directory (`D:\myCADapp\release\`) so the user can access it, or otherwise update `package.json` to output there.

# Annotation & Dimensioning Rules
1. **Dimension Grip vs Draw Axis Alignment**: When calculating `this.offset` dragging behavior in `getGrips()`, the direction variables `nx` and `ny` MUST exactly map to the `nx` and `ny` directions used in `draw()` (before any `off` multipliers are applied). Failure to align these will result in an inverted grip (e.g., pulling the mouse up causes the dimension line to move down).
2. **Auto Dim Scaling Parity**: Features that automatically generate dimensions at a fixed distance (like Auto Dim) must multiply their raw UI offset value by the global `this.dimScale` upon creation. Otherwise, the text will scale up but the physical distance will remain static, causing the text to visually collide with the object.
3. **Annotative Scaling & DXF Meta**: Plinth CAD bypasses DXF dictionary complexities for Annotative Scales by keeping the `annotativeScales` array attached to the Entity and serializing it into the custom `metadata` object which is stringified and saved into the `999 plinth_metadata` DXF comment field. Do not try to write XRECORDs for Annotative Scale; rely on the existing 999 JSON metadata loader.
4. **Dimension Snap Separation**: Do not group `aligned` and `linear` dimension types together in `SnapSystem.js`. While `aligned` offset vectors use trigonometry (`dy/l`, `-dx/l`), `linear` dimensions are strictly constrained to X or Y axes (`entity.orientation === 'vertical' ? offset X : offset Y`). The snapping logic must mirror their specific `Geometry.draw()` coordinate implementations perfectly.

# PDF Export & Geometry Clipping Rules
1. **jsPDF Clipping Avoidance**: Never use doc.clip() in jsPDF because it is extremely unreliable in the current package version and will wipe out rendered geometry. Instead, rely on a robust mathematical midpoint-evaluation line-clipping algorithm to manually slice geometry against viewport boundaries.
2. **Cramer's Rule Intersection Signage**: When calculating parametric line intersections (like in clipLine), ensure the subtraction order in the algebraic numerator (ax - x1) matches the sign configuration of the determinant denominator dx*edy - dy*edx. An inverted numerator (x1 - ax) produces a negative parametric t value, causing lines that traverse forward to be mistakenly registered as negative.
3. **PDF Hatch Density Scaling**: When porting HTML Canvas hatch density formulas to the PDF exporter, never double-multiply by the Viewport Scale (pScale). Since PDF space coordinates are already scaled by pScale against World Coordinates, applying pScale again to the hatch interval step size will result in exponentially denser/sparser patterns that don't match the Canvas WYSIWYG view.
4. **Export Text Clipping**: Always ensure manual bounding box checks are performed on TEXT entities and DIMENSION labels against pClipPoly. Because text is not geometric strokes, mathematical line clippers cannot slice it; instead, calculate its insertion origin and completely discard the text call if the origin falls outside the viewport polygon.
5. **Linear Dimension Angle Override**: When exporting linear dimensions to PDF, completely override the native dx/dy arctangent rotation if e.orientation === 'vertical'. Strictly force the rotation to Math.PI/2 to prevent the dimension text from rotating diagonally when measuring off-axis snap points, preserving parity with the Canvas renderer.
6. **Multi-Viewport PDF Context Isolation**: When exporting a single page containing multiple viewports, `sharedPdfCtx` must NEVER carry clipping state, transform matrices, or state stacks across viewports or entities. Always call `sharedPdfCtx.reset(options)` before rendering each viewport, and ensure `renderEntityToJSPDF` wraps individual entity draws in a `try...finally` block that invokes `sharedPdfCtx.resetState()`. This prevents Viewport 1's clipping polygon from Cohen-Sutherland clipping out Viewport 2's linework.
7. **Spatial Index Frustum Query Fallback**: When querying `spatialIndex.search()` for model entities in `exportNativePDF`, if `candidates` is empty (`candidates.length === 0`), the exporter MUST fall back to `this.entities.filter(e => (e.space || 'model') === 'model' && e.type !== 'VIEWPORT' && e.type !== 'TITLEBLOCK')`. Never allow an empty search result to prematurely abort rendering when model entities exist.
8. **Layout Buckets Signature Defense**: `getLayoutEntityBuckets()` returns `{ buckets, modelEntities, get(key) }`. Consumers must safely access layout sheets using either destructuring `const { buckets } = this.getLayoutEntityBuckets()` or `this.getLayoutEntityBuckets().get(...)`.

# Block & Grouping Rules
1. **UndoManager Integration**: NEVER use `this.saveState()` to track object creation or manipulation in `CADApplication.js` because no such method exists. All history tracking MUST go through `this.undoManager.push({type: '...', ...})`. For example, use `{type: 'replace', removed: [...], added: [...]}` when creating a block to replace selected entities.
2. **InsertEntity Transformation**: The `InsertEntity` (Block Reference) class in `Geometry.js` handles its internal geometric transformations via `getTransformedEntities()`. When applying global modification commands (Move, Rotate, Scale, Mirror) in `CADApplication.js`, ALWAYS explicitly define a `case 'INSERT':` that directly alters the `InsertEntity`'s `position`, `rotation`, and `scale` properties, rather than attempting to loop over its child entities.
3. **Library Preview Thumbnails**: The Object Library manager relies on a dynamically generated <canvas> to render live geometry thumbnails of blocks via drawBlockPreviewToCanvas(block, canvas). Do NOT replace this logic with generic SVG or Emoji icons.
4. **Imported DXF Bounding Box Centering**: When importing arbitrary DXF files into the Library manager as blocks, the absolute bounds of the parsed entities MUST be evaluated. The block's basePoint must be set to the mathematical center (minX+maxX)/2, (minY+maxY)/2. Failure to do this will result in blocks placing thousands of units off-screen when the user inserts them.
5. **Dimension Screen-Space Normal Mapping**: Because the HTML canvas uses an inverted Y-axis (`-(p.y - cy)*scale`), World-space normals for dimension offset calculation in `getGrips` and `setGrip` must strictly use `nx = -dy/l` and `ny = dx/l` to calculate dragging offsets. If you accidentally use the standard geometric `dy/l, -dx/l` logic, the geometric grip will track perfectly, but the visual dimension line will draw in the exact opposite direction when dragged.
6. **Library Preview Canvas Crispness**: When generating dynamic `<canvas>` thumbnails for the object library (`drawBlockPreviewToCanvas`), NEVER let CSS flexbox scale the canvas buffer implicitly (`style.flex="1"` alone) without matching the native `canvas.width` and `canvas.height`. This results in severely "messy", pixelated, muddy strokes. Always use high-DPI buffers (e.g., `240x160`) paired with CSS `style.width="100%"` and `style.objectFit="contain"`, and ensure `ctx.lineWidth` scales up accordingly.

# Annotation Presets & UI State Rules
1. **DOM as Source of Truth**: Plinth CAD uses the HTML DOM as the definitive source of truth for Annotation properties. The drawing tools (e.g., `Auto Dim`, `Text`, `Smart Dim`) fetch properties like `dimScale`, `globalDimFont`, and `dimPrecision` directly via `document.getElementById(...)` during entity creation. Do NOT refactor these tools to read from a detached Javascript state object (`this.appSettings`), as it will decouple the UI from the renderer.
2. **Applying Presets**: When building features that change bulk settings (like the Annotation Preset Manager), you MUST directly update the `.value` of the respective HTML elements in the right-side Panel, and then call `app.updateGlobalDimStyle()` to force a render loop. The render loop (specifically `renderFrame`) will then pull the updated values from the DOM (e.g., `this.transform.globalDimScale = ...`) and apply them globally.
3. **Dual-Space Annotative Tag Sizing**: Floor plan tags (Room badges, Door circles, Window diamonds) MUST use dual-space sizing:
   - **Model Space:** Locked to `modelDisplayScale` (default: 75) when `lockModelTagScale !== false` so changing dimension presets never disrupts model drafting sizes.
   - **Layout Space (Paper Viewports):** Strictly annotative via $S = 1/\text{viewportScale}$, maintaining constant physical paper millimeters (`roomNamePaperHeight = 2.4mm`, `doorTagPaperRadius = 2.0mm`, `windowTagPaperOffset = 2.0mm`) on printed sheets.
4. **Global Tag Overrides & Live WYSIWYG Rendering**: Modal updates in `onTagSettingsParamChanged()` MUST sync directly to `this.appSettings.tagSettings` and immediately invoke `this.render()`. Room polygon zone washes MUST continue to render even when room text badges are toggled off.
5. **Linetype Scaling Parity**: Wall centerlines, door swings, and custom dashed linework MUST strictly use `const pScale = tf ? tf.scale : 1` paired with `ltScale = appSettings.linetypeScale || 1.0`. Never divide `tf.scale` by `viewportScale` because that breaks viewport scaling parity and causes microscopic dashes in layout viewports and vector PDF exports.

# Unit Architecture & Drawing Distance Rules
1. **World Space 1:1 Millimeter Invariant**: The application strictly stores all geometry coordinates (`p1`, `p2`, vertices, centers, etc.) in drawing millimeters (`1 unit = 1 mm`). NEVER scale, mutate, or alter existing model coordinates when the user changes drawing units or dimension presets. A 1000 mm entity remains physically identical in world coordinates, displaying as `1.000 m` in meters, `100.0 cm` in centimeters, `1000` in millimeters, and `3'-3 3/8"` in architectural feet/inches.
2. **Adaptive Unit-Aware Distance Input**: User input without explicit unit suffixes in `processCommand` and `parseLengthInput` must automatically scale by the active drawing unit (`this.getActiveDrawingUnit()`):
   - Decimal Millimeters (`mm`): `1000` -> 1000 mm
   - Decimal Meters (`m`): `1` -> 1000 mm (1m), `0.10` or `.10` -> 100 mm
   - Decimal Centimeters (`cm`): `100` -> 1000 mm (100cm)
   - Inches (`in`): `12` -> 304.8 mm, `1` -> 25.4 mm
   - Feet (`ft`): `1` -> 304.8 mm
   All interactive tools (Line, Polyline, Wall, Circle, Offset, Move, Stretch, Coordinates `@x,y`, Polar `@dist<ang`) must route distance parsing through `this.parseLengthInput()`.
3. **Explicit Suffix Precedence & Leading Decimals**: Explicit unit suffixes (e.g. `1m`, `0.10m`, `.10m`, `50cm`, `100mm`, `12"`, `.5"`, `3'-6"`) must always take precedence regardless of the active unit setting. Leading decimal numbers without leading zeros (e.g. `.10m`, `.5in`, `.5ft`) must parse correctly across all regex patterns in `UnitEngine.js`.
4. **Dimensionless Multiplier Protection**:
   - In `processCommand`, single number inputs for the `SCALE` command (e.g. typing `2` for 2x scale) must remain unitless scale factors (`parseFloat(parts[0])`) and NEVER be scaled by the active drawing unit.
   - In `UnitEngine.parseLengthInput()`, arithmetic multiplications with plain numbers (e.g. `2 * 1.5` in meters) must compute the dimensionless product (`3`) and scale once by the active unit (`3000 mm`).
5. **Universal Interchangeable Dimension Units & Custom Overrides**:
   - `DimensionEntity` must use `_isCustomUnitOverride` flag. When `_isCustomUnitOverride` is false, the entity dynamically inherits the document global unit format (`tf.globalDimUnitFormat`, `#dimUnitFormat`, or `appSettings.dimUnitFormat`).
   - Dimension presets must NEVER stamp hardcoded imperial unit formats onto metric entities when `_isCustomUnitOverride` is false.
   - `_isCustomUnitOverride` must always be preserved during serialization, deserialization, cloning, and undo/redo (`case 'modify_batch': ch.prop === 'unitFormat'`).

# Core Architecture & Monolith Rules
1. **CADApplication.js Monolith**: The application relies heavily on `CADApplication.js` as a monolithic core file that handles tool logic, drawing, and UI event callbacks. While there are separate files like `ToolManager.js` or `UIManager.js` in the `src/systems/` folder, always verify if a function is actually actively called/instantiated from `CADApplication.js` before modifying the external systems, as some might be orphaned or out of sync from a previous refactor. 

# Theme & CSS Architecture Rules
1. **CSS Custom Properties**: The theme system relies entirely on CSS Custom Properties (e.g. `--bg-dark`, `--text-primary`) defined in `style.css`. 
2. **Theme Toggling**: To toggle themes, apply the `data-theme="light"` attribute to `document.documentElement` (e.g. `document.documentElement.setAttribute('data-theme', 'light')`). Do NOT manually override inline styles using `setProperty()` in Javascript, as this is brittle and fails to cover hover states, input fields, and dynamic UI elements.

# Zero Shadow UI Rule
1. **No Shadows for Popups, Custom Tools, Modals, or Floating Windows**: NEVER apply dropshadows (`box-shadow`) to popup custom tools, tool dialogs, on-canvas HUD badges, modal windows, or floating panels. All custom UI popups, floating toolbars, dropdowns, and modal windows must use a crisp, flat architectural border aesthetic (`border: 1px solid var(--border); box-shadow: none !important;`).

# UI Layout & Ribbon Rules
1. **Vertical Dock Tool Rendering**: When implementing dense vertical docks, do NOT use `display: contents` on `.ribbon-stack-grid` because it breaks the `grid-template-columns` constraint and forces tools to flow infinitely. Instead, explicitly define `grid-template-columns: repeat(4, 1fr)` and ensure `.ribbon-bar.ribbon-left` has a sufficient width (e.g. 320px) to comfortably wrap the tools with their text labels.
2. **Inline Style Active Overrides**: NEVER use inline styles like `mBtn.style.color = 'var(--accent)'` to denote active states in Javascript if a CSS class like `.active` already governs it. Inline styles override CSS classes and lead to invisible text (e.g. cyan text on a cyan background). Always rely on `classList.add('active')`.
3. **Top Ribbon Vertical Height**: The Top Ribbon `.ribbon-bar.ribbon-top` uses a fixed `height`. When adding more rows of `.ribbon-btn-small` tools, ensure both the ribbon height (e.g. 115px) and `.ribbon-panel-content` `max-height` (e.g. 95px) are updated, or the bottom rows of tools will be cut off by `overflow: hidden`.

# Modern Minimal Iconography Rules
1. **Zero Emoji Icons in UI**: NEVER use emoji characters (e.g. 🎨, 🪵, ▦, 🛋️, 🧱, 🚪, ⬛, 📐, 📏, 🏷️, 🛁, 🍳, 🏛️, 🌿, 🚗, ✂️, 🔪, 🔗, ⚙️, 👁️, 🚫, ⚡, ↺, etc.) for UI buttons, dialog headers, presets, table columns, tabs, or status indicators. Emojis look amateurish and vary unpredictably across operating systems.
2. **Modern Minimal Vector SVG Icons**: ALWAYS use clean, precision vector `<svg>` icons styled with modern architectural CAD minimalism (e.g. Lucide/Feather aesthetic: `width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"`).

# Cloud & Backend Architecture Rules
1. **CloudManager Interface**: All authentication and database operations MUST route through CloudManager.js. Do not write raw Supabase queries inside CADApplication.js or the HTML UI files. The application uses a Provider pattern (SupabaseProvider, MockProvider) to allow offline/local fallback. CloudManager dynamically loads the correct provider on initialization.
2. **Vite MPA Build**: The application is a Multi-Page Application (MPA). `vite.config.js` MUST explicitly declare index.html, login.html, signup.html, and landing.html in its `rollupOptions.input`. Failure to do this will result in Vite dropping the auxiliary pages during the `npx vite build` production export.
3. **PWA Service Worker**: The application utilizes a Progressive Web App (PWA) configuration via public/sw.js and public/manifest.json. The service worker MUST use a 'Network-First, fallback to cache' strategy (`fetch(event.request).catch(...)`) to prevent the service worker from aggressively hijacking and breaking the Cloudflare Pages routing.

# Testing & Deployment Workflow
1. **Dual-Server Validation:** Run `start_test_desktop.bat` (Desktop App) or `start_saas_web_server.bat` (SaaS Web App) ONLY when explicitly requested by the USER. Do not launch them automatically after every edit.
2. **User Verification:** When the local test servers are requested and running, notify the USER to verify changes across both Desktop and Web environments.
3. **Release Installer & SaaS Bundle:** Proceed with building the final .exe installer and SaaS dist bundle when requested and approved by the USER.

# End of Session Workflow Protocol
**MANDATORY USER DIRECTIVE**: The USER MUST test first before any final build steps are executed. NEVER trigger the end protocol (`electron:build`, `vite build`, packaging installers) proactively or automatically without explicit test verification and instruction from the USER.

At the conclusion of development once the user has tested and explicitly approves the changes:
0. **Dual-Server User Verification Checkpoint**: Ensure both environments are tested and approved by the user:
   - **Desktop Environment**: `start_test_desktop.bat` (Desktop Electron app, native IPC, offline local files, titlebar & home window controls).
   - **SaaS Web Environment**: `start_saas_web_server.bat` (Multi-page web app, landing page, login/signup, cloud manager, PWA).
   Do NOT proceed to the final build steps until the user explicitly tests and approves the end of session.
1. **Update Installer**: Run `npm run electron:build` to compile and update the `.exe` desktop installer.
2. **Update Dist Folder**: Run `npx vite build` to compile and update the `dist/` bundle for the SaaS deployment.
3. **Update Handover Notes**: Update the `HANDOVER.md` file with the latest features, bug fixes, automated test results, and clear next steps for the next agent.

# Token & Cost Optimization Rules for Agents
1. **Targeted File Slicing in Monoliths**: `CADApplication.js` is over 55,000 lines (2.6 MB). NEVER view large blocks (> 100 lines) of `CADApplication.js` at once. Always locate target functions using line search or `grep_search` first, and use small, bounded `StartLine` and `EndLine` slices (40–80 lines maximum) when calling `view_file`.
2. **Post-Edit Verification without Re-Reading**: After calling `replace_file_content`, do NOT call `view_file` to re-read the edited file. Rely on the returned diff snippet and run `node -c <filename>` to verify syntax.
3. **Targeted Test Execution & Compact Commands**: Never run the entire test suite for simple localized edits. Always run targeted tests against the specific test file (e.g., `npx vitest run src/entities/Geometry.test.js`). Avoid verbose output logs; keep terminal commands concise.
4. **Subagent Discipline**: Do not spawn subagents for quick lookups or single-file edits. Conduct targeted lookups directly in the main conversation. When subagents are strictly necessary for isolated tasks, default their model to `flash_lite` or `flash` rather than `pro`.
5. **Concise Responses & Ban on Code Re-Prints**: Keep agent chat responses crisp, structured, and focused. NEVER re-print entire functions, files, or large code blocks in chat markdown. Explain changes via concise diffs and references to avoid burning output tokens.
6. **High-Token Request Intercept & Cost Gating**: If a user's prompt is overly broad, vague, or would require massive token consumption (e.g., "review the whole codebase", open-ended multi-file debugging without error messages, or massive unconstrained refactoring across `CADApplication.js`), the agent MUST NOT blindly proceed. The agent MUST pause immediately, warn the user of the excessive token cost, and suggest a targeted, low-token alternative prompt (e.g., asking for the exact file, function name, or specific error message) so the user can refine their prompt before tokens are spent.
7. **Capped Search Traversal (Search Loop Prevention)**: Limit exploratory searching to a maximum of 2 targeted attempts. If the target symbol or function cannot be located within 2 searches, stop immediately and ask the user for the file path or symbol name rather than crawling the entire repository.
8. **Lean Artifacts**: Keep implementation plans, walkthroughs, and notes compact, structured, and bullet-pointed (under 100 lines), avoiding redundant boilerplate or fluffy introductory text.

# Autonomous Execution Post-Approval Protocol
1. **Uninterrupted Execution Upon Plan Approval**: Once the user approves an implementation plan (via the "Proceed" button or explicit approval like "approved", "proceed", "go ahead"), the agent MUST autonomously carry out all planned code edits, run necessary syntax checks (`node -c`), and run targeted verification tests through to completion without stopping.
2. **Zero Mid-Task Interruption**: The agent MUST NOT pause execution to ask trivial design, cosmetic, or clarification questions in the middle of executing an approved plan. All architectural decisions and questions must be settled in the implementation plan *prior* to approval.
3. **Blocker-Only Exception**: The agent may only pause during execution if a fatal, unrecoverable runtime error or missing dependency occurs that cannot be resolved autonomously. Otherwise, the agent must complete all steps, generate the walkthrough artifact, and present the final verified results in one continuous sequence.


