import { BlockEntity, LineEntity, ArcEntity, CircleEntity, PolylineEntity, WipeoutEntity } from '../entities/Geometry.js';
import { Vec2 } from '../math/Vec2.js';

// =========================================================================
// ARCHITECTURAL DESIGNER PRIMITIVE & CURVED WIPEOUT GENERATOR ENGINE
// =========================================================================

export function createWipeoutRect(x, y, w, h) {
  const pts = [
    new Vec2(x, y),
    new Vec2(x + w, y),
    new Vec2(x + w, y + h),
    new Vec2(x, y + h)
  ];
  return new WipeoutEntity(pts);
}

export function createWipeoutRoundedRect(x, y, w, h, r = 40, steps = 6) {
  r = Math.min(r, Math.min(Math.abs(w), Math.abs(h)) / 2);
  const pts = [];
  
  for (let i = 0; i <= steps; i++) {
    const a = Math.PI + (Math.PI / 2) * (i / steps);
    pts.push(new Vec2(x + r + r * Math.cos(a), y + r + r * Math.sin(a)));
  }
  for (let i = 0; i <= steps; i++) {
    const a = Math.PI * 1.5 + (Math.PI / 2) * (i / steps);
    pts.push(new Vec2(x + w - r + r * Math.cos(a), y + r + r * Math.sin(a)));
  }
  for (let i = 0; i <= steps; i++) {
    const a = 0 + (Math.PI / 2) * (i / steps);
    pts.push(new Vec2(x + w - r + r * Math.cos(a), y + h - r + r * Math.sin(a)));
  }
  for (let i = 0; i <= steps; i++) {
    const a = Math.PI / 2 + (Math.PI / 2) * (i / steps);
    pts.push(new Vec2(x + r + r * Math.cos(a), y + h - r + r * Math.sin(a)));
  }

  return new WipeoutEntity(pts);
}

export function createWipeoutCircle(cx, cy, r, steps = 32) {
  const pts = [];
  for (let i = 0; i < steps; i++) {
    const a = (i * Math.PI * 2) / steps;
    pts.push(new Vec2(cx + Math.cos(a) * r, cy + Math.sin(a) * r));
  }
  return new WipeoutEntity(pts);
}

export function createWipeoutEllipse(cx, cy, rx, ry, rotation = 0, steps = 32) {
  const pts = [];
  const cosR = Math.cos(rotation), sinR = Math.sin(rotation);
  for (let i = 0; i < steps; i++) {
    const a = (i * Math.PI * 2) / steps;
    const px = Math.cos(a) * rx;
    const py = Math.sin(a) * ry;
    const wx = cx + px * cosR - py * sinR;
    const wy = cy + px * sinR + py * cosR;
    pts.push(new Vec2(wx, wy));
  }
  return new WipeoutEntity(pts);
}

export function createWipeoutPoly(pts) {
  return new WipeoutEntity(pts.map(p => Array.isArray(p) ? new Vec2(p[0], p[1]) : new Vec2(p.x, p.y)));
}

export function createPoly(pts, closed = true, stroke = '#f8fafc', fill = 'none', lw = 0.35) {
  const p = new PolylineEntity(pts.map(pt => Array.isArray(pt) ? new Vec2(pt[0], pt[1]) : pt));
  p.closed = closed;
  p.color = stroke;
  p.fillColor = fill;
  p.lineweight = lw;
  return p;
}

export function createRect(x, y, w, h, stroke = '#f8fafc', fill = 'none', lw = 0.35) {
  const pts = [
    [x, y],
    [x + w, y],
    [x + w, y + h],
    [x, y + h]
  ];
  return createPoly(pts, true, stroke, fill, lw);
}

export function createRoundedRect(x, y, w, h, r = 40, stroke = '#f8fafc', fill = 'none', lw = 0.35) {
  r = Math.min(r, Math.min(Math.abs(w), Math.abs(h)) / 2);
  const steps = 6;
  const pts = [];
  
  for (let i = 0; i <= steps; i++) {
    const a = Math.PI + (Math.PI / 2) * (i / steps);
    pts.push([x + r + r * Math.cos(a), y + r + r * Math.sin(a)]);
  }
  for (let i = 0; i <= steps; i++) {
    const a = Math.PI * 1.5 + (Math.PI / 2) * (i / steps);
    pts.push([x + w - r + r * Math.cos(a), y + r + r * Math.sin(a)]);
  }
  for (let i = 0; i <= steps; i++) {
    const a = 0 + (Math.PI / 2) * (i / steps);
    pts.push([x + w - r + r * Math.cos(a), y + h - r + r * Math.sin(a)]);
  }
  for (let i = 0; i <= steps; i++) {
    const a = Math.PI / 2 + (Math.PI / 2) * (i / steps);
    pts.push([x + r + r * Math.cos(a), y + h - r + r * Math.sin(a)]);
  }

  return createPoly(pts, true, stroke, fill, lw);
}

