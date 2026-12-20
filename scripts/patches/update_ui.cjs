const fs = require('fs');

let css = fs.readFileSync('src/style.css', 'utf8');

// Update Titlebar font size
css = css.replace(
  '  font-size: 13px;',
  '  font-size: 15px;'
);

// Add File Tabs CSS at the end
const tabsCSS = `
/* File Tabs */
.file-tabs-bar {
  display: flex;
  background: var(--bg-dark);
  height: 32px;
  border-bottom: 1px solid var(--border);
  padding-left: 10px;
  align-items: flex-end;
  gap: 4px;
}
.file-tab {
  background: var(--bg-panel);
  border: 1px solid var(--border);
  border-bottom: none;
  padding: 6px 12px;
  border-radius: 6px 6px 0 0;
  color: var(--text-secondary);
  font-size: 11px;
  cursor: pointer;
  display: flex;
  align-items: center;
  gap: 8px;
  max-width: 150px;
  overflow: hidden;
  white-space: nowrap;
}
.file-tab.active {
  background: var(--bg-base);
  color: var(--accent);
  border-color: var(--accent);
  border-bottom-color: var(--bg-base);
}
.file-tab-close {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 16px;
  height: 16px;
  border-radius: 4px;
  opacity: 0.5;
  transition: all 0.15s;
}
.file-tab-close:hover {
  opacity: 1;
  background: rgba(239, 68, 68, 0.2);
  color: #ef4444;
}
.file-tab-add {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  margin-bottom: 4px;
  border-radius: 4px;
  color: var(--text-dim);
  cursor: pointer;
}
.file-tab-add:hover {
  background: var(--bg-hover);
  color: var(--text-primary);
}
`;
css += tabsCSS;

fs.writeFileSync('src/style.css', css);

// Update index.html
let html = fs.readFileSync('index.html', 'utf8');

// Add titlebar filename
html = html.replace(
  '<span>Plinth CAD</span>',
  '<span>Plinth CAD</span><span id="titlebar-filename" style="opacity:0.6; font-weight:400; font-size:12px; margin-left:8px;"> - Untitled</span>'
);

// Add Iso Grid to View menu
html = html.replace(
  '<div class="menu-dropdown-item" onclick="app.toggleGrid()">Toggle Grid <span class="shortcut">F7</span></div>',
  '<div class="menu-dropdown-item" onclick="app.toggleGrid()">Toggle Grid <span class="shortcut">F7</span></div>\n      <div class="menu-dropdown-item" onclick="app.toggleIsoMode()">Toggle Iso Grid</div>'
);

// Inject File Tabs Bar above Main Area
const tabsHTML = `
<!-- File Tabs -->
<div class="file-tabs-bar" id="fileTabsBar">
  <div class="file-tab active" onclick="app.switchDocument(0)" id="tab-0">
    <span style="overflow:hidden; text-overflow:ellipsis;">Untitled</span>
    <div class="file-tab-close" onclick="app.closeDocument(0, event)">✕</div>
  </div>
  <div class="file-tab-add" onclick="app.newDocument()" title="New Drawing">+</div>
</div>
`;

html = html.replace(
  '<!-- Main Area -->',
  tabsHTML + '\n<!-- Main Area -->'
);

fs.writeFileSync('index.html', html);
console.log("UI updated!");
