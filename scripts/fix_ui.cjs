const fs = require('fs');

let css = fs.readFileSync('src/style.css', 'utf8');

// Reduce root variables
css = css.replace('--toolbar-h: 44px;', '--toolbar-h: 36px;');
css = css.replace('--menubar-h: 32px;', '--menubar-h: 26px;');
css = css.replace('--statusbar-h: 28px;', '--statusbar-h: 22px;');
css = css.replace('--cmdline-h: 90px;', '--cmdline-h: 70px;');

// Reduce base font size
css = css.replace('font-size: 13px; /* Slightly larger base */', 'font-size: 11px;');

// Reduce tool button padding and icons
css = css.replace('padding: 10px 4px;', 'padding: 6px 4px;');
css = css.replace('font-size: 11px;', 'font-size: 10px;');
css = css.replace('.tool-btn svg { width: 22px; height: 22px; }', '.tool-btn svg { width: 16px; height: 16px; }');
css = css.replace('.layer-item { display: flex; align-items: center; padding: 6px 8px; border-radius: var(--radius-sm); cursor: pointer; gap: 8px; font-size: 12px; transition: var(--transition-fast); }', '.layer-item { display: flex; align-items: center; padding: 4px 6px; border-radius: var(--radius-sm); cursor: pointer; gap: 6px; font-size: 11px; transition: var(--transition-fast); }');
css = css.replace('padding: 2px 6px;', 'padding: 2px 4px;');

// Reduce dock width if there's a fixed width (usually 260px or something)
css = css.replace('width: 280px;', 'width: 220px;');
css = css.replace('width: 260px;', 'width: 220px;');
css = css.replace('.dock-panel { flex-shrink: 0; width: 280px; background: var(--bg-panel); border-left: 1px solid var(--border); display: flex; flex-direction: column; z-index: 10; backdrop-filter: var(--panel-blur); }', '.dock-panel { flex-shrink: 0; width: 220px; background: var(--bg-panel); border-left: 1px solid var(--border); display: flex; flex-direction: column; z-index: 10; backdrop-filter: var(--panel-blur); }');

fs.writeFileSync('src/style.css', css);
console.log('UI compressed');
