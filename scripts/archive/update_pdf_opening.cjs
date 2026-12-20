const fs = require('fs');
let code = fs.readFileSync('D:\\myCADapp\\src\\app\\CADApplication.js', 'utf8');

const openingExportRegex = /\} else if \(e\.type === 'OPENING'\) \{[\s\S]*?(?=\} else if \(e\.type === 'ELLIPSE'\))/;

const newOpeningExport = `} else if (e.type === 'OPENING') {
        const wall = this.entities.find(ent => ent.id === e.wallId);
        if (wall) {
          let pos, ang, t;
          if (typeof e.frame === 'function') {
            const f = e.frame(wall);
            if (f) { pos = f.pos; ang = f.ang; t = f.t; }
          } else {
            const dx = wall.p2.x - wall.p1.x;
            const dy = wall.p2.y - wall.p1.y;
            const l = Math.hypot(dx, dy);
            if (l > 1e-10) {
              pos = { x: wall.p1.x + (dx/l)*e.offset, y: wall.p1.y + (dy/l)*e.offset };
              ang = Math.atan2(dy, dx);
              t = wall.thickness;
            }
          }
          if (pos) {
            const w = e.width;
            const hw = w / 2;
            const ft = e.frameThickness !== undefined ? e.frameThickness : 50;
            const pt = e.panelThickness !== undefined ? e.panelThickness : (e.kind === 'door' ? 40 : 10);
            const jT = Math.max(t, e.jambDepth || 0);
            const ht = jT / 2;
            
            const localToPdf = (lx, ly) => {
              ly = -ly; // Invert Y to match Canvas coordinate system
              const cosA = Math.cos(ang);
              const sinA = Math.sin(ang);
              const wx = pos.x + (lx * cosA - ly * sinA);
              const wy = pos.y + (lx * sinA + ly * cosA);
              return transformWorldToPdf({ x: wx, y: wy });
            };

            const flipXScale = e.flipX ? -1 : 1;
            const L = (x, y) => localToPdf(x * flipXScale, y);

            if (e.kind === 'door') {
              const isFlipY = e.flipY || e.flip;
              const flipM = isFlipY ? -1 : 1;
              
              // 1. Jambs
              drawClippedLine(L(-hw - ft, -ht).x, L(-hw - ft, -ht).y, L(-hw, -ht).x, L(-hw, -ht).y);
              drawClippedLine(L(-hw, -ht).x, L(-hw, -ht).y, L(-hw, ht).x, L(-hw, ht).y);
              drawClippedLine(L(-hw, ht).x, L(-hw, ht).y, L(-hw - ft, ht).x, L(-hw - ft, ht).y);
              drawClippedLine(L(-hw - ft, ht).x, L(-hw - ft, ht).y, L(-hw - ft, -ht).x, L(-hw - ft, -ht).y);

              drawClippedLine(L(hw, -ht).x, L(hw, -ht).y, L(hw + ft, -ht).x, L(hw + ft, -ht).y);
              drawClippedLine(L(hw + ft, -ht).x, L(hw + ft, -ht).y, L(hw + ft, ht).x, L(hw + ft, ht).y);
              drawClippedLine(L(hw + ft, ht).x, L(hw + ft, ht).y, L(hw, ht).x, L(hw, ht).y);
              drawClippedLine(L(hw, ht).x, L(hw, ht).y, L(hw, -ht).x, L(hw, -ht).y);

              // 2. Door Panel
              const py = flipM > 0 ? 0 : -w;
              drawClippedLine(L(-hw, py).x, L(-hw, py).y, L(-hw + pt, py).x, L(-hw + pt, py).y);
              drawClippedLine(L(-hw + pt, py).x, L(-hw + pt, py).y, L(-hw + pt, py + w).x, L(-hw + pt, py + w).y);
              drawClippedLine(L(-hw + pt, py + w).x, L(-hw + pt, py + w).y, L(-hw, py + w).x, L(-hw, py + w).y);
              drawClippedLine(L(-hw, py + w).x, L(-hw, py + w).y, L(-hw, py).x, L(-hw, py).y);
              
              // 3. Swing arc
              const ltScale = this.appSettings.linetypeScale || 1.0;
              const dash = 10 * globalScale * ltScale; 
              if (e.swingStyle !== 'hidden' && typeof doc.setLineDashPattern === 'function') {
                  doc.setLineDashPattern([dash, dash], 0);
              }
              const arcPts = 24;
              const startAng = 0;
              const endAng = (flipM * Math.PI)/2;
              let prevPt = L(-hw + Math.cos(startAng)*w, Math.sin(startAng)*w);
              for (let i=1; i<=arcPts; i++) {
                 const a = startAng + (endAng - startAng) * (i / arcPts);
                 const nextPt = L(-hw + Math.cos(a)*w, Math.sin(a)*w);
                 drawClippedLine(prevPt.x, prevPt.y, nextPt.x, nextPt.y);
                 prevPt = nextPt;
              }
              if (typeof doc.setLineDashPattern === 'function') doc.setLineDashPattern([], 0);

            } else { // window
              // Sill lines
              doc.setDrawColor('#aaaaaa');
              drawClippedLine(L(-hw, -ht).x, L(-hw, -ht).y, L(hw, -ht).x, L(hw, -ht).y);
              drawClippedLine(L(-hw, ht).x, L(-hw, ht).y, L(hw, ht).x, L(hw, ht).y);
              doc.setDrawColor(props.color);
              
              // Frames
              drawClippedLine(L(-hw, -ht).x, L(-hw, -ht).y, L(-hw + ft, -ht).x, L(-hw + ft, -ht).y);
              drawClippedLine(L(-hw + ft, -ht).x, L(-hw + ft, -ht).y, L(-hw + ft, ht).x, L(-hw + ft, ht).y);
              drawClippedLine(L(-hw + ft, ht).x, L(-hw + ft, ht).y, L(-hw, ht).x, L(-hw, ht).y);
              drawClippedLine(L(-hw, ht).x, L(-hw, ht).y, L(-hw, -ht).x, L(-hw, -ht).y);

              drawClippedLine(L(hw - ft, -ht).x, L(hw - ft, -ht).y, L(hw, -ht).x, L(hw, -ht).y);
              drawClippedLine(L(hw, -ht).x, L(hw, -ht).y, L(hw, ht).x, L(hw, ht).y);
              drawClippedLine(L(hw, ht).x, L(hw, ht).y, L(hw - ft, ht).x, L(hw - ft, ht).y);
              drawClippedLine(L(hw - ft, ht).x, L(hw - ft, ht).y, L(hw - ft, -ht).x, L(hw - ft, -ht).y);

              // Glass pane
              drawClippedLine(L(-hw + ft, -pt/2).x, L(-hw + ft, -pt/2).y, L(hw - ft, -pt/2).x, L(hw - ft, -pt/2).y);
              drawClippedLine(L(hw - ft, -pt/2).x, L(hw - ft, -pt/2).y, L(hw - ft, pt/2).x, L(hw - ft, pt/2).y);
              drawClippedLine(L(hw - ft, pt/2).x, L(hw - ft, pt/2).y, L(-hw + ft, pt/2).x, L(-hw + ft, pt/2).y);
              drawClippedLine(L(-hw + ft, pt/2).x, L(-hw + ft, pt/2).y, L(-hw + ft, -pt/2).x, L(-hw + ft, -pt/2).y);
            }
          }
        }
      `;

if (code.match(openingExportRegex)) {
  code = code.replace(openingExportRegex, newOpeningExport);
  fs.writeFileSync('D:\\myCADapp\\src\\app\\CADApplication.js', code);
  console.log('CADApplication.js PDF export updated!');
} else {
  console.log('Regex not found for OPENING PDF export.');
}
