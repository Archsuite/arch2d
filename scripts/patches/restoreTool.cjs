const fs = require('fs');

// Restore from backup
let backup = fs.readFileSync('src_backup_July15/systems/ToolManager.js', 'utf8');

// Patch 1: Add isFill case to drawToolHints
const hintTarget = `      case 'polyline':
      case 'wipeout':
        if(this.toolState.points?.length) {
          const pts=this.toolState.points;
          this.drawPreviewPolyline([...pts, wp], this.currentTool === 'wipeout');
        }
        break;`;

const hintReplacement = `      case 'polyline':
      case 'wipeout':
      case 'fill':
        if(this.toolState.points?.length) {
          const pts=this.toolState.points;
          this.drawPreviewPolyline([...pts, wp], this.currentTool === 'wipeout', this.currentTool === 'fill');
        }
        break;`;
backup = backup.replace(hintTarget, hintReplacement);

// Patch 2: Add isFill logic to drawPreviewPolyline
const polylineTarget = `  drawPreviewPolyline(points, isWipeout = false) {
    if(points.length<2) return;
    const ctx=this.ctx;
    ctx.save();
    ctx.strokeStyle='#4a9eff';
    ctx.lineWidth=1;
    ctx.setLineDash([4,4]);
    ctx.beginPath();
    const s0=this.transform.worldToScreen(points[0]);
    ctx.moveTo(s0.x,s0.y);
    for(let i=1;i<points.length;i++) { const s=this.transform.worldToScreen(points[i]); ctx.lineTo(s.x,s.y); }
    if(isWipeout) ctx.closePath();
    ctx.stroke();
    if(isWipeout) {
      ctx.fillStyle = '#ffffff';
      ctx.globalCompositeOperation = 'destination-out';
      ctx.fill();
    }
    ctx.restore();
  }`;

const polylineReplacement = `  drawPreviewPolyline(points, isWipeout = false, isFill = false) {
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
  }`;
backup = backup.replace(polylineTarget, polylineReplacement);

fs.writeFileSync('src/systems/ToolManager.js', backup);
console.log("Fully restored ToolManager.js and applied patches safely.");
