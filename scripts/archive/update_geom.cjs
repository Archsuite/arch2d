const fs = require('fs');

let geom = fs.readFileSync('D:\\myCADapp\\src\\entities\\Geometry.js', 'utf8');

// 1. Update ParametricOpeningEntity drawing logic
const drawTarget = /  draw\(ctx, tf\) \{[\s\S]*?    ctx\.restore\(\);\n  \}/;
const drawReplacement = `  draw(ctx, tf) {
    const wall = window.app?.entities?.find(e => e.id === this.wallId);
    const f = this.frame(wall);
    if (!f) return;
    
    const w = this.width * tf.scale;
    const t = f.t * tf.scale;
    const sPos = tf.worldToScreen(f.pos);
    
    ctx.save();
    ctx.translate(sPos.x, sPos.y);
    // Negate angle because Y is flipped in world-to-screen
    ctx.rotate(-f.ang);
    
    const frameThick = (this.frameThickness !== undefined ? this.frameThickness : 50) * tf.scale;
    const panelThick = (this.panelThickness !== undefined ? this.panelThickness : (this.kind === 'door' ? 40 : 10)) * tf.scale;
    const jambDepth = (this.jambDepth || 0) * tf.scale;
    const showKnob = this.showKnob !== undefined ? this.showKnob : true;
    const swingStyle = this.swingStyle || 'hidden';
    const swingColor = this.swingColor || '#888888';
    
    const jT = Math.max(t, jambDepth); // The total depth of the jamb

    if (this.kind === 'door') {
      const flipM = this.flip ? -1 : 1;
      
      // Draw frames (jambs) facing outwards from the clear width
      ctx.beginPath();
      ctx.rect(-w/2 - frameThick, -jT/2, frameThick, jT);
      ctx.rect(w/2, -jT/2, frameThick, jT);
      ctx.stroke();

      // Draw door panel
      ctx.beginPath();
      ctx.rect(-w/2, flipM > 0 ? 0 : -w, panelThick, w);
      ctx.stroke();

      // Draw realistic door knob (top view)
      if (showKnob) {
        ctx.beginPath();
        const knobY = flipM * (w - 100 * tf.scale);
        const knobX = -w/2 + panelThick / 2;
        const spindleR = 8 * tf.scale;
        // Spindle (rose)
        ctx.arc(knobX, knobY, spindleR, 0, Math.PI * 2);
        
        // Lever handles
        const leverLength = 25 * tf.scale;
        const leverThick = 6 * tf.scale;
        // Top handle
        ctx.rect(knobX - leverLength/2, knobY - spindleR - leverThick, leverLength, leverThick);
        // Bottom handle
        ctx.rect(knobX - leverLength/2, knobY + spindleR, leverLength, leverThick);
        ctx.stroke();
      }

      // Draw swing
      ctx.save();
      if (swingStyle === 'hidden' || swingStyle === 'dashed') {
        ctx.setLineDash([5 * tf.scale, 5 * tf.scale]);
      }
      ctx.strokeStyle = swingColor;
      ctx.beginPath();
      ctx.arc(-w/2, 0, w, 0, (flipM * Math.PI)/2, flipM < 0);
      ctx.stroke();
      ctx.restore();
      
    } else { // window
      // Draw frames (jambs)
      ctx.beginPath();
      ctx.rect(-w/2 - frameThick, -jT/2, frameThick, jT);
      ctx.rect(w/2, -jT/2, frameThick, jT);
      ctx.stroke();
      
      // Draw sill lines
      ctx.save();
      ctx.strokeStyle = '#888888';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(-w/2, -t/2); ctx.lineTo(w/2, -t/2);
      ctx.moveTo(-w/2, t/2); ctx.lineTo(w/2, t/2);
      ctx.stroke();
      ctx.restore();

      // Draw glass panes
      ctx.beginPath();
      ctx.moveTo(-w/2, -panelThick/2); ctx.lineTo(w/2, -panelThick/2);
      ctx.moveTo(-w/2, panelThick/2); ctx.lineTo(w/2, panelThick/2);
      ctx.moveTo(-w/2, 0); ctx.lineTo(w/2, 0);
      ctx.stroke();
    }
    ctx.restore();
  }`;

geom = geom.replace(drawTarget, drawReplacement);

// Update WallEntity opening cut logic
const wallCutTarget = `    const openingIntervals = openings.map(o => {
      return { start: o.offset - o.width/2, end: o.offset + o.width/2 };
    });`;
const wallCutReplacement = `    const openingIntervals = openings.map(o => {
      const ft = o.frameThickness !== undefined ? o.frameThickness : 50;
      const totalW = o.width + (ft * 2);
      return { start: o.offset - totalW/2, end: o.offset + totalW/2 };
    });`;

geom = geom.replace(wallCutTarget, wallCutReplacement);

// Also need to update the hitTest of ParametricOpeningEntity
const hitTestTarget = `    const q = p.sub(f.pos);
    const hw = this.width / 2;
    const ht = f.t / 2;
    
    // Rotate q back by ang to test against local AABB
    const cosA = Math.cos(f.ang);
    const sinA = Math.sin(f.ang);
    const lx = q.x * cosA + q.y * sinA;
    const ly = -q.x * sinA + q.y * cosA;
    
    return Math.abs(lx) <= hw + tol && Math.abs(ly) <= ht + tol;`;

const hitTestReplacement = `    const q = p.sub(f.pos);
    const ft = this.frameThickness !== undefined ? this.frameThickness : 50;
    const hw = (this.width + ft*2) / 2;
    const ht = f.t / 2;
    
    // Rotate q back by ang to test against local AABB
    const cosA = Math.cos(f.ang);
    const sinA = Math.sin(f.ang);
    const lx = q.x * cosA + q.y * sinA;
    const ly = -q.x * sinA + q.y * cosA;
    
    return Math.abs(lx) <= hw + tol && Math.abs(ly) <= ht + tol;`;

geom = geom.replace(hitTestTarget, hitTestReplacement);

fs.writeFileSync('D:\\myCADapp\\src\\entities\\Geometry.js', geom);
console.log('Successfully updated Geometry.js');
