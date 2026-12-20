/**
 * Plinth CAD - Tool Manager
 * Handles all drawing and modification tools.
 */

import { Vec2 } from '../math/Vec2.js';
import { ArcEntity, BlockEntity, CircleEntity, DimensionEntity, EllipseEntity, HatchEntity, InsertEntity, LeaderEntity, LineEntity, PolygonEntity, PolylineEntity, RectangleEntity, SplineEntity, TagEntity, TextEntity, ViewportEntity, WipeoutEntity, XLineEntity } from '../entities/Geometry.js';

export class ToolManager {
  constructor(app) {
    this.app = app;
  }

  // --- Proxies to CADApplication ---
  get selectionManager() { return this.app.selectionManager; }
  get uiManager() { return this.app.uiManager; }
  get undoManager() { return this.app.undoManager; }
  get viewportManager() { return this.app.viewportManager; }
  get pluginManager() { return this.app.pluginManager; }
  get snapSystem() { return this.app.snapSystem; }
  get entities() { return this.app.entities; }
  set entities(v) { this.app.entities = v; }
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
  applyCurrentProps(e) { this.app.applyCurrentProps(e); }
  applyGlobalDimProps(e) { this.app.applyGlobalDimProps(e); }
  drawEntity(ctx, e, t) { this.app.drawEntity(ctx, e, t); }
  updateViewportList() { this.app.updateViewportList?.(); }
  customPrompt(msg, def) { return this.app.customPrompt?.(msg, def); }
  drawSnapMarker(snap) { this.app.drawSnapMarker?.(snap); }
  selectLibraryCategory(cat, el) { this.app.selectLibraryCategory?.(cat, el); }
  serializeEntity(e) { return this.app.serializeEntity?.(e); }
  moveEntity(e, offset) { this.app.moveEntity(e, offset); }
  rotateEntity(e, base, angle) { this.app.rotateEntity(e, base, angle); }
  scaleEntity(e, base, factor) { this.app.scaleEntity(e, base, factor); }
  mirrorEntity(e, p1, p2) { return this.app.mirrorEntity(e, p1, p2); }
  getTrimSegment(target, cuttingEdges, clickPt) { return this.app.getTrimSegment(target, cuttingEdges, clickPt); }
  executeJoin() { this.app.executeJoin(); }
  trimEntity(target, cuttingEdges, clickPt) { this.app.trimEntity(target, cuttingEdges, clickPt); }
  extendEntity(target, boundaries, clickPt) { this.app.extendEntity(target, boundaries, clickPt); }
  offsetEntity(e, dist, side) { return this.app.offsetEntity(e, dist, side); }
  createFillet(e1, e2, radius) { this.app.createFillet(e1, e2, radius); }
  createChamfer(e1, e2, dist) { this.app.createChamfer(e1, e2, dist); }
  showContinueDimPrompt(p2, type, offset, orientation = 'horizontal') { this.app.showContinueDimPrompt?.(p2, type, offset, orientation); }
  showRadialMenu() { this.app.showRadialMenu?.(); }

  setTool(tool) {
    if(tool === 'dimSmart') {
      this.showRadialMenu();
      return;
    }

    this.currentTool=tool;
    this.toolState={};
    this.lastPoint=null;
    
    const fillPanel = document.getElementById('fillSettingsPanel');
    if (fillPanel) {
      if (tool === 'fill') {
        fillPanel.style.display = 'block';
        // Read existing panel values into toolState
        this.toolState.fillMode = document.getElementById('fillModeSelect')?.value || 'bucket';
        // Pattern comes from the active thumbnail
        const activeThumb = fillPanel.querySelector('.pattern-thumb.active');
        this.toolState.fillPattern = activeThumb ? activeThumb.dataset.pattern : 'solid';
        this.toolState.fillScale = parseFloat(document.getElementById('fillScaleInput')?.value || '1.0');
        this.toolState.fillOpacity = parseInt(document.getElementById('fillOpacity')?.value || '50') / 100;
        // Color
        const activeColor = fillPanel.querySelector('#fillColorGrid [data-color]');
        this.toolState.fillColor = 'BYLAYER';
        // Populate layers dropdown
        const layerSel = document.getElementById('fillLayerSelect');
        if (layerSel) {
          layerSel.innerHTML = '';
          this.layers.forEach((layer, name) => {
            const opt = document.createElement('option');
            opt.value = name;
            opt.textContent = name;
            if (name === (this.currentLayer || '0')) opt.selected = true;
            layerSel.appendChild(opt);
          });
          this.toolState.fillLayer = layerSel.value;
        }
      } else {
        fillPanel.style.display = 'none';
      }
    }
    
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
      dimAngular:'Dim Angular', dimDiameter:'Dim Diameter', dimArc:'Dim Arc', erase:'Erase', join:'Join'
    };
    
    document.getElementById('toolStatus').textContent=toolNames[tool]||tool;
    this.cmdLog(`_command: ${toolNames[tool]||tool}`);
    
