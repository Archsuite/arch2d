const fs = require('fs');

let js = fs.readFileSync('src/app/CADApplication.js', 'utf8');

const startStr = `// --- Bounding box ---`;
const endStr = `doc.lines(polyDeltas, ptsPdf[0].x, ptsPdf[0].y, [1, 1], 'S', true);\n            }`;

const startIndex = js.indexOf(startStr);
const endIndex = js.indexOf(endStr);

if (startIndex !== -1 && endIndex !== -1) {
  const replacementStr = `// --- Bounding box (in World Space) ---
            const worldPts = e.boundaryPoints;
            let wMinX = Infinity, wMinY = Infinity, wMaxX = -Infinity, wMaxY = -Infinity;
            worldPts.forEach(p => {
              if (p.x < wMinX) wMinX = p.x; if (p.y < wMinY) wMinY = p.y;
              if (p.x > wMaxX) wMaxX = p.x; if (p.y > wMaxY) wMaxY = p.y;
            });
            const wW = wMaxX - wMinX, wH = wMaxY - wMinY;
            const wDiag = Math.sqrt(wW*wW + wH*wH);

            // Point-in-polygon test (ray casting)
            const pip = (x, y, poly) => {
              let inside = false;
              for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
                const xi = poly[i].x, yi = poly[i].y, xj = poly[j].x, yj = poly[j].y;
                if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inside = !inside;
              }
              return inside;
            };

            // Clip a line segment to the polygon
            const clipLine = (x1, y1, x2, y2, poly) => {
              const nPts = poly.length;
              const dx = x2 - x1, dy = y2 - y1;
              const len = Math.sqrt(dx*dx + dy*dy);
              if (len < 1e-8) return [];
              const ts = [];
              for (let i = 0; i < nPts; i++) {
                const ax = poly[i].x, ay = poly[i].y;
                const bx = poly[(i+1) % nPts].x, by = poly[(i+1) % nPts].y;
                const edx = bx - ax, edy = by - ay;
                const denom = dx * edy - dy * edx;
                if (Math.abs(denom) < 1e-8) continue;
                const s = ((ax - x1) * dy - (ay - y1) * dx) / denom;
                if (s < -1e-6 || s > 1 + 1e-6) continue;
                const t = ((ax - x1) * edy - (ay - y1) * edx) / denom;
                ts.push(Math.max(0, Math.min(1, t)));
              }
              ts.sort((a, b) => a - b);
              const uniq = ts.filter((t, i) => i === 0 || t - ts[i-1] > 1e-6);
              const segments = [0, ...uniq, 1];
              const segs = [];
              for (let i = 0; i < segments.length - 1; i++) {
                const tA = segments[i];
                const tB = segments[i+1];
                if (tB - tA < 1e-6) continue;
                const tMid = (tA + tB) / 2;
                if (pip(x1 + tMid * dx, y1 + tMid * dy, poly)) {
                  segs.push([x1 + tA*dx, y1 + tA*dy, x1 + tB*dx, y1 + tB*dy]);
                }
              }
              return segs;
            };

            const drawClipped = (x1, y1, x2, y2) => {
              clipLine(x1, y1, x2, y2, worldPts).forEach(([sx1, sy1, sx2, sy2]) => {
                const p1 = transformWorldToPdf({x: sx1, y: sy1});
                const p2 = transformWorldToPdf({x: sx2, y: sy2});
                drawClippedLine(p1.x, p1.y, p2.x, p2.y);
              });
            };

            // --- Pattern: scale of pattern lines ---
            // RULE COMPLIANT: NEVER DOUBLE-MULTIPLY vpScale! Evaluated entirely in World Coordinates.
            const patScale = (e.scale || 1) * 10;

            if (e.pattern === 'solid') {
              // Filled polygon
              doc.setFillColor(blR, blG, blB);
              doc.setDrawColor(blR, blG, blB);
              doc.lines(polyDeltas, ptsPdf[0].x, ptsPdf[0].y, [1, 1], 'F', true);

            } else {
              // ---- Hatch patterns ----
              doc.setDrawColor(blR, blG, blB);
              doc.setLineWidth(0.18);

              if (e.pattern === 'diagonal') {
                const step = patScale;
                for (let t = -wDiag; t <= wW + wDiag; t += step) {
                  drawClipped(wMinX + t, wMinY, wMinX + t + wH, wMaxY);
                }
              } else if (e.pattern === 'crosshatch') {
                const step = patScale;
                for (let y = wMinY; y <= wMaxY + step; y += step) drawClipped(wMinX, y, wMaxX, y);
                for (let x = wMinX; x <= wMaxX + step; x += step) drawClipped(x, wMinY, x, wMaxY);
              } else if (e.pattern === 'dots') {
                const step = patScale;
                doc.setFillColor(blR, blG, blB);
                const r = (step * 0.18) * globalScale; // PDF dots need PDF radius!
                for (let x = wMinX + step/2; x <= wMaxX + step; x += step) {
                  for (let y = wMinY + step/2; y <= wMaxY + step; y += step) {
                    if (pip(x, y, worldPts)) {
                       const p = transformWorldToPdf({x, y});
                       if (pip(p.x, p.y, vpClipPoly)) doc.circle(p.x, p.y, r, 'F');
                    }
                  }
                }
              } else if (e.pattern === 'brick') {
                const rowH = patScale * 1.2;
                const brickW = patScale * 2.5;
                let row = 0;
                for (let y = wMinY; y <= wMaxY + rowH; y += rowH) {
                  drawClipped(wMinX, y, wMaxX, y);
                  const off = (row % 2 === 0) ? 0 : brickW / 2;
                  for (let x = wMinX - brickW + off; x <= wMaxX + brickW; x += brickW) {
                    drawClipped(x, y, x, y + rowH);
                  }
                  row++;
                }
              } else if (e.pattern === 'zigzag') {
                const zH = patScale;
                const zW = patScale;
                for (let y = wMinY; y <= wMaxY + zH * 2; y += zH * 2) {
                  for (let x = wMinX; x <= wMaxX + zW; x += zW) {
                    drawClipped(x,          y + zH,  x + zW/2, y);
                    drawClipped(x + zW/2,   y,       x + zW,   y + zH);
                  }
                }
              }

              // Boundary outline on top of pattern
              doc.setDrawColor(blR, blG, blB);
              doc.setLineWidth(0.25);
              doc.lines(polyDeltas, ptsPdf[0].x, ptsPdf[0].y, [1, 1], 'S', true);
            }`;

  js = js.substring(0, startIndex) + replacementStr + js.substring(endIndex + endStr.length);
  fs.writeFileSync('src/app/CADApplication.js', js);
  console.log("Successfully rewrote Hatch PDF logic to world-space!");
} else {
  console.log("Could not find the target Hatch block in CADApplication.js using substring indices.");
}
