const fs = require('fs');

// ---- 1. Patch CADApplication.js ----
let app = fs.readFileSync('src/app/CADApplication.js', 'utf8');

// A. Add TitleBlock import
if (!app.includes('TitleBlock')) {
  app = app.replace(
    "import { DXFHandler }",
    "import { TitleBlock } from '../entities/TitleBlock.js';\nimport { DXFHandler }"
  );
}

// B. Replace single layoutEntities with layouts array
if (!app.includes('this.layouts =')) {
  app = app.replace(
    `    this.modelEntities=[];
    this.layoutEntities=[];
    this.activeSpace='model';
    this.entities=this.modelEntities; // active pointer`,
    `    this.modelEntities=[];
    this.layouts=[
      { id: 1, name: 'Layout 1', entities: [], paperSize: {w:297,h:210}, titleBlock: new TitleBlock('standard') }
    ];
    this.activeLayoutId=1;
    this.activeSpace='model';
    this.entities=this.modelEntities; // active pointer`
  );
}

// C. Patch setSpace() to use this.layouts properly
// Replace layoutEntities references in setSpace with active layout getter
app = app.replace(
  `    this.entities = (space === 'model') ? this.modelEntities : this.layoutEntities;`,
  `    const activeLayout = this.layouts.find(l=>l.id===this.activeLayoutId);
    this.entities = (space === 'model') ? this.modelEntities : (activeLayout ? activeLayout.entities : []);`
);

app = app.replace(
  `    if(space === 'layout' && this.layoutEntities.length === 0) {`,
  `    const _activeLayout = this.layouts.find(l=>l.id===this.activeLayoutId);
    if(space === 'layout' && _activeLayout && _activeLayout.entities.length === 0) {`
);

app = app.replace(
  `       this.layoutEntities.push(vp);`,
  `       _activeLayout.entities.push(vp);`
);

// D. Fix setPaperPreset to use active layout
app = app.replace(
  `      // Reset layout viewports so they get recreated with new paper size
      this.layoutEntities=[];
      if(this.activeSpace==='layout') {
        this.entities = this.layoutEntities;
        this.setSpace('layout'); // re-init
      }`,
  `      // Reset active layout viewports so they get recreated with new paper size
      const _al = this.layouts.find(l=>l.id===this.activeLayoutId);
      if(_al) {
        _al.paperSize = sizes[preset];
        _al.entities = [];
        if(this.activeSpace==='layout') {
          this.entities = _al.entities;
          this.setSpace('layout'); // re-init
        }
      }`
);

// E. Fix paperSize reference in renderFull to use active layout
app = app.replace(
  `      const ptl = this.transform.worldToScreen(new Vec2(0, 0));
      const pbr = this.transform.worldToScreen(new Vec2(this.paperSize.w, this.paperSize.h));`,
  `      const _curLayout = this.layouts.find(l=>l.id===this.activeLayoutId);
      const _paperSize = (_curLayout ? _curLayout.paperSize : this.paperSize) || {w:297,h:210};
      const ptl = this.transform.worldToScreen(new Vec2(0, 0));
      const pbr = this.transform.worldToScreen(new Vec2(_paperSize.w, _paperSize.h));`
);

// Also fix the paper label and title block drawing
app = app.replace(
  `      const label = 'A4 (' + this.paperSize.w + 'x' + this.paperSize.h + 'mm)';`,
  `      const label = _paperSize.w + 'x' + _paperSize.h + 'mm';`
);

// F. Draw title block after paper rect
const titleBlockDraw = `
      // Draw title block
      if(_curLayout && _curLayout.titleBlock) {
        _curLayout.titleBlock.fields.sheetNo = String(this.layouts.indexOf(_curLayout)+1);
        _curLayout.titleBlock.fields.totalSheets = String(this.layouts.length);
        _curLayout.titleBlock.draw(ctx, Math.min(ptl.x,pbr.x), Math.min(ptl.y,pbr.y), Math.abs(pbr.x-ptl.x), Math.abs(pbr.y-ptl.y));
      }`;

