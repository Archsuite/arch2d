const fs = require('fs');
let css = fs.readFileSync('src/style.css', 'utf8');
css = css.replace(/'Inter', sans-serif/g, "'Segoe UI', Tahoma, Arial, Helvetica, sans-serif");
css = css.replace(/font-size: 13px;/g, 'font-size: 11px;');
css = css.replace(/font-size: 12px;/g, 'font-size: 11px;');
fs.writeFileSync('src/style.css', css);
console.log('Typography updated');
