import fs from 'fs';
import path from 'path';
import sharp from 'sharp';

const outputDir = path.resolve('public/textures/floors');
if (!fs.existsSync(outputDir)) {
  fs.mkdirSync(outputDir, { recursive: true });
}

const SIZE = 512;

function seededRandom(seed) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

// 1. Wood Planks Generator
async function generateWoodPlanks({ filename, plankCount = 4, baseColor = [217, 150, 80], darkGrain = [140, 80, 30], seed = 42 }) {
  const rand = seededRandom(seed);
  const buffer = Buffer.alloc(SIZE * SIZE * 4);
  const plankH = SIZE / plankCount;

  for (let y = 0; y < SIZE; y++) {
    const plankIdx = Math.floor(y / plankH);
    const localY = y % plankH;
    const isJoint = (localY <= 1 || localY >= plankH - 2);
    const plankOffset = rand() * 100;
    const toneShift = (Math.sin(plankIdx * 3.7) * 0.15 + (rand() * 0.05));

    for (let x = 0; x < SIZE; x++) {
      const idx = (y * SIZE + x) * 4;
      if (isJoint) {
        // Dark grout/joint line
        buffer[idx] = Math.floor(baseColor[0] * 0.35);
        buffer[idx + 1] = Math.floor(baseColor[1] * 0.35);
        buffer[idx + 2] = Math.floor(baseColor[2] * 0.35);
        buffer[idx + 3] = 255;
        continue;
      }

      // Fine wood grain noise
      const grainX = (x + plankOffset) * 0.08;
      const grainY = y * 0.5;
      const noise = Math.sin(grainX + Math.sin(grainY * 0.1) * 3) * 0.5 + 0.5;
      const microNoise = Math.sin(x * 1.5 + y * 0.1) * 0.1;
      const t = Math.max(0, Math.min(1, noise * 0.6 + microNoise + toneShift));

      const r = Math.floor(baseColor[0] * (1 - t * 0.35) + darkGrain[0] * (t * 0.35));
      const g = Math.floor(baseColor[1] * (1 - t * 0.35) + darkGrain[1] * (t * 0.35));
      const b = Math.floor(baseColor[2] * (1 - t * 0.35) + darkGrain[2] * (t * 0.35));

      buffer[idx] = Math.min(255, Math.max(0, r));
      buffer[idx + 1] = Math.min(255, Math.max(0, g));
      buffer[idx + 2] = Math.min(255, Math.max(0, b));
      buffer[idx + 3] = 255;
    }
  }

  await sharp(buffer, { raw: { width: SIZE, height: SIZE, channels: 4 } }).png().toFile(path.join(outputDir, filename));
}

// 2. Parquet Chevron / Herringbone Generator
async function generateChevronParquet({ filename, baseColor = [190, 130, 70], darkGrain = [110, 65, 25], seed = 88 }) {
  const buffer = Buffer.alloc(SIZE * SIZE * 4);
  const period = 64;

  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const idx = (y * SIZE + x) * 4;
      const blockX = Math.floor(x / period);
      const isRight = blockX % 2 === 0;
      const localX = x % period;
      const diag = isRight ? (localX - y) : (period - localX - y);
      const chevronRow = Math.floor(diag / 24);
      const modDiag = ((diag % 24) + 24) % 24;
      const isJoint = (localX === 0 || modDiag <= 1);

      if (isJoint) {
        buffer[idx] = Math.floor(baseColor[0] * 0.3);
        buffer[idx + 1] = Math.floor(baseColor[1] * 0.3);
        buffer[idx + 2] = Math.floor(baseColor[2] * 0.3);
        buffer[idx + 3] = 255;
        continue;
      }

      const tone = (Math.sin(chevronRow * 2.3 + blockX * 1.7) * 0.15);
      const grain = Math.sin((isRight ? (x + y) : (x - y)) * 0.4) * 0.12;
      const t = Math.max(0, Math.min(1, 0.5 + tone + grain));

      buffer[idx] = Math.floor(baseColor[0] * (1 - t * 0.3) + darkGrain[0] * (t * 0.3));
      buffer[idx + 1] = Math.floor(baseColor[1] * (1 - t * 0.3) + darkGrain[1] * (t * 0.3));
      buffer[idx + 2] = Math.floor(baseColor[2] * (1 - t * 0.3) + darkGrain[2] * (t * 0.3));
      buffer[idx + 3] = 255;
    }
  }

  await sharp(buffer, { raw: { width: SIZE, height: SIZE, channels: 4 } }).png().toFile(path.join(outputDir, filename));
}

