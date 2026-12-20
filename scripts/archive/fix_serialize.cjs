const fs = require('fs');

let code = fs.readFileSync('D:\\myCADapp\\src\\app\\CADApplication.js', 'utf8');

// 1. Update the export checks to include WALL and OPENING
// There are 4 instances of: if (['DIMENSION', 'TAG', 'LEADER'].includes(e.type)) {
code = code.replace(/if \(\['DIMENSION', 'TAG', 'LEADER'\]\.includes\(e\.type\)\)/g, 
  "if (['DIMENSION', 'TAG', 'LEADER', 'WALL', 'OPENING'].includes(e.type))");

// 2. Prepare the custom entity instantiation block
const customEntityParser = `
            if (data.type === 'DIMENSION') {
              e = new DimensionEntity(data.dimType, new Vec2(data.p1.x, data.p1.y), new Vec2(data.p2.x, data.p2.y), data.offset);
            } else if (data.type === 'TAG') {
              e = new TagEntity(new Vec2(data.position.x, data.position.y), data.label, data.radius);
            } else if (data.type === 'LEADER') {
              const pts = data.points.map(p => new Vec2(p.x, p.y));
              e = new LeaderEntity(pts, data.text);
            } else if (data.type === 'HATCH') {
              e = HatchEntity.deserialize(data);
            } else if (data.type === 'WALL') {
              e = new ParametricWallEntity(new Vec2(data.p1.x, data.p1.y), new Vec2(data.p2.x, data.p2.y), data.thickness, data.height);
            } else if (data.type === 'OPENING') {
              e = new ParametricOpeningEntity(data.wallId, data.kind, data.offset, data.width);
            }`;

// Replace the inner block of customEntities parsing
code = code.replace(/if \(data\.type === 'DIMENSION'\) \{[\s\S]*?\} else if \(data\.type === 'HATCH'\) \{[\s\S]*?\}/g, customEntityParser.trim());

// 3. Inject customEntities parsing into loadProject
const loadProjectInject = `
        if(parsed.metadata.annoData) {
          this.entities.forEach((e, i) => {
            if(parsed.metadata.annoData[i]) {
              Object.assign(e, parsed.metadata.annoData[i]);
            }
          });
        }
        
        if (parsed.metadata.customEntities) {
          parsed.metadata.customEntities.forEach(data => {
            let e = null;
            if (data.type === 'DIMENSION') {
              e = new DimensionEntity(data.dimType, new Vec2(data.p1.x, data.p1.y), new Vec2(data.p2.x, data.p2.y), data.offset);
            } else if (data.type === 'TAG') {
              e = new TagEntity(new Vec2(data.position.x, data.position.y), data.label, data.radius);
            } else if (data.type === 'LEADER') {
              const pts = data.points.map(p => new Vec2(p.x, p.y));
              e = new LeaderEntity(pts, data.text);
            } else if (data.type === 'HATCH') {
              e = HatchEntity.deserialize(data);
            } else if (data.type === 'WALL') {
              e = new ParametricWallEntity(new Vec2(data.p1.x, data.p1.y), new Vec2(data.p2.x, data.p2.y), data.thickness, data.height);
            } else if (data.type === 'OPENING') {
              e = new ParametricOpeningEntity(data.wallId, data.kind, data.offset, data.width);
            }
            if (e) {
              Object.assign(e, data);
              if (data.p1) e.p1 = new Vec2(data.p1.x, data.p1.y);
              if (data.p2) e.p2 = new Vec2(data.p2.x, data.p2.y);
              if (data.center) e.center = new Vec2(data.center.x, data.center.y);
              this.entities.push(e);
            }
          });
        }`;

code = code.replace(/if\(parsed\.metadata\.annoData\) \{[\s\S]*?this\.entities\.forEach\(\(e, i\) => \{[\s\S]*?\}\);\s*\}/, loadProjectInject.trim());

fs.writeFileSync('D:\\myCADapp\\src\\app\\CADApplication.js', code);
console.log('Successfully updated CADApplication.js');
