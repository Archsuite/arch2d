# ArchiTrack — Agent Handover Notes

**Date:** July 9, 2026
**Project:** ArchiTrack (Residential Project Monitor)
**Stack:** Single-file HTML/JS (`index.html`), TailwindCSS (CDN), Vanilla JS
**Key Dependencies:** `frappe-gantt.js` (Schedule), `Chart.js` (Reporting), `html2pdf.js` (Exports)

## 🏗️ Architecture Overview
ArchiTrack is currently built as a massive, monolithic single-page application within `index.html`. It handles authentication (mocked locally), a dynamic sidebar, and deep project tracking (Overview, Design, Manpower, Quality, Materials, Cost, Schedule, Photos, Proposals, Reports, Meetings, Purchases, Permits, Safety). 

State is maintained via massive mock JSON arrays at the top of the file.

## 🚀 Accomplishments in this Session
1. **The Native SVG S-Curve (The Crown Jewel):**
   - The user requested an S-Curve overlay on the Gantt chart (Schedule Tab) that perfectly matches the calendar X-axis. 
   - **Technical Solution:** Instead of using Chart.js, we wrote a custom Javascript engine that injects native SVG `<path>` and `<circle>` elements directly into the Frappe Gantt SVG wrapper. 
   - **Placement:** The S-Curve sits cleanly at the bottom (given a 200px dedicated zone).
   - **Grids:** We intercepted Frappe Gantt's vertical grid ticks and programmatically extended them downward into the S-Curve area for visual continuity. Y-axis labels (0-100%) and horizontal guidelines were also injected.
2. **Syntax Error Recovery:**
   - Overcoming terminal escaping issues with backticks, we used Node.js `fs.writeFileSync` scripts to safely inject large blocks of complex JS into `index.html`.
3. **UI Flexbox Fix:**
   - Fixed a global window horizontal scrolling bug. The project detail tabs were pushing the main wrapper past `100vw`. Fixed by applying `min-w-0` to the `<main>` tag, forcing the `.overflow-x-auto` tab container to respect the viewport boundary.

## 🗺️ Roadmap & Future Features
**The ArchiTrack CAD Studio (Paused)**
The user inquired about building an integrated, browser-based 2D Drafting / Floor-plan tool so architects don't have to leave the app for simple conceptual designs. 

**Our agreed strategy for the future Agent:**
- Do **NOT** put this engine inside `index.html`. `index.html` is approaching 5.5MB (largely due to base64 images, but also immense logic). 
- Create a brand new file (e.g., `studio.html`) and use `Fabric.js` or `Paper.js`.
- Add a button in the main nav that links to this isolated drafting environment. This protects the highly-stable Gantt/S-Curve environment from scope creep or breaking changes.

## ⚠️ Important Warnings for Next Agent
- **File Size:** `index.html` is too large for standard AI `replace_file_content` platform artifact syncing. If you make massive changes, the platform may throw a `file size exceeds limit (4194304)` error.
- **How to Edit Safely:** To make complex edits, write a temporary Node.js script (e.g., `fix.cjs`) using `fs.readFileSync` and `fs.writeFileSync` with string replacement or Regex, execute it via `run_command`, and then delete the script. This bypasses the artifact size limits and works flawlessly. 

> [!NOTE]
> The user is extremely pragmatic and values app stability over rushing features. Always ensure the core UI remains responsive, premium, and unbroken.
