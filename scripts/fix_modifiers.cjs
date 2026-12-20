const fs = require('fs');

let c = fs.readFileSync('src/app/CADApplication.js', 'utf8');

// 1. Remove duplicate handleRotate / handleScale
const startIdx = c.indexOf('  handleRotate(wp) {\n    if(!this.selectedEntities.length && !this.toolState.basePoint) {\n      const hit=this.hitTestEntities(wp);');
const endIdx = c.indexOf('  handleArray(wp) {');
if(startIdx !== -1 && endIdx !== -1 && startIdx < endIdx) {
  c = c.substring(0, startIdx) + c.substring(endIdx);
  console.log("Removed duplicate legacy handleRotate/Scale.");
}

// 2. Fix createFillet
const oldFillet = `  createFillet(e1, e2, radius) {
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
      
      const centerDist=radius/Math.sin(halfAngle);
      const centerDir=dir1.add(dir2).normalize();
      const center=int.add(centerDir.mul(centerDist));
      
      const a1=Math.atan2(fp1.y-center.y, fp1.x-center.x);
      const a2=Math.atan2(fp2.y-center.y, fp2.x-center.x);
      
      const arc=new ArcEntity(center, radius, Math.min(a1,a2), Math.max(a1,a2));
      this.applyCurrentProps(arc);
      this.entities.push(arc);
      this.undoManager.push({type:'add', entity:arc});
      this.updateEntityCount();
      this.cmdLog('Fillet created.');
    }
  }`;

const newFillet = `  createFillet(e1, e2, radius) {
    if(e1.type==='LINE' && e2.type==='LINE') {
      const int=this.lineIntersection(e1.p1,e1.p2,e2.p1,e2.p2);
      if(!int) return;
      
      const ep1=int.dist(e1.p1)<int.dist(e1.p2)?e1.p1:e1.p2;
      const ep2=int.dist(e2.p1)<int.dist(e2.p2)?e2.p1:e2.p2;
      
      const dir1=ep1.sub(int).normalize();
      const dir2=ep2.sub(int).normalize();
      
      const halfAngle=Math.acos(Math.max(-1,Math.min(1,dir1.dot(dir2))))/2;
      const tanDist=radius/Math.tan(halfAngle);
      
      const fp1=int.add(dir1.mul(tanDist));
      const fp2=int.add(dir2.mul(tanDist));
      
      const centerDist=radius/Math.sin(halfAngle);
      const centerDir=dir1.add(dir2).normalize();
      const center=int.add(centerDir.mul(centerDist));
      
      let a1=Math.atan2(fp1.y-center.y, fp1.x-center.x);
      let a2=Math.atan2(fp2.y-center.y, fp2.x-center.x);
      
      // Ensure shortest arc path
      let diff = a2 - a1;
      while(diff < -Math.PI) diff += Math.PI*2;
      while(diff > Math.PI) diff -= Math.PI*2;
      let startAngle = a1;
      let endAngle = a1 + diff;
      if (endAngle < startAngle) {
          const temp = startAngle;
          startAngle = endAngle;
          endAngle = temp;
      }
      
      const arc=new ArcEntity(center, radius, startAngle, endAngle);
      this.applyCurrentProps(arc);
      
      const changes = [];
      const e1Old = this.serializeEntity(e1);
      const e2Old = this.serializeEntity(e2);
      
      // Trim lines
      if (int.dist(e1.p1) < int.dist(e1.p2)) e1.p1 = fp1; else e1.p2 = fp1;
      if (int.dist(e2.p1) < int.dist(e2.p2)) e2.p1 = fp2; else e2.p2 = fp2;
      
      changes.push({entity: e1, oldData: e1Old, newData: this.serializeEntity(e1)});
      changes.push({entity: e2, oldData: e2Old, newData: this.serializeEntity(e2)});
      
      this.entities.push(arc);
      
      // Hacky Undo tracking for batch
      this.undoManager.push({type:'modify_batch', changes});
      this.undoManager.push({type:'add', entity:arc});
      this.updateEntityCount();
      this.cmdLog('Fillet created and lines trimmed.');
    }
  }`;

if (c.includes(oldFillet)) {
  c = c.replace(oldFillet, newFillet);
  console.log("Updated Fillet behavior.");
} else {
  console.log("Could not find old createFillet. Might be slightly altered.");
}

// 3. Extend handleExtend
const oldExtend = `  handleExtend(wp) {
    const hit=this.hitTestEntities(wp);
    if(hit) {
      this.cmdLog('Extend: entity selected.');
      // Simple extend - just log for now
    }
  }`;

