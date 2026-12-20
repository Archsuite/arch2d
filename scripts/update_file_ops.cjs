const fs = require('fs');

let code = fs.readFileSync('src/app/CADApplication.js', 'utf8');

const newCode = `  async openFile() {
    let electronIpc = null;
    if (typeof window !== 'undefined' && window.require) {
      try { electronIpc = window.require('electron').ipcRenderer; } catch(e){}
    }

    if (electronIpc) {
      const { canceled, filePaths } = await electronIpc.invoke('dialog:showOpenDialog', {
        properties: ['openFile'],
        filters: [{ name: 'DXF Drawings', extensions: ['dxf', 'DXF'] }]
      });
      if (canceled || filePaths.length === 0) return;
      const filePath = filePaths[0];
      const res = await electronIpc.invoke('fs:readFile', filePath, 'utf8');
      if (!res.success) {
        this.cmdLog('Error reading file: ' + res.error);
        return;
      }
      this.currentFilePath = filePath;
      this.fileName = filePath.split(/[\\\\/]/).pop();
      this.loadDXFContent(res.data);
    } else {
      // Web Fallback
      const input=document.createElement('input');
      input.type='file';
      input.accept='.dxf,.DXF';
      input.onchange=(e)=>{
        const file=e.target.files[0];
        if(!file) return;
        const reader=new FileReader();
        reader.onload=(ev)=>{
          this.fileName = file.name;
          this.currentFilePath = null;
          this.loadDXFContent(ev.target.result);
        };
        reader.readAsText(file);
      };
      input.click();
    }
  }

  loadDXFContent(content) {
    try {
      const result=DXFHandler.parse(content);
      this.entities=result.entities;
      result.layers.forEach((l,name)=>{
        if(!this.layers.has(name)) this.layers.set(name,l);
      });
      this.undoManager=new UndoManager();
      this.selectedEntities=[];
      this.updateLayerUI();
      this.updateEntityCount();
      this.zoomExtents();
      this.render();
      this.cmdLog(\`Opened: \${this.fileName} (\${this.entities.length} entities)\`);
    } catch(err) {
      this.cmdLog(\`Error opening file: \${err.message}\`);
      alert('Error parsing DXF file: '+err.message);
    }
  }
  
  async saveFile() {
    if (this.currentFilePath) {
      // Fast overwrite
      const dxf = DXFHandler.write(this.entities, this.layers);
      let electronIpc = null;
      if (typeof window !== 'undefined' && window.require) {
        try { electronIpc = window.require('electron').ipcRenderer; } catch(e){}
      }
      if (electronIpc) {
        const res = await electronIpc.invoke('fs:writeFile', this.currentFilePath, dxf, 'utf8');
        if (res.success) {
          this.cmdLog(\`Saved: \${this.fileName}\`);
        } else {
          this.cmdLog(\`Failed to save: \${res.error}\`);
        }
      }
    } else {
      await this.saveFileAs();
    }
  }
  
  async saveFileAs() {
    const dxf=DXFHandler.write(this.entities, this.layers);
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
      const res = await electronIpc.invoke('fs:writeFile', filePath, dxf, 'utf8');
      if (res.success) {
        this.currentFilePath = filePath;
        this.fileName = filePath.split(/[\\\\/]/).pop();
        this.cmdLog(\`Saved: \${this.fileName}\`);
      } else {
        this.cmdLog(\`Failed to save: \${res.error}\`);
      }
    } else {
      // Web Fallback
      const blob=new Blob([dxf],{type:'application/dxf'});
      const url=URL.createObjectURL(blob);
      const a=document.createElement('a');
      a.href=url;
      a.download=this.fileName||'drawing.dxf';
      a.click();
      URL.revokeObjectURL(url);
      this.cmdLog(\`Saved: \${this.fileName}\`);
    }
  }`;

// Find start and end of openFile / saveFile / saveFileAs
const start = code.indexOf('  openFile() {');
const end = code.indexOf('  importDXF() {');

if (start !== -1 && end !== -1) {
  code = code.substring(0, start) + newCode + '\n' + code.substring(end);
  fs.writeFileSync('src/app/CADApplication.js', code);
  console.log('Replaced open/save logic');
} else {
  console.log('Could not find open/save logic');
}
