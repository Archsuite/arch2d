const fs = require('fs');

// 1. Update HTML
let html = fs.readFileSync('index.html', 'utf8');

const oldHtml = `  <div class="context-menu-item" id="ctxAssignPreset" onclick="app.assignPresetToSelected()">
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="margin-right:8px;"><path d="M12 20h9M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>
    <span id="ctxAssignPresetText">Assign to Active Preset</span>
  </div>`;

const newHtml = `  <div class="context-menu-item" id="ctxAssignPreset" style="cursor: default;" onclick="event.stopPropagation()">
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="margin-right:8px;"><path d="M12 20h9M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>
    Assign: 
    <select id="ctxPresetSelect" class="prop-input" style="width: 130px; margin-left: 8px; padding: 2px; height: 22px; cursor: pointer; color:#fff; background: var(--bg-input);" onchange="app.assignPresetToSelected(this.value)">
    </select>
  </div>`;

if (html.includes(oldHtml)) {
  html = html.replace(oldHtml, newHtml);
} else {
  // Try regex if exact match fails
  html = html.replace(/<div class="context-menu-item" id="ctxAssignPreset"[\s\S]*?<\/div>/, newHtml);
}

fs.writeFileSync('index.html', html);


// 2. Update CADApplication.js
let js = fs.readFileSync('src/app/CADApplication.js', 'utf8');

// Update onRightClick
const oldMenuLogic = `        if (ctxAssignPreset) {
          const hasAnno = this.selectedEntities.some(e => ['TEXT', 'MTEXT', 'DIMENSION', 'LEADER', 'TAG'].includes(e.type));
          if (hasAnno) {
             const activePreset = document.getElementById('activeAnnotationPreset')?.value || 'Standard';
             const textEl = document.getElementById('ctxAssignPresetText');
             if (textEl) textEl.innerText = \`Assign to Preset '\${activePreset}'\`;
             ctxAssignPreset.style.display = 'flex';
          } else {
             ctxAssignPreset.style.display = 'none';
          }
        }`;

const newMenuLogic = `        if (ctxAssignPreset) {
          const hasAnno = this.selectedEntities.some(e => ['TEXT', 'MTEXT', 'DIMENSION', 'LEADER', 'TAG'].includes(e.type));
          if (hasAnno) {
             const selectEl = document.getElementById('ctxPresetSelect');
             if (selectEl) {
               selectEl.innerHTML = '<option value="" disabled selected>Select preset...</option>';
               Object.keys(this.appSettings.annotationPresets).forEach(p => {
                 const opt = document.createElement('option');
                 opt.value = p;
                 opt.innerText = p;
                 selectEl.appendChild(opt);
               });
             }
             ctxAssignPreset.style.display = 'flex';
          } else {
             ctxAssignPreset.style.display = 'none';
          }
        }`;

if (js.includes(oldMenuLogic)) {
  js = js.replace(oldMenuLogic, newMenuLogic);
}

// Update assignPresetToSelected method
const oldAssignMethod = /assignPresetToSelected\(\) \{[\s\S]*?this\.cmdLog\(`Assigned preset.*?annotations\.`\);\s*\}\s*\}/;

const newAssignMethod = `assignPresetToSelected(presetName) {
    const cm = document.getElementById('contextMenu');
    if (cm) cm.classList.add('hidden');
    
    if (!presetName) return;
    const preset = this.appSettings.annotationPresets[presetName];
    if (!preset) return;
    
    let count = 0;
    this.selectedEntities.forEach(ent => {
      if (['TEXT', 'MTEXT', 'DIMENSION', 'LEADER', 'TAG'].includes(ent.type)) {
        ent.preset = presetName;
        ent.font = preset.font;
        ent.textHeight = preset.textHeight;
        ent.dimScale = preset.scale;
        ent.precision = parseInt(preset.precision);
        ent.terminator = preset.terminator;
        ent.annotative = preset.annotative;
        const parseAnnoScalesStr = (str) => {
          if (!str || !str.trim()) return [];
          return str.split(',').map(s => {
            s = s.trim();
            if (s.includes(':')) {
               const parts = s.split(':');
               const num = parseFloat(parts[0]);
               const den = parseFloat(parts[1]);
               if (den !== 0 && !isNaN(num) && !isNaN(den)) return num / den;
            } else {
               const val = parseFloat(s);
               if (!isNaN(val)) return val;
            }
            return NaN;
          }).filter(s => !isNaN(s));
        };
        ent.annotativeScales = parseAnnoScalesStr(preset.annoScales);
        if (preset.layer) ent.layer = preset.layer;
        count++;
      }
    });
    
    if (count > 0) {
      this.needsFullRender = true;
      this.cmdLog(\`Assigned preset '\${presetName}' to \${count} annotations.\`);
    }
  }`;

js = js.replace(oldAssignMethod, newAssignMethod);

fs.writeFileSync('src/app/CADApplication.js', js);
console.log("Updated Assign Preset to feature a Select Dropdown!");
