const fs = require('fs');

let c = fs.readFileSync('src/app/CADApplication.js', 'utf8');

// 1. Add MDI state to constructor
c = c.replace(
  "this.layouts = {",
  "this.isoMode = false;\n    this.documents = [];\n    this.activeDocId = 0;\n    this.documents.push(null); // will be populated on first capture\n    this.layouts = {"
);

// 2. Add updateTitle to renderFrame
c = c.replace(
  "  renderFrame() {",
  "  renderFrame() {\n    this.updateTitle();"
);

// 3. Inject new methods at the end of CADApplication
const methods = `
  // --- MDI (Multi-Document Interface) ---
  captureDocumentState() {
    return {
      fileName: this.fileName,
      currentFilePath: this.currentFilePath,
      isDirty: this.isDirty,
      entities: this.entities,
      layers: this.layers,
      currentLayer: this.currentLayer,
      blocks: this.blocks,
      layouts: this.layouts,
      currentLayout: this.currentLayout,
      undoStack: [...this.undoManager.undoStack],
      redoStack: [...this.undoManager.redoStack],
      transform: { x: this.transform.x, y: this.transform.y, scale: this.transform.scale }
    };
  }

  loadDocumentState(state) {
    this.fileName = state.fileName;
    this.currentFilePath = state.currentFilePath;
    this.isDirty = state.isDirty;
    this.entities = state.entities;
    this.layers = state.layers;
    this.currentLayer = state.currentLayer;
    this.blocks = state.blocks;
    this.layouts = state.layouts;
    this.currentLayout = state.currentLayout;
    this.undoManager.undoStack = state.undoStack || [];
    this.undoManager.redoStack = state.redoStack || [];
    this.transform.x = state.transform.x;
    this.transform.y = state.transform.y;
    this.transform.scale = state.transform.scale;
    this.uiManager.updateEntityCount();
    this.uiManager.updateLayerUI();
    this.uiManager.updateLayoutTabsUI();
    this.updateTitle();
    this.needsFullRender = true;
  }

  switchDocument(index) {
    if (this.activeDocId === index) return;
    if (this.documents[this.activeDocId] !== undefined) {
      this.documents[this.activeDocId] = this.captureDocumentState();
    }
    this.activeDocId = index;
    if (this.documents[index]) {
      this.loadDocumentState(this.documents[index]);
    }
    const tabs = document.querySelectorAll('.file-tab');
    tabs.forEach((t, i) => {
      if (i === index) t.classList.add('active');
      else t.classList.remove('active');
    });
  }

  newDocument() {
    if (this.activeDocId !== null && this.documents[this.activeDocId] !== undefined) {
      this.documents[this.activeDocId] = this.captureDocumentState();
    }
    const newDoc = {
      fileName: 'Untitled',
      currentFilePath: null,
      isDirty: false,
      entities: [],
      layers: new Map([['0', { name: '0', color: '#ffffff', visible: true, locked: false }]]),
      currentLayer: '0',
      blocks: new Map(),
      layouts: { 'layout1': { id: 'layout1', name: 'Layout 1', paper: { w: 297, h: 210 }, preset: 'A4', orientation: 'landscape', scale: '1:10' } },
      currentLayout: 'model',
      undoStack: [],
      redoStack: [],
      transform: { x: 0, y: 0, scale: 1.0 }
    };
    this.documents.push(newDoc);
    const newIdx = this.documents.length - 1;
    
    const tabContainer = document.getElementById('fileTabsBar');
    if (tabContainer) {
      const addBtn = document.querySelector('.file-tab-add');
      const newTab = document.createElement('div');
      newTab.className = 'file-tab';
      newTab.onclick = () => this.switchDocument(newIdx);
      newTab.id = 'tab-' + newIdx;
      newTab.innerHTML = \`<span style="overflow:hidden; text-overflow:ellipsis;">Untitled</span><div class="file-tab-close" onclick="app.closeDocument(\${newIdx}, event)">✕</div>\`;
      tabContainer.insertBefore(newTab, addBtn);
    }
    this.switchDocument(newIdx);
  }

  closeDocument(index, event) {
    if (event) event.stopPropagation();
    if (this.documents.length <= 1) {
       // Just reset it
       this.documents = [];
       this.activeDocId = null;
       this.newDocument();
       return;
    }
    this.documents.splice(index, 1);
    
    const tabContainer = document.getElementById('fileTabsBar');
    if (tabContainer) {
      const tabs = tabContainer.querySelectorAll('.file-tab');
      tabs[index].remove();
      const remaining = tabContainer.querySelectorAll('.file-tab');
      remaining.forEach((t, i) => {
        t.id = 'tab-' + i;
        t.onclick = () => this.switchDocument(i);
        const closeBtn = t.querySelector('.file-tab-close');
        if(closeBtn) closeBtn.onclick = (e) => this.closeDocument(i, e);
      });
    }
    
    if (this.activeDocId === index) {
      this.activeDocId = Math.max(0, index - 1);
      this.loadDocumentState(this.documents[this.activeDocId]);
      const remaining = document.querySelectorAll('.file-tab');
      if (remaining[this.activeDocId]) remaining[this.activeDocId].classList.add('active');
    } else if (this.activeDocId > index) {
      this.activeDocId--;
    }
  }

  updateTitle() {
    const fn = this.fileName ? this.fileName : 'Untitled';
    const text = \` - \${fn}\${this.isDirty ? '*' : ''}\`;
    if (this._lastTitle === text) return;
    this._lastTitle = text;
    document.title = \`Plinth CAD\${text}\`;
    const tbText = document.getElementById('titlebar-filename');
    if (tbText) tbText.innerText = text;
    
    const activeTab = document.querySelector('.file-tab.active span');
    if (activeTab) activeTab.innerText = \`\${fn}\${this.isDirty ? '*' : ''}\`;
  }

  toggleIsoMode() {
    this.isoMode = !this.isoMode;
    this.cmdLog(this.isoMode ? 'Iso Grid ON' : 'Iso Grid OFF');
    this.needsFullRender = true;
  }
`;

