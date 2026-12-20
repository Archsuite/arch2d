const fs = require('fs');

let js = fs.readFileSync('src/app/CADApplication.js', 'utf8');

const oldPatScale = `const patScale = (e.scale || 1) * 10 * globalScale;`;
const newPatScale = `const patScale = (e.scale || 1) * 10;`;

if (js.includes(oldPatScale)) {
  js = js.replace(oldPatScale, newPatScale);
  fs.writeFileSync('src/app/CADApplication.js', js);
  console.log("Fixed PDF Hatch Density Scaling!");
} else {
  console.log("Could not find the patScale line.");
}
