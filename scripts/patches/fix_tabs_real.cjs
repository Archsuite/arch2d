const fs = require('fs');

let html = fs.readFileSync('index.html', 'utf8');
// Fix PROPS -> PROPERTIES
html = html.replace(
  /<div class="dock-tab" onclick="app\.showDockTab\('right','properties'\)">Props<\/div>/g,
  '<div class="dock-tab" onclick="app.showDockTab(\'right\',\'properties\')">PROPERTIES</div>'
);
fs.writeFileSync('index.html', html);

let css = fs.readFileSync('src/style.css', 'utf8');
// Change dock-tab color to black
css = css.replace(
  /\.dock-tab \{[\s\S]*?\}/,
  `.dock-tab { 
  padding: 6px 6px; 
  font-size: 10px; 
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.5px;
  color: #000;
  cursor: pointer;
  border-bottom: 2px solid transparent;
  transition: var(--transition-fast);
  white-space: nowrap;
}`
);
css = css.replace(
  /\.dock-tab\.active \{ color: var\(--accent\); border-bottom-color: var\(--accent\); \}/,
  `.dock-tab.active { color: #000; border-bottom-color: #000; }`
);
css = css.replace(
  /\.dock-tab:hover \{ color: var\(--text-primary\); \}/,
  `.dock-tab:hover { color: #000; opacity: 0.8; }`
);

fs.writeFileSync('src/style.css', css);
console.log("Applied REAL fix for Dock Tabs to be black and renamed Props to PROPERTIES.");
