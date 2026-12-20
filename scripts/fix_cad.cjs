const fs = require('fs');
let code = fs.readFileSync('src/app/CADApplication.js', 'utf8');

const fixes = [
  // dblclick
  ["e=>await this.())", "e=>this.onDblClick(e))"],
  // switch cases
  ["case 'polygon': await this.(); break;",  "case 'polygon': await this.handlePolygon(wp); break;"],
  ["case 'offset': await this.(); break;",   "case 'offset': await this.handleOffset(wp); break;"],
  ["case 'fillet': await this.(); break;",   "case 'fillet': await this.handleFillet(wp); break;"],
  ["case 'array': await this.(); break;",    "case 'array': await this.handleArray(wp); break;"],
  ["case 'text': await this.(); break;",     "case 'text': await this.handleText(wp); break;"],
  ["case 'mtext': await this.(); break;",    "case 'mtext': await this.handleMText(wp); break;"],
  ["case 'leader': await this.(); break;",   "case 'leader': await this.handleLeader(wp); break;"],
  ["case 'tag': await this.(); break;",      "case 'tag': await this.handleTag(wp); break;"],
  ["case 'chamfer': await this.(); break;",  "case 'chamfer': await this.handleChamfer(wp); break;"],
  // onMouseDown must be async because it has 'await this.handleToolClick'
  ["  onMouseDown(e) {",                     "  async onMouseDown(e) {"],
];

let count = 0;
for (const [from, to] of fixes) {
  if (code.includes(from)) {
    code = code.split(from).join(to);
    count++;
    console.log('Fixed:', from.substring(0, 60));
  } else {
    console.log('NOT FOUND:', from.substring(0, 60));
  }
}
fs.writeFileSync('src/app/CADApplication.js', code);
console.log('Total fixes:', count);
