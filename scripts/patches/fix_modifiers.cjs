const fs = require('fs');

// --- 1. Fix CADApplication.js (createFillet and createChamfer) ---
let cadApp = fs.readFileSync('src/app/CADApplication.js', 'utf8');

// Replace createChamfer
const oldChamfer = `
  createChamfer(e1, e2, dist) {
    if(e1.type==='LINE' && e2.type==='LINE') {
      const int=this.lineIntersection(e1.p1,e1.p2,e2.p1,e2.p2);
      if(!int) return;
      
      const ep1=int.dist(e1.p1)<int.dist(e1.p2)?e1.p1:e1.p2;
      const ep2=int.dist(e2.p1)<int.dist(e2.p2)?e2.p1:e2.p2;
      
      const dir1=ep1.sub(int).normalize();
      const dir2=ep2.sub(int).normalize();
      
      const fp1=int.add(dir1.mul(dist));
      const fp2=int.add(dir2.mul(dist));
      
      const chamferLine = new LineEntity(fp1, fp2);
      this.applyCurrentProps(chamferLine);
      
      const changes = [];
      const e1Old = this.serializeEntity(e1);
      const e2Old = this.serializeEntity(e2);
      
      // Trim lines
      if (int.dist(e1.p1) < int.dist(e1.p2)) e1.p1 = fp1; else e1.p2 = fp1;
      if (int.dist(e2.p1) < int.dist(e2.p2)) e2.p1 = fp2; else e2.p2 = fp2;
`;
const newChamfer = `
  createChamfer(e1, e2, p1, p2, dist) {
    if(e1.type==='LINE' && e2.type==='LINE') {
      const int=this.lineIntersection(e1.p1,e1.p2,e2.p1,e2.p2);
      if(!int) return;
      
      const v1 = p1.sub(int);
      const v2 = p2.sub(int);
      const d1_line = e1.p2.sub(e1.p1).normalize();
      const dir1 = d1_line.mul(Math.sign(v1.dot(d1_line) || 1));
      const d2_line = e2.p2.sub(e2.p1).normalize();
      const dir2 = d2_line.mul(Math.sign(v2.dot(d2_line) || 1));
      
      const fp1=int.add(dir1.mul(dist));
      const fp2=int.add(dir2.mul(dist));
      
      const chamferLine = new LineEntity(fp1, fp2);
      this.applyCurrentProps(chamferLine);
      
      const changes = [];
      const e1Old = this.serializeEntity(e1);
      const e2Old = this.serializeEntity(e2);
      
      // Trim lines
      if (e1.p2.sub(fp1).dot(dir1) > 0) e1.p1 = fp1; else e1.p2 = fp1;
      if (e2.p2.sub(fp2).dot(dir2) > 0) e2.p1 = fp2; else e2.p2 = fp2;
`;
cadApp = cadApp.replace(oldChamfer.trim(), newChamfer.trim());

