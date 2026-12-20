const fs = require('fs');
let code = fs.readFileSync('D:\\myCADapp\\src\\app\\CADApplication.js', 'utf8');

// 1. Fix openingIntervals in PDF export
const wallCutTarget = `        const openingIntervals = openings.map(o => {
          return { start: o.offset - o.width/2, end: o.offset + o.width/2 };
        });`;
const wallCutReplacement = `        const openingIntervals = openings.map(o => {
          const ft = o.frameThickness !== undefined ? o.frameThickness : 50;
          const totalW = o.width + (ft * 2);
          return { start: o.offset - totalW/2, end: o.offset + totalW/2 };
        });`;
code = code.replace(wallCutTarget, wallCutReplacement);

// 2. Fix OPENING drawing logic in PDF export
const openingTarget = /          if \(pos\) \{[\s\S]*?              drawClippedLine\(p5\.x, p5\.y, p6\.x, p6\.y\);\n            \}\n          \}\n        \}\n      \} else if \(e\.type === 'RECTANGLE'\)/;

const openingReplacement = `          if (pos) {
            const w = e.width;
            const hw = w / 2;
            const t2 = t / 2;
            const ft = e.frameThickness !== undefined ? e.frameThickness : 50;
            const pt = e.panelThickness !== undefined ? e.panelThickness : (e.kind === 'door' ? 40 : 10);
            const jt = Math.max(t, e.jambDepth || 0) / 2;
            
            const localToPdf = (lx, ly) => {
              const cosA = Math.cos(ang);
              const sinA = Math.sin(ang);
              const wx = pos.x + (lx * cosA - ly * sinA);
              const wy = pos.y + (lx * sinA + ly * cosA);
              return transformWorldToPdf({ x: wx, y: wy });
            };

            if (e.kind === 'door') {
              const flipM = e.flip ? -1 : 1;
              
              // Jambs
              let pA, pB;
              pA = localToPdf(-hw - ft, -jt); pB = localToPdf(-hw - ft, jt); drawClippedLine(pA.x, pA.y, pB.x, pB.y);
              pA = localToPdf(-hw, -jt); pB = localToPdf(-hw, jt); drawClippedLine(pA.x, pA.y, pB.x, pB.y);
              pA = localToPdf(hw, -jt); pB = localToPdf(hw, jt); drawClippedLine(pA.x, pA.y, pB.x, pB.y);
              pA = localToPdf(hw + ft, -jt); pB = localToPdf(hw + ft, jt); drawClippedLine(pA.x, pA.y, pB.x, pB.y);
              
              // Panel
              pA = localToPdf(-hw, 0); pB = localToPdf(-hw, flipM * w); drawClippedLine(pA.x, pA.y, pB.x, pB.y);
              
              // Swing
              doc.setDrawColor(e.swingColor || '#888888');
              const arcPts = 16;
              const startAng = 0;
              const endAng = (flipM * Math.PI)/2;
              let prevPt = localToPdf(-hw + Math.cos(startAng)*w, Math.sin(startAng)*w);
              for (let i=1; i<=arcPts; i++) {
                 const a = startAng + (endAng - startAng) * (i / arcPts);
                 const nextPt = localToPdf(-hw + Math.cos(a)*w, Math.sin(a)*w);
                 drawClippedLine(prevPt.x, prevPt.y, nextPt.x, nextPt.y);
                 prevPt = nextPt;
              }
              doc.setDrawColor(props.color);
            } else { // window
              // Jambs
              let pA, pB;
              pA = localToPdf(-hw - ft, -jt); pB = localToPdf(-hw - ft, jt); drawClippedLine(pA.x, pA.y, pB.x, pB.y);
              pA = localToPdf(-hw, -jt); pB = localToPdf(-hw, jt); drawClippedLine(pA.x, pA.y, pB.x, pB.y);
              pA = localToPdf(hw, -jt); pB = localToPdf(hw, jt); drawClippedLine(pA.x, pA.y, pB.x, pB.y);
              pA = localToPdf(hw + ft, -jt); pB = localToPdf(hw + ft, jt); drawClippedLine(pA.x, pA.y, pB.x, pB.y);

              // Sill lines
              doc.setDrawColor('#888888');
              pA = localToPdf(-hw, -t2); pB = localToPdf(hw, -t2); drawClippedLine(pA.x, pA.y, pB.x, pB.y);
              pA = localToPdf(-hw, t2); pB = localToPdf(hw, t2); drawClippedLine(pA.x, pA.y, pB.x, pB.y);
              doc.setDrawColor(props.color);

              // Window panes
              pA = localToPdf(-hw, -pt/2); pB = localToPdf(hw, -pt/2); drawClippedLine(pA.x, pA.y, pB.x, pB.y);
              pA = localToPdf(-hw, pt/2); pB = localToPdf(hw, pt/2); drawClippedLine(pA.x, pA.y, pB.x, pB.y);
              pA = localToPdf(-hw, 0); pB = localToPdf(hw, 0); drawClippedLine(pA.x, pA.y, pB.x, pB.y);
            }
          }
        }
      } else if (e.type === 'RECTANGLE')`;

code = code.replace(openingTarget, openingReplacement);
fs.writeFileSync('D:\\myCADapp\\src\\app\\CADApplication.js', code);
console.log('Successfully updated PDF export');
