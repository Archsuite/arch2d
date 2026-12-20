const fs = require('fs');
const content = fs.readFileSync('src/systems/UIManager.js', 'utf8');

const prefixIdx = content.indexOf('  updatePropertiesPanel() {') + 28;
const prefix = content.substring(0, prefixIdx);

const suffixIdx = content.indexOf('    html+=`<div class="prop-row"><span class="prop-label">Color:</span>');
const suffix = content.substring(suffixIdx);

const middle = `
    const panel=document.getElementById('propsContent');
    if(!this.app.selectedEntities.length) {
      const ltScale = this.app.appSettings.linetypeScale || 1.0;
      panel.innerHTML=\`
        <div style="font-size:11px;color:var(--accent);margin-bottom:8px;font-weight:bold;">DOCUMENT PROPERTIES</div>
        <div class="prop-row">
          <span class="prop-label">Linetype Scale:</span>
          <input class="prop-input" type="number" step="0.1" min="0.01" value="\${ltScale}" 
            onchange="app.appSettings.linetypeScale = parseFloat(this.value) || 1.0; app.render();">
        </div>
      \`;
      return;
    }
    
    const e=this.app.selectedEntities[0];
    const displayType = e.type === 'HATCH' ? 'FILL' : e.type;
    let html=\`<div style="font-size:11px;color:var(--accent);margin-bottom:8px;">\${displayType} (\${this.app.selectedEntities.length} selected)</div>\`;
    
    html+=\`<div class="prop-row"><span class="prop-label">Layer:</span>
      <select class="prop-input" onchange="app.changeEntityProp('layer',this.value)">\`;
    this.app.layers.forEach((l,name)=>{
      html+=\`<option value="\${name}" \${name===e.layer?'selected':''}>\${name}</option>\`;
    });
    html+=\`</select></div>\`
`;

fs.writeFileSync('src/systems/UIManager.js', prefix + middle + suffix);
console.log('Fix applied successfully');
