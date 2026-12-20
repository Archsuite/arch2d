const fs = require('fs');

let code = fs.readFileSync('D:\\myCADapp\\src\\app\\CADApplication.js', 'utf8');

const target = `    if (nearestWall) {
      const width = kind === 'door' ? (this.appSettings.doorWidth || 900) : (this.appSettings.windowWidth || 1200);
      const opening = new ParametricOpeningEntity(nearestWall.id, kind, offset, width);
      this.applyCurrentProps(opening);
      this.addEntity(opening);
      this.undoManager.push({type: 'add', entity: opening});
      this.render();
      this.cmdLog(\`Placed \${kind} on wall.\`);
    } else {`;

const replacement = `    if (nearestWall) {
      const width = kind === 'door' ? (this.appSettings.doorWidth || 900) : (this.appSettings.windowWidth || 1200);
      const opening = new ParametricOpeningEntity(nearestWall.id, kind, offset, width);
      
      opening.frameThickness = kind === 'door' ? (this.appSettings.doorFrameThickness !== undefined ? this.appSettings.doorFrameThickness : 50) : (this.appSettings.windowFrameThickness !== undefined ? this.appSettings.windowFrameThickness : 50);
      opening.panelThickness = kind === 'door' ? (this.appSettings.doorPanelThickness !== undefined ? this.appSettings.doorPanelThickness : 40) : (this.appSettings.windowPanelThickness !== undefined ? this.appSettings.windowPanelThickness : 10);
      opening.jambDepth = kind === 'door' ? (this.appSettings.doorJambDepth || 0) : (this.appSettings.windowJambDepth || 0);
      
      if (kind === 'door') {
        opening.swingStyle = this.appSettings.doorSwingStyle || 'hidden';
        opening.swingColor = this.appSettings.doorSwingColor || '#888888';
        opening.showKnob = this.appSettings.doorShowKnob !== false;
      }
      
      this.applyCurrentProps(opening);
      
      // Override layer if specific layer was chosen
      const targetLayer = kind === 'door' ? this.appSettings.doorLayer : this.appSettings.windowLayer;
      if (targetLayer && this.layers.has(targetLayer)) {
        opening.layer = targetLayer;
        opening.color = this.layers.get(targetLayer).color;
      }

      this.addEntity(opening);
      this.undoManager.push({type: 'add', entity: opening});
      this.render();
      this.cmdLog(\`Placed \${kind} on wall.\`);
    } else {`;

code = code.replace(target, replacement);
fs.writeFileSync('D:\\myCADapp\\src\\app\\CADApplication.js', code);
console.log('Successfully updated CADApplication.js logic');
