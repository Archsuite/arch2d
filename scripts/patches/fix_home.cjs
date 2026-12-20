const fs = require('fs');

// 1. HTML Update
let html = fs.readFileSync('index.html', 'utf8');

// Remove home button from title bar
const homeSvg = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>';
const homeBtnStr = `<div class="toolbar-btn" onclick="app.showHomeScreen()" title="Home">\n      ${homeSvg}\n    </div>`;
html = html.replace(homeBtnStr, '');
html = html.replace(/<div class="toolbar-btn" onclick="app\.showHomeScreen\(\)".*?<\/div>/s, ''); // fallback regex

// Insert home button at the start of file-tabs-bar
const tabsBarTarget = '<div class="file-tabs-bar" id="fileTabsBar">';
const newHomeTab = `\n  <div class="file-tab" style="width: 32px; justify-content: center; padding: 0; flex-shrink: 0;" onclick="app.showHomeScreen()" title="Home Screen">\n    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>\n  </div>`;
html = html.replace(tabsBarTarget, tabsBarTarget + newHomeTab);
fs.writeFileSync('index.html', html);

// 2. CSS Update
let css = fs.readFileSync('src/style.css', 'utf8');
css = css.replace('top: 0; left: 0; width: 100vw; height: 100vh;', 'top: 67px; left: 0; width: 100vw; height: calc(100vh - 67px);');
// Remove z-index: 3000 to ensure it doesn't cover anything it shouldn't, or keep it but it's constrained by top
fs.writeFileSync('src/style.css', css);

// 3. JS Update
let js = fs.readFileSync('src/app/CADApplication.js', 'utf8');

js = js.replace(
  'switchDocument(index) {',
  `switchDocument(index) {
    const hs = document.getElementById('homeScreen');
    if (hs && !hs.classList.contains('hidden')) {
      hs.classList.add('hidden');
      setTimeout(() => { hs.style.display = 'none'; }, 200);
    }`
);

js = js.replace(
  'newDocument() {',
  `newDocument() {
    const hs = document.getElementById('homeScreen');
    if (hs && !hs.classList.contains('hidden')) {
      hs.classList.add('hidden');
      setTimeout(() => { hs.style.display = 'none'; }, 200);
    }`
);

fs.writeFileSync('src/app/CADApplication.js', js);
console.log("Moved Home button to tabs and allowed clicking back to projects!");