export function createLine(x1, y1, x2, y2, stroke = '#94a3b8', lw = 0.12) {
  const l = new LineEntity(new Vec2(x1, y1), new Vec2(x2, y2));
  l.color = stroke;
  l.lineweight = lw;
  return l;
}

export function createCircle(cx, cy, r, stroke = '#f8fafc', fill = 'none', lw = 0.35) {
  const c = new CircleEntity(new Vec2(cx, cy), r);
  c.color = stroke;
  c.fillColor = fill;
  c.lineweight = lw;
  return c;
}

export function createArc(cx, cy, r, sa, ea, stroke = '#f8fafc', lw = 0.35) {
  const a = new ArcEntity(new Vec2(cx, cy), r, sa, ea);
  a.color = stroke;
  a.lineweight = lw;
  return a;
}

export function createPillow(cx, cy, w = 450, h = 450, angleDeg = 0, stroke = '#cbd5e1', lw = 0.18) {
  const rad = (angleDeg * Math.PI) / 180;
  const cosA = Math.cos(rad), sinA = Math.sin(rad);
  const r = 35;
  const steps = 4;
  const pts = [];

  const rawPts = [];
  const hw = w / 2, hh = h / 2;

  for (let i = 0; i <= steps; i++) {
    const a = Math.PI + (Math.PI / 2) * (i / steps);
    rawPts.push([-hw + r + r * Math.cos(a), -hh + r + r * Math.sin(a)]);
  }
  for (let i = 0; i <= steps; i++) {
    const a = Math.PI * 1.5 + (Math.PI / 2) * (i / steps);
    rawPts.push([hw - r + r * Math.cos(a), -hh + r + r * Math.sin(a)]);
  }
  for (let i = 0; i <= steps; i++) {
    const a = 0 + (Math.PI / 2) * (i / steps);
    rawPts.push([hw - r + r * Math.cos(a), hh - r + r * Math.sin(a)]);
  }
  for (let i = 0; i <= steps; i++) {
    const a = Math.PI / 2 + (Math.PI / 2) * (i / steps);
    rawPts.push([-hw + r + r * Math.cos(a), hh - r + r * Math.sin(a)]);
  }

  for (const p of rawPts) {
    const rx = p[0] * cosA - p[1] * sinA + cx;
    const ry = p[0] * sinA + p[1] * cosA + cy;
    pts.push([rx, ry]);
  }

  const pillowPoly = createPoly(pts, true, stroke, 'none', lw);
  const x1 = (-hw * 0.4) * cosA + cx;
  const y1 = (-hw * 0.4) * sinA + cy;
  const x2 = (hw * 0.4) * cosA + cx;
  const y2 = (hw * 0.4) * sinA + cy;
  const crease = createLine(x1, y1, x2, y2, '#64748b', 0.10);

  return [pillowPoly, crease];
}

// =========================================================================
// DEFAULT ARCHITECTURAL OBJECT LIBRARY GENERATOR
// =========================================================================

function makeBlock(name, entities, width, depth, category, tags = []) {
  const dims = { width, depth };
  const views = { plan: entities, front: entities, side: entities };
  return new BlockEntity(name, entities, new Vec2(0, 0), category, dims, tags, views, [], [], category);
}

