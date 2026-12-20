const fs = require('fs');

let css = fs.readFileSync('src/style.css', 'utf8');

css = css.replace(
  /\.file-tab\.active \{[\s\S]*?\}/,
  `.file-tab.active {
  background: var(--bg-base);
  color: var(--accent);
  border-color: var(--accent);
  border-bottom: 1px solid var(--accent);
}`
);

fs.writeFileSync('src/style.css', css);

console.log("Fixed active tab bottom border to be visible (accent color)!");
