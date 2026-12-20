const fs = require('fs');
let code = fs.readFileSync('src/io/DXFHandler.js', 'utf8');

code = code.replace(/if\(props\[6\]\) entity\.linetype=props\[6\];/g, 
  "if(props[6]) entity.linetype=props[6];\n      if(props[67] && props[67] === '1') entity.space = 'layout1'; else entity.space = 'model';");

code = code.replace(/pair\(8,e\.layer\);/g, 
  "pair(8,e.layer);\n          if((e.space || 'model') !== 'model') pair(67, '1');");

fs.writeFileSync('src/io/DXFHandler.js', code);
console.log('Updated DXFHandler for Paper Space.');
