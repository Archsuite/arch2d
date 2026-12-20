const fs = require('fs');
const path = require('path');

const srcPath = path.resolve(__dirname, '../src/theme-autocad2021.css');
let css = fs.readFileSync(srcPath, 'utf8');

// Replace header comments
css = css.replace('AutoCAD 2021 Dark UI Theme for Narra CAD / ArchitectCAD', 'Charcoal Dark UI Theme for Narra CAD / ArchitectCAD');
css = css.replace('Style: Matched strictly to AutoCAD 2021 Dark UI reference palette', 'Style: Professional Architectural Charcoal Dark UI palette');
css = css.replace('Scope: [data-theme="autocad-dark"]', 'Scope: [data-theme="charcoal-dark"], [data-theme="autocad-dark"]');

// Replace all occurrences of [data-theme="autocad-dark"]
css = css.replace(/\[data-theme="autocad-dark"\]/g, '[data-theme="charcoal-dark"], [data-theme="autocad-dark"]');

// Add explicit .ribbon-tabs and .file-tab styling
const target = '[data-theme="charcoal-dark"], [data-theme="autocad-dark"] .menubar {';
const replacement = `[data-theme="charcoal-dark"], [data-theme="autocad-dark"] .menubar,
[data-theme="charcoal-dark"], [data-theme="autocad-dark"] .ribbon-tabs {
  background: #2D2D30 !important;
  border-color: #3F3F46 !important;
}

[data-theme="charcoal-dark"], [data-theme="autocad-dark"] .ribbon-tabs {
  background: #2D2D30 !important;
  border-top: 1px solid #3F3F46 !important;
  border-bottom: 1px solid #3F3F46 !important;
}

[data-theme="charcoal-dark"], [data-theme="autocad-dark"] .file-tab {
  background: #252526 !important;
  color: #9D9D9D !important;
  border: 1px solid #3F3F46 !important;
}

[data-theme="charcoal-dark"], [data-theme="autocad-dark"] .file-tab:hover {
  background: #3C3C40 !important;
  color: #E0E0E0 !important;
}

[data-theme="charcoal-dark"], [data-theme="autocad-dark"] .file-tab.active {
  background: #0078D4 !important;
  color: #FFFFFF !important;
  border-color: #0078D4 !important;
}

[data-theme="charcoal-dark"], [data-theme="autocad-dark"] .menubar {`;

css = css.replace(target, replacement);

const destPath = path.resolve(__dirname, '../src/theme-charcoal.css');
fs.writeFileSync(destPath, css, 'utf8');

// Also update theme-autocad2021.css so both files are identical in rules
fs.writeFileSync(srcPath, css, 'utf8');

console.log('Successfully created src/theme-charcoal.css and updated src/theme-autocad2021.css, size:', css.length);
