const fs = require('fs');

let js = fs.readFileSync('src/app/CADApplication.js', 'utf8');

const oldParse = `       const num = parseFloat(parts[0]);
       const den = parseFloat(parts[1]);
       if (den !== 0 && !isNaN(num) && !isNaN(den)) return num / den;`;

const newParse = `       const num = parseFloat(parts[0]);
       const den = parseFloat(parts[1]);
       if (num !== 0 && !isNaN(num) && !isNaN(den)) return den / num;`;

if (js.includes(oldParse)) {
  js = js.replace(oldParse, newParse);
  fs.writeFileSync('src/app/CADApplication.js', js);
  console.log("Fixed parseAnnoScalesStr to return scale factor (den/num).");
} else {
  console.log("Could not find parseAnnoScalesStr.");
}
