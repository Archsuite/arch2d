const fs = require('fs');

let app = fs.readFileSync('src/app/CADApplication.js', 'utf8');

const badInjection = `
  showSettingsDialog() {
    const overlay = document.createElement('div');
    overlay.className = 'modal-overlay';
    
    overlay.innerHTML = \`
      <div class="modal">
        <div class="modal-title">Application Settings</div>
        
        <div style="margin-bottom: 10px;">
          <label style="display:inline-block; width: 120px;">Theme:</label>
          <select id="setTheme" style="background:var(--bg-panel); color:var(--text-primary); border:1px solid var(--border); padding:3px;">
            <option value="dark" \${this.appSettings.theme==='dark'?'selected':''}>Dark</option>
            <option value="light" \${this.appSettings.theme==='light'?'selected':''}>Light</option>
          </select>
        </div>
        
        <div style="margin-bottom: 10px;">
          <label style="display:inline-block; width: 120px;">Pointer Shape:</label>
          <select id="setPointerShape" style="background:var(--bg-panel); color:var(--text-primary); border:1px solid var(--border); padding:3px;">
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
          <select id="setUnits" style="background:var(--bg-panel); color:var(--text-primary); border:1px solid var(--border); padding:3px;">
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
      document.documentElement.style.setProperty('--bg-dark', '#f0f0f0');
      document.documentElement.style.setProperty('--bg-panel', '#e0e0e0');
      document.documentElement.style.setProperty('--border', '#ccc');
      document.documentElement.style.setProperty('--text-primary', '#222');
      document.documentElement.style.setProperty('--text-secondary', '#444');
      document.documentElement.style.setProperty('--text-dim', '#666');
    } else {
      document.documentElement.style.setProperty('--bg-dark', '#09090b');
      document.documentElement.style.setProperty('--bg-panel', 'rgba(24, 24, 27, 0.75)');
      document.documentElement.style.setProperty('--border', 'rgba(255, 255, 255, 0.08)');
      document.documentElement.style.setProperty('--text-primary', '#f8fafc');
      document.documentElement.style.setProperty('--text-secondary', '#94a3b8');
      document.documentElement.style.setProperty('--text-dim', '#64748b');
    }
    
    // Antialiasing
    this.ctx.imageSmoothingEnabled = this.appSettings.antialiasing;
    if(this.draftCtx) this.draftCtx.imageSmoothingEnabled = this.appSettings.antialiasing;
    
    this.render();
    this.cmdLog('Settings applied successfully.');
  }
}`;

const badString = `        this.cmdLog(\`Scaled by factor \${factor.toFixed(3)}.\`);
      }
    }
  }
}

` + badInjection;

const correctedString = `        this.cmdLog(\`Scaled by factor \${factor.toFixed(3)}.\`);
      }
    }
  }`;

// Remove bad injection
if (app.includes(badString)) {
    app = app.replace(badString, correctedString);
} else {
    // maybe standard replacement
    let index = app.indexOf(badInjection);
    if(index > -1) {
        // remove the bad injection
        app = app.substring(0, index) + app.substring(index + badInjection.length);
        // remove the extra bracket before it
        app = app.replace("  }\n}\n\n  handleArray(wp)", "  }\n\n  handleArray(wp)");
    }
}

// Ensure no syntax errors
// Now, append showSettingsDialog and applySettings strictly at the end of the class.
// We can find the very last occurrence of "}" in the file, and insert it before that.

let lastBraceIndex = app.lastIndexOf('}');
if(lastBraceIndex !== -1 && !app.includes('showSettingsDialog()')) {
    app = app.substring(0, lastBraceIndex) + badInjection + '\n}\n';
}

fs.writeFileSync('src/app/CADApplication.js', app);
