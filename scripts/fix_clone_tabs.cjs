const fs = require('fs');

// ---- Fix Geometry.js clone() ----
let geom = fs.readFileSync('src/entities/Geometry.js', 'utf8');

const oldClone = `  clone() { const e=Object.assign(Object.create(Object.getPrototypeOf(this)),JSON.parse(JSON.stringify(this))); e.id=++entityIdCounter; e.selected=false; return e; }`;

const newClone = `  clone() { 
    const e = Object.create(Object.getPrototypeOf(this));
    const parsed = JSON.parse(JSON.stringify(this));
    const restoreVec2 = (obj) => {
      if(obj && typeof obj === 'object') {
        if(obj.x !== undefined && obj.y !== undefined) return new Vec2(obj.x, obj.y);
        for(const k in obj) obj[k] = restoreVec2(obj[k]);
      }
      return obj;
    };
    Object.assign(e, restoreVec2(parsed));
    e.id = ++entityIdCounter;
    e.selected = false;
    return e; 
  }`;

geom = geom.replace(oldClone, newClone);
fs.writeFileSync('src/entities/Geometry.js', geom);
console.log('Geometry.js clone fixed');

// ---- Fix style.css dock-tab padding ----
let css = fs.readFileSync('src/style.css', 'utf8');
css = css.replace('padding: 8px 12px;', 'padding: 8px 6px;'); // Reduce dock-tab padding
fs.writeFileSync('src/style.css', css);
console.log('style.css layout tabs fixed');

