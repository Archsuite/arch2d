const fs = require('fs');
let code = fs.readFileSync('D:\\myCADapp\\src\\app\\CADApplication.js', 'utf8');

// 1. Hook up event listeners in bindEvents()
const bindEventsRegex = /(this\.canvas\.addEventListener\('dblclick', e=>this\.onDblClick\(e\)\);)/;
const bindEventsAdd = `$1
    
    const btnFlipX = document.getElementById('btnFlipX');
    if (btnFlipX) {
      btnFlipX.addEventListener('click', () => {
        if (this.selectedEntities.length === 1 && this.selectedEntities[0].type === 'OPENING') {
          const e = this.selectedEntities[0];
          this.undoManager.push({
            type: 'modify',
            entities: [this.serializeEntity(e)],
            changes: [{ id: e.id, flipX: !e.flipX }]
          });
          e.flipX = !e.flipX;
          this.needsFullRender = true;
          this.render();
        }
      });
    }

    const btnFlipY = document.getElementById('btnFlipY');
    if (btnFlipY) {
      btnFlipY.addEventListener('click', () => {
        if (this.selectedEntities.length === 1 && this.selectedEntities[0].type === 'OPENING') {
          const e = this.selectedEntities[0];
          const currentFlipY = e.flipY !== undefined ? e.flipY : e.flip;
          this.undoManager.push({
            type: 'modify',
            entities: [this.serializeEntity(e)],
            changes: [{ id: e.id, flipY: !currentFlipY, flip: !currentFlipY }]
          });
          e.flipY = !currentFlipY;
          e.flip = e.flipY;
          this.needsFullRender = true;
          this.render();
        }
      });
    }
`;
if (code.match(bindEventsRegex)) {
  code = code.replace(bindEventsRegex, bindEventsAdd);
  console.log("bindEvents updated");
}

// 2. Update updateSelection
const updateSelectionRegex = /(qp\.style\.display = 'none';\s+this\.qpUserMoved = false;\s+\}\s+\})/;
const updateSelectionAdd = `$1

  positionFlipUI(ui, opening) {
    if (!opening) return;
    const wall = this.entities.find(e => e.id === opening.wallId);
    let pos;
    if (wall) {
      if (typeof opening.frame === 'function') {
        const f = opening.frame(wall);
        if (f) pos = f.pos;
      }
      if (!pos) {
        const d = wall.dir();
        pos = wall.p1.add(d.mul(opening.offset));
      }
    }
    if (pos) {
      const sPos = this.transform.worldToScreen(pos);
      ui.style.left = (sPos.x + 20) + 'px';
      ui.style.top = (sPos.y - 20) + 'px';
    }
  }
`;
if (code.match(updateSelectionRegex)) {
  code = code.replace(updateSelectionRegex, updateSelectionAdd);
  console.log("updateSelection add positionFlipUI");
  
  const updateSelectionBodyRegex = /(qp\.style\.display = 'none';\s+this\.qpUserMoved = false;\s+\})/;
  const updateSelectionBodyAdd = `$1
    
    // Flip UI Overlay
    const flipUi = document.getElementById('flipUIOverlay');
    if (flipUi) {
        if (this.selectedEntities.length === 1 && this.selectedEntities[0].type === 'OPENING' && this.selectedEntities[0].kind === 'door') {
             flipUi.style.display = 'flex';
             this.positionFlipUI(flipUi, this.selectedEntities[0]);
        } else {
             flipUi.style.display = 'none';
        }
    }
`;
  code = code.replace(updateSelectionBodyRegex, updateSelectionBodyAdd);
  console.log("updateSelection logic added");
}

fs.writeFileSync('D:\\myCADapp\\src\\app\\CADApplication.js', code);
