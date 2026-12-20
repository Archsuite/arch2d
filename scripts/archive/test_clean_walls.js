import { CADApplication } from './src/app/CADApplication.js';
import { jsPDF } from 'jspdf';
import { 
  ParametricWallEntity, 
  ParametricOpeningEntity, 
  DimensionEntity, 
  TextEntity 
} from './src/entities/Geometry.js';
import fs from 'fs';

class Vec2 {
  constructor(x,y) { this.x=x; this.y=y; }
  sub(v) { return new Vec2(this.x - v.x, this.y - v.y); }
  add(v) { return new Vec2(this.x + v.x, this.y + v.y); }
  mul(s) { return new Vec2(this.x * s, this.y * s); }
  len() { return Math.hypot(this.x, this.y); }
  normalize() { const l = this.len(); return new Vec2(this.x/l, this.y/l); }
  dist(v) { return Math.hypot(this.x - v.x, this.y - v.y); }
  dot(v) { return this.x * v.x + this.y * v.y; }
  clone() { return new Vec2(this.x, this.y); }
}
global.Vec2 = Vec2;
Vec2.intersectLines = () => null;

global.window = { addEventListener: () => {}, innerWidth: 1920, innerHeight: 1080 };
global.document = { 
  addEventListener: () => {}, 
  getElementById: (id) => {
    const el = { 
      value: id === 'globalDimFont' ? 'JetBrains Mono, monospace' : (id === 'activeAnnotationPreset' ? 'Standard' : ''), 
      appendChild: () => {}, 
      addEventListener: () => {}, 
      getContext: () => ({ setTransform:()=>{}, clearRect:()=>{}, beginPath:()=>{}, moveTo:()=>{}, lineTo:()=>{}, stroke:()=>{}, fill:()=>{}, save:()=>{}, restore:()=>{}, measureText:()=>({width:10}), arc:()=>{}, ellipse:()=>{}, rect:()=>{} }), 
      width: 1920, 
      height: 1080, 
      style: {}, 
      classList: {add:()=>{}, remove:()=>{}}, 
      getBoundingClientRect: ()=>({width:1920, height:1080}), 
      children:[] 
    };
    return el;
  },
  createElement: () => ({ style: {}, appendChild: () => {} }),
  querySelector: () => null,
  querySelectorAll: () => [],
  body: { appendChild: () => {} }
};
global.localStorage = { getItem: () => null, setItem: () => {} };
global.requestAnimationFrame = () => {};
global.jsPDF = jsPDF;

const app = new CADApplication();
app.appSettings = { 
  wallCenterline: true, 
  linetypeScale: 1.0,
  annotationPresets: {
    'Standard': { font: 'JetBrains Mono, monospace', precision: '0', scale: 1, textHeight: 2.5, terminator: 'dot' }
  }
};
app.layers = new Map();
app.layers.set('0', { color: '#000000', lineweight: 0.35, visible: true, frozen: false });

const wall1 = new ParametricWallEntity(new Vec2(0, 0), new Vec2(6000, 0), 200);
wall1.id = 'w1';
wall1.wallLayers = [
  { name: 'Exterior Plaster', thickness: 25, type: 'finish', color: '#f0f0f0', pattern: 'none' },
  { name: 'Structural Core', thickness: 150, type: 'structural', color: '#ff8800', pattern: 'diagonal' },
  { name: 'Interior Plaster', thickness: 25, type: 'finish', color: '#ffffff', pattern: 'none' }
];

const door = new ParametricOpeningEntity('w1', 'door', 1500, 900);
const window1 = new ParametricOpeningEntity('w1', 'window', 4500, 1200);

app.entities = [wall1, door, window1];

const doc = app.exportNativePDF({ range: 'model', colorMode: 'color', scaleLineWeights: true, globalScaleMode: 'fit' });
if (doc) {
  const buf = Buffer.from(doc.output('arraybuffer'));
  console.log('SUCCESS! PDF generated cleanly. Size: ' + buf.length + ' bytes');
}
