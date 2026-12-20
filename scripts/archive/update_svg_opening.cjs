const fs = require('fs');
let code = fs.readFileSync('D:\\myCADapp\\src\\app\\CADApplication.js', 'utf8');

const regexModelSVG = /(case 'DIMENSION':[\s\S]*?)(default: return '';)/;

const openingCase = `          case 'OPENING': {
            const wall = this.entities.find(ent => ent.id === me.wallId);
            if (!wall) return '';
            let pos, ang, t;
            if (typeof me.frame === 'function') {
              const f = me.frame(wall);
              if (f) { pos = f.pos; ang = f.ang; t = f.t; }
            } else {
              const dx = wall.p2.x - wall.p1.x;
              const dy = wall.p2.y - wall.p1.y;
              const l = Math.hypot(dx, dy);
              if (l > 1e-10) {
                pos = { x: wall.p1.x + (dx/l)*me.offset, y: wall.p1.y + (dy/l)*me.offset };
                ang = Math.atan2(dy, dx);
                t = wall.thickness;
              }
            }
            if (!pos) return '';

            const w = me.width;
            const hw = w / 2;
            const ft = me.frameThickness !== undefined ? me.frameThickness : 50;
            const pt = me.panelThickness !== undefined ? me.panelThickness : (me.kind === 'door' ? 40 : 10);
            const jT = Math.max(t, me.jambDepth || 0);
            const ht = jT / 2;
            
            const flipXScale = me.flipX ? -1 : 1;
            const localToSvg = (lx, ly) => {
              lx *= flipXScale;
              const cosA = Math.cos(ang);
              const sinA = Math.sin(ang);
              return {
                x: pos.x + (lx * cosA - ly * sinA),
                y: pos.y + (lx * sinA + ly * cosA)
              };
            };
            const L = (x, y) => {
               const p = localToSvg(x, y);
               return \`\${p.x},\${p.y}\`;
            };

            let svg = '';
            const line = (x1, y1, x2, y2, extraStroke='') => \`<line x1="\${localToSvg(x1,y1).x}" y1="\${localToSvg(x1,y1).y}" x2="\${localToSvg(x2,y2).x}" y2="\${localToSvg(x2,y2).y}" \${extraStroke||stroke}/>\`;

            if (me.kind === 'door') {
              const isFlipY = me.flipY || me.flip;
              const flipM = isFlipY ? -1 : 1;
              
              // 1. Jambs
              svg += \`<polygon points="\${L(-hw-ft,-ht)} \${L(-hw,-ht)} \${L(-hw,ht)} \${L(-hw-ft,ht)}" \${stroke}/>\`;
              svg += \`<polygon points="\${L(hw,-ht)} \${L(hw+ft,-ht)} \${L(hw+ft,ht)} \${L(hw,ht)}" \${stroke}/>\`;

              // 2. Door Panel
              const py = flipM > 0 ? 0 : -w;
              svg += \`<polygon points="\${L(-hw,py)} \${L(-hw+pt,py)} \${L(-hw+pt,py+w)} \${L(-hw,py+w)}" \${stroke}/>\`;
              
              // 3. Swing arc
              if (me.swingStyle !== 'hidden') {
                const ltScale = this.appSettings?.linetypeScale || 1.0;
                const dashLen = 10 * globalScale * ltScale; 
                const arcStroke = \`stroke="\${props.color}" stroke-width="\${lw}" fill="none" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke" stroke-dasharray="\${dashLen} \${dashLen}"\`;
                
                const startPt = localToSvg(-hw + w, 0);
                const endPt = localToSvg(-hw, flipM * w);
                const sweepFlag = (flipXScale * flipM > 0) ? 1 : 0;
                
                svg += \`<path d="M \${startPt.x} \${startPt.y} A \${w} \${w} 0 0 \${sweepFlag} \${endPt.x} \${endPt.y}" \${arcStroke}/>\`;
              }
            } else { // window
              // Sill lines
              const sillStroke = \`stroke="#aaaaaa" stroke-width="\${lw}" fill="none" vector-effect="non-scaling-stroke"\`;
              svg += line(-hw, -ht, hw, -ht, sillStroke);
              svg += line(-hw, ht, hw, ht, sillStroke);
              
              // Frames
              svg += \`<polygon points="\${L(-hw,-ht)} \${L(-hw+ft,-ht)} \${L(-hw+ft,ht)} \${L(-hw,ht)}" \${stroke}/>\`;
              svg += \`<polygon points="\${L(hw-ft,-ht)} \${L(hw,-ht)} \${L(hw,ht)} \${L(hw-ft,ht)}" \${stroke}/>\`;

              // Glass pane
              svg += \`<polygon points="\${L(-hw+ft,-pt/2)} \${L(hw-ft,-pt/2)} \${L(hw-ft,pt/2)} \${L(-hw+ft,pt/2)}" \${stroke}/>\`;
            }
            return svg;
          }
          `;

if (code.match(regexModelSVG)) {
  code = code.replace(regexModelSVG, (match, p1, p2) => p1 + openingCase + p2);
  fs.writeFileSync('D:\\myCADapp\\src\\app\\CADApplication.js', code);
  console.log('CADApplication.js SVG export updated!');
} else {
  console.log('Regex not found for SVG export.');
}
