const fs = require('fs');
let css = fs.readFileSync('src/style.css', 'utf8');

// Ensure both have identical height rules
if (!css.includes('height: 28px;')) {
  css = css.replace(
    /\.file-tab \{/,
    '.file-tab {\n  height: 28px;\n  box-sizing: border-box;'
  );
  css = css.replace(
    /\.home-tab \{/,
    '.home-tab {\n  height: 28px;\n  box-sizing: border-box;'
  );
  fs.writeFileSync('src/style.css', css);
}

console.log("Forced exact height match for tabs!");
