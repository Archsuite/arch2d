import sys

path = 'src/systems/UIManager.js'
with open(path, 'r', encoding='utf-8') as f:
    content = f.read()

target = 'if(!this.app.selectedEntities.length) {'
parts = content.split(target)

if len(parts) >= 2:
    replacement = """      div.onclick=()=>{ this.app.setCurrentLayer(name); this.updateLayerUI(); };
      list.appendChild(div);
    });
  }

  showDockTab(side, tab) {
    const dock=side==='left'?document.getElementById('leftDock'):document.getElementById('rightDock');
    const content=dock.querySelector('.dock-content');
    dock.querySelectorAll('.dock-tab').forEach(t=>t.classList.remove('active'));
    const tabEl = Array.from(dock.querySelectorAll('.dock-tab')).find(t => t.getAttribute('onclick')?.includes(`'${tab}'`));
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
    """
    
    # Clean up the end of parts[0] which might be broken
    end_marker = '        <span class="layer-name">${name}</span>\n      `;\n'
    idx = parts[0].find(end_marker)
    if idx != -1:
        parts[0] = parts[0][:idx + len(end_marker)]
    
    parts[0] = parts[0] + replacement
    
    with open(path, 'w', encoding='utf-8') as f:
        f.write(target.join(parts))
    print("Fixed!")
else:
    print("Target not found")
