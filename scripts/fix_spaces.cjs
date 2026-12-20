const fs = require('fs');
let code = fs.readFileSync('src/app/CADApplication.js', 'utf8');

code = code.replace(/e\.space === 'model'/g, "(e.space || 'model') === 'model'");
code = code.replace(/e\.space === this\.workspaceMode/g, "(e.space || 'model') === this.workspaceMode");

fs.writeFileSync('src/app/CADApplication.js', code);
console.log('Fixed space fallbacks.');
