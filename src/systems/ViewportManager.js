/**
 * Plinth CAD - Viewport Manager
 * Handles zooming, panning boundaries, and layout sheet swapping.
 */

import { Vec2 } from '../math/Vec2.js';
import { ViewportEntity } from '../entities/Geometry.js';
import { Transform } from '../core/Transform.js';

export class ViewportManager {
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

  onWheel(e) {
    e.preventDefault();
    const sp=this.app.getMousePos(e);
    const baseDelta = e.deltaMode === 1 ? 3 : (e.deltaMode === 2 ? 1 : 100);
    const steps = Math.max(0.1, Math.min(4, Math.abs(e.deltaY) / baseDelta));
    const zf = this.app.appSettings?.zoomFactor || 1.25;
    const factor = e.deltaY < 0 ? Math.pow(zf, steps) : (1 / Math.pow(zf, steps));
    this.app.transform.zoom(factor, sp);
    this.app.render();
    document.getElementById('zoomLevel').textContent=`Zoom: ${(this.app.transform.scale/10*100).toFixed(0)}%`;
  }

  setWorkspaceMode(mode) {
    this.app.workspaceMode = mode;
    this.app.selectionManager.clearSelection();
    
    this.app.uiManager.updateLayoutTabsUI();
    
    if (mode === 'model') {
      document.getElementById('layoutPanel').style.display = 'none';
      this.zoomExtents();
    } else {
      this.app.uiManager.showDockTab('right', 'layout');
      this.app.updateLayoutUI();
      // Reset pan/zoom for layout to fit paper perfectly
      if (this.app.layouts[mode]) {
        const layout = this.app.layouts[mode];
        const margin = 40; // 40px padding
        const scaleX = (this.app.canvas.width - margin * 2) / layout.paper.w;
        const scaleY = (this.app.canvas.height - margin * 2) / layout.paper.h;
        this.app.transform.scale = Math.min(scaleX, scaleY) || 1;
        this.app.transform.offsetX = this.app.canvas.width/2 - (layout.paper.w/2)*this.app.transform.scale;
        this.app.transform.offsetY = this.app.canvas.height/2 + (layout.paper.h/2)*this.app.transform.scale;
      }
    }
    
    this.app.render();
  }

  zoomExtents() {
    if(!this.app.entities.length) {
      this.app.transform=new Transform();
      this.app.transform.offsetX=this.app.canvas.width/2;
      this.app.transform.offsetY=this.app.canvas.height/2;
      this.app.render();
      return;
    }
    let mnx=Infinity,mny=Infinity,mxx=-Infinity,mxy=-Infinity;
    this.app.entities.forEach(e=>{
      const b=e.getBounds();
      mnx=Math.min(mnx,b.min.x); mny=Math.min(mny,b.min.y);
      mxx=Math.max(mxx,b.max.x); mxy=Math.max(mxy,b.max.y);
    });
    const dw=mxx-mnx||1, dh=mxy-mny||1;
    const margin=40;
    const scaleX=(this.app.canvas.width-margin*2)/dw;
    const scaleY=(this.app.canvas.height-margin*2)/dh;
    this.app.transform.scale=Math.min(scaleX,scaleY);
    const cx=(mnx+mxx)/2, cy=(mny+mxy)/2;
    this.app.transform.offsetX=this.app.canvas.width/2-cx*this.app.transform.scale;
    this.app.transform.offsetY=this.app.canvas.height/2+cy*this.app.transform.scale;
    this.app.render();
    document.getElementById('zoomLevel').textContent=`Zoom: ${(this.app.transform.scale/10*100).toFixed(0)}%`;
  }

  zoomIn() {
    const c=new Vec2(this.app.canvas.width/2,this.app.canvas.height/2);
    this.app.transform.zoom(1.5,c);
    this.app.render();
  }

  zoomOut() {
    const c=new Vec2(this.app.canvas.width/2,this.app.canvas.height/2);
    this.app.transform.zoom(1/1.5,c);
    this.app.render();
  }

  addLayoutSheet() {
    const count = Object.keys(this.app.layouts).length + 1;
    const key = 'layout' + count;
    this.app.layouts[key] = {
      id: key,
      name: 'Layout ' + count,
      paper: { w: 297, h: 210 },
      preset: 'A4',
      orientation: 'landscape',
      scale: '1:10'
    };
    this.setWorkspaceMode(key);
  }

}
