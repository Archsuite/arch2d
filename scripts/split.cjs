const fs = require('fs');
const path = require('path');

const content = fs.readFileSync('src/cad_monolith.js', 'utf8');

const blocks = [
  { header: '// ---- Vector2D utility ----', file: 'src/math/Vec2.js', type: 'class Vec2' },
  { header: '// ---- Entity Base Class ----', file: 'src/entities/Entity.js', type: 'class Entity' },
  { header: '// ---- Line Entity ----', file: 'src/entities/Geometry.js', append: false },
  { header: '// ---- Polyline Entity ----', file: 'src/entities/Geometry.js', append: true },
  { header: '// ---- Rectangle Entity ----', file: 'src/entities/Geometry.js', append: true },
  { header: '// ---- Circle Entity ----', file: 'src/entities/Geometry.js', append: true },
  { header: '// ---- Arc Entity ----', file: 'src/entities/Geometry.js', append: true },
  { header: '// ---- Ellipse Entity ----', file: 'src/entities/Geometry.js', append: true },
  { header: '// ---- Polygon Entity ----', file: 'src/entities/Geometry.js', append: true },
  { header: '// ---- Spline Entity (simple) ----', file: 'src/entities/Geometry.js', append: true },
  { header: '// ---- Text Entity ----', file: 'src/entities/Annotations.js', append: false },
  { header: '// ---- Dimension Entity ----', file: 'src/entities/Annotations.js', append: true },
  { header: '// ---- Leader Entity ----', file: 'src/entities/Annotations.js', append: true },
  { header: '// ---- Tag Entity ----', file: 'src/entities/Annotations.js', append: true },
  { header: '// ---- Viewport Entity ----', file: 'src/entities/Annotations.js', append: true },
  { header: '// ---- Layer ----', file: 'src/core/Layer.js' },
  { header: '// ---- Transform (pan/zoom) ----', file: 'src/core/Transform.js' },
  { header: '// ---- DXF Parser/Writer ----', file: 'src/io/DXFHandler.js' },
  { header: '// ---- Undo/Redo System ----', file: 'src/systems/UndoManager.js' },
  { header: '// ---- Snap System ----', file: 'src/systems/SnapSystem.js' },
  { header: '// ---- CAD Application Controller ----', file: 'src/app/CADApplication.js' }
];

const headers = blocks.map(b => b.header);
const headerRegex = new RegExp('(' + headers.map(h => h.replace(/[-\\/]/g, '\\$&')).join('|') + ')');

const sections = content.split(headerRegex);

const dirSetup = ['src/math', 'src/core', 'src/entities', 'src/systems', 'src/app', 'src/io'];
dirSetup.forEach(d => { if (!fs.existsSync(d)) fs.mkdirSync(d, {recursive: true}); });

let currentHeader = null;
let newMonolith = sections[0]; // keep the rest

for (let i = 1; i < sections.length; i += 2) {
  const header = sections[i];
  const blockContent = sections[i+1];
  
  const blockDef = blocks.find(b => b.header === header);
  if (blockDef) {
    const out = header + blockContent;
    if (blockDef.append && fs.existsSync(blockDef.file)) {
      fs.appendFileSync(blockDef.file, out);
    } else {
      fs.writeFileSync(blockDef.file, out);
    }
    console.log('Wrote to ' + blockDef.file);
  } else {
    newMonolith += header + blockContent;
  }
}

// Write the remaining monolith (mostly initialization)
fs.writeFileSync('src/app/init.js', newMonolith);
console.log('Extraction complete');
