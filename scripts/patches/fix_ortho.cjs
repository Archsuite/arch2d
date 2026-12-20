const fs = require('fs');
let js = fs.readFileSync('src/app/CADApplication.js', 'utf8');

const orthoMethod = `  applyOrtho(p, base) {
    if(!base) return p;
    const dx = Math.abs(p.x - base.x);
    const dy = Math.abs(p.y - base.y);
    if(dx > dy) {
      return {x: p.x, y: base.y};
    } else {
      return {x: base.x, y: p.y};
    }
  }

  onMouseMove(e) {`;

if (!js.includes('applyOrtho(p, base) {')) {
  js = js.replace(/\s*onMouseMove\(e\)\s*\{/, '\n' + orthoMethod);
  fs.writeFileSync('src/app/CADApplication.js', js);
  console.log("Injected applyOrtho method!");
} else {
  console.log("Method already exists!");
}