// Replace createFillet
const oldFillet = `
  createFillet(e1, e2, radius) {
    // Simple fillet between two lines
    if(e1.type==='LINE' && e2.type==='LINE') {
      const int=this.lineIntersection(e1.p1,e1.p2,e2.p1,e2.p2);
      if(!int) return;
      
      const d1=e1.p2.sub(e1.p1).normalize();
      const d2=e2.p2.sub(e2.p1).normalize();
      
      // Find closest endpoints to intersection
      const ep1=int.dist(e1.p1)<int.dist(e1.p2)?e1.p1:e1.p2;
      const ep2=int.dist(e2.p1)<int.dist(e2.p2)?e2.p1:e2.p2;
      
      const dir1=ep1.sub(int).normalize();
      const dir2=ep2.sub(int).normalize();
      
      const halfAngle=Math.acos(Math.max(-1,Math.min(1,dir1.dot(dir2))))/2;
      const tanDist=radius/Math.tan(halfAngle);
      
      const fp1=int.add(dir1.mul(tanDist));
      const fp2=int.add(dir2.mul(tanDist));
      
      // Generate new trimmed lines instead of mutating in place
      const newE1 = e1.clone();
      if(int.dist(newE1.p1)<int.dist(newE1.p2)) newE1.p1=fp1; else newE1.p2=fp1;
      
      const newE2 = e2.clone();
      if(int.dist(newE2.p1)<int.dist(newE2.p2)) newE2.p1=fp2; else newE2.p2=fp2;
`;
const newFillet = `
  createFillet(e1, e2, p1, p2, radius) {
    // Simple fillet between two lines
    if(e1.type==='LINE' && e2.type==='LINE') {
      const int=this.lineIntersection(e1.p1,e1.p2,e2.p1,e2.p2);
      if(!int) return;
      
      const v1 = p1.sub(int);
      const v2 = p2.sub(int);
      const d1_line = e1.p2.sub(e1.p1).normalize();
      const dir1 = d1_line.mul(Math.sign(v1.dot(d1_line) || 1));
      const d2_line = e2.p2.sub(e2.p1).normalize();
      const dir2 = d2_line.mul(Math.sign(v2.dot(d2_line) || 1));
      
      const halfAngle=Math.acos(Math.max(-1,Math.min(1,dir1.dot(dir2))))/2;
      if (Math.abs(halfAngle) < 1e-5) return;
      const tanDist=radius/Math.tan(halfAngle);
      
      const fp1=int.add(dir1.mul(tanDist));
      const fp2=int.add(dir2.mul(tanDist));
      
      // Generate new trimmed lines instead of mutating in place
      const newE1 = e1.clone();
      if (newE1.p2.sub(fp1).dot(dir1) > 0) newE1.p1 = fp1; else newE1.p2 = fp1;
      
      const newE2 = e2.clone();
      if (newE2.p2.sub(fp2).dot(dir2) > 0) newE2.p1 = fp2; else newE2.p2 = fp2;
`;
cadApp = cadApp.replace(oldFillet.trim(), newFillet.trim());
fs.writeFileSync('src/app/CADApplication.js', cadApp);


// --- 2. Fix ToolManager.js (autoExplode, handleFillet, handleChamfer, etc) ---
let toolMgr = fs.readFileSync('src/systems/ToolManager.js', 'utf8');

// Update proxies
toolMgr = toolMgr.replace(
  'createFillet(e1, e2, radius) { this.app.createFillet(e1, e2, radius); }',
  'createFillet(e1, e2, p1, p2, radius) { this.app.createFillet(e1, e2, p1, p2, radius); }'
);
toolMgr = toolMgr.replace(
  'createChamfer(e1, e2, dist) { this.app.createChamfer(e1, e2, dist); }',
  'createChamfer(e1, e2, p1, p2, dist) { this.app.createChamfer(e1, e2, p1, p2, dist); }'
);

// Add autoExplode helper method
if (!toolMgr.includes('autoExplode(hit, wp)')) {
  toolMgr = toolMgr.replace(
    '  handleTrim(wp) {',
    '  autoExplode(hit, wp) {\n    if (hit && [\\'POLYLINE\\', \\'RECTANGLE\\', \\'POLYGON\\'].includes(hit.type)) {\n      this.handleExplode(wp);\n      return this.selectionManager.hitTestEntities(wp);\n    }\n    return hit;\n  }\n\n  handleTrim(wp) {'
  );
}

// Fix handleTrim
const oldHandleTrim = `
  handleTrim(wp) {
    const hit = this.selectionManager.hitTestEntities(wp);
    if (hit) {
      const cuttingEdges = this.entities.filter(e => e.id !== hit.id && e.visible !== false && (e.space || 'model') === this.workspaceMode);
      this.trimEntity(hit, cuttingEdges, wp);
      this.render();
    }
  }
`;
const newHandleTrim = `
  handleTrim(wp) {
    let hit = this.selectionManager.hitTestEntities(wp);
    hit = this.autoExplode(hit, wp);
    if (hit) {
      const cuttingEdges = this.entities.filter(e => e.id !== hit.id && e.visible !== false && (e.space || 'model') === this.workspaceMode);
      this.trimEntity(hit, cuttingEdges, wp);
      this.render();
    }
  }
`;
toolMgr = toolMgr.replace(oldHandleTrim.trim(), newHandleTrim.trim());

// Fix handleExtend
const oldHandleExtend = `
  handleExtend(wp) {
    const hit = this.selectionManager.hitTestEntities(wp);
    if (hit) {
      const boundaries = this.entities.filter(e => e.id !== hit.id && e.visible !== false && (e.space || 'model') === this.workspaceMode);
      this.extendEntity(hit, boundaries, wp);
      this.render();
    }
  }
`;
const newHandleExtend = `
  handleExtend(wp) {
    let hit = this.selectionManager.hitTestEntities(wp);
    hit = this.autoExplode(hit, wp);
    if (hit) {
      const boundaries = this.entities.filter(e => e.id !== hit.id && e.visible !== false && (e.space || 'model') === this.workspaceMode);
      this.extendEntity(hit, boundaries, wp);
      this.render();
    }
  }
`;
toolMgr = toolMgr.replace(oldHandleExtend.trim(), newHandleExtend.trim());

