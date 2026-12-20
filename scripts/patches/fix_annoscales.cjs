const fs = require('fs');
let js = fs.readFileSync('src/app/CADApplication.js', 'utf8');

const parserLogic = `function parseAnnoScalesStr(str) {
  if (!str || !str.trim()) return [];
  return str.split(',').map(s => {
    s = s.trim();
    if (s.includes(':')) {
       const parts = s.split(':');
       const num = parseFloat(parts[0]);
       const den = parseFloat(parts[1]);
       if (den !== 0 && !isNaN(num) && !isNaN(den)) return num / den;
    } else {
       const val = parseFloat(s);
       if (!isNaN(val)) return val;
    }
    return NaN;
  }).filter(s => !isNaN(s));
}`;

// Add the parser function at the top of the file if not already there
if (!js.includes('parseAnnoScalesStr')) {
  js = js.replace(/export class CADApplication \{/, parserLogic + '\n\nexport class CADApplication {');
}

// Replace the bad inline parsing
js = js.replace(
  /const aScales = scalesInput\.trim\(\) \? scalesInput\.split\(\',\('\)\.map\(s=>parseFloat\(s\.trim\(\)\)\)\.filter\(s=>!isNaN\(s\)\) : \[\];/g,
  'const aScales = parseAnnoScalesStr(scalesInput);'
);
// Also replace the other one
js = js.replace(
  /const aScales = scalesInput\.trim\(\) \? scalesInput\.split\(\',\('\)\.map\(s=>parseFloat\(s\.trim\(\)\)\)\.filter\(s=>!isNaN\(s\)\) : \[\];/, // Just in case regex fails
  'const aScales = parseAnnoScalesStr(scalesInput);'
);

js = js.replace(
  /const aScales = preset\.annoScales\.trim\(\) \? preset\.annoScales\.split\(\',\('\)\.map\(s=>parseFloat\(s\.trim\(\)\)\)\.filter\(s=>!isNaN\(s\)\) : \[\];/g,
  'const aScales = parseAnnoScalesStr(preset.annoScales);'
);
js = js.replace(
  /const aScales = scalesInput\.trim\(\) \? scalesInput\.split\(\',\('\)\.map\(s=>parseFloat\(s\.trim\(\)\)\)\.filter\(s=>!isNaN\(s\)\) : \[\];/g,
  'const aScales = parseAnnoScalesStr(scalesInput);'
);

// Actually, writing a literal replace is safer since the regex might be tricky with parens
js = js.replace("const aScales = scalesInput.trim() ? scalesInput.split(',').map(s=>parseFloat(s.trim())).filter(s=>!isNaN(s)) : [];", "const aScales = parseAnnoScalesStr(scalesInput);");
js = js.replace("const aScales = preset.annoScales.trim() ? preset.annoScales.split(',').map(s=>parseFloat(s.trim())).filter(s=>!isNaN(s)) : [];", "const aScales = parseAnnoScalesStr(preset.annoScales);");

fs.writeFileSync('src/app/CADApplication.js', js);
console.log("Fixed annotative scale string parsing!");
