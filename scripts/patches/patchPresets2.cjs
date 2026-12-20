const fs = require('fs');
let c = fs.readFileSync('src/app/CADApplication.js', 'utf8');

const targetStr = `      annotationPresets: {
        "Standard": {
          precision: "2",
          scale: 1,
          font: "Arial, sans-serif",
          textHeight: 3.0,
          terminator: "arrow",
          annotative: true,
          annoScales: "",
          layer: "0"
        }
      }
    };
    this.appSettings = savedSettings ? { ...defaults, ...JSON.parse(savedSettings) } : defaults;`;

const newStr = `      annotationPresets: {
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
    
    // Parse saved settings safely
    let parsedSettings = {};
    if (savedSettings) {
        try { parsedSettings = JSON.parse(savedSettings); } catch(e){}
    }
    
    this.appSettings = { ...defaults, ...parsedSettings };
    
    // Safety check: ensure annotationPresets object exists
    if (!this.appSettings.annotationPresets) {
        this.appSettings.annotationPresets = {};
    }
    
    // Merge missing default presets into user's existing settings
    for (const p in defaults.annotationPresets) {
        if (!this.appSettings.annotationPresets[p]) {
            this.appSettings.annotationPresets[p] = defaults.annotationPresets[p];
        }
    }`;

if(c.includes(targetStr)) {
    c = c.replace(targetStr, newStr);
    fs.writeFileSync('src/app/CADApplication.js', c);
    console.log("Patched presets!");
} else {
    console.log("Could not find targetStr");
}
