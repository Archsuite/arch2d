const fs = require('fs');

let app = fs.readFileSync('src/app/CADApplication.js', 'utf8');
let html = fs.readFileSync('index.html', 'utf8');
let css = fs.readFileSync('src/style.css', 'utf8');

// ============================================================
// 1. Revert CADApplication.js constructor entity init
// ============================================================
app = app.replace(
`    this.modelEntities=[];
    this.layoutEntities=[];
    this.activeSpace='model';
    this.entities=this.modelEntities; // active pointer`,
    `    this.entities=[];`
);

// ============================================================
// 2. Remove TitleBlock import
// ============================================================
app = app.replace(
`import { TitleBlock } from '../entities/TitleBlock.js';\n`,
``
);

// ============================================================
// 3. Revert renderFull background to simple fill
// ============================================================
const oldLayoutBg = `    // Clear
    
    // Background
    if(this.activeSpace === 'layout') {
       ctx.fillStyle = this.appSettings.theme==='dark' ? '#1a1a1a' : '#d0d0d0'; // Grey workspace
       ctx.fillRect(0,0,w,h);
       
       // Draw Paper
       const paperTL = this.transform.worldToScreen(new Vec2(0, 0));
       const paperBR = this.transform.worldToScreen(new Vec2(this.paperSize.w, this.paperSize.h));
       
       ctx.save();
       ctx.fillStyle = this.appSettings.theme==='dark' ? '#f8f8f8' : '#ffffff'; // White paper
       // Drop shadow
       ctx.shadowColor = 'rgba(0,0,0,0.5)';
       ctx.shadowBlur = 15;
       ctx.shadowOffsetX = 5;
       ctx.shadowOffsetY = 5;
       
       ctx.fillRect(Math.min(paperTL.x, paperBR.x), Math.min(paperTL.y, paperBR.y), Math.abs(paperBR.x - paperTL.x), Math.abs(paperBR.y - paperTL.y));
       ctx.restore();
       
    } else {
       ctx.fillStyle=this.appSettings.bgColor; ctx.fillRect(0,0,w,h);
    }`;

const newLayoutBg = `    // Clear
    ctx.fillStyle=this.appSettings.bgColor; ctx.fillRect(0,0,w,h);`;

if (app.includes(oldLayoutBg)) {
    app = app.replace(oldLayoutBg, newLayoutBg);
} else {
    // Try the version with paper boundary/label variant
    app = app.replace(
        /\/\/ Clear\s+\/\/ Background\s+if\(this\.activeSpace[^}]+\}\s+\} else \{\s+ctx\.fillStyle=this\.appSettings\.bgColor; ctx\.fillRect\(0,0,w,h\);\s+\}/,
        `// Clear\n    ctx.fillStyle=this.appSettings.bgColor; ctx.fillRect(0,0,w,h);`
    );
}

// Remove paper size label and title block drawing
app = app.replace(/\s+\/\/ Draw title block[\s\S]*?}\s*\}(?=\s+\/\/ Grid)/m, '');

// ============================================================
// 4. Remove old paper boundary and the new dynamic one
// ============================================================
// Remove old paper boundary check (from old inject)
const newPaperBoundary = /\s+const _curLayout[^;]+;\s+const _paperSize[^;]+;\s+const ptl = this\.transform\.worldToScreen[^;]+;\s+const pbr = this\.transform\.worldToScreen[^;]+;/;
if (newPaperBoundary.test(app)) {
    app = app.replace(newPaperBoundary, `
      const ptl = this.transform.worldToScreen(new Vec2(0, 0));
      const pbr = this.transform.worldToScreen(new Vec2(this.paperSize.w, this.paperSize.h));`);
}
const labelLine = /\s+const label = _paperSize\.w[^;]+;/;
if (labelLine.test(app)) {
    app = app.replace(labelLine, `\n      const label = this.paperSize.w + 'x' + this.paperSize.h + 'mm';`);
}

