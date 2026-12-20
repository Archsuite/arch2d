const fs = require('fs');
let c = fs.readFileSync('src/app/CADApplication.js', 'utf8');

const targetStr = `      pickboxSize: 6,
      pointerColor: 'ByTheme',
      pointerLineWeight: 0.5,
    this.polarMode=false;
    this.showGrid=true;`;

const fixStr = `      pickboxSize: 6,
      pointerColor: 'ByTheme',
      pointerLineWeight: 0.5,
      bgColor: '#111111',
      units: 'mm',
      gpuAcceleration: true,
      antialiasing: true,
      gridLimitWidth: 1000,
      gridLimitHeight: 1000,
      annotationPresets: {
        "Standard": { precision: "2", scale: 1, font: "Arial, sans-serif", textHeight: 3.0, terminator: "arrow", annotative: true, annoScales: "", layer: "0" },
        "1:200": { precision: "0", scale: 200, font: "Arial, sans-serif", textHeight: 2.5, terminator: "archtick", annotative: false, annoScales: "", layer: "ANNO200" },
        "1:150": { precision: "0", scale: 150, font: "Arial, sans-serif", textHeight: 2.5, terminator: "archtick", annotative: false, annoScales: "", layer: "ANNO150" },
        "1:100": { precision: "0", scale: 100, font: "Arial, sans-serif", textHeight: 2.5, terminator: "archtick", annotative: false, annoScales: "", layer: "ANNO100" },
        "1:75": { precision: "0", scale: 75, font: "Arial, sans-serif", textHeight: 2.5, terminator: "archtick", annotative: false, annoScales: "", layer: "ANNO75" },
        "1:50": { precision: "0", scale: 50, font: "Arial, sans-serif", textHeight: 2.5, terminator: "archtick", annotative: false, annoScales: "", layer: "ANNO50" },
        "1:30": { precision: "0", scale: 30, font: "Arial, sans-serif", textHeight: 2.5, terminator: "archtick", annotative: false, annoScales: "", layer: "ANNO30" },
        "1:20": { precision: "0", scale: 20, font: "Arial, sans-serif", textHeight: 2.5, terminator: "archtick", annotative: false, annoScales: "", layer: "ANNO20" },
        "1:15": { precision: "0", scale: 15, font: "Arial, sans-serif", textHeight: 2.5, terminator: "archtick", annotative: false, annoScales: "", layer: "ANNO15" },
        "1:10": { precision: "0", scale: 10, font: "Arial, sans-serif", textHeight: 2.5, terminator: "archtick", annotative: false, annoScales: "", layer: "ANNO10" },
        "1:5": { precision: "0", scale: 5, font: "Arial, sans-serif", textHeight: 2.5, terminator: "archtick", annotative: false, annoScales: "", layer: "ANNO5" },
        "1:2": { precision: "0", scale: 2, font: "Arial, sans-serif", textHeight: 2.5, terminator: "archtick", annotative: false, annoScales: "", layer: "ANNO2" },
        "1:1": { precision: "0", scale: 1, font: "Arial, sans-serif", textHeight: 2.5, terminator: "archtick", annotative: false, annoScales: "", layer: "ANNO1" }
      }
    };
    this.appSettings = savedSettings ? { ...defaults, ...JSON.parse(savedSettings) } : defaults;
    
    // Merge new defaults into existing settings to prevent old localStorage from wiping them
    for (const p in defaults.annotationPresets) {
      if (!this.appSettings.annotationPresets[p]) {
        this.appSettings.annotationPresets[p] = defaults.annotationPresets[p];
      }
    }

    this.polarMode=false;
    this.showGrid=true;`;

c = c.replace(targetStr, fixStr);
fs.writeFileSync('src/app/CADApplication.js', c);
console.log("Restored CADApplication.js settings block");