c = c.replace(/}\s*export default CADApplication;/g, methods + '\n}\nexport default CADApplication;');

// 4. Update drawGrid()
const drawGridRegex = /  drawGrid\(\) \{[\s\S]*?ctx\.restore\(\);\n  \}/;
const isoGridCode = `  drawGrid() {
    const ctx=this.ctx;
    const tf=this.transform;
    const w=this.canvas.width;
    const h=this.canvas.height;
    
    const topLeft = tf.screenToWorld(new Vec2(0, 0));
    const bottomRight = tf.screenToWorld(new Vec2(w, h));
    
    const visMinX = Math.min(topLeft.x, bottomRight.x);
    const visMaxX = Math.max(topLeft.x, bottomRight.x);
    const visMinY = Math.min(topLeft.y, bottomRight.y);
    const visMaxY = Math.max(topLeft.y, bottomRight.y);

    const gridStep = this.gridSize;

    ctx.save();
    ctx.strokeStyle='rgba(255,255,255,0.06)';
    ctx.lineWidth=0.5;
    ctx.beginPath();
    
    if (this.isoMode) {
      const tan30 = Math.tan(Math.PI / 6);
      const yOffsetMin = visMinY - Math.abs(visMaxX * tan30) - gridStep;
      const yOffsetMax = visMaxY + Math.abs(visMaxX * tan30) + gridStep;
      const startY = Math.floor(yOffsetMin / gridStep) * gridStep;
      const endY = Math.ceil(yOffsetMax / gridStep) * gridStep;
      
      const startX = Math.floor(visMinX / gridStep) * gridStep;
      const endX = Math.ceil(visMaxX / gridStep) * gridStep;

      for(let y = startY; y <= endY; y += gridStep) {
        let s1 = tf.worldToScreen(new Vec2(visMinX, y + visMinX * tan30));
        let s2 = tf.worldToScreen(new Vec2(visMaxX, y + visMaxX * tan30));
        ctx.moveTo(s1.x, s1.y); ctx.lineTo(s2.x, s2.y);
        
        let s3 = tf.worldToScreen(new Vec2(visMinX, y - visMinX * tan30));
        let s4 = tf.worldToScreen(new Vec2(visMaxX, y - visMaxX * tan30));
        ctx.moveTo(s3.x, s3.y); ctx.lineTo(s4.x, s4.y);
      }
      for(let x = startX; x <= endX; x += gridStep) {
        let s5 = tf.worldToScreen(new Vec2(x, visMinY));
        let s6 = tf.worldToScreen(new Vec2(x, visMaxY));
        ctx.moveTo(s5.x, s5.y); ctx.lineTo(s6.x, s6.y);
      }
    } else {
      const startX = Math.floor(visMinX / gridStep) * gridStep;
      const endX = Math.ceil(visMaxX / gridStep) * gridStep;
      const startY = Math.floor(visMinY / gridStep) * gridStep;
      const endY = Math.ceil(visMaxY / gridStep) * gridStep;
      for(let x=startX;x<=endX;x+=gridStep) {
        const s1=tf.worldToScreen(new Vec2(x,startY));
        const s2=tf.worldToScreen(new Vec2(x,endY));
        ctx.moveTo(s1.x,s1.y); ctx.lineTo(s2.x,s2.y);
      }
      for(let y=startY;y<=endY;y+=gridStep) {
        const s1=tf.worldToScreen(new Vec2(startX,y));
        const s2=tf.worldToScreen(new Vec2(endX,y));
        ctx.moveTo(s1.x,s1.y); ctx.lineTo(s2.x,s2.y);
      }
    }
    ctx.stroke();
    
    // Origin axes
    const ox=tf.worldToScreen(new Vec2(0,0));
    ctx.strokeStyle='rgba(255,80,80,0.3)';
    ctx.lineWidth=1;
    ctx.beginPath();
    ctx.moveTo(0,ox.y); ctx.lineTo(w,ox.y);
    ctx.stroke();
    ctx.strokeStyle='rgba(80,255,80,0.3)';
    ctx.beginPath();
    ctx.moveTo(ox.x,0); ctx.lineTo(ox.x,h);
    ctx.stroke();
    
    ctx.restore();
  }`;

c = c.replace(drawGridRegex, isoGridCode);
fs.writeFileSync('src/app/CADApplication.js', c);
console.log("Updated CADApplication.js for MDI and IsoMode!");
