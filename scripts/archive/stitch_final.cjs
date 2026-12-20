const fs = require('fs');

const currentCorrupted = fs.readFileSync('src/app/CADApplication.js', 'utf8');

const marker = "this.cmdLog('Fill created.');\\r\\n      this.setTool(this.currentTool);\\r\\n    }";
let topEnd = currentCorrupted.indexOf(marker);
if (topEnd === -1) {
    const markerLF = "this.cmdLog('Fill created.');\\n      this.setTool(this.currentTool);\\n    }";
    topEnd = currentCorrupted.indexOf(markerLF);
    topEnd += markerLF.length;
} else {
    topEnd += marker.length;
}
const topStr = currentCorrupted.substring(0, topEnd);

// Get Clean Chunk
const bundle = fs.readFileSync('dist/assets/app-BnHuzin_.js', 'utf8');
const startIdx = bundle.indexOf('if(this.currentTool===\\`spline\\`');
const endMethodIdx = bundle.indexOf('hideSelected(){');
const endIdx = bundle.indexOf('executeAutoWall(){', endMethodIdx);
const chunkStr = bundle.substring(startIdx, endIdx);

// My Methods
const methodsStr = fs.readFileSync('my_methods.js', 'utf8');

// Tail Chunk
const u = bundle.indexOf('unhideAll(){');
const end = bundle.indexOf(';async function ol(){');
let tailStr = bundle.substring(u, end);

// Compile!
const finalFile = topStr + " else " + chunkStr + "\\n\\n" + methodsStr + "\\n\\n" + tailStr + "\\n\\nexport default CADApplication;\\n";
fs.writeFileSync('src/app/CADApplication.js', finalFile);
console.log('Restored perfectly! Length:', finalFile.length);
