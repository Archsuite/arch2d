import { DXFHandler } from './src/io/DXFHandler.js';
const entities = [
  { type: 'LINE', p1: {x:0, y:0}, p2: {x:100, y:100}, layer: '0', color: '#ffffff' },
  { type: 'POLYLINE', points: [{x:0,y:0}, {x:50,y:50}], closed: false, layer: '0', color: '#ffffff' },
  { type: 'CIRCLE', center: {x:10,y:10}, radius: 5, layer: '0', color: '#ffffff' },
  { type: 'TEXT', position: {x:20,y:20}, text: 'Hello', textHeight: 2.5, layer: '0', color: '#ffffff' },
  { type: 'VIEWPORT', p1: {x:0,y:0}, p2: {x:100,y:100}, viewCenter: {x:50,y:50}, viewScale: 1, space: 'layout1', layer: '0', color: '#ffffff' }
];
const metadata = { layouts: { 'layout1': { name: 'Layout 1' } } };
const layers = new Map();
layers.set('0', { name: '0', color: '#ffffff', frozen: false, locked: false, visible: true, linetype: 'CONTINUOUS' });
const dxf = DXFHandler.write(entities, layers, metadata);
import fs from 'fs';
fs.writeFileSync('test_complex.dxf', dxf);
console.log('Complex DXF generated');
