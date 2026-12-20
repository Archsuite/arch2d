const fs = require('fs');
let code = fs.readFileSync('D:\\myCADapp\\src\\app\\CADApplication.js', 'utf8');

// The truncation happens right after the "1:20" line — find that exact spot
const truncPoint = `"1:20": { precision: "0", scale: 20, font: "Arial, sans-serif", textHeight: 2.5, terminator: "archtick", annotative: true, annoScales: "", layer: "ANNO20" },\r\n    this.mouseScreen`;

const fixedPart = `"1:20": { precision: "0", scale: 20, font: "Arial, sans-serif", textHeight: 2.5, terminator: "archtick", annotative: true, annoScales: "", layer: "ANNO20" },
        "1:15": { precision: "0", scale: 15, font: "Arial, sans-serif", textHeight: 2.5, terminator: "archtick", annotative: true, annoScales: "", layer: "ANNO15" },
        "1:10": { precision: "0", scale: 10, font: "Arial, sans-serif", textHeight: 2.5, terminator: "archtick", annotative: true, annoScales: "", layer: "ANNO10" },
        "1:5": { precision: "0", scale: 5, font: "Arial, sans-serif", textHeight: 2.5, terminator: "archtick", annotative: true, annoScales: "", layer: "ANNO5" },
        "1:2": { precision: "0", scale: 2, font: "Arial, sans-serif", textHeight: 2.5, terminator: "archtick", annotative: true, annoScales: "", layer: "ANNO2" },
        "1:1": { precision: "0", scale: 1, font: "Arial, sans-serif", textHeight: 2.5, terminator: "archtick", annotative: true, annoScales: "", layer: "ANNO1" }
      },
      wallPresets: {
        "Standard": [
            { type: 'structural', thickness: 200, pattern: 'none', color: '#aaaaaa', layer: 'ByLayer' }
        ]
      }
    };
    this.appSettings = savedSettings ? { ...defaults, ...JSON.parse(savedSettings) } : defaults;
    
    // Safety check: ensure annotationPresets object exists
    if (!this.appSettings.annotationPresets) this.appSettings.annotationPresets = {};
    
    // One-time migration: run upgrade only if not already done.
    // Previously this ran every startup and overwrote user-customized fields (layer, textHeight, etc.)
    // on existing built-in presets. Now we only run it once and mark it done.
    if (!this.appSettings._presetsMigrated) {
        for (const p in defaults.annotationPresets) {
            if (!this.appSettings.annotationPresets[p]) {
                this.appSettings.annotationPresets[p] = defaults.annotationPresets[p];
            } else {
                if (this.appSettings.annotationPresets[p].terminator === "archtick") {
                    this.appSettings.annotationPresets[p].terminator = "tick";
                }
                if (this.appSettings.annotationPresets[p].annotative === undefined) {
                    this.appSettings.annotationPresets[p].annotative = true;
                }
            }
        }
        this.appSettings._presetsMigrated = true;
    }
    
    if (!this.appSettings.wallPresets) this.appSettings.wallPresets = {};
    for (const p in defaults.wallPresets) {
        if (!this.appSettings.wallPresets[p]) {
            this.appSettings.wallPresets[p] = defaults.wallPresets[p];
        }
    }
    
    if (this.appSettings.theme === 'light') {
        document.documentElement.setAttribute('data-theme', 'light');
    }
    
    this.polarMode=false;
    this.showGrid=true;
    this.gridSize=1000;
    this.mouseWorld=new Vec2();
    this.mouseScreen`;

if (code.includes(truncPoint)) {
  code = code.replace(truncPoint, fixedPart);
  fs.writeFileSync('D:\\myCADapp\\src\\app\\CADApplication.js', code);
  console.log('Successfully repaired CADApplication.js!');
} else {
  // Show what's actually there
  const idx = code.indexOf('"1:20"');
  console.log('Could not find exact match. Context around 1:20:');
  console.log(JSON.stringify(code.substring(idx, idx + 250)));
}
