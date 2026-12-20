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

const dim1 = new DimensionEntity('linear', new Vec2(0, 0), new Vec2(1500, 0), 300);
dim1.orientation = 'horizontal';
const dim2 = new DimensionEntity('linear', new Vec2(1500, 0), new Vec2(4500, 0), 300);
dim2.orientation = 'horizontal';
const dim3 = new DimensionEntity('linear', new Vec2(4500, 0), new Vec2(6000, 0), 300);
dim3.orientation = 'horizontal';

const text1 = new TextEntity(new Vec2(1000, 1500), 'FOYER', 250);
const text2 = new TextEntity(new Vec2(3500, 1500), 'BEDROOM 1', 250);

app.entities = [wall1, door, window1, dim1, dim2, dim3, text1, text2];

const doc = app.exportNativePDF({ range: 'model', colorMode: 'color', scaleLineWeights: true, globalScaleMode: 'fit' });
if (doc) {
  const buf = Buffer.from(doc.output('arraybuffer'));
  fs.writeFileSync('D:/myCADapp/test_opening_cuts.pdf', buf);
  const pdfStr = buf.toString('utf8');
  console.log('SUCCESS! PDF generated. Size: ' + buf.length + ' bytes');
  console.log('Courier (monospace) font used in PDF:', pdfStr.includes('Courier') || pdfStr.includes('/F3') || pdfStr.includes('/Courier'));
  console.log('Contains BEDROOM 1:', pdfStr.includes('BEDROOM 1'));
}
