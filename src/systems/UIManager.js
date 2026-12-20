/**
 * Plinth CAD - UI Manager
 * Handles DOM manipulation and UI states.
 */

export class UIManager {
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




  updateLayoutTabsUI() {
    const container = document.getElementById('layoutTabs');
    if (!container) return;
    
    let html = '';
    
    // Model tab
    const isModel = this.app.workspaceMode === 'model';
    html += `<button class="toolbar-btn" onclick="app.setWorkspaceMode('model')" style="justify-content:flex-start; border:1px solid ${isModel ? 'var(--accent)' : 'var(--border)'}; background:${isModel ? 'rgba(255, 170, 0, 0.1)' : 'transparent'}; color:${isModel ? 'var(--accent)' : 'var(--text-secondary)'}; font-weight:${isModel ? '600' : 'normal'};">Model</button>`;
    
    // Layout tabs
    for (const key in this.app.layouts) {
      const isLayout = this.app.workspaceMode === key;
      const layout = this.app.layouts[key];
      html += `<button class="toolbar-btn" onclick="app.setWorkspaceMode('${key}')" style="justify-content:flex-start; border:1px solid ${isLayout ? 'var(--accent)' : 'var(--border)'}; background:${isLayout ? 'rgba(255, 170, 0, 0.1)' : 'transparent'}; color:${isLayout ? 'var(--accent)' : 'var(--text-secondary)'}; font-weight:${isLayout ? '600' : 'normal'};">${layout.name}</button>`;
    }
    
    // Add layout button
    html += `<button class="toolbar-btn" onclick="app.addLayoutSheet()" style="justify-content:center; border:1px dashed var(--border); color:var(--text-secondary); margin-top:4px;">+ New Layout</button>`;
    
    container.innerHTML = html;
  }


  
  updateLayerUI() {
    // Toolbar dropdown
    const sel=document.getElementById('toolbarLayer');
    sel.innerHTML='';
    this.app.layers.forEach((l,name)=>{
      const opt=document.createElement('option');
      opt.value=name; opt.textContent=name;
      if(name===this.app.currentLayer) opt.selected=true;
      sel.appendChild(opt);
    });
    
    // Layer panel
    const list=document.getElementById('layerList');
    list.innerHTML='';
    this.app.layers.forEach((l,name)=>{
      const div=document.createElement('div');
      div.className='layer-item'+(name===this.app.currentLayer?' active':'');
      div.innerHTML=`
        <div class="layer-vis ${l.visible?'':'hidden'}" onclick="event.stopPropagation();app.toggleLayerVisibility('${name}')" title="Toggle visibility">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            ${l.visible?'<path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/>':'<path d="M17.94 17.94A10.07 10.07 0 0112 20c-7 0-11-8-11-8a18.45 18.45 0 015.06-5.94M9.9 4.24A9.12 9.12 0 0112 4c7 0 11 8 11 8a18.5 18.5 0 01-2.16 3.19m-6.72-1.07a3 3 0 11-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/>'}
          </svg>
        </div>
        <div class="layer-vis ${l.frozen?'hidden':''}" onclick="event.stopPropagation();app.toggleLayerFreeze('${name}')" title="Toggle freeze">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            ${l.frozen?'<line x1="12" y1="2" x2="12" y2="22"/><line x1="22" y1="12" x2="2" y2="12"/><line x1="19.07" y1="4.93" x2="4.93" y2="19.07"/><line x1="19.07" y1="19.07" x2="4.93" y2="4.93"/>':'<circle cx="12" cy="12" r="5"/><path d="M12 2v3"/><path d="M12 19v3"/><path d="M22 12h-3"/><path d="M5 12H2"/><path d="M19.07 4.93l-2.12 2.12"/><path d="M7.05 16.95l-2.12 2.12"/><path d="M19.07 19.07l-2.12-2.12"/><path d="M7.05 7.05L4.93 4.93"/>'}
          </svg>
        </div>
        <div class="layer-vis ${l.locked?'locked':''}" onclick="event.stopPropagation();app.toggleLayerLock('${name}')" title="Toggle lock">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            ${l.locked?'<rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0110 0v4"/>':'<rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 019.9-1"/>'}
          </svg>
        </div>
        <div class="layer-color" style="background:${l.color}" onclick="event.stopPropagation();app.changeLayerColor('${name}')" title="Change color"></div>
        <span class="layer-name">${name}</span>
      `;
          div.onclick=()=>{ this.app.setCurrentLayer(name); this.updateLayerUI(); };
      list.appendChild(div);
    });
  }

