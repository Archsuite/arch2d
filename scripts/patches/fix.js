import fs from 'fs';

const path = 'src/systems/UIManager.js';
let content = fs.readFileSync(path, 'utf8');

const target = 'if(!this.app.selectedEntities.length) {';
const parts = content.split(target);

if (parts.length >= 2) {
    const replacement = `      div.onclick=()=>{ this.app.setCurrentLayer(name); this.updateLayerUI(); };
      list.appendChild(div);
    });
  }

  showDockTab(side, tab) {
    const dock=side==='left'?document.getElementById('leftDock'):document.getElementById('rightDock');
    const content=dock.querySelector('.dock-content');
    dock.querySelectorAll('.dock-tab').forEach(t=>t.classList.remove('active'));
    const tabEl = Array.from(dock.querySelectorAll('.dock-tab')).find(t => t.getAttribute('onclick')?.includes(\`'\${tab}'\`));
    if(tabEl) tabEl.classList.add('active');
    
    if(side==='left') {
      document.getElementById('drawToolsPanel').style.display=tab==='draw'?'':'none';
      document.getElementById('modifyToolsPanel').style.display=tab==='modify'?'':'none';
      const pt = document.getElementById('pluginToolsPanel');
      if(pt) pt.style.display=tab==='plugin'?'':'none';
    } else {
      document.getElementById('annotationPanel').style.display=tab==='annotation'?'':'none';
      document.getElementById('layersPanel').style.display=tab==='layers'?'':'none';
      document.getElementById('layoutPanel').style.display=tab==='layout'?'':'none';
      document.getElementById('propertiesPanel').style.display=tab==='properties'?'':'none';
      if(tab==='layers') this.updateLayerUI();
    }
  }

  updatePropertiesPanel() {
    const panel=document.getElementById('propsContent');
    `;
    
    const endMarker = '        <span class="layer-name">${name}</span>\n      `;\n';
    const idx = parts[0].lastIndexOf(endMarker);
    if (idx !== -1) {
        parts[0] = parts[0].substring(0, idx + endMarker.length);
    }
    
    parts[0] = parts[0] + replacement;
    
    fs.writeFileSync(path, parts.join(target));
    console.log("Fixed!");
} else {
    console.log("Target not found");
}
