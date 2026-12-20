const fs = require('fs');
let c = fs.readFileSync('src/app/CADApplication.js', 'utf8');

const anchor = `  updateGlobalDimStyle() {`;
const insert = `  assignPresetToSelected(presetName) {
    if (!this.appSettings || !this.appSettings.annotationPresets || !this.appSettings.annotationPresets[presetName]) return;
    const preset = this.appSettings.annotationPresets[presetName];
    if (this.selectedEntities.length > 0) {
      let changed = false;
      this.selectedEntities.forEach(e => {
        if (e.type === 'TEXT' || e.type === 'MTEXT' || e.type === 'DIMENSION' || e.type === 'LEADER') {
          e.preset = presetName;
          if (preset.font) e.font = preset.font;
          if (preset.textHeight !== undefined) e.textHeight = parseFloat(preset.textHeight);
          if (preset.scale !== undefined) {
              e.dimScale = parseFloat(preset.scale);
          }
          if (preset.annotative !== undefined) e.annotative = preset.annotative;
          if (preset.terminator) e.terminator = preset.terminator;
          if (preset.precision !== undefined) e.precision = preset.precision;
          changed = true;
        }
      });
      if (changed) {
        this.undoManager.push({type:'modify'});
        this.isDirty = true;
        this.render();
      }
    }
  }

  updateGlobalDimStyle() {`;

if (c.includes(anchor)) {
    c = c.replace(anchor, insert);
    fs.writeFileSync('src/app/CADApplication.js', c);
    console.log('Injected assignPresetToSelected!');
} else {
    console.log('Failed to find updateGlobalDimStyle!');
}
