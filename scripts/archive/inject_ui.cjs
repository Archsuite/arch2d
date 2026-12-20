const fs = require('fs');
let file = fs.readFileSync('src/app/CADApplication.js', 'utf8');

const methodsToInject = `
  showOpeningSettings(mode = 'door') {
    const overlay = document.getElementById('openingSettingsOverlay');
    const title = document.getElementById('osTitle');
    const typeLabel = document.getElementById('osTypeLabel');
    const typeSelect = document.getElementById('osTypeSelect');
    const widthInput = document.getElementById('osWidthInput');
    const layerSelect = document.getElementById('osLayerSelect');

    if (!overlay || !title) return;

    overlay.dataset.mode = mode;
    title.textContent = mode === 'door' ? 'Door Settings' : 'Window Settings';
    typeLabel.textContent = mode === 'door' ? 'Door Type:' : 'Window Type:';
    
    // Populate Type Select
    typeSelect.innerHTML = '';
    const types = mode === 'door' ? ['single', 'double', 'sliding'] : ['fixed', 'sliding', 'casement'];
    types.forEach(t => {
      const opt = document.createElement('option');
      opt.value = t;
      opt.textContent = t.charAt(0).toUpperCase() + t.slice(1);
      typeSelect.appendChild(opt);
    });

    // Populate Layer Select
    layerSelect.innerHTML = '';
    this.layers.forEach((layerObj, layerName) => {
      const opt = document.createElement('option');
      opt.value = layerName;
      opt.textContent = layerName;
      layerSelect.appendChild(opt);
    });

    // Pre-select values
    if (mode === 'door') {
      typeSelect.value = this.appSettings.doorType || 'single';
      widthInput.value = this.appSettings.doorWidth || 900;
      layerSelect.value = this.appSettings.doorLayer || this.currentLayer;
    } else {
      typeSelect.value = this.appSettings.windowType || 'fixed';
      widthInput.value = this.appSettings.windowWidth || 1200;
      layerSelect.value = this.appSettings.windowLayer || this.currentLayer;
    }

    overlay.style.display = 'flex';
  }

  saveOpeningSettings() {
    const overlay = document.getElementById('openingSettingsOverlay');
    const typeSelect = document.getElementById('osTypeSelect');
    const widthInput = document.getElementById('osWidthInput');
    const layerSelect = document.getElementById('osLayerSelect');

    if (!overlay) return;

    const mode = overlay.dataset.mode;
    if (mode === 'door') {
      this.appSettings.doorType = typeSelect.value;
      this.appSettings.doorWidth = parseFloat(widthInput.value) || 900;
      this.appSettings.doorLayer = layerSelect.value;
    } else {
      this.appSettings.windowType = typeSelect.value;
      this.appSettings.windowWidth = parseFloat(widthInput.value) || 1200;
      this.appSettings.windowLayer = layerSelect.value;
    }

    this.saveSettings();
    overlay.style.display = 'none';
  }

  closeOpeningSettings() {
    const overlay = document.getElementById('openingSettingsOverlay');
    if (overlay) overlay.style.display = 'none';
  }
`;

const exportLine = 'export default CADApplication;';
file = file.replace(exportLine, methodsToInject + '\\n}\\n' + exportLine);
// Wait, the file already has '}' before the export.
// So replacing the LAST '}' before the export is better.
const classEndIdx = file.lastIndexOf('}');
const beforeEnd = file.substring(0, classEndIdx);
const afterEnd = file.substring(classEndIdx); // includes } and export default

fs.writeFileSync('src/app/CADApplication.js', beforeEnd + '\\n' + methodsToInject + '\\n' + afterEnd);
console.log('UI methods injected successfully.');
