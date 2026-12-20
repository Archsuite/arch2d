const fs = require('fs');

// 1. Update index.html
let html = fs.readFileSync('index.html', 'utf8');

// Remove the old filename span next to the logo
html = html.replace(
  '<span id="titlebar-filename" style="opacity:0.6; font-weight:400; font-size:12px; margin-left:8px;"> - Untitled</span>',
  ''
);
// Also in case it was modified
html = html.replace(
  /<span id="titlebar-filename"[^>]*>.*?<\/span>/g,
  ''
);

// Inject the centered filename div after the titlebar-logo closing div
const targetStr = '</div>\n  \n  <div class="menubar" id="menubar">';
const centeredDiv = `</div>
  
  <!-- Centered Filename -->
  <div id="titlebar-filename" style="position: absolute; left: 50%; transform: translateX(-50%); font-size: 13px; color: var(--text-secondary); pointer-events: none; -webkit-app-region: drag; font-weight: 500;">
    Untitled
  </div>
  
  <div class="menubar" id="menubar">`;

html = html.replace(targetStr, centeredDiv);
fs.writeFileSync('index.html', html);

// 2. Update CADApplication.js updateTitle() to remove the " - " prefix for the centered title
let js = fs.readFileSync('src/app/CADApplication.js', 'utf8');
js = js.replace(
  "if (tbText) tbText.innerText = text;",
  "if (tbText) tbText.innerText = `${fn}${this.isDirty ? '*' : ''}`;"
);
fs.writeFileSync('src/app/CADApplication.js', js);

console.log("Centered the titlebar filename!");
