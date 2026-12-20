const fs = require('fs');
let c = fs.readFileSync('src/app/CADApplication.js', 'utf8');
c = c.replace(/} else {\s*updateSnapSettings\(\) {/g, `} else {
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
  
  updateSnapSettings() {`);
fs.writeFileSync('src/app/CADApplication.js', c);
console.log("File patched.");
