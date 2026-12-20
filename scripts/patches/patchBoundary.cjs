const fs = require('fs');
let c = fs.readFileSync('src/app/CADApplication.js', 'utf8');

const targetStr = `    for (const e of this.entities) {
      if (e.type === 'LINE' || e.type === 'POLYLINE' || e.type === 'RECTANGLE' || e.type === 'CIRCLE' || e.type === 'ARC' || e.type === 'POLYGON') {`;

const newStr = `    // First pass: Check if clicking inside a single closed shape
    for (const e of this.entities) {
      if (!e.visible) continue;
      if (e.space && e.space !== this.workspaceMode) continue;
      if (e.type === 'LINE' || e.type === 'POLYLINE' || e.type === 'RECTANGLE' || e.type === 'CIRCLE' || e.type === 'ARC' || e.type === 'POLYGON') {`;

const fallbackStr = `            }
          }
      }
    }
    
    return null; // Fallback to manual
  }`;

const newFallback = `            }
          }
      }
    }
    
    // Second pass: Detect boundary formed by intersecting independent lines
    let segments = [];
    for (const e of this.entities) {
       if (!e.visible) continue;
       if (e.space && e.space !== this.workspaceMode) continue;
       if (e.type === 'LINE') {
         segments.push({p1: e.p1, p2: e.p2});
       } else if (e.type === 'RECTANGLE') {
         const w = e.width, h = e.height;
         segments.push({p1: e.p1, p2: new Vec2(e.p1.x+w, e.p1.y)});
         segments.push({p1: new Vec2(e.p1.x+w, e.p1.y), p2: new Vec2(e.p1.x+w, e.p1.y+h)});
         segments.push({p1: new Vec2(e.p1.x+w, e.p1.y+h), p2: new Vec2(e.p1.x, e.p1.y+h)});
         segments.push({p1: new Vec2(e.p1.x, e.p1.y+h), p2: e.p1});
       } else if (e.type === 'POLYLINE' || e.type === 'POLYGON') {
         let pts = [];
         if (e.type === 'POLYGON') {
           for(let i=0; i<e.sides; i++) {
             const a = e.rotation + (i/e.sides)*Math.PI*2;
             pts.push(e.center.add(new Vec2(e.radius*Math.cos(a), e.radius*Math.sin(a))));
           }
         } else if (e.points) { pts = e.points; }
         for(let i=0; i<pts.length-1; i++) segments.push({p1: pts[i], p2: pts[i+1]});
         if (e.closed) segments.push({p1: pts[pts.length-1], p2: pts[0]});
       }
    }

    // Raycast +X to find closest segment
    let closestSeg = null;
    let closestX = Infinity;
    let closestPt = null;
    for (const seg of segments) {
       // Check intersection with ray (wp -> +Infinity)
       // y = wp.y, x > wp.x
       if ((seg.p1.y > wp.y) !== (seg.p2.y > wp.y)) {
         const ix = (seg.p2.x - seg.p1.x) * (wp.y - seg.p1.y) / (seg.p2.y - seg.p1.y) + seg.p1.x;
         if (ix > wp.x && ix < closestX) {
           closestX = ix;
           closestSeg = seg;
           closestPt = new Vec2(ix, wp.y);
         }
       }
    }

    if (closestSeg) {
      // Trace the perimeter
      const boundary = [];
      let currentSeg = closestSeg;
      let currentPt = closestSeg.p1.y > closestSeg.p2.y ? closestSeg.p1 : closestSeg.p2; // go CCW (upwards)
      boundary.push(currentPt);
      
      let iters = 0;
      while(iters < 100) {
        iters++;
        // Find segments connected to currentPt
        let nextSeg = null;
        let minAngle = Infinity;
        let nextPt = null;
        
        const incomingVec = currentSeg === closestSeg && iters===1 ? new Vec2(0, 1) : new Vec2(currentPt.x - boundary[boundary.length-2]?.x || currentPt.x, currentPt.y - boundary[boundary.length-2]?.y || currentPt.y).normalize();

        for (const seg of segments) {
           if (seg === currentSeg) continue;
           let candidatePt = null;
           if (seg.p1.dist(currentPt) < 1e-3) candidatePt = seg.p2;
           else if (seg.p2.dist(currentPt) < 1e-3) candidatePt = seg.p1;
           
           if (candidatePt) {
             const outgoingVec = candidatePt.sub(currentPt).normalize();
             // Calculate angle
             let angle = Math.atan2(outgoingVec.y, outgoingVec.x) - Math.atan2(incomingVec.y, incomingVec.x);
             if (angle < 0) angle += Math.PI * 2;
             
             if (angle < minAngle) {
               minAngle = angle;
               nextSeg = seg;
               nextPt = candidatePt;
             }
           }
        }
        if (!nextSeg || nextPt.dist(boundary[0]) < 1e-3) {
          if (nextPt) boundary.push(nextPt);
          break; // closed loop or dead end
        }
        boundary.push(nextPt);
        currentSeg = nextSeg;
        currentPt = nextPt;
      }
      
      if (boundary.length > 2 && boundary[0].dist(boundary[boundary.length-1]) < 1e-3) {
         return boundary;
      }
    }
    
    return null; // Fallback to manual
  }`;

c = c.replace(targetStr, newStr);
c = c.replace(fallbackStr, newFallback);
fs.writeFileSync('src/app/CADApplication.js', c);
console.log('Patched CADApplication.js autoDetectBoundary');
