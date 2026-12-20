const fs = require('fs');

let css = fs.readFileSync('src/style.css', 'utf8');

css = css.replace(
  `.file-tab.active {
  background: var(--bg-base);
  color: var(--accent);
  border-color: var(--accent);
  border-bottom: 1px solid var(--accent);
}`,
  `.file-tab.active {
  background: var(--bg-base);
  color: var(--accent);
  border-color: var(--accent);
  border-bottom: 1px solid var(--accent);
  margin-bottom: -1px;
  position: relative;
  z-index: 1;
}`
);

fs.writeFileSync('src/style.css', css);

console.log("Restored margin-bottom to make the active tab flush with the container border!");