// 3. Marble Generator
async function generateMarble({ filename, baseColor = [245, 245, 248], veinColor = [130, 135, 145], veinScale = 0.02, seed = 55 }) {
  const buffer = Buffer.alloc(SIZE * SIZE * 4);
  const rand = seededRandom(seed);

  // Pre-generate turbulent control points
  const p1 = rand() * 10, p2 = rand() * 10;

  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const idx = (y * SIZE + x) * 4;
      const nx = x * veinScale;
      const ny = y * veinScale;

      // Multi-octave turbulence
      const turb1 = Math.sin(nx * 1.5 + Math.sin(ny * 2.0 + p1) * 2.5);
      const turb2 = Math.sin(nx * 3.5 + Math.cos(ny * 4.0 + p2) * 1.5) * 0.5;
      const v = Math.abs(turb1 + turb2);

      // Sharp vein falloff
      const veinIntensity = Math.pow(Math.max(0, 1 - v * 0.8), 6.0);
      const softVein = Math.pow(Math.max(0, 1 - v * 0.5), 2.5) * 0.35;
      const totalVein = Math.min(1, veinIntensity + softVein);

      const r = Math.floor(baseColor[0] * (1 - totalVein) + veinColor[0] * totalVein);
      const g = Math.floor(baseColor[1] * (1 - totalVein) + veinColor[1] * totalVein);
      const b = Math.floor(baseColor[2] * (1 - totalVein) + veinColor[2] * totalVein);

      buffer[idx] = r;
      buffer[idx + 1] = g;
      buffer[idx + 2] = b;
      buffer[idx + 3] = 255;
    }
  }

  await sharp(buffer, { raw: { width: SIZE, height: SIZE, channels: 4 } }).png().toFile(path.join(outputDir, filename));
}

// 4. Terrazzo Generator
async function generateTerrazzo({ filename, baseColor = [240, 240, 242], chipColors = [[180, 100, 60], [60, 70, 80], [210, 170, 120], [130, 140, 150]], seed = 12 }) {
  const buffer = Buffer.alloc(SIZE * SIZE * 4);
  // Fill base
  for (let i = 0; i < SIZE * SIZE; i++) {
    const idx = i * 4;
    const subtleNoise = (Math.sin(i * 0.05) * 4);
    buffer[idx] = Math.min(255, Math.max(0, Math.floor(baseColor[0] + subtleNoise)));
    buffer[idx + 1] = Math.min(255, Math.max(0, Math.floor(baseColor[1] + subtleNoise)));
    buffer[idx + 2] = Math.min(255, Math.max(0, Math.floor(baseColor[2] + subtleNoise)));
    buffer[idx + 3] = 255;
  }

  // Stamp chips
  const rand = seededRandom(seed);
  const numChips = 450;
  for (let c = 0; c < numChips; c++) {
    const cx = Math.floor(rand() * SIZE);
    const cy = Math.floor(rand() * SIZE);
    const radius = Math.floor(rand() * 8) + 2;
    const color = chipColors[Math.floor(rand() * chipColors.length)];
    const shapeRandom = rand();

    for (let dy = -radius; dy <= radius; dy++) {
      for (let dx = -radius; dx <= radius; dx++) {
        if (dx * dx + dy * dy <= radius * radius * (0.6 + shapeRandom * 0.4)) {
          const px = (cx + dx + SIZE) % SIZE;
          const py = (cy + dy + SIZE) % SIZE;
          const idx = (py * SIZE + px) * 4;
          buffer[idx] = color[0];
          buffer[idx + 1] = color[1];
          buffer[idx + 2] = color[2];
        }
      }
    }
  }

  await sharp(buffer, { raw: { width: SIZE, height: SIZE, channels: 4 } }).png().toFile(path.join(outputDir, filename));
}

