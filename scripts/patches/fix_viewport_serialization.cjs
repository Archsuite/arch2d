const fs = require('fs');

let js = fs.readFileSync('src/app/CADApplication.js', 'utf8');

const regex = /\} else if \(e\.type === 'TEXT' \|\| e\.type === 'MTEXT'\) \{\s*metadata\.annoData\[i\] = \{ font: e\.font, annotative: e\.annotative, terminator: e\.terminator, textHeight: e\.textHeight, dimScale: e\.dimScale, annotativeScales: e\.annotativeScales, preset: e\.preset \};\s*\}/g;

const replacement = `} else if (e.type === 'TEXT' || e.type === 'MTEXT' || e.type === 'VIEWPORT') {
        metadata.annoData[i] = { font: e.font, annotative: e.annotative, terminator: e.terminator, textHeight: e.textHeight, dimScale: e.dimScale, annotativeScales: e.annotativeScales, preset: e.preset, frozenPresets: e.frozenPresets, hideOutline: e.hideOutline, showTitle: e.showTitle, titleName: e.titleName, titleNumber: e.titleNumber, titleSize: e.titleSize };
      }`;

let matchCount = 0;
js = js.replace(regex, () => {
    matchCount++;
    return replacement;
});

fs.writeFileSync('src/app/CADApplication.js', js);
console.log("Replaced occurrences: " + matchCount);
