const fs = require('fs');
const path = require('path');

const file = path.join(__dirname, 'src', 'app', 'CADApplication.js');
let code = fs.readFileSync(file, 'utf8');

// 1. Replace layoutSheets initialization and paperSize
code = code.replace(
  /this\.paperSize = \{ w: 297, h: 210 \};\n\s*this\.layoutSheets = \[\{id: 1, w: 297, h: 210, x: 0, y: 0\}\];/,
  `this.layouts = {
      'layout1': { id: 'layout1', name: 'Layout 1', paper: { w: 297, h: 210 }, preset: 'A4', orientation: 'landscape', scale: '1:10' }
    };`
);

// 2. Add updateLayoutTabsUI() and fix setWorkspaceMode()
code = code.replace(
  /setWorkspaceMode\(mode\) \{[\s\S]*?\/\/ Reset pan\/zoom for layout/,
  `updateLayoutTabsUI() {
    const container = document.getElementById('layoutTabs');
    if (!container) return;
    
    let html = '';
    
    // Model tab
    const isModel = this.workspaceMode === 'model';
    html += \`<div class="layout-tab \${isModel ? 'active' : ''}" onclick="app.setWorkspaceMode('model')" style="padding:6px 16px; font-size:12px; cursor:pointer; border-right:1px solid var(--border); \${isModel ? 'font-weight:600;' : 'color:var(--text-secondary);'}">Model</div>\`;
    
    // Layout tabs
    for (const key in this.layouts) {
      const isLayout = this.workspaceMode === key;
      const layout = this.layouts[key];
      html += \`<div class="layout-tab \${isLayout ? 'active' : ''}" onclick="app.setWorkspaceMode('\${key}')" style="padding:6px 16px; font-size:12px; cursor:pointer; border-right:1px solid var(--border); \${isLayout ? 'font-weight:600;' : 'color:var(--text-secondary);'}">\${layout.name}</div>\`;
    }
    
    // Add layout button
    html += \`<div class="layout-tab" onclick="app.addLayoutSheet()" style="padding:6px 16px; font-size:12px; cursor:pointer; color:var(--text-secondary); font-weight:bold;" title="New Layout">+</div>\`;
    
    container.innerHTML = html;
  }

  setWorkspaceMode(mode) {
    this.workspaceMode = mode;
    this.clearSelection();
    
    this.updateLayoutTabsUI();
    
    if (mode === 'model') {
      document.getElementById('layoutPanel').style.display = 'none';
    } else {
      this.showDockTab('right', 'layout');
      this.updateLayoutUI();
    }
    
    // Reset pan/zoom for layout`
);

// 3. Fix reset pan/zoom logic for layouts
code = code.replace(
  /if \(mode === 'layout1'\) \{[\s\S]*?this\.transform\.offsetY = this\.canvas\.height\/2 \+ \(this\.paperHeight\/2\)\*this\.transform\.scale;\n\s*\}/,
  `if (mode !== 'model' && this.layouts[mode]) {
      this.transform.scale = 2;
      const layout = this.layouts[mode];
      this.transform.offsetX = this.canvas.width/2 - (layout.paper.w/2)*this.transform.scale;
      this.transform.offsetY = this.canvas.height/2 + (layout.paper.h/2)*this.transform.scale;
    }`
);

// 4. Update init method to call updateLayoutTabsUI()
code = code.replace(
  /this\.render\(\);\n\s*this\.updateLayerUI\(\);/,
  `this.render();\n    this.updateLayerUI();\n    this.updateLayoutTabsUI();`
);

// 5. Fix drawPaperBoundary
code = code.replace(
  /drawPaperBoundary\(\) \{[\s\S]*?this\.layoutSheets\.forEach\(sheet => \{[\s\S]*?\}\);\n\s*\}/,
  `drawPaperBoundary() {
    if(this.workspaceMode === 'model') return;
    const layout = this.layouts[this.workspaceMode];
    if(!layout) return;
    
    const ctx=this.ctx;
    const tf=this.transform;
    
    const tl = tf.worldToScreen({x: 0, y: layout.paper.h});
    const br = tf.worldToScreen({x: layout.paper.w, y: 0});
    
    // Shadow
    ctx.fillStyle='rgba(0,0,0,0.3)';
    ctx.fillRect(tl.x+5, tl.y+5, br.x-tl.x, br.y-tl.y);
    // Paper
    ctx.fillStyle='#ffffff';
    ctx.fillRect(tl.x, tl.y, br.x-tl.x, br.y-tl.y);
    // Paper border
    ctx.strokeStyle='#000000';
    ctx.lineWidth=1;
    ctx.strokeRect(tl.x, tl.y, br.x-tl.x, br.y-tl.y);
  }`
);

// 6. Fix showDockTab event bug
code = code.replace(
  /dock\.querySelectorAll\('\.dock-tab'\)\.forEach\(t=>t\.classList\.remove\('active'\)\);\n\s*event\.target\?\.classList\?\.add\('active'\);/,
  `dock.querySelectorAll('.dock-tab').forEach(t=>t.classList.remove('active'));
    const tabEl = Array.from(dock.querySelectorAll('.dock-tab')).find(t => t.getAttribute('onclick')?.includes(\`'\${tab}'\`));
    if(tabEl) tabEl.classList.add('active');`
);

// 7. Update addLayoutSheet, updateLayoutUI, and getLayoutEntities methods
code = code.replace(
  /addLayoutSheet\(\) \{[\s\S]*?\}\n\s*updateLayoutUI\(\) \{/,
  `addLayoutSheet() {
    const count = Object.keys(this.layouts).length + 1;
    const key = 'layout' + count;
    this.layouts[key] = {
      id: key,
      name: 'Layout ' + count,
      paper: { w: 297, h: 210 },
      preset: 'A4',
      orientation: 'landscape',
      scale: '1:10'
    };
    this.setWorkspaceMode(key);
  }

  updateLayoutUI() {`
);

code = code.replace(
  /updateLayoutUI\(\) \{[\s\S]*?\}\n\s*addViewport\(\) \{/,
  `updateLayoutUI() {
    const layout = this.layouts[this.workspaceMode];
    if(!layout) return;
    
    const pw = document.getElementById('paperWidth');
    const ph = document.getElementById('paperHeight');
    const pp = document.getElementById('paperPreset');
    const ps = document.getElementById('printScale');
    if(pw) pw.value = layout.paper.w;
    if(ph) ph.value = layout.paper.h;
    if(pp) pp.value = layout.preset;
    if(ps) ps.value = layout.scale;
    
    // Viewport list
    const list = document.getElementById('viewportList');
    if (!list) return;
    list.innerHTML = '';
    const viewports = this.entities.filter(e => e.space === this.workspaceMode && e.type === 'VIEWPORT');
    viewports.forEach((vp, i) => {
      const div = document.createElement('div');
      div.className = 'layer-item';
      div.innerHTML = \`<span class="layer-name">Viewport \${i+1}</span>
        <button class="statusbar-btn" style="color:var(--danger);" onclick="app.entities=app.entities.filter(e=>e!==app.entities[\${this.entities.indexOf(vp)}]);app.updateLayoutUI();app.render();">Del</button>\`;
      list.appendChild(div);
    });
  }
  
  updatePaperSize() {
    const layout = this.layouts[this.workspaceMode];
    if(!layout) return;
    
    layout.paper.w = parseFloat(document.getElementById('paperWidth').value) || 297;
    layout.paper.h = parseFloat(document.getElementById('paperHeight').value) || 210;
    layout.preset = '';
    document.getElementById('paperPreset').value = '';
    this.render();
  }

  addViewport() {`
);

// Fix setPaperPreset
code = code.replace(
  /setPaperPreset\(preset\) \{[\s\S]*?\}\n\s*printPDF\(\) \{/,
  `setPaperPreset(preset) {
    const layout = this.layouts[this.workspaceMode];
    if(!layout) return;
    
    layout.preset = preset;
    const sizes = {
      'A4': {w:297, h:210}, 'A3': {w:420, h:297}, 'A2': {w:594, h:420},
      'A1': {w:841, h:594}, 'A0': {w:1189, h:841}, 'Letter': {w:279, h:216},
      'ArchD': {w:914, h:610}
    };
    if (sizes[preset]) {
      layout.paper.w = sizes[preset].w;
      layout.paper.h = sizes[preset].h;
    }
    this.updateLayoutUI();
    this.render();
  }

  printPDF() {`
);

// 8. Fix hitTest bounds logic for viewports in model space vs layout space
code = code.replace(
  /if \(this\.workspaceMode === 'model' && entitySpace !== 'model'\) return;\n\s*if \(this\.workspaceMode !== 'model' && entitySpace !== this\.workspaceMode && e\.type !== 'VIEWPORT'\) return;/,
  `if (this.workspaceMode === 'model' && entitySpace !== 'model') return;
      if (this.workspaceMode !== 'model' && entitySpace !== this.workspaceMode) {
        if (e.type === 'VIEWPORT' && entitySpace === this.workspaceMode) {
          // This is a viewport in the current layout
        } else {
          return;
        }
      }`
);

// In getVisibleEntities
code = code.replace(
  /if \(this\.workspaceMode !== 'layout1'\) return this\.entities;\n\s*\/\/ In layout mode, inject dummy rectangles for the sheets to enable corner snapping\n\s*const sheetEntities = this\.layoutSheets\.map\(s => \{[\s\S]*?\}\);\n\s*return \[\.\.\.this\.entities, \.\.\.sheetEntities\];/,
  `if (this.workspaceMode === 'model') return this.entities;
    
    const layout = this.layouts[this.workspaceMode];
    if(!layout) return this.entities;
    
    const sheetEnt = {
      type: 'RECTANGLE',
      p1: new Vec2(0, layout.paper.h),
      p2: new Vec2(layout.paper.w, 0),
      color: '#ffffff',
      lineweight: 1,
      space: this.workspaceMode,
      hitTest: () => false,
      draw: () => {}
    };
    return [...this.entities, sheetEnt];`
);

// Replace printPDF completely
const newDoPrint = `if(this.workspaceMode !== 'model' && this.layouts[this.workspaceMode]) {
      const layout = this.layouts[this.workspaceMode];
      const pw = layout.paper.w * 3.78;
      const ph = layout.paper.h * 3.78;
      
      let svg = \`<div class="page" style="width:\${pw}px; height:\${ph}px;">\`;
      svg += \`<svg width="\${pw}" height="\${ph}" viewBox="0 \${-layout.paper.h} \${layout.paper.w} \${layout.paper.h}">\`;
      
      svg += '<defs>';
      this.entities.filter(e => e.space === this.workspaceMode && e.type === 'VIEWPORT').forEach((vp, vi) => {
        const vx = Math.min(vp.p1.x, vp.p2.x);
        const vy = Math.min(vp.p1.y, vp.p2.y);
        const vw = Math.abs(vp.p2.x - vp.p1.x);
        const vh = Math.abs(vp.p2.y - vp.p1.y);
        svg += \`<clipPath id="vp_current_\${vi}"><rect x="\${vx}" y="\${-(vy+vh)}" width="\${vw}" height="\${vh}" /></clipPath>\`;
      });
      svg += '</defs>';
      
      this.entities.filter(e => e.space === this.workspaceMode).forEach(e => {
        if (e.type !== 'VIEWPORT') {
          svg += renderEntityToSVG(e);
        } else {
          const vp = e;
          const vi = this.entities.filter(en => en.space === this.workspaceMode && en.type === 'VIEWPORT').indexOf(vp);
          const tx = vp.center.x - vp.viewCenter.x * vp.viewScale;
          const ty = -vp.center.y + vp.viewCenter.y * vp.viewScale;
          
          svg += \`<g clip-path="url(#vp_current_\${vi})">\`;
          svg += \`<g transform="translate(\${tx}, \${ty}) scale(\${vp.viewScale})">\`;
          this.entities.filter(me => me.space === 'model').forEach(me => {
            svg += renderEntityToSVG(me);
          });
          svg += \`</g></g>\`;
          
          svg += renderEntityToSVG({ type: 'RECTANGLE', p1: vp.p1, p2: vp.p2, color: '#999', lineweight: '0.5' });
        }
      });
      svg += \`</svg></div>\`;
      html += svg;
    } else {
      let mnx=Infinity,mny=Infinity,mxx=-Infinity,mxy=-Infinity;
      this.entities.filter(e=>e.space==='model').forEach(e=>{
        const b=e.getBounds();
        mnx=Math.min(mnx,b.min.x); mny=Math.min(mny,b.min.y);
        mxx=Math.max(mxx,b.max.x); mxy=Math.max(mxy,b.max.y);
      });
      if(mnx === Infinity) { mnx=0; mny=0; mxx=100; mxy=100; }
      
      const dw=mxx-mnx||1, dh=mxy-mny||1;
      const pw=this.paperSize ? this.paperSize.w*3.78 : 297*3.78;
      const ph=this.paperSize ? this.paperSize.h*3.78 : 210*3.78;
      
      let svg = \`<div class="page" style="width:\${pw}px; height:\${ph}px;">\`;
      svg += \`<svg width="\${pw}" height="\${ph}" viewBox="\${mnx} \${-mxy} \${dw} \${dh}">\`;
      this.entities.filter(e=>e.space==='model').forEach(e=>{
        svg += renderEntityToSVG(e);
      });
      svg += \`</svg></div>\`;
      html += svg;
    }`;

code = code.replace(
  /if\(this\.workspaceMode === 'layout1'\) \{[\s\S]*?html \+= svg;\n\s*\}\n\s*html \+= '<script>/,
  newDoPrint + '\n    html += \'<script>'
);

fs.writeFileSync(file, code);
console.log('Refactor complete');
