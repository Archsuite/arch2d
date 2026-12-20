const fs = require('fs');

let js = fs.readFileSync('src/app/CADApplication.js', 'utf8');

const newClipboardCode = `  copyToClipboard() {
    if (this.selectedEntities.length === 0) {
      this.cmdLog('No entities selected to copy.');
      return;
    }
    window.__plinthClipboard = this.selectedEntities.map(e => e.clone());
    window.__plinthClipboard.layers = {};
    window.__plinthClipboard.blocks = {};
    
    const gatherDeps = (ent) => {
       if (ent.layer && this.layers.has(ent.layer)) {
          window.__plinthClipboard.layers[ent.layer] = JSON.parse(JSON.stringify(this.layers.get(ent.layer)));
       }
       if (ent.type === 'INSERT' && ent.blockName && this.blocks.has(ent.blockName)) {
          window.__plinthClipboard.blocks[ent.blockName] = this.blocks.get(ent.blockName).map(child => child.clone());
          this.blocks.get(ent.blockName).forEach(child => gatherDeps(child));
       }
    };
    
    this.selectedEntities.forEach(e => gatherDeps(e));
    
    this.cmdLog(\`Copied \${window.__plinthClipboard.length} entities to clipboard.\`);
  }

  pasteFromClipboard() {
    if (!window.__plinthClipboard || window.__plinthClipboard.length === 0) {
      this.cmdLog('Clipboard is empty.');
      return;
    }
    this.selectionManager.clearSelection();
    
    // Import missing layers
    if (window.__plinthClipboard.layers) {
      for (const [layerName, layerData] of Object.entries(window.__plinthClipboard.layers)) {
        if (!this.layers.has(layerName)) {
           this.layers.set(layerName, layerData);
        }
      }
    }
    
    // Import missing blocks
    if (window.__plinthClipboard.blocks) {
      for (const [blockName, blockEntities] of Object.entries(window.__plinthClipboard.blocks)) {
        if (!this.blocks.has(blockName)) {
           this.blocks.set(blockName, blockEntities.map(e => e.clone()));
        }
      }
    }
    
    const pasted = window.__plinthClipboard.map(e => e.clone());
    
    // Paste at original coordinates
    pasted.forEach(e => {
       e.selected = true;
       this.entities.push(e);
       this.selectedEntities.push(e);
    });
    
    this.undoManager.push({
      type: 'add',
      entities: pasted
    });
    
    this.cmdLog(\`Pasted \${pasted.length} entities.\`);
    this.isDirty = true;
    if (this.uiManager && this.uiManager.updateLayerPanel) this.uiManager.updateLayerPanel();
    this.renderFrame();
  }`;

// Use regex to replace the old ones
const clipboardRegex = /copyToClipboard\(\) \{[\s\S]*?renderFrame\(\);\s*\}/;
if (js.match(clipboardRegex)) {
  js = js.replace(clipboardRegex, newClipboardCode);
  fs.writeFileSync('src/app/CADApplication.js', js);
  console.log("Updated clipboard logic to include layers and blocks!");
} else {
  console.log("Could not find clipboard methods to replace!");
}
