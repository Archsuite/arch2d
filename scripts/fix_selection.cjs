const fs = require('fs');

let c = fs.readFileSync('src/app/CADApplication.js', 'utf8');

// 1. Update handleSelect
const oldHandleSelect = `  handleSelect(wp, sp, e) {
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
  }`;

const newHandleSelect = `  handleSelect(wp, sp, e) {
    if(!this.toolState.dragging) {
      const hit=this.hitTestEntities(wp);
      if(hit) {
        if(e.shiftKey) {
          hit.selected = false;
        } else {
          hit.selected = true; // Additive selection
        }
        this.updateSelection();
        this.toolState.entity=hit;
        this.toolState.dragStart=wp.clone();
        this.toolState.dragging=false;
      } else {
        // Industry standard: clicking empty space starts box selection, doesn't clear until Escape
        this.toolState.boxStart=sp.clone();
        this.toolState.boxStartWorld=wp.clone();
        this.toolState.selecting=true;
      }
    }
    this.updatePropertiesPanel();
  }`;

c = c.replace(oldHandleSelect, newHandleSelect);

// 2. Update onMouseUp selectionBox logic
const oldMouseUpSelection = `      if(this.selectionBox) {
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
      }`;

const newMouseUpSelection = `      if(this.selectionBox) {
        const isCrossing = this.selectionBox.end.x < this.selectionBox.start.x;
        const b={
          min:new Vec2(Math.min(this.selectionBox.start.x,this.selectionBox.end.x),Math.min(this.selectionBox.start.y,this.selectionBox.end.y)),
          max:new Vec2(Math.max(this.selectionBox.start.x,this.selectionBox.end.x),Math.max(this.selectionBox.start.y,this.selectionBox.end.y))
        };
        this.entities.forEach(ent=>{
          if(!ent.visible) return;
          const eb=ent.getBounds();
          let selectIt = false;
          if (isCrossing) {
            if(eb.min.x <= b.max.x && eb.max.x >= b.min.x && eb.min.y <= b.max.y && eb.max.y >= b.min.y) {
              selectIt = true;
            }
          } else {
            if(eb.min.x>=b.min.x && eb.max.x<=b.max.x && eb.min.y>=b.min.y && eb.max.y<=b.max.y) {
              selectIt = true;
            }
          }
          if(selectIt) {
            if(e.shiftKey) ent.selected = false;
            else ent.selected = true;
          }
        });
        this.updateSelection();
      }`;

c = c.replace(oldMouseUpSelection, newMouseUpSelection);

// 3. Update renderDraft selection box visual
const oldRenderDraftBox = `    if(this.selectionBox) {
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
    }`;

const newRenderDraftBox = `    if(this.selectionBox) {
      const a=this.transform.worldToScreen(this.selectionBox.start);
      const b=this.transform.worldToScreen(this.selectionBox.end);
      const isCrossing = this.selectionBox.end.x < this.selectionBox.start.x;
      ctx.save();
      if (isCrossing) {
        ctx.strokeStyle='#4caf50';
        ctx.fillStyle='rgba(76,175,80,0.1)';
        ctx.setLineDash([5,5]);
      } else {
        ctx.strokeStyle='#4a9eff';
        ctx.fillStyle='rgba(74,158,255,0.1)';
        ctx.setLineDash([]);
      }
      ctx.lineWidth=1;
      ctx.beginPath();
      ctx.rect(Math.min(a.x,b.x),Math.min(a.y,b.y),Math.abs(b.x-a.x),Math.abs(b.y-a.y));
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }`;

c = c.replace(oldRenderDraftBox, newRenderDraftBox);

fs.writeFileSync('src/app/CADApplication.js', c);
console.log('Selection mechanics updated');