    // Provide explicit instructions for tools that require a canvas click
    if (tool === 'text' || tool === 'mtext') {
      document.getElementById('cmdPrompt').textContent = 'Click anywhere on the canvas to place text.';
    }
    this.uiManager.updatePropertiesPanel();
    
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
      array:'Select objects:',
      rotate:'Select objects:',
      scale:'Select objects:',
      explode:'Select object:',
      chamfer:'Select first line:',
      leader:'Specify leader arrowhead location:',
      tag:'Specify tag center point:',
      dimLinear:'Specify first extension line origin:',
      dimAligned:'Specify first extension line origin:',
      dimRadius:'Select circle or arc:',
      dimAngular:'Select first line:',
      dimSmart:'Select object to dimension:',
      erase:'Select objects:',
      text:'Click to place text:',
      mtext:'Click to place multi-line text:',
      join:'Select lines/polylines to join, then press Enter:'
    };
    
    if(prompts[tool]) {
      document.getElementById('cmdPrompt').textContent=prompts[tool];
    } else {
      document.getElementById('cmdPrompt').textContent='Command:';
    }
    
    this.canvas.style.cursor=tool==='select'?'default':'crosshair';
    this.render();

    // Quick Prompt for Modify Tools
    if (tool === 'fillet') {
      setTimeout(() => this.handleFillet(), 10);
    } else if (tool === 'chamfer') {
      setTimeout(() => this.handleChamfer(), 10);
    }
  }


  
  finishTool() {
    if(this.currentTool==='join') {
      if(this.selectedEntities.length < 2) {
        this.cmdLog("Need at least 2 entities to join.");
        this.setTool('select');
      } else {
        this.executeJoin();
      }
      return;
    }
    if(this.currentTool==='polyline' && this.toolState.points?.length>=2) {
      const poly=new PolylineEntity(this.toolState.points);
      poly.closed=false;
      this.applyCurrentProps(poly);
      this.addEntity(poly);
      this.undoManager.push({type:'add', entity:poly});
      this.uiManager.updateEntityCount();
      this.cmdLog('Polyline created.');
      this.setTool(this.currentTool);
    } else if(this.currentTool==='wipeout' && this.toolState.points?.length>=3) {
      const w = new WipeoutEntity(this.toolState.points);
      this.applyCurrentProps(w);
      this.addEntity(w);
      this.undoManager.push({type:'add', entity:w});
      this.uiManager.updateEntityCount();
      this.cmdLog('Wipeout created.');
      this.setTool(this.currentTool);
    } else if(this.currentTool==='fill' && this.toolState.points?.length>=3) {
      const pattern = this.toolState.fillPattern || 'solid';
      const scale = this.toolState.fillScale || 1.0;
      const fillColor = this.toolState.fillColor || 'BYLAYER';
      const fillOpacity = (this.toolState.fillOpacity !== undefined) ? this.toolState.fillOpacity : 0.5;
      const fillLayer = document.getElementById('fillLayerSelect')?.value || this.currentLayer || '0';
      const h = new HatchEntity(this.toolState.points, pattern);
      h.scale = scale;
      h.fillColor = fillColor;
      h.fillOpacity = fillOpacity;
      h.layer = fillLayer;
      if (fillColor !== 'BYLAYER') h.color = fillColor;
      this.addEntity(h);
      this.undoManager.push({type:'add', entity:h});
      this.uiManager.updateEntityCount();
      this.cmdLog('Fill created.');
      this.setTool(this.currentTool);
    } else if(this.currentTool==='spline' && this.toolState.points?.length>=2) {
      const spl=new SplineEntity(this.toolState.points);
      this.applyCurrentProps(spl);
      this.addEntity(spl);
      this.undoManager.push({type:'add', entity:spl});
      this.uiManager.updateEntityCount();
      this.cmdLog('Spline created.');
      this.setTool(this.currentTool);
    } else {
      this.setTool(this.currentTool);
    }
  }

  cancelTool() {
    this.setTool('select');
    if (this.app.selectionManager) this.app.selectionManager.clearSelection();
    this.toolState = {};
    this.app.lastPoint = null;
    document.getElementById('cmdPrompt').textContent='Command:';
    this.app.needsFullRender = true;
  }

  drawToolPreview(wp, sp) {
    // Pure drawing only — NEVER triggers any render calls
    if(!wp) return;
    switch(this.currentTool) {
      case 'line':
        if(this.toolState.p1) this.drawPreviewLine(this.toolState.p1, wp); break;
      case 'polyline':
      case 'wipeout':
      case 'fill':
        if(this.toolState.points?.length) {
          const pts=this.toolState.points;
          this.drawPreviewPolyline([...pts, wp], this.currentTool === 'wipeout', this.currentTool === 'fill');
        }
        break;
      case 'xline':
        if(this.toolState.p1) this.drawPreviewXLine(this.toolState.p1, wp); break;
      case 'rectangle':
        if(this.toolState.p1) this.drawPreviewRect(this.toolState.p1, wp); break;
      case 'circle':
        if(this.toolState.center) this.drawPreviewCircle(this.toolState.center, wp.dist(this.toolState.center)); break;
      case 'arc':
        if(this.toolState.center) this.drawPreviewArc(this.toolState.center, wp); break;
      case 'trim':
        this.drawPreviewTrim(wp); break;
      case 'ellipse':
        if(this.toolState.center && this.toolState.rx!==undefined) this.drawPreviewEllipse(this.toolState.center, this.toolState.rx, wp); break;
      case 'polygon':
        if(this.toolState.center) this.drawPreviewPolygon(this.toolState.center, wp.dist(this.toolState.center)); break;
      case 'spline':
        if(this.toolState.points?.length) this.drawPreviewSpline([...this.toolState.points, wp]); break;
      case 'move': case 'copy':
        if(this.toolState.basePoint && this.selectedEntities.length) this.drawPreviewMove(wp); break;
      case 'stretch':
        if(this.toolState.basePoint && this.toolState.stretchGrips?.length) this.drawPreviewStretch(wp); break;
      case 'offset':
        if(this.toolState.target && this.toolState.distance) this.drawPreviewOffset(this.toolState.target, this.toolState.distance, wp); break;
      case 'mirror':
        if(this.toolState.p1) this.drawPreviewMirror(wp); break;
      case 'dimLinear':
          if (this.toolState.isContinuous) {
            const savedWp = this.toolState.baseOffset;
            const offset = savedWp.y - this.toolState.p1.y;
            this.drawPreviewDim(this.toolState.p1, wp, 'linear', offset);
          } else if (this.toolState.p1 && !this.toolState.p2) {
            this.drawPreviewDim(this.toolState.p1, wp, 'linear'); 
          } else if (this.toolState.p1 && this.toolState.p2) {
            const dist = wp.y - this.toolState.p1.y;
            this.drawPreviewDim(this.toolState.p1, this.toolState.p2, 'linear', dist);
          }
          break;
        case 'dimAligned':
          if (this.toolState.isContinuous) {
            const savedWp = this.toolState.baseOffset;
            const dx = wp.x - this.toolState.p1.x;
            const dy = wp.y - this.toolState.p1.y;
            const len = Math.sqrt(dx*dx + dy*dy) || 1;
            const perpDist = (-dy*savedWp.x + dx*savedWp.y - wp.x*this.toolState.p1.y + wp.y*this.toolState.p1.x) / len;
            this.drawPreviewDim(this.toolState.p1, wp, 'aligned', perpDist);
          } else if (this.toolState.p1 && !this.toolState.p2) {
            this.drawPreviewDim(this.toolState.p1, wp, 'aligned'); 
          } else if (this.toolState.p1 && this.toolState.p2) {
            const dx = this.toolState.p2.x - this.toolState.p1.x;
            const dy = this.toolState.p2.y - this.toolState.p1.y;
            const len = Math.sqrt(dx*dx + dy*dy) || 1;
            const perpDist = (-dy*wp.x + dx*wp.y - this.toolState.p2.x*this.toolState.p1.y + this.toolState.p2.y*this.toolState.p1.x) / len;
            this.drawPreviewDim(this.toolState.p1, this.toolState.p2, 'aligned', perpDist);
          }
          break;
        case 'dimRadius':
          if (this.toolState.step === 'place_radius') {
            const dim = new DimensionEntity('radius', this.toolState.center, wp);
            this.applyGlobalDimProps(dim);
            dim.color = '#ffaa00';
            this.drawEntity(this.ctx, dim, this.transform);
          }
          break;
        case 'dimDiameter':
          if (this.toolState.step === 'place_diameter') {
            const dim = new DimensionEntity('diameter', this.toolState.center, wp);
            this.applyGlobalDimProps(dim);
            dim.color = '#ffaa00';
            this.drawEntity(this.ctx, dim, this.transform);
          }
          break;
        case 'dimArc':
          if (this.toolState.step === 'place_arc') {
            const offset = wp.dist(this.toolState.center);
            const dim = new DimensionEntity('arc_length', this.toolState.p1, this.toolState.p2, offset, this.toolState.center);
            this.applyGlobalDimProps(dim);
            dim.color = '#ffaa00';
            this.drawEntity(this.ctx, dim, this.transform);
          }
          break;
        case 'dimAngular':
          if (this.toolState.step === 'place_angular') {
            const offset = wp.dist(this.toolState.center);
            const dim = new DimensionEntity('angular', this.toolState.p1, this.toolState.p2, offset, this.toolState.center);
            this.applyGlobalDimProps(dim);
            dim.color = '#ffaa00';
            this.drawEntity(this.ctx, dim, this.transform);
          } else if (this.toolState.center && !this.toolState.p1) {
            this.drawPreviewLine(this.toolState.center, wp);
          } else if (this.toolState.center && this.toolState.p1 && !this.toolState.p2) {
            this.drawPreviewLine(this.toolState.center, this.toolState.p1);
            this.drawPreviewLine(this.toolState.center, wp);
          }
          break;
      case 'dimSmart':
        if(!this.toolState.step) {
          const hit = this.selectionManager.hitTestEntities(wp);
          if (hit) {
            // Draw highlight preview
            this.ctx.save();
            this.ctx.globalAlpha = 0.5;
            this.ctx.lineWidth = 4;
            this.drawEntity(this.ctx, hit, this.transform);
            this.ctx.restore();
          }
        } else if (this.toolState.step === 'place_linear') {
          const dx = this.toolState.p2.x - this.toolState.p1.x;
          const dy = this.toolState.p2.y - this.toolState.p1.y;
          const len = Math.sqrt(dx*dx + dy*dy) || 1;
          const perpDist = (-dy*wp.x + dx*wp.y - this.toolState.p2.x*this.toolState.p1.y + this.toolState.p2.y*this.toolState.p1.x) / len;
          const dim = new DimensionEntity('aligned', this.toolState.p1, this.toolState.p2, perpDist);
          this.applyGlobalDimProps(dim);
          dim.color = '#ffaa00';
          this.drawEntity(this.ctx, dim, this.transform);
        } else if (this.toolState.step === 'place_radius') {
          const dim = new DimensionEntity('radius', this.toolState.center, wp);
          this.applyGlobalDimProps(dim);
          dim.color = '#ffaa00';
          this.drawEntity(this.ctx, dim, this.transform);
        } else if (this.toolState.step === 'pick_p2') {
          // Standard 2 point preview
          this.drawPreviewDim(this.toolState.p1, wp, 'aligned');
        }
        break;
      case 'leader':
        if(this.toolState.points?.length) this.drawPreviewPolyline([...this.toolState.points, wp]); break;
      case 'rotate':
        if(this.toolState.basePoint && this.selectedEntities.length) this.drawPreviewRotate(wp); break;
      case 'scale':
        if(this.toolState.basePoint && this.selectedEntities.length) this.drawPreviewScale(wp); break;
      case 'insert_object':
        this.drawPreviewInsertObject(wp); break;
    }
    // Snap marker
    if(this.snapMarker) {
      this.drawSnapMarker(this.snapMarker);
    }
  }


  
  async handleToolClick(wp, sp, e) {
    switch(this.currentTool) {
      case 'select': this.selectionManager.handleSelect(wp, sp, e); break;
      case 'line': this.handleLine(wp); break;
      case 'polyline': this.handlePolyline(wp); break;
      case 'rectangle': this.handleRectangle(wp); break;
      case 'circle': this.handleCircle(wp); break;
      case 'arc': this.handleArc(wp); break;
      case 'ellipse': this.handleEllipse(wp); break;
      case 'polygon': await this.handlePolygon(wp); break;
      case 'spline': this.handleSpline(wp); break;
      case 'xline': this.handleXLine(wp); break;
      case 'wipeout': this.handleWipeout(wp); break;
      case 'fill': this.handleFill(wp); break;
      case 'move': this.handleMove(wp); break;
      case 'copy': this.handleCopy(wp); break;
      case 'stretch': this.handleStretch(wp, sp, e); break;
      case 'mirror': this.handleMirror(wp); break;
      case 'offset': await this.handleOffset(wp); break;
      case 'trim': this.handleTrim(wp); break;
      case 'extend': this.handleExtend(wp); break;
      case 'join': this.handleJoin(wp); break;
      case 'insert_object': this.handleInsertObject(wp); break;
      case 'fillet': await this.handleFillet(wp); break;
      case 'rotate': this.handleRotate(wp); break;
      case 'scale': this.handleScale(wp); break;
      case 'array': await this.handleArray(wp); break;
      case 'text': await this.handleText(wp); break;
      case 'mtext': await this.handleMText(wp); break;
      case 'leader': await this.handleLeader(wp); break;
      case 'tag': await this.handleTag(wp); break;
      case 'dimLinear': this.handleDimLinear(wp); break;
      case 'dimAligned': this.handleDimAligned(wp); break;
      case 'dimRadius': this.handleDimRadius(wp); break;
      case 'dimDiameter': this.handleDimDiameter(wp); break;
      case 'dimAngular': this.handleDimAngular(wp); break;
      case 'dimArc': this.handleDimArc(wp); break;
      case 'dimSmart': this.handleDimSmart(wp); break;
      case 'erase': this.handleErase(wp); break;
      case 'explode': this.handleExplode(wp); break;
      case 'chamfer': await this.handleChamfer(wp); break;
      case 'matchprop': this.handleMatchProp(wp); break;
    }
    this.render();
  }


  
  handleToolMove(wp, sp) {
    // Update hover state — pure state, no drawing
    if(this.gripEditing) {
      this.gripEditing.entity.setGrip(this.gripEditing.index, wp);
      if(this.currentTool !== 'select') this.currentTool = 'select';
      this.render(); // geometry changed, needs full redraw
      return;
    }
    this.hoveredGrip = this.currentTool === 'select' ? this.selectionManager.hitTestGrips(wp) : null;
    // Schedule draft redraw — drawToolPreview() will be called by renderDraft()
    this.app.renderDraftOnly();
  }


  handleLine(wp) {
    if(!this.toolState.p1) {
      this.toolState.p1=wp.clone();
      this.lastPoint=wp.clone();
      document.getElementById('cmdPrompt').textContent='Specify next point:';
    } else {
      const line=new LineEntity(this.toolState.p1, wp.clone());
      this.applyCurrentProps(line);
      this.addEntity(line);
      this.undoManager.push({type:'add', entity:line});
      this.toolState.p1=wp.clone();
      this.lastPoint=wp.clone();
      this.uiManager.updateEntityCount();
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

  handleXLine(wp) {
    if(!this.toolState.p1) {
      this.toolState.p1=wp.clone();
      this.lastPoint=wp.clone();
      document.getElementById('cmdPrompt').textContent='Specify through point:';
    } else {
      const dir = wp.sub(this.toolState.p1);
      if(dir.len() > 1e-5) {
        const xlineLayer = this.appSettings?.xlineLayer || 'A-CONSTR';
        if (this.layerManager?.ensureLayerExists) {
          this.layerManager.ensureLayerExists(xlineLayer, '#64748b', 'dashed');
        }
        const xl = new XLineEntity(this.toolState.p1.clone(), dir);
        this.applyCurrentProps(xl);
        xl.layer = xlineLayer;
        xl.linetype = 'dashed';
        this.addEntity(xl);
        this.undoManager.push({type:'add', entity:xl});
        this.uiManager.updateEntityCount();
        this.cmdLog(`✓ Created Construction XLine on layer "${xlineLayer}" (Dashed).`);
      }
      this.setTool(this.currentTool);
    }
  }



  handleWipeout(wp) {
    if(!this.toolState.points) {
      this.toolState.points=[wp.clone()];
      this.lastPoint=wp.clone();
      document.getElementById('cmdPrompt').textContent='Specify next point (Enter to finish):';
    } else {
      this.toolState.points.push(wp.clone());
      this.lastPoint=wp.clone();
    }
  }



  handleFill(wp) {
    const mode = this.toolState.fillMode || 'bucket';
    const pattern = this.toolState.fillPattern || 'solid';
    const scale = this.toolState.fillScale || 1.0;
    const fillColor = this.toolState.fillColor || 'BYLAYER';
    const fillOpacity = (this.toolState.fillOpacity !== undefined) ? this.toolState.fillOpacity : 0.5;
    const fillLayer = document.getElementById('fillLayerSelect')?.value || this.currentLayer || '0';

    const createFill = (pts, msg) => {
      const h = new HatchEntity(pts, pattern);
      h.scale = scale;
      h.fillColor = fillColor;
      h.fillOpacity = fillOpacity;
      h.layer = fillLayer;
      // Only override color if not ByLayer
      if (fillColor !== 'BYLAYER') h.color = fillColor;
      this.addEntity(h);
      this.undoManager.push({type:'add', entity:h});
      this.uiManager.updateEntityCount();
      this.cmdLog(msg);
      this.setTool('select');
    };

    if (mode === 'bucket') {
      const detectedBoundary = this.autoDetectBoundary(wp);
      if(detectedBoundary && detectedBoundary.length >= 3) {
        createFill(detectedBoundary, 'Fill created from auto-detected boundary.');
      } else {
        this.cmdLog('No closed boundary detected at point. Try clicking closer inside a shape.');
      }
    } else if (mode === 'select') {
      const hit = this.selectionManager.hitTestEntities(wp);
      if(hit && (hit.type==='RECTANGLE' || hit.type==='CIRCLE' || hit.type==='POLYGON' || hit.type==='POLYLINE' || hit.type==='SPLINE')) {
        let pts = [];
        if(hit.type==='RECTANGLE') {
          const w = hit.width, h = hit.height;
          pts = [hit.p1, new Vec2(hit.p1.x+w, hit.p1.y), new Vec2(hit.p1.x+w, hit.p1.y+h), new Vec2(hit.p1.x, hit.p1.y+h)];
        } else if(hit.type==='CIRCLE') {
          for(let i=0; i<32; i++) {
            const a = (i/32)*Math.PI*2;
            pts.push(hit.center.add(new Vec2(hit.radius*Math.cos(a), hit.radius*Math.sin(a))));
          }
        } else if(hit.type==='POLYGON' || hit.type==='POLYLINE') {
          if (hit.points) pts = hit.points.map(p=>p.clone());
          else if (hit.type==='POLYGON') {
             for(let i=0; i<hit.sides; i++) {
               const a = hit.rotation + (i/hit.sides)*Math.PI*2;
               pts.push(hit.center.add(new Vec2(hit.radius*Math.cos(a), hit.radius*Math.sin(a))));
             }
          }
        }
        if(pts.length >= 3) {
          createFill(pts, 'Fill created from selected entity.');
        } else {
          this.cmdLog('Selected entity does not have enough points for a fill.');
        }
      } else {
         this.cmdLog('Please select a closed shape (Rectangle, Circle, Polygon, Polyline).');
      }
    } else if (mode === 'draw') {
      if(!this.toolState.points) {
        this.toolState.points=[wp.clone()];
        this.lastPoint=wp.clone();
        document.getElementById('cmdPrompt').textContent='Specify next point for Fill boundary (Enter to finish):';
      } else {
        this.toolState.points.push(wp.clone());
        this.lastPoint=wp.clone();
      }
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
      this.addEntity(rect);
      this.undoManager.push({type:'add', entity:rect});
      this.uiManager.updateEntityCount();
      this.setTool(this.currentTool);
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
      this.addEntity(circle);
      this.undoManager.push({type:'add', entity:circle});
      this.uiManager.updateEntityCount();
      this.setTool(this.currentTool);
    }
  }


  
  handleArc(wp) {
    if(!this.toolState.center) {
      this.toolState.center=wp.clone();
      this.lastPoint=wp.clone();
      document.getElementById('cmdPrompt').textContent='Specify start point:';
    } else if(this.toolState.startAngle === undefined) {
      this.toolState.startAngle=Math.atan2(wp.y-this.toolState.center.y, wp.x-this.toolState.center.x);
      this.toolState.radius=this.toolState.center.dist(wp);
      this.lastPoint=wp.clone();
      document.getElementById('cmdPrompt').textContent='Specify end point:';
    } else {
      const endAngle=Math.atan2(wp.y-this.toolState.center.y, wp.x-this.toolState.center.x);
      const arc=new ArcEntity(this.toolState.center, this.toolState.radius, this.toolState.startAngle, endAngle);
      this.applyCurrentProps(arc);
      this.addEntity(arc);
      this.undoManager.push({type:'add', entity:arc});
      this.uiManager.updateEntityCount();
      this.setTool(this.currentTool);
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
      this.addEntity(ellipse);
      this.undoManager.push({type:'add', entity:ellipse});
      this.uiManager.updateEntityCount();
      this.setTool(this.currentTool);
    }
  }


  
  async handlePolygon(wp) {
    if(!this.toolState.center) {
      if(!this.toolState.sides) {
        this.toolState.sides=parseInt(await this.customPrompt('Number of sides:','6'))||6;
      }
      this.toolState.center=wp.clone();
      this.lastPoint=wp.clone();
      document.getElementById('cmdPrompt').textContent='Specify radius:';
    } else {
      const r=this.toolState.center.dist(wp);
      const poly=new PolygonEntity(this.toolState.center, r, this.toolState.sides);
      this.applyCurrentProps(poly);
      this.addEntity(poly);
      this.undoManager.push({type:'add', entity:poly});
      this.uiManager.updateEntityCount();
      this.setTool(this.currentTool);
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


  handleMove(wp) {
    if(!this.selectedEntities.length && !this.toolState.basePoint) {
      const hit=this.selectionManager.hitTestEntities(wp);
      if(hit) {
        hit.selected=true;
        this.selectionManager.updateSelection();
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
      this.selectionManager.clearSelection();
      this.setTool(this.currentTool);
      this.cmdLog(`${moves.length} entity(ies) moved.`);
    }
  }


  
  handleCopy(wp) {
    if(!this.selectedEntities.length && !this.toolState.basePoint) {
      const hit=this.selectionManager.hitTestEntities(wp);
      if(hit) {
        hit.selected=true;
        this.selectionManager.updateSelection();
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
      this.addEntity(c);
        newEnts.push(c);
      });
      this.undoManager.push({type:'add_batch', entities:newEnts});
      this.uiManager.updateEntityCount();
      // basePoint is NOT updated here to allow multiple copies from the original base point
      this.cmdLog(`${newEnts.length} entity(ies) copied.`);
    }
  }


  
  handleMirror(wp) {
    if(!this.selectedEntities.length && !this.toolState.p1) {
      const hit=this.selectionManager.hitTestEntities(wp);
      if(hit) { hit.selected=true; this.selectionManager.updateSelection(); }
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
      this.addEntity(c);
          newEnts.push(c);
        }
      });
      this.undoManager.push({type:'add_batch', entities:newEnts});
      this.selectionManager.clearSelection();
      this.uiManager.updateEntityCount();
      this.setTool(this.currentTool);
      this.cmdLog(`${newEnts.length} entity(ies) mirrored.`);
    }
  }


  
  async handleOffset(wp) {
    if(!this.toolState.distance) {
      const dist=parseFloat(await this.customPrompt('Offset distance:','5'));
      if(isNaN(dist)||dist<=0) { this.cancelTool(); return; }
      this.toolState.distance=dist;
      document.getElementById('cmdPrompt').textContent='Select object to offset:';
    } else if(!this.toolState.target) {
      const hit=this.selectionManager.hitTestEntities(wp);
      if(hit) {
        this.toolState.target = hit;
        document.getElementById('cmdPrompt').textContent='Specify point on side to offset:';
      }
    } else {
      const offsetEnt=this.offsetEntity(this.toolState.target, this.toolState.distance, wp);
      if(offsetEnt) {
        this.applyCurrentProps(offsetEnt);
        Object.assign(offsetEnt, {
          layer: this.toolState.target.layer, 
          color: this.toolState.target.color, 
          lineWeight: this.toolState.target.lineWeight,
          lineType: this.toolState.target.lineType
        });
        this.addEntity(offsetEnt);
        this.undoManager.push({type:'add', entity:offsetEnt});
        this.uiManager.updateEntityCount();
        this.cmdLog('Offset created.');
      }
      this.toolState.target = null;
      document.getElementById('cmdPrompt').textContent='Select object to offset:';
    }
  }


  
  handleTrim(wp) {
    const hit = this.selectionManager.hitTestEntities(wp);
    if (hit) {
      const cuttingEdges = this.entities.filter(e => e.id !== hit.id && e.visible !== false && (e.space || 'model') === this.workspaceMode);
      this.trimEntity(hit, cuttingEdges, wp);
      this.render();
    }
  }


  
  handleJoin(wp) {
    const hit=this.selectionManager.hitTestEntities(wp);
    if(hit) {
      hit.selected = !hit.selected;
      this.selectionManager.updateSelection();
    }
  }



  handleExtend(wp) {
    const hit = this.selectionManager.hitTestEntities(wp);
    if (hit) {
      const boundaries = this.entities.filter(e => e.id !== hit.id && e.visible !== false && (e.space || 'model') === this.workspaceMode);
      this.extendEntity(hit, boundaries, wp);
      this.render();
    }
  }


  
  async handleFillet(wp) {
    if(!this.toolState.radius) {
      const r=parseFloat(await this.customPrompt('Fillet radius:','5'));
      if(isNaN(r)||r<0) { this.cancelTool(); return; }
      this.toolState.radius=r;
      document.getElementById('cmdPrompt').textContent='Select first object:';
    } else if(!this.toolState.e1) {
      const hit=this.selectionManager.hitTestEntities(wp);
      if(hit) { this.toolState.e1=hit; document.getElementById('cmdPrompt').textContent='Select second object:'; }
this.toolState.center=wp.clone();
      this.lastPoint=wp.clone();
      document.getElementById('cmdPrompt').textContent='Specify radius:';
    } else {
      const r=this.toolState.center.dist(wp);
      const poly=new PolygonEntity(this.toolState.center, r, this.toolState.sides);
      this.applyCurrentProps(poly);
      this.addEntity(poly);
      this.undoManager.push({type:'add', entity:poly});
      this.uiManager.updateEntityCount();
      this.setTool(this.currentTool);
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


  handleMove(wp) {
    if(!this.selectedEntities.length && !this.toolState.basePoint) {
      const hit=this.selectionManager.hitTestEntities(wp);
      if(hit) {
        hit.selected=true;
        this.selectionManager.updateSelection();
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
      this.selectionManager.clearSelection();
      this.setTool(this.currentTool);
      this.cmdLog(`${moves.length} entity(ies) moved.`);
    }
  }


  
  handleCopy(wp) {
    if(!this.selectedEntities.length && !this.toolState.basePoint) {
      const hit=this.selectionManager.hitTestEntities(wp);
      if(hit) {
        hit.selected=true;
        this.selectionManager.updateSelection();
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
      this.addEntity(c);
        newEnts.push(c);
      });
      this.undoManager.push({type:'add_batch', entities:newEnts});
      this.uiManager.updateEntityCount();
      // basePoint is NOT updated here to allow multiple copies from the original base point
      this.cmdLog(`${newEnts.length} entity(ies) copied.`);
    }
  }


  
  handleMirror(wp) {
    if(!this.selectedEntities.length && !this.toolState.p1) {
      const hit=this.selectionManager.hitTestEntities(wp);
      if(hit) { hit.selected=true; this.selectionManager.updateSelection(); }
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
      this.addEntity(c);
          newEnts.push(c);
        }
      });
      this.undoManager.push({type:'add_batch', entities:newEnts});
      this.selectionManager.clearSelection();
      this.uiManager.updateEntityCount();
      this.setTool(this.currentTool);
      this.cmdLog(`${newEnts.length} entity(ies) mirrored.`);
    }
  }


  
  async handleOffset(wp) {
    if(!this.toolState.distance) {
      const dist=parseFloat(await this.customPrompt('Offset distance:','5'));
      if(isNaN(dist)||dist<=0) { this.cancelTool(); return; }
      this.toolState.distance=dist;
      document.getElementById('cmdPrompt').textContent='Select object to offset:';
    } else if(!this.toolState.target) {
      const hit=this.selectionManager.hitTestEntities(wp);
      if(hit) {
        this.toolState.target = hit;
        document.getElementById('cmdPrompt').textContent='Specify point on side to offset:';
      }
    } else {
      const offsetEnt=this.offsetEntity(this.toolState.target, this.toolState.distance, wp);
      if(offsetEnt) {
        this.applyCurrentProps(offsetEnt);
        Object.assign(offsetEnt, {
          layer: this.toolState.target.layer, 
          color: this.toolState.target.color, 
          lineWeight: this.toolState.target.lineWeight,
          lineType: this.toolState.target.lineType
        });
        this.addEntity(offsetEnt);
        this.undoManager.push({type:'add', entity:offsetEnt});
        this.uiManager.updateEntityCount();
        this.cmdLog('Offset created.');
      }
      this.toolState.target = null;
      document.getElementById('cmdPrompt').textContent='Select object to offset:';
    }
  }


  
  handleTrim(wp) {
    const hit = this.selectionManager.hitTestEntities(wp);
    if (hit) {
      const cuttingEdges = this.entities.filter(e => e.id !== hit.id && e.visible !== false && (e.space || 'model') === this.workspaceMode);
      this.trimEntity(hit, cuttingEdges, wp);
      this.render();
    }
  }


  
  handleJoin(wp) {
    const hit=this.selectionManager.hitTestEntities(wp);
    if(hit) {
      hit.selected = !hit.selected;
      this.selectionManager.updateSelection();
    }
  }



  handleExtend(wp) {
    const hit = this.selectionManager.hitTestEntities(wp);
    if (hit) {
      const boundaries = this.entities.filter(e => e.id !== hit.id && e.visible !== false && (e.space || 'model') === this.workspaceMode);
      this.extendEntity(hit, boundaries, wp);
      this.render();
    }
  }


  
  async handleFillet(wp) {
    if(!this.toolState.radius) {
      const r=parseFloat(await this.customPrompt('Fillet radius:','5'));
      if(isNaN(r)||r<0) { this.cancelTool(); return; }
      this.toolState.radius=r;
      document.getElementById('cmdPrompt').textContent='Select first object:';
    } else if(!this.toolState.e1) {
      const hit=this.selectionManager.hitTestEntities(wp);
      if(hit) { this.toolState.e1=hit; document.getElementById('cmdPrompt').textContent='Select second object:'; }
    } else {
      const hit=this.selectionManager.hitTestEntities(wp);
      if(hit && hit!==this.toolState.e1) {
        this.createFillet(this.toolState.e1, hit, this.toolState.radius);
        this.setTool(this.currentTool);
      }
    }
  }


  
  handleRotate(wp) {
    if(!this.selectedEntities.length && !this.toolState.basePoint) {
      const hit=this.selectionManager.hitTestEntities(wp);
      if(hit) { hit.selected=true; this.selectionManager.updateSelection(); }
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
      this.selectionManager.clearSelection();
      this.setTool(this.currentTool);
      this.cmdLog(`Rotated ${(rotAngle*180/Math.PI).toFixed(1)}°.`);
    }
  }


  
  handleScale(wp) {
    if (this.app?.handleScale) return this.app.handleScale(wp);
  }

  handleStretch(wp, sp, e) {
    if (this.app?.handleStretch) return this.app.handleStretch(wp, sp, e);
  }

  async handleArray(wp) {
    if (this.app?.handleArray) return this.app.handleArray(wp);
  }

  async handleText(wp) {
    if (this.app?.handleText) return this.app.handleText(wp);
  }

  async handleMText(wp) {
    if (this.app?.handleMText) return this.app.handleMText(wp);
  }

  async handleLeader(wp) {
    if (this.app?.handleLeader) return this.app.handleLeader(wp);
  }

  async handleTag(wp) {
    if (this.app?.handleTag) return this.app.handleTag(wp);
  }

  handleDimLinear(wp) {
    if (this.app?.handleDimLinear) return this.app.handleDimLinear(wp);
  }

  handleDimAligned(wp) {
    if (this.app?.handleDimAligned) return this.app.handleDimAligned(wp);
  }

  handleDimRadius(wp) {
    if (this.app?.handleDimRadius) return this.app.handleDimRadius(wp);
  }

  handleDimDiameter(wp) {
    if (this.app?.handleDimDiameter) return this.app.handleDimDiameter(wp);
  }

  handleDimAngular(wp) {
    if (this.app?.handleDimAngular) return this.app.handleDimAngular(wp);
  }

  handleDimArc(wp) {
    if (this.app?.handleDimArc) return this.app.handleDimArc(wp);
  }

  handleDimSmart(wp) {
    if (this.app?.handleDimSmart) return this.app.handleDimSmart(wp);
  }

  async handleObject() {
    if (this.app?.handleObject) return this.app.handleObject();
  }



  async handleAutoDim() {
    if (!this.selectedEntities.length) {
      this.cmdLog("No entities selected for AutoDim.");
      this.setTool('select');
      return;
    }
    let offset = parseFloat(document.getElementById('autoDimOffset')?.value) || 10;
    offset *= (this.dimScale || 1.0);
    const newDims = [];

    const normalizeSegment = (pA, pB, off) => {
      const dx = pB.x - pA.x;
      const dy = pB.y - pA.y;
      if (Math.abs(dy) > Math.abs(dx)) {
        if (dy > 0) return { p1: pB, p2: pA, offset: -off };
      } else {
        if (dx < 0) return { p1: pB, p2: pA, offset: -off };
      }
      return { p1: pA, p2: pB, offset: off };
    };

    this.selectedEntities.forEach(e => {
      if (e.type === 'LINE') {
        const norm = normalizeSegment(e.p1, e.p2, offset);
        const dim = new DimensionEntity('aligned', norm.p1, norm.p2, norm.offset);
        this.applyGlobalDimProps(dim);
        newDims.push(dim);
      } else if (e.type === 'RECTANGLE') {
        const p1 = e.p1, p2 = e.p2;
        const pts = [
          new Vec2(Math.min(p1.x, p2.x), Math.min(p1.y, p2.y)), // TL
          new Vec2(Math.max(p1.x, p2.x), Math.min(p1.y, p2.y)), // TR
          new Vec2(Math.max(p1.x, p2.x), Math.max(p1.y, p2.y)), // BR
          new Vec2(Math.min(p1.x, p2.x), Math.max(p1.y, p2.y))  // BL
        ];
        
        for (let i = 0; i < 4; i++) {
          const ptA = pts[i];
          const ptB = pts[(i + 1) % 4];
          const norm = normalizeSegment(ptA, ptB, offset);
          let dim = new DimensionEntity('aligned', norm.p1, norm.p2, norm.offset);
          this.applyGlobalDimProps(dim);
          newDims.push(dim);
        }
      } else if (e.type === 'POLYLINE' || e.type === 'POLYGON') {
        if (!e.points || e.points.length < 2) return;
        
        let signedArea = 0;
        for (let i = 0; i < e.points.length; i++) {
          const curr = e.points[i];
          const next = e.points[(i + 1) % e.points.length];
          signedArea += (curr.x * next.y - next.x * curr.y);
        }
        // If Area > 0, it's visually Clockwise.
        const isClockwise = signedArea >= 0;
        
        for (let i = 0; i < e.points.length; i++) {
          const isLast = (i === e.points.length - 1);
          if (isLast && !e.closed && e.type !== 'POLYGON') continue;
          
          let pA = e.points[i];
          let pB = e.points[(i + 1) % e.points.length];
          
          const dx = pB.x - pA.x;
          const dy = pB.y - pA.y;
          if (dx === 0 && dy === 0) continue;
          
          let baseOffset = isClockwise ? offset : -offset;
          
          const norm = normalizeSegment(pA, pB, baseOffset);
          let dim = new DimensionEntity('aligned', norm.p1, norm.p2, norm.offset);
          this.applyGlobalDimProps(dim);
          newDims.push(dim);
        }
      } else if (e.type === 'CIRCLE' || e.type === 'ARC') {
        const p2 = new Vec2(e.center.x + e.radius, e.center.y);
        const dim = new DimensionEntity('radius', e.center, p2);
        this.applyGlobalDimProps(dim);
        newDims.push(dim);
      }
    });
    
    if (newDims.length > 0) {
      newDims.forEach(d => this.addEntity(d));
      this.undoManager.push({type: 'add_batch', entities: newDims});
      this.uiManager.updateEntityCount();
      this.cmdLog(`AutoDim created ${newDims.length} dimensions.`);
    }
    this.setTool(this.currentTool);
  }

  handleErase(wp) {
    const hit=this.selectionManager.hitTestEntities(wp);
    if(hit) {
      this.entities=this.entities.filter(e=>e.id!==hit.id);
      this.undoManager.push({type:'delete', entities:[hit]});
      this.uiManager.updateEntityCount();
      this.cmdLog('Entity erased.');
    }
  }


  
  async handleChamfer(wp) {
    if(!this.toolState.dist) {
      const d=parseFloat(await this.customPrompt('Chamfer distance:','5'));
      if(isNaN(d)||d<=0) { this.cancelTool(); return; }
      this.toolState.dist=d;
      document.getElementById('cmdPrompt').textContent='Select first object:';
    } else if(!this.toolState.e1) {
      const hit=this.selectionManager.hitTestEntities(wp);
      if(hit) { this.toolState.e1=hit; document.getElementById('cmdPrompt').textContent='Select second object:'; }
    } else {
      const hit=this.selectionManager.hitTestEntities(wp);
      if(hit && hit!==this.toolState.e1) {
        this.createChamfer(this.toolState.e1, hit, this.toolState.dist);
        this.setTool(this.currentTool);
      }
    }
  }



  handleExplode(wp) {
    const hit=this.selectionManager.hitTestEntities(wp);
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
      this.addEntity(l);
        newEnts.push(l);
      }
    } else if(hit.type==='POLYLINE') {
      for(let i=0;i<hit.points.length-1;i++) {
        const l=new LineEntity(hit.points[i],hit.points[i+1]);
        this.applyCurrentProps(l);
      this.addEntity(l);
        newEnts.push(l);
      }
      if(hit.closed) {
        const l=new LineEntity(hit.points[hit.points.length-1],hit.points[0]);
        this.applyCurrentProps(l);
      this.addEntity(l);
        newEnts.push(l);
      }
    } else if(hit.type==='POLYGON') {
      const pts=hit.getPoints();
      for(let i=0;i<pts.length;i++) {
        const l=new LineEntity(pts[i],pts[(i+1)%pts.length]);
        this.applyCurrentProps(l);
      this.addEntity(l);
        newEnts.push(l);
      }
    }
    
    if(newEnts.length) {
      this.entities=this.entities.filter(e=>e.id!==hit.id);
      this.undoManager.push({type:'explode', removed:hit, added:newEnts});
      this.uiManager.updateEntityCount();
      this.cmdLog('Entity exploded.');
    }
    this.setTool(this.currentTool);
  }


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

  drawPreviewPolyline(points, isWipeout = false, isFill = false) {
    if(points.length<2) return;
    const ctx=this.ctx;
    ctx.save();
    ctx.strokeStyle='#4a9eff';
    ctx.lineWidth = isFill ? 2 : 1;
    ctx.setLineDash([4,4]);
    ctx.beginPath();
    const s0=this.transform.worldToScreen(points[0]);
    ctx.moveTo(s0.x,s0.y);
    for(let i=1;i<points.length;i++) { const s=this.transform.worldToScreen(points[i]); ctx.lineTo(s.x,s.y); }
    if(isWipeout || isFill) ctx.closePath();
    ctx.stroke();
    if(isWipeout) {
      ctx.fillStyle = '#ffffff';
      ctx.globalCompositeOperation = 'destination-out';
      ctx.fill();
    } else if(isFill) {
      ctx.fillStyle = 'rgba(74, 158, 255, 0.3)';
      ctx.fill();
    }
    ctx.restore();
  }

  drawPreviewXLine(p1, wp) {
    const dir = wp.sub(p1);
    if(dir.len() < 1e-5) return;
    const normDir = dir.normalize();

    let w = 3000, h = 2000;
    if (this.canvas) {
      w = this.canvas.width || 3000;
      h = this.canvas.height || 2000;
    }
    const pad = 100;

    const sp1 = this.transform.worldToScreen(p1);
    const sp2 = this.transform.worldToScreen(p1.add(normDir));
    const sDx = sp2.x - sp1.x;
    const sDy = sp2.y - sp1.y;
    const sLen = Math.hypot(sDx, sDy);
    if (sLen < 1e-6) return;

    const sDir = { x: sDx / sLen, y: sDy / sLen };
    const clipped = XLineEntity.clipInfiniteLineToViewport(sp1, sDir, -pad, -pad, w + pad, h + pad);
    if (!clipped) return;

    const ctx = this.ctx;
    ctx.save();
    ctx.strokeStyle = '#4a9eff';
    ctx.lineWidth = 1;
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    ctx.moveTo(clipped.p1.x, clipped.p1.y);
    ctx.lineTo(clipped.p2.x, clipped.p2.y);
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
    
    if(this.toolState.startAngle === undefined) {
      // Step 1: Picking radius / start angle
      const r=center.dist(wp)*this.transform.scale;
      ctx.beginPath(); ctx.arc(c.x,c.y,r,0,Math.PI*2); ctx.stroke();
      const p = this.transform.worldToScreen(wp);
      ctx.beginPath(); ctx.moveTo(c.x,c.y); ctx.lineTo(p.x,p.y); ctx.stroke();
    } else {
      // Step 2: Picking end angle
      const r=this.toolState.radius*this.transform.scale;
      const ea=Math.atan2(wp.y-center.y, wp.x-center.x);
      const sa=this.toolState.startAngle;
      
      ctx.beginPath(); 
      // Draw the actual arc path being created
      ctx.arc(c.x,c.y,r,-ea,-sa); 
      ctx.stroke();
      
      // Draw faint lines from center to start and end for visual feedback
      ctx.strokeStyle='rgba(74,158,255,0.3)';
      const p1 = this.transform.worldToScreen(new Vec2(center.x + Math.cos(sa)*this.toolState.radius, center.y + Math.sin(sa)*this.toolState.radius));
      const p2 = this.transform.worldToScreen(wp);
      ctx.beginPath(); ctx.moveTo(c.x, c.y); ctx.lineTo(p1.x, p1.y); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(c.x, c.y); ctx.lineTo(p2.x, p2.y); ctx.stroke();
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
    const ry=Math.max(0.1, Math.abs(d.dot(perp)));
    ctx.beginPath();
    ctx.ellipse(c.x,c.y,rx*this.transform.scale,ry*this.transform.scale,this.toolState.rotation,0,Math.PI*2);
    ctx.stroke();
    
    // Draw minor axis line
    const p = this.transform.worldToScreen(wp);
    ctx.beginPath(); ctx.moveTo(c.x, c.y); ctx.lineTo(p.x, p.y); ctx.stroke();
    ctx.restore();
  }



  drawPreviewSpline(pts) {
    if(pts.length < 2) return;
    const ctx=this.ctx;
    ctx.save();
    ctx.strokeStyle='#4a9eff';
    ctx.lineWidth=1;
    ctx.setLineDash([4,4]);
    
    // Draw raw polyline faint
    ctx.strokeStyle='rgba(74,158,255,0.3)';
    ctx.beginPath();
    const s0=this.transform.worldToScreen(pts[0]);
    ctx.moveTo(s0.x, s0.y);
    for(let i=1;i<pts.length;i++) {
      const s=this.transform.worldToScreen(pts[i]);
      ctx.lineTo(s.x, s.y);
    }
    ctx.stroke();

    // Draw spline curve overlay using actual SplineEntity logic
    ctx.strokeStyle='#4a9eff';
    const tempSpline = new SplineEntity(pts);
    const curve = tempSpline.getCurvePoints();
    if (curve.length >= 2) {
      ctx.beginPath();
      const c0 = this.transform.worldToScreen(curve[0]);
      ctx.moveTo(c0.x, c0.y);
      for(let i=1; i<curve.length; i++) {
        const c = this.transform.worldToScreen(curve[i]);
        ctx.lineTo(c.x, c.y);
      }
      ctx.stroke();
    }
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



  drawPreviewStretch(wp) {
    const ctx=this.ctx;
    const offset=wp.sub(this.toolState.basePoint);
    ctx.save();
    ctx.strokeStyle='rgba(74,158,255,0.8)';
    ctx.lineWidth=1;
    ctx.setLineDash([4,4]);
    
    // We only want to draw the entities that are being stretched
    const stretchedEntities = new Set(this.toolState.stretchGrips.map(g => g.entity));
    stretchedEntities.forEach(e => {
      const ghost = e.clone();
      // Apply offset to the specific grips
      this.toolState.stretchGrips.filter(g => g.entity === e).forEach(g => {
        ghost.setGrip(g.index, g.startPos.add(offset));
      });
      ghost.draw(ctx, this.transform);
    });
    
    // Draw offset rubber band
    ctx.strokeStyle='rgba(255,165,0,0.5)';
    ctx.beginPath();
    const sp1 = this.transform.worldToScreen(this.toolState.basePoint);
    const sp2 = this.transform.worldToScreen(wp);
    ctx.moveTo(sp1.x, sp1.y);
    ctx.lineTo(sp2.x, sp2.y);
    ctx.stroke();
    
    ctx.restore();
  }


  
  drawPreviewOffset(target, dist, wp) {
    const offsetEnt = this.offsetEntity(target, dist, wp);
    if (!offsetEnt) return;
    const ctx = this.ctx;
    ctx.save();
    ctx.strokeStyle = this.appSettings.highlightColor || '#ffbb00';
    ctx.lineWidth = 1/this.transform.scale;
    ctx.beginPath();
    offsetEnt.draw(ctx, this.transform);
    ctx.stroke();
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


  
  drawPreviewDim(p1, p2, type, offset=5) {
    const dim=new DimensionEntity(type, p1, p2, offset);
    dim.textHeight=2.5; dim.precision=2;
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
    ctx.strokeStyle='#a0a0a0';
    ctx.setLineDash([2,2]);
    this.selectedEntities.forEach(e => {
      const c=e.clone();
      this.scaleEntity(c, this.toolState.basePoint, factor);
      c.selected=true;
      c.draw(ctx, this.transform);
    });
    ctx.restore();
  }



  drawPreviewTrim(wp) {
    const hit = this.selectionManager.hitTestEntities(wp);
    if (!hit) return;
    
    const cuttingEdges = this.entities.filter(e => e.id !== hit.id && e.visible !== false && (e.space || 'model') === this.workspaceMode);
    const seg = this.getTrimSegment(hit, cuttingEdges, wp);
    if (!seg) return;
    
    this.ctx.save();
    this.ctx.strokeStyle = '#e74c3c'; // Red highlight for trimming
    this.ctx.lineWidth = 2 / this.transform.scale;
    this.ctx.setLineDash([6 / this.transform.scale, 4 / this.transform.scale]);
    this.ctx.beginPath();
    
    if (seg.type === 'LINE') {
       this.ctx.moveTo(seg.p1.x, seg.p1.y);
       this.ctx.lineTo(seg.p2.x, seg.p2.y);
    } else if (seg.type === 'CIRCLE' || seg.type === 'ARC') {
       // Canvas draws arc counter-clockwise from sa to ea
       let diff = (seg.ea - seg.sa + Math.PI*2) % (Math.PI*2);
       // For trim preview, we just draw the exact segment that getTrimSegment yielded
       this.ctx.arc(seg.center.x, seg.center.y, seg.radius, seg.sa, seg.ea);
    }
    this.ctx.stroke();
    
    // Draw an X at the click point
    const xSize = 5 / this.transform.scale;
    this.ctx.beginPath();
    this.ctx.moveTo(wp.x - xSize, wp.y - xSize);
    this.ctx.lineTo(wp.x + xSize, wp.y + xSize);
    this.ctx.moveTo(wp.x + xSize, wp.y - xSize);
    this.ctx.lineTo(wp.x - xSize, wp.y + xSize);
    this.ctx.stroke();
    
    this.ctx.restore();
  }



  drawPreviewInsertObject(wp) {
    const name = this.toolState.blockName;
    const block = this.blocks.get(name);
    if (!block) return;
    
    this.ctx.save();
    this.ctx.globalAlpha = 0.6;
    const insert = new InsertEntity(name, wp, 1, 0);
    this.applyCurrentProps(insert);
    insert.draw(this.ctx, this.transform);
    this.ctx.restore();
  }


  
  handleMatchProp(wp) {
    const hit=this.selectionManager.hitTestEntities(wp);
    if(!this.toolState.sourceEntity) {
      if(hit) {
        this.toolState.sourceEntity=hit;
        this.cmdLog(`Source properties copied from ${hit.type}. Select destination object(s).`);
        document.getElementById('cmdPrompt').textContent='Select destination:';
      }
    } else {
      if(hit && hit!==this.toolState.sourceEntity) {
        const oldData=this.serializeEntity(hit);
        hit.layer=this.toolState.sourceEntity.layer;
        hit.color=this.toolState.sourceEntity.color;
        hit.linetype=this.toolState.sourceEntity.linetype;
        hit.lineweight=this.toolState.sourceEntity.lineweight;
        this.undoManager.push({type:'modify', entity:hit, oldData, newData:this.serializeEntity(hit)});
        this.cmdLog(`Properties applied to ${hit.type}.`);
      }
    }
  }

  handleViewport(wp) {
    if(!this.toolState.p1) {
      this.toolState.p1 = wp.clone();
      document.getElementById('cmdPrompt').textContent = 'Specify second corner:';
    } else {
      // Auto-compute model bounds center so the drawn viewport immediately displays the main drawing
      let modelCenter = new Vec2(0, 0);
      let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
      (this.entities || []).forEach(e => {
        if ((!e.space || e.space === 'model') && e.visible && e.getBounds) {
          try {
            const b = e.getBounds();
            if (b && b.min && b.max && isFinite(b.min.x) && isFinite(b.max.x)) {
              minX = Math.min(minX, b.min.x); maxX = Math.max(maxX, b.max.x);
              minY = Math.min(minY, b.min.y); maxY = Math.max(maxY, b.max.y);
            }
          } catch(err) {}
        }
      });
      if (isFinite(minX) && isFinite(maxX)) {
        modelCenter = new Vec2((minX + maxX) / 2, (minY + maxY) / 2);
      }
      const vp = new ViewportEntity(this.toolState.p1, wp.clone(), modelCenter, 1);
      vp.space = (this.workspaceMode && this.workspaceMode !== 'model') ? (this.activePaperKey || this.workspaceMode) : (this.activePaperKey || 'layout1');
      this.addEntity(vp);
      this.undoManager.push({type:'add', entity:vp});
      this.setTool(this.currentTool);
      this.cmdLog('Viewport created & centered on drawing.');
      this.updateViewportList();
    }
  }

  handleInsertObject(wp) {
    const name = this.toolState.blockName;
    console.log("blockName:", name);
    const block = this.blocks.get(name);
    console.log("block retrieved:", block);
    if (!block) {
      this.cmdLog("Error: Object not found.");
      this.cancelTool();
      return;
    }
    const insert = new InsertEntity(name, wp, 1, 0);
    this.applyCurrentProps(insert);
    this.undoManager.push({type: 'add', entity: insert});
    this.addEntity(insert);
    this.cmdLog(`Placed Object: ${name}`);
    this.needsFullRender = true;
    console.log("handleInsertObject finished.");
  }



  async handleLibraryImport(event) {
    const files = event.target.files;
    if (!files || files.length === 0) return;
    
    let importCount = 0;
    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      if (!file.name.toLowerCase().endsWith('.dxf')) continue;
      
      try {
        const text = await file.text();
        const parsed = DXFHandler.parse(text);
        if (parsed) {
          let hasBlocks = parsed.metadata && parsed.metadata.blocks && parsed.metadata.blocks.size > 0;
          let hasEntities = parsed.entities && parsed.entities.length > 0;

          if (hasEntities || hasBlocks) {
            if (hasBlocks) {
              parsed.metadata.blocks.forEach((nestedBlock, nestedName) => {
                if (!this.blocks.has(nestedName)) {
                  this.blocks.set(nestedName, nestedBlock);
                  let foundDefault = false;
                  for (let j = 0; j < DefaultLibrary.blocks.length; j++) {
                    if (DefaultLibrary.blocks[j].name === nestedName) {
                      DefaultLibrary.blocks[j] = nestedBlock;
                      foundDefault = true;
                      break;
                    }
                  }
                  if (!foundDefault) {
                    DefaultLibrary.blocks.push(nestedBlock);
                  }
                }
              });
            }
            
            if (hasEntities) {
              const blockName = file.name.replace(/\.dxf$/i, '');
              let minX=Infinity, minY=Infinity, maxX=-Infinity, maxY=-Infinity;
              parsed.entities.forEach(e => {
                if (e.getBounds) {
                   const bounds = e.getBounds();
                   if (bounds.min.x < minX) minX = bounds.min.x;
                   if (bounds.min.y < minY) minY = bounds.min.y;
                   if (bounds.max.x > maxX) maxX = bounds.max.x;
                   if (bounds.max.y > maxY) maxY = bounds.max.y;
                }
              });
              const cx = minX === Infinity ? 0 : (minX + maxX)/2;
              const cy = minY === Infinity ? 0 : (minY + maxY)/2;
              
              const b = new BlockEntity(blockName, parsed.entities, new Vec2(cx, cy));
              b.category = 'Imported';
              
              let existing = null;
              let idx = -1;
              for (let j = 0; j < DefaultLibrary.blocks.length; j++) {
                 if (DefaultLibrary.blocks[j].name === blockName) {
                    existing = DefaultLibrary.blocks[j];
                    idx = j;
                    break;
                 }
              }
              if (idx !== -1) {
                 DefaultLibrary.blocks[idx] = b;
              } else {
                 DefaultLibrary.blocks.push(b);
              }
              this.blocks.set(blockName, b);
            }
            importCount++;
          }
        }
      } catch (e) {
        console.error(`Failed to import ${file.name}:`, e);
      }
    }
    
    if (importCount > 0) {
      let tabImported = document.getElementById('catTabImported');
      if (tabImported) {
        tabImported.style.display = 'block';
        this.selectLibraryCategory('Imported', tabImported);
      } else {
        this.selectLibraryCategory('Imported');
      }
      this.cmdLog(`Imported ${importCount} blocks to the library.`);
    } else {
      this.cmdLog(`No valid DXF objects found to import.`);
    }
    
    // Clear the input so the user can import the exact same folder again if needed
    event.target.value = '';
  }

}
