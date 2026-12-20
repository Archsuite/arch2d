const fs = require('fs');
let c = fs.readFileSync('src/app/CADApplication.js', 'utf8');

// The block to replace
const orthoBlock = /if\s*\(this\.orthoMode && this\.lastPoint\)\s*\{\s*const dx\s*=\s*Math\.abs\(drawPt\.x-this\.lastPoint\.x\);\s*const dy\s*=\s*Math\.abs\(drawPt\.y-this\.lastPoint\.y\);\s*if\(dx>dy\) drawPt=new Vec2\(drawPt\.x, this\.lastPoint\.y\);\s*else drawPt=new Vec2\(this\.lastPoint\.x, drawPt\.y\);\s*\}/g;

const replacement = `if(this.orthoMode && this.lastPoint) { drawPt = this.applyOrtho(drawPt, this.lastPoint); }`;

c = c.replace(orthoBlock, replacement);

const methodStr = `
  applyOrtho(pt, ref) {
    if (!this.orthoMode || !ref) return pt;
    const dx = pt.x - ref.x;
    const dy = pt.y - ref.y;
    
    if (this.isoMode) {
      const angles = [Math.PI/6, Math.PI/2, 5*Math.PI/6, 7*Math.PI/6, 3*Math.PI/2, 11*Math.PI/6];
      let currentAngle = Math.atan2(dy, dx);
      if (currentAngle < 0) currentAngle += Math.PI * 2;
      
      let closestAngle = angles[0];
      let minDiff = Math.PI * 2;
      
      for(let a of angles) {
        let diff = Math.abs(currentAngle - a);
        if(diff > Math.PI) diff = Math.PI * 2 - diff;
        if(diff < minDiff) {
          minDiff = diff;
          closestAngle = a;
        }
      }
      
      const dist = Math.sqrt(dx*dx + dy*dy);
      // Project the distance onto the angle axis
      return new Vec2(ref.x + Math.cos(closestAngle)*dist, ref.y + Math.sin(closestAngle)*dist);
    } else {
      if(Math.abs(dx) > Math.abs(dy)) return new Vec2(pt.x, ref.y);
      else return new Vec2(ref.x, pt.y);
    }
  }
`;

c = c.replace(/}\s*export default CADApplication;/g, methodStr + '\n}\nexport default CADApplication;');

// Add Iso Grid to bottom status bar
const statusIsoBtn = `
      <div class="status-btn" id="isoBtn" onclick="app.toggleIsoMode()" title="Toggle Iso Grid">ISO</div>`;

let html = fs.readFileSync('index.html', 'utf8');
html = html.replace('<div class="status-btn" id="orthoBtn"', statusIsoBtn + '\n      <div class="status-btn" id="orthoBtn"');

fs.writeFileSync('src/app/CADApplication.js', c);
fs.writeFileSync('index.html', html);
console.log("Updated snapping logic and Status bar UI!");
