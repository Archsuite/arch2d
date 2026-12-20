const fs = require('fs');

let css = fs.readFileSync('src/style.css', 'utf8');

css = css.replace(
  /\.dock-tab \{[\s\S]*?\}/,
  `.dock-tab { 
  padding: 6px 6px; 
  font-size: 10px; 
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.5px;
  color: var(--text-secondary);
  cursor: pointer;
  border-bottom: 2px solid transparent;
  transition: var(--transition-fast);
  white-space: nowrap;
}`
);
css = css.replace(
  /\.dock-tab\.active \{ color: #000; border-bottom-color: #000; \}/,
  `.dock-tab.active { color: var(--accent); border-bottom-color: var(--accent); }`
);
css = css.replace(
  /\.dock-tab:hover \{ color: #000; opacity: 0.8; \}/,
  `.dock-tab:hover { color: var(--text-primary); }`
);

fs.writeFileSync('src/style.css', css);
console.log("Reverted dock tab text back to original readable colors (Blue when active).");
