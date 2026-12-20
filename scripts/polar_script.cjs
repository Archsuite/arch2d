const fs = require('fs');

let app = fs.readFileSync('src/app/CADApplication.js', 'utf8');

// 1. Remove broken pickbox from drawPreviewLine
const brokenPickbox = `    // Pickbox
    if(this.currentTool==='select' || this.currentTool==='erase' || this.currentTool==='move' || this.currentTool==='copy' || this.currentTool==='rotate' || this.currentTool==='scale' || this.currentTool==='mirror' || this.currentTool==='trim' || this.currentTool==='extend' || this.currentTool==='fillet' || this.currentTool==='chamfer' || this.currentTool==='offset' || this.currentTool==='explode' || this.currentTool==='array') {
      ctx.strokeRect(sp.x-3, sp.y-3, 6, 6);
    }`;

app = app.replace(brokenPickbox, '');

// 2. Add renderCrosshair & drawSnapMarker enhancements
if (!app.includes('renderCrosshair(sp)')) {
    const renderDraftEnd = `    this.handleToolMove(this.mouseWorld, this.mouseScreen);
    
    this.ctx = realCtx;
  }`;
  
    const renderDraftNew = `    this.handleToolMove(this.mouseWorld, this.mouseScreen);
    
    // Draw crosshair and pickbox
    if(this.mouseScreen) {
        this.renderCrosshair(this.mouseScreen);
    }
    
    this.ctx = realCtx;
  }
  
  renderCrosshair(sp) {
    if(!sp) return;
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    
    ctx.save();
    
    // Pickbox
    const pickboxTools = ['select', 'erase', 'move', 'copy', 'rotate', 'scale', 'mirror', 'trim', 'extend', 'fillet', 'chamfer', 'offset', 'explode', 'array'];
    if(pickboxTools.includes(this.currentTool)) {
      ctx.strokeStyle = 'rgba(255,255,255,0.8)';
      ctx.lineWidth = 1;
      ctx.strokeRect(sp.x-4, sp.y-4, 8, 8);
    }
    
    // Polar Tracking Line
    if(this.polarTrackInfo && this.lastPoint && this.currentTool !== 'select') {
      ctx.strokeStyle = '#00ff00';
      ctx.lineWidth = 1;
      ctx.setLineDash([4,4]);
      ctx.beginPath();
      const p1 = this.polarTrackInfo.origin;
      const rad = this.polarTrackInfo.angle;
      const p2 = new Vec2(p1.x + Math.cos(rad)*2000, p1.y + Math.sin(rad)*2000);
      const p0 = new Vec2(p1.x - Math.cos(rad)*2000, p1.y - Math.sin(rad)*2000);
      const s0 = this.transform.worldToScreen(p0);
      const s2 = this.transform.worldToScreen(p2);
      ctx.moveTo(s0.x, s0.y);
      ctx.lineTo(s2.x, s2.y);
      ctx.stroke();
    }
    
    ctx.restore();
  }`;
    
    app = app.replace(renderDraftEnd, renderDraftNew);
}

// 3. Inject polarMode to constructor
if (!app.includes('this.polarMode')) {
    app = app.replace(
        'this.orthoMode=false;',
        'this.orthoMode=false;\n    this.polarMode=false;'
    );
}

// 4. Add togglePolar and updateSnapSettings methods
if (!app.includes('togglePolar()')) {
    app = app.replace(
        `  toggleOrtho() {
    this.orthoMode=!this.orthoMode;
    document.getElementById('orthoBtn').classList.toggle('active',this.orthoMode);
    this.cmdLog(\`Ortho: \${this.orthoMode?'ON':'OFF'}\`);
  }`,
        `  toggleOrtho() {
    this.orthoMode=!this.orthoMode;
    if(this.orthoMode && this.polarMode) this.togglePolar();
    document.getElementById('orthoBtn').classList.toggle('active',this.orthoMode);
    this.cmdLog(\`Ortho: \${this.orthoMode?'ON':'OFF'}\`);
  }
  
  togglePolar() {
    this.polarMode=!this.polarMode;
    if(this.polarMode && this.orthoMode) this.toggleOrtho();
    const btn = document.getElementById('polarBtn');
    if(btn) btn.classList.toggle('active',this.polarMode);
    this.cmdLog(\`Polar: \${this.polarMode?'ON':'OFF'}\`);
  }
  
  updateSnapSettings() {
    this.snapSystem.endpoint = document.getElementById('snapEndpoint').checked;
    this.snapSystem.midpoint = document.getElementById('snapMidpoint').checked;
    this.snapSystem.center = document.getElementById('snapCenter').checked;
    this.snapSystem.intersection = document.getElementById('snapIntersection').checked;
    this.snapSystem.nearest = document.getElementById('snapNearest').checked;
    this.cmdLog('Snap settings updated.');
  }`
    );
}

// 5. Update active onMouseMove
const oldOnMouseMove = `    if(this.orthoMode && this.lastPoint) {
      const dx=Math.abs(drawPt.x-this.lastPoint.x);
      const dy=Math.abs(drawPt.y-this.lastPoint.y);
      if(dx>dy) drawPt=new Vec2(drawPt.x, this.lastPoint.y);
      else drawPt=new Vec2(this.lastPoint.x, drawPt.y);
    }`;

const newOnMouseMove = `    this.polarTrackInfo = null;
    if(this.orthoMode && this.lastPoint) {
      const dx=Math.abs(drawPt.x-this.lastPoint.x);
      const dy=Math.abs(drawPt.y-this.lastPoint.y);
      if(dx>dy) drawPt=new Vec2(drawPt.x, this.lastPoint.y);
      else drawPt=new Vec2(this.lastPoint.x, drawPt.y);
    } else if(this.polarMode && this.lastPoint && !snapPt) {
      const dx = wp.x - this.lastPoint.x;
      const dy = wp.y - this.lastPoint.y;
      const dist = Math.sqrt(dx*dx + dy*dy);
      if(dist > 0) {
        let angle = Math.atan2(dy, dx) * 180 / Math.PI;
        if(angle < 0) angle += 360;
        const polarAngles = [0, 45, 90, 135, 180, 225, 270, 315, 360];
        let closestAngle = -1;
        let minDiff = Infinity;
        for(let pa of polarAngles) {
            let diff = Math.abs(angle - pa);
            if(diff > 180) diff = 360 - diff;
            if(diff < minDiff) { minDiff = diff; closestAngle = pa; }
        }
        if(minDiff < 3) {
            const rad = closestAngle * Math.PI / 180;
            drawPt = new Vec2(this.lastPoint.x + dist * Math.cos(rad), this.lastPoint.y + dist * Math.sin(rad));
            this.polarTrackInfo = { origin: this.lastPoint, angle: rad };
        }
      }
    }`;

// Replace ONLY the last occurrence which is the active one!
const lastIndex = app.lastIndexOf(oldOnMouseMove);
if(lastIndex !== -1) {
    app = app.substring(0, lastIndex) + newOnMouseMove + app.substring(lastIndex + oldOnMouseMove.length);
}

fs.writeFileSync('src/app/CADApplication.js', app);
console.log('Polar Tracking applied!');
