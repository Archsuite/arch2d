const fs = require('fs');

let js = fs.readFileSync('src/app/CADApplication.js', 'utf8');

js = js.replace(
  /this\.selectionManager\.selected/g,
  'this.selectedEntities'
);

js = js.replace(
  /this\.selectionManager\.clear\(\)/g,
  'this.selectionManager.clearSelection()'
);

fs.writeFileSync('src/app/CADApplication.js', js);
console.log("Fixed clipboard property names!");
