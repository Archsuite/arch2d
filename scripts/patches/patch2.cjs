const fs = require('fs');
let c = fs.readFileSync('src/systems/UIManager.js', 'utf8');

const target = `        <div class="layer-color" style="background:\\${l.color}" onclick="event.stopPropagation();app.changeLayerColor('\\${name}')" title="Change color"></div>
        <span class="layer-name">\\${name}</span>
      \`;
    if(!this.app.selectedEntities.length) {`;

const replacement = `        <div class="layer-color" style="background:\\${l.color}" onclick="event.stopPropagation();app.changeLayerColor('\\${name}')" title="Change color"></div>
        <span class="layer-name">\\${name}</span>
      \`;
      div.onclick=()=>{ this.app.setCurrentLayer(name); this.updateLayerUI(); };
      list.appendChild(div);
    });
  }

  showDockTab(side, tab) {
    const dock=side==='left'?document.getElementById('leftDock'):document.getElementById('rightDock');
    const content=dock.querySelector('.dock-content');
    dock.querySelectorAll('.dock-tab').forEach(t=>t.classList.remove('active'));
    const tabEl = Array.from(dock.querySelectorAll('.dock-tab')).find(t => t.getAttribute('onclick')?.includes(\`'\\${tab}'\`));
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
    if(!this.app.selectedEntities.length) {`;

if(c.includes(target)) {
    c = c.replace(target, replacement);
    fs.writeFileSync('src/systems/UIManager.js', c);
    console.log("Patched successfully");
} else {
    console.log("Target string not found!");
}
