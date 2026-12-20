const fs = require('fs');

// --- 1. Update Geometry.js ---
let geom = fs.readFileSync('src/entities/Geometry.js', 'utf8');

// Base Entity
geom = geom.replace(
  '  hitTest(p, tol=5) { return false; }',
  '  getGrips() { return []; }\n  setGrip(index, wp) {}\n  hitTest(p, tol=5) { return false; }'
);

// LineEntity
geom = geom.replace(
  '  getBounds() { return',
  '  getGrips() { return [{p:this.p1, i:0}, {p:this.p2, i:1}, {p:this.p1.midpoint(this.p2), i:2}]; }\n  setGrip(i, wp) {\n    if(i===0) this.p1=wp;\n    else if(i===1) this.p2=wp;\n    else { const off=wp.sub(this.p1.midpoint(this.p2)); this.p1=this.p1.add(off); this.p2=this.p2.add(off); }\n  }\n  getBounds() { return'
);

// PolylineEntity
geom = geom.replace(
  '  getBounds() {',
  '  getGrips() { return this.points.map((p,i)=>({p, i})); }\n  setGrip(i, wp) { if(this.points[i]) this.points[i]=wp; }\n  getBounds() {'
);

// RectangleEntity
geom = geom.replace(
  '  getBounds() { return',
  '  getGrips() {\n    return [{p:this.p1, i:0}, {p:new Vec2(this.p2.x,this.p1.y), i:1}, {p:this.p2, i:2}, {p:new Vec2(this.p1.x,this.p2.y), i:3}];\n  }\n  setGrip(i, wp) {\n    if(i===0) this.p1=wp;\n    else if(i===2) this.p2=wp;\n    else if(i===1) { this.p2.x=wp.x; this.p1.y=wp.y; }\n    else if(i===3) { this.p1.x=wp.x; this.p2.y=wp.y; }\n  }\n  getBounds() { return'
);

// CircleEntity
geom = geom.replace(
  '  getBounds() { return',
  '  getGrips() {\n    return [{p:this.center, i:0}, {p:this.center.add(new Vec2(this.radius,0)), i:1}, {p:this.center.add(new Vec2(0,this.radius)), i:2}, {p:this.center.add(new Vec2(-this.radius,0)), i:3}, {p:this.center.add(new Vec2(0,-this.radius)), i:4}];\n  }\n  setGrip(i, wp) {\n    if(i===0) this.center=wp;\n    else this.radius = wp.dist(this.center);\n  }\n  getBounds() { return'
);

// ArcEntity
geom = geom.replace(
  '  getBounds() {',
  '  getGrips() {\n    const p1=this.center.add(new Vec2(Math.cos(this.startAngle)*this.radius, Math.sin(this.startAngle)*this.radius));\n    const p2=this.center.add(new Vec2(Math.cos(this.endAngle)*this.radius, Math.sin(this.endAngle)*this.radius));\n    let midA=(this.startAngle+this.endAngle)/2;\n    if(this.endAngle<this.startAngle) midA+=Math.PI;\n    const p3=this.center.add(new Vec2(Math.cos(midA)*this.radius, Math.sin(midA)*this.radius));\n    return [{p:this.center, i:0}, {p:p1, i:1}, {p:p2, i:2}, {p:p3, i:3}];\n  }\n  setGrip(i, wp) {\n    if(i===0) this.center=wp;\n    else if(i===1) { this.radius=wp.dist(this.center); this.startAngle=Math.atan2(wp.y-this.center.y, wp.x-this.center.x); }\n    else if(i===2) { this.radius=wp.dist(this.center); this.endAngle=Math.atan2(wp.y-this.center.y, wp.x-this.center.x); }\n    else if(i===3) { this.radius=wp.dist(this.center); }\n  }\n  getBounds() {'
);

// EllipseEntity
geom = geom.replace(
  '  getBounds() {',
  '  getGrips() {\n    const ux=Math.cos(this.rotation), uy=Math.sin(this.rotation);\n    const vx=-uy, vy=ux;\n    return [{p:this.center, i:0}, {p:this.center.add(new Vec2(ux*this.radiusX, uy*this.radiusX)), i:1}, {p:this.center.add(new Vec2(vx*this.radiusY, vy*this.radiusY)), i:2}];\n  }\n  setGrip(i, wp) {\n    if(i===0) this.center=wp;\n    else if(i===1) {\n      this.radiusX = wp.dist(this.center);\n      this.rotation = Math.atan2(wp.y-this.center.y, wp.x-this.center.x);\n    } else if(i===2) {\n      this.radiusY = wp.dist(this.center);\n    }\n  }\n  getBounds() {'
);

fs.writeFileSync('src/entities/Geometry.js', geom);


// --- 2. Update CADApplication.js ---
let app = fs.readFileSync('src/app/CADApplication.js', 'utf8');

// Add grip properties to constructor
app = app.replace(
  'this.currentTool = \'select\';',
  'this.currentTool = \'select\';\n    this.gripEditing = null;\n    this.hoveredGrip = null;'
);

// Add hitTestGrips function
const hitTestGripsFn = `  hitTestGrips(wp) {
    const s = this.transform.worldToScreen(wp);
    for(let i=0; i<this.selectedEntities.length; i++) {
      const e = this.selectedEntities[i];
      if(e.getGrips) {
        const grips = e.getGrips();
        for(let j=0; j<grips.length; j++) {
          const gs = this.transform.worldToScreen(grips[j].p);
          if(Math.abs(s.x-gs.x)<=5 && Math.abs(s.y-gs.y)<=5) {
            return { entity: e, index: grips[j].i };
          }
        }
      }
    }
    return null;
  }`;
app = app.replace('  hitTestEntities(wp)', hitTestGripsFn + '\n\n  hitTestEntities(wp)');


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

fs.writeFileSync('src/app/CADApplication.js', app);

console.log("Grips and Pickbox implemented successfully.");
