const fs = require('fs');
let c = fs.readFileSync('src/systems/ToolManager.js', 'utf8');

const regex = /  async handleAutoDim\(\) \{[\s\S]*?handleErase\(wp\) \{/;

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
        if (dy > 0) return { p1: pB, p2: pA, offset: -off };
      } else {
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
          new Vec2(Math.min(p1.x, p2.x), Math.min(p1.y, p2.y)), // TL
          new Vec2(Math.max(p1.x, p2.x), Math.min(p1.y, p2.y)), // TR
          new Vec2(Math.max(p1.x, p2.x), Math.max(p1.y, p2.y)), // BR
          new Vec2(Math.min(p1.x, p2.x), Math.max(p1.y, p2.y))  // BL
        ];
        
        for (let i = 0; i < 4; i++) {
          const ptA = pts[i];
          const ptB = pts[(i + 1) % 4];
          const norm = normalizeSegment(ptA, ptB, offset);
          let dim = new DimensionEntity('aligned', norm.p1, norm.p2, norm.offset);
          this.applyGlobalDimProps(dim);
          newDims.push(dim);
        }
      } else if (e.type === 'POLYLINE' || e.type === 'POLYGON') {
        if (!e.points || e.points.length < 2) return;
        
        let signedArea = 0;
        for (let i = 0; i < e.points.length; i++) {
          const curr = e.points[i];
          const next = e.points[(i + 1) % e.points.length];
          signedArea += (curr.x * next.y - next.x * curr.y);
        }
        // If Area > 0, it's visually Clockwise.
        const isClockwise = signedArea >= 0;
        
        for (let i = 0; i < e.points.length; i++) {
          const isLast = (i === e.points.length - 1);
          if (isLast && !e.closed && e.type !== 'POLYGON') continue;
          
          let pA = e.points[i];
          let pB = e.points[(i + 1) % e.points.length];
          
          const dx = pB.x - pA.x;
          const dy = pB.y - pA.y;
          if (dx === 0 && dy === 0) continue;
          
          let baseOffset = isClockwise ? offset : -offset;
          
          const norm = normalizeSegment(pA, pB, baseOffset);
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
  }

  handleErase(wp) {`;

c = c.replace(regex, replacement);
fs.writeFileSync('src/systems/ToolManager.js', c);
console.log("Fixed handleAutoDim PERFECTLY!");
