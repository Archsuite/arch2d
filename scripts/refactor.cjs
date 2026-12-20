const fs = require('fs');
const path = require('path');

const srcDir = path.join(__dirname, 'src');
const monolithPath = path.join(srcDir, 'cad_monolith.js.bak');

let content = fs.readFileSync(monolithPath, 'utf8');

// Ensure all classes export
content = content.replace(/^class /gm, 'export class ');

const sections = [
  {
    marker: '// ---- Vector2D utility ----',
    endMarker: '// ---- Entity Base Class ----',
    file: 'math/Vec2.js',
    imports: []
  },
  {
    marker: '// ---- Entity Base Class ----',
    endMarker: '// ---- Layer ----',
    file: 'entities/Geometry.js',
    imports: ["import { Vec2 } from '../math/Vec2.js';"]
  },
  {
    marker: '// ---- Layer ----',
    endMarker: '// ---- Transform (pan/zoom) ----',
    file: 'core/Layer.js',
    imports: []
  },
  {
    marker: '// ---- Transform (pan/zoom) ----',
    endMarker: '// ---- DXF Parser/Writer ----',
    file: 'core/Transform.js',
    imports: ["import { Vec2 } from '../math/Vec2.js';"]
  },
  {
    marker: '// ---- DXF Parser/Writer ----',
    endMarker: '// ---- Undo/Redo Manager ----',
    file: 'io/DXFHandler.js',
    imports: [
      "import { Vec2 } from '../math/Vec2.js';",
      "import { Layer } from '../core/Layer.js';",
      "import { Entity, LineEntity, PolylineEntity, CircleEntity, ArcEntity, EllipseEntity, TextEntity } from '../entities/Geometry.js';"
    ]
  },
  {
    marker: '// ---- Undo/Redo Manager ----',
    endMarker: '// ---- Snap System ----',
    file: 'systems/UndoManager.js',
    imports: []
  },
  {
    marker: '// ---- Snap System ----',
    endMarker: '// ---- Main Application ----',
    file: 'systems/SnapSystem.js',
    imports: ["import { Vec2 } from '../math/Vec2.js';"]
  },
  {
    marker: '// ---- Main Application ----',
    endMarker: null,
    file: 'app/CADApplication.js',
    imports: [
      "import { Vec2 } from '../math/Vec2.js';",
      "import { Transform } from '../core/Transform.js';",
      "import { Layer } from '../core/Layer.js';",
      "import { Entity, LineEntity, RectangleEntity, CircleEntity, ArcEntity, EllipseEntity, PolygonEntity, PolylineEntity, SplineEntity, TextEntity, DimLinearEntity, DimAlignedEntity, DimRadiusEntity, DimAngularEntity, LeaderEntity, TagEntity, ViewportEntity } from '../entities/Geometry.js';",
      "import { DXFHandler } from '../io/DXFHandler.js';",
      "import { SnapSystem } from '../systems/SnapSystem.js';",
      "import { UndoManager } from '../systems/UndoManager.js';"
    ]
  }
];

// Create directories
['math', 'core', 'entities', 'io', 'systems', 'app'].forEach(d => {
  const p = path.join(srcDir, d);
  if (!fs.existsSync(p)) fs.mkdirSync(p);
});

sections.forEach((sec) => {
  let startIndex = content.indexOf(sec.marker);
  if(startIndex === -1) {
    console.warn("Could not find marker: " + sec.marker);
    return;
  }
  let endIndex = sec.endMarker ? content.indexOf(sec.endMarker) : content.length;
  
  let block = content.substring(startIndex, endIndex).trim();
  
  let fileContent = sec.imports.join('\n') + '\n\n' + block;
  fs.writeFileSync(path.join(srcDir, sec.file), fileContent);
  console.log("Wrote " + sec.file);
});

// Update main.js
const mainJsContent = `import { CADApplication } from './app/CADApplication.js';

const app = new CADApplication();
window.app = app;
`;

fs.writeFileSync(path.join(srcDir, 'main.js'), mainJsContent);
console.log("Wrote main.js");

// Try to clean up cad_monolith.js if it exists (since we use .bak as source)
if(fs.existsSync(path.join(srcDir, 'cad_monolith.js'))) {
  fs.unlinkSync(path.join(srcDir, 'cad_monolith.js'));
}
