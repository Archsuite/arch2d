const fs = require('fs');
const path = require('path');

const filePath = path.join(__dirname, 'src', 'app', 'CADApplication.js');
let code = fs.readFileSync(filePath, 'utf8');

const lines = code.split('\n');
let modifiedCount = 0;

for (let i = 0; i < lines.length; i++) {
  if (lines[i].includes("this.setTool('select');")) {
    let isErrorExit = false;
    for (let j = Math.max(0, i - 5); j <= Math.min(lines.length - 1, i + 1); j++) {
      if (lines[j].includes('cancelTool()') ||
          lines[j].includes('alert(') ||
          lines[j].includes('prompt(') ||
          lines[j].includes('No entities selected') ||
          lines[j].includes('return;')) {
        isErrorExit = true;
      }
    }
    
    if (lines[i-1] && lines[i-1].includes('showLibrary')) isErrorExit = true;
    if (lines[i-2] && lines[i-2].includes('showLibrary')) isErrorExit = true;

    if (!isErrorExit) {
      lines[i] = lines[i].replace("this.setTool('select');", "this.setTool(this.currentTool);");
      modifiedCount++;
    }
  }
}

fs.writeFileSync(filePath, lines.join('\n'));
console.log(`Replaced ${modifiedCount} occurrences of this.setTool('select');`);
