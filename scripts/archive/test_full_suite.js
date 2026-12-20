import { CADApplication } from './src/app/CADApplication.js';
import { jsPDF } from 'jspdf';
import { 
  ParametricWallEntity, 
  ParametricOpeningEntity, 
  DimensionEntity, 
  LineEntity, 
  RectangleEntity,
  CircleEntity,
  ArcEntity,
  EllipseEntity,
  PolylineEntity,
  TextEntity, 
  HatchEntity,
  LeaderEntity,
  TagEntity,
  ViewportEntity 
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
  getElementById: () => ({ addEventListener: () => {}, getContext: () => ({ setTransform:()=>{}, clearRect:()=>{}, beginPath:()=>{}, moveTo:()=>{}, lineTo:()=>{}, stroke:()=>{}, fill:()=>{}, save:()=>{}, restore:()=>{}, measureText:()=>({width:10}), arc:()=>{}, ellipse:()=>{}, rect:()=>{} }), width: 1920, height: 1080, style: {}, classList: {add:()=>{}, remove:()=>{}}, getBoundingClientRect: ()=>({width:1920, height:1080}), appendChild:()=>{}, removeChild:()=>{}, children:[] }),
  createElement: () => ({ style: {} }),
  querySelector: () => null,
  querySelectorAll: () => [],
  body: { appendChild: () => {} }
};
global.localStorage = { getItem: () => null, setItem: () => {} };
global.requestAnimationFrame = () => {};
global.jsPDF = jsPDF;

const app = new CADApplication();
app.layers = new Map();
app.layers.set('0', { color: '#00ffff', lineweight: 0.35, visible: true, frozen: false });
app.layers.set('walls', { color: '#ff0000', lineweight: 0.50, visible: true, frozen: false });
app.layers.set('dims', { color: '#00ff00', lineweight: 0.25, visible: true, frozen: false });

// 1. Line, Rect, Circle, Arc, Ellipse, Polyline
const l = new LineEntity(new Vec2(0,0), new Vec2(5000, 0));
const rect = new RectangleEntity(new Vec2(100, 100), new Vec2(1000, 600));
const circ = new CircleEntity(new Vec2(1500, 300), 200);
const arc = new ArcEntity(new Vec2(2200, 300), 200, 0, Math.PI);
const ell = new EllipseEntity(new Vec2(2800, 300), 300, 150, 0);
const poly = new PolylineEntity([new Vec2(3500, 100), new Vec2(4000, 300), new Vec2(3800, 600)], true);

// 2. Wall, Door, Window
const wall = new ParametricWallEntity(new Vec2(0, 1000), new Vec2(5000, 1000), 200);
wall.id = 'w1';
wall.layer = 'walls';
wall.wallLayers = [
  { name: 'Exterior Plaster', thickness: 20, type: 'finish', color: '#e0e0e0', pattern: 'none' },
  { name: 'Brick Core', thickness: 160, type: 'structural', color: '#ff8800', pattern: 'brick' },
  { name: 'Interior Plaster', thickness: 20, type: 'finish', color: '#ffffff', pattern: 'none' }
];

const door = new ParametricOpeningEntity('w1', 'door', 1500, 900);
const win = new ParametricOpeningEntity('w1', 'window', 3500, 1200);

// 3. Dimensions (aligned & linear vertical with arrow and dot terminators)
const dim1 = new DimensionEntity('aligned', new Vec2(0, 1000), new Vec2(5000, 1000), 300);
dim1.layer = 'dims';
dim1.terminator = 'archtick';

const dim2 = new DimensionEntity('linear', new Vec2(0, 0), new Vec2(0, 1000), -250);
dim2.orientation = 'vertical';
dim2.terminator = 'arrow';

// 4. Hatch, Text, Leader, Tag
const hatch = new HatchEntity([new Vec2(500, 1500), new Vec2(1500, 1500), new Vec2(1500, 2000), new Vec2(500, 2000)], 'crosshatch');
hatch.fillColor = '#3498db';

const text = new TextEntity(new Vec2(2500, 1800), 'MASTER BEDROOM\nArea: 25.0 sqm', 200);
const leader = new LeaderEntity([new Vec2(1500, 1000), new Vec2(2000, 1300)], 'D-01 (900x2100)');
const tag = new TagEntity(new Vec2(3500, 1000), 'W-01');

app.entities = [l, rect, circ, arc, ell, poly, wall, door, win, dim1, dim2, hatch, text, leader, tag];

// Test 1: Color Model Space
console.log('Testing Color Model Space PDF export...');
const docColor = app.exportNativePDF({ range: 'model', colorMode: 'color', scaleLineWeights: true, globalScaleMode: 'fit' });
if (docColor) {
  const buf = Buffer.from(docColor.output('arraybuffer'));
  fs.writeFileSync('D:/myCADapp/test_all_entities_color.pdf', buf);
  console.log('PASS: Color Model PDF generated, size: ' + buf.length + ' bytes');
}

// Test 2: Monochrome Model Space
console.log('Testing Monochrome Model Space PDF export...');
const docMono = app.exportNativePDF({ range: 'model', colorMode: 'monochrome', scaleLineWeights: true, globalScaleMode: 'fit' });
if (docMono) {
  const buf = Buffer.from(docMono.output('arraybuffer'));
  fs.writeFileSync('D:/myCADapp/test_all_entities_mono.pdf', buf);
  console.log('PASS: Monochrome Model PDF generated, size: ' + buf.length + ' bytes');
}

// Test 3: Grayscale Model Space
console.log('Testing Grayscale Model Space PDF export...');
const docGray = app.exportNativePDF({ range: 'model', colorMode: 'grayscale', scaleLineWeights: true, globalScaleMode: 'fit' });
if (docGray) {
  const buf = Buffer.from(docGray.output('arraybuffer'));
  fs.writeFileSync('D:/myCADapp/test_all_entities_gray.pdf', buf);
  console.log('PASS: Grayscale Model PDF generated, size: ' + buf.length + ' bytes');
}

// Test 4: Multi-Page Layout Sheets
console.log('Testing Multi-Page Layout PDF export...');
app.workspaceMode = 'layout';
app.layouts = {
  'layout1': { id: 'layout1', name: 'A3 Plan', paper: { w: 420, h: 297 } },
  'layout2': { id: 'layout2', name: 'A4 Details', paper: { w: 297, h: 210 } }
};
const vp1 = new ViewportEntity(new Vec2(20, 20), new Vec2(400, 277), new Vec2(2500, 1000), 0.05);
vp1.space = 'layout1';
vp1.showTitle = true;
vp1.titleName = 'FIRST FLOOR PLAN';
vp1.titleNumber = 'A101';

const vp2 = new ViewportEntity(new Vec2(20, 20), new Vec2(277, 190), new Vec2(1500, 1000), 0.1);
vp2.space = 'layout2';
vp2.showTitle = true;
vp2.titleName = 'DOOR DETAIL';
vp2.titleNumber = 'D101';

app.entities.push(vp1, vp2);

const docMulti = app.exportNativePDF({ range: 'all', colorMode: 'color', scaleLineWeights: true, globalScaleMode: 'fit' });
if (docMulti) {
  const buf = Buffer.from(docMulti.output('arraybuffer'));
  fs.writeFileSync('D:/myCADapp/test_multipage_layouts.pdf', buf);
  console.log('PASS: Multi-page Layout PDF generated, size: ' + buf.length + ' bytes');
}
