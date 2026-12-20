const fs = require('fs');

// Restore CADApplication.js from backup
let backup = fs.readFileSync('src_backup_July15/app/CADApplication.js', 'utf8');

// Apply the theme contrast fix from earlier
backup = backup.replace(`    ctx.stroke();`, `    if (t) {
      if (t.theme === 'light' || t.workspaceMode !== 'model') {
         if (ctx.strokeStyle === '#ffffff') ctx.strokeStyle = '#000000';
      }
    }
    ctx.stroke();`);

// Add Annotation Presets
const presetsTarget = `      annotationPresets: {
        "Standard": {
          precision: "2",
          scale: 1,
          font: "Arial, sans-serif",
          textHeight: 3.0,
          terminator: "arrow",
          annotative: true,
          annoScales: "",
          layer: "0"
        }
      }
    };`;

const presetsReplacement = `      annotationPresets: {
        "Standard": { precision: "2", scale: 1, font: "Arial, sans-serif", textHeight: 3.0, terminator: "arrow", annotative: true, annoScales: "", layer: "0" },
        "1:200": { precision: "0", scale: 200, font: "Arial, sans-serif", textHeight: 2.5, terminator: "archtick", annotative: false, annoScales: "", layer: "ANNO200" },
        "1:150": { precision: "0", scale: 150, font: "Arial, sans-serif", textHeight: 2.5, terminator: "archtick", annotative: false, annoScales: "", layer: "ANNO150" },
        "1:100": { precision: "0", scale: 100, font: "Arial, sans-serif", textHeight: 2.5, terminator: "archtick", annotative: false, annoScales: "", layer: "ANNO100" },
        "1:75": { precision: "0", scale: 75, font: "Arial, sans-serif", textHeight: 2.5, terminator: "archtick", annotative: false, annoScales: "", layer: "ANNO75" },
        "1:50": { precision: "0", scale: 50, font: "Arial, sans-serif", textHeight: 2.5, terminator: "archtick", annotative: false, annoScales: "", layer: "ANNO50" },
        "1:30": { precision: "0", scale: 30, font: "Arial, sans-serif", textHeight: 2.5, terminator: "archtick", annotative: false, annoScales: "", layer: "ANNO30" },
        "1:20": { precision: "0", scale: 20, font: "Arial, sans-serif", textHeight: 2.5, terminator: "archtick", annotative: false, annoScales: "", layer: "ANNO20" },
        "1:15": { precision: "0", scale: 15, font: "Arial, sans-serif", textHeight: 2.5, terminator: "archtick", annotative: false, annoScales: "", layer: "ANNO15" },
        "1:10": { precision: "0", scale: 10, font: "Arial, sans-serif", textHeight: 2.5, terminator: "archtick", annotative: false, annoScales: "", layer: "ANNO10" },
        "1:5": { precision: "0", scale: 5, font: "Arial, sans-serif", textHeight: 2.5, terminator: "archtick", annotative: false, annoScales: "", layer: "ANNO5" },
        "1:2": { precision: "0", scale: 2, font: "Arial, sans-serif", textHeight: 2.5, terminator: "archtick", annotative: false, annoScales: "", layer: "ANNO2" },
        "1:1": { precision: "0", scale: 1, font: "Arial, sans-serif", textHeight: 2.5, terminator: "archtick", annotative: false, annoScales: "", layer: "ANNO1" }
      }
    };`;

backup = backup.replace(presetsTarget, presetsReplacement);

// Add the Auto-Detect Boundary patch for Hatch
const boundaryTarget = `    for (const e of this.entities) {
      if (e.type === 'LINE' || e.type === 'POLYLINE' || e.type === 'RECTANGLE' || e.type === 'CIRCLE' || e.type === 'ARC' || e.type === 'POLYGON') {`;

const boundaryReplacement = `    // First pass: Check if clicking inside a single closed shape
    for (const e of this.entities) {
      if (!e.visible) continue;
      if (e.space && e.space !== this.workspaceMode) continue;
      if (e.type === 'LINE' || e.type === 'POLYLINE' || e.type === 'RECTANGLE' || e.type === 'CIRCLE' || e.type === 'ARC' || e.type === 'POLYGON') {`;

const boundaryFallbackTarget = `            }
          }
      }
    }
    
    return null; // Fallback to manual
  }`;

const boundaryFallbackReplacement = `            }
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

    let closestSeg = null;
    let closestX = Infinity;
    let closestPt = null;
    for (const seg of segments) {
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
      const boundary = [];
      let currentSeg = closestSeg;
      let currentPt = closestSeg.p1.y > closestSeg.p2.y ? closestSeg.p1 : closestSeg.p2; 
      boundary.push(currentPt);
      
      let iters = 0;
      while(iters < 100) {
        iters++;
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
          break; 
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

backup = backup.replace(boundaryTarget, boundaryReplacement);
backup = backup.replace(boundaryFallbackTarget, boundaryFallbackReplacement);

// Apply auto-layer creation patch
const layerTarget = `    // Auto-update global style & active layer
    this.updateGlobalDimStyle();
    if (preset.layer && this.layers.has(preset.layer)) {
      const layerSelect = document.getElementById('toolbarLayer');`;

const layerReplacement = `    // Auto-update global style & active layer
    this.updateGlobalDimStyle();
    if (preset.layer) {
      if (!this.layers.has(preset.layer)) {
        const newLayer = new Layer(preset.layer);
        newLayer.color = '#ffffff'; // Default to white for ANNO layers
        this.layers.set(preset.layer, newLayer);
        this.uiManager.updateLayerDropdowns();
      }
      const layerSelect = document.getElementById('toolbarLayer');`;

backup = backup.replace(layerTarget, layerReplacement);

fs.writeFileSync('src/app/CADApplication.js', backup);
console.log("Fully Restored CADApplication.js and applied patches safely.");
