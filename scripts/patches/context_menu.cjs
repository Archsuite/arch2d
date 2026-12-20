const fs = require('fs');

// 1. Update index.html
let html = fs.readFileSync('index.html', 'utf8');

const ctxPlaceInLayoutStr = `<div class="context-menu-item" id="ctxPlaceInLayout" onclick="app.showViewportScaleModal()">
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"/><line x1="3" y1="9" x2="21" y2="9"/><line x1="9" y1="21" x2="9" y2="9"/></svg>
    Place in Layout...
  </div>`;

const newCtxMenu = `<div class="context-menu-item" id="ctxCopy" onclick="app.copyToClipboard()">
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="margin-right:8px;"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>
    Copy
  </div>
  <div class="context-menu-item" id="ctxPasteOriginal" onclick="app.pasteFromClipboard()">
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="margin-right:8px;"><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><rect x="8" y="2" width="8" height="4" rx="1" ry="1"/></svg>
    Paste to Original Coordinates
  </div>
  <div class="context-menu-item" id="ctxPlaceInLayout" onclick="app.showViewportScaleModal()">
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="margin-right:8px;"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"/><line x1="3" y1="9" x2="21" y2="9"/><line x1="9" y1="21" x2="9" y2="9"/></svg>
    Place in Layout...
  </div>`;

if (html.includes(ctxPlaceInLayoutStr)) {
  html = html.replace(ctxPlaceInLayoutStr, newCtxMenu);
  fs.writeFileSync('index.html', html);
}

// 2. Update CADApplication.js
let js = fs.readFileSync('src/app/CADApplication.js', 'utf8');

const oldOnRightClickRegex = /onRightClick\(e\) \{[\s\S]*?setTimeout\(\(\) => document\.addEventListener\('click', hideCtx\), 10\);\s*\}\s*\}/;

const newOnRightClick = `onRightClick(e) {
    e.preventDefault();
    
    const cm = document.getElementById('contextMenu');
    if(cm) cm.classList.add('hidden');

    if(this.currentTool!=='select') {
      this.toolManager.cancelTool();
      return;
    }
    
    if(cm) {
      const ctxCopy = document.getElementById('ctxCopy');
      const ctxPasteOriginal = document.getElementById('ctxPasteOriginal');
      const ctxPlaceInLayout = document.getElementById('ctxPlaceInLayout');
      
      let showMenu = false;
      
      if(this.selectedEntities.length > 0) {
        if(ctxCopy) ctxCopy.style.display = 'flex';
        if(ctxPlaceInLayout && this.workspaceMode === 'model') ctxPlaceInLayout.style.display = 'flex';
        else if (ctxPlaceInLayout) ctxPlaceInLayout.style.display = 'none';
        showMenu = true;
      } else {
        if(ctxCopy) ctxCopy.style.display = 'none';
        if(ctxPlaceInLayout) ctxPlaceInLayout.style.display = 'none';
      }
      
      if (window.__plinthClipboard && window.__plinthClipboard.length > 0) {
        if (ctxPasteOriginal) ctxPasteOriginal.style.display = 'flex';
        showMenu = true;
      } else {
        if (ctxPasteOriginal) ctxPasteOriginal.style.display = 'none';
      }
      
      if (showMenu) {
        cm.style.left = e.clientX + 'px';
        cm.style.top = e.clientY + 'px';
        cm.classList.remove('hidden');
        
        const hideCtx = () => {
          cm.classList.add('hidden');
          document.removeEventListener('click', hideCtx);
        };
        setTimeout(() => document.addEventListener('click', hideCtx), 10);
      }
    }
  }`;

if (js.match(oldOnRightClickRegex)) {
  js = js.replace(oldOnRightClickRegex, newOnRightClick);
  fs.writeFileSync('src/app/CADApplication.js', js);
} else {
  console.log("Regex failed to find onRightClick.");
}

console.log("Updated right-click context menu!");
