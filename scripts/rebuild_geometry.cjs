const fs = require('fs');

let monolith = fs.readFileSync('src/cad_monolith.js.bak', 'utf8');
let lines = monolith.split(/\r?\n/);

let geoLines = ['import { Vec2 } from \'../math/Vec2.js\';\n'];

let inGeo = false;
for(let i=0; i<lines.length; i++) {
  let l = lines[i];
  if(l.startsWith('// ---- Entity Base Class ----')) {
    inGeo = true;
  }
  if(l.startsWith('// ---- Engine State ----')) {
    break; // end of geometry
  }
  
  if(inGeo) {
    if(l.startsWith('class ')) {
      geoLines.push('export ' + l);
    } else {
      geoLines.push(l);
    }
  }
}

let geoContent = geoLines.join('\n');

// Re-apply clone bugfix
geoContent = geoContent.replace(
  '  clone() { return Object.assign(Object.create(Object.getPrototypeOf(this)), JSON.parse(JSON.stringify(this))); }',
  `  clone() { 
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
  }`
);

// Add prototypes
const prototypes = `

// --- Grips Injection ---
Entity.prototype.getGrips = function() { return []; };
Entity.prototype.setGrip = function(index, wp) {};

LineEntity.prototype.getGrips = function() { return [{p:this.p1, i:0}, {p:this.p2, i:1}, {p:this.p1.midpoint(this.p2), i:2}]; };
LineEntity.prototype.setGrip = function(i, wp) {
  if(i===0) this.p1=wp;
  else if(i===1) this.p2=wp;
  else { const off=wp.sub(this.p1.midpoint(this.p2)); this.p1=this.p1.add(off); this.p2=this.p2.add(off); }
};

PolylineEntity.prototype.getGrips = function() { return this.points.map((p,i)=>({p, i})); };
PolylineEntity.prototype.setGrip = function(i, wp) { if(this.points[i]) this.points[i]=wp; };

RectangleEntity.prototype.getGrips = function() {
  return [{p:this.p1, i:0}, {p:new Vec2(this.p2.x,this.p1.y), i:1}, {p:this.p2, i:2}, {p:new Vec2(this.p1.x,this.p2.y), i:3}];
};
RectangleEntity.prototype.setGrip = function(i, wp) {
  if(i===0) this.p1=wp;
  else if(i===2) this.p2=wp;
  else if(i===1) { this.p2.x=wp.x; this.p1.y=wp.y; }
  else if(i===3) { this.p1.x=wp.x; this.p2.y=wp.y; }
};

CircleEntity.prototype.getGrips = function() {
  return [{p:this.center, i:0}, {p:this.center.add(new Vec2(this.radius,0)), i:1}, {p:this.center.add(new Vec2(0,this.radius)), i:2}, {p:this.center.add(new Vec2(-this.radius,0)), i:3}, {p:this.center.add(new Vec2(0,-this.radius)), i:4}];
};
CircleEntity.prototype.setGrip = function(i, wp) {
  if(i===0) this.center=wp;
  else this.radius = wp.dist(this.center);
};

ArcEntity.prototype.getGrips = function() {
  const p1=this.center.add(new Vec2(Math.cos(this.startAngle)*this.radius, Math.sin(this.startAngle)*this.radius));
  const p2=this.center.add(new Vec2(Math.cos(this.endAngle)*this.radius, Math.sin(this.endAngle)*this.radius));
  let midA=(this.startAngle+this.endAngle)/2;
  if(this.endAngle<this.startAngle) midA+=Math.PI;
  const p3=this.center.add(new Vec2(Math.cos(midA)*this.radius, Math.sin(midA)*this.radius));
  return [{p:this.center, i:0}, {p:p1, i:1}, {p:p2, i:2}, {p:p3, i:3}];
};
ArcEntity.prototype.setGrip = function(i, wp) {
  if(i===0) this.center=wp;
  else if(i===1) { this.radius=wp.dist(this.center); this.startAngle=Math.atan2(wp.y-this.center.y, wp.x-this.center.x); }
  else if(i===2) { this.radius=wp.dist(this.center); this.endAngle=Math.atan2(wp.y-this.center.y, wp.x-this.center.x); }
  else if(i===3) { this.radius=wp.dist(this.center); }
};

EllipseEntity.prototype.getGrips = function() {
  const ux=Math.cos(this.rotation), uy=Math.sin(this.rotation);
  const vx=-uy, vy=ux;
  return [{p:this.center, i:0}, {p:this.center.add(new Vec2(ux*this.radiusX, uy*this.radiusX)), i:1}, {p:this.center.add(new Vec2(vx*this.radiusY, vy*this.radiusY)), i:2}];
};
EllipseEntity.prototype.setGrip = function(i, wp) {
  if(i===0) this.center=wp;
  else if(i===1) {
    this.radiusX = wp.dist(this.center);
    this.rotation = Math.atan2(wp.y-this.center.y, wp.x-this.center.x);
  } else if(i===2) {
    this.radiusY = wp.dist(this.center);
  }
};
`;

fs.writeFileSync('src/entities/Geometry.js', geoContent + prototypes);
console.log('Geometry.js rebuilt');
