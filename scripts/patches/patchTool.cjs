const fs = require('fs');
let c = fs.readFileSync('src/systems/ToolManager.js', 'utf8');

const targetStr = `    const a=this.transform.worldToScreen(p1), b=this.transform.worldToScreen(p2);
    const dir = wp.sub(p1);`;

const restoreStr = `    const a=this.transform.worldToScreen(p1), b=this.transform.worldToScreen(p2);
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
    ctx.stroke();
    if(isWipeout) {
      ctx.fillStyle = '#ffffff';
      ctx.globalCompositeOperation = 'destination-out';
      ctx.fill();
    } else if(isFill) {
      ctx.fillStyle = 'rgba(74, 158, 255, 0.3)';
      ctx.fill();
    }
    ctx.restore();
  }

  drawPreviewXLine(p1, wp) {
    const dir = wp.sub(p1);`;

c = c.replace(targetStr, restoreStr);
fs.writeFileSync('src/systems/ToolManager.js', c);
console.log('Restored drawPreviewPolyline');
