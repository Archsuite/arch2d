const fs = require('fs');
let c = fs.readFileSync('src/systems/ToolManager.js', 'utf8');

const targetStr = `  drawPreviewLine(p1, p2) {
    const ctx=this.ctx;
    ctx.save();
    ctx.strokeStyle='#4a9eff';
    ctx.lineWidth=1;
    ctx.setLineDash([4,4]);
    const a=this.transform.worldToScreen(p1), b=this.transform.worldToScreen(p2);
    const dir = wp.sub(p1);
    if(dir.len() < 1e-5) return;
    dir.normalize();
    const e1 = p1.add(dir.mul(1000000));
    const e2 = p1.sub(dir.mul(1000000));
    const s1 = this.transform.worldToScreen(e1);
    const s2 = this.transform.worldToScreen(e2);
    const ctx=this.ctx;
    ctx.save();
    ctx.strokeStyle='#4a9eff';
    ctx.lineWidth=1;
    ctx.setLineDash([4,4]);
    ctx.beginPath();
    ctx.moveTo(s1.x, s1.y);
    ctx.lineTo(s2.x, s2.y);
    ctx.stroke();
    ctx.restore();
  }`;

const fixStr = `  drawPreviewLine(p1, p2) {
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
    const dir = wp.sub(p1);
    if(dir.len() < 1e-5) return;
    dir.normalize();
    const e1 = p1.add(dir.mul(1000000));
    const e2 = p1.sub(dir.mul(1000000));
    const s1 = this.transform.worldToScreen(e1);
    const s2 = this.transform.worldToScreen(e2);
    const ctx=this.ctx;
    ctx.save();
    ctx.strokeStyle='#4a9eff';
    ctx.lineWidth=1;
    ctx.setLineDash([4,4]);
    ctx.beginPath();
    ctx.moveTo(s1.x, s1.y);
    ctx.lineTo(s2.x, s2.y);
    ctx.stroke();
    ctx.restore();
  }`;

c = c.replace(targetStr, fixStr);
fs.writeFileSync('src/systems/ToolManager.js', c);
console.log('Fixed ToolManager.js syntax');
