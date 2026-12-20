const fs = require('fs');
let c = fs.readFileSync('src/systems/UIManager.js', 'utf8');

const targetStr = `            <option value="#111111" \${e.fillColor==='#111111'?'selected':''}>Black</option>\r\n            <option value="2" \${e.precision===2?'selected':''}>0.00</option>`;
const targetStr2 = `            <option value="#111111" \${e.fillColor==='#111111'?'selected':''}>Black</option>\n            <option value="2" \${e.precision===2?'selected':''}>0.00</option>`;

const replacementStr = `            <option value="#111111" \${e.fillColor==='#111111'?'selected':''}>Black</option>
            <option value="custom">Custom...</option>
          </select>
          <input type="color" id="hatchColorPicker" value="\${(e.fillColor&&e.fillColor!=='BYLAYER')?e.fillColor:'#4a9eff'}" style="display:none;"
            onchange="app.changeEntityProp('fillColor',this.value); app.render();"></div>\`;
        break;
      case 'TEXT':
        html+=\`<div class="prop-row"><span class="prop-label">Text:</span><input class="prop-input" value="\${e.text}" onchange="app.changeEntityProp('text',this.value)"></div>\`;
        html+=\`<div class="prop-row"><span class="prop-label">Height:</span><input class="prop-input" type="number" value="\${e.height.toFixed(2)}" step="0.1" onchange="app.changeEntityProp('height',parseFloat(this.value))"></div>\`;
        html+=\`<div class="prop-row"><span class="prop-label">Annotative:</span><input type="checkbox" style="margin-left:auto" \${e.annotative?'checked':''} onchange="app.changeEntityProp('annotative',this.checked)"></div>\`;
        break;
      case 'DIMENSION':
        html+=\`<div class="prop-row"><span class="prop-label">Precision:</span>
          <select class="prop-input" onchange="app.changeEntityProp('precision',parseInt(this.value))">
            <option value="0" \${e.precision===0?'selected':''}>0</option>
            <option value="1" \${e.precision===1?'selected':''}>0.0</option>
            <option value="2" \${e.precision===2?'selected':''}>0.00</option>\``;

c = c.replace(targetStr, replacementStr); 
c = c.replace(targetStr2, replacementStr); 
fs.writeFileSync('src/systems/UIManager.js', c);
console.log('Successfully patched UIManager.js');
