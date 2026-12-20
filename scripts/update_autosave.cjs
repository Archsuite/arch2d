const fs = require('fs');

let code = fs.readFileSync('src/app/CADApplication.js', 'utf8');

// 1. Add appSettings default
code = code.replace(/this\.appSettings = \{/, 
  "this.appSettings = {\n      backupInterval: 5, // minutes\n");

// 2. Add to showSettingsDialog
const settingsHtml = `
          <div class="form-group">
            <label>Backup Interval (Minutes):</label>
            <input type="number" id="setBackup" value="\${this.appSettings.backupInterval}" min="0" style="width:60px; background:var(--bg-panel); border:1px solid var(--border); color:var(--text); padding:4px;">
            <span style="font-size:11px; color:var(--text-dim); margin-left:8px;">(Set to 0 to disable autosave)</span>
          </div>`;
code = code.replace(/<div class="modal-actions">/g, settingsHtml + '\n        <div class="modal-actions">');

// 3. Add to applySettings
code = code.replace(/this\.appSettings\.theme = document\.getElementById\('setTheme'\)\.value;/g,
  "this.appSettings.backupInterval = parseInt(document.getElementById('setBackup').value) || 0;\n    this.appSettings.theme = document.getElementById('setTheme').value;\n    this.setupAutoSave();");

// 4. Inject setupAutoSave, performBackup, checkRecovery inside CADApplication class
const methods = `
  setupAutoSave() {
    if (this.autoSaveTimer) clearInterval(this.autoSaveTimer);
    if (this.appSettings.backupInterval > 0) {
      this.autoSaveTimer = setInterval(() => {
        this.performBackup();
      }, this.appSettings.backupInterval * 60 * 1000);
      this.cmdLog(\`Autosave configured: Every \${this.appSettings.backupInterval} minutes.\`);
    } else {
      this.cmdLog('Autosave disabled.');
    }
  }

  async performBackup() {
    let electronIpc = null;
    if (typeof window !== 'undefined' && window.require) {
      try { electronIpc = window.require('electron').ipcRenderer; } catch(e){}
    }
    if (!electronIpc) return; // Web mode doesn't support background files

    const dxf = DXFHandler.write(this.entities, this.layers);
    const userDataPath = await electronIpc.invoke('app:getPath', 'userData');
    const backupPath = userDataPath + '/backup_recovery.dxf';
    const res = await electronIpc.invoke('fs:writeFile', backupPath, dxf, 'utf8');
    if (res.success) {
      this.cmdLog('Autosave: Backup created successfully.');
    }
  }

  async checkRecovery() {
    let electronIpc = null;
    if (typeof window !== 'undefined' && window.require) {
      try { electronIpc = window.require('electron').ipcRenderer; } catch(e){}
    }
    if (!electronIpc) return;

    const userDataPath = await electronIpc.invoke('app:getPath', 'userData');
    const backupPath = userDataPath + '/backup_recovery.dxf';
    
    // Check if it exists by reading it
    const res = await electronIpc.invoke('fs:readFile', backupPath, 'utf8');
    if (res.success && res.data && res.data.length > 50) {
      // Create custom prompt for recovery
      const confirmStr = await this.customPrompt('A drawing backup was found. Would you like to recover it? (Y/N)');
      if (confirmStr && confirmStr.toUpperCase().startsWith('Y')) {
        this.loadDXFContent(res.data);
        this.fileName = 'Recovered_Drawing.dxf';
        this.currentFilePath = null;
        this.cmdLog('Drawing recovered from backup.');
      } else {
        // User declined, we can delete or ignore. Let's just ignore for now.
        this.cmdLog('Recovery skipped.');
      }
    }
  }
`;

// Insert after openFile() { ... }
const insertIndex = code.indexOf('  openFile() {');
code = code.slice(0, insertIndex) + methods + '\n' + code.slice(insertIndex);

// 5. Call setupAutoSave and checkRecovery in init()
// Inside init()
code = code.replace(/this\.setupEvents\(\);/, "this.setupEvents();\n    this.setupAutoSave();\n    setTimeout(() => this.checkRecovery(), 1000);");

fs.writeFileSync('src/app/CADApplication.js', code);
console.log('Injected AutoSave and Recovery settings.');
