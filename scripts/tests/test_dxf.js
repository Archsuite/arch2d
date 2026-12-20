import { DXFHandler } from './src/io/DXFHandler.js';
const entities = [
  { type: 'LINE', p1: {x:0, y:0}, p2: {x:100, y:100}, layer: '0', color: '#ffffff' }
];
const layers = new Map();
layers.set('0', { name: '0', color: '#ffffff', frozen: false, locked: false, visible: true, linetype: 'CONTINUOUS' });
const dxf = DXFHandler.write(entities, layers, null);
import fs from 'fs';
fs.writeFileSync('test_output.dxf', dxf);
console.log('DXF generated successfully');
