const fs = require('fs');
let c = fs.readFileSync('src/app/CADApplication.js', 'utf8');

const startStr = "  drawPreviewLine(p1, p2) {";
const endStr = "  drawPreviewXLine(p1, wp) {";

const startIndex = c.indexOf(startStr);
const endIndex = c.indexOf(endStr);

if (startIndex !== -1 && endIndex !== -1) {
    const fixedBlock = `  drawPreviewLine(p1, p2) {
    const ctx=this.ctx;
    ctx.save();
    ctx.strokeStyle='#4a9eff';
    ctx.lineWidth=1;
    ctx.setLineDash([4,4]);
    const a=this.transform.worldToScreen(p1), b=this.transform.worldToScreen(p2);
    ctx.beginPath(); ctx.moveTo(a.x,a.y); ctx.lineTo(b.x,b.y); ctx.stroke();
    ctx.restore();
  }
  
  drawPreviewPolyline(points, isWipeout = false, isFill = false) {
    if(points.length<2) return;
    const ctx=this.ctx;
    ctx.save();
    ctx.strokeStyle='#4a9eff';
    ctx.lineWidth = isFill ? 2 : 1;
    ctx.setLineDash([4,4]);
    ctx.beginPath();
    const s0=this.transform.worldToScreen(points[0]);
    ctx.moveTo(s0.x,s0.y);
    for(let i=1;i<points.length;i++) { const s=this.transform.worldToScreen(points[i]); ctx.lineTo(s.x,s.y); }
    if(isWipeout || isFill) ctx.closePath();
    const t = this.appSettings;
    if (t) {
      if (t.theme === 'light' || this.workspaceMode !== 'model') {
         if (ctx.strokeStyle === '#ffffff') ctx.strokeStyle = '#000000';
      }
    }
    ctx.stroke();
    if(isWipeout) {
      ctx.fillStyle = '#ffffff';
      ctx.globalCompositeOperation = 'destination-out';
      ctx.fill();
    } else if (isFill) {
      ctx.fillStyle = 'rgba(74, 158, 255, 0.3)';
      ctx.fill();
    }
    ctx.restore();
  }

`;
    c = c.substring(0, startIndex) + fixedBlock + c.substring(endIndex);
    fs.writeFileSync('src/app/CADApplication.js', c);
    console.log('Fixed CADApplication.js syntax!');
} else {
    console.log('Could not find boundaries!');
}
