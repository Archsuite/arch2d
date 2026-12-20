const fs = require('fs');
const file = 'src/app/CADApplication.js';
let code = fs.readFileSync(file, 'utf8');
code = code.replace(
  /getVisibleEntities\(\) \{\s*if \(this\.workspaceMode !== 'layout1'\) return this\.entities;[\s\S]*?return this\.entities\.concat\(sheetEntities\);\s*\}/,
  `getVisibleEntities() {
    if (this.workspaceMode === 'model') return this.entities;
    const layout = this.layouts[this.workspaceMode];
    if(!layout) return this.entities;
    const r = new RectangleEntity(new Vec2(0, layout.paper.h), new Vec2(layout.paper.w, 0));
    r.visible = true;
    r.space = this.workspaceMode;
    return this.entities.concat([r]);
  }`
);
fs.writeFileSync(file, code);
console.log('Fixed');
