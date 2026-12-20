const fs = require('fs');

let css = fs.readFileSync('src/style.css', 'utf8');

// Replace the solid background with a translucent blur
css = css.replace(
  /background: var\(--bg-dark\);\s*background-image: radial-gradient[^;]+;/g,
  'background: rgba(10, 12, 16, 0.65);\n  backdrop-filter: blur(8px); -webkit-backdrop-filter: blur(8px);'
);

fs.writeFileSync('src/style.css', css);
console.log("Made home screen background transparent with blur!");
