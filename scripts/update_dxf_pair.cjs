const fs = require('fs');
let code = fs.readFileSync('src/io/DXFHandler.js', 'utf8');

code = code.replace(/const pair=\(c,v\)=>\{dxf\+=\`\$\{String\(c\)\.padStart\(3\)\} \$\{v\}\$\{nl\}\`;\};/g, 
  "const pair=(c,v)=>{dxf+=`${String(c).padStart(3)}${nl}${v}${nl}`;};");

fs.writeFileSync('src/io/DXFHandler.js', code);
console.log('Fixed DXF pair function.');
