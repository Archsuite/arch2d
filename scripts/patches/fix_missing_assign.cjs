const fs = require('fs');

let js = fs.readFileSync('src/app/CADApplication.js', 'utf8');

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

  async processCommand(cmd) {`;

if (!js.includes('assignPresetToSelected() {')) {
  js = js.replace(/\s*async processCommand\(cmd\) \{/, assignMethod);
  fs.writeFileSync('src/app/CADApplication.js', js);
  console.log("Successfully injected assignPresetToSelected method!");
} else {
  console.log("Method already exists!");
}
