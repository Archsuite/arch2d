const fs = require('fs');
let code = fs.readFileSync('D:\\myCADapp\\src\\entities\\Geometry.js', 'utf8');

// Fix WallEntity dash
const wallDashRegex = /const dash = 25 \* tf\.scale;\s*const gap = 5 \* tf\.scale;\s*const dot = 3 \* tf\.scale;\s*ctx\.setLineDash\(\[dash, gap, dot, gap\]\);/g;
const wallDashReplacement = `const ltScale = window.app?.appSettings?.linetypeScale || 1.0;
        const dash = 25 * ltScale * tf.scale;
        const gap = 5 * ltScale * tf.scale;
        const dot = 3 * ltScale * tf.scale;
        ctx.setLineDash([dash, gap, dot, gap]);`;

code = code.replace(wallDashRegex, wallDashReplacement);

// Fix ParametricOpeningEntity dash
const doorDashRegex = /ctx\.setLineDash\(\[5 \* tf\.scale, 5 \* tf\.scale\]\);/g;
const doorDashReplacement = `const ltScale = window.app?.appSettings?.linetypeScale || 1.0;
        ctx.setLineDash([10 * ltScale * tf.scale, 10 * ltScale * tf.scale]);`;

code = code.replace(doorDashRegex, doorDashReplacement);

fs.writeFileSync('D:\\myCADapp\\src\\entities\\Geometry.js', code);
console.log('Geometry.js LTSCALE updated!');