if (!app.includes('Draw title block')) {
  app = app.replace(
    `      // Paper border
      ctx.save();
      ctx.strokeStyle = '#aaa';
      ctx.lineWidth = 1;
      ctx.strokeRect(px, py, pw, ph);
      ctx.restore();`,
    `      // Paper border
      ctx.save();
      ctx.strokeStyle = '#aaa';
      ctx.lineWidth = 1;
      ctx.strokeRect(px, py, pw, ph);
      ctx.restore();` + titleBlockDraw
  );
}

// G. Add layout management methods
const layoutMethods = `
  // ---- Layout Management ----
  addLayout() {
    const newId = Date.now();
    const newLayout = {
      id: newId,
      name: 'Layout ' + (this.layouts.length + 1),
      entities: [],
      paperSize: { w: 297, h: 210 },
      titleBlock: new TitleBlock('standard')
    };
    newLayout.titleBlock.fields.sheetNo = String(this.layouts.length + 1);
    this.layouts.push(newLayout);
    this.switchLayout(newId);
    this.updateLayoutTabs();
  }

  switchLayout(layoutId) {
    this.activeLayoutId = layoutId;
    if(this.activeSpace !== 'layout') {
      this.setSpace('layout');
    } else {
      const lay = this.layouts.find(l=>l.id===layoutId);
      this.entities = lay ? lay.entities : [];

      // Fit paper
      const ps = lay ? lay.paperSize : {w:297,h:210};
      const scaleX = (this.canvas.width * 0.8) / ps.w;
      const scaleY = (this.canvas.height * 0.8) / ps.h;
      this.transform.scale = Math.min(scaleX, scaleY);
      this.transform.offsetX = (this.canvas.width/2) - (ps.w/2 * this.transform.scale);
      this.transform.offsetY = (this.canvas.height/2) - (ps.h/2 * this.transform.scale);

      // Auto-create viewport
      if(this.entities.length === 0) {
        const margin = 10;
        const { ViewportEntity } = { ViewportEntity: null };
        // Inline viewport creation
        const vp = {
          id: 'vp_'+Date.now(), type:'VIEWPORT',
          x: margin, y: margin,
          w: ps.w - margin*2, h: ps.h - margin*2,
          viewScale: 1, viewPanX: 0, viewPanY: 0,
          selected: false, layer: '0',
          color: '#888',
          draw(ctx, tf) {
            const a=tf.worldToScreen({x:this.x,y:this.y});
            const b=tf.worldToScreen({x:this.x+this.w,y:this.y+this.h});
            ctx.save();
            ctx.strokeStyle = this.selected ? '#4a9eff' : '#888';
            ctx.lineWidth = 1;
            if(this.selected) ctx.setLineDash([5,5]);
            ctx.strokeRect(Math.min(a.x,b.x),Math.min(a.y,b.y),Math.abs(b.x-a.x),Math.abs(b.y-a.y));
            ctx.restore();
          },
          hitTest(p,tol) { return p.x>=this.x&&p.x<=this.x+this.w&&p.y>=this.y&&p.y<=this.y+this.h; },
          getGrips() { return [{p:{x:this.x,y:this.y},i:0},{p:{x:this.x+this.w,y:this.y},i:1},{p:{x:this.x+this.w,y:this.y+this.h},i:2},{p:{x:this.x,y:this.y+this.h},i:3}]; },
          setGrip(i,wp) { if(i===0){this.x=wp.x;this.y=wp.y;}else if(i===1){this.w=wp.x-this.x;this.y=wp.y;}else if(i===2){this.w=wp.x-this.x;this.h=wp.y-this.y;}else if(i===3){this.x=wp.x;this.h=wp.y-this.y;} }
        };
        // Fit model extents
        let mn={x:Infinity,y:Infinity},mx={x:-Infinity,y:-Infinity};
        this.modelEntities.forEach(e => {
          if(e.p1&&e.p2){mn.x=Math.min(mn.x,e.p1.x,e.p2.x);mn.y=Math.min(mn.y,e.p1.y,e.p2.y);mx.x=Math.max(mx.x,e.p1.x,e.p2.x);mx.y=Math.max(mx.y,e.p1.y,e.p2.y);}
          if(e.points)e.points.forEach(p=>{mn.x=Math.min(mn.x,p.x);mn.y=Math.min(mn.y,p.y);mx.x=Math.max(mx.x,p.x);mx.y=Math.max(mx.y,p.y);});
          if(e.center){const r=e.radius||10;mn.x=Math.min(mn.x,e.center.x-r);mn.y=Math.min(mn.y,e.center.y-r);mx.x=Math.max(mx.x,e.center.x+r);mx.y=Math.max(mx.y,e.center.y+r);}
        });
        if(mn.x!==Infinity&&mx.x>mn.x){
          const mw=mx.x-mn.x, mh=mx.y-mn.y||1;
          const sx=vp.w/(mw*1.1), sy=vp.h/(mh*1.1);
          vp.viewScale=Math.min(sx,sy);
          vp.viewPanX=mn.x-(vp.w/vp.viewScale-mw)/2;
          vp.viewPanY=mn.y-(vp.h/vp.viewScale-mh)/2;
        }
        this.entities.push(vp);
      }

      this.updateLayoutTabs();
      this.render();
    }
  }

  deleteLayout(layoutId) {
    if(this.layouts.length <= 1) { this.cmdLog('Cannot delete the last layout.'); return; }
    const idx = this.layouts.findIndex(l=>l.id===layoutId);
    if(idx === -1) return;
    this.layouts.splice(idx, 1);
    const newActive = this.layouts[Math.max(0, idx-1)];
    this.switchLayout(newActive.id);
    this.updateLayoutTabs();
  }

  renameLayout(layoutId) {
    const lay = this.layouts.find(l=>l.id===layoutId);
    if(!lay) return;
    const newName = prompt('Rename layout:', lay.name);
    if(newName && newName.trim()) {
      lay.name = newName.trim();
      this.updateLayoutTabs();
    }
  }

  duplicateLayout(layoutId) {
    const lay = this.layouts.find(l=>l.id===layoutId);
    if(!lay) return;
    const newId = Date.now();
    const clone = {
      id: newId,
      name: lay.name + ' (copy)',
      entities: JSON.parse(JSON.stringify(lay.entities)),
      paperSize: { ...lay.paperSize },
      titleBlock: new TitleBlock(lay.titleBlock.template)
    };
    Object.assign(clone.titleBlock.fields, lay.titleBlock.fields);
    this.layouts.push(clone);
    this.switchLayout(newId);
    this.updateLayoutTabs();
  }

  updateLayoutTabs() {
    const container = document.getElementById('layoutTabs');
    if(!container) return;
    container.innerHTML = '';

    // Model tab
    const modelTab = document.createElement('div');
    modelTab.className = 'space-tab' + (this.activeSpace==='model' ? ' active' : '');
    modelTab.id = 'tabModel';
    modelTab.textContent = 'Model';
    modelTab.onclick = () => this.setSpace('model');
    container.appendChild(modelTab);

    // Layout tabs
    this.layouts.forEach(lay => {
      const tab = document.createElement('div');
      tab.className = 'space-tab layout-tab' + (this.activeSpace==='layout' && this.activeLayoutId===lay.id ? ' active' : '');
      tab.textContent = lay.name;
      tab.onclick = () => this.switchLayout(lay.id);
      tab.oncontextmenu = (e) => {
        e.preventDefault();
        this._showLayoutContextMenu(e.clientX, e.clientY, lay.id);
      };
      container.appendChild(tab);
    });

    // Add (+) button
    const addBtn = document.createElement('div');
    addBtn.className = 'space-tab-add';
    addBtn.textContent = '+';
    addBtn.title = 'Add New Layout';
    addBtn.onclick = () => this.addLayout();
    container.appendChild(addBtn);
  }

  _showLayoutContextMenu(x, y, layoutId) {
    document.querySelectorAll('.layout-ctx-menu').forEach(m=>m.remove());
    const menu = document.createElement('div');
    menu.className = 'context-menu layout-ctx-menu';
    menu.style.cssText = \`position:fixed;left:\${x}px;top:\${y}px;z-index:9999;\`;
    const items = [
      { label: 'Rename', fn: () => this.renameLayout(layoutId) },
      { label: 'Duplicate', fn: () => this.duplicateLayout(layoutId) },
      { label: 'Delete', fn: () => this.deleteLayout(layoutId) },
      null,
      { label: 'Edit Title Block...', fn: () => this.editTitleBlock(layoutId) },
    ];
    items.forEach(item => {
      if(!item) { const sep=document.createElement('div'); sep.className='context-menu-sep'; menu.appendChild(sep); return; }
      const el = document.createElement('div');
      el.className = 'context-menu-item';
      el.textContent = item.label;
      el.onclick = () => { menu.remove(); item.fn(); };
      menu.appendChild(el);
    });
    document.body.appendChild(menu);
    setTimeout(()=>document.addEventListener('click',()=>menu.remove(),{once:true}),10);
  }

  editTitleBlock(layoutId) {
    const lay = this.layouts.find(l=>l.id===layoutId) || this.layouts.find(l=>l.id===this.activeLayoutId);
    if(!lay || !lay.titleBlock) return;
    const tb = lay.titleBlock;
    const fields = [
      { key:'company',      label:'Company Name' },
      { key:'projectName',  label:'Project Name' },
      { key:'drawingTitle', label:'Drawing Title' },
      { key:'drawingNo',    label:'Drawing No.' },
      { key:'scale',        label:'Scale' },
      { key:'date',         label:'Date' },
      { key:'author',       label:'Author' },
      { key:'checker',      label:'Checked By' },
      { key:'revision',     label:'Revision' },
      { key:'description',  label:'Description' },
    ];

    const overlay = document.createElement('div');
    overlay.className = 'modal-overlay';
    overlay.innerHTML = \`
      <div class="modal" style="min-width:420px;max-height:80vh;overflow-y:auto;">
        <div class="modal-title">Edit Title Block — \${lay.name}</div>
        <div style="margin-bottom:10px;">
          <label style="display:inline-block;width:120px;font-size:11px;">Template:</label>
          <select id="tbTemplate" style="background:var(--bg-panel);color:var(--text-primary);border:1px solid var(--border);padding:3px;border-radius:3px;">
            <option value="standard" \${tb.template==='standard'?'selected':''}>Standard (ISO)</option>
            <option value="full-border" \${tb.template==='full-border'?'selected':''}>Full Border</option>
            <option value="minimal" \${tb.template==='minimal'?'selected':''}>Minimal</option>
          </select>
        </div>
        <div style="border-top:1px solid var(--border);margin-bottom:10px;padding-top:10px;">
        \${fields.map(f=>\`
          <div class="prop-row">
            <span class="prop-label" style="width:100px;">\${f.label}:</span>
            <input class="prop-input tb-field" data-key="\${f.key}" value="\${tb.fields[f.key]||''}" style="flex:1;">
          </div>
        \`).join('')}
        </div>
        <div class="modal-btns">
          <button class="modal-btn" onclick="this.closest('.modal-overlay').remove()">Cancel</button>
          <button class="modal-btn primary" onclick="app._applyTitleBlock(\${layoutId}); this.closest('.modal-overlay').remove()">Apply</button>
        </div>
      </div>
    \`;
    document.body.appendChild(overlay);
  }

  _applyTitleBlock(layoutId) {
    const lay = this.layouts.find(l=>l.id===layoutId);
    if(!lay) return;
    const template = document.getElementById('tbTemplate').value;
    lay.titleBlock = new TitleBlock(template);
    document.querySelectorAll('.tb-field').forEach(inp => {
      lay.titleBlock.fields[inp.dataset.key] = inp.value;
    });
    lay.titleBlock.fields.sheetNo = String(this.layouts.indexOf(lay)+1);
    lay.titleBlock.fields.totalSheets = String(this.layouts.length);
    this.render();
    this.cmdLog('Title block updated.');
  }
`;

if (!app.includes('addLayout()')) {
  app = app.replace('  setPaperPreset(preset) {', layoutMethods + '\n  setPaperPreset(preset) {');
}

fs.writeFileSync('src/app/CADApplication.js', app);
console.log('Layout manager patched!');
