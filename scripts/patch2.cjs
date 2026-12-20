const fs = require('fs');
let content = fs.readFileSync('src/cad_monolith.js', 'utf8');

// The file was corrupted around line 1110 where onDblClick and onKeyDown were.
// We will look for what's currently there and replace it with the correct full block.
// Currently it looks like:
//       if(newText!==null) {
//         const oldText=hit.text;
//         hit.text=newText;
//     else if(e.ctrlKey && e.key==='a') { e.preventDefault(); this.selectAll(); }

content = content.replace(
  /if\(newText!==null\) \{\s*const oldText=hit\.text;\s*hit\.text=newText;\s*else if\(e\.ctrlKey && e\.key==='a'\)/,
  `if(newText!==null) {
        const oldText=hit.text;
        hit.text=newText;
        this.undoManager.push({type:'modify', entity:hit, prop:'text', oldVal:oldText, newVal:newText});
        this.needsFullRender = true;
      }
    }
  }
  
  finishTool() {
    if(this.currentTool==='polyline' && this.toolState.points?.length>=2) {
      const poly=new PolylineEntity(this.toolState.points);
      poly.closed=false;
      this.applyCurrentProps(poly);
      this.entities.push(poly);
      this.undoManager.push({type:'add', entity:poly});
      this.updateEntityCount();
      this.cmdLog('Polyline created.');
      this.setTool('select');
    } else if(this.currentTool==='spline' && this.toolState.points?.length>=2) {
      const spl=new SplineEntity(this.toolState.points);
      this.applyCurrentProps(spl);
      this.entities.push(spl);
      this.undoManager.push({type:'add', entity:spl});
      this.updateEntityCount();
      this.cmdLog('Spline created.');
      this.setTool('select');
    } else {
      this.setTool('select');
    }
  }
  
  onKeyDown(e) {
    // Don't handle if command input is focused
    if(document.activeElement===document.getElementById('cmdInput')) return;
    
    if(e.key==='Enter' || e.key===' ') { e.preventDefault(); this.finishTool(); return; }
    
    if(e.ctrlKey && e.key==='z') { e.preventDefault(); this.undo(); }
    else if(e.ctrlKey && e.key==='y') { e.preventDefault(); this.redo(); }
    else if(e.ctrlKey && e.key==='s') { e.preventDefault(); this.saveFile(); }
    else if(e.ctrlKey && e.key==='o') { e.preventDefault(); this.openFile(); }
    else if(e.ctrlKey && e.key==='n') { e.preventDefault(); this.newFile(); }
    else if(e.ctrlKey && e.key==='p') { e.preventDefault(); this.printDialog(); }
    else if(e.ctrlKey && e.key==='a')`
);

fs.writeFileSync('src/cad_monolith.js', content);
console.log('Fixed onKeyDown');