  showDockTab(side, tab) {
    const dock=side==='left'?document.getElementById('leftDock'):document.getElementById('rightDock');
    const content=dock.querySelector('.dock-content');
    dock.querySelectorAll('.dock-tab').forEach(t=>t.classList.remove('active'));
    const tabEl = Array.from(dock.querySelectorAll('.dock-tab')).find(t => t.getAttribute('onclick')?.includes(`'${tab}'`));
    if(tabEl) tabEl.classList.add('active');
    
    if(side==='left') {
      document.getElementById('drawToolsPanel').style.display=tab==='draw'?'':'none';
      document.getElementById('modifyToolsPanel').style.display=tab==='modify'?'':'none';
      const pt = document.getElementById('pluginToolsPanel');
      if(pt) pt.style.display=tab==='plugin'?'':'none';
    } else {
      document.getElementById('annotationPanel').style.display=tab==='annotation'?'':'none';
      document.getElementById('layersPanel').style.display=tab==='layers'?'':'none';
      document.getElementById('layoutPanel').style.display=tab==='layout'?'':'none';
      document.getElementById('propertiesPanel').style.display=tab==='properties'?'':'none';
      if(tab==='layers') this.updateLayerUI();
    }
  }

  updatePropertiesPanel() {
    const panel=document.getElementById('propsContent');
    if(!this.app || !this.app.selectedEntities || !this.app.selectedEntities.length) {
      if (panel) panel.innerHTML='<div style="color:var(--text-dim);font-size:11px;text-align:center;padding:20px 0;">No selection</div>';
      return;
    }
    
    const e=this.app.selectedEntities[0];
    let html=`<div style="font-size:11px;color:var(--accent);margin-bottom:8px;">${e.type} (${this.app.selectedEntities.length} selected)</div>`;
    
    html+=`<div class="prop-row"><span class="prop-label">Layer:</span>
      <select class="prop-input" onchange="app.changeEntityProp('layer',this.value)">`;
    if (this.app.layers) {
      this.app.layers.forEach((l,name)=>{
        html+=`<option value="${name}" ${name===e.layer?'selected':''}>${name}</option>`;
      });
    }
    html+=`</select></div>`;
    
    html+=`<div class="prop-row"><span class="prop-label">Color:</span>
      <select class="prop-input" onchange="if(this.value==='custom'){document.getElementById('qpColorPicker').click();}else{app.changeEntityProp('color',this.value);app.updateQuickPropsPanel();}">
        <option value="ByLayer" ${e.color==='ByLayer'?'selected':''}>ByLayer</option>
        <option value="#ffffff" ${e.color==='#ffffff'?'selected':''}>White</option>
        <option value="#ff0000" ${e.color==='#ff0000'?'selected':''}>Red</option>
        <option value="#ffff00" ${e.color==='#ffff00'?'selected':''}>Yellow</option>
        <option value="#00ff00" ${e.color==='#00ff00'?'selected':''}>Green</option>
        <option value="#00ffff" ${e.color==='#00ffff'?'selected':''}>Cyan</option>
        <option value="#0000ff" ${e.color==='#0000ff'?'selected':''}>Blue</option>
        <option value="#ff00ff" ${e.color==='#ff00ff'?'selected':''}>Magenta</option>
        <option value="custom">Custom...</option>
      </select>
      <input type="color" id="qpColorPicker" style="display:none;" onchange="
        app.changeEntityProp('color',this.value);
        app.updateQuickPropsPanel();
      "></div>`;
    
    html+=`<div class="prop-row"><span class="prop-label">Linetype:</span>
      <select class="prop-input" onchange="app.changeEntityProp('linetype',this.value)">
        ${(window.app && typeof window.app.renderLinetypeOptionsHTML === 'function') ? window.app.renderLinetypeOptionsHTML(e.linetype, true) : `
        <option value="ByLayer" ${e.linetype==='ByLayer'?'selected':''}>ByLayer</option>
        <option value="continuous" ${e.linetype==='continuous'?'selected':''}>Continuous</option>
        <option value="dashed" ${e.linetype==='dashed'?'selected':''}>Dashed</option>
        <option value="dotted" ${e.linetype==='dotted'?'selected':''}>Dotted</option>
        <option value="dashdot" ${e.linetype==='dashdot'?'selected':''}>Dash-dot</option>
        `}
      </select></div>`;

    html+=`<div class="prop-row"><span class="prop-label">Weight:</span>
      <select class="prop-input" onchange="app.changeEntityProp('lineweight',this.value)">
        <option value="ByLayer" ${e.lineweight==='ByLayer'?'selected':''}>ByLayer</option>
        <option value="0.25" ${e.lineweight==='0.25'?'selected':''}>0.25</option>
        <option value="0.5" ${e.lineweight==='0.5'?'selected':''}>0.50</option>
        <option value="0.75" ${e.lineweight==='0.75'?'selected':''}>0.75</option>
        <option value="1" ${e.lineweight==='1'?'selected':''}>1.00</option>
        <option value="1.5" ${e.lineweight==='1.5'?'selected':''}>1.50</option>
        <option value="2" ${e.lineweight==='2'?'selected':''}>2.00</option>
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
      case 'HATCH':
        html+=`<div class="prop-row"><span class="prop-label">Pattern:</span>
          <select class="prop-input" onchange="if(this.value==='custom'){document.getElementById('hatchColorPicker').click();}else{app.changeEntityProp('fillColor',this.value); app.render();}">
            <option value="BYLAYER" ${(!e.fillColor||e.fillColor==='BYLAYER')?'selected':''}>ByLayer</option>
            <option value="#ffffff" ${e.fillColor==='#ffffff'?'selected':''}>White</option>
            <option value="#e74c3c" ${e.fillColor==='#e74c3c'?'selected':''}>Red</option>
            <option value="#e67e22" ${e.fillColor==='#e67e22'?'selected':''}>Orange</option>
            <option value="#f1c40f" ${e.fillColor==='#f1c40f'?'selected':''}>Yellow</option>
            <option value="#2ecc71" ${e.fillColor==='#2ecc71'?'selected':''}>Green</option>
            <option value="#3498db" ${e.fillColor==='#3498db'?'selected':''}>Blue</option>
            <option value="#9b59b6" ${e.fillColor==='#9b59b6'?'selected':''}>Purple</option>
            <option value="#1abc9c" ${e.fillColor==='#1abc9c'?'selected':''}>Teal</option>
            <option value="#607d8b" ${e.fillColor==='#607d8b'?'selected':''}>Gray</option>
            <option value="#111111" ${e.fillColor==='#111111'?'selected':''}>Black</option>
            <option value="custom">Custom...</option>
          </select>
          <input type="color" id="hatchColorPicker" value="${(e.fillColor&&e.fillColor!=='BYLAYER')?e.fillColor:'#4a9eff'}" style="display:none;"
            onchange="app.changeEntityProp('fillColor',this.value); app.render();"></div>`;
        break;
      case 'TEXT':
        html+=`<div class="prop-row"><span class="prop-label">Text:</span><input class="prop-input" value="${e.text}" onchange="app.changeEntityProp('text',this.value)"></div>`;
        html+=`<div class="prop-row"><span class="prop-label">Height:</span><input class="prop-input" type="number" value="${e.height.toFixed(2)}" step="0.1" onchange="app.changeEntityProp('height',parseFloat(this.value))"></div>`;
        html+=`<div class="prop-row"><span class="prop-label">Annotative:</span><input type="checkbox" style="margin-left:auto" ${e.annotative?'checked':''} onchange="app.changeEntityProp('annotative',this.checked)"></div>`;
        break;
      case 'DIMENSION':
        html+=`<div class="prop-row"><span class="prop-label">Precision:</span>
          <select class="prop-input" onchange="app.changeEntityProp('precision',parseInt(this.value))">
            <option value="0" ${e.precision===0?'selected':''}>0</option>
            <option value="1" ${e.precision===1?'selected':''}>0.0</option>
            <option value="2" ${e.precision===2?'selected':''}>0.00</option>
            <option value="3" ${e.precision===3?'selected':''}>0.000</option>
            <option value="4" ${e.precision===4?'selected':''}>0.0000</option>
          </select></div>`;
        break;
      case 'VIEWPORT':
        html+=`<div class="prop-row"><span class="prop-label">View Scale:</span><input class="prop-input" type="number" step="0.01" value="${e.viewScale||1}" onchange="app.changeEntityProp('viewScale',parseFloat(this.value))"></div>`;
        html+=`<div class="prop-row"><span class="prop-label">Hide Outline:</span><input type="checkbox" style="margin-left:auto" ${e.hideOutline?'checked':''} onchange="app.changeEntityProp('hideOutline',this.checked)"></div>`;
        html+=`<div class="prop-row"><span class="prop-label">Show Title:</span><input type="checkbox" style="margin-left:auto" ${e.showTitle?'checked':''} onchange="app.changeEntityProp('showTitle',this.checked)"></div>`;
        html+=`<div class="prop-row"><span class="prop-label">Title Number:</span><input class="prop-input" value="${e.titleNumber||''}" onchange="app.changeEntityProp('titleNumber',this.value)"></div>`;
        html+=`<div class="prop-row"><span class="prop-label">Title Name:</span><input class="prop-input" value="${e.titleName||''}" onchange="app.changeEntityProp('titleName',this.value)"></div>`;
        html+=`<div class="prop-row"><span class="prop-label">Title Font:</span>
          <select class="prop-input" onchange="app.changeEntityProp('titleFont',this.value)">
            <option value="sans-serif" ${e.titleFont==='sans-serif'?'selected':''}>Sans-Serif</option>
            <option value="serif" ${e.titleFont==='serif'?'selected':''}>Serif</option>
            <option value="monospace" ${e.titleFont==='monospace'?'selected':''}>Monospace</option>
          </select></div>`;
        html+=`<div class="prop-row"><span class="prop-label">Title Size:</span><input class="prop-input" type="number" step="0.1" value="${e.titleSize||1.0}" onchange="app.changeEntityProp('titleSize',parseFloat(this.value))"></div>`;
        html+=`<div class="prop-row"><span class="prop-label">Title Color:</span>
          <select class="prop-input" onchange="app.changeEntityProp('titleColor',this.value)">
            <option value="ByLayer" ${e.titleColor==='ByLayer'?'selected':''}>ByLayer</option>
            <option value="#ff4a6a" ${e.titleColor==='#ff4a6a'?'selected':''}>Red</option>
            <option value="#ffaa00" ${e.titleColor==='#ffaa00'?'selected':''}>Orange</option>
            <option value="#f8e71c" ${e.titleColor==='#f8e71c'?'selected':''}>Yellow</option>
            <option value="#7ed321" ${e.titleColor==='#7ed321'?'selected':''}>Green</option>
            <option value="#4a9eff" ${e.titleColor==='#4a9eff'?'selected':''}>Blue</option>
            <option value="#b86bff" ${e.titleColor==='#b86bff'?'selected':''}>Purple</option>
            <option value="#ff00ff" ${e.titleColor==='#ff00ff'?'selected':''}>Magenta</option>
            <option value="#00ffff" ${e.titleColor==='#00ffff'?'selected':''}>Cyan</option>
            <option value="#ffffff" ${e.titleColor==='#ffffff'?'selected':''}>White</option>
            <option value="#000000" ${e.titleColor==='#000000'?'selected':''}>Black</option>
          </select></div>`;
        break;
    }
    
    if (e.type === 'DIMENSION' || e.type === 'TEXT' || e.type === 'LEADER' || e.type === 'TAG') {
      const scalesStr = (e.annotativeScales || []).join(', ');
      html+=`<div class="prop-row"><span class="prop-label">Anno Scales:</span><input class="prop-input" value="${scalesStr}" placeholder="e.g. 50, 100" title="Comma separated scales where this is visible, e.g. 50, 100. Leave empty to show in all viewports." onchange="
        const val = this..trim();
        const scales = val ? val.split(',').map(s=>parseFloat(s.trim())).filter(s=>!isNaN(s)) : [];
        app.changeEntityProp('annotativeScales', scales);
      "></div>`;
    }
    
