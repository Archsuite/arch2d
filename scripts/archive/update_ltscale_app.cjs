const fs = require('fs');
let code = fs.readFileSync('D:\\myCADapp\\src\\app\\CADApplication.js', 'utf8');

// Fix the line type scale formula
const regex = /const s = \(1 \/ \(tf\.scale \/ 10\)\) \* ltScale; \/\/ scale factor/g;
const replacement = `// LT Scale is multiplied by tf.scale to maintain correct world-space dash lengths
    const s = ltScale * tf.scale;`;

if (code.match(regex)) {
  code = code.replace(regex, replacement);
  fs.writeFileSync('D:\\myCADapp\\src\\app\\CADApplication.js', code);
  console.log('CADApplication.js LTSCALE fixed!');
} else {
  console.log('Regex not found in CADApplication.js');
}
