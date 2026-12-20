/**
 * ZyneCAD Landing Page Interactive Canvas Engine
 * Real-time Rayon-style Sciagraphy, Procedural Materials & Dynamic Openings
 */

(function() {
  const canvas = document.getElementById('heroDemoCanvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // Interactive Demo State
  const state = {
    shadows: true,
    shadowAngle: 135, // degrees
    shadowDistance: 24,
    shadowColor: 'rgba(0, 0, 0, 0.42)',
    material: 'terrazzo', // 'terrazzo' | 'herringbone' | 'marble' | 'tile'
    doorType: 'double', // 'single' | 'double' | 'bifold' | 'pocket'
    zoneWashes: true,
    time: 0,
    mouse: { x: -1000, y: -1000, isHover: false }
  };

  // High-DPI Canvas Resizing
  function resizeCanvas() {
    const rect = canvas.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    canvas.width = rect.width * dpr;
    canvas.height = rect.height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  window.addEventListener('resize', resizeCanvas);
  resizeCanvas();

  // Track Mouse on Canvas
  canvas.addEventListener('mousemove', (e) => {
    const rect = canvas.getBoundingClientRect();
    state.mouse.x = e.clientX - rect.left;
    state.mouse.y = e.clientY - rect.top;
    state.mouse.isHover = true;
  });

  canvas.addEventListener('mouseleave', () => {
    state.mouse.isHover = false;
  });

  // Architectural Floor Plan Geometry Definition
  const floorPlan = {
    rooms: [
      {
        name: 'LIVING & DINING',
        area: '38.4 m²',
        color: 'rgba(56, 189, 248, 0.08)',
        poly: [{x: 80, y: 70}, {x: 480, y: 70}, {x: 480, y: 350}, {x: 80, y: 350}]
      },
      {
        name: 'MASTER SUITE',
        area: '24.2 m²',
        color: 'rgba(252, 229, 252, 0.07)',
        poly: [{x: 480, y: 70}, {x: 780, y: 70}, {x: 780, y: 240}, {x: 480, y: 240}]
      },
      {
        name: 'EN-SUITE BATH',
        area: '8.6 m²',
        color: 'rgba(56, 189, 248, 0.05)',
        poly: [{x: 480, y: 240}, {x: 780, y: 240}, {x: 780, y: 350}, {x: 480, y: 350}]
      },
      {
        name: 'OUTDOOR TERRACE',
        area: '18.0 m²',
        color: 'rgba(255, 72, 0, 0.06)',
        poly: [{x: 80, y: 350}, {x: 780, y: 350}, {x: 780, y: 440}, {x: 80, y: 440}]
      }
    ],
    walls: [
      // Outer Perimeter
      {p1: {x: 80, y: 70}, p2: {x: 780, y: 70}, t: 14},
      {p1: {x: 780, y: 70}, p2: {x: 780, y: 440}, t: 14},
      {p1: {x: 780, y: 440}, p2: {x: 80, y: 440}, t: 14},
      {p1: {x: 80, y: 440}, p2: {x: 80, y: 70}, t: 14},
      // Interior Partitions
      {p1: {x: 480, y: 70}, p2: {x: 480, y: 350}, t: 10},
      {p1: {x: 80, y: 350}, p2: {x: 780, y: 350}, t: 12},
      {p1: {x: 480, y: 240}, p2: {x: 780, y: 240}, t: 10}
    ],
    openings: [
      {type: 'door', x: 260, y: 350, w: 90, wallDir: 'H', kind: 'main_terrace'},
      {type: 'door', x: 480, y: 150, w: 70, wallDir: 'V', kind: 'master_entry'},
      {type: 'door', x: 480, y: 290, w: 60, wallDir: 'V', kind: 'bath_entry'},
      {type: 'window', x: 240, y: 70, w: 140, wallDir: 'H', kind: 'living_window'},
      {type: 'window', x: 630, y: 70, w: 100, wallDir: 'H', kind: 'bed_window'},
      {type: 'window', x: 780, y: 295, w: 60, wallDir: 'V', kind: 'bath_window'}
    ],
    furniture: [
      // Living Sectional Sofa
      {type: 'sofa', x: 130, y: 130, w: 140, h: 70},
      {type: 'table', x: 340, y: 180, w: 80, h: 50},
      // Master Bed
      {type: 'bed', x: 550, y: 110, w: 100, h: 100}
    ]
  };

  // Rayon Procedural Floor Patterns
  function drawProceduralMaterial(ctx, rect, matType) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(rect.x, rect.y, rect.w, rect.h);
    ctx.clip();

    if (matType === 'terrazzo') {
      // Venetian Terrazzo with mineral aggregate flecks
      ctx.fillStyle = '#0f0a22';
      ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
      
      const seed = Math.floor(rect.x * 13 + rect.y * 37);
      const fleckCount = Math.floor((rect.w * rect.h) / 380);
      const colors = ['#fce5fc', '#38bdf8', '#ff4800', '#6366f1', '#e2e8f0'];
      
      for (let i = 0; i < fleckCount; i++) {
        const fx = rect.x + ((i * 7919 + seed) % rect.w);
        const fy = rect.y + ((i * 6271 + seed) % rect.h);
        const sz = 1.5 + (i % 3.5);
        const color = colors[i % colors.length];
        
        ctx.fillStyle = color;
        ctx.globalAlpha = 0.22;
        ctx.beginPath();
        ctx.arc(fx, fy, sz, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (matType === 'herringbone') {
      // Architectural Herringbone / Chevron Oak
      ctx.fillStyle = '#0d081f';
      ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
      
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
      ctx.lineWidth = 1;
      const step = 20;
      for (let x = rect.x - rect.h; x < rect.x + rect.w + rect.h; x += step) {
        ctx.beginPath();
        ctx.moveTo(x, rect.y);
        ctx.lineTo(x + rect.h, rect.y + rect.h);
        ctx.stroke();
      }
      for (let x = rect.x + rect.w + rect.h; x >= rect.x - rect.h; x -= step) {
        ctx.beginPath();
        ctx.moveTo(x, rect.y);
        ctx.lineTo(x - rect.h, rect.y + rect.h);
        ctx.stroke();
      }
    } else if (matType === 'marble') {
      // Calacatta Marble with organic sinusoidal veins
      ctx.fillStyle = '#0e0924';
      ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
      
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.12)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let x = rect.x; x <= rect.x + rect.w; x += 10) {
        const y = rect.y + rect.h * 0.4 + Math.sin(x * 0.02) * 25 + Math.cos(x * 0.05) * 10;
        if (x === rect.x) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      ctx.strokeStyle = 'rgba(252, 229, 252, 0.09)';
      ctx.beginPath();
      for (let x = rect.x; x <= rect.x + rect.w; x += 10) {
        const y = rect.y + rect.h * 0.75 + Math.sin(x * 0.03 + 2) * 30;
        if (x === rect.x) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    } else if (matType === 'tile') {
      // Large Format Architectural Grid Tile (600x600)
      ctx.fillStyle = '#0a071c';
      ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
      
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.07)';
      ctx.lineWidth = 1;
      const tileSize = 32;
      for (let x = rect.x; x <= rect.x + rect.w; x += tileSize) {
        ctx.beginPath(); ctx.moveTo(x, rect.y); ctx.lineTo(x, rect.y + rect.h); ctx.stroke();
      }
      for (let y = rect.y; y <= rect.y + rect.h; y += tileSize) {
        ctx.beginPath(); ctx.moveTo(rect.x, y); ctx.lineTo(rect.x + rect.w, y); ctx.stroke();
      }
    }
    ctx.restore();
  }

  // Draw Rayon-Style Sciagraphy (Sun Cast Shadows)
  function drawSciagraphy(ctx, walls, angleDeg, dist) {
    if (!state.shadows) return;
    
    const rad = (angleDeg * Math.PI) / 180;
    const dx = Math.cos(rad) * dist;
    const dy = Math.sin(rad) * dist;

    ctx.save();
    ctx.fillStyle = state.shadowColor;

    walls.forEach(w => {
      ctx.beginPath();
      // Wall segment shadow extrusion
      ctx.moveTo(w.p1.x, w.p1.y);
      ctx.lineTo(w.p2.x, w.p2.y);
      ctx.lineTo(w.p2.x + dx, w.p2.y + dy);
      ctx.lineTo(w.p1.x + dx, w.p1.y + dy);
      ctx.closePath();
      ctx.fill();
    });

    // Furniture Grounding Shadows
    floorPlan.furniture.forEach(f => {
      ctx.fillRect(f.x + dx * 0.5, f.y + dy * 0.5, f.w, f.h);
    });

    ctx.restore();
  }

  // Draw Dynamic Doors in Real-Time
  function drawDynamicDoor(ctx, op, doorType) {
    const x = op.x;
    const y = op.y;
    const w = op.w;
    
    ctx.save();
    ctx.strokeStyle = '#38BDF8';
    ctx.fillStyle = '#FFFFFF';
    ctx.lineWidth = 1.8;

    if (doorType === 'double') {
      // Double Swing / French
      const halfW = w / 2;
      // Jambs
      ctx.strokeRect(x - halfW - 3, y - 6, 6, 12);
      ctx.strokeRect(x + halfW - 3, y - 6, 6, 12);
      
      // Swing Arcs (Dashed)
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.65)';
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.arc(x - halfW, y, halfW, 0, Math.PI / 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(x + halfW, y, halfW, Math.PI / 2, Math.PI);
      ctx.stroke();

      // Open Leaf Panels
      ctx.setLineDash([]);
      ctx.strokeStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.moveTo(x - halfW, y);
      ctx.lineTo(x - halfW, y + halfW);
      ctx.moveTo(x + halfW, y);
      ctx.lineTo(x + halfW, y + halfW);
      ctx.stroke();

    } else if (doorType === 'bifold') {
      // Bi-Fold Accordion
      const segW = w / 2;
      ctx.strokeRect(x - w / 2 - 3, y - 6, 6, 12);
      ctx.strokeRect(x + w / 2 - 3, y - 6, 6, 12);
      
      // Folded V Leaves
      ctx.beginPath();
      ctx.moveTo(x - w / 2, y);
      ctx.lineTo(x - w / 4, y + 25);
      ctx.lineTo(x - w / 2 + 10, y + 40);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(x + w / 2, y);
      ctx.lineTo(x + w / 4, y + 25);
      ctx.lineTo(x + w / 2 - 10, y + 40);
      ctx.stroke();

    } else if (doorType === 'pocket') {
      // In-Wall Pocket Slider
      ctx.strokeRect(x - w / 2 - 3, y - 6, 6, 12);
      ctx.strokeRect(x + w / 2 - 3, y - 6, 6, 12);

      // Cavity & Sliding Panel
      ctx.setLineDash([3, 3]);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.4)';
      ctx.strokeRect(x - w, y - 4, w / 2, 8);

      ctx.setLineDash([]);
      ctx.fillStyle = '#38BDF8';
      ctx.fillRect(x - w / 2 + 10, y - 3, w - 20, 6);

    } else {
      // Standard Single Swing
      ctx.strokeRect(x - w / 2 - 3, y - 6, 6, 12);
      ctx.strokeRect(x + w / 2 - 3, y - 6, 6, 12);
      
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.65)';
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.arc(x - w / 2, y, w, 0, Math.PI / 2);
      ctx.stroke();

      ctx.setLineDash([]);
      ctx.strokeStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.moveTo(x - w / 2, y);
      ctx.lineTo(x - w / 2, y + w);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Draw Windows & Glazing
  function drawWindow(ctx, op) {
    ctx.save();
    ctx.strokeStyle = '#38BDF8';
    ctx.fillStyle = 'rgba(56, 189, 248, 0.15)';
    ctx.lineWidth = 1.5;

    if (op.wallDir === 'H') {
      ctx.fillRect(op.x - op.w / 2, op.y - 6, op.w, 12);
      ctx.strokeRect(op.x - op.w / 2, op.y - 6, op.w, 12);
      // Double Glazing Line
      ctx.strokeStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.moveTo(op.x - op.w / 2, op.y);
      ctx.lineTo(op.x + op.w / 2, op.y);
      ctx.stroke();
    } else {
      ctx.fillRect(op.x - 6, op.y - op.w / 2, 12, op.w);
      ctx.strokeRect(op.x - 6, op.y - op.w / 2, 12, op.w);
      ctx.strokeStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.moveTo(op.x, op.y - op.w / 2);
      ctx.lineTo(op.x, op.y + op.w / 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Main Render Loop (60 FPS)
  function render() {
    state.time += 0.02;
    const w = canvas.width / (window.devicePixelRatio || 1);
    const h = canvas.height / (window.devicePixelRatio || 1);

    ctx.clearRect(0, 0, w, h);

    // Center and scale plan nicely to canvas
    const scale = Math.min((w - 60) / 860, (h - 60) / 510);
    const offsetX = (w - 860 * scale) / 2;
    const offsetY = (h - 510 * scale) / 2;

    ctx.save();
    ctx.translate(offsetX, offsetY);
    ctx.scale(scale, scale);

    // 1. Draw Procedural Room Finishes
    floorPlan.rooms.forEach(r => {
      const minX = Math.min(...r.poly.map(p => p.x));
      const minY = Math.min(...r.poly.map(p => p.y));
      const maxX = Math.max(...r.poly.map(p => p.x));
      const maxY = Math.max(...r.poly.map(p => p.y));
      drawProceduralMaterial(ctx, {x: minX, y: minY, w: maxX - minX, h: maxY - minY}, state.material);
    });

    // 2. Draw Zone Washes & Labels
    if (state.zoneWashes) {
      floorPlan.rooms.forEach(r => {
        ctx.fillStyle = r.color;
        ctx.beginPath();
        r.poly.forEach((p, idx) => {
          if (idx === 0) ctx.moveTo(p.x, p.y);
          else ctx.lineTo(p.x, p.y);
        });
        ctx.closePath();
        ctx.fill();

        // Room Name & Area Tag
        const cx = (r.poly[0].x + r.poly[2].x) / 2;
        const cy = (r.poly[0].y + r.poly[2].y) / 2;

        ctx.save();
        ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
        ctx.font = '600 11.5px Inter, sans-serif';
        ctx.textAlign = 'center';
        ctx.letterSpacing = '0.04em';
        ctx.fillText(r.name, cx, cy - 8);

        ctx.fillStyle = '#38BDF8';
        ctx.font = '500 10.5px JetBrains Mono, monospace';
        ctx.fillText(r.area, cx, cy + 10);
        ctx.restore();
      });
    }

    // 3. Draw Sciagraphy (Solar Cast Shadows)
    drawSciagraphy(ctx, floorPlan.walls, state.shadowAngle, state.shadowDistance);

    // 4. Draw Furniture Outlines
    floorPlan.furniture.forEach(f => {
      ctx.fillStyle = '#161033';
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
      ctx.lineWidth = 1.2;
      ctx.fillRect(f.x, f.y, f.w, f.h);
      ctx.strokeRect(f.x, f.y, f.w, f.h);

      if (f.type === 'sofa') {
        ctx.fillStyle = '#23184d';
        ctx.fillRect(f.x + 8, f.y + 8, f.w - 16, f.h - 16);
      } else if (f.type === 'bed') {
        ctx.fillStyle = '#22194a';
        ctx.fillRect(f.x + 10, f.y + 20, f.w - 20, f.h - 30);
        // Pillows
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
        ctx.strokeRect(f.x + 16, f.y + 8, 30, 16);
        ctx.strokeRect(f.x + f.w - 46, f.y + 8, 30, 16);
      }
    });

    // 5. Draw Walls (Solid Cut & Poche)
    floorPlan.walls.forEach(w => {
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = w.t;
      ctx.lineCap = 'square';
      ctx.beginPath();
      ctx.moveTo(w.p1.x, w.p1.y);
      ctx.lineTo(w.p2.x, w.p2.y);
      ctx.stroke();
    });

    // 6. Draw Openings (Dynamic Doors & Windows)
    floorPlan.openings.forEach(op => {
      if (op.type === 'door') {
        drawDynamicDoor(ctx, op, state.doorType);
      } else if (op.type === 'window') {
        drawWindow(ctx, op);
      }
    });

    // 7. Interactive Floating Reticle if Hovered
    if (state.mouse.isHover) {
      const mx = (state.mouse.x - offsetX) / scale;
      const my = (state.mouse.y - offsetY) / scale;

      ctx.save();
      ctx.strokeStyle = '#FF4800';
      ctx.lineWidth = 1;
      ctx.setLineDash([3, 3]);

      ctx.beginPath();
      ctx.moveTo(mx - 15, my);
      ctx.lineTo(mx + 15, my);
      ctx.moveTo(mx, my - 15);
      ctx.lineTo(mx, my + 15);
      ctx.stroke();

      ctx.setLineDash([]);
      ctx.fillStyle = '#FF4800';
      ctx.font = '500 10px JetBrains Mono, monospace';
      ctx.fillText(`X:${Math.round(mx * 10)} Y:${Math.round(my * 10)}`, mx + 8, my - 8);
      ctx.restore();
    }

    ctx.restore();
    requestAnimationFrame(render);
  }

  requestAnimationFrame(render);

  // Global Interactive Toolbar Handlers
  window.setDemoShadowAngle = function(angle, btn) {
    state.shadowAngle = angle;
    document.querySelectorAll('.shadow-btn').forEach(b => b.classList.remove('active'));
    if (btn) btn.classList.add('active');
  };

  window.toggleDemoShadows = function(btn) {
    state.shadows = !state.shadows;
    if (btn) {
      if (state.shadows) {
        btn.classList.add('active');
        btn.textContent = 'Shadows: ON';
      } else {
        btn.classList.remove('active');
        btn.textContent = 'Shadows: OFF';
      }
    }
  };

  window.setDemoMaterial = function(mat, btn) {
    state.material = mat;
    document.querySelectorAll('.mat-btn').forEach(b => b.classList.remove('active-cyan'));
    if (btn) btn.classList.add('active-cyan');
  };

  window.setDemoDoorType = function(type, btn) {
    state.doorType = type;
    document.querySelectorAll('.door-btn').forEach(b => b.classList.remove('active'));
    if (btn) btn.classList.add('active');
  };

  window.toggleDemoZones = function(btn) {
    state.zoneWashes = !state.zoneWashes;
    if (btn) {
      if (state.zoneWashes) {
        btn.classList.add('active-cyan');
        btn.textContent = 'Zones: ON';
      } else {
        btn.classList.remove('active-cyan');
        btn.textContent = 'Zones: OFF';
      }
    }
  };
})();
