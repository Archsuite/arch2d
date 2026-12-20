const fs = require('fs');

// 1. Update SVG size in index.html
let html = fs.readFileSync('index.html', 'utf8');
html = html.replace(
  '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>',
  '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>'
);
fs.writeFileSync('index.html', html);

// 2. Update style.css to add padding for vertical centering
let css = fs.readFileSync('src/style.css', 'utf8');
css = css.replace(
  /\.home-tab \{\s*background: var\(--bg-panel\);\s*border: 1px solid var\(--border\);\s*border-bottom: none;\s*border-radius: 6px 6px 0 0;\s*color: var\(--text-secondary\);\s*cursor: pointer;\s*display: flex;\s*align-items: center;\s*justify-content: center;\s*width: 32px;\s*flex-shrink: 0;\s*transition: all 0\.15s;\s*\}/,
  `.home-tab {
  background: var(--bg-panel);
  border: 1px solid var(--border);
  border-bottom: none;
  border-radius: 6px 6px 0 0;
  color: var(--text-secondary);
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  padding: 5px 0;
  flex-shrink: 0;
  transition: all 0.15s;
}`
);

// In case the exact regex failed due to formatting, just append padding if it doesn't exist
if (!css.includes('padding: 5px 0;')) {
    css = css.replace('width: 32px;', 'width: 34px;\n  padding: 5px 0;');
    fs.writeFileSync('src/style.css', css);
} else {
    fs.writeFileSync('src/style.css', css);
}

console.log("Increased home icon size and centered vertically!");
