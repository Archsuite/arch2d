const fs = require('fs');

let app = fs.readFileSync('src/app/CADApplication.js', 'utf8');

// 1. Fix Grip Bug
app = app.replace(
    '// Draw grips\n      if(e.getGrips) {',
    '// Draw grips\n      if(e.getGrips && e.selected) {'
);

// 2. Inject appSettings into constructor
if(!app.includes('this.appSettings')) {
    app = app.replace(
        'this.orthoMode=false;',
        `this.orthoMode=false;
    this.appSettings = {
      theme: 'dark',
      pointerShape: 'crosshair',
      pointerSize: 15,
      bgColor: '#111111',
      units: 'mm',
      gpuAcceleration: true,
      antialiasing: true
    };`
    );
}

// 3. Inject settings methods
if(!app.includes('showSettingsDialog()')) {
    const settingsCode = `
  showSettingsDialog() {
    const overlay = document.createElement('div');
    overlay.className = 'modal-overlay';
    
    overlay.innerHTML = \`
      <div class="modal">
        <div class="modal-title">Application Settings</div>
        
        <div style="margin-bottom: 10px;">
          <label style="display:inline-block; width: 120px;">Theme:</label>
          <select id="setTheme" style="background:var(--bg-panel); color:var(--text); border:1px solid var(--border); padding:3px;">
            <option value="dark" \${this.appSettings.theme==='dark'?'selected':''}>Dark</option>
            <option value="light" \${this.appSettings.theme==='light'?'selected':''}>Light</option>
          </select>
        </div>
        
        <div style="margin-bottom: 10px;">
          <label style="display:inline-block; width: 120px;">Pointer Shape:</label>
          <select id="setPointerShape" style="background:var(--bg-panel); color:var(--text); border:1px solid var(--border); padding:3px;">
            <option value="crosshair" \${this.appSettings.pointerShape==='crosshair'?'selected':''}>Crosshair</option>
            <option value="circle" \${this.appSettings.pointerShape==='circle'?'selected':''}>Circle</option>
            <option value="arrow" \${this.appSettings.pointerShape==='arrow'?'selected':''}>Arrow</option>
          </select>
        </div>
        
        <div style="margin-bottom: 10px;">
          <label style="display:inline-block; width: 120px;">Pointer Size:</label>
          <input type="range" id="setPointerSize" min="5" max="100" value="\${this.appSettings.pointerSize}" style="vertical-align:middle;">
          <span id="setPointerSizeVal" style="display:inline-block; width:30px; text-align:right;">\${this.appSettings.pointerSize}px</span>
        </div>
        
        <div style="margin-bottom: 10px;">
          <label style="display:inline-block; width: 120px;">Background Color:</label>
          <input type="color" id="setBgColor" value="\${this.appSettings.bgColor}" style="background:var(--bg-panel); border:1px solid var(--border);">
        </div>
        
        <div style="margin-bottom: 10px;">
          <label style="display:inline-block; width: 120px;">Units:</label>
          <select id="setUnits" style="background:var(--bg-panel); color:var(--text); border:1px solid var(--border); padding:3px;">
            <option value="mm" \${this.appSettings.units==='mm'?'selected':''}>Millimeters</option>
            <option value="cm" \${this.appSettings.units==='cm'?'selected':''}>Centimeters</option>
            <option value="m" \${this.appSettings.units==='m'?'selected':''}>Meters</option>
            <option value="in" \${this.appSettings.units==='in'?'selected':''}>Inches</option>
            <option value="ft" \${this.appSettings.units==='ft'?'selected':''}>Feet</option>
          </select>
        </div>
        
        <div style="margin-bottom: 10px;">
          <label style="display:flex; align-items:center; gap:10px; cursor:pointer;">
            <input type="checkbox" id="setGpu" \${this.appSettings.gpuAcceleration?'checked':''}> Enable Graphics Acceleration
          </label>
        </div>
        
        <div style="margin-bottom: 15px;">
          <label style="display:flex; align-items:center; gap:10px; cursor:pointer;">
            <input type="checkbox" id="setAnti" \${this.appSettings.antialiasing?'checked':''}> Enable Antialiasing
          </label>
        </div>
        
        <div class="modal-btns">
          <button class="modal-btn" onclick="this.closest('.modal-overlay').remove()">Cancel</button>
          <button class="modal-btn primary" onclick="app.applySettings(); this.closest('.modal-overlay').remove()">Apply</button>
        </div>
      </div>
    \`;
    document.body.appendChild(overlay);
    
    document.getElementById('setPointerSize').addEventListener('input', (e) => {
      document.getElementById('setPointerSizeVal').textContent = e.target.value + 'px';
    });
  }

  applySettings() {
    this.appSettings.theme = document.getElementById('setTheme').value;
    this.appSettings.pointerShape = document.getElementById('setPointerShape').value;
    this.appSettings.pointerSize = parseInt(document.getElementById('setPointerSize').value);
    this.appSettings.bgColor = document.getElementById('setBgColor').value;
    this.appSettings.units = document.getElementById('setUnits').value;
    this.appSettings.gpuAcceleration = document.getElementById('setGpu').checked;
    this.appSettings.antialiasing = document.getElementById('setAnti').checked;
    
    // Apply Theme
    if(this.appSettings.theme === 'light') {
      document.documentElement.style.setProperty('--bg', '#f0f0f0');
      document.documentElement.style.setProperty('--bg-panel', '#e0e0e0');
      document.documentElement.style.setProperty('--border', '#ccc');
      document.documentElement.style.setProperty('--text', '#222');
      document.documentElement.style.setProperty('--text-dim', '#666');
    } else {
      document.documentElement.style.setProperty('--bg', '#111');
      document.documentElement.style.setProperty('--bg-panel', '#1a1a1a');
      document.documentElement.style.setProperty('--border', '#333');
      document.documentElement.style.setProperty('--text', '#eee');
      document.documentElement.style.setProperty('--text-dim', '#888');
    }
    
    // Antialiasing
    this.ctx.imageSmoothingEnabled = this.appSettings.antialiasing;
    if(this.draftCtx) this.draftCtx.imageSmoothingEnabled = this.appSettings.antialiasing;
    
    this.render();
    this.cmdLog('Settings applied successfully.');
  }
`;
    // Insert before showAboutBox
    app = app.replace('  showAboutBox() {', settingsCode + '\n  showAboutBox() {');
}

