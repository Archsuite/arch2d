const fs = require('fs');

let src = fs.readFileSync('D:/myCADapp/src/app/CADApplication.js', 'utf8');

// 1. Fix line 9787 (restore the deleted return statement in HATCH logic)
const corruptedHatch = `              const zh3 = sc3 * 0.5;
              patDef3 = \`<pattern id="\${pid3}" patternUnits="userSpaceOnUse" width="\${sc3}" height="\${zh3*2}"><polyline points="0,\${zh3} \${sc3/2},0 \${sc3},\${zh3}" fill="none" stroke="\${hFill3}" stroke-width="0.3" stroke-opacity="\${hAlpha3}" stroke-linejoin="round"/></pattern>\`;
            }
          case 'DIMENSION':
          case 'LEADER':
          case 'TAG':`;

const fixedHatch = `              const zh3 = sc3 * 0.5;
              patDef3 = \`<pattern id="\${pid3}" patternUnits="userSpaceOnUse" width="\${sc3}" height="\${zh3*2}"><polyline points="0,\${zh3} \${sc3/2},0 \${sc3},\${zh3}" fill="none" stroke="\${hFill3}" stroke-width="0.3" stroke-opacity="\${hAlpha3}" stroke-linejoin="round"/></pattern>\`;
            }
            return \`<defs>\${patDef3}</defs><path d="\${dh3}" fill="url(#\${pid3})" stroke="\${hFill3}" stroke-width="0.2" stroke-opacity="\${hAlpha3}"/>\`;
          }
          case 'DIMENSION':
          case 'LEADER':
          case 'TAG':`;

src = src.replace(corruptedHatch, fixedHatch);

// 2. Fix the corrupted OPENING logic in renderEntityToJSPDF
const corruptedOpening = `      } else if (e.type === 'OPENING') {
          const wall = this.entities.find(ent => ent.id === e.wallId);
          if (wall) {
            let pos, ang, t;
            if (typeof e.frame === 'function') {
              const f = e.frame(wall);
            
            drawText(txt, pmx.x + toffX + alignOffX, pmx.y + toffY + alignOffY, h, 'left', 'middle', -angDeg);
          }`;

const missingLogic = fs.readFileSync('D:/myCADapp/missing_logic.txt', 'utf8');

src = src.replace(corruptedOpening, missingLogic);

fs.writeFileSync('D:/myCADapp/src/app/CADApplication.js', src);
console.log('Successfully repaired CADApplication.js');
