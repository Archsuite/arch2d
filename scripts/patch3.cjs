const fs = require('fs');
let content = fs.readFileSync('src/cad_monolith.js', 'utf8');

// The first patch script failed to replace render() because of \r\n line endings.
content = content.replace(
  /render\(\)\s*\{\s*const ctx=this\.ctx;/g,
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
    this.ctx = this.draftCtx;
    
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

fs.writeFileSync('src/cad_monolith.js', content);
console.log('Fixed render');
