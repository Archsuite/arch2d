const fs = require('fs');
let c = fs.readFileSync('src/app/CADApplication.js', 'utf8');

const targetStr = `  initAnnotationPresets() {
    const select = document.getElementById('activeAnnotationPreset');
    if (!select) return;
    select.innerHTML = '';
    Object.keys(this.appSettings.annotationPresets).forEach(name => {
      const opt = document.createElement('option');
      opt.value = name;
      opt.textContent = name;
      select.appendChild(opt);
    });`;

const fixStr = `  initAnnotationPresets() {
    const select = document.getElementById('activeAnnotationPreset');
    const ctxSelect = document.getElementById('ctxPresetSelect');
    if (!select) return;
    select.innerHTML = '';
    if (ctxSelect) ctxSelect.innerHTML = '';
    Object.keys(this.appSettings.annotationPresets).forEach(name => {
      const opt = document.createElement('option');
      opt.value = name;
      opt.textContent = name;
      select.appendChild(opt);
      if (ctxSelect) {
        const ctxOpt = document.createElement('option');
        ctxOpt.value = name;
        ctxOpt.textContent = name;
        ctxSelect.appendChild(ctxOpt);
      }
    });`;

c = c.replace(targetStr, fixStr);
fs.writeFileSync('src/app/CADApplication.js', c);
console.log('Fixed ctxPresetSelect population');