// ============================================================
// 5. Remove the new Viewport entity render loop injection
// (the one with this.modelEntities[j].draw)
// ============================================================
const viewportEntityRenderBlock = /\/\/ Draw entities\s+for\(let i=0; i<this\.entities\.length; i\+\+\) \{[\s\S]*?this\.modelEntities\[j\]\.draw\(ctx, vpTf\);\s+ctx\.restore\(\);\s+\} else \{\s+e\.draw\(ctx, this\.transform\);\s+\}\s+\}/;
if (viewportEntityRenderBlock.test(app)) {
    app = app.replace(viewportEntityRenderBlock, '');
}

// ============================================================
// 6. Remove setSpace() method
// ============================================================
const setSpaceMethod = /\s+setSpace\(space\) \{[\s\S]*?\}\s+(?=\s+setPaperPreset)/;
if (setSpaceMethod.test(app)) {
    app = app.replace(setSpaceMethod, '\n\n  ');
}

// ============================================================
// 7. Revert setPaperPreset to original (no layout reset)
// ============================================================
app = app.replace(
`      // Reset active layout viewports so they get recreated with new paper size
      const _al = this.layouts.find(l=>l.id===this.activeLayoutId);
      if(_al) {
        _al.paperSize = sizes[preset];
        _al.entities = [];
        if(this.activeSpace==='layout') {
          this.entities = _al.entities;
          this.setSpace('layout'); // re-init
        }
      }`,
    ''
);

// ============================================================
// 8. Revert addViewport to original
// ============================================================
app = app.replace(
`    if(this.activeSpace !== 'layout') {
      this.setSpace('layout');
    }
    this.cmdLog('Click two corners to place a viewport on the paper.');`,
    `    this.cmdLog('Click two corners to define viewport on paper.');`
);

// ============================================================
// 9. Remove layout manager methods (addLayout, switchLayout, etc.)
// ============================================================
const layoutManagerBlock = /\s+\/\/ ---- Layout Management ----\s+addLayout\(\)[\s\S]*?_applyTitleBlock\([^)]*\) \{[\s\S]*?\}\s+(?=\s+setPaperPreset)/;
if (layoutManagerBlock.test(app)) {
    app = app.replace(layoutManagerBlock, '\n\n  ');
}

// ============================================================
// 10. Remove layouts array from constructor if added
// ============================================================
app = app.replace(
/\s+this\.layouts=\[[\s\S]*?\];\s+this\.activeLayoutId=1;/,
''
);

// ============================================================
// 11. index.html — Remove space tabs and "Go to Layout" button
// ============================================================
html = html.replace(
`
    <!-- Space Tabs -->
    <div class="space-tabs">
      <div class="space-tab active" id="tabModel" onclick="app.setSpace('model')">Model</div>
      <div class="space-tab" id="tabLayout" onclick="app.setSpace('layout')">Layout 1</div>
    </div>
    <div class="crosshair-info" id="coordsDisplay">0.000, 0.000</div>`,
    `    <div class="crosshair-info" id="coordsDisplay">0.000, 0.000</div>`
);

// Remove "Go to Layout" button from layout panel
html = html.replace(
`        <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px;">
          <div style="font-size:11px;color:var(--text-secondary);">Paper Setup</div>
          <button class="toolbar-btn" onclick="app.setSpace('layout')" style="font-size:10px;padding:2px 8px;border:1px solid var(--accent);color:var(--accent);border-radius:10px;">Go to Layout ↗</button>
        </div>`,
    `        <div style="font-size:11px;color:var(--text-secondary);margin-bottom:8px;">Paper Setup</div>`
);

// ============================================================
// 12. style.css — Remove space-tabs styles
// ============================================================
const spaceTabsCss = /\n\/\* Space Tabs \*\/[\s\S]*?\.space-tab\.active \{[\s\S]*?\}\n/;
if (spaceTabsCss.test(css)) {
    css = css.replace(spaceTabsCss, '\n');
}

// ============================================================
// Write all files
// ============================================================
fs.writeFileSync('src/app/CADApplication.js', app);
fs.writeFileSync('index.html', html);
fs.writeFileSync('src/style.css', css);

console.log('Revert complete!');
