const fs = require('fs');
let c = fs.readFileSync('src/app/CADApplication.js', 'utf8');

const replacement = `  async saveFileAs() {
    const metadata = { layouts: this.layouts, annoData: {}, customEntities: [], blocks: this.blocks, blockMeta: {} };
    this.blocks.forEach((b, name) => {
      metadata.blockMeta[name] = { category: b.category };
    });
    
    this.entities.forEach((e, i) => {
      if (['DIMENSION', 'TAG', 'LEADER', 'HATCH'].includes(e.type)) {
        metadata.customEntities.push(this.serializeEntity(e));
      } else if (e.type === 'TEXT' || e.type === 'MTEXT') {
        metadata.annoData[i] = { font: e.font, annotative: e.annotative, terminator: e.terminator, textHeight: e.textHeight, dimScale: e.dimScale, annotativeScales: e.annotativeScales, preset: e.preset };
      }
    });
    if (this.isSaving) { this.cmdLog('Save already in progress...'); return; }
    this.isSaving = true;
    try {
      this.cmdLog('Exporting DXF... Please wait.');
      await new Promise(r => setTimeout(r, 50));
      const dxf = DXFHandler.write(this.entities, this.layers, metadata);

      let electronIpc = null;
      if (typeof window !== 'undefined' && window.require) {
        try { electronIpc = window.require('electron').ipcRenderer; } catch(e){}
      }

      if (electronIpc) {
        const { canceled, filePath } = await electronIpc.invoke('dialog:showSaveDialog', {
          title: 'Save DXF',
          defaultPath: this.fileName || 'drawing.dxf',
          filters: [{ name: 'DXF Drawings', extensions: ['dxf', 'DXF'] }]
        });
        if (canceled || !filePath) return;

        const existsRes = await electronIpc.invoke('fs:exists', filePath);
        if (existsRes) {
          const bakPath = filePath.replace(/\\.[^/.]+$/, "") + ".bak";
          await electronIpc.invoke('fs:copyFile', filePath, bakPath);
        }

        const res = await electronIpc.invoke('fs:writeFile', filePath, dxf, 'utf8');
        if (res.success) {
          this.currentFilePath = filePath;
          this.fileName = filePath.split(/[\\\\/]/).pop();
          this.isDirty = false;
          this.cmdLog(\`Saved: \${this.fileName}\`);
          this.deleteAutosave();
        } else {
          this.cmdLog(\`Failed to save: \${res.error}\`);
        }
      } else {
        // Web Fallback
        let namePrompt = prompt('Enter project name (without extension):', (this.fileName || 'drawing').replace('.dxf', ''));
        if (namePrompt === null) return;
        if (!namePrompt.toLowerCase().endsWith('.dxf')) namePrompt += '.dxf';
        this.fileName = namePrompt;

        const blob=new Blob([dxf],{type:'application/dxf'});
        const url=URL.createObjectURL(blob);
        const a=document.createElement('a');
        a.href=url;
        a.download=this.fileName;
        a.click();
        URL.revokeObjectURL(url);
        this.isDirty = false;
        this.cmdLog(\`Saved: \${this.fileName}\`);
      }
    } finally {
      this.isSaving = false;
    }
  }

  importDXF() { this.openFile(); }
  exportDXF() { this.saveFileAs(); }
  
  // ---- View Operations ----
  
  toggleGrid() {
    this.showGrid=!this.showGrid;
    document.getElementById('gridBtn').classList.toggle('active',this.showGrid);
    this.render();
  }
  
  toggleSnap() {
    this.snapSystem.enabled=!this.snapSystem.enabled;
    document.getElementById('snapBtn').classList.toggle('active',this.snapSystem.enabled);
    this.cmdLog(\`Object Snap: \${this.snapSystem.enabled?'ON':'OFF'}\`);
  }
  
  updateSnapSettings() {
    this.snapSystem.endpoint = document.getElementById('snapEndpoint')?.checked ?? true;
    this.snapSystem.midpoint = document.getElementById('snapMidpoint')?.checked ?? true;
    this.snapSystem.center = document.getElementById('snapCenter')?.checked ?? true;
    this.snapSystem.intersection = document.getElementById('snapIntersection')?.checked ?? true;
    this.snapSystem.nearest = document.getElementById('snapNearest')?.checked ?? true;
    this.snapSystem.perpendicular = document.getElementById('snapPerpendicular')?.checked ?? false;
    this.snapSystem.tangent = document.getElementById('snapTangent')?.checked ?? false;
    this.snapSystem.grid = document.getElementById('snapGrid')?.checked ?? false;
  }
  
  toggleOrtho() {
    this.orthoMode=!this.orthoMode;
    document.getElementById('orthoBtn').classList.toggle('active',this.orthoMode);
    this.cmdLog(\`Ortho: \${this.orthoMode?'ON':'OFF'}\`);
  }
  
  togglePolar() {
    this.polarMode=!this.polarMode;
    document.getElementById('polarBtn').classList.toggle('active',this.polarMode);
  }
  
  // ---- Layer Management ----`;

c = c.replace(/async saveFileAs\(\) \{[\s\S]*?\/\/ ---- Layer Management ----/, replacement);
fs.writeFileSync('src/app/CADApplication.js', c);
console.log("Fully restored CADApplication.js");
