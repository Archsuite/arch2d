/**
 * Plinth CAD
 * Copyright 2026 David Paul Sales
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *     http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

undefined
class Vec2 {
  constructor(x=0, y=0) { this.x=x; this.y=y; }
  add(v) { return new Vec2(this.x+v.x, this.y+v.y); }
  sub(v) { return new Vec2(this.x-v.x, this.y-v.y); }
  mul(s) { return new Vec2(this.x*s, this.y*s); }
  len() { return Math.sqrt(this.x*this.x+this.y*this.y); }
  dist(v) { return this.sub(v).len(); }
  normalize() { const l=this.len(); return l>0?this.mul(1/l):new Vec2(); }
  dot(v) { return this.x*v.x+this.y*v.y; }
  cross(v) { return this.x*v.y-this.y*v.x; }
  rotate(a) { const c=Math.cos(a),s=Math.sin(a); return new Vec2(this.x*c-this.y*s,this.x*s+this.y*c); }
  clone() { return new Vec2(this.x,this.y); }
  equals(v,tol=1e-6) { return Math.abs(this.x-v.x)<tol && Math.abs(this.y-v.y)<tol; }
  angle() { return Math.atan2(this.y,this.x); }
  lerp(v,t) { return new Vec2(this.x+(v.x-this.x)*t, this.y+(v.y-this.y)*t); }
  midpoint(v) { return this.lerp(v,0.5); }
}

undefined
let entityIdCounter = 0;
class Entity {
  constructor(type) {
    this.id = ++entityIdCounter;
    this.type = type;
    this.layer = '0';
    this.color = '#ffffff';
    this.linetype = 'continuous';
    this.lineweight = 1;
    this.selected = false;
    this.visible = true;
  }
  getBounds() { return {min:new Vec2(),max:new Vec2()}; }
  clone() { const e=Object.assign(Object.create(Object.getPrototypeOf(this)),JSON.parse(JSON.stringify(this))); e.id=++entityIdCounter; e.selected=false; return e; }
  hitTest(p, tol=5) { return false; }
  draw(ctx, transform) {}
}

undefined
class LineEntity extends Entity {
  constructor(p1, p2) { super('LINE'); this.p1=p1; this.p2=p2; }
  getBounds() { return {min:new Vec2(Math.min(this.p1.x,this.p2.x),Math.min(this.p1.y,this.p2.y)),max:new Vec2(Math.max(this.p1.x,this.p2.x),Math.max(this.p1.y,this.p2.y))}; }
  hitTest(p, tol) {
    const d=this.p2.sub(this.p1); const l=d.len(); if(l<1e-10) return p.dist(this.p1)<tol;
    const t=Math.max(0,Math.min(1,p.sub(this.p1).dot(d)/(l*l)));
    const proj=this.p1.add(d.mul(t));
    return p.dist(proj)<tol;
  }
  draw(ctx, tf) {
    const a=tf.worldToScreen(this.p1), b=tf.worldToScreen(this.p2);
    ctx.beginPath(); ctx.moveTo(a.x,a.y); ctx.lineTo(b.x,b.y); ctx.stroke();
  }
}

undefined
class PolylineEntity extends Entity {
  constructor(points) { super('POLYLINE'); this.points=points||[]; this.closed=false; }
  getBounds() {
    if(!this.points.length) return {min:new Vec2(),max:new Vec2()};
    let mnx=Infinity,mny=Infinity,mxx=-Infinity,mxy=-Infinity;
    this.points.forEach(p=>{mnx=Math.min(mnx,p.x);mny=Math.min(mny,p.y);mxx=Math.max(mxx,p.x);mxy=Math.max(mxy,p.y);});
    return {min:new Vec2(mnx,mny),max:new Vec2(mxx,mxy)};
  }
  hitTest(p, tol) {
    for(let i=0;i<this.points.length-1;i++) {
      const a=this.points[i],b=this.points[i+1];
      const d=b.sub(a); const l=d.len(); if(l<1e-10) { if(p.dist(a)<tol) return true; continue; }
      const t=Math.max(0,Math.min(1,p.sub(a).dot(d)/(l*l)));
      if(p.dist(a.add(d.mul(t)))<tol) return true;
    }
    if(this.closed && this.points.length>2) {
      const a=this.points[this.points.length-1],b=this.points[0];
      const d=b.sub(a); const l=d.len(); if(l<1e-10) return p.dist(a)<tol;
      const t=Math.max(0,Math.min(1,p.sub(a).dot(d)/(l*l)));
      if(p.dist(a.add(d.mul(t)))<tol) return true;
    }
    return false;
  }
  draw(ctx, tf) {
    if(this.points.length<2) return;
    ctx.beginPath();
    const s=tf.worldToScreen(this.points[0]);
    ctx.moveTo(s.x,s.y);
    for(let i=1;i<this.points.length;i++) { const p=tf.worldToScreen(this.points[i]); ctx.lineTo(p.x,p.y); }
    if(this.closed) { const p=tf.worldToScreen(this.points[0]); ctx.lineTo(p.x,p.y); }
    ctx.stroke();
  }
}

undefined
class RectangleEntity extends Entity {
  constructor(p1, p2) { super('RECTANGLE'); this.p1=p1; this.p2=p2; }
  getBounds() { return {min:new Vec2(Math.min(this.p1.x,this.p2.x),Math.min(this.p1.y,this.p2.y)),max:new Vec2(Math.max(this.p1.x,this.p2.x),Math.max(this.p1.y,this.p2.y))}; }
  hitTest(p, tol) {
    const b=this.getBounds();
    const pts=[new Vec2(b.min.x,b.min.y),new Vec2(b.max.x,b.min.y),new Vec2(b.max.x,b.max.y),new Vec2(b.min.x,b.max.y)];
    for(let i=0;i<4;i++) {
      const a=pts[i],c=pts[(i+1)%4];
      const d=c.sub(a); const l=d.len(); if(l<1e-10) continue;
      const t=Math.max(0,Math.min(1,p.sub(a).dot(d)/(l*l)));
      if(p.dist(a.add(d.mul(t)))<tol) return true;
    }
    return false;
  }
  draw(ctx, tf) {
    const a=tf.worldToScreen(this.p1), b=tf.worldToScreen(this.p2);
    ctx.beginPath();
    ctx.rect(Math.min(a.x,b.x),Math.min(a.y,b.y),Math.abs(b.x-a.x),Math.abs(b.y-a.y));
    ctx.stroke();
  }
}

undefined
class CircleEntity extends Entity {
  constructor(center, radius) { super('CIRCLE'); this.center=center; this.radius=radius; }
  getBounds() { return {min:new Vec2(this.center.x-this.radius,this.center.y-this.radius),max:new Vec2(this.center.x+this.radius,this.center.y+this.radius)}; }
  hitTest(p, tol) { return Math.abs(p.dist(this.center)-this.radius)<tol; }
  draw(ctx, tf) {
    const c=tf.worldToScreen(this.center);
    const r=this.radius*tf.scale;
    ctx.beginPath(); ctx.arc(c.x,c.y,r,0,Math.PI*2); ctx.stroke();
  }
}

undefined
class ArcEntity extends Entity {
  constructor(center, radius, startAngle, endAngle) {
    super('ARC'); this.center=center; this.radius=radius; this.startAngle=startAngle; this.endAngle=endAngle;
  }
  getBounds() {
    return {min:new Vec2(this.center.x-this.radius,this.center.y-this.radius),max:new Vec2(this.center.x+this.radius,this.center.y+this.radius)};
  }
  hitTest(p, tol) {
    const d=p.dist(this.center);
    if(Math.abs(d-this.radius)>tol) return false;
    let a=Math.atan2(p.y-this.center.y,p.x-this.center.x);
    let sa=this.startAngle, ea=this.endAngle;
    if(ea<sa) ea+=Math.PI*2;
    if(a<sa) a+=Math.PI*2;
    return a>=sa && a<=ea;
  }
  draw(ctx, tf) {
    const c=tf.worldToScreen(this.center);
    const r=this.radius*tf.scale;
    ctx.beginPath(); ctx.arc(c.x,c.y,r,-this.endAngle,-this.startAngle); ctx.stroke();
  }
}

undefined
class EllipseEntity extends Entity {
  constructor(center, rx, ry, rotation=0) {
    super('ELLIPSE'); this.center=center; this.rx=rx; this.ry=ry; this.rotation=rotation;
  }
  getBounds() {
    const r=Math.max(this.rx,this.ry);
    return {min:new Vec2(this.center.x-r,this.center.y-r),max:new Vec2(this.center.x+r,this.center.y+r)};
  }
  hitTest(p, tol) {
    const dp=p.sub(this.center).rotate(-this.rotation);
    const v=(dp.x*this.dp_x_norm(this.rx))**2+(dp.y*this.dp_y_norm(this.ry))**2;
    // Approximate: check if point is near the ellipse boundary
    const a=this.rx, b=this.ry;
    const angle=Math.atan2(dp.y/b, dp.x/a);
    const ex=a*Math.cos(angle), ey=b*Math.sin(angle);
    const ep=new Vec2(ex,ey).rotate(this.rotation).add(this.center);
    return p.dist(ep)<tol*2;
  }
  dp_x_norm(a) { return 1/a; }
  dp_y_norm(b) { return 1/b; }
  draw(ctx, tf) {
    const c=tf.worldToScreen(this.center);
    ctx.beginPath();
    ctx.ellipse(c.x,c.y,this.rx*tf.scale,this.ry*tf.scale,this.rotation,0,Math.PI*2);
    ctx.stroke();
  }
}

undefined
class PolygonEntity extends Entity {
  constructor(center, radius, sides) {
    super('POLYGON'); this.center=center; this.radius=radius; this.sides=sides;
  }
  getPoints() {
    const pts=[];
    for(let i=0;i<this.sides;i++) {
      const a=Math.PI*2*i/this.sides - Math.PI/2;
      pts.push(new Vec2(this.center.x+this.radius*Math.cos(a), this.center.y+this.radius*Math.sin(a)));
    }
    return pts;
  }
  getBounds() {
    return {min:new Vec2(this.center.x-this.radius,this.center.y-this.radius),max:new Vec2(this.center.x+this.radius,this.center.y+this.radius)};
  }
  hitTest(p, tol) {
    const pts=this.getPoints();
    for(let i=0;i<pts.length;i++) {
      const a=pts[i],b=pts[(i+1)%pts.length];
      const d=b.sub(a); const l=d.len(); if(l<1e-10) continue;
      const t=Math.max(0,Math.min(1,p.sub(a).dot(d)/(l*l)));
      if(p.dist(a.add(d.mul(t)))<tol) return true;
    }
    return false;
  }
  draw(ctx, tf) {
    const pts=this.getPoints();
    if(pts.length<2) return;
    ctx.beginPath();
    const s=tf.worldToScreen(pts[0]);
    ctx.moveTo(s.x,s.y);
    for(let i=1;i<pts.length;i++) { const p=tf.worldToScreen(pts[i]); ctx.lineTo(p.x,p.y); }
    ctx.closePath(); ctx.stroke();
  }
}

// ---- Spline Entity (simple) ----
class SplineEntity extends Entity {
  constructor(points) { super('SPLINE'); this.points=points||[]; }
  getBounds() {
    if(!this.points.length) return {min:new Vec2(),max:new Vec2()};
    let mnx=Infinity,mny=Infinity,mxx=-Infinity,mxy=-Infinity;
    this.points.forEach(p=>{mnx=Math.min(mnx,p.x);mny=Math.min(mny,p.y);mxx=Math.max(mxx,p.x);mxy=Math.max(mxy,p.y);});
    return {min:new Vec2(mnx,mny),max:new Vec2(mxx,mxy)};
  }
  hitTest(p, tol) {
    for(let i=0;i<this.points.length-1;i++) {
      const a=this.points[i],b=this.points[i+1];
      const d=b.sub(a); const l=d.len(); if(l<1e-10) continue;
      const t=Math.max(0,Math.min(1,p.sub(a).dot(d)/(l*l)));
      if(p.dist(a.add(d.mul(t)))<tol) return true;
    }
    return false;
  }
  draw(ctx, tf) {
    if(this.points.length<2) return;
    ctx.beginPath();
    const s0=tf.worldToScreen(this.points[0]);
    ctx.moveTo(s0.x,s0.y);
    if(this.points.length===2) {
      const s1=tf.worldToScreen(this.points[1]);
      ctx.lineTo(s1.x,s1.y);
    } else {
      for(let i=1;i<this.points.length-1;i++) {
        const cp=tf.worldToScreen(this.points[i]);
        const ep=tf.worldToScreen(this.points[i+1]);
        ctx.quadraticCurveTo(cp.x,cp.y,ep.x,ep.y);
      }
    }
    ctx.stroke();
  }
}

undefined
class TextEntity extends Entity {
  constructor(position, text, height=2.5) {
    super('TEXT'); this.position=position; this.text=text; this.height=height; this.rotation=0;
  }
  getBounds() {
    const w=this.text.length*this.height*0.6;
    return {min:new Vec2(this.position.x,this.position.y),max:new Vec2(this.position.x+w,this.position.y+this.height)};
  }
  hitTest(p, tol) {
    const b=this.getBounds();
    return p.x>=b.min.x-tol && p.x<=b.max.x+tol && p.y>=b.min.y-tol && p.y<=b.max.y+tol;
  }
  draw(ctx, tf) {
    const s=tf.worldToScreen(this.position);
    const fs=this.height*tf.scale;
    ctx.save();
    ctx.translate(s.x,s.y);
    ctx.rotate(-this.rotation);
    ctx.font=`${fs}px Inter, sans-serif`;
    ctx.textBaseline='bottom';
    ctx.fillText(this.text,0,0);
    ctx.restore();
  }
}

undefined
class DimensionEntity extends Entity {
  constructor(type, p1, p2, offset=5) {
    super('DIMENSION'); this.dimType=type; this.p1=p1; this.p2=p2; this.offset=offset;
    this.textHeight=2.5; this.precision=2;
    this.orientation='horizontal';
  }
  getBounds() {
    const mnx=Math.min(this.p1.x,this.p2.x)-this.offset-5;
    const mny=Math.min(this.p1.y,this.p2.y)-this.offset-5;
    const mxx=Math.max(this.p1.x,this.p2.x)+this.offset+5;
    const mxy=Math.max(this.p1.y,this.p2.y)+this.offset+5;
    return {min:new Vec2(mnx,mny),max:new Vec2(mxx,mxy)};
  }
  hitTest(p, tol) {
    const b=this.getBounds();
    return p.x>=b.min.x-tol && p.x<=b.max.x+tol && p.y>=b.min.y-tol && p.y<=b.max.y+tol;
  }
  getMeasurement() {
    if(this.dimType==='linear') {
      return this.orientation === 'vertical' ? Math.abs(this.p1.y - this.p2.y) : Math.abs(this.p1.x - this.p2.x);
    } else if(this.dimType==='aligned') {
      return this.p1.dist(this.p2);
    } else if(this.dimType==='radius') {
      return this.p1.dist(this.p2);
    } else if(this.dimType==='angular') {
      const a1=Math.atan2(this.p1.y, this.p1.x);
      const a2=Math.atan2(this.p2.y, this.p2.x);
      let ang = Math.abs(a2-a1)*180/Math.PI;
      if(ang>180) ang=360-ang;
      return ang;
    }
    return 0;
  }
  draw(ctx, tf) {
    const s1=tf.worldToScreen(this.p1), s2=tf.worldToScreen(this.p2);
    const off=this.offset*tf.scale;
    ctx.save();
    ctx.setLineDash([]);
    
    if(this.dimType==='linear') {
      const isVert = this.orientation === 'vertical';
      const fs = this.annotative ? Math.max(16, this.textHeight * 6) : Math.max(1, this.textHeight * tf.scale);
      const arrowSize = fs * 0.6;
      const gap = fs * 0.4;
      const over = fs * 0.3;
      
      if (isVert) {
        // Vertical dimension (measuring Y distance, dimension line is vertical)
        const x = s1.x + off;
        
        const dir1 = Math.sign(x - s1.x) || 1;
        const startX1 = s1.x + dir1 * Math.min(gap, Math.abs(x - s1.x));
        const endX1 = x + dir1 * over;
        
        const dir2 = Math.sign(x - s2.x) || 1;
        const startX2 = s2.x + dir2 * Math.min(gap, Math.abs(x - s2.x));
        const endX2 = x + dir2 * over;

        ctx.beginPath();
        // Extension lines (Horizontal lines)
        ctx.moveTo(startX1, s1.y); ctx.lineTo(endX1, s1.y);
        ctx.moveTo(startX2, s2.y); ctx.lineTo(endX2, s2.y);
        // Dimension line (Vertical line)
        ctx.moveTo(x, s1.y); ctx.lineTo(x, s2.y);
        ctx.stroke();
        // Arrows
        this.drawArrow(ctx, x, s1.y, s1.y > s2.y ? -Math.PI/2 : Math.PI/2, arrowSize);
        this.drawArrow(ctx, x, s2.y, s2.y > s1.y ? -Math.PI/2 : Math.PI/2, arrowSize);
        // Text
        const meas = Math.abs(this.p1.y - this.p2.y);
        const txt = meas.toFixed(this.precision);
        const mx = x - arrowSize/2, my = (s1.y + s2.y) / 2;
        ctx.font = `${fs}px JetBrains Mono, monospace`;
        ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
        ctx.save();
        ctx.translate(mx, my);
        ctx.rotate(-Math.PI/2);
        ctx.fillText(txt, 0, 0);
        ctx.restore();
      } else {
        // Horizontal dimension (measuring X distance, dimension line is horizontal)
        const y = s1.y - off;
        
        const dir1 = Math.sign(y - s1.y) || 1;
        const startY1 = s1.y + dir1 * Math.min(gap, Math.abs(y - s1.y));
        const endY1 = y + dir1 * over;
        
        const dir2 = Math.sign(y - s2.y) || 1;
        const startY2 = s2.y + dir2 * Math.min(gap, Math.abs(y - s2.y));
        const endY2 = y + dir2 * over;

        ctx.beginPath();
        // Extension lines
        ctx.moveTo(s1.x, startY1); ctx.lineTo(s1.x, endY1);
        ctx.moveTo(s2.x, startY2); ctx.lineTo(s2.x, endY2);
        // Dimension line
        ctx.moveTo(s1.x, y); ctx.lineTo(s2.x, y);
        ctx.stroke();
        // Arrows
        this.drawArrow(ctx, s1.x, y, s1.x > s2.x ? 0 : Math.PI, arrowSize);
        this.drawArrow(ctx, s2.x, y, s2.x > s1.x ? 0 : Math.PI, arrowSize);
        // Text
        const meas = Math.abs(this.p1.x - this.p2.x);
        const txt = meas.toFixed(this.precision);
        const mx = (s1.x + s2.x) / 2, my = y - arrowSize/2;
        ctx.font = `${fs}px JetBrains Mono, monospace`;
        ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
        ctx.fillText(txt, mx, my);
      }
    } else if(this.dimType==='aligned') {
      const fs = this.annotative ? Math.max(14, this.textHeight * 5) : Math.max(12, this.textHeight * tf.scale);
      const arrowSize = fs * 0.6;
      const gap = fs * 0.4;
      const over = fs * 0.3;
      const dx=s2.x-s1.x, dy=s2.y-s1.y;
      const l=Math.sqrt(dx*dx+dy*dy);
      const nx=-dy/l*off, ny=dx/l*off;
      
      const offLen = Math.abs(off);
      const g = Math.min(gap, offLen);
      const gRat = offLen === 0 ? 0 : g / offLen;
      const oRat = offLen === 0 ? 0 : over / offLen;

      const startNx = nx * gRat;
      const startNy = ny * gRat;
      const endNx = nx + nx * oRat;
      const endNy = ny + ny * oRat;
      
      ctx.beginPath();
      // Extension lines
      ctx.moveTo(s1.x+startNx, s1.y+startNy); ctx.lineTo(s1.x+endNx, s1.y+endNy);
      ctx.moveTo(s2.x+startNx, s2.y+startNy); ctx.lineTo(s2.x+endNx, s2.y+endNy);
      // Dimension line
      ctx.moveTo(s1.x+nx, s1.y+ny); ctx.lineTo(s2.x+nx, s2.y+ny);
      ctx.stroke();
      this.drawArrow(ctx, s1.x+nx, s1.y+ny, Math.atan2(dy, dx) + Math.PI, arrowSize);
      this.drawArrow(ctx, s2.x+nx, s2.y+ny, Math.atan2(dy, dx), arrowSize);
      const meas=this.getMeasurement();
      const txt=meas.toFixed(this.precision);
      const mx=(s1.x+s2.x)/2+nx, my=(s1.y+s2.y)/2+ny;
      ctx.font=`${fs}px JetBrains Mono, monospace`;
      ctx.textAlign='center'; ctx.textBaseline='middle';
      ctx.save();
      ctx.translate(mx,my);
      let ang=Math.atan2(dy,dx);
      if(ang>Math.PI/2||ang<-Math.PI/2) ang+=Math.PI;
      ctx.rotate(ang);
      ctx.fillText(txt,0,-arrowSize);
      ctx.restore();
    } else if(this.dimType==='radius') {
      const fs = this.annotative ? Math.max(14, this.textHeight * 5) : Math.max(12, this.textHeight * tf.scale);
      const arrowSize = fs * 0.6;
      const center=this.p1;
      const sc=tf.worldToScreen(center);
      ctx.beginPath();
      ctx.moveTo(sc.x,sc.y); ctx.lineTo(s2.x,s2.y);
      ctx.stroke();
      const meas=this.getMeasurement();
      const txt='R'+meas.toFixed(this.precision);
      const dx=s2.x-sc.x, dy=s2.y-sc.y;
      const ang=Math.atan2(dy,dx);
      this.drawArrow(ctx,s2.x,s2.y,ang,arrowSize);
      ctx.font=`${fs}px JetBrains Mono, monospace`;
      ctx.textAlign='left'; ctx.textBaseline='middle';
      ctx.fillText(txt,s2.x+arrowSize,s2.y);
    } else if(this.dimType==='angular') {
      const fs = this.annotative ? Math.max(14, this.textHeight * 5) : Math.max(12, this.textHeight * tf.scale);
      const arrowSize = fs * 0.6;
      const sc=tf.worldToScreen(this.p1);
      const r=this.offset*tf.scale;
      const a1=Math.atan2(this.p1.y, this.p1.x);
      const a2=Math.atan2(this.p2.y, this.p2.x);
      ctx.beginPath();
      ctx.arc(sc.x,sc.y,r,0,Math.PI*2);
      ctx.stroke();
      const meas=this.getMeasurement();
      const txt=meas.toFixed(this.precision)+'°';
      const ma=(a1+a2)/2;
      ctx.font=`${fs}px JetBrains Mono, monospace`;
      ctx.textAlign='center'; ctx.textBaseline='middle';
      ctx.fillText(txt,sc.x+r*1.3*Math.cos(-ma),sc.y+r*1.3*Math.sin(-ma));
    }
    ctx.restore();
  }
  drawArrow(ctx,x,y,angle,size=6) {
    ctx.beginPath();
    ctx.moveTo(x,y);
    ctx.lineTo(x+size*Math.cos(angle+0.3),y+size*Math.sin(angle+0.3));
    ctx.moveTo(x,y);
    ctx.lineTo(x+size*Math.cos(angle-0.3),y+size*Math.sin(angle-0.3));
    ctx.stroke();
  }}

undefined
class LeaderEntity extends Entity {
  constructor(points, text='') { super('LEADER'); this.points=points; this.text=text; this.textHeight=2.5; }
  getBounds() {
    if(!this.points.length) return {min:new Vec2(),max:new Vec2()};
    let mnx=Infinity,mny=Infinity,mxx=-Infinity,mxy=-Infinity;
    this.points.forEach(p=>{mnx=Math.min(mnx,p.x);mny=Math.min(mny,p.y);mxx=Math.max(mxx,p.x);mxy=Math.max(mxy,p.y);});
    if(this.text) mxx=Math.max(mxx,mnx+this.text.length*this.textHeight*0.6+10);
    return {min:new Vec2(mnx-5,mny-5),max:new Vec2(mxx+5,mxy+5)};
  }
  hitTest(p, tol) {
    for(let i=0;i<this.points.length-1;i++) {
      const a=this.points[i],b=this.points[i+1];
      const d=b.sub(a); const l=d.len(); if(l<1e-10) continue;
      const t=Math.max(0,Math.min(1,p.sub(a).dot(d)/(l*l)));
      if(p.dist(a.add(d.mul(t)))<tol) return true;
    }
    return false;
  }
  draw(ctx, tf) {
    if(this.points.length<2) return;
    ctx.beginPath();
    const s0=tf.worldToScreen(this.points[0]);
    ctx.moveTo(s0.x,s0.y);
    for(let i=1;i<this.points.length;i++) { const s=tf.worldToScreen(this.points[i]); ctx.lineTo(s.x,s.y); }
    ctx.stroke();
    // Arrow at start
    const d=this.points[1].sub(this.points[0]).normalize();
    const as=s0;
    ctx.beginPath();
    ctx.moveTo(as.x,as.y);
    const perp=new Vec2(-d.y,d.x);
    ctx.lineTo(as.x+d.x*8+perp.x*3,as.y+d.y*8+perp.y*3);
    ctx.moveTo(as.x,as.y);
    ctx.lineTo(as.x+d.x*8-perp.x*3,as.y+d.y*8-perp.y*3);
    ctx.stroke();
    // Text
    if(this.text) {
      const lp=tf.worldToScreen(this.points[this.points.length-1]);
      const fs=this.textHeight*tf.scale;
      ctx.font=`${Math.max(8,fs)}px Inter, sans-serif`;
      ctx.textBaseline='bottom';
      ctx.fillText(this.text,lp.x+4,lp.y-2);
    }
  }
}

undefined
class TagEntity extends Entity {
  constructor(position, label, radius=3) {
    super('TAG'); this.position=position; this.label=label; this.radius=radius;
  }
  getBounds() {
    return {min:new Vec2(this.position.x-this.radius,this.position.y-this.radius),max:new Vec2(this.position.x+this.radius,this.position.y+this.radius)};
  }
  hitTest(p, tol) { return p.dist(this.position)<=this.radius+tol; }
  draw(ctx, tf) {
    const s=tf.worldToScreen(this.position);
    const r=this.radius*tf.scale;
    ctx.beginPath(); ctx.arc(s.x,s.y,r,0,Math.PI*2); ctx.stroke();
    const fs=r*0.8;
    ctx.font=`bold ${Math.max(8,fs)}px Inter, sans-serif`;
    ctx.textAlign='center'; ctx.textBaseline='middle';
    ctx.fillText(this.label,s.x,s.y);
  }
}

undefined
class ViewportEntity extends Entity {
  constructor(p1, p2, center, scale) {
    super('VIEWPORT'); this.p1=p1; this.p2=p2; this.viewCenter=center; this.viewScale=scale;
  }
  getBounds() { return {min:new Vec2(Math.min(this.p1.x,this.p2.x),Math.min(this.p1.y,this.p2.y)),max:new Vec2(Math.max(this.p1.x,this.p2.x),Math.max(this.p1.y,this.p2.y))}; }
  hitTest(p, tol) {
    const b=this.getBounds();
    const inside = p.x>=b.min.x && p.x<=b.max.x && p.y>=b.min.y && p.y<=b.max.y;
    const edge = Math.min(Math.abs(p.x-b.min.x),Math.abs(p.x-b.max.x),Math.abs(p.y-b.min.y),Math.abs(p.y-b.max.y));
    return edge < tol || (inside && edge < tol*5);
  }
  draw(ctx, tf) {
    const a=tf.worldToScreen(this.p1), b=tf.worldToScreen(this.p2);
    ctx.save();
    ctx.setLineDash([6,3]);
    ctx.beginPath();
    ctx.rect(Math.min(a.x,b.x),Math.min(a.y,b.y),Math.abs(b.x-a.x),Math.abs(b.y-a.y));
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }
}

undefined
class Layer {
  constructor(name, color='#ffffff') {
    this.name=name; this.color=color; this.visible=true; this.locked=false;
    this.linetype='continuous'; this.lineweight=1;
  }
}

// ---- Transform (pan/zoom) ----
class Transform {
  constructor() { this.offsetX=0; this.offsetY=0; this.scale=10; }
  worldToScreen(p) { return new Vec2(p.x*this.scale+this.offsetX, -p.y*this.scale+this.offsetY); }
  screenToWorld(p) { return new Vec2((p.x-this.offsetX)/this.scale, -(p.y-this.offsetY)/this.scale); }
  zoom(factor, center) {
    const wp=this.screenToWorld(center);
    this.scale*=factor;
    this.scale=Math.max(0.000001,Math.min(10000000,this.scale));
    this.offsetX=center.x-wp.x*this.scale;
    this.offsetY=center.y+wp.y*this.scale;
  }
  pan(dx, dy) { this.offsetX+=dx; this.offsetY+=dy; }
}

undefined
class DXFHandler {
  static parse(text) {
    const lines=text.split(/\r?\n/);
    const entities=[];
    let i=0;
    const layers=new Map();
    layers.set('0', new Layer('0','#ffffff'));
    
    while(i<lines.length) {
      const code=parseInt(lines[i]);
      const val=lines[i+1]?.trim()||'';
      
      if(code===0 && val==='SECTION') {
        i+=2;
        const secCode=parseInt(lines[i]);
        const secVal=lines[i+1]?.trim()||'';
        if(secCode===2 && secVal==='ENTITIES') {
          i+=2;
          while(i<lines.length) {
            const ec=parseInt(lines[i]);
            const ev=lines[i+1]?.trim()||'';
            if(ec===0 && ev==='ENDSEC') break;
            if(ec===0) {
              const result=DXFHandler.parseEntity(lines, i, ev);
              if(result.entity) entities.push(result.entity);
              i=result.next;
              continue;
            }
            i+=2;
          }
        } else if(secCode===2 && secVal==='TABLE') {
          // Parse layers from TABLE section
          i+=2;
          while(i<lines.length) {
            const tc=parseInt(lines[i]);
            const tv=lines[i+1]?.trim()||'';
            if(tc===0 && tv==='ENDTAB') break;
            if(tc===0 && tv==='LAYER') {
              i+=2;
              let lname='0',lcolor='#ffffff';
              while(i<lines.length) {
                const lc=parseInt(lines[i]);
                const lv=lines[i+1]?.trim()||'';
                if(lc===0) break;
                if(lc===2) lname=lv;
                if(lc===62) lcolor=DXFHandler.aciToHex(parseInt(lv));
                i+=2;
              }
              if(!layers.has(lname)) layers.set(lname, new Layer(lname,lcolor));
              continue;
            }
            i+=2;
          }
        } else {
          // Skip to ENDSEC
          while(i<lines.length) {
            if(parseInt(lines[i])===0 && lines[i+1]?.trim()==='ENDSEC') { i+=2; break; }
            i+=2;
          }
          continue;
        }
      }
      i+=2;
    }
    return {entities, layers};
  }
  
  static parseEntity(lines, start, type) {
    let i=start+2;
    const props={};
    while(i<lines.length) {
      const c=parseInt(lines[i]);
      const v=lines[i+1]?.trim()||'';
      if(c===0) return {entity:null, next:i};
      props[c]=v;
      i+=2;
    }
    
    let entity=null;
    const getPt=(prefix) => {
      const x=parseFloat(props[prefix==='10'?'10':prefix])||0;
      const y=parseFloat(props[prefix==='20'?'20':(parseInt(prefix)+10).toString()])||0;
      return new Vec2(x,y);
    };
    
    switch(type) {
      case 'LINE': {
        const p1=new Vec2(parseFloat(props[10])||0, parseFloat(props[20])||0);
        const p2=new Vec2(parseFloat(props[11])||0, parseFloat(props[21])||0);
        entity=new LineEntity(p1,p2);
        break;
      }
      case 'CIRCLE': {
        const c=new Vec2(parseFloat(props[10])||0, parseFloat(props[20])||0);
        const r=parseFloat(props[40])||1;
        entity=new CircleEntity(c,r);
        break;
      }
      case 'ARC': {
        const c=new Vec2(parseFloat(props[10])||0, parseFloat(props[20])||0);
        const r=parseFloat(props[40])||1;
        const sa=(parseFloat(props[50])||0)*Math.PI/180;
        const ea=(parseFloat(props[51])||360)*Math.PI/180;
        entity=new ArcEntity(c,r,sa,ea);
        break;
      }
      case 'LWPOLYLINE':
      case 'POLYLINE': {
        const pts=[];
        let j=start+2;
        let closed=false;
        if(props[70] && (parseInt(props[70])&1)) closed=true;
        while(j<lines.length) {
          const jc=parseInt(lines[j]);
          const jv=lines[j+1]?.trim()||'';
          if(jc===0) break;
          if(jc===10) {
            const x=parseFloat(jv)||0;
            const yc=parseInt(lines[j+2]);
            const yv=lines[j+3]?.trim()||'0';
            pts.push(new Vec2(x,parseFloat(yv)||0));
          }
          j+=2;
        }
        entity=new PolylineEntity(pts);
        entity.closed=closed;
        return {entity, next:j};
      }
      case 'ELLIPSE': {
        const c=new Vec2(parseFloat(props[10])||0, parseFloat(props[20])||0);
        const ex=parseFloat(props[11])||1;
        const ey=parseFloat(props[21])||0;
        const ratio=parseFloat(props[40])||0.5;
        const rx=Math.sqrt(ex*ex+ey*ey);
        const ry=rx*ratio;
        const rot=Math.atan2(ey,ex);
        entity=new EllipseEntity(c,rx,ry,rot);
        break;
      }
      case 'TEXT':
      case 'MTEXT': {
        const p=new Vec2(parseFloat(props[10])||0, parseFloat(props[20])||0);
        const h=parseFloat(props[40])||2.5;
        const t=props[1]||'';
        entity=new TextEntity(p,t,h);
        break;
      }
      case 'DIMENSION': {
        const p1=new Vec2(parseFloat(props[10])||0, parseFloat(props[20])||0);
        const p2=new Vec2(parseFloat(props[11])||0, parseFloat(props[21])||0);
        entity=new DimensionEntity('aligned',p1,p2);
        break;
      }
    }
    
    if(entity) {
      if(props[8]) entity.layer=props[8];
      if(props[62]) entity.color=DXFHandler.aciToHex(parseInt(props[62]));
      if(props[6]) entity.linetype=props[6];
    }
    return {entity, next:i};
  }
  
  static aciToHex(aci) {
    const colors={1:'#ff0000',2:'#ffff00',3:'#00ff00',4:'#00ffff',5:'#0000ff',6:'#ff00ff',7:'#ffffff',
      8:'#808080',9:'#c0c0c0',10:'#ff0000',30:'#ff7f00',40:'#ffbf00',50:'#bfff00',60:'#7fff00',
      70:'#00ff00',150:'#00ff7f',160:'#00ffbf',170:'#00bfff',180:'#007fff',190:'#0000ff',
      200:'#7f00ff',210:'#bf00ff',220:'#ff00ff',230:'#ff007f',240:'#ff003f'};
    return colors[aci]||'#ffffff';
  }
  
  static hexToACI(hex) {
    const map={'#ff0000':1,'#ffff00':2,'#00ff00':3,'#00ffff':4,'#0000ff':5,'#ff00ff':6,'#ffffff':7};
    return map[hex.toLowerCase()]||7;
  }
  
  static write(entities, layers) {
    let dxf='';
    const nl='\r\n';
    const sec=(s)=>{dxf+=`  0${nl}SECTION${nl}  2${nl}${s}${nl}`;};
    const endsec=()=>{dxf+=`  0${nl}ENDSEC${nl}`;};
    const pair=(c,v)=>{dxf+=`${String(c).padStart(3)} ${v}${nl}`;};
    
    // HEADER
    sec('HEADER');
    pair(9,'$ACADVER'); pair(1,'AC1027');
    pair(9,'$INSBASE'); pair(10,'0'); pair(20,'0'); pair(30,'0');
    endsec();
    
    // TABLES
    sec('TABLES');
    pair(0,'TABLE'); pair(2,'LAYER'); pair(70,'127');
    layers.forEach((l,name)=>{
      pair(0,'LAYER');
      pair(2,name);
      pair(70,'0');
      pair(62,DXFHandler.hexToACI(l.color));
      pair(6,l.linetype||'CONTINUOUS');
    });
    pair(0,'ENDTAB');
    endsec();
    
    // ENTITIES
    sec('ENTITIES');
    entities.forEach(e=>{
      switch(e.type) {
        case 'LINE':
          pair(0,'LINE');
          pair(8,e.layer);
          pair(62,DXFHandler.hexToACI(e.color));
          pair(10,e.p1.x.toFixed(6)); pair(20,e.p1.y.toFixed(6)); pair(30,'0');
          pair(11,e.p2.x.toFixed(6)); pair(21,e.p2.y.toFixed(6)); pair(31,'0');
          break;
        case 'POLYLINE':
        case 'LWPOLYLINE':
          pair(0,'LWPOLYLINE');
          pair(8,e.layer);
          pair(62,DXFHandler.hexToACI(e.color));
          pair(90,e.points.length);
          pair(70,e.closed?'1':'0');
          e.points.forEach(p=>{pair(10,p.x.toFixed(6)); pair(20,p.y.toFixed(6));});
          break;
        case 'RECTANGLE':
          // Write as LWPOLYLINE
          pair(0,'LWPOLYLINE');
          pair(8,e.layer);
          pair(62,DXFHandler.hexToACI(e.color));
          pair(90,'4'); pair(70,'1');
          pair(10,e.p1.x.toFixed(6)); pair(20,e.p1.y.toFixed(6));
          pair(10,e.p2.x.toFixed(6)); pair(20,e.p1.y.toFixed(6));
          pair(10,e.p2.x.toFixed(6)); pair(20,e.p2.y.toFixed(6));
          pair(10,e.p1.x.toFixed(6)); pair(20,e.p2.y.toFixed(6));
          break;
        case 'CIRCLE':
          pair(0,'CIRCLE');
          pair(8,e.layer);
          pair(62,DXFHandler.hexToACI(e.color));
          pair(10,e.center.x.toFixed(6)); pair(20,e.center.y.toFixed(6)); pair(30,'0');
          pair(40,e.radius.toFixed(6));
          break;
        case 'ARC':
          pair(0,'ARC');
          pair(8,e.layer);
          pair(62,DXFHandler.hexToACI(e.color));
          pair(10,e.center.x.toFixed(6)); pair(20,e.center.y.toFixed(6)); pair(30,'0');
          pair(40,e.radius.toFixed(6));
          pair(50,(e.startAngle*180/Math.PI).toFixed(6));
          pair(51,(e.endAngle*180/Math.PI).toFixed(6));
          break;
        case 'ELLIPSE': {
          const ex=e.rx*Math.cos(e.rotation);
          const ey=e.rx*Math.sin(e.rotation);
          const ratio=e.ry/e.rx;
          pair(0,'ELLIPSE');
          pair(8,e.layer);
          pair(62,DXFHandler.hexToACI(e.color));
          pair(10,e.center.x.toFixed(6)); pair(20,e.center.y.toFixed(6)); pair(30,'0');
          pair(11,ex.toFixed(6)); pair(21,ey.toFixed(6)); pair(31,'0');
          pair(40,ratio.toFixed(6));
          pair(41,'0'); pair(42,(Math.PI*2).toFixed(6));
          break;
        }
        case 'POLYGON': {
          const pts=e.getPoints();
          pair(0,'LWPOLYLINE');
          pair(8,e.layer);
          pair(62,DXFHandler.hexToACI(e.color));
          pair(90,pts.length); pair(70,'1');
          pts.forEach(p=>{pair(10,p.x.toFixed(6)); pair(20,p.y.toFixed(6));});
          break;
        }
        case 'TEXT':
          pair(0,'TEXT');
          pair(8,e.layer);
          pair(62,DXFHandler.hexToACI(e.color));
          pair(10,e.position.x.toFixed(6)); pair(20,e.position.y.toFixed(6)); pair(30,'0');
          pair(40,e.height.toFixed(6));
          pair(1,e.text);
          break;
        case 'DIMENSION':
          pair(0,'DIMENSION');
          pair(8,e.layer);
          pair(10,e.p1.x.toFixed(6)); pair(20,e.p1.y.toFixed(6)); pair(30,'0');
          pair(11,e.p2.x.toFixed(6)); pair(21,e.p2.y.toFixed(6)); pair(31,'0');
          pair(70,'1');
          break;
      }
    });
    endsec();
    
    // EOF
    pair(0,'EOF');
    return dxf;
  }
}

// ---- Undo/Redo Manager ----
class UndoManager {
  constructor(maxSize=100) { this.undoStack=[]; this.redoStack=[]; this.maxSize=maxSize; }
  push(action) {
    this.undoStack.push(action);
    if(this.undoStack.length>this.maxSize) this.undoStack.shift();
    this.redoStack=[];
  }
  undo() {
    if(!this.undoStack.length) return null;
    const a=this.undoStack.pop();
    this.redoStack.push(a);
    return a;
  }
  redo() {
    if(!this.redoStack.length) return null;
    const a=this.redoStack.pop();
    this.undoStack.push(a);
    return a;
  }
  canUndo() { return this.undoStack.length>0; }
  canRedo() { return this.redoStack.length>0; }
}

undefined
class SnapSystem {
  constructor() {
    this.enabled=true;
    this.endpoint=true; this.midpoint=true; this.center=true; this.intersection=true;
    this.nearest=true; this.perpendicular=true;
    this.tangent=true;
    this.grid=false;
    this.activePolarRef=null;
    this.tolerance=8;
  }
  _nearestOnSegment(p1, p2, nearPoint) {
    const dx=p2.x-p1.x, dy=p2.y-p1.y;
    const l2=dx*dx+dy*dy;
    if(l2<1e-10) return p1;
    let t=((nearPoint.x-p1.x)*dx+(nearPoint.y-p1.y)*dy)/l2;
    t=Math.max(0,Math.min(1,t));
    return new Vec2(p1.x+t*dx, p1.y+t*dy);
  }
  _perpendicularOnLine(p1, p2, refPt) {
    const dx=p2.x-p1.x, dy=p2.y-p1.y;
    const l2=dx*dx+dy*dy;
    if(l2<1e-10) return p1;
    const t=((refPt.x-p1.x)*dx+(refPt.y-p1.y)*dy)/l2;
    return new Vec2(p1.x+t*dx, p1.y+t*dy);
  }
  findSnap(worldPos, entities, transform, refPt=null) {
    if(!this.enabled) return null;
    let best=null, bestDist=this.tolerance/transform.scale;
    const maxDist = bestDist;
    let bestPriority = 99;

    const priority = {
      'intersection': 1,
      'endpoint': 2,
      'midpoint': 3,
      'center': 4,
      'perpendicular': 5,
      'tangent': 6,
      'quadrant': 7,
      'nearest': 8
    };

    const allSnaps = [];
    entities.forEach(e=>{
      if(!e.visible) return;
      const snaps=this.getEntitySnaps(e, worldPos, refPt);
      snaps.forEach(s => allSnaps.push(s));
    });

    if (this.intersection) {
      const nearEnts = entities.filter(e => {
        if (!e.visible) return false;
        const b = e.getBounds ? e.getBounds() : null;
        if (!b) return false;
        return (worldPos.x >= b.min.x - maxDist && worldPos.x <= b.max.x + maxDist &&
                worldPos.y >= b.min.y - maxDist && worldPos.y <= b.max.y + maxDist);
      });

      for (let i=0; i<nearEnts.length; i++) {
        for (let j=i+1; j<nearEnts.length; j++) {
          const ints = this._getIntersections(nearEnts[i], nearEnts[j]);
          ints.forEach(pt => allSnaps.push({ point: pt, type: 'intersection' }));
        }
      }
    }

    allSnaps.forEach(s => {
      const d = worldPos.dist(s.point);
      if (d <= maxDist) {
        const p = priority[s.type] || 99;
        if (p < bestPriority) {
          bestPriority = p;
          bestDist = d;
          best = s;
        } else if (p === bestPriority && d < bestDist) {
          bestDist = d;
          best = s;
        }
      }
    });

    return best;
  }

  _getIntersections(e1, e2) {
    const pts1 = this._getSegments(e1);
    const pts2 = this._getSegments(e2);
    const ints = [];
    pts1.forEach(s1 => {
      pts2.forEach(s2 => {
        const int = this._lineIntersect(s1[0], s1[1], s2[0], s2[1]);
        if (int) ints.push(int);
      });
    });
    return ints;
  }

  _getSegments(e) {
    if (e.type === 'LINE') return [[e.p1, e.p2]];
    if (e.type === 'POLYLINE' || e.type === 'POLYGON') {
      const segs = [];
      const pts = e.type === 'POLYLINE' ? e.points : e.getPoints();
      const count = (e.type === 'POLYLINE' && !e.closed) ? pts.length - 1 : pts.length;
      for(let i=0; i<count; i++) segs.push([pts[i], pts[(i+1)%pts.length]]);
      return segs;
    }
    if (e.type === 'RECTANGLE') {
      return [
        [e.p1, new Vec2(e.p2.x, e.p1.y)],
        [new Vec2(e.p2.x, e.p1.y), e.p2],
        [e.p2, new Vec2(e.p1.x, e.p2.y)],
        [new Vec2(e.p1.x, e.p2.y), e.p1]
      ];
    }
    if (e.type === 'CIRCLE' || e.type === 'ARC') {
      const segs = [];
      const steps = 72; // 5 degrees precision
      let start = 0, end = Math.PI*2;
      if (e.type === 'ARC') {
        start = e.startAngle;
        end = e.endAngle;
        if (end < start) end += Math.PI*2;
      }
      const step = (end - start) / steps;
      let lastPt = new Vec2(e.center.x + e.radius*Math.cos(start), e.center.y + e.radius*Math.sin(start));
      for(let i=1; i<=steps; i++) {
        const ang = start + i*step;
        const pt = new Vec2(e.center.x + e.radius*Math.cos(ang), e.center.y + e.radius*Math.sin(ang));
        segs.push([lastPt, pt]);
        lastPt = pt;
      }
      return segs;
    }
    if (e.type === 'XLINE') {
      return [[e.basePoint.sub(e.direction.mul(100000)), e.basePoint.add(e.direction.mul(100000))]];
    }
    return [];
  }

  _lineIntersect(p1, p2, p3, p4) {
    const denom = (p4.y - p3.y)*(p2.x - p1.x) - (p4.x - p3.x)*(p2.y - p1.y);
    if (denom === 0) return null;
    const ua = ((p4.x - p3.x)*(p1.y - p3.y) - (p4.y - p3.y)*(p1.x - p3.x)) / denom;
    const ub = ((p2.x - p1.x)*(p1.y - p3.y) - (p2.y - p1.y)*(p1.x - p3.x)) / denom;
    if (ua >= 0 && ua <= 1 && ub >= 0 && ub <= 1) {
      return new Vec2(p1.x + ua*(p2.x - p1.x), p1.y + ua*(p2.y - p1.y));
    }
    return null;
  }
  getEntitySnaps(entity, nearPoint, refPt=null) {
    const snaps=[];
    switch(entity.type) {
      case 'LINE':
        if(this.endpoint) { snaps.push({point:entity.p1,type:'endpoint'},{point:entity.p2,type:'endpoint'}); }
        if(this.midpoint) { snaps.push({point:entity.p1.midpoint(entity.p2),type:'midpoint'}); }
        if(this.nearest) { snaps.push({point:this._nearestOnSegment(entity.p1,entity.p2,nearPoint),type:'nearest'}); }
        if(this.perpendicular && refPt) { snaps.push({point:this._perpendicularOnLine(entity.p1,entity.p2,refPt),type:'perpendicular'}); }
        break;
      case 'POLYLINE':
        if(this.endpoint) entity.points.forEach(p=>snaps.push({point:p,type:'endpoint'}));
        if(this.midpoint) {
          for(let i=0;i<entity.points.length-1;i++) snaps.push({point:entity.points[i].midpoint(entity.points[i+1]),type:'midpoint'});
        }
        if(this.nearest) {
          let bestPt=null, bestD=Infinity;
          const pts=entity.points, closed=entity.closed;
          const count=closed?pts.length:pts.length-1;
          for(let i=0;i<count;i++){const p=this._nearestOnSegment(pts[i],pts[(i+1)%pts.length],nearPoint);const d=nearPoint.dist(p);if(d<bestD){bestD=d;bestPt=p;}}
          if(bestPt) snaps.push({point:bestPt,type:'nearest'});
        }
        if(this.perpendicular && refPt) {
          let bestPt=null, bestD=Infinity;
          const pts=entity.points, closed=entity.closed;
          const count=closed?pts.length:pts.length-1;
          for(let i=0;i<count;i++){const p=this._perpendicularOnLine(pts[i],pts[(i+1)%pts.length],refPt);const d=nearPoint.dist(p);if(d<bestD){bestD=d;bestPt=p;}}
          if(bestPt) snaps.push({point:bestPt,type:'perpendicular'});
        }
        break;
      case 'RECTANGLE': {
        const pts=[entity.p1,new Vec2(entity.p2.x,entity.p1.y),entity.p2,new Vec2(entity.p1.x,entity.p2.y)];
        if(this.endpoint) pts.forEach(p=>snaps.push({point:p,type:'endpoint'}));
        if(this.midpoint) { for(let i=0;i<4;i++) snaps.push({point:pts[i].midpoint(pts[(i+1)%4]),type:'midpoint'}); }
        if(this.nearest) {
          let bestPt=null, bestD=Infinity;
          for(let i=0;i<4;i++){const p=this._nearestOnSegment(pts[i],pts[(i+1)%4],nearPoint);const d=nearPoint.dist(p);if(d<bestD){bestD=d;bestPt=p;}}
          if(bestPt) snaps.push({point:bestPt,type:'nearest'});
        }
        if(this.perpendicular && refPt) {
          let bestPt=null, bestD=Infinity;
          for(let i=0;i<4;i++){const p=this._perpendicularOnLine(pts[i],pts[(i+1)%4],refPt);const d=nearPoint.dist(p);if(d<bestD){bestD=d;bestPt=p;}}
          if(bestPt) snaps.push({point:bestPt,type:'perpendicular'});
        }
        break;
      }
      case 'CIRCLE':
        if(this.center) snaps.push({point:entity.center,type:'center'});
        if(this.endpoint) {
          [0,Math.PI/2,Math.PI,Math.PI*1.5].forEach(a=>{
            snaps.push({point:new Vec2(entity.center.x+entity.radius*Math.cos(a),entity.center.y+entity.radius*Math.sin(a)),type:'quadrant'});
          });
        }
        if(this.nearest) {
          const dir=nearPoint.sub(entity.center); const l=dir.len();
          if(l>1e-10) snaps.push({point:entity.center.add(dir.mul(entity.radius/l)),type:'nearest'});
        }
        if(this.perpendicular && refPt) {
          const dir=refPt.sub(entity.center); const l=dir.len();
          if(l>1e-10) {
            snaps.push({point:entity.center.add(dir.mul(entity.radius/l)),type:'perpendicular'});
            snaps.push({point:entity.center.sub(dir.mul(entity.radius/l)),type:'perpendicular'});
          }
        }
        if(this.tangent && refPt) {
          const dist=refPt.dist(entity.center);
          if(dist>entity.radius+1e-10) {
            const angle=Math.atan2(entity.center.y-refPt.y,entity.center.x-refPt.x);
            const halfAngle=Math.asin(entity.radius/dist);
            [-1,1].forEach(sign=>{
              const ta=angle+sign*(Math.PI/2-halfAngle)+Math.PI;
              snaps.push({point:new Vec2(entity.center.x+entity.radius*Math.cos(ta),entity.center.y+entity.radius*Math.sin(ta)),type:'tangent'});
            });
          }
        }
        break;
      case 'ARC':
        if(this.center) snaps.push({point:entity.center,type:'center'});
        if(this.endpoint) {
          snaps.push({point:new Vec2(entity.center.x+entity.radius*Math.cos(entity.startAngle),entity.center.y+entity.radius*Math.sin(entity.startAngle)),type:'endpoint'});
          snaps.push({point:new Vec2(entity.center.x+entity.radius*Math.cos(entity.endAngle),entity.center.y+entity.radius*Math.sin(entity.endAngle)),type:'endpoint'});
        }
        if(this.nearest) {
          const dir=nearPoint.sub(entity.center);
          let ang=Math.atan2(dir.y,dir.x);
          let s=entity.startAngle, end=entity.endAngle;
          if(end<s) end+=Math.PI*2;
          let norm=ang; if(norm<s) norm+=Math.PI*2;
          if(norm>end){const dS=Math.abs(norm-s),dE=Math.abs(norm-end);norm=dS<dE?s:end;}
          snaps.push({point:new Vec2(entity.center.x+entity.radius*Math.cos(norm),entity.center.y+entity.radius*Math.sin(norm)),type:'nearest'});
        }
        if(this.perpendicular && refPt) {
          const dir=refPt.sub(entity.center); const l=dir.len();
          if(l>1e-10) {
            const ang1=Math.atan2(dir.y,dir.x), ang2=ang1+Math.PI;
            [ang1,ang2].forEach(ang=>{
              let s=entity.startAngle, end=entity.endAngle; if(end<s) end+=Math.PI*2;
              let norm=ang; while(norm<s) norm+=Math.PI*2;
              if(norm<=end) snaps.push({point:new Vec2(entity.center.x+entity.radius*Math.cos(ang),entity.center.y+entity.radius*Math.sin(ang)),type:'perpendicular'});
            });
          }
        }
        if(this.tangent && refPt) {
          const dist=refPt.dist(entity.center);
          if(dist>entity.radius+1e-10) {
            const angle=Math.atan2(entity.center.y-refPt.y,entity.center.x-refPt.x);
            const halfAngle=Math.asin(entity.radius/dist);
            [-1,1].forEach(sign=>{
              const tPtAng=angle+sign*(Math.PI/2-halfAngle)+Math.PI;
              let s=entity.startAngle, end=entity.endAngle; if(end<s) end+=Math.PI*2;
              let norm=tPtAng; if(norm<s) norm+=Math.PI*2;
              if(norm<=end) snaps.push({point:new Vec2(entity.center.x+entity.radius*Math.cos(tPtAng),entity.center.y+entity.radius*Math.sin(tPtAng)),type:'tangent'});
            });
          }
        }
        break;
      case 'ELLIPSE':
        if(this.center) snaps.push({point:entity.center,type:'center'});
        break;
      case 'POLYGON':
        if(this.center) snaps.push({point:entity.center,type:'center'});
        if(this.endpoint) entity.getPoints().forEach(p=>snaps.push({point:p,type:'endpoint'}));
        if(this.nearest) {
          const polyPts=entity.getPoints(); let bestPt=null, bestD=Infinity;
          for(let i=0;i<polyPts.length;i++){const p=this._nearestOnSegment(polyPts[i],polyPts[(i+1)%polyPts.length],nearPoint);const d=nearPoint.dist(p);if(d<bestD){bestD=d;bestPt=p;}}
          if(bestPt) snaps.push({point:bestPt,type:'nearest'});
        }
        if(this.perpendicular && refPt) {
          const polyPts=entity.getPoints(); let bestPt=null, bestD=Infinity;
          for(let i=0;i<polyPts.length;i++){const p=this._perpendicularOnLine(polyPts[i],polyPts[(i+1)%polyPts.length],refPt);const d=nearPoint.dist(p);if(d<bestD){bestD=d;bestPt=p;}}
          if(bestPt) snaps.push({point:bestPt,type:'perpendicular'});
        }
        break;
      case 'TEXT':
        if(this.endpoint) snaps.push({point:entity.position,type:'endpoint'});
        break;
      case 'DIMENSION': {
        if (entity.dimType === 'aligned') {
          const dx=entity.p2.x-entity.p1.x, dy=entity.p2.y-entity.p1.y;
          const l=Math.sqrt(dx*dx+dy*dy);
          if(l>0) {
            const nx=-dy/l*entity.offset, ny=dx/l*entity.offset;
            const lp1=new Vec2(entity.p1.x+nx,entity.p1.y+ny), lp2=new Vec2(entity.p2.x+nx,entity.p2.y+ny);
            if(this.endpoint){snaps.push({point:entity.p1,type:'endpoint'},{point:entity.p2,type:'endpoint'},{point:lp1,type:'endpoint'},{point:lp2,type:'endpoint'});}
            if(this.midpoint) snaps.push({point:lp1.midpoint(lp2),type:'midpoint'},{point:entity.p1.midpoint(lp1),type:'midpoint'},{point:entity.p2.midpoint(lp2),type:'midpoint'});
            if(this.nearest){
              snaps.push({point:this._nearestOnSegment(lp1,lp2,nearPoint),type:'nearest'});
              snaps.push({point:this._nearestOnSegment(entity.p1,lp1,nearPoint),type:'nearest'});
              snaps.push({point:this._nearestOnSegment(entity.p2,lp2,nearPoint),type:'nearest'});
            }
            if(this.perpendicular && refPt) {
              snaps.push({point:this._perpendicularOnLine(lp1,lp2,refPt),type:'perpendicular'});
              snaps.push({point:this._perpendicularOnLine(entity.p1,lp1,refPt),type:'perpendicular'});
              snaps.push({point:this._perpendicularOnLine(entity.p2,lp2,refPt),type:'perpendicular'});
            }
          }
        } else if (entity.dimType === 'linear') {
          let lp1, lp2;
          if(entity.orientation==='vertical'){const x=entity.p1.x+entity.offset;lp1=new Vec2(x,entity.p1.y);lp2=new Vec2(x,entity.p2.y);}
          else{const y=entity.p1.y+entity.offset;lp1=new Vec2(entity.p1.x,y);lp2=new Vec2(entity.p2.x,y);}
          if(this.endpoint){snaps.push({point:entity.p1,type:'endpoint'},{point:entity.p2,type:'endpoint'},{point:lp1,type:'endpoint'},{point:lp2,type:'endpoint'});}
          if(this.midpoint) snaps.push({point:lp1.midpoint(lp2),type:'midpoint'},{point:entity.p1.midpoint(lp1),type:'midpoint'},{point:entity.p2.midpoint(lp2),type:'midpoint'});
          if(this.nearest){
            snaps.push({point:this._nearestOnSegment(lp1,lp2,nearPoint),type:'nearest'});
            snaps.push({point:this._nearestOnSegment(entity.p1,lp1,nearPoint),type:'nearest'});
            snaps.push({point:this._nearestOnSegment(entity.p2,lp2,nearPoint),type:'nearest'});
          }
          if(this.perpendicular && refPt){
            snaps.push({point:this._perpendicularOnLine(lp1,lp2,refPt),type:'perpendicular'});
            snaps.push({point:this._perpendicularOnLine(entity.p1,lp1,refPt),type:'perpendicular'});
            snaps.push({point:this._perpendicularOnLine(entity.p2,lp2,refPt),type:'perpendicular'});
          }
        } else if (entity.dimType === 'radius') {
          if (this.endpoint) snaps.push({ point: entity.p1, type: 'center' }, { point: entity.p2, type: 'endpoint' });
          if (this.midpoint) snaps.push({ point: entity.p1.midpoint(entity.p2), type: 'midpoint' });
          if (this.nearest) snaps.push({ point: this._nearestOnSegment(entity.p1, entity.p2, nearPoint), type: 'nearest' });
        } else if (entity.dimType === 'diameter') {
          const pOpp = new Vec2(2 * entity.p1.x - entity.p2.x, 2 * entity.p1.y - entity.p2.y);
          if (this.endpoint) snaps.push({ point: entity.p1, type: 'center' }, { point: entity.p2, type: 'endpoint' }, { point: pOpp, type: 'endpoint' });
          if (this.midpoint) snaps.push({ point: entity.p1, type: 'midpoint' });
          if (this.nearest) snaps.push({ point: this._nearestOnSegment(entity.p2, pOpp, nearPoint), type: 'nearest' });
        }
        break;
      }
      case 'XLINE':
        if(this.nearest){const v=nearPoint.sub(entity.basePoint);const t=v.dot(entity.direction);snaps.push({point:entity.basePoint.add(entity.direction.mul(t)),type:'nearest'});}
        if(this.perpendicular && refPt){const v=refPt.sub(entity.basePoint);const t=v.dot(entity.direction);snaps.push({point:entity.basePoint.add(entity.direction.mul(t)),type:'perpendicular'});}
        if(this.endpoint||this.midpoint||this.center) snaps.push({point:entity.basePoint,type:'midpoint'});
        break;
    }
    return snaps;
  }
}

// ---- Main Application ----
class CADApplication {
  constructor() {
    this.canvas=document.getElementById('cadCanvas');
    this.ctx=this.canvas.getContext('2d');
    this.container=document.getElementById('canvasContainer');
    this.transform=new Transform();
    this.entities=[];
    this.layers=new Map();
    this.layers.set('0', new Layer('0','#ffffff'));
    this.currentLayer='0';
    this.currentColor='#ffffff';
    this.currentLinetype='continuous';
    this.currentLineweight=1;
    this.currentTool='select';
    this.toolState={};
    this.undoManager=new UndoManager();
    this.snapSystem=new SnapSystem();
    this.orthoMode=false;
    this.polarMode=false;
    this.showGrid=false;
    this.gridSize=10;
    this.mouseWorld=new Vec2();
    this.mouseScreen=new Vec2();
    this.isPanning=false;
    this.panStart=new Vec2();
    this.selectionBox=null;
    this.selectedEntities=[];
    this.fileName='untitled.dxf';
    this.viewports=[];
    this.paperSize={w:297,h:210};
    this.lastPoint=null;
    
    this.resizeCanvas();
    this.setupEvents();
    this.updateLayerUI();
    this.render();
    this.cmdLog('Narra2D v0.1.0-beta.42 — Ready');
    this.cmdLog('Type a command or select a tool to begin.');
    this.cmdLog('Use mouse wheel to zoom, middle-click to pan.');
  }
  
  resizeCanvas() {
    const r=this.container.getBoundingClientRect();
    this.canvas.width=r.width;
    this.canvas.height=r.height;
    this.transform.offsetX=r.width/2;
    this.transform.offsetY=r.height/2;
  }
  
  setupEvents() {
    window.addEventListener('resize', ()=>{ this.resizeCanvas(); this.render(); });
    
    this.canvas.addEventListener('mousedown', e=>this.onMouseDown(e));
    this.canvas.addEventListener('mousemove', e=>this.onMouseMove(e));
    this.canvas.addEventListener('mouseup', e=>this.onMouseUp(e));
    this.canvas.addEventListener('wheel', e=>this.onWheel(e), {passive:false});
    this.canvas.addEventListener('contextmenu', e=>{e.preventDefault(); this.onRightClick(e);});
    this.canvas.addEventListener('dblclick', e=>this.onDblClick(e));
    
    document.addEventListener('keydown', e=>this.onKeyDown(e));
    
    const cmdInput=document.getElementById('cmdInput');
    cmdInput.addEventListener('keydown', e=>{
      if(e.key==='Enter') {
        this.processCommand(cmdInput.value.trim());
        cmdInput.value='';
      } else if(e.key==='Escape') {
        this.cancelTool();
        cmdInput.value='';
      }
    });
    
    // Focus command line on Escape
    document.addEventListener('keydown', e=>{
      if(e.key==='Escape') {
        this.cancelTool();
        cmdInput.focus();
      }
    });
  }
  
  getMousePos(e) {
    const r=this.canvas.getBoundingClientRect();
    return new Vec2(e.clientX-r.left, e.clientY-r.top);
  }
  
  onMouseDown(e) {
    const sp=this.getMousePos(e);
    const wp=this.transform.screenToWorld(sp);
    
    // Middle button = pan
    if(e.button===1) {
      this.isPanning=true;
      this.panStart=sp.clone();
      this.canvas.style.cursor='grabbing';
      e.preventDefault();
      return;
    }
    
    if(e.button===0) {
      // Check snap
      let snapPt=this.snapSystem.findSnap(wp, this.entities, this.transform);
      let drawPt=snapPt?snapPt.point:wp;
      
      // Apply ortho
      if(this.orthoMode && this.lastPoint) {
        const dx=Math.abs(drawPt.x-this.lastPoint.x);
        const dy=Math.abs(drawPt.y-this.lastPoint.y);
        if(dx>dy) drawPt=new Vec2(drawPt.x, this.lastPoint.y);
        else drawPt=new Vec2(this.lastPoint.x, drawPt.y);
      }
      
      this.mouseWorld=drawPt;
      this.handleToolClick(drawPt, sp, e);
    }
  }
  
  onMouseMove(e) {
    const sp=this.getMousePos(e);
    const wp=this.transform.screenToWorld(sp);
    this.mouseScreen=sp;
    
    if(this.isPanning) {
      const dx=sp.x-this.panStart.x;
      const dy=sp.y-this.panStart.y;
      this.transform.pan(dx,dy);
      this.panStart=sp.clone();
      this.render();
      return;
    }
    
    // Snap
    let snapPt=this.snapSystem.findSnap(wp, this.entities, this.transform);
    let drawPt=snapPt?snapPt.point:wp;
    
    if(this.orthoMode && this.lastPoint) {
      const dx=Math.abs(drawPt.x-this.lastPoint.x);
      const dy=Math.abs(drawPt.y-this.lastPoint.y);
      if(dx>dy) drawPt=new Vec2(drawPt.x, this.lastPoint.y);
      else drawPt=new Vec2(this.lastPoint.x, drawPt.y);
    }
    
    this.mouseWorld=drawPt;
    
    // Update coords
    document.getElementById('coordsDisplay').textContent=`${drawPt.x.toFixed(3)}, ${drawPt.y.toFixed(3)}`;
    
    // Snap marker
    this.snapMarker=snapPt;
    
    this.handleToolMove(drawPt, sp);
    this.render();
  }
  
  onMouseUp(e) {
    if(e.button===1) {
      this.isPanning=false;
      this.canvas.style.cursor='crosshair';
    }
  }
  
  onWheel(e) {
    e.preventDefault();
    const sp=this.getMousePos(e);
    const factor=e.deltaY<0?1.15:1/1.15;
    this.transform.zoom(factor, sp);
    this.render();
    document.getElementById('zoomLevel').textContent=`Zoom: ${(this.transform.scale/10*100).toFixed(0)}%`;
  }
  
  onRightClick(e) {
    e.preventDefault();
    // Cancel current operation or show context menu
    if(this.currentTool!=='select') {
      this.cancelTool();
    }
  }
  
  onDblClick(e) {
    const sp=this.getMousePos(e);
    const wp=this.transform.screenToWorld(sp);
    // Double click to edit text
    const hit=this.hitTestEntities(wp);
    if(hit && hit.type==='TEXT') {
      const newText=prompt('Edit text:', hit.text);
      if(newText!==null) {
        const oldText=hit.text;
        hit.text=newText;
        this.undoManager.push({type:'modify', entity:hit, prop:'text', oldVal:oldText, newVal:newText});
        this.render();
      }
    }
  }
  
  onKeyDown(e) {
    // Don't handle if command input is focused
    if(document.activeElement===document.getElementById('cmdInput')) return;
    
    if(e.ctrlKey && e.key==='z') { e.preventDefault(); this.undo(); }
    else if(e.ctrlKey && e.key==='y') { e.preventDefault(); this.redo(); }
    else if(e.ctrlKey && e.key==='s') { e.preventDefault(); this.saveFile(); }
    else if(e.ctrlKey && e.key==='o') { e.preventDefault(); this.openFile(); }
    else if(e.ctrlKey && e.key==='n') { e.preventDefault(); this.newFile(); }
    else if(e.ctrlKey && e.key==='p') { e.preventDefault(); this.printDialog(); }
    else if(e.ctrlKey && e.key==='a') { e.preventDefault(); this.selectAll(); }
    else if(e.key==='Delete') { this.deleteSelected(); }
    else if(e.key==='F3') { e.preventDefault(); this.toggleSnap(); }
    else if(e.key==='F7') { e.preventDefault(); this.toggleGrid(); }
    else if(e.key==='F8') { e.preventDefault(); this.toggleOrtho(); }
    else if(e.key===' ') { e.preventDefault(); document.getElementById('cmdInput').focus(); }
    else if(!e.ctrlKey && !e.altKey) {
      // Single key shortcuts
      const key=e.key.toUpperCase();
      if(key==='L') this.setTool('line');
      else if(key==='C' && !e.ctrlKey) this.setTool('circle');
      else if(key==='A' && !e.ctrlKey) this.setTool('arc');
      else if(key==='R') this.setTool('rectangle');
      else if(key==='M') this.setTool('move');
      else if(key==='E') this.setTool('erase');
      else if(key==='T') this.setTool('text');
      else if(key==='O') this.setTool('offset');
      else if(key==='X') this.setTool('explode');
      else if(key==='H') this.setTool('chamfer');
      else if(key==='F') this.setTool('fillet');
      else if(key==='S') this.setTool('stretch');
      else if(key==='RO') this.setTool('rotate');
      else if(key==='ESC') this.cancelTool();
    }
  }
  
  // ---- Tool System ----
  setTool(tool) {
    this.currentTool=tool;
    this.toolState={};
    this.lastPoint=null;
    
    // Update UI
    document.querySelectorAll('.tool-btn').forEach(b=>b.classList.remove('active'));
    const btn=document.getElementById('tool'+tool.charAt(0).toUpperCase()+tool.slice(1));
    if(btn) btn.classList.add('active');
    
    // Update toolbar select button
    document.getElementById('tbSelect')?.classList.toggle('active', tool==='select');
    
    const toolNames={
      select:'Select', line:'Line', polyline:'Polyline', rectangle:'Rectangle',
      circle:'Circle', arc:'Arc', ellipse:'Ellipse', polygon:'Polygon', spline:'Spline',
      move:'Move', copy:'Copy', mirror:'Mirror', offset:'Offset', trim:'Trim',
      extend:'Extend', fillet:'Fillet', array:'Array', rotate:'Rotate', scale:'Scale',
      explode:'Explode', chamfer:'Chamfer', text:'Text', mtext:'MText', leader:'Leader',
      tag:'Tag', dimLinear:'Dim Linear', dimAligned:'Dim Aligned', dimRadius:'Dim Radius',
      dimAngular:'Dim Angular', erase:'Erase'
    };
    
    document.getElementById('toolStatus').textContent=toolNames[tool]||tool;
    this.cmdLog(`_command: ${toolNames[tool]||tool}`);
    
    const prompts={
      line:'Specify first point:',
      polyline:'Specify first point:',
      rectangle:'Specify first corner:',
      circle:'Specify center point:',
      arc:'Specify arc center:',
      ellipse:'Specify center point:',
      polygon:'Specify center:',
      spline:'Specify first point:',
      move:'Select objects:',
      copy:'Select objects:',
      mirror:'Select objects:',
      offset:'Specify offset distance:',
      trim:'Select cutting edges:',
      extend:'Select boundary edges:',
      fillet:'Select first object:',
      text:'Specify text location:',
      dimLinear:'Specify first extension line origin:',
      dimAligned:'Specify first extension line origin:',
      dimRadius:'Select circle or arc:',
      erase:'Select objects:',
      rotate:'Select objects:',
      scale:'Select objects:',
    };
    
    if(prompts[tool]) {
      document.getElementById('cmdPrompt').textContent=prompts[tool];
    } else {
      document.getElementById('cmdPrompt').textContent='Command:';
    }
    
    this.canvas.style.cursor=tool==='select'?'default':'crosshair';
    this.render();
  }
  
  cancelTool() {
    this.setTool('select');
    this.selectedEntities=[];
    this.selectionBox=null;
    this.lastPoint=null;
    document.getElementById('cmdPrompt').textContent='Command:';
    this.render();
  }
  
  handleToolClick(wp, sp, e) {
    switch(this.currentTool) {
      case 'select': this.handleSelect(wp, sp, e); break;
      case 'line': this.handleLine(wp); break;
      case 'polyline': this.handlePolyline(wp); break;
      case 'rectangle': this.handleRectangle(wp); break;
      case 'circle': this.handleCircle(wp); break;
      case 'arc': this.handleArc(wp); break;
      case 'ellipse': this.handleEllipse(wp); break;
      case 'polygon': this.handlePolygon(wp); break;
      case 'spline': this.handleSpline(wp); break;
      case 'move': this.handleMove(wp); break;
      case 'copy': this.handleCopy(wp); break;
      case 'mirror': this.handleMirror(wp); break;
      case 'offset': this.handleOffset(wp); break;
      case 'trim': this.handleTrim(wp); break;
      case 'extend': this.handleExtend(wp); break;
      case 'fillet': this.handleFillet(wp); break;
      case 'rotate': this.handleRotate(wp); break;
      case 'scale': this.handleScale(wp); break;
      case 'array': this.handleArray(wp); break;
      case 'text': this.handleText(wp); break;
      case 'mtext': this.handleMText(wp); break;
      case 'leader': this.handleLeader(wp); break;
      case 'tag': this.handleTag(wp); break;
      case 'dimLinear': this.handleDimLinear(wp); break;
      case 'dimAligned': this.handleDimAligned(wp); break;
      case 'dimRadius': this.handleDimRadius(wp); break;
      case 'dimAngular': this.handleDimAngular(wp); break;
      case 'erase': this.handleErase(wp); break;
      case 'explode': this.handleExplode(wp); break;
    }
  }
  
  handleToolMove(wp, sp) {
    this.render();
    // Draw preview
    switch(this.currentTool) {
      case 'line':
        if(this.toolState.p1) this.drawPreviewLine(this.toolState.p1, wp); break;
      case 'polyline':
        if(this.toolState.points?.length) {
          const pts=this.toolState.points;
          this.drawPreviewPolyline([...pts, wp]);
        }
        break;
      case 'rectangle':
        if(this.toolState.p1) this.drawPreviewRect(this.toolState.p1, wp); break;
      case 'circle':
        if(this.toolState.center) this.drawPreviewCircle(this.toolState.center, wp.dist(this.toolState.center)); break;
      case 'arc':
        if(this.toolState.center) this.drawPreviewArc(this.toolState.center, wp); break;
      case 'ellipse':
        if(this.toolState.center && this.toolState.rx!==undefined) this.drawPreviewEllipse(this.toolState.center, this.toolState.rx, wp); break;
      case 'polygon':
        if(this.toolState.center) this.drawPreviewPolygon(this.toolState.center, wp.dist(this.toolState.center)); break;
      case 'move': case 'copy':
        if(this.toolState.basePoint && this.selectedEntities.length) this.drawPreviewMove(wp); break;
      case 'mirror':
        if(this.toolState.p1) this.drawPreviewMirror(wp); break;
      case 'dimLinear':
        if(this.toolState.p1) this.drawPreviewDim(this.toolState.p1, wp, 'linear'); break;
      case 'dimAligned':
        if(this.toolState.p1) this.drawPreviewDim(this.toolState.p1, wp, 'aligned'); break;
      case 'leader':
        if(this.toolState.points?.length) this.drawPreviewPolyline([...this.toolState.points, wp]); break;
      case 'rotate':
        if(this.toolState.basePoint && this.selectedEntities.length) this.drawPreviewRotate(wp); break;
      case 'scale':
        if(this.toolState.basePoint && this.selectedEntities.length) this.drawPreviewScale(wp); break;
    }
    
    // Draw snap marker
    if(this.snapMarker) {
      this.drawSnapMarker(this.snapMarker);
    }
  }
  
  // ---- Select Tool ----
  handleSelect(wp, sp, e) {
    if(!this.toolState.dragging) {
      const hit=this.hitTestEntities(wp);
      if(hit) {
        if(!e.shiftKey) {
          this.clearSelection();
        }
        hit.selected=!hit.selected;
        this.updateSelection();
        this.toolState.entity=hit;
        this.toolState.dragStart=wp.clone();
        this.toolState.dragging=false;
      } else {
        if(!e.shiftKey) this.clearSelection();
        this.toolState.boxStart=sp.clone();
        this.toolState.boxStartWorld=wp.clone();
        this.toolState.selecting=true;
      }
    }
    this.updatePropertiesPanel();
  }
  
  handleSelectMove(wp, sp) {
    if(this.toolState.selecting) {
      this.selectionBox={start:this.toolState.boxStartWorld, end:wp};
    }
  }
  
  // Override mouse move for select
  onMouseMove(e) {
    const sp=this.getMousePos(e);
    const wp=this.transform.screenToWorld(sp);
    this.mouseScreen=sp;
    
    if(this.isPanning) {
      const dx=sp.x-this.panStart.x;
      const dy=sp.y-this.panStart.y;
      this.transform.pan(dx,dy);
      this.panStart=sp.clone();
      this.render();
      return;
    }
    
    let snapPt=this.snapSystem.findSnap(wp, this.entities, this.transform);
    let drawPt=snapPt?snapPt.point:wp;
    
    if(this.orthoMode && this.lastPoint) {
      const dx=Math.abs(drawPt.x-this.lastPoint.x);
      const dy=Math.abs(drawPt.y-this.lastPoint.y);
      if(dx>dy) drawPt=new Vec2(drawPt.x, this.lastPoint.y);
      else drawPt=new Vec2(this.lastPoint.x, drawPt.y);
    }
    
    this.mouseWorld=drawPt;
    this.snapMarker=snapPt;
    
    document.getElementById('coordsDisplay').textContent=`${drawPt.x.toFixed(3)}, ${drawPt.y.toFixed(3)}`;
    
    if(this.currentTool==='select' && this.toolState.selecting) {
      this.selectionBox={start:this.toolState.boxStartWorld, end:drawPt};
    }
    
    this.handleToolMove(drawPt, sp);
    this.render();
  }
  
  onMouseUp(e) {
    if(e.button===1) {
      this.isPanning=false;
      this.canvas.style.cursor=this.currentTool==='select'?'default':'crosshair';
      return;
    }
    
    if(this.currentTool==='select' && this.toolState.selecting) {
      // Complete selection box
      if(this.selectionBox) {
        const b={
          min:new Vec2(Math.min(this.selectionBox.start.x,this.selectionBox.end.x),Math.min(this.selectionBox.start.y,this.selectionBox.end.y)),
          max:new Vec2(Math.max(this.selectionBox.start.x,this.selectionBox.end.x),Math.max(this.selectionBox.start.y,this.selectionBox.end.y))
        };
        this.entities.forEach(ent=>{
          if(!ent.visible) return;
          const eb=ent.getBounds();
          if(eb.min.x>=b.min.x && eb.max.x<=b.max.x && eb.min.y>=b.min.y && eb.max.y<=b.max.y) {
            ent.selected=true;
          }
        });
        this.updateSelection();
      }
      this.toolState.selecting=false;
      this.selectionBox=null;
      this.updatePropertiesPanel();
      this.render();
    }
  }
  
  hitTestEntities(wp) {
    const tol=5/this.transform.scale;
    for(let i=this.entities.length-1;i>=0;i--) {
      const e=this.entities[i];
      if(!e.visible) continue;
      const layer=this.layers.get(e.layer);
      if(layer && !layer.visible) continue;
      if(e.hitTest(wp, tol)) return e;
    }
    return null;
  }
  
  clearSelection() {
    this.entities.forEach(e=>e.selected=false);
    this.selectedEntities=[];
  }
  
  updateSelection() {
    this.selectedEntities=this.entities.filter(e=>e.selected);
    document.getElementById('entityCount').textContent=`Selected: ${this.selectedEntities.length} / Total: ${this.entities.length}`;
  }
  
  selectAll() {
    this.entities.forEach(e=>{ if(e.visible) e.selected=true; });
    this.updateSelection();
    this.render();
  }
  
  deleteSelected() {
    if(!this.selectedEntities.length) return;
    const deleted=[...this.selectedEntities];
    this.entities=this.entities.filter(e=>!e.selected);
    this.undoManager.push({type:'delete', entities:deleted});
    this.selectedEntities=[];
    this.updatePropertiesPanel();
    this.updateEntityCount();
    this.render();
    this.cmdLog(`${deleted.length} entity(ies) deleted.`);
  }
  
  // ---- Drawing Tools ----
  handleLine(wp) {
    if(!this.toolState.p1) {
      this.toolState.p1=wp.clone();
      this.lastPoint=wp.clone();
      document.getElementById('cmdPrompt').textContent='Specify next point:';
    } else {
      const line=new LineEntity(this.toolState.p1, wp.clone());
      this.applyCurrentProps(line);
      this.entities.push(line);
      this.undoManager.push({type:'add', entity:line});
      this.toolState.p1=wp.clone();
      this.lastPoint=wp.clone();
      this.updateEntityCount();
    }
  }
  
  handlePolyline(wp) {
    if(!this.toolState.points) {
      this.toolState.points=[wp.clone()];
      this.lastPoint=wp.clone();
      document.getElementById('cmdPrompt').textContent='Specify next point (Enter to finish):';
    } else {
      this.toolState.points.push(wp.clone());
      this.lastPoint=wp.clone();
    }
  }
  
  handleRectangle(wp) {
    if(!this.toolState.p1) {
      this.toolState.p1=wp.clone();
      this.lastPoint=wp.clone();
      document.getElementById('cmdPrompt').textContent='Specify other corner:';
    } else {
      const rect=new RectangleEntity(this.toolState.p1, wp.clone());
      this.applyCurrentProps(rect);
      this.entities.push(rect);
      this.undoManager.push({type:'add', entity:rect});
      this.updateEntityCount();
      this.setTool('select');
    }
  }
  
  handleCircle(wp) {
    if(!this.toolState.center) {
      this.toolState.center=wp.clone();
      this.lastPoint=wp.clone();
      document.getElementById('cmdPrompt').textContent='Specify radius:';
    } else {
      const r=this.toolState.center.dist(wp);
      const circle=new CircleEntity(this.toolState.center, r);
      this.applyCurrentProps(circle);
      this.entities.push(circle);
      this.undoManager.push({type:'add', entity:circle});
      this.updateEntityCount();
      this.setTool('select');
    }
  }
  
  handleArc(wp) {
    if(!this.toolState.center) {
      this.toolState.center=wp.clone();
      this.lastPoint=wp.clone();
      document.getElementById('cmdPrompt').textContent='Specify start point:';
    } else if(!this.toolState.startAngle) {
      this.toolState.startAngle=Math.atan2(wp.y-this.toolState.center.y, wp.x-this.toolState.center.x);
      this.toolState.radius=this.toolState.center.dist(wp);
      this.lastPoint=wp.clone();
      document.getElementById('cmdPrompt').textContent='Specify end point:';
    } else {
      const endAngle=Math.atan2(wp.y-this.toolState.center.y, wp.x-this.toolState.center.x);
      const arc=new ArcEntity(this.toolState.center, this.toolState.radius, this.toolState.startAngle, endAngle);
      this.applyCurrentProps(arc);
      this.entities.push(arc);
      this.undoManager.push({type:'add', entity:arc});
      this.updateEntityCount();
      this.setTool('select');
    }
  }
  
  handleEllipse(wp) {
    if(!this.toolState.center) {
      this.toolState.center=wp.clone();
      this.lastPoint=wp.clone();
      document.getElementById('cmdPrompt').textContent='Specify endpoint of major axis:';
    } else if(this.toolState.rx===undefined) {
      this.toolState.rx=this.toolState.center.dist(wp);
      this.toolState.rotation=Math.atan2(wp.y-this.toolState.center.y, wp.x-this.toolState.center.x);
      this.lastPoint=wp.clone();
      document.getElementById('cmdPrompt').textContent='Specify distance for minor axis:';
    } else {
      // Calculate ry as perpendicular distance
      const dir=new Vec2(Math.cos(this.toolState.rotation), Math.sin(this.toolState.rotation));
      const perp=new Vec2(-dir.y, dir.x);
      const d=wp.sub(this.toolState.center);
      const ry=Math.abs(d.dot(perp));
      const ellipse=new EllipseEntity(this.toolState.center, this.toolState.rx, Math.max(1,ry), this.toolState.rotation);
      this.applyCurrentProps(ellipse);
      this.entities.push(ellipse);
      this.undoManager.push({type:'add', entity:ellipse});
      this.updateEntityCount();
      this.setTool('select');
    }
  }
  
  handlePolygon(wp) {
    if(!this.toolState.center) {
      if(!this.toolState.sides) {
        this.toolState.sides=parseInt(prompt('Number of sides:','6'))||6;
      }
      this.toolState.center=wp.clone();
      this.lastPoint=wp.clone();
      document.getElementById('cmdPrompt').textContent='Specify radius:';
    } else {
      const r=this.toolState.center.dist(wp);
      const poly=new PolygonEntity(this.toolState.center, r, this.toolState.sides);
      this.applyCurrentProps(poly);
      this.entities.push(poly);
      this.undoManager.push({type:'add', entity:poly});
      this.updateEntityCount();
      this.setTool('select');
    }
  }
  
  handleSpline(wp) {
    if(!this.toolState.points) {
      this.toolState.points=[wp.clone()];
      this.lastPoint=wp.clone();
      document.getElementById('cmdPrompt').textContent='Specify next point (Enter to finish):';
    } else {
      this.toolState.points.push(wp.clone());
      this.lastPoint=wp.clone();
    }
  }
  
  // ---- Modify Tools ----
  handleMove(wp) {
    if(!this.selectedEntities.length && !this.toolState.basePoint) {
      const hit=this.hitTestEntities(wp);
      if(hit) {
        hit.selected=true;
        this.updateSelection();
      }
      return;
    }
    if(!this.toolState.basePoint) {
      this.toolState.basePoint=wp.clone();
      this.lastPoint=wp.clone();
      document.getElementById('cmdPrompt').textContent='Specify second point:';
    } else {
      const offset=wp.sub(this.toolState.basePoint);
      const moves=[];
      this.selectedEntities.forEach(e=>{
        const oldData=this.serializeEntity(e);
        this.moveEntity(e, offset);
        moves.push({entity:e, oldData, newData:this.serializeEntity(e)});
      });
      this.undoManager.push({type:'modify_batch', changes:moves});
      this.clearSelection();
      this.setTool('select');
      this.cmdLog(`${moves.length} entity(ies) moved.`);
    }
  }
  
  handleCopy(wp) {
    if(!this.selectedEntities.length && !this.toolState.basePoint) {
      const hit=this.hitTestEntities(wp);
      if(hit) {
        hit.selected=true;
        this.updateSelection();
      }
      return;
    }
    if(!this.toolState.basePoint) {
      this.toolState.basePoint=wp.clone();
      this.lastPoint=wp.clone();
      document.getElementById('cmdPrompt').textContent='Specify second point:';
    } else {
      const offset=wp.sub(this.toolState.basePoint);
      const newEnts=[];
      this.selectedEntities.forEach(e=>{
        const c=e.clone();
        this.moveEntity(c, offset);
        this.applyCurrentProps(c);
        this.entities.push(c);
        newEnts.push(c);
      });
      this.undoManager.push({type:'add_batch', entities:newEnts});
      this.updateEntityCount();
      this.toolState.basePoint=wp.clone();
      this.cmdLog(`${newEnts.length} entity(ies) copied.`);
    }
  }
  
  handleMirror(wp) {
    if(!this.selectedEntities.length && !this.toolState.p1) {
      const hit=this.hitTestEntities(wp);
      if(hit) { hit.selected=true; this.updateSelection(); }
      return;
    }
    if(!this.toolState.p1) {
      this.toolState.p1=wp.clone();
      document.getElementById('cmdPrompt').textContent='Specify second point of mirror line:';
    } else {
      const p2=wp;
      const newEnts=[];
      this.selectedEntities.forEach(e=>{
        const c=this.mirrorEntity(e, this.toolState.p1, p2);
        if(c) {
          this.applyCurrentProps(c);
          this.entities.push(c);
          newEnts.push(c);
        }
      });
      this.undoManager.push({type:'add_batch', entities:newEnts});
      this.clearSelection();
      this.updateEntityCount();
      this.setTool('select');
      this.cmdLog(`${newEnts.length} entity(ies) mirrored.`);
    }
  }
  
  handleOffset(wp) {
    if(!this.toolState.distance) {
      const dist=parseFloat(prompt('Offset distance:','5'));
      if(isNaN(dist)||dist<=0) { this.cancelTool(); return; }
      this.toolState.distance=dist;
      document.getElementById('cmdPrompt').textContent='Select object to offset:';
    } else {
      const hit=this.hitTestEntities(wp);
      if(hit) {
        const offsetEnt=this.offsetEntity(hit, this.toolState.distance, wp);
        if(offsetEnt) {
          this.applyCurrentProps(offsetEnt);
          this.entities.push(offsetEnt);
          this.undoManager.push({type:'add', entity:offsetEnt});
          this.updateEntityCount();
          this.cmdLog('Offset created.');
        }
      }
    }
  }
  
  handleTrim(wp) {
    if(!this.toolState.cuttingEdges) {
      const hit=this.hitTestEntities(wp);
      if(hit) {
        if(!this.toolState.cuttingEdges) this.toolState.cuttingEdges=[];
        this.toolState.cuttingEdges.push(hit);
        this.cmdLog('Select object to trim (Enter to finish selection):');
      }
    } else {
      const hit=this.hitTestEntities(wp);
      if(hit && hit!==this.toolState.cuttingEdges.find(e=>e.id===hit.id)) {
        this.trimEntity(hit, this.toolState.cuttingEdges, wp);
        this.render();
      }
    }
  }
  
  handleExtend(wp) {
    const hit=this.hitTestEntities(wp);
    if(hit) {
      this.cmdLog('Extend: entity selected.');
      // Simple extend - just log for now
    }
  }
  
  handleFillet(wp) {
    if(!this.toolState.radius) {
      const r=parseFloat(prompt('Fillet radius:','5'));
      if(isNaN(r)||r<0) { this.cancelTool(); return; }
      this.toolState.radius=r;
      document.getElementById('cmdPrompt').textContent='Select first object:';
    } else if(!this.toolState.e1) {
      const hit=this.hitTestEntities(wp);
      if(hit) { this.toolState.e1=hit; document.getElementById('cmdPrompt').textContent='Select second object:'; }
    } else {
      const hit=this.hitTestEntities(wp);
      if(hit && hit!==this.toolState.e1) {
        this.createFillet(this.toolState.e1, hit, this.toolState.radius);
        this.setTool('select');
      }
    }
  }
  
  handleRotate(wp) {
    if(!this.selectedEntities.length && !this.toolState.basePoint) {
      const hit=this.hitTestEntities(wp);
      if(hit) { hit.selected=true; this.updateSelection(); }
      return;
    }
    if(!this.toolState.basePoint) {
      this.toolState.basePoint=wp.clone();
      document.getElementById('cmdPrompt').textContent='Specify rotation angle:';
    } else {
      const angle=Math.atan2(wp.y-this.toolState.basePoint.y, wp.x-this.toolState.basePoint.x);
      const refAngle=this.toolState.refAngle||0;
      const rotAngle=angle-refAngle;
      const changes=[];
      this.selectedEntities.forEach(e=>{
        const oldData=this.serializeEntity(e);
        this.rotateEntity(e, this.toolState.basePoint, rotAngle);
        changes.push({entity:e, oldData, newData:this.serializeEntity(e)});
      });
      this.undoManager.push({type:'modify_batch', changes});
      this.clearSelection();
      this.setTool('select');
      this.cmdLog(`Rotated ${(rotAngle*180/Math.PI).toFixed(1)}°.`);
    }
  }
  
  handleScale(wp) {
    if(!this.selectedEntities.length && !this.toolState.basePoint) {
      const hit=this.hitTestEntities(wp);
      if(hit) { hit.selected=true; this.updateSelection(); }
      return;
    }
    if(!this.toolState.basePoint) {
      this.toolState.basePoint=wp.clone();
      document.getElementById('cmdPrompt').textContent='Specify scale factor:';
    } else {
      const factor=wp.dist(this.toolState.basePoint)/(this.toolState.refDist||1);
      if(factor>0.001) {
        const changes=[];
        this.selectedEntities.forEach(e=>{
          const oldData=this.serializeEntity(e);
          this.scaleEntity(e, this.toolState.basePoint, factor);
          changes.push({entity:e, oldData, newData:this.serializeEntity(e)});
        });
        this.undoManager.push({type:'modify_batch', changes});
        this.clearSelection();
        this.setTool('select');
        this.cmdLog(`Scaled by factor ${factor.toFixed(3)}.`);
      }
    }
  }
  
  handleArray(wp) {
    if(!this.selectedEntities.length) {
      const hit=this.hitTestEntities(wp);
      if(hit) { hit.selected=true; this.updateSelection(); }
      return;
    }
    if(!this.toolState.configured) {
      const rows=parseInt(prompt('Number of rows:','3'))||3;
      const cols=parseInt(prompt('Number of columns:','3'))||3;
      const rowSpacing=parseFloat(prompt('Row spacing:','20'))||20;
      const colSpacing=parseFloat(prompt('Column spacing:','20'))||20;
      this.toolState={configured:true, rows, cols, rowSpacing, colSpacing};
      
      const newEnts=[];
      for(let r=0;r<rows;r++) {
        for(let c=0;c<cols;c++) {
          if(r===0&&c===0) continue;
          this.selectedEntities.forEach(e=>{
            const cl=e.clone();
            this.moveEntity(cl, new Vec2(c*colSpacing, r*rowSpacing));
            this.applyCurrentProps(cl);
            this.entities.push(cl);
            newEnts.push(cl);
          });
        }
      }
      this.undoManager.push({type:'add_batch', entities:newEnts});
      this.clearSelection();
      this.updateEntityCount();
      this.setTool('select');
      this.cmdLog(`Array: ${rows}×${cols} created.`);
    }
  }
  
  handleText(wp) {
    const text=prompt('Enter text:','Text');
    if(text) {
      const h=parseFloat(document.getElementById('textHeight').value)||2.5;
      const te=new TextEntity(wp, text, h);
      this.applyCurrentProps(te);
      this.entities.push(te);
      this.undoManager.push({type:'add', entity:te});
      this.updateEntityCount();
      this.setTool('select');
    }
  }
  
  handleMText(wp) {
    const text=prompt('Enter multiline text:','MText');
    if(text) {
      const h=parseFloat(document.getElementById('textHeight').value)||2.5;
      const te=new TextEntity(wp, text, h);
      this.applyCurrentProps(te);
      this.entities.push(te);
      this.undoManager.push({type:'add', entity:te});
      this.updateEntityCount();
      this.setTool('select');
    }
  }
  
  handleLeader(wp) {
    if(!this.toolState.points) {
      this.toolState.points=[wp.clone()];
      document.getElementById('cmdPrompt').textContent='Specify next point:';
    } else if(this.toolState.points.length<3) {
      this.toolState.points.push(wp.clone());
      if(this.toolState.points.length===2) document.getElementById('cmdPrompt').textContent='Specify text location:';
    } else {
      const text=prompt('Leader text:','Note');
      if(text!==null) {
        const leader=new LeaderEntity(this.toolState.points, text);
        this.applyCurrentProps(leader);
        this.entities.push(leader);
        this.undoManager.push({type:'add', entity:leader});
        this.updateEntityCount();
        this.setTool('select');
      }
    }
  }
  
  handleTag(wp) {
    const label=prompt('Tag label:','A');
    if(label) {
      const tag=new TagEntity(wp, label);
      this.applyCurrentProps(tag);
      this.entities.push(tag);
      this.undoManager.push({type:'add', entity:tag});
      this.updateEntityCount();
      this.setTool('select');
    }
  }
  
  handleDimLinear(wp) {
    if(!this.toolState.p1) {
      this.toolState.p1=wp.clone();
      document.getElementById('cmdPrompt').textContent='Specify second extension line origin:';
    } else {
      const dim=new DimensionEntity('linear', this.toolState.p1, wp.clone());
      dim.textHeight=parseFloat(document.getElementById('textHeight').value)||2.5;
      dim.precision=parseInt(document.getElementById('dimPrecision').value)||2;
      dim.offset=5;
      this.applyCurrentProps(dim);
      this.entities.push(dim);
      this.undoManager.push({type:'add', entity:dim});
      this.updateEntityCount();
      this.setTool('select');
    }
  }
  
  handleDimAligned(wp) {
    if(!this.toolState.p1) {
      this.toolState.p1=wp.clone();
      document.getElementById('cmdPrompt').textContent='Specify second extension line origin:';
    } else {
      const dim=new DimensionEntity('aligned', this.toolState.p1, wp.clone());
      dim.textHeight=parseFloat(document.getElementById('textHeight').value)||2.5;
      dim.precision=parseInt(document.getElementById('dimPrecision').value)||2;
      dim.offset=5;
      this.applyCurrentProps(dim);
      this.entities.push(dim);
      this.undoManager.push({type:'add', entity:dim});
      this.updateEntityCount();
      this.setTool('select');
    }
  }
  
  handleDimRadius(wp) {
    const hit=this.hitTestEntities(wp);
    if(hit && (hit.type==='CIRCLE'||hit.type==='ARC')) {
      const dim=new DimensionEntity('radius', hit.center, wp.clone());
      dim.textHeight=parseFloat(document.getElementById('textHeight').value)||2.5;
      dim.precision=parseInt(document.getElementById('dimPrecision').value)||2;
      this.applyCurrentProps(dim);
      this.entities.push(dim);
      this.undoManager.push({type:'add', entity:dim});
      this.updateEntityCount();
      this.setTool('select');
    }
  }
  
  handleDimAngular(wp) {
    if(!this.toolState.p1) {
      // First click: pick center/intersection
      this.toolState.p1=wp.clone();
      document.getElementById('cmdPrompt').textContent='Specify first line:';
    } else if(!this.toolState.dir1) {
      this.toolState.dir1=wp.sub(this.toolState.p1).normalize();
      document.getElementById('cmdPrompt').textContent='Specify second line:';
    } else {
      const dir2=wp.sub(this.toolState.p1).normalize();
      const p1End=this.toolState.p1.add(this.toolState.dir1.mul(20));
      const p2End=this.toolState.p1.add(dir2.mul(20));
      const dim=new DimensionEntity('angular', p1End, p2End);
      dim.textHeight=parseFloat(document.getElementById('textHeight').value)||2.5;
      this.applyCurrentProps(dim);
      this.entities.push(dim);
      this.undoManager.push({type:'add', entity:dim});
      this.updateEntityCount();
      this.setTool('select');
    }
  }
  
  handleErase(wp) {
    const hit=this.hitTestEntities(wp);
    if(hit) {
      this.entities=this.entities.filter(e=>e.id!==hit.id);
      this.undoManager.push({type:'delete', entities:[hit]});
      this.updateEntityCount();
      this.cmdLog('Entity erased.');
    }
  }
  
  handleExplode(wp) {
    const hit=this.hitTestEntities(wp);
    if(!hit) return;
    
    const newEnts=[];
    if(hit.type==='RECTANGLE') {
      const b=hit.getBounds();
      const pts=[
        new Vec2(b.min.x,b.min.y), new Vec2(b.max.x,b.min.y),
        new Vec2(b.max.x,b.max.y), new Vec2(b.min.x,b.max.y)
      ];
      for(let i=0;i<4;i++) {
        const l=new LineEntity(pts[i],pts[(i+1)%4]);
        this.applyCurrentProps(l);
        this.entities.push(l);
        newEnts.push(l);
      }
    } else if(hit.type==='POLYLINE') {
      for(let i=0;i<hit.points.length-1;i++) {
        const l=new LineEntity(hit.points[i],hit.points[i+1]);
        this.applyCurrentProps(l);
        this.entities.push(l);
        newEnts.push(l);
      }
      if(hit.closed) {
        const l=new LineEntity(hit.points[hit.points.length-1],hit.points[0]);
        this.applyCurrentProps(l);
        this.entities.push(l);
        newEnts.push(l);
      }
    } else if(hit.type==='POLYGON') {
      const pts=hit.getPoints();
      for(let i=0;i<pts.length;i++) {
        const l=new LineEntity(pts[i],pts[(i+1)%pts.length]);
        this.applyCurrentProps(l);
        this.entities.push(l);
        newEnts.push(l);
      }
    }
    
    if(newEnts.length) {
      this.entities=this.entities.filter(e=>e.id!==hit.id);
      this.undoManager.push({type:'explode', removed:hit, added:newEnts});
      this.updateEntityCount();
      this.cmdLog('Entity exploded.');
    }
    this.setTool('select');
  }
  
  // ---- Entity Manipulation ----
  moveEntity(e, offset) {
    switch(e.type) {
      case 'LINE': e.p1=e.p1.add(offset); e.p2=e.p2.add(offset); break;
      case 'POLYLINE': e.points=e.points.map(p=>p.add(offset)); break;
      case 'RECTANGLE': e.p1=e.p1.add(offset); e.p2=e.p2.add(offset); break;
      case 'CIRCLE': e.center=e.center.add(offset); break;
      case 'ARC': e.center=e.center.add(offset); break;
      case 'ELLIPSE': e.center=e.center.add(offset); break;
      case 'POLYGON': e.center=e.center.add(offset); break;
      case 'TEXT': e.position=e.position.add(offset); break;
      case 'DIMENSION': e.p1=e.p1.add(offset); e.p2=e.p2.add(offset); break;
      case 'LEADER': e.points=e.points.map(p=>p.add(offset)); break;
      case 'TAG': e.position=e.position.add(offset); break;
      case 'SPLINE': e.points=e.points.map(p=>p.add(offset)); break;
    }
  }
  
  mirrorEntity(e, p1, p2) {
    const mirrorPt=(p)=>{
      const d=p2.sub(p1).normalize();
      const v=p.sub(p1);
      const proj=d.mul(v.dot(d));
      return p1.add(proj).add(proj.sub(v));
    };
    
    switch(e.type) {
      case 'LINE': return new LineEntity(mirrorPt(e.p1), mirrorPt(e.p2));
      case 'POLYLINE': { const ne=new PolylineEntity(e.points.map(p=>mirrorPt(p))); ne.closed=e.closed; return ne; }
      case 'RECTANGLE': return new RectangleEntity(mirrorPt(e.p1), mirrorPt(e.p2));
      case 'CIRCLE': return new CircleEntity(mirrorPt(e.center), e.radius);
      case 'ARC': {
        const np1=mirrorPt(new Vec2(e.center.x+e.radius*Math.cos(e.startAngle),e.center.y+e.radius*Math.sin(e.startAngle)));
        const np2=mirrorPt(new Vec2(e.center.x+e.radius*Math.cos(e.endAngle),e.center.y+e.radius*Math.sin(e.endAngle)));
        const nc=mirrorPt(e.center);
        const sa=Math.atan2(np1.y-nc.y,np1.x-nc.x);
        const ea=Math.atan2(np2.y-nc.y,np2.x-nc.x);
        return new ArcEntity(nc,e.radius,ea,sa);
      }
      case 'TEXT': return new TextEntity(mirrorPt(e.position), e.text, e.height);
      default: return null;
    }
  }
  
  rotateEntity(e, center, angle) {
    const rotPt=(p)=>p.sub(center).rotate(angle).add(center);
    switch(e.type) {
      case 'LINE': e.p1=rotPt(e.p1); e.p2=rotPt(e.p2); break;
      case 'POLYLINE': e.points=e.points.map(p=>rotPt(p)); break;
      case 'RECTANGLE': e.p1=rotPt(e.p1); e.p2=rotPt(e.p2); break;
      case 'CIRCLE': e.center=rotPt(e.center); break;
      case 'ARC': e.center=rotPt(e.center); e.startAngle+=angle; e.endAngle+=angle; break;
      case 'ELLIPSE': e.center=rotPt(e.center); e.rotation+=angle; break;
      case 'POLYGON': e.center=rotPt(e.center); break;
      case 'TEXT': e.position=rotPt(e.position); e.rotation+=angle; break;
      case 'DIMENSION': e.p1=rotPt(e.p1); e.p2=rotPt(e.p2); break;
      case 'LEADER': e.points=e.points.map(p=>rotPt(p)); break;
      case 'TAG': e.position=rotPt(e.position); break;
      case 'SPLINE': e.points=e.points.map(p=>rotPt(p)); break;
    }
  }
  
  scaleEntity(e, center, factor) {
    const scalePt=(p)=>center.add(p.sub(center).mul(factor));
    switch(e.type) {
      case 'LINE': e.p1=scalePt(e.p1); e.p2=scalePt(e.p2); break;
      case 'POLYLINE': e.points=e.points.map(p=>scalePt(p)); break;
      case 'RECTANGLE': e.p1=scalePt(e.p1); e.p2=scalePt(e.p2); break;
      case 'CIRCLE': e.center=scalePt(e.center); e.radius*=factor; break;
      case 'ARC': e.center=scalePt(e.center); e.radius*=factor; break;
      case 'ELLIPSE': e.center=scalePt(e.center); e.rx*=factor; e.ry*=factor; break;
      case 'POLYGON': e.center=scalePt(e.center); e.radius*=factor; break;
      case 'TEXT': e.position=scalePt(e.position); e.height*=factor; break;
      case 'DIMENSION': e.p1=scalePt(e.p1); e.p2=scalePt(e.p2); break;
      case 'LEADER': e.points=e.points.map(p=>scalePt(p)); break;
      case 'TAG': e.position=scalePt(e.position); e.radius*=factor; break;
      case 'SPLINE': e.points=e.points.map(p=>scalePt(p)); break;
    }
  }
  
  offsetEntity(e, dist, side) {
    switch(e.type) {
      case 'CIRCLE': return new CircleEntity(e.center.clone(), e.radius+dist);
      case 'LINE': {
        const d=e.p2.sub(e.p1).normalize();
        const perp=new Vec2(-d.y,d.x);
        const dot=side.sub(e.p1.midpoint(e.p2)).dot(perp);
        const off=perp.mul(dot>0?dist:-dist);
        return new LineEntity(e.p1.add(off), e.p2.add(off));
      }
      case 'RECTANGLE': {
        const cx=(e.p1.x+e.p2.x)/2, cy=(e.p1.y+e.p2.y)/2;
        const hw=Math.abs(e.p2.x-e.p1.x)/2+dist, hh=Math.abs(e.p2.y-e.p1.y)/2+dist;
        return new RectangleEntity(new Vec2(cx-hw,cy-hh), new Vec2(cx+hw,cy+hh));
      }
      default: return null;
    }
  }
  
  trimEntity(target, cuttingEdges, clickPt) {
    // Simple trim for lines
    if(target.type==='LINE' && cuttingEdges.length) {
      const ce=cuttingEdges[0];
      if(ce.type==='LINE') {
        const int=this.lineIntersection(target.p1,target.p2,ce.p1,ce.p2);
        if(int) {
          const oldP1=target.p1.clone(), oldP2=target.p2.clone();
          const d1=int.dist(target.p1), d2=int.dist(target.p2);
          const dc1=int.dist(clickPt);
          if(d1<d2) {
            if(clickPt.dist(target.p1)<clickPt.dist(target.p2)) target.p1=int;
            else target.p2=int;
          } else {
            if(clickPt.dist(target.p2)<clickPt.dist(target.p1)) target.p2=int;
            else target.p1=int;
          }
        }
      }
    }
  }
  
  createFillet(e1, e2, radius) {
    // Simple fillet between two lines
    if(e1.type==='LINE' && e2.type==='LINE') {
      const int=this.lineIntersection(e1.p1,e1.p2,e2.p1,e2.p2);
      if(!int) return;
      
      const d1=e1.p2.sub(e1.p1).normalize();
      const d2=e2.p2.sub(e2.p1).normalize();
      
      // Find closest endpoints to intersection
      const ep1=int.dist(e1.p1)<int.dist(e1.p2)?e1.p1:e1.p2;
      const ep2=int.dist(e2.p1)<int.dist(e2.p2)?e2.p1:e2.p2;
      
      const dir1=ep1.sub(int).normalize();
      const dir2=ep2.sub(int).normalize();
      
      const halfAngle=Math.acos(Math.max(-1,Math.min(1,dir1.dot(dir2))))/2;
      const tanDist=radius/Math.tan(halfAngle);
      
      const fp1=int.add(dir1.mul(tanDist));
      const fp2=int.add(dir2.mul(tanDist));
      
      // Trim original lines
      if(int.dist(e1.p1)<int.dist(e1.p2)) e1.p1=fp1; else e1.p2=fp1;
      if(int.dist(e2.p1)<int.dist(e2.p2)) e2.p1=fp2; else e2.p2=fp2;
      
      // Add arc
      const arcCenter=this.findArcCenter(fp1,dir1.mul(-1),fp2,dir2.mul(-1),radius);
      if(arcCenter) {
        const sa=Math.atan2(fp1.y-arcCenter.y,fp1.x-arcCenter.x);
        const ea=Math.atan2(fp2.y-arcCenter.y,fp2.x-arcCenter.x);
        const arc=new ArcEntity(arcCenter,radius,sa,ea);
        this.applyCurrentProps(arc);
        this.entities.push(arc);
        this.undoManager.push({type:'add', entity:arc});
      }
      this.updateEntityCount();
      this.cmdLog('Fillet created.');
    }
  }
  
  findArcCenter(p1,d1,p2,d2,r) {
    // Find center of arc tangent to two lines at given points
    const perp1=new Vec2(-d1.y,d1.x).mul(r);
    const perp2=new Vec2(-d2.y,d2.x).mul(r);
    // Try all combinations
    for(const s1 of [1,-1]) {
      for(const s2 of [1,-1]) {
        const c1=p1.add(perp1.mul(s1));
        const c2=p2.add(perp2.mul(s2));
        if(c1.dist(c2)<r*0.1) return c1;
      }
    }
    // Fallback: midpoint-based
    const mid=p1.midpoint(p2);
    return mid;
  }
  
  lineIntersection(a1,a2,b1,b2) {
    const d1=a2.sub(a1), d2=b2.sub(b1);
    const cross=d1.cross(d2);
    if(Math.abs(cross)<1e-10) return null;
    const t=a1.sub(b1).cross(d2)/cross; // wrong formula, let me fix
    const s=(b1.sub(a1)).cross(d2)/(-cross);
    // Actually use standard formula
    const denom=(a1.x-a2.x)*(b1.y-b2.y)-(a1.y-a2.y)*(b1.x-b2.x);
    if(Math.abs(denom)<1e-10) return null;
    const t2=((a1.x-b1.x)*(b1.y-b2.y)-(a1.y-b1.y)*(b1.x-b2.x))/denom;
    return new Vec2(a1.x+t2*(a2.x-a1.x), a1.y+t2*(a2.y-a1.y));
  }
  
  // ---- Serialization ----
  serializeEntity(e) {
    return JSON.parse(JSON.stringify(e));
  }
  
  applyCurrentProps(e) {
    e.layer=this.currentLayer;
    e.color=this.currentColor;
    e.linetype=this.currentLinetype;
    e.lineweight=this.currentLineweight;
  }
  
  // ---- Preview Drawing ----
  drawPreviewLine(p1, p2) {
    const ctx=this.ctx;
    ctx.save();
    ctx.strokeStyle='#4a9eff';
    ctx.lineWidth=1;
    ctx.setLineDash([4,4]);
    const a=this.transform.worldToScreen(p1), b=this.transform.worldToScreen(p2);
    ctx.beginPath(); ctx.moveTo(a.x,a.y); ctx.lineTo(b.x,b.y); ctx.stroke();
    ctx.restore();
  }
  
  drawPreviewPolyline(points) {
    if(points.length<2) return;
    const ctx=this.ctx;
    ctx.save();
    ctx.strokeStyle='#4a9eff';
    ctx.lineWidth=1;
    ctx.setLineDash([4,4]);
    ctx.beginPath();
    const s0=this.transform.worldToScreen(points[0]);
    ctx.moveTo(s0.x,s0.y);
    for(let i=1;i<points.length;i++) { const s=this.transform.worldToScreen(points[i]); ctx.lineTo(s.x,s.y); }
    ctx.stroke();
    ctx.restore();
  }
  
  drawPreviewRect(p1, p2) {
    const ctx=this.ctx;
    ctx.save();
    ctx.strokeStyle='#4a9eff';
    ctx.lineWidth=1;
    ctx.setLineDash([4,4]);
    const a=this.transform.worldToScreen(p1), b=this.transform.worldToScreen(p2);
    ctx.beginPath();
    ctx.rect(Math.min(a.x,b.x),Math.min(a.y,b.y),Math.abs(b.x-a.x),Math.abs(b.y-a.y));
    ctx.stroke();
    ctx.restore();
  }
  
  drawPreviewCircle(center, radius) {
    const ctx=this.ctx;
    ctx.save();
    ctx.strokeStyle='#4a9eff';
    ctx.lineWidth=1;
    ctx.setLineDash([4,4]);
    const c=this.transform.worldToScreen(center);
    ctx.beginPath(); ctx.arc(c.x,c.y,radius*this.transform.scale,0,Math.PI*2); ctx.stroke();
    // Radius line
    ctx.beginPath(); ctx.moveTo(c.x,c.y); ctx.lineTo(c.x+radius*this.transform.scale,c.y); ctx.stroke();
    ctx.restore();
  }
  
  drawPreviewArc(center, wp) {
    const ctx=this.ctx;
    ctx.save();
    ctx.strokeStyle='#4a9eff';
    ctx.lineWidth=1;
    ctx.setLineDash([4,4]);
    const c=this.transform.worldToScreen(center);
    const r=center.dist(wp)*this.transform.scale;
    
    if(!this.toolState.startAngle) {
      ctx.beginPath(); ctx.arc(c.x,c.y,r,0,Math.PI*2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(c.x,c.y); ctx.lineTo(c.x+r,c.y); ctx.stroke();
    } else {
      const ea=Math.atan2(wp.y-center.y, wp.x-center.x);
      ctx.beginPath(); ctx.arc(c.x,c.y,r,-ea,-this.toolState.startAngle); ctx.stroke();
    }
    ctx.restore();
  }
  
  drawPreviewEllipse(center, rx, wp) {
    const ctx=this.ctx;
    ctx.save();
    ctx.strokeStyle='#4a9eff';
    ctx.lineWidth=1;
    ctx.setLineDash([4,4]);
    const c=this.transform.worldToScreen(center);
    const dir=new Vec2(Math.cos(this.toolState.rotation), Math.sin(this.toolState.rotation));
    const perp=new Vec2(-dir.y,dir.x);
    const d=wp.sub(center);
    const ry=Math.abs(d.dot(perp));
    ctx.beginPath();
    ctx.ellipse(c.x,c.y,rx*this.transform.scale,ry*this.transform.scale,this.toolState.rotation,0,Math.PI*2);
    ctx.stroke();
    ctx.restore();
  }
  
  drawPreviewPolygon(center, radius) {
    const sides=this.toolState.sides||6;
    const ctx=this.ctx;
    ctx.save();
    ctx.strokeStyle='#4a9eff';
    ctx.lineWidth=1;
    ctx.setLineDash([4,4]);
    ctx.beginPath();
    for(let i=0;i<=sides;i++) {
      const a=Math.PI*2*i/sides-Math.PI/2;
      const p=this.transform.worldToScreen(new Vec2(center.x+radius*Math.cos(a),center.y+radius*Math.sin(a)));
      if(i===0) ctx.moveTo(p.x,p.y); else ctx.lineTo(p.x,p.y);
    }
    ctx.stroke();
    ctx.restore();
  }
  
  drawPreviewMove(wp) {
    const ctx=this.ctx;
    const offset=wp.sub(this.toolState.basePoint);
    ctx.save();
    ctx.strokeStyle='rgba(74,158,255,0.5)';
    ctx.lineWidth=1;
    ctx.setLineDash([4,4]);
    this.selectedEntities.forEach(e=>{
      const ghost=e.clone();
      this.moveEntity(ghost, offset);
      ghost.draw(ctx, this.transform);
    });
    ctx.restore();
  }
  
  drawPreviewMirror(wp) {
    const ctx=this.ctx;
    ctx.save();
    ctx.strokeStyle='rgba(74,158,255,0.3)';
    ctx.lineWidth=1;
    ctx.setLineDash([6,3]);
    const a=this.transform.worldToScreen(this.toolState.p1);
    const b=this.transform.worldToScreen(wp);
    ctx.beginPath(); ctx.moveTo(a.x,a.y); ctx.lineTo(b.x,b.y); ctx.stroke();
    ctx.restore();
  }
  
  drawPreviewDim(p1, p2, type) {
    const dim=new DimensionEntity(type, p1, p2);
    dim.textHeight=2.5; dim.precision=2; dim.offset=5;
    dim.color='#4a9eff';
    const ctx=this.ctx;
    ctx.save();
    ctx.strokeStyle='#4a9eff';
    ctx.fillStyle='#4a9eff';
    ctx.setLineDash([4,4]);
    dim.draw(ctx, this.transform);
    ctx.restore();
  }
  
  drawPreviewRotate(wp) {
    const ctx=this.ctx;
    const angle=Math.atan2(wp.y-this.toolState.basePoint.y, wp.x-this.toolState.basePoint.x);
    const refAngle=this.toolState.refAngle||angle;
    const rotAngle=angle-refAngle;
    ctx.save();
    ctx.strokeStyle='rgba(74,158,255,0.5)';
    ctx.setLineDash([4,4]);
    this.selectedEntities.forEach(e=>{
      const ghost=e.clone();
      this.rotateEntity(ghost, this.toolState.basePoint, rotAngle);
      ghost.draw(ctx, this.transform);
    });
    ctx.restore();
  }
  
  drawPreviewScale(wp) {
    const factor=wp.dist(this.toolState.basePoint)/(this.toolState.refDist||1);
    if(factor<0.001) return;
    const ctx=this.ctx;
    ctx.save();
    ctx.strokeStyle='rgba(74,158,255,0.5)';
    ctx.setLineDash([4,4]);
    this.selectedEntities.forEach(e=>{
      const ghost=e.clone();
      this.scaleEntity(ghost, this.toolState.basePoint, factor);
      ghost.draw(ctx, this.transform);
    });
    ctx.restore();
  }
  
  drawSnapMarker(snap) {
    const ctx=this.ctx;
    const sp=this.transform.worldToScreen(snap.point);
    ctx.save();
    ctx.strokeStyle='#ff0';
    ctx.lineWidth=2;
    const s=6;
    switch(snap.type) {
      case 'endpoint':
        ctx.strokeRect(sp.x-s,sp.y-s,s*2,s*2);
        break;
      case 'midpoint':
        ctx.beginPath();
        ctx.moveTo(sp.x,sp.y-s); ctx.lineTo(sp.x+s,sp.y+s); ctx.lineTo(sp.x-s,sp.y+s);
        ctx.closePath(); ctx.stroke();
        break;
      case 'center':
        ctx.beginPath(); ctx.arc(sp.x,sp.y,s,0,Math.PI*2); ctx.stroke();
        break;
      case 'quadrant':
        ctx.beginPath();
        ctx.moveTo(sp.x,sp.y-s); ctx.lineTo(sp.x+s,sp.y); ctx.lineTo(sp.x,sp.y+s); ctx.lineTo(sp.x-s,sp.y);
        ctx.closePath(); ctx.stroke();
        break;
      case 'perpendicular':
        ctx.beginPath();
        ctx.moveTo(sp.x, sp.y); ctx.lineTo(sp.x, sp.y-s*1.5);
        ctx.moveTo(sp.x, sp.y); ctx.lineTo(sp.x+s*1.5, sp.y);
        ctx.moveTo(sp.x, sp.y-s*0.7); ctx.lineTo(sp.x+s*0.7, sp.y-s*0.7); ctx.lineTo(sp.x+s*0.7, sp.y);
        ctx.stroke();
        break;
      case 'intersection':
        ctx.beginPath();
        ctx.moveTo(sp.x - s*1.2, sp.y - s*1.2); ctx.lineTo(sp.x + s*1.2, sp.y + s*1.2);
        ctx.moveTo(sp.x - s*1.2, sp.y + s*1.2); ctx.lineTo(sp.x + s*1.2, sp.y - s*1.2);
        ctx.stroke();
        break;
      default:
        ctx.beginPath(); ctx.arc(sp.x,sp.y,s,0,Math.PI*2); ctx.stroke();
    }
    ctx.restore();
  }
  
  // ---- Rendering ----
  render() {
    const ctx=this.ctx;
    const w=this.canvas.width, h=this.canvas.height;
    
    // Clear
    ctx.fillStyle='#2a2a3a';
    ctx.fillRect(0,0,w,h);
    
    // Grid
    if(this.showGrid) this.drawGrid();
    
    // Paper boundary (layout)
    this.drawPaperBoundary();
    
    // Entities
    ctx.lineCap='round';
    ctx.lineJoin='round';
    
    this.entities.forEach(e=>{
      if(!e.visible) return;
      const layer=this.layers.get(e.layer);
      if(layer && !layer.visible) return;
      
      ctx.save();
      ctx.strokeStyle=e.selected?'#ff4a6a':e.color;
      ctx.lineWidth=e.lineweight;
      
      // Linetype
      switch(e.linetype) {
        case 'dashed': ctx.setLineDash([8,4]); break;
        case 'dotted': ctx.setLineDash([2,4]); break;
        case 'dashdot': ctx.setLineDash([8,4,2,4]); break;
        default: ctx.setLineDash([]);
      }
      
      e.draw(ctx, this.transform);
      ctx.restore();
    });
    
    // Selection box
    if(this.selectionBox) {
      const a=this.transform.worldToScreen(this.selectionBox.start);
      const b=this.transform.worldToScreen(this.selectionBox.end);
      ctx.save();
      ctx.strokeStyle='#4a9eff';
      ctx.fillStyle='rgba(74,158,255,0.1)';
      ctx.lineWidth=1;
      ctx.setLineDash([4,4]);
      ctx.beginPath();
      ctx.rect(Math.min(a.x,b.x),Math.min(a.y,b.y),Math.abs(b.x-a.x),Math.abs(b.y-a.y));
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
    
    // Crosshair
    this.drawCrosshair();
    
    // Viewports
    this.viewports.forEach(vp=>{
      ctx.save();
      ctx.strokeStyle='#ffaa4a';
      ctx.lineWidth=1;
      ctx.setLineDash([6,3]);
      vp.draw(ctx, this.transform);
      ctx.restore();
    });
  }
  
  drawGrid() {
    const ctx=this.ctx;
    const tf=this.transform;
    const w=this.canvas.width, h=this.canvas.height;
    
    // Calculate grid spacing based on zoom
    let gridStep=this.gridSize;
    const screenStep=gridStep*tf.scale;
    if(screenStep<10) gridStep*=Math.ceil(10/screenStep);
    if(screenStep>100) gridStep/=Math.ceil(screenStep/100);
    
    const topLeft=tf.screenToWorld(new Vec2(0,0));
    const bottomRight=tf.screenToWorld(new Vec2(w,h));
    
    const startX=Math.floor(Math.min(topLeft.x,bottomRight.x)/gridStep)*gridStep;
    const endX=Math.ceil(Math.max(topLeft.x,bottomRight.x)/gridStep)*gridStep;
    const startY=Math.floor(Math.min(topLeft.y,bottomRight.y)/gridStep)*gridStep;
    const endY=Math.ceil(Math.max(topLeft.y,bottomRight.y)/gridStep)*gridStep;
    
    ctx.save();
    ctx.strokeStyle='rgba(255,255,255,0.06)';
    ctx.lineWidth=0.5;
    
    ctx.beginPath();
    for(let x=startX;x<=endX;x+=gridStep) {
      const s1=tf.worldToScreen(new Vec2(x,startY));
      const s2=tf.worldToScreen(new Vec2(x,endY));
      ctx.moveTo(s1.x,s1.y); ctx.lineTo(s2.x,s2.y);
    }
    for(let y=startY;y<=endY;y+=gridStep) {
      const s1=tf.worldToScreen(new Vec2(startX,y));
      const s2=tf.worldToScreen(new Vec2(endX,y));
      ctx.moveTo(s1.x,s1.y); ctx.lineTo(s2.x,s2.y);
    }
    ctx.stroke();
    
    // Origin axes
    const ox=tf.worldToScreen(new Vec2(0,0));
    ctx.strokeStyle='rgba(255,80,80,0.3)';
    ctx.lineWidth=1;
    ctx.beginPath();
    ctx.moveTo(0,ox.y); ctx.lineTo(w,ox.y);
    ctx.stroke();
    ctx.strokeStyle='rgba(80,255,80,0.3)';
    ctx.beginPath();
    ctx.moveTo(ox.x,0); ctx.lineTo(ox.x,h);
    ctx.stroke();
    
    ctx.restore();
  }
  
  drawPaperBoundary() {
    const ctx=this.ctx;
    const tf=this.transform;
    const pw=this.paperSize.w, ph=this.paperSize.h;
    const p1=tf.worldToScreen(new Vec2(0,0));
    const p2=tf.worldToScreen(new Vec2(pw,ph));
    
    ctx.save();
    ctx.strokeStyle='rgba(255,170,74,0.2)';
    ctx.lineWidth=1;
    ctx.setLineDash([8,4]);
    ctx.beginPath();
    ctx.rect(Math.min(p1.x,p2.x),Math.min(p1.y,p2.y),Math.abs(p2.x-p1.x),Math.abs(p2.y-p1.y));
    ctx.stroke();
    ctx.restore();
  }
  
  drawCrosshair() {
    const ctx=this.ctx;
    const sp=this.mouseScreen;
    const size=15;
    
    ctx.save();
    ctx.strokeStyle='rgba(255,255,255,0.4)';
    ctx.lineWidth=0.5;
    ctx.beginPath();
    ctx.moveTo(sp.x-size,sp.y); ctx.lineTo(sp.x+size,sp.y);
    ctx.moveTo(sp.x,sp.y-size); ctx.lineTo(sp.x,sp.y+size);
    ctx.stroke();
    ctx.restore();
  }
  
  // ---- Command Line ----
  processCommand(cmd) {
    if(!cmd) return;
    this.cmdLog(`> ${cmd}`);
    
    const parts=cmd.split(/[\s,]+/);
    const c=parts[0].toUpperCase();
    
    // Check if it's a coordinate input
    if(parts.length>=2 && !isNaN(parseFloat(parts[0]))) {
      const x=parseFloat(parts[0]);
      const y=parseFloat(parts[1]);
      const wp=new Vec2(x,y);
      this.handleToolClick(wp, this.transform.worldToScreen(wp), {});
      return;
    }
    
    // Relative coordinate
    if(cmd.startsWith('@') && this.lastPoint) {
      const rel=cmd.substring(1).split(/[\s,]+/);
      if(rel.length>=2) {
        const dx=parseFloat(rel[0])||0;
        const dy=parseFloat(rel[1])||0;
        const wp=this.lastPoint.add(new Vec2(dx,dy));
        this.handleToolClick(wp, this.transform.worldToScreen(wp), {});
        return;
      }
    }
    
    // Polar coordinate
    if(cmd.startsWith('<') || (this.lastPoint && cmd.includes('<'))) {
      // Handle polar: @dist<angle
      let input=cmd;
      if(input.startsWith('@')) input=input.substring(1);
      const polarParts=input.split('<');
      if(polarParts.length===2 && this.lastPoint) {
        const dist=parseFloat(polarParts[0])||0;
        const angle=(parseFloat(polarParts[1])||0)*Math.PI/180;
        const wp=this.lastPoint.add(new Vec2(dist*Math.cos(angle),dist*Math.sin(angle)));
        this.handleToolClick(wp, this.transform.worldToScreen(wp), {});
        return;
      }
    }
    
    // Command aliases
    const commands={
      'L':'line','LINE':'line','PL':'polyline','POLYLINE':'polyline',
      'REC':'rectangle','RECTANGLE':'rectangle','C':'circle','CIRCLE':'circle',
      'A':'arc','ARC':'arc','EL':'ellipse','ELLIPSE':'ellipse',
      'POL':'polygon','POLYGON':'polygon','SPL':'spline','SPLINE':'spline',
      'M':'move','MOVE':'move','CO':'copy','COPY':'copy','CP':'copy',
      'MI':'mirror','MIRROR':'mirror','O':'offset','OFFSET':'offset',
      'TR':'trim','TRIM':'trim','EX':'extend','EXTEND':'extend',
      'F':'fillet','FILLET':'fillet','RO':'rotate','ROTATE':'rotate',
      'SC':'scale','SCALE':'scale','AR':'array','ARRAY':'array',
      'X':'explode','EXPLODE':'explode','CHA':'chamfer','CHAMFER':'chamfer',
      'T':'text','TEXT':'text','MT':'mtext','MTEXT':'mtext',
      'LE':'leader','LEADER':'leader',
      'DAL':'dimAligned','DLI':'dimLinear','DRA':'dimRadius','DAN':'dimAngular',
      'E':'erase','ERASE':'erase','DEL':'erase',
      'U':'undo','UNDO':'undo','REDO':'redo',
      'Z':'zoom','ZOOM':'zoom',
      'LA':'layer','LAYER':'layer',
      'OS':'osnap','OSNAP':'osnap',
    };
    
    const tool=commands[c];
    if(tool) {
      if(tool==='undo') { this.undo(); return; }
      if(tool==='redo') { this.redo(); return; }
      if(tool==='zoom') {
        if(parts[1]?.toUpperCase()==='E'||parts[1]?.toUpperCase()==='EXTENTS') this.zoomExtents();
        return;
      }
      if(tool==='layer') { this.showDockTab('right','layers'); return; }
      if(tool==='osnap') { this.toggleSnap(); return; }
      this.setTool(tool);
      return;
    }
    
    // Finish polyline/spline
    if(c==='' || cmd==='') {
      if(this.currentTool==='polyline' && this.toolState.points?.length>=2) {
        const poly=new PolylineEntity(this.toolState.points);
        poly.closed=false;
        this.applyCurrentProps(poly);
        this.entities.push(poly);
        this.undoManager.push({type:'add', entity:poly});
        this.updateEntityCount();
        this.cmdLog('Polyline created.');
        this.setTool('select');
        return;
      }
      if(this.currentTool==='spline' && this.toolState.points?.length>=2) {
        const spl=new SplineEntity(this.toolState.points);
        this.applyCurrentProps(spl);
        this.entities.push(spl);
        this.undoManager.push({type:'add', entity:spl});
        this.updateEntityCount();
        this.cmdLog('Spline created.');
        this.setTool('select');
        return;
      }
    }
    
    this.cmdLog(`Unknown command: ${cmd}. Press F1 for help.`);
  }
  
  cmdLog(msg) {
    const output=document.getElementById('cmdOutput');
    const div=document.createElement('div');
    div.textContent=msg;
    output.appendChild(div);
    output.scrollTop=output.scrollHeight;
  }
  
  // ---- Undo/Redo ----
  undo() {
    const action=this.undoManager.undo();
    if(!action) { this.cmdLog('Nothing to undo.'); return; }
    
    switch(action.type) {
      case 'add':
        this.entities=this.entities.filter(e=>e.id!==action.entity.id);
        break;
      case 'add_batch':
        action.entities.forEach(e=>{this.entities=this.entities.filter(en=>en.id!==e.id);});
        break;
      case 'delete':
        action.entities.forEach(e=>this.entities.push(e));
        break;
      case 'modify':
        action.entity[action.prop]=action.oldVal;
        break;
      case 'modify_batch':
        action.changes.forEach(ch=>{
          const ent=this.entities.find(e=>e.id===ch.entity.id);
          if(ent) Object.assign(ent, ch.oldData);
        });
        break;
      case 'explode':
        this.entities=this.entities.filter(e=>!action.added.find(a=>a.id===e.id));
        this.entities.push(action.removed);
        break;
    }
    this.updateEntityCount();
    this.render();
    this.cmdLog('Undo.');
  }
  
  redo() {
    const action=this.undoManager.redo();
    if(!action) { this.cmdLog('Nothing to redo.'); return; }
    
    switch(action.type) {
      case 'add':
        this.entities.push(action.entity);
        break;
      case 'add_batch':
        action.entities.forEach(e=>this.entities.push(e));
        break;
      case 'delete':
        action.entities.forEach(e=>{this.entities=this.entities.filter(en=>en.id!==e.id);});
        break;
      case 'modify':
        action.entity[action.prop]=action.newVal;
        break;
      case 'modify_batch':
        action.changes.forEach(ch=>{
          const ent=this.entities.find(e=>e.id===ch.entity.id);
          if(ent) Object.assign(ent, ch.newData);
        });
        break;
      case 'explode':
        this.entities=this.entities.filter(e=>e.id!==action.removed.id);
        action.added.forEach(e=>this.entities.push(e));
        break;
    }
    this.updateEntityCount();
    this.render();
    this.cmdLog('Redo.');
  }
  
  // ---- File Operations ----
  newFile() {
    if(this.entities.length>0) {
      if(!confirm('Discard current drawing?')) return;
    }
    this.entities=[];
    this.undoManager=new UndoManager();
    this.selectedEntities=[];
    this.fileName='untitled.dxf';
    this.viewports=[];
    this.updateEntityCount();
    this.updatePropertiesPanel();
    this.render();
    this.cmdLog('New drawing created.');
  }
  
  openFile() {
    const input=document.createElement('input');
    input.type='file';
    input.accept='.dxf,.DXF';
    input.onchange=(e)=>{
      const file=e.target.files[0];
      if(!file) return;
      const reader=new FileReader();
      reader.onload=(ev)=>{
        try {
          const result=DXFHandler.parse(ev.target.result);
          this.entities=result.entities;
          result.layers.forEach((l,name)=>{
            if(!this.layers.has(name)) this.layers.set(name,l);
          });
          this.fileName=file.name;
          this.undoManager=new UndoManager();
          this.selectedEntities=[];
          this.updateLayerUI();
          this.updateEntityCount();
          this.zoomExtents();
          this.render();
          this.cmdLog(`Opened: ${file.name} (${this.entities.length} entities)`);
        } catch(err) {
          this.cmdLog(`Error opening file: ${err.message}`);
          alert('Error parsing DXF file: '+err.message);
        }
      };
      reader.readAsText(file);
    };
    input.click();
  }
  
  saveFile() {
    this.saveFileAs();
  }
  
  saveFileAs() {
    const dxf=DXFHandler.write(this.entities, this.layers);
    const blob=new Blob([dxf],{type:'application/dxf'});
    const url=URL.createObjectURL(blob);
    const a=document.createElement('a');
    a.href=url;
    a.download=this.fileName||'drawing.dxf';
    a.click();
    URL.revokeObjectURL(url);
    this.cmdLog(`Saved: ${this.fileName}`);
  }
  
  importDXF() { this.openFile(); }
  
  exportDXF() { this.saveFileAs(); }
  
  // ---- View Operations ----
  zoomExtents() {
    if(!this.entities.length) {
      this.transform=new Transform();
      this.transform.offsetX=this.canvas.width/2;
      this.transform.offsetY=this.canvas.height/2;
      this.render();
      return;
    }
    let mnx=Infinity,mny=Infinity,mxx=-Infinity,mxy=-Infinity;
    this.entities.forEach(e=>{
      const b=e.getBounds();
      mnx=Math.min(mnx,b.min.x); mny=Math.min(mny,b.min.y);
      mxx=Math.max(mxx,b.max.x); mxy=Math.max(mxy,b.max.y);
    });
    const dw=mxx-mnx||1, dh=mxy-mny||1;
    const margin=40;
    const scaleX=(this.canvas.width-margin*2)/dw;
    const scaleY=(this.canvas.height-margin*2)/dh;
    this.transform.scale=Math.min(scaleX,scaleY);
    const cx=(mnx+mxx)/2, cy=(mny+mxy)/2;
    this.transform.offsetX=this.canvas.width/2-cx*this.transform.scale;
    this.transform.offsetY=this.canvas.height/2+cy*this.transform.scale;
    this.render();
    document.getElementById('zoomLevel').textContent=`Zoom: ${(this.transform.scale/10*100).toFixed(0)}%`;
  }
  
  zoomIn() {
    const c=new Vec2(this.canvas.width/2,this.canvas.height/2);
    this.transform.zoom(1.5,c);
    this.render();
  }
  
  zoomOut() {
    const c=new Vec2(this.canvas.width/2,this.canvas.height/2);
    this.transform.zoom(1/1.5,c);
    this.render();
  }
  
  toggleGrid() {
    this.showGrid=!this.showGrid;
    document.getElementById('gridBtn').classList.toggle('active',this.showGrid);
    this.render();
  }
  
  toggleSnap() {
    this.snapSystem.enabled=!this.snapSystem.enabled;
    document.getElementById('snapBtn').classList.toggle('active',this.snapSystem.enabled);
    this.cmdLog(`Object Snap: ${this.snapSystem.enabled?'ON':'OFF'}`);
  }
  
  toggleOrtho() {
    this.orthoMode=!this.orthoMode;
    document.getElementById('orthoBtn').classList.toggle('active',this.orthoMode);
    this.cmdLog(`Ortho: ${this.orthoMode?'ON':'OFF'}`);
  }
  
  togglePolar() {
    this.polarMode=!this.polarMode;
    document.getElementById('polarBtn').classList.toggle('active',this.polarMode);
  }
  
  // ---- Layer Management ----
  addLayer() {
    const name=prompt('Layer name:','Layer_'+(this.layers.size));
    if(!name || this.layers.has(name)) return;
    const colors=['#ff0000','#ffff00','#00ff00','#00ffff','#0000ff','#ff00ff','#ffffff','#ff8800','#88ff00'];
    const color=colors[this.layers.size%colors.length];
    this.layers.set(name, new Layer(name,color));
    this.updateLayerUI();
    this.cmdLog(`Layer "${name}" created.`);
  }
  
  deleteLayer() {
    if(this.layers.size<=1) { this.cmdLog('Cannot delete the last layer.'); return; }
    const name=prompt('Delete layer:','');
    if(!name || !this.layers.has(name) || name==='0') { this.cmdLog('Invalid layer.'); return; }
    this.layers.delete(name);
    // Move entities to layer 0
    this.entities.forEach(e=>{if(e.layer===name) e.layer='0';});
    if(this.currentLayer===name) this.setCurrentLayer('0');
    this.updateLayerUI();
    this.render();
  }
  
  setCurrentLayer(name) {
    this.currentLayer=name;
    document.getElementById('toolbarLayer').value=name;
  }
  
  setCurrentColor(color) { this.currentColor=color; }
  setCurrentLinetype(lt) { this.currentLinetype=lt; }
  setCurrentLineweight(lw) { this.currentLineweight=parseFloat(lw); }
  
  updateLayerUI() {
    // Toolbar dropdown
    const sel=document.getElementById('toolbarLayer');
    sel.innerHTML='';
    this.layers.forEach((l,name)=>{
      const opt=document.createElement('option');
      opt.value=name; opt.textContent=name;
      if(name===this.currentLayer) opt.selected=true;
      sel.appendChild(opt);
    });
    
    // Layer panel
    const list=document.getElementById('layerList');
    list.innerHTML='';
    this.layers.forEach((l,name)=>{
      const div=document.createElement('div');
      div.className='layer-item'+(name===this.currentLayer?' active':'');
      div.innerHTML=`
        <div class="layer-vis ${l.visible?'':'hidden'}" onclick="event.stopPropagation();app.toggleLayerVisibility('${name}')" title="Toggle visibility">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            ${l.visible?'<path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/>':'<path d="M17.94 17.94A10.07 10.07 0 0112 20c-7 0-11-8-11-8a18.45 18.45 0 015.06-5.94M9.9 4.24A9.12 9.12 0 0112 4c7 0 11 8 11 8a18.5 18.5 0 01-2.16 3.19m-6.72-1.07a3 3 0 11-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/>'}
          </svg>
        </div>
        <div class="layer-color" style="background:${l.color}" onclick="event.stopPropagation();app.changeLayerColor('${name}')" title="Change color"></div>
        <span class="layer-name">${name}</span>
      `;
      div.onclick=()=>{ this.setCurrentLayer(name); this.updateLayerUI(); };
      list.appendChild(div);
    });
  }
  
  toggleLayerVisibility(name) {
    const l=this.layers.get(name);
    if(l) { l.visible=!l.visible; this.updateLayerUI(); this.render(); }
  }
  
  changeLayerColor(name) {
    const l=this.layers.get(name);
    if(!l) return;
    const input=document.createElement('input');
    input.type='color';
    input.value=l.color;
    input.onchange=()=>{
      l.color=input.value;
      this.updateLayerUI();
      this.render();
    };
    input.click();
  }
  
  // ---- Layout / Print ----
  setPaperPreset(preset) {
    const sizes={
      'A4':{w:297,h:210},'A3':{w:420,h:297},'A2':{w:594,h:420},
      'A1':{w:841,h:594},'A0':{w:1189,h:841},
      'Letter':{w:279,h:216},'ArchD':{w:914,h:610}
    };
    if(sizes[preset]) {
      this.paperSize=sizes[preset];
      document.getElementById('paperWidth').value=sizes[preset].w;
      document.getElementById('paperHeight').value=sizes[preset].h;
      this.render();
    }
  }
  
  addViewport() {
    this.cmdLog('Click two corners to define viewport on paper.');
    this.setTool('viewport');
    this.currentTool='viewport';
    this.toolState={};
  }
  
  printPDF() {
    this.printDialog();
  }
  
  printDialog() {
    const overlay=document.createElement('div');
    overlay.className='modal-overlay';
    overlay.innerHTML=`
      <div class="modal" style="min-width:500px;">
        <h3>Print / Export PDF</h3>
        <div class="modal-row">
          <label>Paper:</label>
          <span>${this.paperSize.w}mm × ${this.paperSize.h}mm</span>
        </div>
        <div class="modal-row">
          <label>Scale:</label>
          <select id="printDlgScale" style="flex:1;background:var(--bg-input);border:1px solid var(--border);border-radius:3px;padding:4px;color:var(--text-primary);">
            <option value="fit">Fit to Paper</option>
            <option value="1:1">1:1</option>
            <option value="1:2">1:2</option>
            <option value="1:5">1:5</option>
            <option value="1:10">1:10</option>
            <option value="1:20">1:20</option>
            <option value="1:50">1:50</option>
            <option value="1:100">1:100</option>
          </select>
        </div>
        <div class="modal-row">
          <label>Orientation:</label>
          <select id="printDlgOrient" style="flex:1;background:var(--bg-input);border:1px solid var(--border);border-radius:3px;padding:4px;color:var(--text-primary);">
            <option value="landscape">Landscape</option>
            <option value="portrait">Portrait</option>
          </select>
        </div>
        <div class="modal-row">
          <label>Preview:</label>
          <canvas id="printPreviewCanvas" width="300" height="200" style="border:1px solid var(--border);background:#fff;"></canvas>
        </div>
        <div class="modal-btns">
          <button class="modal-btn" onclick="this.closest('.modal-overlay').remove()">Cancel</button>
          <button class="modal-btn primary" onclick="app.doPrint();this.closest('.modal-overlay').remove()">Print / Export PDF</button>
        </div>
      </div>
    `;
    document.body.appendChild(overlay);
    
    // Draw preview
    setTimeout(()=>{
      const pc=document.getElementById('printPreviewCanvas');
      if(!pc) return;
      const pctx=pc.getContext('2d');
      pctx.fillStyle='#fff';
      pctx.fillRect(0,0,300,200);
      
      // Calculate bounds
      if(this.entities.length) {
        let mnx=Infinity,mny=Infinity,mxx=-Infinity,mxy=-Infinity;
        this.entities.forEach(e=>{
          const b=e.getBounds();
          mnx=Math.min(mnx,b.min.x); mny=Math.min(mny,b.min.y);
          mxx=Math.max(mxx,b.max.x); mxy=Math.max(mxy,b.max.y);
        });
        const dw=mxx-mnx||1, dh=mxy-mny||1;
        const scale=Math.min(280/dw,180/dh);
        const ox=150-(mnx+dw/2)*scale;
        const oy=100+(mny+dh/2)*scale;
        
        const tempTf=new Transform();
        tempTf.scale=scale;
        tempTf.offsetX=ox;
        tempTf.offsetY=oy;
        
        pctx.strokeStyle='#000';
        pctx.lineWidth=0.5;
        this.entities.forEach(e=>{
          pctx.save();
          pctx.strokeStyle=e.color==='#ffffff'?'#000':e.color;
          pctx.lineWidth=Math.max(0.3,e.lineweight*0.5);
          e.draw(pctx, tempTf);
          pctx.restore();
        });
      }
    },50);
  }
  
  doPrint() {
    // Create a new window with the drawing for printing
    const printWin=window.open('','_blank');
    if(!printWin) { alert('Please allow popups for printing.'); return; }
    
    const pw=this.paperSize.w*3.78; // mm to px approx
    const ph=this.paperSize.h*3.78;
    
    let entitiesSVG='';
    if(this.entities.length) {
      let mnx=Infinity,mny=Infinity,mxx=-Infinity,mxy=-Infinity;
      this.entities.forEach(e=>{
        const b=e.getBounds();
        mnx=Math.min(mnx,b.min.x); mny=Math.min(mny,b.min.y);
        mxx=Math.max(mxx,b.max.x); mxy=Math.max(mxy,b.max.y);
      });
      const dw=mxx-mnx||1, dh=mxy-mny||1;
      const margin=20;
      const scale=Math.min((pw-margin*2)/dw,(ph-margin*2)/dh);
      const ox=margin+(pw-margin*2-dw*scale)/2-mnx*scale;
      const oy=margin+(ph-margin*2-dh*scale)/2+mny*scale;
      
      const tempTf=new Transform();
      tempTf.scale=scale;
      tempTf.offsetX=ox;
      tempTf.offsetY=oy;
      
      // Render to offscreen canvas
      const offCanvas=document.createElement('canvas');
      offCanvas.width=pw; offCanvas.height=ph;
      const offCtx=offCanvas.getContext('2d');
      offCtx.fillStyle='#fff';
      offCtx.fillRect(0,0,pw,ph);
      
      offCtx.lineCap='round';
      offCtx.lineJoin='round';
      
      this.entities.forEach(e=>{
        offCtx.save();
        offCtx.strokeStyle=e.color==='#ffffff'?'#000':e.color;
        offCtx.lineWidth=Math.max(0.5,e.lineweight*0.5);
        switch(e.linetype) {
          case 'dashed': offCtx.setLineDash([8,4]); break;
          case 'dotted': offCtx.setLineDash([2,4]); break;
          case 'dashdot': offCtx.setLineDash([8,4,2,4]); break;
          default: offCtx.setLineDash([]);
        }
        e.draw(offCtx, tempTf);
        offCtx.restore();
      });
      
      const dataUrl=offCanvas.toDataURL('image/png');
      printWin.document.write(`
        <html><head><title>Print - Narra2D</title>
        <style>body{margin:0;display:flex;align-items:center;justify-content:center;min-height:100vh;background:#eee;}
        img{box-shadow:0 2px 10px rgba(0,0,0,0.2);}</style></head>
        <body><img src="${dataUrl}" style="width:${pw}px;height:${ph}px;" onload="window.print()">
        </body></html>
      `);
    }
  }
  
  // ---- Dock Tabs ----
  showDockTab(side, tab) {
    const dock=side==='left'?document.getElementById('leftDock'):document.getElementById('rightDock');
    const content=dock.querySelector('.dock-content');
    
    // Update tab UI
    dock.querySelectorAll('.dock-tab').forEach(t=>t.classList.remove('active'));
    event.target?.classList?.add('active');
    
    // Show/hide panels
    if(side==='left') {
      document.getElementById('drawToolsPanel').style.display=tab==='draw'?'':'none';
      document.getElementById('modifyToolsPanel').style.display=tab==='modify'?'':'none';
    } else {
      document.getElementById('annotationPanel').style.display=tab==='annotation'?'':'none';
      document.getElementById('layersPanel').style.display=tab==='layers'?'':'none';
      document.getElementById('layoutPanel').style.display=tab==='layout'?'':'none';
      document.getElementById('propertiesPanel').style.display=tab==='properties'?'':'none';
      if(tab==='layers') this.updateLayerUI();
    }
  }
  
  // ---- Properties Panel ----
  updatePropertiesPanel() {
    const panel=document.getElementById('propsContent');
    if(!this.selectedEntities.length) {
      panel.innerHTML='<div style="color:var(--text-dim);font-size:11px;text-align:center;padding:20px 0;">No selection</div>';
      return;
    }
    
    const e=this.selectedEntities[0];
    let html=`<div style="font-size:11px;color:var(--accent);margin-bottom:8px;">${e.type} (${this.selectedEntities.length} selected)</div>`;
    
    html+=`<div class="prop-row"><span class="prop-label">Layer:</span>
      <select class="prop-input" onchange="app.changeEntityProp('layer',this.value)">`;
    this.layers.forEach((l,name)=>{
      html+=`<option value="${name}" ${name===e.layer?'selected':''}>${name}</option>`;
    });
    html+=`</select></div>`;
    
    html+=`<div class="prop-row"><span class="prop-label">Color:</span>
      <input type="color" class="prop-input" value="${e.color}" style="height:24px;padding:1px;" onchange="app.changeEntityProp('color',this.value)"></div>`;
    
    html+=`<div class="prop-row"><span class="prop-label">Linetype:</span>
      <select class="prop-input" onchange="app.changeEntityProp('linetype',this.value)">
        ${(this.renderLinetypeOptionsHTML ? this.renderLinetypeOptionsHTML(e.linetype, true) : `
        <option value="ByLayer" ${e.linetype==='ByLayer'?'selected':''}>ByLayer</option>
        <option value="continuous" ${e.linetype==='continuous'?'selected':''}>Continuous</option>
        <option value="dashed" ${e.linetype==='dashed'?'selected':''}>Dashed</option>
        <option value="dotted" ${e.linetype==='dotted'?'selected':''}>Dotted</option>
        <option value="dashdot" ${e.linetype==='dashdot'?'selected':''}>Dash-dot</option>
        `)}
      </select></div>`;
    
    // Type-specific properties
    switch(e.type) {
      case 'LINE':
        html+=`<div class="prop-row"><span class="prop-label">X1:</span><input class="prop-input" type="number" value="${e.p1.x.toFixed(3)}" step="0.1" onchange="app.changeEntityCoord('p1','x',this.value)"></div>`;
        html+=`<div class="prop-row"><span class="prop-label">Y1:</span><input class="prop-input" type="number" value="${e.p1.y.toFixed(3)}" step="0.1" onchange="app.changeEntityCoord('p1','y',this.value)"></div>`;
        html+=`<div class="prop-row"><span class="prop-label">X2:</span><input class="prop-input" type="number" value="${e.p2.x.toFixed(3)}" step="0.1" onchange="app.changeEntityCoord('p2','x',this.value)"></div>`;
        html+=`<div class="prop-row"><span class="prop-label">Y2:</span><input class="prop-input" type="number" value="${e.p2.y.toFixed(3)}" step="0.1" onchange="app.changeEntityCoord('p2','y',this.value)"></div>`;
        html+=`<div class="prop-row"><span class="prop-label">Length:</span><input class="prop-input" value="${e.p1.dist(e.p2).toFixed(3)}" readonly></div>`;
        break;
      case 'CIRCLE':
        html+=`<div class="prop-row"><span class="prop-label">CX:</span><input class="prop-input" type="number" value="${e.center.x.toFixed(3)}" step="0.1" onchange="app.changeEntityCoord('center','x',this.value)"></div>`;
        html+=`<div class="prop-row"><span class="prop-label">CY:</span><input class="prop-input" type="number" value="${e.center.y.toFixed(3)}" step="0.1" onchange="app.changeEntityCoord('center','y',this.value)"></div>`;
        html+=`<div class="prop-row"><span class="prop-label">Radius:</span><input class="prop-input" type="number" value="${e.radius.toFixed(3)}" step="0.1" onchange="app.changeEntityProp('radius',parseFloat(this.value))"></div>`;
        break;
      case 'TEXT':
        html+=`<div class="prop-row"><span class="prop-label">Text:</span><input class="prop-input" value="${e.text}" onchange="app.changeEntityProp('text',this.value)"></div>`;
        html+=`<div class="prop-row"><span class="prop-label">Height:</span><input class="prop-input" type="number" value="${e.height.toFixed(2)}" step="0.1" onchange="app.changeEntityProp('height',parseFloat(this.value))"></div>`;
        break;
    }
    
    panel.innerHTML=html;
  }
  
  changeEntityProp(prop, value) {
    this.selectedEntities.forEach(e=>{
      const old=e[prop];
      e[prop]=value;
      this.undoManager.push({type:'modify', entity:e, prop, oldVal:old, newVal:value});
    });
    this.render();
  }
  
  changeEntityCoord(pointProp, axis, value) {
    this.selectedEntities.forEach(e=>{
      const v=parseFloat(value)||0;
      const old=e[pointProp][axis];
      e[pointProp][axis]=v;
      this.render();
    });
  }
  
  // ---- Utility ----
  updateEntityCount() {
    document.getElementById('entityCount').textContent=`Entities: ${this.entities.length}`;
  }
  
  showAbout() {
    const overlay=document.createElement('div');
    overlay.className='modal-overlay';
    overlay.onclick=(e)=>{if(e.target===overlay)overlay.remove();};
    overlay.innerHTML=`
      <div class="modal" style="text-align:center;">
        <h3 style="color:var(--accent);">Narra2D</h3>
        <p style="margin:8px 0;color:var(--text-secondary);">Professional 2D CAD Application</p>
        <p style="font-size:11px;color:var(--text-dim);">Version 0.1.0-beta.42</p>
        <p style="font-size:11px;color:var(--text-dim);margin-top:8px;">DXF compatible • Open Source</p>
        <p style="font-size:11px;color:var(--text-dim);">Created by David Paul Sales • Apache 2.0 License</p>
        <div class="modal-btns" style="justify-content:center;">
          <button class="modal-btn primary" onclick="this.closest('.modal-overlay').remove()">OK</button>
        </div>
      </div>
    `;
    document.body.appendChild(overlay);
  }
  
  showShortcuts() {
    const overlay=document.createElement('div');
    overlay.className='modal-overlay';
    overlay.onclick=(e)=>{if(e.target===overlay)overlay.remove();};
    overlay.innerHTML=`
      <div class="modal" style="min-width:400px;">
        <h3>Keyboard Shortcuts</h3>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:4px;font-size:11px;max-height:400px;overflow-y:auto;">
          <div><b>L</b> - Line</div><div><b>PL</b> - Polyline</div>
          <div><b>REC</b> - Rectangle</div><div><b>C</b> - Circle</div>
          <div><b>A</b> - Arc</div><div><b>EL</b> - Ellipse</div>
          <div><b>POL</b> - Polygon</div><div><b>M</b> - Move</div>
          <div><b>CO</b> - Copy</div><div><b>MI</b> - Mirror</div>
          <div><b>O</b> - Offset</div><div><b>TR</b> - Trim</div>
          <div><b>F</b> - Fillet</div><div><b>RO</b> - Rotate</div>
          <div><b>SC</b> - Scale</div><div><b>X</b> - Explode</div>
          <div><b>E</b> - Erase</div><div><b>T</b> - Text</div>
          <div><b>Ctrl+Z</b> - Undo</div><div><b>Ctrl+Y</b> - Redo</div>
          <div><b>Ctrl+S</b> - Save</div><div><b>Ctrl+O</b> - Open</div>
          <div><b>F3</b> - Object Snap</div><div><b>F7</b> - Grid</div>
          <div><b>F8</b> - Ortho</div><div><b>Space</b> - Command Line</div>
          <div><b>Esc</b> - Cancel</div><div><b>Del</b> - Delete</div>
          <div><b>Mouse Wheel</b> - Zoom</div><div><b>Middle Click</b> - Pan</div>
          <div><b>Enter</b> - Finish polyline</div><div><b>@dx,dy</b> - Relative coord</div>
          <div><b>@dist&lt;angle</b> - Polar coord</div><div><b>ZE</b> - Zoom Extents</div>
        </div>
        <div class="modal-btns"><button class="modal-btn primary" onclick="this.closest('.modal-overlay').remove()">Close</button></div>
      </div>
    `;
    document.body.appendChild(overlay);
  }
}

// ---- Initialize Application ----
const app = new CADApplication();
window.app = app;

// Handle viewport tool separately
const origHandleClick = app.handleToolClick.bind(app);
app.handleToolClick = function(wp, sp, e) {
  if(this.currentTool === 'viewport') {
    if(!this.toolState.p1) {
      this.toolState.p1 = wp.clone();
      document.getElementById('cmdPrompt').textContent = 'Specify second corner:';
    } else {
      const vp = new ViewportEntity(this.toolState.p1, wp.clone(), new Vec2(0,0), 1);
      this.viewports.push(vp);
      this.setTool('select');
      this.cmdLog('Viewport created.');
      this.updateViewportList();
    }
    return;
  }
  origHandleClick(wp, sp, e);
};

app.updateViewportList = function() {
  const list = document.getElementById('viewportList');
  list.innerHTML = '';
  this.viewports.forEach((vp, i) => {
    const div = document.createElement('div');
    div.className = 'layer-item';
    div.innerHTML = `<span class="layer-name">Viewport ${i+1}</span>
      <span style="cursor:pointer;color:var(--danger);font-size:10px;" onclick="event.stopPropagation();app.removeViewport(${i})">✕</span>`;
    list.appendChild(div);
  });
};

app.removeViewport = function(i) {
  this.viewports.splice(i, 1);
  this.updateViewportList();
  this.render();
};

// Paper size inputs
document.getElementById('paperWidth').addEventListener('change', function() {
  app.paperSize.w = parseFloat(this.value) || 297;
  app.render();
});
document.getElementById('paperHeight').addEventListener('change', function() {
  app.paperSize.h = parseFloat(this.value) || 210;
  app.render();
});

// Initialize rotate tool with reference angle tracking
const origRotateClick = app.handleRotate.bind(app);
app.handleRotate = function(wp) {
  if(!this.selectedEntities.length && !this.toolState.basePoint) {
    const hit = this.hitTestEntities(wp);
    if(hit) { hit.selected = true; this.updateSelection(); }
    return;
  }
  if(!this.toolState.basePoint) {
    this.toolState.basePoint = wp.clone();
    this.toolState.refAngle = 0;
    document.getElementById('cmdPrompt').textContent = 'Specify rotation angle:';
  } else {
    if(!this.toolState.refAngleSet) {
      this.toolState.refAngle = Math.atan2(wp.y - this.toolState.basePoint.y, wp.x - this.toolState.basePoint.x);
      this.toolState.refAngleSet = true;
      document.getElementById('cmdPrompt').textContent = 'Specify second point for angle:';
      return;
    }
    const angle = Math.atan2(wp.y - this.toolState.basePoint.y, wp.x - this.toolState.basePoint.x);
    const rotAngle = angle - this.toolState.refAngle;
    const changes = [];
    this.selectedEntities.forEach(e => {
      const oldData = this.serializeEntity(e);
      this.rotateEntity(e, this.toolState.basePoint, rotAngle);
      changes.push({entity: e, oldData, newData: this.serializeEntity(e)});
    });
    this.undoManager.push({type: 'modify_batch', changes});
    this.clearSelection();
    this.setTool('select');
    this.cmdLog(`Rotated ${(rotAngle * 180 / Math.PI).toFixed(1)}°.`);
  }
};

// Scale tool with reference distance
const origScaleClick = app.handleScale.bind(app);
app.handleScale = function(wp) {
  if(!this.selectedEntities.length && !this.toolState.basePoint) {
    const hit = this.hitTestEntities(wp);
    if(hit) { hit.selected = true; this.updateSelection(); }
    return;
  }
  if(!this.toolState.basePoint) {
    this.toolState.basePoint = wp.clone();
    document.getElementById('cmdPrompt').textContent = 'Specify reference distance:';
  } else if(!this.toolState.refDist) {
    this.toolState.refDist = wp.dist(this.toolState.basePoint);
    if(this.toolState.refDist < 0.001) return;
    document.getElementById('cmdPrompt').textContent = 'Specify new distance:';
  } else {
    const factor = wp.dist(this.toolState.basePoint) / this.toolState.refDist;
    if(factor > 0.001) {
      const changes = [];
      this.selectedEntities.forEach(e => {
        const oldData = this.serializeEntity(e);
        this.scaleEntity(e, this.toolState.basePoint, factor);
        changes.push({entity: e, oldData, newData: this.serializeEntity(e)});
      });
      this.undoManager.push({type: 'modify_batch', changes});
      this.clearSelection();
      this.setTool('select');
      this.cmdLog(`Scaled by factor ${factor.toFixed(3)}.`);
    }
  }
};

// Handle Enter key for finishing polyline/spline
document.getElementById('cmdInput').addEventListener('keydown', function(e) {
  if(e.key === 'Enter') {
    const cmd = this.value.trim();
    if(!cmd) {
      // Empty enter = finish current operation
      if(app.currentTool === 'polyline' && app.toolState.points?.length >= 2) {
        const poly = new PolylineEntity(app.toolState.points);
        poly.closed = false;
        app.applyCurrentProps(poly);
        app.entities.push(poly);
        app.undoManager.push({type: 'add', entity: poly});
        app.updateEntityCount();
        app.cmdLog('Polyline created.');
        app.setTool('select');
        app.render();
      } else if(app.currentTool === 'spline' && app.toolState.points?.length >= 2) {
        const spl = new SplineEntity(app.toolState.points);
        app.applyCurrentProps(spl);
        app.entities.push(spl);
        app.undoManager.push({type: 'add', entity: spl});
        app.updateEntityCount();
        app.cmdLog('Spline created.');
        app.setTool('select');
        app.render();
      } else if(app.currentTool === 'line') {
        app.setTool('select');
      } else if(app.currentTool !== 'select') {
        app.setTool('select');
      }
    }
  }
});

// Initial render
setTimeout(() => {
  app.resizeCanvas();
  app.render();
}, 100);