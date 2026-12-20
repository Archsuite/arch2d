const fs = require('fs');
let code = fs.readFileSync('src/io/DXFHandler.js', 'utf8');

// Strip out the old POLYGON case block
const start = code.indexOf("case 'POLYGON': {");
if (start !== -1) {
  const end = code.indexOf("case 'TEXT':", start);
  if (end !== -1) {
    code = code.substring(0, start) + code.substring(end);
    fs.writeFileSync('src/io/DXFHandler.js', code);
    console.log('Stripped duplicate POLYGON case.');
  }
}

// Clean up duplicate case LWPOLYLINE if any
code = code.replace(/case 'LWPOLYLINE':\s*case 'POLYLINE':\s*case 'LWPOLYLINE':/g, "case 'POLYLINE':\n        case 'LWPOLYLINE':");
fs.writeFileSync('src/io/DXFHandler.js', code);
console.log('Fixed syntax.');
