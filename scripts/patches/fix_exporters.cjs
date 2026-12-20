const fs = require('fs');

let js = fs.readFileSync('src/app/CADApplication.js', 'utf8');

// Fix exportPDF() loop
const oldPdfLoop = `          for (const me of modelEntities) {
            renderEntityToJSPDF(me, (pw) => {`;
const newPdfLoop = `          for (const me of modelEntities) {
            if (e.frozenPresets && me.preset && e.frozenPresets.includes(me.preset)) continue;
            renderEntityToJSPDF(me, (pw) => {`;

if (js.includes(oldPdfLoop)) {
  js = js.replace(oldPdfLoop, newPdfLoop);
}

// Fix doPrint() loop
const oldSvgLoop = `        modelEntities.forEach(me => {
          svg += renderModelEntitySVG(me, scale);
        });`;
const newSvgLoop = `        modelEntities.forEach(me => {
          if (vp.frozenPresets && me.preset && vp.frozenPresets.includes(me.preset)) return;
          svg += renderModelEntitySVG(me, scale);
        });`;

if (js.includes(oldSvgLoop)) {
  js = js.replace(oldSvgLoop, newSvgLoop);
}

fs.writeFileSync('src/app/CADApplication.js', js);
console.log("Fixed Viewport Frozen Presets for PDF and Print exporters!");
