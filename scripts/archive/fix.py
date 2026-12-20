import sys

with open('src/systems/UIManager.js', 'r', encoding='utf-8') as f:
    content = f.read()

prefix = content[:content.find('  updatePropertiesPanel() {') + len('  updatePropertiesPanel() {') + 1]
suffix = content[content.find('    html+=`<div class="prop-row"><span class="prop-label">Color:</span>'):]

middle = """
    const panel=document.getElementById('propsContent');
    if(!this.app.selectedEntities.length) {
      const ltScale = this.app.appSettings.linetypeScale || 1.0;
      panel.innerHTML=`
        <div style="font-size:11px;color:var(--accent);margin-bottom:8px;font-weight:bold;">DOCUMENT PROPERTIES</div>
        <div class="prop-row">
          <span class="prop-label">Linetype Scale:</span>
          <input class="prop-input" type="number" step="0.1" min="0.01" value="${ltScale}" 
            onchange="app.appSettings.linetypeScale = parseFloat(this.value) || 1.0; app.render();">
        </div>
      `;
      return;
    }
    
    const e=this.app.selectedEntities[0];
    const displayType = e.type === 'HATCH' ? 'FILL' : e.type;
    let html=`<div style="font-size:11px;color:var(--accent);margin-bottom:8px;">${displayType} (${this.app.selectedEntities.length} selected)</div>`;
    
    html+=`<div class="prop-row"><span class="prop-label">Layer:</span>
      <select class="prop-input" onchange="app.changeEntityProp('layer',this.value)">`;
    this.app.layers.forEach((l,name)=>{
      html+=`<option value="${name}" ${name===e.layer?'selected':''}>${name}</option>`;
    });
    html+=`</select></div>`;
"""

with open('src/systems/UIManager.js', 'w', encoding='utf-8') as f:
    f.write(prefix + middle + suffix)

print('Done')
