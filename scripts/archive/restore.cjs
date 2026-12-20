const fs = require('fs');

const cur = fs.readFileSync('src/app/CADApplication.js', 'utf8');
const bak = fs.readFileSync('src_backup_July15/app/CADApplication.js', 'utf8');

// 1. Get the top of cur
let topEndStr = "      if(this.currentTool==='door' || this.currentTool==='window') {\n        this.setTool('select');\n        return;\n";
let topEndIdx = cur.indexOf("      if(this.currentTool==='door' || this.currentTool==='window') {\r\n        this.setTool('select');\r\n        return;\r\n      }\r\n");
if (topEndIdx === -1) {
    topEndIdx = cur.indexOf(topEndStr);
    if (topEndIdx !== -1) {
        topEndIdx += topEndStr.length;
        // Check for closing brace
        const braceIdx = cur.indexOf("      }\n", topEndIdx);
        if (braceIdx === topEndIdx) topEndIdx += 8;
    }
} else {
    topEndIdx += 153; // rough length of the block
}

if (topEndIdx <= 153) {
    // Try to find just the return; 
    topEndIdx = cur.indexOf("if(this.currentTool==='door' || this.currentTool==='window') {");
    const nextReturn = cur.indexOf("return;", topEndIdx);
    topEndIdx = cur.indexOf("\n", nextReturn) + 1;
}

const topStr = cur.substring(0, topEndIdx);
console.log('Top end:', topEndIdx);

// 2. Get the middle from bak
const middleStartStr = "      if(this.currentTool==='spline' && this.toolState.points?.length>=2) {";
let middleStartIdx = bak.indexOf(middleStartStr);
if (middleStartIdx === -1) middleStartIdx = bak.indexOf("if(this.currentTool==='spline'");
console.log('Middle start:', middleStartIdx);

let middleEndIdx = bak.indexOf("  unhideAll() {");
console.log('Middle end:', middleEndIdx);

const middleStr = bak.substring(middleStartIdx, middleEndIdx);

// 3. Get the bottom of cur
let bottomStartIdx = cur.indexOf("    this.entities.forEach(e => {");
console.log('Bottom start:', bottomStartIdx);

const bottomStr = "  unhideAll() {\n    const changes = [];\n" + cur.substring(bottomStartIdx);

// 4. Inject handleDoor and handleWindow
const handlesStr = "\n  handleDoor(wp) {\n    const hit = this.hitTestWalls(wp);\n    if(hit) {\n      const width = this.appSettings.doorWidth || 900;\n      const type = this.appSettings.doorType || 'single';\n      const layer = this.appSettings.doorLayer || this.currentLayer;\n      const door = new ParametricOpeningEntity(hit.wall.id, 'door', hit.offset, width);\n      door.openingType = type;\n      this.applyCurrentProps(door);\n      door.layer = layer;\n      this.addEntity(door);\n      this.undoManager.push({type:'add', entity:door});\n      this.updateEntityCount();\n      this.render();\n    }\n  }\n\n  handleWindow(wp) {\n    const hit = this.hitTestWalls(wp);\n    if(hit) {\n      const width = this.appSettings.windowWidth || 1200;\n      const type = this.appSettings.windowType || 'fixed';\n      const layer = this.appSettings.windowLayer || this.currentLayer;\n      const win = new ParametricOpeningEntity(hit.wall.id, 'window', hit.offset, width);\n      win.openingType = type;\n      this.applyCurrentProps(win);\n      win.layer = layer;\n      this.addEntity(win);\n      this.undoManager.push({type:'add', entity:win});\n      this.updateEntityCount();\n      this.render();\n    }\n  }\n\n";

const finalFile = topStr + "\n      } // restored closing brace\n" + middleStr + handlesStr + bottomStr;

fs.writeFileSync('src/app/CADApplication.js', finalFile);
console.log('Restored CADApplication.js! Length:', finalFile.length);
