const fs = require('fs');

let html = fs.readFileSync('index.html', 'utf8');

// 1. Move the Select tool
const selectToolRegex = /<div class="toolbar-btn" id="tbSelect"[^>]*>[\s\S]*?<\/div>/;
html = html.replace(selectToolRegex, ''); // Remove it from toolbar

const newSelectTool = `
          <div class="tool-btn" onclick="app.setTool('select')" id="tbSelect">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 3l7.07 16.97 2.51-7.39 7.39-2.51L3 3z"/></svg>
            Select
          </div>`;

const modifyPanelTarget = '<div id="modifyToolsPanel" style="display:none;">\n        <div class="tool-grid">';
html = html.replace(modifyPanelTarget, modifyPanelTarget + newSelectTool);

// 2. Remove the empty toolbar entirely
html = html.replace(/<!-- Toolbar -->\s*<div class="toolbar" id="toolbar">[\s\S]*?<\/div>/, '');

// 3. Increase Home SVG size
html = html.replace(
  '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>',
  '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>'
);

// 4. Update the Plus button
html = html.replace(
  '<div class="file-tab-add" onclick="app.newDocument()" title="New Drawing">+</div>',
  `<div class="file-tab-add" onclick="app.newDocument()" title="New Drawing">
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
  </div>`
);

fs.writeFileSync('index.html', html);

// 5. Update CSS to remove toolbar padding/variables if needed
let css = fs.readFileSync('src/style.css', 'utf8');
css = css.replace(/height: 40px;\s*background: var\(--bg-panel\);\s*border-bottom: 1px solid var\(--border\);/g, ''); // Just in case
fs.writeFileSync('src/style.css', css);

console.log("Moved Select tool and updated tab icons!");
