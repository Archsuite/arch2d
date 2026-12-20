const fs = require('fs');
let app = fs.readFileSync('src/app/CADApplication.js', 'utf8');

// ---- A. Fix entity state separation ----
// Replace the simple entity init with model/layout segregation
const oldEntityInit = `    this.entities=[];
    this.layers=new Map();`;
const newEntityInit = `    this.modelEntities=[];
    this.layoutEntities=[];
    this.activeSpace='model';
    this.entities=this.modelEntities; // active pointer
    this.layers=new Map();`;

if (!app.includes('this.modelEntities=[]')) {
    app = app.replace(oldEntityInit, newEntityInit);
}

// ---- B. Fix renderFull to have the paper space render ----
// Find the renderFull method and replace the entity drawing section
const oldRenderClear = `ctx.fillStyle=this.appSettings.bgColor; ctx.fillRect(0,0,w,h);`;
const newRenderClear = `    if(this.activeSpace === 'layout') {
      // Grey working area
      ctx.fillStyle = '#2a2a2e';
      ctx.fillRect(0,0,w,h);
      
      // Paper shadow
      const ptl = this.transform.worldToScreen(new Vec2(0, 0));
      const pbr = this.transform.worldToScreen(new Vec2(this.paperSize.w, this.paperSize.h));
      const px = Math.min(ptl.x, pbr.x);
      const py = Math.min(ptl.y, pbr.y);
      const pw = Math.abs(pbr.x - ptl.x);
      const ph = Math.abs(pbr.y - ptl.y);
      
      ctx.save();
      ctx.shadowColor = 'rgba(0,0,0,0.7)';
      ctx.shadowBlur = 20;
      ctx.shadowOffsetX = 6;
      ctx.shadowOffsetY = 6;
      ctx.fillStyle = '#fafafa';
      ctx.fillRect(px, py, pw, ph);
      ctx.restore();
      
      // Paper border
      ctx.save();
      ctx.strokeStyle = '#aaa';
      ctx.lineWidth = 1;
      ctx.strokeRect(px, py, pw, ph);
      ctx.restore();
      
      // Paper size label
      ctx.save();
      ctx.fillStyle = 'rgba(255,255,255,0.3)';
      ctx.font = "11px 'Segoe UI', sans-serif";
      const label = 'A4 (' + this.paperSize.w + 'x' + this.paperSize.h + 'mm)';
      ctx.fillText(label, px + 6, py + 16);
      ctx.restore();
    } else {
      ctx.fillStyle=this.appSettings.bgColor; ctx.fillRect(0,0,w,h);
    }
    // continue with entity draw below...
    const _dummy = null;`;

if (!app.includes("this.activeSpace === 'layout'")) {
    app = app.replace(oldRenderClear, newRenderClear);
}

// ---- C. Fix entity rendering to respect paper clip + viewports ----
// Find entity render loop
const oldEntityLoop = `    // Draw entities
    for(let i=0; i<this.entities.length; i++) {
      const e = this.entities[i];
      if(!e.selected) e.draw(ctx, this.transform);
    }`;

const newEntityLoop = `    // Draw entities
    for(let i=0; i<this.entities.length; i++) {
      const e = this.entities[i];
      if(e.selected) continue; // selected drawn later
      
      if(e.type === 'VIEWPORT') {
        // Draw viewport frame
        e.draw(ctx, this.transform);
        
        // Clip model space into viewport rect
        const a = this.transform.worldToScreen(new Vec2(e.x, e.y));
        const b = this.transform.worldToScreen(new Vec2(e.x + e.w, e.y + e.h));
        const vx = Math.min(a.x,b.x), vy = Math.min(a.y,b.y);
        const vw = Math.abs(b.x-a.x), vh = Math.abs(b.y-a.y);
        
        ctx.save();
        ctx.beginPath();
        ctx.rect(vx, vy, vw, vh);
        ctx.clip();
        
        const vpTf = {
          worldToScreen(p) {
            const px = (p.x - e.viewPanX) * e.viewScale + e.x;
            const py = (p.y - e.viewPanY) * e.viewScale + e.y;
            return this._tf.worldToScreen(new Vec2(px, py));
          },
          _tf: this.transform
        };
        
        // Draw model entities inside viewport
        for(let j=0; j<this.modelEntities.length; j++) {
          const me = this.modelEntities[j];
          ctx.save();
          const ml = this.layers.get(me.layer || '0') || this.layers.get('0');
          ctx.strokeStyle = me.color || (ml ? ml.color : '#fff');
          ctx.lineWidth = (me.lineweight || 1) / this.transform.scale;
          me.draw(ctx, vpTf);
          ctx.restore();
        }
        
        ctx.restore();
      } else {
        e.draw(ctx, this.transform);
      }
    }`;

