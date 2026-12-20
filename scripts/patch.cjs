const fs = require('fs');

let content = fs.readFileSync('src/cad_monolith.js', 'utf8');

// 1. Constructor: Add draftCanvas and render loop
content = content.replace(
  "this.transform=new Transform();",
  `this.transform=new Transform();
    this.draftCanvas=document.getElementById('draftCanvas');
    if(this.draftCanvas) { this.draftCtx=this.draftCanvas.getContext('2d'); }
    this.needsFullRender = true;
    this.needsDraftRender = true;
    requestAnimationFrame(this.renderLoop.bind(this));`
);

// 2. resizeCanvas
content = content.replace(
  "this.canvas.height=r.height;",
  `this.canvas.height=r.height;
    if(this.draftCanvas) {
      this.draftCanvas.width=r.width;
      this.draftCanvas.height=r.height;
    }
    this.needsFullRender = true;`
);

// 3. onMouseMove
content = content.replace(
  "this.handleToolMove(drawPt, sp);\n    this.render();",
  "this.needsDraftRender = true;\n    // this.handleToolMove moved to renderDraft"
);

content = content.replace(
  "this.panStart=sp.clone();\n      this.render();",
  "this.panStart=sp.clone();\n      this.needsFullRender = true;"
);

// 4. render() -> renderLoop(), renderFull(), renderDraft()
// We will rename render() to renderFull() and create new render() and renderDraft()
content = content.replace(
  "render() {\n    const ctx=this.ctx;",
  `render() {
    this.needsFullRender = true;
    this.needsDraftRender = true;
  }
  
  renderLoop() {
    if(this.needsFullRender) {
      this.renderFull();
      this.needsFullRender = false;
    }
    if(this.needsDraftRender) {
      this.renderDraft();
      this.needsDraftRender = false;
    }
    requestAnimationFrame(this.renderLoop.bind(this));
  }
  
  renderDraft() {
    if(!this.draftCtx) return;
    this.draftCtx.clearRect(0,0,this.draftCanvas.width,this.draftCanvas.height);
    const realCtx = this.ctx;
    this.ctx = this.draftCtx; // Swap temporarily
    
    // Selection box
    if(this.selectionBox) {
      const a=this.transform.worldToScreen(this.selectionBox.start);
      const b=this.transform.worldToScreen(this.selectionBox.end);
      this.ctx.save();
      this.ctx.strokeStyle='#4a9eff';
      this.ctx.fillStyle='rgba(74,158,255,0.1)';
      this.ctx.lineWidth=1;
      this.ctx.setLineDash([4,4]);
      this.ctx.beginPath();
      this.ctx.rect(Math.min(a.x,b.x),Math.min(a.y,b.y),Math.abs(b.x-a.x),Math.abs(b.y-a.y));
      this.ctx.fill();
      this.ctx.stroke();
      this.ctx.restore();
    }
    
    // Draw tool preview
    this.handleToolMove(this.mouseWorld, this.mouseScreen);
    
    this.ctx = realCtx;
  }

  renderFull() {
    const ctx=this.ctx;`
);

// 5. Remove selection box drawing from renderFull() (formerly render())
// We'll just let it be drawn in renderFull if we don't remove it, but it's better to remove it from renderFull.
// Actually it's easier to just leave it in renderFull, it won't hurt, but it might lag. Let's remove it using string replace.
content = content.replace(
  `// Selection box
    if(this.selectionBox) {
      const a=this.transform.worldToScreen(this.selectionBox.start);
      const b=this.transform.worldToScreen(this.selectionBox.end);
      ctx.save();
      ctx.strokeStyle='#4a9eff';
      ctx.fillStyle='rgba(74,158,255,0.1)';
      ctx.lineWidth=1;
      ctx.setLineDash([4,4]);
      ctx.beginPath();
      ctx.rect(Math.min(a.x,b.x),Math.min(a.y,b.y),Math.abs(b.x-a.x),Math.abs(b.y-a.y));
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }`,
  "// Selection box moved to renderDraft"
);

// 6. handleToolMove logic fix
content = content.replace(
  "handleToolMove(wp, sp) {\n    this.render();",
  "handleToolMove(wp, sp) {\n    // render moved to renderLoop"
);

// 7. SnapSystem optimization
// In SnapSystem.findSnap:
content = content.replace(
  "findSnap(worldPos, entities, transform) {\n    let best=null, bestDist=this.tolerance/transform.scale;\n    for(const e of entities) {",
  `findSnap(worldPos, entities, transform) {
    let best=null, bestDist=this.tolerance/transform.scale;
    const tol = bestDist;
    for(const e of entities) {
      if(!e.visible) continue;
      // Fast reject using bounding box
      const bounds = e.getBounds();
      if(worldPos.x < bounds.min.x - tol || worldPos.x > bounds.max.x + tol ||
         worldPos.y < bounds.min.y - tol || worldPos.y > bounds.max.y + tol) {
        continue; // Skip complex snap calculation
      }`
);

// 8. Background color in renderFull
content = content.replace(
  "ctx.fillStyle='#2a2a3a';",
  "ctx.fillStyle='transparent'; ctx.clearRect(0,0,w,h);"
);

fs.writeFileSync('src/cad_monolith.js', content);
console.log('Patch complete.');
