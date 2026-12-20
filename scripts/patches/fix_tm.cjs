const fs = require('fs');
let c = fs.readFileSync('src/systems/ToolManager.js', 'utf8');

const regex = /      const h = new HatchEntity\(this\.toolState\.points, pattern\);[\s\S]*?if\(this\.toolState\.center\) this\.drawPreviewCircle\(this\.toolState\.center, wp\.dist\(this\.toolState\.center\)\); break;/;

const replacement = `      const h = new HatchEntity(this.toolState.points, pattern);
      h.scale = scale;
      h.fillColor = fillColor;
      h.fillOpacity = fillOpacity;
      h.layer = fillLayer;
      if (fillColor !== 'BYLAYER') h.color = fillColor;
      this.addEntity(h);
      this.undoManager.push({type:'add', entity:h});
      this.uiManager.updateEntityCount();
      this.cmdLog('Fill created.');
      this.setTool(this.currentTool);
    } else if(this.currentTool==='spline' && this.toolState.points?.length>=2) {
      const spl=new SplineEntity(this.toolState.points);
      this.applyCurrentProps(spl);
      this.addEntity(spl);
      this.undoManager.push({type:'add', entity:spl});
      this.uiManager.updateEntityCount();
      this.cmdLog('Spline created.');
      this.setTool(this.currentTool);
    } else {
      this.setTool(this.currentTool);
    }
  }

  cancelTool() {
    this.setTool('select');
    if (this.app.selectionManager) this.app.selectionManager.clearSelection();
    this.toolState = {};
    this.app.lastPoint = null;
    document.getElementById('cmdPrompt').textContent='Command:';
    this.app.needsFullRender = true;
  }

  drawToolPreview(wp, sp) {
    // Pure drawing only — NEVER triggers any render calls
    if(!wp) return;
    switch(this.currentTool) {
      case 'line':
        if(this.toolState.p1) this.drawPreviewLine(this.toolState.p1, wp); break;
      case 'polyline':
      case 'wipeout':
        if(this.toolState.points?.length) {
          const pts=this.toolState.points;
          this.drawPreviewPolyline([...pts, wp], this.currentTool === 'wipeout');
        }
        break;
      case 'xline':
        if(this.toolState.p1) this.drawPreviewXLine(this.toolState.p1, wp); break;
      case 'rectangle':
        if(this.toolState.p1) this.drawPreviewRect(this.toolState.p1, wp); break;
      case 'circle':
        if(this.toolState.center) this.drawPreviewCircle(this.toolState.center, wp.dist(this.toolState.center)); break;`;

c = c.replace(regex, replacement);
fs.writeFileSync('src/systems/ToolManager.js', c);
console.log("Restored ToolManager.js!");
