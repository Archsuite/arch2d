const fs = require('fs');
let code = fs.readFileSync('D:\\myCADapp\\src\\app\\CADApplication.js', 'utf8');

const renderLoopRegex = /(this\.renderFrame\(\);\s+this\.needsRender = false;\s+\})/;
const renderLoopAdd = `$1
    // Update floating UI overlays
    const qp = document.getElementById('quickPropsPanel');
    if (qp && qp.style.display !== 'none' && !this.qpUserMoved) {
       this.positionQuickPropsPanel(qp);
    }
    const flipUi = document.getElementById('flipUIOverlay');
    if (flipUi && flipUi.style.display !== 'none') {
       if (this.selectedEntities.length === 1 && this.selectedEntities[0].type === 'OPENING') {
           this.positionFlipUI(flipUi, this.selectedEntities[0]);
       }
    }
`;

if (code.match(renderLoopRegex)) {
  code = code.replace(renderLoopRegex, renderLoopAdd);
  fs.writeFileSync('D:\\myCADapp\\src\\app\\CADApplication.js', code);
  console.log("renderLoop UI tracking updated!");
} else {
  console.log("renderLoopRegex not found");
}
