const fs = require('fs');
let c = fs.readFileSync('src/systems/UIManager.js', 'utf8');

c = c.replace(/this\.\)/g, 'this.value)');
c = c.replace(/this\.==='custom'/g, "this.value==='custom'");
c = c.replace(/this\.\/100/g, 'this.value/100');
c = c.replace(/this\.\+'/g, "this.value+'");

c = c.replace(/app\.changeEntityProp\('hideOutline',this\.value\)/g, "app.changeEntityProp('hideOutline',this.checked)");
c = c.replace(/app\.changeEntityProp\('showTitle',this\.value\)/g, "app.changeEntityProp('showTitle',this.checked)");

fs.writeFileSync('src/systems/UIManager.js', c);
