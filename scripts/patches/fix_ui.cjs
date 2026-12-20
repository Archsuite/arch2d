const fs = require('fs');

// 1. INDEX.HTML CHANGES
let html = fs.readFileSync('index.html', 'utf8');

// Rename PROPS to PROPERTIES and make dock tab text black
html = html.replace(/<div class="dock-tab active" data-target="panelProps">PROPS<\/div>/, '<div class="dock-tab active" data-target="panelProps" style="color:#000;">PROPERTIES</div>');
html = html.replace(/<div class="dock-tab" data-target="panelLayer">LAYER<\/div>/, '<div class="dock-tab" data-target="panelLayer" style="color:#000;">LAYER</div>');
html = html.replace(/<div class="dock-tab" data-target="panelLayout">LAYOUT<\/div>/, '<div class="dock-tab" data-target="panelLayout" style="color:#000;">LAYOUT</div>');

html = html.replace(/<div class="dock-tab active" data-target="panelDraw">DRAW<\/div>/, '<div class="dock-tab active" data-target="panelDraw" style="color:#000;">DRAW</div>');
html = html.replace(/<div class="dock-tab" data-target="panelModify">MODIFY<\/div>/, '<div class="dock-tab" data-target="panelModify" style="color:#000;">MODIFY</div>');
html = html.replace(/<div class="dock-tab" data-target="panelPlugin">PLUGIN<\/div>/, '<div class="dock-tab" data-target="panelPlugin" style="color:#000;">PLUGIN</div>');

// Ensure proper spacing for the new SVG icons
html = html.replace(/>OSNAP<\/span>/, ' style="display:flex; align-items:center; justify-content:center; width:24px; height:24px; padding:0;"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="4" y="4" width="16" height="16" rx="2" ry="2"/><rect x="2" y="2" width="4" height="4" fill="currentColor"/><rect x="18" y="18" width="4" height="4" fill="currentColor"/></svg></span>');
html = html.replace(/>ORTHO<\/span>/, ' style="display:flex; align-items:center; justify-content:center; width:24px; height:24px; padding:0;"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="4 20 20 20 20 4"/><circle cx="4" cy="20" r="1.5" fill="currentColor"/></svg></span>');
html = html.replace(/>POLAR<\/span>/, ' style="display:flex; align-items:center; justify-content:center; width:24px; height:24px; padding:0;"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="12" x2="19.07" y2="4.93"/><circle cx="12" cy="12" r="2" fill="currentColor"/></svg></span>');
html = html.replace(/>GRID<\/span>/, ' style="display:flex; align-items:center; justify-content:center; width:24px; height:24px; padding:0;"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"/><line x1="3" y1="9" x2="21" y2="9"/><line x1="3" y1="15" x2="21" y2="15"/><line x1="9" y1="3" x2="9" y2="21"/><line x1="15" y1="3" x2="15" y2="21"/></svg></span>');

// Replace standard widths with 100% flex to force equal length for annotation presets
html = html.replace(/<select id="globalDimFont" class="prop-input" style="width:110px;"/g, '<select id="globalDimFont" class="prop-input" style="flex:1;"');
html = html.replace(/<select id="globalDimTerminator" class="prop-input" style="width:110px;"/g, '<select id="globalDimTerminator" class="prop-input" style="flex:1;"');
html = html.replace(/<input type="number" id="globalDimTextHeight" class="prop-input" value="3.0" min="0.1" step="0.5" style="width:110px;"/g, '<input type="number" id="globalDimTextHeight" class="prop-input" value="3.0" min="0.1" step="0.5" style="flex:1; box-sizing:border-box;"');
html = html.replace(/<input type="number" id="dimScale" class="prop-input" value="1.0" min="0.1" step="0.1" style="width:110px;"/g, '<input type="number" id="dimScale" class="prop-input" value="1.0" min="0.1" step="0.1" style="flex:1; box-sizing:border-box;"');
html = html.replace(/<select id="dimPrecision" class="prop-input" style="width:110px;"/g, '<select id="dimPrecision" class="prop-input" style="flex:1;"');
html = html.replace(/<input type="number" id="autoDimOffset" class="prop-input" value="10" min="1" step="1" style="width:110px;"/g, '<input type="number" id="autoDimOffset" class="prop-input" value="10" min="1" step="1" style="flex:1; box-sizing:border-box;"');

fs.writeFileSync('index.html', html);


// 2. CSS CHANGES
let css = fs.readFileSync('src/style.css', 'utf8');

// Ensure .prop-input uses border-box so padding/borders don't ruin width equivalence
if (!css.includes('box-sizing: border-box;')) {
  css = css.replace(/\.prop-input \{/, '.prop-input {\n  box-sizing: border-box;');
}

fs.writeFileSync('src/style.css', css);

console.log("UI HTML and CSS fixes applied!");
