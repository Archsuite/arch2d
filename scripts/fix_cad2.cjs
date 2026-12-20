const fs = require('fs');

let content = fs.readFileSync('src/app/CADApplication.js', 'utf8');

// The class actually ends around showShortcuts()
// The marker for the junk at the end is "// ---- Initialize Application ----"
const junkIndex = content.indexOf('// ---- Initialize Application ----');
if (junkIndex !== -1) {
  content = content.substring(0, junkIndex).trim();
}

// Now content ends with the closing brace of the class (hopefully).
// Let's make absolutely sure by finding the last '}'
const lastBraceIndex = content.lastIndexOf('}');
if (lastBraceIndex !== -1) {
  content = content.substring(0, lastBraceIndex).trim();
}

const newMethods = `
  handleViewport(wp) {
    if(!this.toolState.p1) {
      this.toolState.p1 = wp.clone();
      document.getElementById('cmdPrompt').textContent = 'Specify second corner:';
    } else {
      const vp = new ViewportEntity(this.toolState.p1, wp.clone(), new Vec2(0,0), 1);
      this.viewports.push(vp);
      this.setTool('select');
      this.cmdLog('Viewport created.');
      this.updateViewportList();
    }
  }

  updateViewportList() {
    const list = document.getElementById('viewportList');
    if(!list) return;
    list.innerHTML = '';
    this.viewports.forEach((vp, i) => {
      const div = document.createElement('div');
      div.className = 'layer-item';
      div.innerHTML = \\\`<span class="layer-name">Viewport \\\${i+1}</span>
        <span style="cursor:pointer;color:var(--danger);font-size:10px;" onclick="event.stopPropagation();app.removeViewport(\\\${i})">× </span>\\\`;
      list.appendChild(div);
    });
  }

  removeViewport(i) {
    this.viewports.splice(i, 1);
    this.updateViewportList();
    this.needsFullRender = true;
  }

  handleRotate(wp) {
    if(!this.selectedEntities.length && !this.toolState.basePoint) {
      const hit = this.hitTestEntities(wp);
      if(hit) { hit.selected = true; this.updateSelection(); }
      return;
    }
    if(!this.toolState.basePoint) {
      this.toolState.basePoint = wp.clone();
      this.toolState.refAngle = 0;
      document.getElementById('cmdPrompt').textContent = 'Specify rotation angle:';
    } else {
      if(!this.toolState.refAngleSet) {
        this.toolState.refAngle = Math.atan2(wp.y - this.toolState.basePoint.y, wp.x - this.toolState.basePoint.x);
        this.toolState.refAngleSet = true;
        document.getElementById('cmdPrompt').textContent = 'Specify second point for angle:';
        return;
      }
      const angle = Math.atan2(wp.y - this.toolState.basePoint.y, wp.x - this.toolState.basePoint.x);
      const rotAngle = angle - this.toolState.refAngle;
      const changes = [];
      this.selectedEntities.forEach(e => {
        const oldData = this.serializeEntity(e);
        this.rotateEntity(e, this.toolState.basePoint, rotAngle);
        changes.push({entity: e, oldData, newData: this.serializeEntity(e)});
      });
      this.undoManager.push({type: 'modify_batch', changes});
      this.clearSelection();
      this.setTool('select');
      this.cmdLog(\\\`Rotated \\\${(rotAngle * 180 / Math.PI).toFixed(1)}°.\\\`);
    }
  }

  handleScale(wp) {
    if(!this.selectedEntities.length && !this.toolState.basePoint) {
      const hit = this.hitTestEntities(wp);
      if(hit) { hit.selected = true; this.updateSelection(); }
      return;
    }
    if(!this.toolState.basePoint) {
      this.toolState.basePoint = wp.clone();
      document.getElementById('cmdPrompt').textContent = 'Specify reference distance:';
    } else if(!this.toolState.refDist) {
      this.toolState.refDist = wp.dist(this.toolState.basePoint);
      if(this.toolState.refDist < 0.001) return;
      document.getElementById('cmdPrompt').textContent = 'Specify new distance:';
    } else {
      const factor = wp.dist(this.toolState.basePoint) / this.toolState.refDist;
      if(factor > 0.001) {
        const changes = [];
        this.selectedEntities.forEach(e => {
          const oldData = this.serializeEntity(e);
          this.scaleEntity(e, this.toolState.basePoint, factor);
          changes.push({entity: e, oldData, newData: this.serializeEntity(e)});
        });
        this.undoManager.push({type: 'modify_batch', changes});
        this.clearSelection();
        this.setTool('select');
        this.cmdLog(\\\`Scaled by factor \\\${factor.toFixed(3)}.\\\`);
      }
    }
  }
}
`;

content = content + "\n" + newMethods;

fs.writeFileSync('src/app/CADApplication.js', content);
console.log("Fixed syntax properly!");
