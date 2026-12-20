/**
 * Plinth CAD - Selection Manager
 * Handles entity hit-testing, box selection, and grip editing.
 */

import { Vec2 } from '../math/Vec2.js';
import { ArcEntity, BlockEntity, CircleEntity, DimensionEntity, EllipseEntity, HatchEntity, InsertEntity, LeaderEntity, LineEntity, PolygonEntity, PolylineEntity, RectangleEntity, SplineEntity, TagEntity, TextEntity, ViewportEntity, WipeoutEntity, XLineEntity } from '../entities/Geometry.js';

export class SelectionManager {
  constructor(app) {
    this.app = app;
  }

  // --- Proxies to CADApplication ---
  get selectionManager() { return this.app.selectionManager; }
  get uiManager() { return this.app.uiManager; }
  get undoManager() { return this.app.undoManager; }
  get viewportManager() { return this.app.viewportManager; }
  get toolManager() { return this.app.toolManager; }
  get pluginManager() { return this.app.pluginManager; }
  get snapSystem() { return this.app.snapSystem; }
  
  get entities() { return this.app.entities; }
  get layers() { return this.app.layers; }
  get blocks() { return this.app.blocks; }
  get selectedEntities() { return this.app.selectedEntities; }
  set selectedEntities(v) { this.app.selectedEntities = v; }
  get currentLayer() { return this.app.currentLayer; }
  get currentColor() { return this.app.currentColor; }
  get currentLinetype() { return this.app.currentLinetype; }
  get currentLineweight() { return this.app.currentLineweight; }
  get gridSize() { return this.app.gridSize; }
  get transform() { return this.app.transform; }
  get layouts() { return this.app.layouts; }
  get workspaceMode() { return this.app.workspaceMode; }
  get appSettings() { return this.app.appSettings; }
  get canvas() { return this.app.canvas; }
  get ctx() { return this.app.ctx; }

  // Forward methods
  addEntity(e) { this.app.addEntity(e); }
  render() { this.app.render(); }
  cmdLog(msg) { this.app.cmdLog(msg); }
  applyCurrentProps(e) { this.app.applyCurrentProps?.(e); }
  applyGlobalDimProps(e) { this.app.applyGlobalDimProps?.(e); }
  drawEntity(ctx, e, t) { this.app.drawEntity?.(ctx, e, t); }
  updateViewportList() { this.app.updateViewportList?.(); }
  updateEntityCount() { this.app.uiManager?.updateEntityCount(); }

  handleSelect(wp, sp, e) {
    if(!this.app.toolState.dragging) {
      const gripHit = this.hitTestGrips(wp);
      if(gripHit) {
        this.app.gripEditing = { entity: gripHit.entity, index: gripHit.index, startData: this.app.serializeEntity(gripHit.entity) };
        this.app.toolState.dragging = true;
        return;
      }
      const hit=this.hitTestEntities(wp);
      if(hit) {
        if(!e.shiftKey) {
          this.clearSelection();
        }
        hit.selected=!hit.selected;
        this.updateSelection();
        this.app.toolState.entity=hit;
        this.app.toolState.dragStart=wp.clone();
        this.app.toolState.dragging=false;
      } else {
        if(!e.shiftKey) this.clearSelection();
        this.app.toolState.boxStart=sp.clone();
        this.app.toolState.boxStartWorld=wp.clone();
        this.app.toolState.selecting=true;
      }
    }
    this.app.uiManager.updatePropertiesPanel();
  }

  handleSelectMove(wp, sp) {
    if(this.app.toolState.selecting) {
      this.app.selectionBox={start:this.app.toolState.boxStartWorld, end:wp};
    }
  }

  hitTestGrips(wp) {
    const s = this.app.transform.worldToScreen(wp);
    for(let i=0; i<this.app.selectedEntities.length; i++) {
      const e = this.app.selectedEntities[i];
      if(e.getGrips && e.selected) {
        const grips = e.getGrips();
        for(let j=0; j<grips.length; j++) {
          const gs = this.app.transform.worldToScreen(grips[j].p);
          if(s.dist(gs) <= 5) {
            return { entity: e, index: grips[j].i };
          }
        }
      }
    }
    return null;
  }

  hitTestEntities(wp) {
    if (this.app && typeof this.app.hitTestEntities === 'function') {
      return this.app.hitTestEntities(wp);
    }
    const pickboxSize = this.app.appSettings.pickboxSize || 6;
    const tol = pickboxSize / this.app.transform.scale;
    for(let i=this.app.entities.length-1;i>=0;i--) {
      const e=this.app.entities[i];
      if(!e.visible) continue;
      
      const entitySpace = e.space || 'model';
      if(entitySpace !== this.app.workspaceMode) continue;
      
      if(e.isAnnotativeVisible && !e.isAnnotativeVisible(this.app.transform)) continue;
      const layer=this.app.layers.get(e.layer || '0');
      if(layer && (!layer.visible || layer.frozen || layer.locked)) continue;
      if(e.hitTest(wp, tol, this.app.transform)) return e;
    }
    return null;
  }

  clearSelection() {
    this.app.entities.forEach(e=>e.selected=false);
    this.app.selectedEntities=[];
    this.updateSelection();
  }

  updateSelection() {
    this.app.selectedEntities=this.app.entities.filter(e=>e.selected);
    document.getElementById('entityCount').textContent=`Selected: ${this.app.selectedEntities.length} / Total: ${this.app.entities.length}`;
    
    // Quick Properties
    const qp = document.getElementById('quickPropsPanel');
    const enabled = document.getElementById('enableQuickProps');
    if(this.app.selectedEntities.length > 0 && qp && (!enabled || enabled.checked)) {
        if (qp.style.display === 'none' || qp.style.display === '') {
            if (this.app.mouseScreen) {
                qp.style.left = (this.app.mouseScreen.x + 20) + 'px';
                qp.style.top = (this.app.mouseScreen.y + 20) + 'px';
            }
            qp.style.display = 'block';
        }
        this.app.updateQuickPropsPanel();
    } else if(qp) {
        qp.style.display = 'none';
    }
  }

  selectAll() {
    this.app.entities.forEach(e=>{ if(e.visible) e.selected=true; });
    this.updateSelection();
    this.app.render();
  }

  deleteSelected() {
    if(!this.app.selectedEntities.length) return;
    const deleted=[...this.app.selectedEntities];
    this.app.entities=this.app.entities.filter(e=>!e.selected);
    this.app.undoManager.push({type:'delete', entities:deleted});
    this.app.selectedEntities=[];
    this.app.uiManager.updatePropertiesPanel();
    this.app.uiManager.updateEntityCount();
    this.app.render();
    this.app.cmdLog(`${deleted.length} entity(ies) deleted.`);
  }

}