// 4. Update renderCrosshair
const oldCrosshair = `  renderCrosshair(sp) {
    if(!sp) return;
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    
    ctx.save();`;

const newCrosshair = `  renderCrosshair(sp) {
    if(!sp) return;
    
    if(this.appSettings.pointerShape === 'arrow') {
      this.canvas.style.cursor = 'default';
      // don't draw custom crosshair, but DO draw pickbox and polar
    } else {
      this.canvas.style.cursor = 'none'; // hide default cursor
      const ctx = this.ctx;
      ctx.save();
      ctx.strokeStyle='rgba(255,255,255,0.4)';
      if(this.appSettings.theme==='light') ctx.strokeStyle='rgba(0,0,0,0.4)';
      ctx.lineWidth=0.5;
      
      const size = this.appSettings.pointerSize;
      
      ctx.beginPath();
      if(this.appSettings.pointerShape === 'circle') {
        ctx.arc(sp.x, sp.y, size, 0, Math.PI*2);
      } else {
        // Crosshair
        ctx.moveTo(sp.x-size, sp.y); ctx.lineTo(sp.x+size, sp.y);
        ctx.moveTo(sp.x, sp.y-size); ctx.lineTo(sp.x, sp.y+size);
      }
      ctx.stroke();
      ctx.restore();
    }
    
    const ctx = this.ctx;
    ctx.save();`;

if(!app.includes('this.appSettings.pointerShape === \'arrow\'')) {
    app = app.replace(oldCrosshair, newCrosshair);
}

// 5. Background color update
app = app.replace("ctx.fillStyle='transparent'; ctx.clearRect(0,0,w,h);", "ctx.fillStyle=this.appSettings.bgColor; ctx.fillRect(0,0,w,h);");
// remove the extra fillRect if it existed
app = app.replace("ctx.fillRect(0,0,w,h);\n    \n    // Grid", "// Grid");

fs.writeFileSync('src/app/CADApplication.js', app);
console.log('Script built successfully');