// 5. Grid / Subway Tile Generator
async function generateTiles({ filename, tileW = 128, tileH = 64, isStagger = true, baseColor = [245, 245, 248], groutColor = [140, 145, 155] }) {
  const buffer = Buffer.alloc(SIZE * SIZE * 4);

  for (let y = 0; y < SIZE; y++) {
    const row = Math.floor(y / tileH);
    const localY = y % tileH;
    const offsetX = (isStagger && (row % 2 === 1)) ? (tileW / 2) : 0;
    const isYJoint = (localY <= 1 || localY >= tileH - 2);

    for (let x = 0; x < SIZE; x++) {
      const localX = (x + offsetX) % tileW;
      const isXJoint = (localX <= 1 || localX >= tileW - 2);
      const isJoint = isYJoint || isXJoint;
      const idx = (y * SIZE + x) * 4;

      if (isJoint) {
        buffer[idx] = groutColor[0];
        buffer[idx + 1] = groutColor[1];
        buffer[idx + 2] = groutColor[2];
        buffer[idx + 3] = 255;
      } else {
        // Tile surface with soft bevel
        const bevelDist = Math.min(localX, tileW - localX, localY, tileH - localY);
        const bevelShade = Math.min(1.0, bevelDist / 6.0);
        buffer[idx] = Math.floor(baseColor[0] * (0.88 + bevelShade * 0.12));
        buffer[idx + 1] = Math.floor(baseColor[1] * (0.88 + bevelShade * 0.12));
        buffer[idx + 2] = Math.floor(baseColor[2] * (0.88 + bevelShade * 0.12));
        buffer[idx + 3] = 255;
      }
    }
  }

  await sharp(buffer, { raw: { width: SIZE, height: SIZE, channels: 4 } }).png().toFile(path.join(outputDir, filename));
}

// 6. Hexagonal Tile Generator
async function generateHexTiles({ filename, hexRadius = 32, baseColor = [40, 44, 52], groutColor = [120, 125, 135] }) {
  const buffer = Buffer.alloc(SIZE * SIZE * 4);
  const w = hexRadius * Math.sqrt(3);
  const h = hexRadius * 1.5;

  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const idx = (y * SIZE + x) * 4;
      const row = Math.floor(y / h);
      const colOffset = (row % 2 === 1) ? (w / 2) : 0;
      const lx = ((x + colOffset) % w) - (w / 2);
      const ly = (y % h) - (h / 2);

      // Distance to hex center
      const d = Math.max(Math.abs(lx) * 0.866025 + Math.abs(ly) * 0.5, Math.abs(ly));
      const isJoint = d >= (hexRadius * 0.5 - 1.5);

      if (isJoint) {
        buffer[idx] = groutColor[0];
        buffer[idx + 1] = groutColor[1];
        buffer[idx + 2] = groutColor[2];
        buffer[idx + 3] = 255;
      } else {
        const shade = 1.0 - (d / (hexRadius * 0.5)) * 0.15;
        buffer[idx] = Math.floor(baseColor[0] * shade);
        buffer[idx + 1] = Math.floor(baseColor[1] * shade);
        buffer[idx + 2] = Math.floor(baseColor[2] * shade);
        buffer[idx + 3] = 255;
      }
    }
  }

  await sharp(buffer, { raw: { width: SIZE, height: SIZE, channels: 4 } }).png().toFile(path.join(outputDir, filename));
}

