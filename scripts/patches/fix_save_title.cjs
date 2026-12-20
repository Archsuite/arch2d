const fs = require('fs');
let js = fs.readFileSync('src/app/CADApplication.js', 'utf8');

// In saveFile
js = js.replace(
  /this\.cmdLog\(`Saved: \$\{this\.fileName\}`\);\s*this\.deleteAutosave\(\);/,
  "this.cmdLog(`Saved: ${this.fileName}`);\n             this.deleteAutosave();\n             this.updateTitle();"
);

// In saveFileAs
js = js.replace(
  /this\.cmdLog\(`Saved: \$\{this\.fileName\}`\);\s*this\.deleteAutosave\(\);\s*\}/,
  "this.cmdLog(`Saved: ${this.fileName}`);\n          this.deleteAutosave();\n          this.updateTitle();\n        }"
);

fs.writeFileSync('src/app/CADApplication.js', js);
console.log("Injected updateTitle into save handlers!");
