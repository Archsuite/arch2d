const fs = require('fs');

// 1. Update index.html
let html = fs.readFileSync('index.html', 'utf8');
html = html.replace(
  '<div class="file-tab" style="width: 32px; justify-content: center; padding: 0; flex-shrink: 0;" onclick="app.showHomeScreen()" title="Home Screen">',
  '<div class="home-tab" onclick="app.showHomeScreen()" title="Home Screen">'
);
fs.writeFileSync('index.html', html);

// 2. Update style.css
let css = fs.readFileSync('src/style.css', 'utf8');
if (!css.includes('.home-tab {')) {
  const homeTabCSS = `
.home-tab {
  background: var(--bg-panel);
  border: 1px solid var(--border);
  border-bottom: none;
  border-radius: 6px 6px 0 0;
  color: var(--text-secondary);
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  flex-shrink: 0;
  transition: all 0.15s;
}
.home-tab:hover {
  background: var(--bg-hover);
  color: var(--text-primary);
}
`;
  css += homeTabCSS;
  fs.writeFileSync('src/style.css', css);
}

// 3. Fix switchDocument in CADApplication.js just to be incredibly robust against DOM mismatches
let js = fs.readFileSync('src/app/CADApplication.js', 'utf8');
js = js.replace(
  `    const tabs = document.querySelectorAll('.file-tab');
    tabs.forEach((t, i) => {
      if (i === index) t.classList.add('active');
      else t.classList.remove('active');
    });`,
  `    const tabs = document.querySelectorAll('.file-tab');
    tabs.forEach(t => t.classList.remove('active'));
    const activeTab = document.getElementById('tab-' + index);
    if (activeTab) activeTab.classList.add('active');`
);
fs.writeFileSync('src/app/CADApplication.js', js);

console.log("Fixed tab indexing bug by decoupling Home tab from the .file-tab class!");
