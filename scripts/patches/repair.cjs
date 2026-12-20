const fs = require('fs');
let css = fs.readFileSync('src/style.css', 'utf8');

// Replace hardcoded dark backgrounds with theme variables
css = css.replace(/background:\s*rgba\(24,\s*24,\s*27,\s*0\.95\)/g, 'background: var(--bg-panel)');
css = css.replace(/background:\s*rgba\(9,\s*9,\s*11,\s*0\.9\)/g, 'background: var(--bg-header)');
css = css.replace(/background:\s*rgba\(9,\s*9,\s*11,\s*0\.6\)/g, 'background: var(--bg-panel)');
css = css.replace(/background:\s*rgba\(10,\s*12,\s*16,\s*0\.65\)/g, 'background: var(--bg-header)');
css = css.replace(/background:\s*rgba\(0,\s*0,\s*0,\s*0\.2\)/g, 'background: var(--bg-header)');

fs.writeFileSync('src/style.css', css);
console.log("CSS hardcoded dark backgrounds updated to theme variables.");
