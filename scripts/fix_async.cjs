const fs = require('fs');
let code = fs.readFileSync('src/app/CADApplication.js', 'utf8');

const toMakeAsync = [
  'onDblClick',
  'handlePolygon',
  'handleOffset',
  'handleFillet',
  'handleArray',
  'handleText',
  'handleMText',
  'handleLeader',
  'handleTag',
  'handleChamfer',
];

let count = 0;
for (const name of toMakeAsync) {
  // Match "  name(..." but not "async name(..." and not "await this.name("
  const pattern = new RegExp(`(^|\\n)(  )(${name}\\()`, 'g');
  const before = code;
  code = code.replace(pattern, (m, nl, indent, call) => `${nl}${indent}async ${call}`);
  if (code !== before) {
    count++;
    console.log('Made async:', name);
  } else {
    console.log('Unchanged (may already be async):', name);
  }
}

fs.writeFileSync('src/app/CADApplication.js', code);
console.log('Done. Total changed:', count);
