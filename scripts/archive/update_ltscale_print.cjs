const fs = require('fs');
let code = fs.readFileSync('D:\\myCADapp\\src\\app\\CADApplication.js', 'utf8');

const printRegex = /if\(lt === 'dashed'\) dash='stroke-dasharray="8 4"';\s*else if\(lt === 'dotted'\) dash='stroke-dasharray="2 4"';\s*else if\(lt === 'dashdot'\) dash='stroke-dasharray="8 4 2 4"';/g;
const printReplacement = `const ltScale = this.appSettings.linetypeScale || 1.0;
      if(lt === 'dashed') dash=\`stroke-dasharray="\${8*ltScale} \${4*ltScale}"\`;
      else if(lt === 'dotted') dash=\`stroke-dasharray="\${2*ltScale} \${4*ltScale}"\`;
      else if(lt === 'dashdot') dash=\`stroke-dasharray="\${8*ltScale} \${4*ltScale} \${2*ltScale} \${4*ltScale}"\`;`;

if (code.match(printRegex)) {
  code = code.replace(printRegex, printReplacement);
  fs.writeFileSync('D:\\myCADapp\\src\\app\\CADApplication.js', code);
  console.log('CADApplication.js print SVG LTSCALE fixed!');
} else {
  console.log('Regex not found for print SVG in CADApplication.js');
}
