const fs = require('fs');

// ---- 1. Geometry.js ----
let geo = fs.readFileSync('src/entities/Geometry.js', 'utf8');

const splineCode = `
// --- Spline & Polygon Upgrades ---
SplineEntity.prototype.getCurvePoints = function() {
    if(this.points.length < 2) return [];
    if(this.points.length === 2) return this.points;
    const pts = [this.points[0], ...this.points, this.points[this.points.length-1]];
    const curve = [];
    for(let i=0; i<pts.length-3; i++) {
        for(let t=0; t<=1; t+=0.05) {
            const t2 = t * t;
            const t3 = t2 * t;
            const p0=pts[i], p1=pts[i+1], p2=pts[i+2], p3=pts[i+3];
            curve.push(new Vec2(
                0.5 * ((2 * p1.x) + (-p0.x + p2.x) * t + (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 + (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3),
                0.5 * ((2 * p1.y) + (-p0.y + p2.y) * t + (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 + (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3)
            ));
        }
    }
    // ensure last point is perfectly hit
    curve.push(this.points[this.points.length-1]);
    return curve;
};

SplineEntity.prototype.draw = function(ctx, tf) {
    const curve = this.getCurvePoints();
    if(curve.length < 2) return;
    ctx.beginPath();
    const s0 = tf.worldToScreen(curve[0]);
    ctx.moveTo(s0.x, s0.y);
    for(let i=1; i<curve.length; i++) {
        const s = tf.worldToScreen(curve[i]);
        ctx.lineTo(s.x, s.y);
    }
    ctx.stroke();
};

SplineEntity.prototype.hitTest = function(p, tol) {
    const curve = this.getCurvePoints();
    for(let i=0; i<curve.length-1; i++) {
        const a=curve[i], b=curve[i+1];
        const d=b.sub(a); const l=d.len(); if(l<1e-10) continue;
        const t=Math.max(0,Math.min(1,p.sub(a).dot(d)/(l*l)));
        if(p.dist(a.add(d.mul(t)))<tol) return true;
    }
    return false;
};

SplineEntity.prototype.getGrips = function() { return this.points.map((p,i)=>({p, i})); };
SplineEntity.prototype.setGrip = function(i, wp) { if(this.points[i]) this.points[i]=wp; };

PolygonEntity.prototype.getGrips = function() {
    return [{p:this.center, i:0}, {p:this.center.add(new Vec2(this.radius*Math.cos(this.rotation), this.radius*Math.sin(this.rotation))), i:1}];
};
PolygonEntity.prototype.setGrip = function(i, wp) {
    if(i===0) this.center=wp;
    else if(i===1) {
        this.radius = wp.dist(this.center);
        this.rotation = Math.atan2(wp.y-this.center.y, wp.x-this.center.x);
    }
};
`;

if(!geo.includes('SplineEntity.prototype.getCurvePoints')) {
  fs.writeFileSync('src/entities/Geometry.js', geo + splineCode);
}

// ---- 2. CADApplication.js ----
let app = fs.readFileSync('src/app/CADApplication.js', 'utf8');
app = app.replace(/\r\n/g, '\n');

// Update preview spline
const prevFind = `  drawPreviewSpline(pts) {
    if(pts.length<2) return;
    this.ctx.save();
    this.ctx.strokeStyle='#ffaa4a';
    this.ctx.lineWidth=1;
    this.ctx.setLineDash([6,3]);
    this.ctx.beginPath();
    const s0=this.transform.worldToScreen(pts[0]);
    this.ctx.moveTo(s0.x,s0.y);
    for(let i=1;i<pts.length;i++) { const s=this.transform.worldToScreen(pts[i]); this.ctx.lineTo(s.x,s.y); }
    this.ctx.stroke();
    this.ctx.restore();
  }`;

const prevReplace = `  drawPreviewSpline(pts) {
    if(pts.length<2) return;
    const e = new SplineEntity(pts);
    e.color = '#ffaa4a';
    e.lineweight = 1;
    this.ctx.save();
    this.ctx.strokeStyle = e.color;
    this.ctx.lineWidth = e.lineweight;
    this.ctx.setLineDash([6, 3]);
    e.draw(this.ctx, this.transform);
    this.ctx.restore();
  }`;

app = app.replace(prevFind, prevReplace);

// We'll write it back
fs.writeFileSync('src/app/CADApplication.js', app);
console.log('Spline & Polygon upgraded.');
