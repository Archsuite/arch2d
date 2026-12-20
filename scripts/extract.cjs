const fs = require('fs');
const path = require('path');

const content = fs.readFileSync('old_files/myCADapp.txt', 'utf8');

// Extract CSS
const cssMatch = content.match(/<style>([\s\S]*?)<\/style>/);
if (cssMatch) {
  fs.writeFileSync('src/style.css', cssMatch[1].trim());
  console.log('Extracted src/style.css');
}

// Extract JS
const jsMatch = content.match(/<script>([\s\S]*?)<\/script>/);
if (jsMatch) {
  fs.writeFileSync('src/cad_monolith.js', jsMatch[1].trim());
  console.log('Extracted src/cad_monolith.js');
}

// Extract HTML Skeleton
const bodyMatch = content.match(/<body>([\s\S]*?)<script>/);
if (bodyMatch) {
  const htmlSkeleton = bodyMatch[1].trim();
  const indexHtml = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Plinth</title>
</head>
<body>
${htmlSkeleton}
  <script type="module" src="/src/main.js"></script>
</body>
</html>`;
  fs.writeFileSync('index.html', indexHtml);
  console.log('Generated index.html');
}

// Update main.js
const mainJs = `import './style.css';
import './cad_monolith.js';
`;
fs.writeFileSync('src/main.js', mainJs);
console.log('Updated src/main.js');
