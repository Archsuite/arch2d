const fs = require('fs');

// Patch index.html
let html = fs.readFileSync('index.html', 'utf8');
html = html.replace(/>Terminator<\/span>/g, '>Tick Mark</span>');
html = html.replace(/>Terminator:<\/span>/g, '>Tick Mark:</span>');
fs.writeFileSync('index.html', html);
console.log('Patched index.html');

// Patch CADApplication.js
let js = fs.readFileSync('src/app/CADApplication.js', 'utf8');

// 1. Fix Annotation Presets
// Set annotative: true for all, and terminator to "archtick" for Standard.
js = js.replace(/annotative:\s*false/g, 'annotative: true');
js = js.replace(/"Standard":\s*\{\s*precision:\s*"2",\s*scale:\s*1,\s*font:\s*"Arial, sans-serif",\s*textHeight:\s*3.0,\s*terminator:\s*"arrow"/g, '"Standard": { precision: "2", scale: 1, font: "Arial, sans-serif", textHeight: 3.0, terminator: "archtick"');

// 2. Fix Polyline "c" issue
// Change this.setTool('select') to this.setTool(this.currentTool) for Polyline close
js = js.replace(
`        this.cmdLog('Polyline closed.');
        this.setTool('select');
        return;`,
`        this.cmdLog('Polyline closed.');
        this.setTool(this.currentTool);
        const dyn = document.getElementById('dynInputContainer');
        if(dyn) {
          dyn.style.display = 'none';
          document.getElementById('dynInput').value = '';
        }
        return;`);

// In the keydown handler:
js = js.replace(
`      else if(key==='C' && !e.ctrlKey) {
        if(this.currentTool==='polyline') {
          this.processCommand('C');
        } else {`,
`      else if(key==='C' && !e.ctrlKey) {
        if(this.currentTool==='polyline') {
          e.preventDefault();
          this.processCommand('C');
          const dyn = document.getElementById('dynInputContainer');
          if(dyn) {
            dyn.style.display = 'none';
            document.getElementById('dynInput').value = '';
          }
        } else {`);

// 3. Fix pie menu (radial menu) colors
js = js.replace(
`      btn.style.background = 'var(--primary)';
      btn.style.color = '#fff';`,
`      btn.style.background = 'var(--bg-panel)';
      btn.style.color = 'var(--text-primary)';
      btn.style.border = '1px solid var(--border)';`);

fs.writeFileSync('src/app/CADApplication.js', js);
console.log('Patched CADApplication.js');
