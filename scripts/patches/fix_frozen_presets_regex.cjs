const fs = require('fs');

let js = fs.readFileSync('src/app/CADApplication.js', 'utf8');

// Fix exportPDF() loop using Regex
const pdfRegex = /const modelEntities = this\.entities\.filter\(m => \(m\.space \|\| 'model'\) === 'model'\);\s*for \(const me of modelEntities\) \{\s*renderEntityToJSPDF\(me, \(pw\) => \{/g;
js = js.replace(pdfRegex, `const modelEntities = this.entities.filter(m => (m.space || 'model') === 'model');
          for (const me of modelEntities) {
            if (e.frozenPresets && me.preset && e.frozenPresets.includes(me.preset)) continue;
            renderEntityToJSPDF(me, (pw) => {`);

// Fix doPrint() loop using Regex
const svgRegex = /modelEntities\.forEach\(me => \{\s*svg \+= renderModelEntitySVG\(me, scale\);\s*\}\);/g;
js = js.replace(svgRegex, `modelEntities.forEach(me => {
          if (vp.frozenPresets && me.preset && vp.frozenPresets.includes(me.preset)) return;
          svg += renderModelEntitySVG(me, scale);
        });`);

fs.writeFileSync('src/app/CADApplication.js', js);
console.log("Successfully fixed frozen presets in exporters using Regex.");
