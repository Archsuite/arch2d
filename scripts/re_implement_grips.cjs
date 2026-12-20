const fs = require('fs');

// --- Update CADApplication.js ---
let app = fs.readFileSync('src/app/CADApplication.js', 'utf8');
app = app.replace(/\r\n/g, '\n'); // Normalize to LF

// Update handleToolDown for Grips
const toolDownFind = `  handleToolDown(wp, sp) {
    switch(this.currentTool) {
      case 'select':
        if(!this.toolState.dragging) {
          const hit=this.hitTestEntities(wp);`;
const toolDownReplace = `  handleToolDown(wp, sp) {
    switch(this.currentTool) {
      case 'select':
        if(!this.toolState.dragging) {
          const gripHit = this.hitTestGrips(wp);
          if(gripHit) {
            this.gripEditing = { entity: gripHit.entity, index: gripHit.index, startData: this.serializeEntity(gripHit.entity) };
            this.toolState.dragging = true;
            return;
          }
          const hit=this.hitTestEntities(wp);`;
app = app.replace(toolDownFind, toolDownReplace);


// Update handleToolMove for Grips
const toolMoveFind = `  handleToolMove(wp, sp) {
    this.render();`;
const toolMoveReplace = `  handleToolMove(wp, sp) {
    if(this.gripEditing) {
      this.gripEditing.entity.setGrip(this.gripEditing.index, wp);
      if(this.currentTool !== 'select') this.currentTool = 'select';
      this.render();
      return;
    }
    this.hoveredGrip = this.currentTool === 'select' ? this.hitTestGrips(wp) : null;
    this.render();`;
app = app.replace(toolMoveFind, toolMoveReplace);


// Update handleToolUp for Grips
const toolUpFind = `  handleToolUp(wp, sp) {
    if(this.currentTool==='select' && this.toolState.dragging) {`;
const toolUpReplace = `  handleToolUp(wp, sp) {
    if(this.currentTool==='select' && this.toolState.dragging) {
      if(this.gripEditing) {
        this.undoManager.push({type:'modify', entity:this.gripEditing.entity, oldData:this.gripEditing.startData, newData:this.serializeEntity(this.gripEditing.entity)});
        this.gripEditing = null;
        this.toolState.dragging = false;
        this.render();
        return;
      }`;
app = app.replace(toolUpFind, toolUpReplace);


// Add Grips drawing to render
const drawSelectedFind = `      ctx.restore();
    });`;
const drawSelectedReplace = `      ctx.restore();
      
      // Draw grips
      if(e.getGrips) {
        const grips = e.getGrips();
        grips.forEach(g => {
          const gs = this.transform.worldToScreen(g.p);
          const isHovered = this.hoveredGrip && this.hoveredGrip.entity.id === e.id && this.hoveredGrip.index === g.i;
          ctx.fillStyle = isHovered ? '#ff4444' : '#4a9eff';
          ctx.fillRect(gs.x-3, gs.y-3, 6, 6);
          ctx.strokeStyle = '#fff';
          ctx.lineWidth = 1;
          ctx.strokeRect(gs.x-3, gs.y-3, 6, 6);
        });
      }
    });`;
app = app.replace(drawSelectedFind, drawSelectedReplace);


// Update renderCrosshair for Pickbox
const pickboxFind = `ctx.stroke();
    ctx.restore();
  }`;
const pickboxReplace = `ctx.stroke();
    
    // Pickbox
    if(this.currentTool==='select' || this.currentTool==='erase' || this.currentTool==='move' || this.currentTool==='copy' || this.currentTool==='rotate' || this.currentTool==='scale' || this.currentTool==='mirror' || this.currentTool==='trim' || this.currentTool==='extend' || this.currentTool==='fillet' || this.currentTool==='chamfer' || this.currentTool==='offset' || this.currentTool==='explode' || this.currentTool==='array') {
      ctx.strokeRect(sp.x-3, sp.y-3, 6, 6);
    }
    
    ctx.restore();
  }`;
app = app.replace(pickboxFind, pickboxReplace);

// Let's print out if it worked
console.log("toolDown:", app.includes('gripEditing = { entity'));
console.log("toolMove:", app.includes('this.gripEditing.entity.setGrip'));
console.log("toolUp:", app.includes('this.gripEditing = null;'));
console.log("render grips:", app.includes('// Draw grips'));
console.log("render crosshair:", app.includes('// Pickbox'));

fs.writeFileSync('src/app/CADApplication.js', app);
