const fs = require('fs');

let js = fs.readFileSync('src/app/CADApplication.js', 'utf8');

// Add copy and paste to onKeyDown
const keydownRegex = /else if\(e\.key==='Delete'\) \{ this\.selectionManager\.deleteSelected\(\); \}/;
if (js.match(keydownRegex)) {
  js = js.replace(
    keydownRegex,
    `else if(e.ctrlKey && e.key.toLowerCase()==='c') { e.preventDefault(); this.copyToClipboard(); }
    else if(e.ctrlKey && e.key.toLowerCase()==='v') { e.preventDefault(); this.pasteFromClipboard(); }
    else if(e.key==='Delete') { this.selectionManager.deleteSelected(); }`
  );
}

// Add the methods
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

js = js.replace(
  '  deleteAutosave() {',
  methodsToAdd + '\n  deleteAutosave() {'
);

fs.writeFileSync('src/app/CADApplication.js', js);
console.log("Added cross-project Ctrl+C / Ctrl+V clipboard support!");
