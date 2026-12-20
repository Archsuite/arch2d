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

// ---- Vector2D utility ----
export class Vec2 {
  constructor(x=0, y=0) { this.x=x; this.y=y; }
  add(v) { return new Vec2(this.x+v.x, this.y+v.y); }
  sub(v) { return new Vec2(this.x-v.x, this.y-v.y); }
  mul(s) { return new Vec2(this.x*s, this.y*s); }
  div(s) { return s !== 0 ? new Vec2(this.x/s, this.y/s) : new Vec2(this.x, this.y); }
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
  
  static intersectLines(p1, p2, p3, p4) {
    const denom = (p1.x - p2.x) * (p3.y - p4.y) - (p1.y - p2.y) * (p3.x - p4.x);
    if (Math.abs(denom) < 1e-6) return null; // Parallel
    const t = ((p1.x - p3.x) * (p3.y - p4.y) - (p1.y - p3.y) * (p3.x - p4.x)) / denom;
    return new Vec2(p1.x + t * (p2.x - p1.x), p1.y + t * (p2.y - p1.y));
  }

  static from(p) {
    if (!p) return null;
    if (p instanceof Vec2) return p.clone();
    return new Vec2(typeof p.x === 'number' ? p.x : 0, typeof p.y === 'number' ? p.y : 0);
  }

  static fromArray(arr) {
    if (!Array.isArray(arr)) return [];
    return arr.map(p => Vec2.from(p)).filter(Boolean);
  }
}