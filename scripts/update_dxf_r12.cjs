const fs = require('fs');
let code = fs.readFileSync('src/io/DXFHandler.js', 'utf8');

// 1. Change version to AC1009 (AutoCAD R12)
code = code.replace(/pair\(1,'AC1027'\);/g, "pair(1,'AC1009');");

// 2. Rewrite LWPOLYLINE writing logic to output R12 POLYLINE -> VERTEX -> SEQEND
const newPolylineWrite = `
          pair(0,'POLYLINE');
          pair(8,e.layer);
          if((e.space || 'model') !== 'model') pair(67, '1');
          pair(66,'1'); // Entities follow
          pair(70, e.closed ? '1' : '0');
          pair(62,DXFHandler.hexToACI(e.color));
          pair(10,'0'); pair(20,'0'); pair(30,'0'); // Dummy elevation
          
          let pointsToExport = e.points;
          if (e.type === 'RECTANGLE' && e.p1 && e.p2) {
             pointsToExport = [
               e.p1, 
               {x: e.p2.x, y: e.p1.y}, 
               e.p2, 
               {x: e.p1.x, y: e.p2.y}
             ];
             e.closed = true;
             pair(70, '1'); // Override to closed
          } else if (e.type === 'POLYGON' && typeof e.getPoints === 'function') {
             pointsToExport = e.getPoints();
             e.closed = true;
             pair(70, '1');
          }
          
          if (pointsToExport) {
            pointsToExport.forEach(p=>{
              pair(0,'VERTEX');
              pair(8,e.layer);
              if((e.space || 'model') !== 'model') pair(67, '1');
              pair(10,p.x.toFixed(6)); pair(20,p.y.toFixed(6)); pair(30,'0');
            });
          }
          pair(0,'SEQEND');
          pair(8,e.layer);
          if((e.space || 'model') !== 'model') pair(67, '1');
          break;
`;

// Replace the cases:
// case 'POLYLINE':
// case 'LWPOLYLINE':
// ... break;
// case 'RECTANGLE':
// ... break;
// case 'POLYGON':
// ... break;

// Since it's hard to regex perfectly over multiple blocks, we'll manually splice it.
code = code.replace(/case 'POLYLINE':[\s\S]*?(?=case 'CIRCLE':)/, `case 'POLYLINE':
        case 'LWPOLYLINE':
        case 'RECTANGLE':
        case 'POLYGON':${newPolylineWrite}
        `);

fs.writeFileSync('src/io/DXFHandler.js', code);
console.log('Fixed DXF Handler for AC1009 and R12 Polylines.');
