const fs = require('fs');

let js = fs.readFileSync('src/app/CADApplication.js', 'utf8');

const oldOrtho = `  applyOrtho(p, base) {
    if(!base) return p;
    const dx = Math.abs(p.x - base.x);
    const dy = Math.abs(p.y - base.y);
    if(dx > dy) {
      return {x: p.x, y: base.y};
    } else {
      return {x: base.x, y: p.y};
    }
  }`;

const newOrtho = `  applyOrtho(p, base) {
    if(!base) return p;
    const dx = Math.abs(p.x - base.x);
    const dy = Math.abs(p.y - base.y);
    if(dx > dy) {
      return new Vec2(p.x, base.y);
    } else {
      return new Vec2(base.x, p.y);
    }
  }`;

if (js.includes(oldOrtho)) {
  js = js.replace(oldOrtho, newOrtho);
  console.log("Fixed applyOrtho Vec2 crash.");
}

const oldClose = `  closeDocument(index, event) {
    if (event) event.stopPropagation();
    if (this.documents.length <= 1) {
       this.documents = [];`;

const newClose = `  closeDocument(index, event) {
    if (event) event.stopPropagation();
    
    // Check if the document being closed has unsaved changes
    let isDocDirty = false;
    if (this.activeDocId === index) {
      isDocDirty = this.isDirty;
    } else if (this.documents[index]) {
      isDocDirty = this.documents[index].isDirty;
    }
    
    if (isDocDirty) {
      const discard = window.confirm("This project has unsaved changes. Are you sure you want to discard them and close?");
      if (!discard) return;
    }

    if (this.documents.length <= 1) {
       this.documents = [];`;

if (js.includes(oldClose)) {
  js = js.replace(oldClose, newClose);
  console.log("Added unsaved changes warning window to closeDocument.");
}

fs.writeFileSync('src/app/CADApplication.js', js);
