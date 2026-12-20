const fs = require('fs');
let code = fs.readFileSync('src/app/CADApplication.js', 'utf8');

// Make processCommand async
code = code.replace('  processCommand(cmd) {', '  async processCommand(cmd) {');

fs.writeFileSync('src/app/CADApplication.js', code);
console.log('Done');