export function buildStandardBlocks() {
  const blocks = [];

  // -------------------------------------------------------------
  // 1. BEDS
  // -------------------------------------------------------------
  // King Bed (2000 x 2000)
  blocks.push(makeBlock('King Bed (2000x2000)', [
    createWipeoutRect(-1000, -1000, 2000, 2000),
    createRoundedRect(-1000, -1000, 2000, 2000, 30),
    createRect(-1000, 800, 2000, 200),
    ...createPillow(-500, 550, 600, 380, 0),
    ...createPillow(500, 550, 600, 380, 0),
    createLine(-980, 250, 980, 250)
  ], 2000, 2000, 'Beds', ['bed', 'king', 'bedroom', 'furniture']));

  // Queen Bed (1600 x 2000)
  blocks.push(makeBlock('Queen Bed (1600x2000)', [
    createWipeoutRect(-800, -1000, 1600, 2000),
    createRoundedRect(-800, -1000, 1600, 2000, 30),
    createRect(-800, 800, 1600, 200),
    ...createPillow(-380, 550, 500, 360, 0),
    ...createPillow(380, 550, 500, 360, 0),
    createLine(-780, 250, 780, 250)
  ], 1600, 2000, 'Beds', ['bed', 'queen', 'bedroom', 'furniture']));

  // Single Bed (1000 x 2000)
  blocks.push(makeBlock('Single Bed (1000x2000)', [
    createWipeoutRect(-500, -1000, 1000, 2000),
    createRoundedRect(-500, -1000, 1000, 2000, 30),
    createRect(-500, 800, 1000, 200),
    ...createPillow(0, 550, 600, 360, 0),
    createLine(-480, 250, 480, 250)
  ], 1000, 2000, 'Beds', ['bed', 'single', 'twin', 'bedroom', 'furniture']));

  // Bunk Bed (1000 x 2000)
  blocks.push(makeBlock('Bunk Bed (1000x2000)', [
    createWipeoutRect(-500, -1000, 1000, 2000),
    createRect(-500, -1000, 1000, 2000),
    createRect(-480, 780, 80, 80),
    createRect(400, 780, 80, 80),
    createRect(-480, -980, 80, 80),
    createRect(400, -980, 80, 80),
    createLine(400, -400, 480, -400),
    createLine(400, -200, 480, -200),
    createLine(400, 0, 480, 0),
    createLine(400, 200, 480, 200),
    ...createPillow(0, 600, 550, 320, 0)
  ], 1000, 2000, 'Beds', ['bed', 'bunk', 'twin', 'bedroom']));

  // -------------------------------------------------------------
  // 2. LIVING
  // -------------------------------------------------------------
  // Sofa 3-Seater (2200 x 900)
  blocks.push(makeBlock('Sofa 3-Seater (2200x900)', [
    createWipeoutRoundedRect(-1100, -450, 2200, 900, 40),
    createRoundedRect(-1100, -450, 2200, 900, 40),
    createRoundedRect(-1100, -450, 180, 900, 20),
    createRoundedRect(920, -450, 180, 900, 20),
    createRoundedRect(-920, 230, 1840, 220, 20),
    createLine(-306, -450, -306, 230),
    createLine(306, -450, 306, 230)
  ], 2200, 900, 'Living', ['sofa', 'couch', 'living', 'furniture']));

  // Loveseat 2-Seater (1600 x 900)
  blocks.push(makeBlock('Loveseat 2-Seater (1600x900)', [
    createWipeoutRoundedRect(-800, -450, 1600, 900, 40),
    createRoundedRect(-800, -450, 1600, 900, 40),
    createRoundedRect(-800, -450, 160, 900, 20),
    createRoundedRect(640, -450, 160, 900, 20),
    createRoundedRect(-640, 230, 1280, 220, 20),
    createLine(0, -450, 0, 230)
  ], 1600, 900, 'Living', ['sofa', 'loveseat', 'living', 'furniture']));

  // Armchair Accent (850 x 850)
  blocks.push(makeBlock('Armchair Accent (850x850)', [
    createWipeoutRoundedRect(-425, -425, 850, 850, 40),
    createRoundedRect(-425, -425, 850, 850, 40),
    createRoundedRect(-425, -425, 140, 850, 20),
    createRoundedRect(285, -425, 140, 850, 20),
    createRoundedRect(-285, 225, 570, 200, 20)
  ], 850, 850, 'Living', ['chair', 'armchair', 'living', 'furniture']));

  // Coffee Table Rectangular (1200 x 600)
  blocks.push(makeBlock('Coffee Table Rectangular (1200x600)', [
    createWipeoutRect(-600, -300, 1200, 600),
    createRoundedRect(-600, -300, 1200, 600, 25),
    createRect(-530, -230, 1060, 460)
  ], 1200, 600, 'Living', ['table', 'coffee table', 'living', 'furniture']));

  // TV Media Console (1800 x 450)
  blocks.push(makeBlock('TV Media Console (1800x450)', [
    createWipeoutRect(-900, -225, 1800, 450),
    createRect(-900, -225, 1800, 450),
    createLine(-700, 0, 700, 0),
    createRect(-250, -50, 500, 100),
    createRoundedRect(-450, -150, 900, 60, 10)
  ], 1800, 450, 'Living', ['tv', 'media', 'console', 'living', 'entertainment']));

  // -------------------------------------------------------------
  // 3. DINING
  // -------------------------------------------------------------
  // Modern 8-Person Rectangular Dining Table & Chairs (2400x1000)
  // Tested: 9 wipeouts total (1 table + 8 chairs)
  blocks.push(makeBlock('Modern 8-Person Rectangular Dining Table & Chairs (2400x1000)', [
    createWipeoutRect(-1200, -500, 2400, 1000),
    createWipeoutRect(-700, 520, 450, 450),
    createWipeoutRect(-225, 520, 450, 450),
    createWipeoutRect(250, 520, 450, 450),
    createWipeoutRect(-700, -970, 450, 450),
    createWipeoutRect(-225, -970, 450, 450),
    createWipeoutRect(250, -970, 450, 450),
    createWipeoutRect(-1670, -225, 450, 450),
    createWipeoutRect(1220, -225, 450, 450),
    createRoundedRect(-1200, -500, 2400, 1000, 40),
    createRoundedRect(-700, 520, 450, 450, 20),
    createRoundedRect(-225, 520, 450, 450, 20),
    createRoundedRect(250, 520, 450, 450, 20),
    createRoundedRect(-700, -970, 450, 450, 20),
    createRoundedRect(-225, -970, 450, 450, 20),
    createRoundedRect(250, -970, 450, 450, 20),
    createRoundedRect(-1670, -225, 450, 450, 20),
    createRoundedRect(1220, -225, 450, 450, 20)
  ], 2400, 1000, 'Dining', ['dining', 'table', 'chair', 'furniture']));

  // Dining Table 6-Person (1800 x 900)
  blocks.push(makeBlock('Dining Table 6-Person (1800x900)', [
    createWipeoutRect(-900, -450, 1800, 900),
    createWipeoutRect(-500, 470, 440, 420),
    createWipeoutRect(60, 470, 440, 420),
    createWipeoutRect(-500, -890, 440, 420),
    createWipeoutRect(60, -890, 440, 420),
    createWipeoutRect(-1340, -210, 420, 420),
    createWipeoutRect(920, -210, 420, 420),
    createRoundedRect(-900, -450, 1800, 900, 30),
    createRoundedRect(-500, 470, 440, 420, 15),
    createRoundedRect(60, 470, 440, 420, 15),
    createRoundedRect(-500, -890, 440, 420, 15),
    createRoundedRect(60, -890, 440, 420, 15),
    createRoundedRect(-1340, -210, 420, 420, 15),
    createRoundedRect(920, -210, 420, 420, 15)
  ], 1800, 900, 'Dining', ['dining', 'table', 'chair', 'furniture']));

  // Round Dining Table 4-Person (D1200)
  blocks.push(makeBlock('Round Dining Table 4-Person (D1200)', [
    createWipeoutCircle(0, 0, 600, 24),
    createWipeoutRect(-210, 620, 420, 400),
    createWipeoutRect(-210, -1020, 420, 400),
    createWipeoutRect(-1020, -210, 400, 420),
    createWipeoutRect(620, -210, 400, 420),
    createCircle(0, 0, 600),
    createRoundedRect(-210, 620, 420, 400, 20),
    createRoundedRect(-210, -1020, 420, 400, 20),
    createRoundedRect(-1020, -210, 400, 420, 20),
    createRoundedRect(620, -210, 400, 420, 20)
  ], 1200, 1200, 'Dining', ['dining', 'table', 'round', 'chair', 'furniture']));

  // -------------------------------------------------------------
  // 4. KITCHEN
  // -------------------------------------------------------------
  // Kitchen Sink Double Bowl (860 x 500)
  blocks.push(makeBlock('Kitchen Sink Double Bowl (860x500)', [
    createWipeoutRect(-430, -250, 860, 500),
    createRoundedRect(-430, -250, 860, 500, 20),
    createRoundedRect(-390, -210, 360, 420, 25),
    createRoundedRect(30, -210, 360, 420, 25),
    createCircle(-210, 0, 45),
    createCircle(210, 0, 45),
    createArc(0, 160, 50, 0, Math.PI),
    createCircle(0, 160, 25)
  ], 860, 500, 'Kitchen', ['sink', 'kitchen', 'plumbing', 'fixture']));

  // Kitchen Sink Single Bowl (550 x 450)
  blocks.push(makeBlock('Kitchen Sink Single Bowl (550x450)', [
    createWipeoutRect(-275, -225, 550, 450),
    createRoundedRect(-275, -225, 550, 450, 20),
    createRoundedRect(-235, -185, 470, 370, 25),
    createCircle(0, 0, 45),
    createArc(0, 140, 40, 0, Math.PI),
    createCircle(0, 140, 20)
  ], 550, 450, 'Kitchen', ['sink', 'kitchen', 'plumbing', 'fixture']));

  // Gas Cooktop 4-Burner (600 x 520)
  blocks.push(makeBlock('Gas Cooktop 4-Burner (600x520)', [
    createWipeoutRect(-300, -260, 600, 520),
    createRoundedRect(-300, -260, 600, 520, 15),
    createCircle(-150, 100, 65),
    createCircle(150, 100, 65),
    createCircle(-150, -80, 55),
    createCircle(150, -80, 75),
    createLine(-150, 20, -150, 180),
    createLine(-230, 100, -70, 100),
    createLine(150, 20, 150, 180),
    createLine(70, 100, 230, 100),
    createCircle(-180, -210, 15),
    createCircle(-60, -210, 15),
    createCircle(60, -210, 15),
    createCircle(180, -210, 15)
  ], 600, 520, 'Kitchen', ['cooktop', 'stove', 'gas', 'kitchen', 'appliance']));

  // Refrigerator French Door (900 x 750)
  blocks.push(makeBlock('Refrigerator French Door (900x750)', [
    createWipeoutRect(-450, -375, 900, 750),
    createRoundedRect(-450, -375, 900, 750, 15),
    createLine(0, -150, 0, 375),
    createLine(-30, 50, -30, 250),
    createLine(30, 50, 30, 250),
    createLine(-440, -150, 440, -150),
    createLine(-200, -220, 200, -220)
  ], 900, 750, 'Kitchen', ['fridge', 'refrigerator', 'kitchen', 'appliance']));

  // Built-in Range / Stove (760 x 650)
  blocks.push(makeBlock('Built-in Range / Stove (760x650)', [
    createWipeoutRect(-380, -325, 760, 650),
    createRect(-380, -325, 760, 650),
    createRect(-380, 260, 760, 65),
    createCircle(-180, 100, 70),
    createCircle(180, 100, 70),
    createCircle(-180, -100, 60),
    createCircle(180, -100, 80),
    createLine(-250, -300, 250, -300)
  ], 760, 650, 'Kitchen', ['range', 'stove', 'oven', 'kitchen', 'appliance']));

  // -------------------------------------------------------------
  // 5. BATHROOM
  // -------------------------------------------------------------
  // Modern Floor-Mounted Toilet Suite (400x700)
  // Tested: 2 wipeouts (tank and bowl)
  blocks.push(makeBlock('Modern Floor-Mounted Toilet Suite (400x700)', [
    createWipeoutRect(-200, 150, 400, 200),
    createWipeoutCircle(0, 0, 180),
    createRoundedRect(-200, 150, 400, 200, 15),
    createCircle(0, 0, 180),
    createCircle(0, 0, 140),
    createCircle(-20, 250, 14),
    createCircle(20, 250, 14)
  ], 400, 700, 'Bathroom', ['toilet', 'wc', 'water closet', 'bathroom', 'sanitary']));

  // Water_Closet_Standard_380x680
  // Tested: 2 wipeouts (tank and bowl)
  blocks.push(makeBlock('Water_Closet_Standard_380x680', [
    createWipeoutRect(-190, 140, 380, 200),
    createWipeoutCircle(0, 0, 170),
    createRect(-190, 140, 380, 200),
    createCircle(0, 0, 170),
    createCircle(0, 0, 130),
    createLine(150, 240, 180, 240)
  ], 380, 680, 'Bathroom', ['toilet', 'wc', 'water closet', 'bathroom']));

  // Designer_Toilet_Toto_Neorest_Smart_390x690
  // Tested: 1 wipeout, points > 4
  blocks.push(makeBlock('Designer_Toilet_Toto_Neorest_Smart_390x690', [
    createWipeoutRoundedRect(-195, -345, 390, 690, 80, 8),
    createRoundedRect(-195, -345, 390, 690, 80),
    createRoundedRect(-165, -315, 330, 630, 65),
    createCircle(0, -60, 120)
  ], 390, 690, 'Bathroom', ['toilet', 'toto', 'neorest', 'smart toilet', 'bathroom']));

  // Bathtub_Freestanding_Oval_1700x750
  // Tested: 1 oval wipeout, points > 4
  blocks.push(makeBlock('Bathtub_Freestanding_Oval_1700x750', [
    createWipeoutEllipse(0, 0, 850, 375, 0, 32),
    createRoundedRect(-850, -375, 1700, 750, 375),
    createRoundedRect(-770, -295, 1540, 590, 295),
    createCircle(0, 0, 45)
  ], 1700, 750, 'Bathroom', ['bathtub', 'tub', 'freestanding', 'bathroom', 'sanitary']));

  // Shower_NeoAngle_Corner_900x900
  // Tested: 1 wipeout with exactly 5 points
  blocks.push(makeBlock('Shower_NeoAngle_Corner_900x900', [
    createWipeoutPoly([[0, 0], [900, 0], [900, 450], [450, 900], [0, 900]]),
    createPoly([[0, 0], [900, 0], [900, 450], [450, 900], [0, 900]], true),
    createPoly([[50, 50], [850, 50], [850, 430], [430, 850], [50, 850]], true),
    createCircle(300, 300, 45),
    createLine(850, 430, 430, 850)
  ], 900, 900, 'Bathroom', ['shower', 'neoangle', 'corner', 'bathroom', 'sanitary']));

  // Bathroom Vanity Single Sink (900 x 550)
  blocks.push(makeBlock('Bathroom Vanity Single Sink (900x550)', [
    createWipeoutRect(-450, -275, 900, 550),
    createRect(-450, -275, 900, 550),
    createRoundedRect(-220, -160, 440, 320, 120),
    createCircle(0, 0, 35),
    createArc(0, 120, 35, 0, Math.PI),
    createCircle(0, 120, 18)
  ], 900, 550, 'Bathroom', ['vanity', 'sink', 'lavatory', 'bathroom', 'fixture']));

  // Bathroom Vanity Double Sink (1500 x 550)
  blocks.push(makeBlock('Bathroom Vanity Double Sink (1500x550)', [
    createWipeoutRect(-750, -275, 1500, 550),
    createRect(-750, -275, 1500, 550),
    createRoundedRect(-570, -160, 380, 320, 120),
    createRoundedRect(190, -160, 380, 320, 120),
    createCircle(-380, 0, 35),
    createCircle(380, 0, 35),
    createArc(-380, 120, 35, 0, Math.PI),
    createArc(380, 120, 35, 0, Math.PI)
  ], 1500, 550, 'Bathroom', ['vanity', 'double sink', 'lavatory', 'bathroom']));

  // -------------------------------------------------------------
  // 6. DOORS
  // -------------------------------------------------------------
  // Single Swing Door 900mm
  blocks.push(makeBlock('Single Swing Door 900mm', [
    createWipeoutRect(0, 0, 900, 900),
    createRect(0, 0, 50, 150),
    createRect(850, 0, 50, 150),
    createRect(50, 50, 40, 800),
    createArc(50, 50, 800, 0, Math.PI / 2)
  ], 900, 900, 'Doors', ['door', 'single door', 'swing door', 'architecture']));

  // Double Swing Door 1800mm
  blocks.push(makeBlock('Double Swing Door 1800mm', [
    createWipeoutRect(0, 0, 1800, 900),
    createRect(0, 0, 50, 150),
    createRect(1750, 0, 50, 150),
    createRect(50, 50, 40, 850),
    createRect(1710, 50, 40, 850),
    createArc(50, 50, 850, 0, Math.PI / 2),
    createArc(1750, 50, 850, Math.PI / 2, Math.PI)
  ], 1800, 900, 'Doors', ['door', 'double door', 'french door', 'architecture']));

  // Sliding Glass Door 1800x150
  blocks.push(makeBlock('Sliding Glass Door 1800x150', [
    createWipeoutRect(0, 0, 1800, 150),
    createRect(0, 0, 1800, 150),
    createRect(20, 20, 920, 50),
    createRect(860, 80, 920, 50),
    createLine(400, 45, 520, 45),
    createLine(1400, 105, 1280, 105)
  ], 1800, 150, 'Doors', ['door', 'sliding door', 'patio door', 'architecture']));

  // -------------------------------------------------------------
  // 7. WINDOWS
  // -------------------------------------------------------------
  // Sliding Window 1200x150
  blocks.push(makeBlock('Sliding Window 1200x150', [
    createWipeoutRect(0, 0, 1200, 150),
    createRect(0, 0, 1200, 150),
    createRect(20, 25, 600, 45),
    createRect(580, 80, 600, 45),
    createLine(0, 75, 1200, 75)
  ], 1200, 150, 'Windows', ['window', 'sliding window', 'glazing', 'architecture']));

  // Picture Window 1500x150
  blocks.push(makeBlock('Picture Window 1500x150', [
    createWipeoutRect(0, 0, 1500, 150),
    createRect(0, 0, 1500, 150),
    createLine(20, 75, 1480, 75),
    createLine(-30, 0, 1530, 0)
  ], 1500, 150, 'Windows', ['window', 'picture window', 'fixed window', 'architecture']));

  // -------------------------------------------------------------
  // 8. ELECTRICAL
  // -------------------------------------------------------------
  // Duplex Wall Outlet (Receptacle)
  blocks.push(makeBlock('Duplex Wall Outlet (Receptacle)', [
    createWipeoutCircle(0, 0, 150),
    createCircle(0, 0, 150),
    createLine(-80, -50, 80, -50),
    createLine(-80, 50, 80, 50),
    createLine(0, 150, 0, 220)
  ], 300, 300, 'Electrical', ['outlet', 'receptacle', 'power', 'electrical']));

  // Single Pole Switch (S)
  blocks.push(makeBlock('Single Pole Switch (S)', [
    createWipeoutCircle(0, 0, 120),
    createCircle(0, 0, 120),
    createLine(0, 0, 100, 100),
    createLine(100, 100, 140, 60)
  ], 240, 240, 'Electrical', ['switch', 'lighting', 'electrical']));

  // Ceiling Downlight (Pot Light)
  blocks.push(makeBlock('Ceiling Downlight (Pot Light)', [
    createWipeoutCircle(0, 0, 150),
    createCircle(0, 0, 150),
    createCircle(0, 0, 80),
    createLine(-150, 0, 150, 0),
    createLine(0, -150, 0, 150)
  ], 300, 300, 'Electrical', ['light', 'downlight', 'pot light', 'ceiling', 'electrical']));

  // Ceiling Fan (1200mm)
  blocks.push(makeBlock('Ceiling Fan (1200mm)', [
    createCircle(0, 0, 120),
    createRoundedRect(-40, 120, 80, 480, 15),
    createRoundedRect(-40, -600, 80, 480, 15),
    createRoundedRect(120, -40, 480, 80, 15),
    createRoundedRect(-600, -40, 480, 80, 15)
  ], 1200, 1200, 'Electrical', ['fan', 'ceiling fan', 'ventilation', 'electrical']));

  // Electrical Panel Board (600x200)
  blocks.push(makeBlock('Electrical Panel Board (600x200)', [
    createWipeoutRect(-300, -100, 600, 200),
    createRect(-300, -100, 600, 200),
    createLine(-300, -100, 300, 100)
  ], 600, 200, 'Electrical', ['panel', 'distribution panel', 'breaker', 'electrical']));

  // -------------------------------------------------------------
  // 9. PLUMBING
  // -------------------------------------------------------------
  // Floor Drain (150x150)
  blocks.push(makeBlock('Floor Drain (150x150)', [
    createWipeoutRect(-75, -75, 150, 150),
    createRect(-75, -75, 150, 150),
    createCircle(0, 0, 55),
    createLine(-50, -50, 50, 50),
    createLine(-50, 50, 50, -50)
  ], 150, 150, 'Plumbing', ['drain', 'floor drain', 'plumbing', 'drainage']));

  // Water Heater Tank (600x600)
  blocks.push(makeBlock('Water Heater Tank (600x600)', [
    createWipeoutCircle(0, 0, 300),
    createCircle(0, 0, 300),
    createLine(-250, 0, 250, 0),
    createLine(0, -250, 0, 250)
  ], 600, 600, 'Plumbing', ['water heater', 'tank', 'boiler', 'plumbing', 'mep']));

  // Hose Bibb / Garden Spigot
  blocks.push(makeBlock('Hose Bibb Exterior Spigot', [
    createRect(-80, -20, 160, 40),
    createRect(-25, 20, 50, 100),
    createLine(-70, 70, 70, 70)
  ], 200, 200, 'Plumbing', ['spigot', 'hose bibb', 'tap', 'faucet', 'plumbing']));

  // Water Meter (400x250)
  blocks.push(makeBlock('Water Meter (400x250)', [
    createWipeoutRect(-200, -125, 400, 250),
    createRect(-200, -125, 400, 250),
    createCircle(0, 0, 70),
    createLine(-250, 0, -200, 0),
    createLine(200, 0, 250, 0)
  ], 400, 250, 'Plumbing', ['water meter', 'meter', 'plumbing', 'utility']));

  // -------------------------------------------------------------
  // 10. VEHICLES
  // -------------------------------------------------------------
  // Sedan Car (4800 x 1850)
  blocks.push(makeBlock('Sedan Car (4800x1850)', [
    createWipeoutRoundedRect(-925, -2400, 1850, 4800, 300, 8),
    createRoundedRect(-925, -2400, 1850, 4800, 300),
    createArc(0, 300, 800, Math.PI * 0.25, Math.PI * 0.75),
    createArc(0, -900, 800, Math.PI * 1.25, Math.PI * 1.75),
    createLine(-750, 1400, 750, 1400),
    createLine(-750, -1700, 750, -1700),
    createRect(-1020, 500, 95, 180),
    createRect(925, 500, 95, 180)
  ], 1850, 4800, 'Vehicles', ['car', 'sedan', 'vehicle', 'parking', 'garage']));

  // SUV / 4x4 (4900 x 1950)
  blocks.push(makeBlock('SUV / 4x4 (4900x1950)', [
    createWipeoutRoundedRect(-975, -2450, 1950, 4900, 250, 8),
    createRoundedRect(-975, -2450, 1950, 4900, 250),
    createLine(-750, -1200, -750, 800),
    createLine(750, -1200, 750, 800),
    createLine(-750, 700, 750, 700),
    createLine(-750, -1900, 750, -1900),
    createRect(-1080, 600, 105, 200),
    createRect(975, 600, 105, 200)
  ], 1950, 4900, 'Vehicles', ['suv', 'truck', '4x4', 'vehicle', 'parking']));

  // Motorcycle (2100 x 800)
  blocks.push(makeBlock('Motorcycle (2100x800)', [
    createRoundedRect(-50, 550, 100, 500, 40),
    createRoundedRect(-60, -950, 120, 550, 40),
    createRoundedRect(-140, -200, 280, 550, 80),
    createRoundedRect(-120, -650, 240, 450, 50),
    createLine(-380, 550, 380, 550)
  ], 800, 2100, 'Vehicles', ['motorcycle', 'bike', 'scooter', 'vehicle']));

  // Bicycle (1800 x 600)
  blocks.push(makeBlock('Bicycle (1800x600)', [
    createRoundedRect(-30, 450, 60, 500, 25),
    createRoundedRect(-30, -850, 60, 500, 25),
    createLine(0, 450, 0, -350),
    createLine(-250, 450, 250, 450),
    createLine(-150, -200, 150, -200),
    createRoundedRect(-80, -420, 160, 220, 35)
  ], 600, 1800, 'Vehicles', ['bicycle', 'bike', 'cycle', 'vehicle']));

  // -------------------------------------------------------------
  // 11. LANDSCAPE
  // -------------------------------------------------------------
  // Canopy Tree Deciduous (D3000)
  blocks.push(makeBlock('Canopy Tree Deciduous (D3000)', [
    createWipeoutCircle(0, 0, 1500, 32),
    createCircle(0, 0, 1500),
    createCircle(0, 0, 150),
    createLine(0, 150, 0, 1400),
    createLine(0, -150, 0, -1400),
    createLine(150, 0, 1400, 0),
    createLine(-150, 0, -1400, 0),
    createLine(106, 106, 990, 990),
    createLine(-106, -106, -990, -990),
    createLine(-106, 106, -990, 990),
    createLine(106, -106, 990, -990)
  ], 3000, 3000, 'Landscape', ['tree', 'canopy tree', 'landscape', 'plant', 'garden']));

  // Palm Tree (D2500)
  blocks.push(makeBlock('Palm Tree (D2500)', [
    createWipeoutCircle(0, 0, 1250, 32),
    createCircle(0, 0, 180),
    createLine(0, 0, 1100, 0),
    createLine(0, 0, -1100, 0),
    createLine(0, 0, 550, 950),
    createLine(0, 0, -550, 950),
    createLine(0, 0, 550, -950),
    createLine(0, 0, -550, -950)
  ], 2500, 2500, 'Landscape', ['palm', 'palm tree', 'landscape', 'tropical', 'plant']));

  // Garden Shrub / Bush (D1200)
  blocks.push(makeBlock('Garden Shrub / Bush (D1200)', [
    createWipeoutCircle(0, 0, 600, 24),
    createCircle(0, 0, 600),
    createCircle(0, 0, 380),
    createCircle(0, 0, 90)
  ], 1200, 1200, 'Landscape', ['shrub', 'bush', 'hedge', 'landscape', 'garden']));

  // Outdoor Patio Table & 4 Chairs (1500x1500)
  blocks.push(makeBlock('Outdoor Patio Table & 4 Chairs (1500x1500)', [
    createWipeoutCircle(0, 0, 450, 24),
    createWipeoutRect(-200, 470, 400, 380),
    createWipeoutRect(-200, -850, 400, 380),
    createWipeoutRect(-850, -200, 380, 400),
    createWipeoutRect(470, -200, 380, 400),
    createCircle(0, 0, 450),
    createCircle(0, 0, 35),
    createRoundedRect(-200, 470, 400, 380, 20),
    createRoundedRect(-200, -850, 400, 380, 20),
    createRoundedRect(-850, -200, 380, 400, 20),
    createRoundedRect(470, -200, 380, 400, 20)
  ], 1500, 1500, 'Landscape', ['patio', 'outdoor table', 'landscape', 'furniture', 'garden']));

  return blocks;
}

export const DefaultLibrary = {
  blocks: [],
  
  init() {
    this.blocks = buildStandardBlocks();
    return this.blocks;
  }
};

DefaultLibrary.init();
if (typeof window !== 'undefined') {
  window.DefaultLibrary = DefaultLibrary;
}