const newExtend = `  handleExtend(wp) {
    if(!this.toolState.boundaries) {
      const hit=this.hitTestEntities(wp);
      if(hit) {
        if(!this.toolState.boundaries) this.toolState.boundaries=[];
        if(!this.toolState.boundaries.find(e=>e.id===hit.id)) {
          this.toolState.boundaries.push(hit);
          hit.selected=true;
          this.updateSelection();
          this.cmdLog('Boundary selected (Enter to finish selection)');
        }
      }
    } else {
      const hit=this.hitTestEntities(wp);
      if(hit && hit.type==='LINE' && !this.toolState.boundaries.find(e=>e.id===hit.id)) {
        this.extendEntity(hit, this.toolState.boundaries, wp);
        this.render();
      }
    }
  }

  extendEntity(target, boundaries, clickPt) {
    if(target.type !== 'LINE') return;
    const dir = target.p2.sub(target.p1).normalize();
    const isP1 = clickPt.dist(target.p1) < clickPt.dist(target.p2);
    const rayOrigin = isP1 ? target.p1 : target.p2;
    const rayDir = isP1 ? target.p1.sub(target.p2).normalize() : target.p2.sub(target.p1).normalize();

    let closestInt = null;
    let minDist = Infinity;

    boundaries.forEach(b => {
      if(b.type === 'LINE') {
        const int = this.rayLineIntersection(rayOrigin, rayDir, b.p1, b.p2);
        if(int) {
          const d = int.dist(rayOrigin);
          if(d < minDist) { minDist = d; closestInt = int; }
        }
      }
    });

    if(closestInt) {
      const oldData = this.serializeEntity(target);
      if(isP1) target.p1 = closestInt;
      else target.p2 = closestInt;
      this.undoManager.push({type:'modify', entity:target, oldData, newData:this.serializeEntity(target)});
      this.cmdLog('Line extended.');
    }
  }

  rayLineIntersection(ro, rd, p1, p2) {
    const v1 = ro.sub(p1);
    const v2 = p2.sub(p1);
    const v3 = new Vec2(-rd.y, rd.x);
    const dot = v2.dot(v3);
    if(Math.abs(dot) < 0.00001) return null;
    const t1 = (v2.x * v1.y - v2.y * v1.x) / dot;
    const t2 = (v1.dot(v3)) / dot;
    if(t1 >= 0 && t2 >= 0 && t2 <= 1) {
      return ro.add(rd.mul(t1));
    }
    return null;
  }`;

if (c.includes(oldExtend)) {
  c = c.replace(oldExtend, newExtend);
  console.log("Implemented Extend behavior.");
}

// 4. Implement handleChamfer
const chamferCode = `  handleChamfer(wp) {
    if(!this.toolState.dist) {
      const d=parseFloat(prompt('Chamfer distance:','5'));
      if(isNaN(d)||d<=0) { this.cancelTool(); return; }
      this.toolState.dist=d;
      document.getElementById('cmdPrompt').textContent='Select first object:';
    } else if(!this.toolState.e1) {
      const hit=this.hitTestEntities(wp);
      if(hit) { this.toolState.e1=hit; document.getElementById('cmdPrompt').textContent='Select second object:'; }
    } else {
      const hit=this.hitTestEntities(wp);
      if(hit && hit!==this.toolState.e1) {
        this.createChamfer(this.toolState.e1, hit, this.toolState.dist);
        this.setTool('select');
      }
    }
  }
  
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
      
      changes.push({entity: e1, oldData: e1Old, newData: this.serializeEntity(e1)});
      changes.push({entity: e2, oldData: e2Old, newData: this.serializeEntity(e2)});
      
      this.entities.push(chamferLine);
      
      this.undoManager.push({type:'modify_batch', changes});
      this.undoManager.push({type:'add', entity:chamferLine});
      this.updateEntityCount();
      this.cmdLog('Chamfer created and lines trimmed.');
    }
  }

  handleExplode`;

c = c.replace('  handleExplode', chamferCode);
// Also add 'chamfer' to the tool switch block
c = c.replace("case 'explode': this.handleExplode(wp); break;", "case 'explode': this.handleExplode(wp); break;\n      case 'chamfer': this.handleChamfer(wp); break;");


// 5. Array tool UI fix (minor tweak for prompt to command line) - maybe later.

fs.writeFileSync('src/app/CADApplication.js', c);
console.log("CADApplication.js geometry tools patched.");
