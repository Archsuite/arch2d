const fs = require('fs');

let js = fs.readFileSync('src/app/CADApplication.js', 'utf8');

const methodsToAdd = `
  copyToClipboard() {
    if (this.selectionManager.selected.length === 0) {
      this.cmdLog('No entities selected to copy.');
      return;
    }
    window.__plinthClipboard = this.selectionManager.selected.map(e => e.clone());
    this.cmdLog(\`Copied \${window.__plinthClipboard.length} entities to clipboard.\`);
  }

  pasteFromClipboard() {
    if (!window.__plinthClipboard || window.__plinthClipboard.length === 0) {
      this.cmdLog('Clipboard is empty.');
      return;
    }
    this.selectionManager.clear();
    const pasted = window.__plinthClipboard.map(e => e.clone());
    
    // Paste at original coordinates
    pasted.forEach(e => {
       e.selected = true;
       this.entities.push(e);
       this.selectionManager.selected.push(e);
    });
    
    this.undoManager.push({
      type: 'add',
      entities: pasted
    });
    
    this.cmdLog(\`Pasted \${pasted.length} entities.\`);
    this.isDirty = true;
    this.renderFrame();
  }
`;

if (!js.includes('copyToClipboard() {')) {
  js = js.replace(
    '  async deleteAutosave() {',
    methodsToAdd + '\n  async deleteAutosave() {'
  );
  fs.writeFileSync('src/app/CADApplication.js', js);
}

console.log("Injected clipboard methods successfully!");
