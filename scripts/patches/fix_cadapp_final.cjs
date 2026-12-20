const fs = require('fs');
let c = fs.readFileSync('src/app/CADApplication.js', 'utf8');

const target = `      const existsRes = await electronIpc.invoke('fs:exists', filePath);
      if (existsRes) {
    this.cmdLog(\`Ortho: \${this.orthoMode?'ON':'OFF'}\`);
  }
  
  togglePolar() {`;

const replacement = `      const existsRes = await electronIpc.invoke('fs:exists', filePath);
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
  
  togglePolar() {`;

c = c.replace(target, replacement);
fs.writeFileSync('src/app/CADApplication.js', c);
console.log("Restored CADApplication.js");
