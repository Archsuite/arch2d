const fs = require('fs');

const currentLines = fs.readFileSync('D:\\myCADapp\\src\\entities\\Geometry.js', 'utf8').split('\n');
const backupLines = fs.readFileSync('D:\\myCADapp_backup\\src\\entities\\Geometry.js', 'utf8').split('\n');

const currentLineIndex = currentLines.findIndex(l => l.includes('export class LineEntity extends Entity {'));
const currentDimIndex = currentLines.findIndex(l => l.includes('// ---- Dimension Entity ----'));

const backupLineIndex = backupLines.findIndex(l => l.includes('export class LineEntity extends Entity {'));
const backupDimIndex = backupLines.findIndex(l => l.includes('// ---- Dimension Entity ----'));

console.log(`Current LineEntity: ${currentLineIndex}, Dim: ${currentDimIndex}`);
console.log(`Backup LineEntity: ${backupLineIndex}, Dim: ${backupDimIndex}`);

if (currentLineIndex > -1 && currentDimIndex > -1 && backupLineIndex > -1 && backupDimIndex > -1) {
  const goodCode = backupLines.slice(backupLineIndex, backupDimIndex);
  
  const newLines = [
    ...currentLines.slice(0, currentLineIndex),
    ...goodCode,
    ...currentLines.slice(currentDimIndex)
  ];
  
  fs.writeFileSync('D:\\myCADapp\\src\\entities\\Geometry.js', newLines.join('\n'));
  console.log('Restored missing classes!');
} else {
  console.error('Could not find indices!');
}