if (!app.includes('this.modelEntities.length; j++')) {
    app = app.replace(oldEntityLoop, newEntityLoop);
}

// ---- D. setSpace() method ----
const setSpaceMethod = `
  setSpace(space) {
    if(this.activeSpace === space) return;
    this.activeSpace = space;
    this.clearSelection();
    this.setTool('select');
    
    this.entities = (space === 'model') ? this.modelEntities : this.layoutEntities;
    
    document.getElementById('tabModel').classList.toggle('active', space === 'model');
    document.getElementById('tabLayout').classList.toggle('active', space === 'layout');
    
    if(space === 'layout' && this.layoutEntities.length === 0) {
      // Auto-create a default viewport that shows all model content
      const margin = 10;
      const vp = new ViewportEntity(margin, margin, this.paperSize.w - margin*2, this.paperSize.h - margin*2);
      
      // Fit model extents into viewport
      let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
      this.modelEntities.forEach(e => {
        if(e.p1 && e.p2) { 
          minX=Math.min(minX,e.p1.x,e.p2.x); minY=Math.min(minY,e.p1.y,e.p2.y);
          maxX=Math.max(maxX,e.p1.x,e.p2.x); maxY=Math.max(maxY,e.p1.y,e.p2.y); 
        }
        if(e.points) e.points.forEach(p => { minX=Math.min(minX,p.x); minY=Math.min(minY,p.y); maxX=Math.max(maxX,p.x); maxY=Math.max(maxY,p.y); });
        if(e.center) { const r=e.radius||10; minX=Math.min(minX,e.center.x-r); minY=Math.min(minY,e.center.y-r); maxX=Math.max(maxX,e.center.x+r); maxY=Math.max(maxY,e.center.y+r); }
      });
      
      if(minX !== Infinity && maxX > minX) {
        const mw = maxX - minX;
        const mh = maxY - minY || 1;
        const padFactor = 1.1;
        const sx = vp.w / (mw * padFactor);
        const sy = vp.h / (mh * padFactor);
        vp.viewScale = Math.min(sx, sy);
        vp.viewPanX = minX - (vp.w/vp.viewScale - mw)/2;
        vp.viewPanY = minY - (vp.h/vp.viewScale - mh)/2;
      } else {
        vp.viewScale = 1; vp.viewPanX = 0; vp.viewPanY = 0;
      }
      
      this.layoutEntities.push(vp);
    }
    
    // Fit paper to screen
    if(space === 'layout') {
      const scaleX = (this.canvas.width * 0.8) / this.paperSize.w;
      const scaleY = (this.canvas.height * 0.8) / this.paperSize.h;
      this.transform.scale = Math.min(scaleX, scaleY);
      this.transform.offsetX = (this.canvas.width/2) - (this.paperSize.w/2 * this.transform.scale);
      this.transform.offsetY = (this.canvas.height/2) - (this.paperSize.h/2 * this.transform.scale);
    }
    
    this.render();
    this.cmdLog('Switched to ' + space.toUpperCase() + ' space.');
  }
`;

if (!app.includes('setSpace(space)')) {
    app = app.replace('  setPaperPreset(preset) {', setSpaceMethod + '\n  setPaperPreset(preset) {');
}

// ---- E. Fix Vec2 usage inside viewport lambda ----
// The arrow functions inside the entity loop use `new Vec2(...)` but in the loop context Vec2 is imported at top level, should be fine.

fs.writeFileSync('src/app/CADApplication.js', app);
console.log('Paper space built!');
