const fs = require('fs');

let js = fs.readFileSync('src/app/CADApplication.js', 'utf8');

js = js.replace(
  `  captureDocumentState() {
    return {
      fileName: this.fileName,
      currentFilePath: this.currentFilePath,
      isDirty: this.isDirty,
      entities: JSON.parse(JSON.stringify(this.entities)),
      layers: new Map(JSON.parse(JSON.stringify(Array.from(this.layers)))),
      currentLayer: this.currentLayer,
      blocks: new Map(JSON.parse(JSON.stringify(Array.from(this.blocks)))),
      layouts: JSON.parse(JSON.stringify(this.layouts)),
      currentLayout: this.currentLayout,
      undoStack: [...this.undoManager.undoStack],
      redoStack: [...this.undoManager.redoStack],
      transform: { x: this.transform.x, y: this.transform.y, scale: this.transform.scale }
    };
  }`,
  `  captureDocumentState() {
    return {
      fileName: this.fileName,
      currentFilePath: this.currentFilePath,
      isDirty: this.isDirty,
      entities: this.entities,
      layers: this.layers,
      currentLayer: this.currentLayer,
      blocks: this.blocks,
      layouts: this.layouts,
      currentLayout: this.currentLayout,
      undoStack: this.undoManager ? this.undoManager.undoStack : [],
      redoStack: this.undoManager ? this.undoManager.redoStack : [],
      transform: { x: this.transform.x, y: this.transform.y, scale: this.transform.scale }
    };
  }`
);

fs.writeFileSync('src/app/CADApplication.js', js);
console.log("Optimized captureDocumentState to use references instead of deep cloning!");
