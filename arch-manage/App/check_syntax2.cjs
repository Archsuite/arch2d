const fs = require('fs');
const html = fs.readFileSync('index.html', 'utf-8');
const scriptMatch = html.match(/<script>([\s\S]*?)<\/script>/g);
if (scriptMatch) {
  const scriptContent = scriptMatch[scriptMatch.length - 1].replace(/<\/?script>/g, '');
  fs.writeFileSync('temp2.js', scriptContent);
}
