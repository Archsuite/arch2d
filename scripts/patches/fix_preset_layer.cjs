const fs = require('fs');
let js = fs.readFileSync('src/app/CADApplication.js', 'utf8');

// Inside updateGlobalDimStyle, update the layer too
const oldSync = `        ent.annotativeScales = aScales;
        ent.precision = parseInt(preset.precision);
        synced++;`;
        
const newSync = `        ent.annotativeScales = aScales;
        ent.precision = parseInt(preset.precision);
        if (preset.layer && preset.layer !== "") {
          ent.layer = preset.layer;
        }
        synced++;`;

if (js.includes(oldSync)) {
  js = js.replace(oldSync, newSync);
} else {
  // Try another regex in case it was modified
  js = js.replace(
    /ent\.annotativeScales = aScales;\s*ent\.precision = parseInt\(preset\.precision\);\s*synced\+\+;/g,
    newSync
  );
}

fs.writeFileSync('src/app/CADApplication.js', js);
console.log("Updated GlobalDimStyle to sync layers!");