// 7. Concrete / Slate Screed Generator
async function generateConcrete({ filename, baseColor = [180, 185, 190], noiseIntensity = 20, seed = 77 }) {
  const buffer = Buffer.alloc(SIZE * SIZE * 4);
  const rand = seededRandom(seed);

  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const idx = (y * SIZE + x) * 4;
      const macro = Math.sin(x * 0.02 + Math.cos(y * 0.02) * 2.0) * 10;
      const micro = (rand() - 0.5) * noiseIntensity;
      const val = macro + micro;

      buffer[idx] = Math.min(255, Math.max(0, Math.floor(baseColor[0] + val)));
      buffer[idx + 1] = Math.min(255, Math.max(0, Math.floor(baseColor[1] + val)));
      buffer[idx + 2] = Math.min(255, Math.max(0, Math.floor(baseColor[2] + val)));
      buffer[idx + 3] = 255;
    }
  }

  await sharp(buffer, { raw: { width: SIZE, height: SIZE, channels: 4 } }).png().toFile(path.join(outputDir, filename));
}

async function run() {
  console.log('Generating architectural floor texture library...');

  // Hardwoods
  await generateWoodPlanks({ filename: 'oak_natural.png', plankCount: 4, baseColor: [215, 155, 90], darkGrain: [140, 90, 45], seed: 101 });
  await generateWoodPlanks({ filename: 'walnut_dark.png', plankCount: 4, baseColor: [75, 45, 30], darkGrain: [40, 22, 15], seed: 202 });
  await generateWoodPlanks({ filename: 'oak_scandi_white.png', plankCount: 4, baseColor: [235, 225, 210], darkGrain: [195, 180, 160], seed: 303 });
  await generateChevronParquet({ filename: 'parquet_herringbone.png', baseColor: [145, 115, 85], darkGrain: [85, 60, 40], seed: 404 });
  await generateChevronParquet({ filename: 'parquet_chevron.png', baseColor: [205, 140, 75], darkGrain: [125, 75, 30], seed: 505 });

  // Marbles & Stones
  await generateMarble({ filename: 'marble_carrara.png', baseColor: [248, 248, 250], veinColor: [160, 165, 175], veinScale: 0.02, seed: 606 });
  await generateMarble({ filename: 'marble_calacatta_gold.png', baseColor: [250, 247, 240], veinColor: [190, 145, 80], veinScale: 0.018, seed: 707 });
  await generateMarble({ filename: 'marble_nero_marquina.png', baseColor: [25, 28, 34], veinColor: [230, 235, 245], veinScale: 0.022, seed: 808 });
  await generateMarble({ filename: 'travertine_navona.png', baseColor: [230, 215, 190], veinColor: [180, 160, 135], veinScale: 0.035, seed: 909 });

  // Terrazzo & Tiles
  await generateTerrazzo({ filename: 'terrazzo_bianco.png', baseColor: [245, 245, 248], chipColors: [[190, 120, 80], [50, 60, 70], [210, 180, 140], [120, 140, 150]], seed: 1010 });
  await generateTerrazzo({ filename: 'terrazzo_charcoal.png', baseColor: [55, 60, 68], chipColors: [[220, 220, 225], [170, 150, 130], [90, 95, 105], [200, 120, 80]], seed: 1111 });
  await generateTiles({ filename: 'tile_subway_white.png', tileW: 128, tileH: 64, isStagger: true, baseColor: [250, 250, 252], groutColor: [160, 165, 175] });
  await generateHexTiles({ filename: 'tile_hex_basalt.png', hexRadius: 36, baseColor: [45, 48, 56], groutColor: [100, 105, 115] });
  await generateTiles({ filename: 'tile_moroccan_emerald.png', tileW: 64, tileH: 64, isStagger: false, baseColor: [16, 120, 85], groutColor: [200, 205, 210] });

  // Concrete & Slate
  await generateConcrete({ filename: 'concrete_screed_light.png', baseColor: [185, 190, 195], noiseIntensity: 20, seed: 1212 });
  await generateConcrete({ filename: 'slate_anthracite.png', baseColor: [60, 64, 72], noiseIntensity: 30, seed: 1313 });

  console.log('All 16 architectural floor textures generated successfully in public/textures/floors/!');
}

run().catch(console.error);
