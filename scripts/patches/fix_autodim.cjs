const fs = require('fs');
let c = fs.readFileSync('src/systems/ToolManager.js', 'utf8');

const regex = /  async handleAutoDim\(\) \{[\s\S]*?this\.setTool\('select'\);\n        newDims\.push\(dim\);\n      \}\n    \}\);\n    \n    if \(newDims\.length > 0\) \{[\s\S]*?this\.setTool\(this\.currentTool\);\n  \}/;

const replacement = `  async handleAutoDim() {
    if (!this.selectedEntities.length) {
      this.cmdLog("No entities selected for AutoDim.");
      this.setTool('select');
      return;
    }
    let offset = parseFloat(document.getElementById('autoDimOffset')?.value) || 10;
    offset *= (this.dimScale || 1.0);
    const newDims = [];

    const normalizeSegment = (pA, pB, off) => {
      const dx = pB.x - pA.x;
      const dy = pB.y - pA.y;
      if (Math.abs(dy) > Math.abs(dx)) {
        // Vertical: we want it pointing UP (dy < 0 in canvas)
        if (dy > 0) return { p1: pB, p2: pA, offset: -off };
      } else {
        // Horizontal: we want it pointing RIGHT (dx > 0)
        if (dx < 0) return { p1: pB, p2: pA, offset: -off };
      }
      return { p1: pA, p2: pB, offset: off };
    };

    this.selectedEntities.forEach(e => {
      if (e.type === 'LINE') {
        const norm = normalizeSegment(e.p1, e.p2, offset);
        const dim = new DimensionEntity('aligned', norm.p1, norm.p2, norm.offset);
        this.applyGlobalDimProps(dim);
        newDims.push(dim);
      } else if (e.type === 'RECTANGLE') {
        const p1 = e.p1, p2 = e.p2;
        const pts = [
          new Vec2(Math.min(p1.x, p2.x), Math.min(p1.y, p2.y)), // BL (Top-Left visually in canvas)
          new Vec2(Math.max(p1.x, p2.x), Math.min(p1.y, p2.y)), // BR (Top-Right)
          new Vec2(Math.max(p1.x, p2.x), Math.max(p1.y, p2.y)), // TR (Bottom-Right)
          new Vec2(Math.min(p1.x, p2.x), Math.max(p1.y, p2.y))  // TL (Bottom-Left)
        ];
        
        let n1 = normalizeSegment(pts[0], pts[1], -offset);
        let d1 = new DimensionEntity('aligned', n1.p1, n1.p2, n1.offset);
        let n2 = normalizeSegment(pts[3], pts[2], offset);
        let d2 = new DimensionEntity('aligned', n2.p1, n2.p2, n2.offset);
        let n3 = normalizeSegment(pts[3], pts[0], -offset);
        let d3 = new DimensionEntity('aligned', n3.p1, n3.p2, n3.offset);
        let n4 = normalizeSegment(pts[2], pts[1], offset);
        let d4 = new DimensionEntity('aligned', n4.p1, n4.p2, n4.offset);
        
        this.applyGlobalDimProps(d1); this.applyGlobalDimProps(d2);
        this.applyGlobalDimProps(d3); this.applyGlobalDimProps(d4);
        newDims.push(d1, d2, d3, d4);
      } else if (e.type === 'POLYLINE' || e.type === 'POLYGON') {
        if (!e.points || e.points.length < 2) return;
        
        let signedArea = 0;
        for (let i = 0; i < e.points.length; i++) {
          const curr = e.points[i];
          const next = e.points[(i + 1) % e.points.length];
          signedArea += (curr.x * next.y - next.x * curr.y);
        }
        const isCCW = signedArea >= 0;
        
        for (let i = 0; i < e.points.length; i++) {
          const isLast = (i === e.points.length - 1);
          if (isLast && !e.closed && e.type !== 'POLYGON') continue;
          
          let p1 = e.points[i];
          let p2 = e.points[(i + 1) % e.points.length];
          
          const dx = p2.x - p1.x;
          const dy = p2.y - p1.y;
          if (dx === 0 && dy === 0) continue;
          
          let segOff = offset;
          if (!isCCW) {
            const temp = p1; p1 = p2; p2 = temp;
            segOff = -offset;
          }
          
          const norm = normalizeSegment(p1, p2, segOff);
          let dim = new DimensionEntity('aligned', norm.p1, norm.p2, norm.offset);
          this.applyGlobalDimProps(dim);
          newDims.push(dim);
        }
      } else if (e.type === 'CIRCLE' || e.type === 'ARC') {
        const p2 = new Vec2(e.center.x + e.radius, e.center.y);
        const dim = new DimensionEntity('radius', e.center, p2);
        this.applyGlobalDimProps(dim);
        newDims.push(dim);
      }
    });
    
    if (newDims.length > 0) {
      newDims.forEach(d => this.addEntity(d));
      this.undoManager.push({type: 'add_batch', entities: newDims});
      this.uiManager.updateEntityCount();
      this.cmdLog(\`AutoDim created \${newDims.length} dimensions.\`);
    }
    this.setTool(this.currentTool);
  }`;

c = c.replace(regex, replacement);
fs.writeFileSync('src/systems/ToolManager.js', c);
console.log("Fixed handleAutoDim");