    panel.innerHTML=html;
  }


  updateEntityCount() {
    document.getElementById('entityCount').textContent=`Entities: ${this.app.entities.length}`;
  }


  initCustomDropdowns() {
    // Build Color Options
    const colorOpts = document.getElementById('colorDropdownOptions');
    if (colorOpts) {
      const colors = [
        { val: 'ByLayer', label: 'ByLayer', bg: 'var(--text-primary)' },
        { val: '#ffffff', label: 'White', bg: '#ffffff' },
        { val: '#ff0000', label: 'Red', bg: '#ff0000' },
        { val: '#00ff00', label: 'Green', bg: '#00ff00' },
        { val: '#0000ff', label: 'Blue', bg: '#0000ff' },
        { val: '#ffff00', label: 'Yellow', bg: '#ffff00' },
        { val: '#00ffff', label: 'Cyan', bg: '#00ffff' },
        { val: '#ff00ff', label: 'Magenta', bg: '#ff00ff' }
      ];
      
      let colorHtml = '';
      colors.forEach(c => {
        colorHtml += `<div class="dropdown-option" onclick="app.setCurrentColor('${c.val}')"><div class="color-swatch" style="background:${c.bg}"></div><span>${c.label}</span></div>`;
      });
      colorHtml += `<div class="dropdown-option" onclick="document.getElementById('toolbarColorPicker').click()"><div class="color-swatch" style="background:transparent;border:1px dashed var(--text-secondary);display:flex;align-items:center;justify-content:center;font-size:10px;">+</div><span>Custom...</span></div>`;
      colorOpts.innerHTML = colorHtml;
    }

    // Build Weight Options
    const weightOpts = document.getElementById('weightDropdownOptions');
    if (weightOpts) {
      const weights = [
        { val: 'ByLayer', label: 'ByLayer', h: 1 },
        { val: '0.00', label: '0.00 mm', h: 1 },
        { val: '0.05', label: '0.05 mm', h: 1 },
        { val: '0.09', label: '0.09 mm', h: 1 },
        { val: '0.15', label: '0.15 mm', h: 1 },
        { val: '0.25', label: '0.25 mm', h: 2 },
        { val: '0.30', label: '0.30 mm', h: 2 },
        { val: '0.50', label: '0.50 mm', h: 3 },
        { val: '0.70', label: '0.70 mm', h: 4 },
        { val: '1.00', label: '1.00 mm', h: 5 },
        { val: '1.50', label: '1.50 mm', h: 7 },
        { val: '2.11', label: '2.11 mm', h: 9 }
      ];
      let weightHtml = '';
      weights.forEach(w => {
        weightHtml += `<div class="dropdown-option" onclick="app.setCurrentLineweight('${w.val}')"><div class="weight-line" style="height:${w.h}px"></div><span style="flex:1;text-align:right;">${w.label}</span></div>`;
      });
      weightOpts.innerHTML = weightHtml;
    }

    // Close dropdowns on outside click
    document.addEventListener('click', (e) => {
      if (!e.target.closest('#colorDropdown')) {
        const cOpts = document.getElementById('colorDropdownOptions');
        if (cOpts) cOpts.classList.remove('show');
      }
      if (!e.target.closest('#weightDropdown')) {
        const wOpts = document.getElementById('weightDropdownOptions');
        if (wOpts) wOpts.classList.remove('show');
      }
    });
  }


  initAnnotationPresets() {
    const select = document.getElementById('activeAnnotationPreset');
    if (!select) return;
    select.innerHTML = '';
    Object.keys(this.app.appSettings.annotationPresets).forEach(name => {
      const opt = document.createElement('option');
      opt.value = name;
      opt.textContent = name;
      select.appendChild(opt);
    });
    // Set first as selected if exists
    if (Object.keys(this.app.appSettings.annotationPresets).length > 0) {
      this.app.applyAnnotationPreset(Object.keys(this.app.appSettings.annotationPresets)[0]);
    }
  }

}
