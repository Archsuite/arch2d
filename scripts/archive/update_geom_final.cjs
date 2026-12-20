const fs = require('fs');

let code = fs.readFileSync('D:\\myCADapp\\src\\entities\\Geometry.js', 'utf8');

const classIdx = code.lastIndexOf('export class ParametricOpeningEntity');
if (classIdx === -1) {
  console.error('Could not find class');
  process.exit(1);
}

const beforeClass = code.substring(0, classIdx);
let classCode = code.substring(classIdx);

const drawRegex = /  draw\(ctx, tf\) \{[\s\S]*?    ctx\.restore\(\);\n  \}\n/;

const newDraw = `  draw(ctx, tf) {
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
  }\n`;

classCode = classCode.replace(drawRegex, newDraw);

fs.writeFileSync('D:\\myCADapp\\src\\entities\\Geometry.js', beforeClass + classCode);
console.log('Successfully updated ParametricOpeningEntity.draw');
