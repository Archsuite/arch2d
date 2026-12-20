const fs = require('fs');
let c = fs.readFileSync('src/app/CADApplication.js', 'utf8');

c = c.replace(
  "import { Entity, LineEntity, RectangleEntity, CircleEntity, ArcEntity, EllipseEntity, PolygonEntity, PolylineEntity, SplineEntity, TextEntity, DimLinearEntity, DimAlignedEntity, DimRadiusEntity, DimAngularEntity, LeaderEntity, TagEntity, ViewportEntity } from '../entities/Geometry.js';",
  "import { Entity, LineEntity, RectangleEntity, CircleEntity, ArcEntity, EllipseEntity, PolygonEntity, PolylineEntity, SplineEntity, TextEntity, DimensionEntity, LeaderEntity, TagEntity, ViewportEntity } from '../entities/Geometry.js';"
);

c = c.replace(
  "  processCommand(cmd) {\n    if(!cmd) return;",
  "  processCommand(cmd) {\n    if(!cmd) { this.finishTool(); return; }"
);

// Fix backticks
c = c.replace(/\\`/g, "`");

fs.writeFileSync('src/app/CADApplication.js', c);
console.log("Fixed CADApplication.js strings completely.");
