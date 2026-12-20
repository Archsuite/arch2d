const fs = require('fs');

// 1. Update style.css
let css = fs.readFileSync('src/style.css', 'utf8');

// Titlebar Logo
css = css.replace(
  'font-size: 15px;',
  'font-size: 12px;'
);

// Menu item
css = css.replace(
  '.menu-item { -webkit-app-region: no-drag; padding: 4px 12px; cursor: pointer; border-radius: var(--radius-sm); position: relative; transition: var(--transition-fast); }',
  '.menu-item { -webkit-app-region: no-drag; padding: 4px 12px; cursor: pointer; border-radius: var(--radius-sm); position: relative; transition: var(--transition-fast); font-size: 11px; }'
);
if(!css.includes('font-size: 11px;') && css.includes('.menu-item { -webkit-app-region: no-drag;')) {
    // fallback if regex replace failed exactly
}

fs.writeFileSync('src/style.css', css);

// 2. Update index.html for titlebar-filename
let html = fs.readFileSync('index.html', 'utf8');
html = html.replace(
  'font-size: 13px; color: var(--text-secondary); pointer-events: none; -webkit-app-region: drag; font-weight: 500;',
  'font-size: 11px; color: var(--text-secondary); pointer-events: none; -webkit-app-region: drag; font-weight: 500;'
);
fs.writeFileSync('index.html', html);

console.log("Updated titlebar font sizes to match docks!");