// Fix handleFillet
const oldHandleFillet = `
  async handleFillet(wp) {
    if(!this.toolState.radius) {
      const r=parseFloat(await this.customPrompt('Fillet radius:','5'));
      if(isNaN(r)||r<0) { this.cancelTool(); return; }
      this.toolState.radius=r;
      document.getElementById('cmdPrompt').textContent='Select first object:';
    } else if(!this.toolState.e1) {
      const hit=this.selectionManager.hitTestEntities(wp);
      if(hit) { this.toolState.e1=hit; document.getElementById('cmdPrompt').textContent='Select second object:'; }
    } else {
      const hit=this.selectionManager.hitTestEntities(wp);
      if(hit && hit!==this.toolState.e1) {
        this.createFillet(this.toolState.e1, hit, this.toolState.radius);
        this.setTool(this.currentTool);
      }
    }
  }
`;
const newHandleFillet = `
  async handleFillet(wp) {
    if(!this.toolState.radius) {
      const r=parseFloat(await this.customPrompt('Fillet radius:','5'));
      if(isNaN(r)||r<0) { this.cancelTool(); return; }
      this.toolState.radius=r;
      document.getElementById('cmdPrompt').textContent='Select first object:';
    } else if(!this.toolState.e1) {
      let hit=this.selectionManager.hitTestEntities(wp);
      hit = this.autoExplode(hit, wp);
      if(hit) { 
        this.toolState.e1=hit; 
        this.toolState.p1=wp; 
        document.getElementById('cmdPrompt').textContent='Select second object:'; 
      }
    } else {
      let hit=this.selectionManager.hitTestEntities(wp);
      hit = this.autoExplode(hit, wp);
      if(hit && hit!==this.toolState.e1) {
        this.createFillet(this.toolState.e1, hit, this.toolState.p1, wp, this.toolState.radius);
        this.setTool(this.currentTool);
      }
    }
  }
`;
toolMgr = toolMgr.replace(oldHandleFillet.trim(), newHandleFillet.trim());

// Fix handleChamfer
const oldHandleChamfer = `
  async handleChamfer(wp) {
    if(!this.toolState.dist) {
      const d=parseFloat(await this.customPrompt('Chamfer distance:','5'));
      if(isNaN(d)||d<0) { this.cancelTool(); return; }
      this.toolState.dist=d;
      document.getElementById('cmdPrompt').textContent='Select first object:';
    } else if(!this.toolState.e1) {
      const hit=this.selectionManager.hitTestEntities(wp);
      if(hit) { this.toolState.e1=hit; document.getElementById('cmdPrompt').textContent='Select second object:'; }
    } else {
      const hit=this.selectionManager.hitTestEntities(wp);
      if(hit && hit!==this.toolState.e1) {
        this.createChamfer(this.toolState.e1, hit, this.toolState.dist);
        this.setTool(this.currentTool);
      }
    }
  }
`;
const newHandleChamfer = `
  async handleChamfer(wp) {
    if(!this.toolState.dist) {
      const d=parseFloat(await this.customPrompt('Chamfer distance:','5'));
      if(isNaN(d)||d<0) { this.cancelTool(); return; }
      this.toolState.dist=d;
      document.getElementById('cmdPrompt').textContent='Select first object:';
    } else if(!this.toolState.e1) {
      let hit=this.selectionManager.hitTestEntities(wp);
      hit = this.autoExplode(hit, wp);
      if(hit) { 
        this.toolState.e1=hit; 
        this.toolState.p1=wp; 
        document.getElementById('cmdPrompt').textContent='Select second object:'; 
      }
    } else {
      let hit=this.selectionManager.hitTestEntities(wp);
      hit = this.autoExplode(hit, wp);
      if(hit && hit!==this.toolState.e1) {
        this.createChamfer(this.toolState.e1, hit, this.toolState.p1, wp, this.toolState.dist);
        this.setTool(this.currentTool);
      }
    }
  }
`;
toolMgr = toolMgr.replace(oldHandleChamfer.trim(), newHandleChamfer.trim());

fs.writeFileSync('src/systems/ToolManager.js', toolMgr);
console.log("Done.");
