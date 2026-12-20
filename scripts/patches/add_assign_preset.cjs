const fs = require('fs');

// 1. Add context menu item to index.html
let html = fs.readFileSync('index.html', 'utf8');

const ctxItem = `  <div class="context-menu-item" id="ctxAssignPreset" onclick="app.assignPresetToSelected()">
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="margin-right:8px;"><path d="M12 20h9M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>
    <span id="ctxAssignPresetText">Assign to Active Preset</span>
  </div>
</div>`;
html = html.replace(/<\/div>\s*<!-- Viewport Scale Modal -->/, ctxItem + '\n\n<!-- Viewport Scale Modal -->');

fs.writeFileSync('index.html', html);


// 2. Add logic to CADApplication.js
let js = fs.readFileSync('src/app/CADApplication.js', 'utf8');

const rightClickInject = `      const ctxCopy = document.getElementById('ctxCopy');
      const ctxPasteOriginal = document.getElementById('ctxPasteOriginal');
      const ctxPlaceInLayout = document.getElementById('ctxPlaceInLayout');
      const ctxAssignPreset = document.getElementById('ctxAssignPreset');
      
      let showMenu = false;
      
      if(this.selectedEntities.length > 0) {
        if(ctxCopy) ctxCopy.style.display = 'flex';
        if(ctxPlaceInLayout && this.workspaceMode === 'model') ctxPlaceInLayout.style.display = 'flex';
        else if (ctxPlaceInLayout) ctxPlaceInLayout.style.display = 'none';
        
        if (ctxAssignPreset) {
          const hasAnno = this.selectedEntities.some(e => ['TEXT', 'MTEXT', 'DIMENSION', 'LEADER', 'TAG'].includes(e.type));
          if (hasAnno) {
             const activePreset = document.getElementById('activeAnnotationPreset')?.value || 'Standard';
             const textEl = document.getElementById('ctxAssignPresetText');
             if (textEl) textEl.innerText = \`Assign to Preset '\${activePreset}'\`;
             ctxAssignPreset.style.display = 'flex';
          } else {
             ctxAssignPreset.style.display = 'none';
          }
        }
        
        showMenu = true;
      } else {
        if(ctxCopy) ctxCopy.style.display = 'none';
        if(ctxPlaceInLayout) ctxPlaceInLayout.style.display = 'none';
        if(ctxAssignPreset) ctxAssignPreset.style.display = 'none';
      }`;
      
js = js.replace(/const ctxCopy = document\.getElementById\('ctxCopy'\);[\s\S]*?if\(ctxPlaceInLayout\) ctxPlaceInLayout\.style\.display = 'none';\s*\}/, rightClickInject);

const assignMethod = `
  assignPresetToSelected() {
    const cm = document.getElementById('contextMenu');
    if (cm) cm.classList.add('hidden');
    
    const activePreset = document.getElementById('activeAnnotationPreset')?.value;
    if (!activePreset) return;
    
    let count = 0;
    this.selectedEntities.forEach(ent => {
      if (['TEXT', 'MTEXT', 'DIMENSION', 'LEADER', 'TAG'].includes(ent.type)) {
        ent.preset = activePreset;
        count++;
      }
    });
    
    if (count > 0) {
      this.updateGlobalDimStyle();
      this.needsFullRender = true;
      this.cmdLog(\`Assigned preset '\${activePreset}' to \${count} annotations.\`);
    }
  }

  processCommand(cmdStr) {`;

js = js.replace(/\s*processCommand\(cmdStr\) \{/, assignMethod);

fs.writeFileSync('src/app/CADApplication.js', js);
console.log("Added Assign Preset to Right Click Menu!");
