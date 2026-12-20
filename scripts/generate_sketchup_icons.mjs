/**
 * Script to generate crisp SketchUp toolbar icons (both PNG and SVG)
 */

import fs from 'fs';
import path from 'path';
import zlib from 'zlib';

const iconsDir = path.resolve('d:/myCADapp/plugin/SketchupBridge/zynecad_bridge/icons');
if (!fs.existsSync(iconsDir)) {
  fs.mkdirSync(iconsDir, { recursive: true });
}

// CRC32 implementation for PNG chunks
const crcTable = [];
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) {
    if (c & 1) c = 0xedb88320 ^ (c >>> 1);
    else c = c >>> 1;
  }
  crcTable[n] = c;
}

function crc32(buf) {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    crc = crcTable[(crc ^ buf[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function createPNG(width, height, pixelDrawer) {
  // 1. Signature
  const sig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

  // 2. IHDR Chunk
  const ihdrData = Buffer.alloc(13);
  ihdrData.writeUInt32BE(width, 0);
  ihdrData.writeUInt32BE(height, 4);
  ihdrData.writeUInt8(8, 8); // 8-bit depth
  ihdrData.writeUInt8(6, 9); // RGBA
  ihdrData.writeUInt8(0, 10);
  ihdrData.writeUInt8(0, 11);
  ihdrData.writeUInt8(0, 12);

  const ihdrChunk = createChunk('IHDR', ihdrData);

  // 3. Raw image scanlines
  const rawScanlines = [];
  for (let y = 0; y < height; y++) {
    rawScanlines.push(0); // Filter byte 0 (None)
    for (let x = 0; x < width; x++) {
      const [r, g, b, a] = pixelDrawer(x, y, width, height);
      rawScanlines.push(r, g, b, a);
    }
  }

  const compressedData = zlib.deflateSync(Buffer.from(rawScanlines));
  const idatChunk = createChunk('IDAT', compressedData);

  // 4. IEND Chunk
  const iendChunk = createChunk('IEND', Buffer.alloc(0));

  return Buffer.concat([sig, ihdrChunk, idatChunk, iendChunk]);
}

function createChunk(type, data) {
  const len = data.length;
  const chunk = Buffer.alloc(4 + 4 + len + 4);
  chunk.writeUInt32BE(len, 0);
  chunk.write(type, 4, 4, 'ascii');
  data.copy(chunk, 8);

  const typeAndData = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = crc32(typeAndData);
  chunk.writeUInt32BE(crc, 8 + len);
  return chunk;
}

// -------------------------------------------------------------
// Icon 1: Import Plan (Isometric Extruded Blue/Cyan Wall with Inward Arrow)
// -------------------------------------------------------------
const svgImport = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none">
  <rect width="24" height="24" rx="4" fill="#0f172a"/>
  <!-- 3D Extruded Building Wall Block -->
  <path d="M12 3 L20 7.5 L20 16.5 L12 21 L4 16.5 L4 7.5 Z" fill="#1e293b" stroke="#38bdf8" stroke-width="1.5"/>
  <polyline points="4 7.5 12 12 20 7.5" stroke="#38bdf8" stroke-width="1.5"/>
  <line x1="12" y1="12" x2="12" y2="21" stroke="#38bdf8" stroke-width="1.5"/>
  <!-- Door Opening Cut in Front Left Face -->
  <polygon points="6 14 9 15.6 9 12.5 6 10.9" fill="#0284c7" stroke="#38bdf8" stroke-width="0.8"/>
  <!-- Import Arrow Down -->
  <circle cx="17" cy="6" r="4.5" fill="#22c55e"/>
  <path d="M17 3.5 L17 8.5 M15 6.5 L17 8.5 L19 6.5" stroke="#ffffff" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"/>
</svg>`;

// -------------------------------------------------------------
// Icon 2: Export 2D Drawings (CAD Sheet with 2D Elevation View)
// -------------------------------------------------------------
const svgExport = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none">
  <rect width="24" height="24" rx="4" fill="#0f172a"/>
  <!-- Drawing Paper Sheet -->
  <path d="M4 4 H16 L20 8 V20 H4 Z" fill="#1e293b" stroke="#f59e0b" stroke-width="1.5"/>
  <polyline points="16 4 16 8 20 8" stroke="#f59e0b" stroke-width="1.5"/>
  <!-- 2D House Elevation -->
  <path d="M7 16 L12 11 L17 16 Z" fill="none" stroke="#e2e8f0" stroke-width="1.2"/>
  <rect x="8" y="16" width="8" height="3" fill="#334155" stroke="#e2e8f0" stroke-width="1"/>
  <!-- Export Arrow Up/Right -->
  <circle cx="18" cy="18" r="4.5" fill="#ef4444"/>
  <path d="M16 18 H20 M18 16 L20 18 L18 20" stroke="#ffffff" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"/>
</svg>`;

// -------------------------------------------------------------
// Icon 3: Help / Workflow Guide
// -------------------------------------------------------------
const svgHelp = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none">
  <rect width="24" height="24" rx="4" fill="#0f172a"/>
  <circle cx="12" cy="12" r="8" stroke="#38bdf8" stroke-width="1.5"/>
  <path d="M9.5 9.5 C9.5 7.5 11 6.5 12 6.5 C13.5 6.5 14.5 7.5 14.5 8.8 C14.5 10 13.5 10.8 12.5 11.5 L12 12 V14" stroke="#ffffff" stroke-width="1.6" stroke-linecap="round"/>
  <circle cx="12" cy="16.5" r="0.8" fill="#ffffff"/>
</svg>`;

fs.writeFileSync(path.join(iconsDir, 'import.svg'), svgImport);
fs.writeFileSync(path.join(iconsDir, 'export.svg'), svgExport);
fs.writeFileSync(path.join(iconsDir, 'help.svg'), svgHelp);

// Generate crisp 24x24 and 16x16 PNGs
function drawImportPixel(x, y, w, h) {
  const normX = x / w;
  const normY = y / h;
  // Dark slate background
  if (x === 0 || y === 0 || x === w - 1 || y === h - 1) {
    return [30, 41, 59, 255]; // Border
  }
  // Arrow circle top right
  const dx = normX - 0.72, dy = normY - 0.28;
  if (dx * dx + dy * dy < 0.035) {
    return [34, 197, 94, 255]; // Green badge
  }
  // Building 3D cube center
  if (normY > 0.35 && normY < 0.85 && normX > 0.18 && normX < 0.82) {
    if (normX < 0.5) return [14, 165, 233, 255]; // Cyan left face
    return [2, 132, 199, 255]; // Blue right face
  }
  return [15, 23, 42, 255];
}

function drawExportPixel(x, y, w, h) {
  const normX = x / w;
  const normY = y / h;
  if (x === 0 || y === 0 || x === w - 1 || y === h - 1) {
    return [30, 41, 59, 255];
  }
  // Red arrow badge bottom right
  const dx = normX - 0.72, dy = normY - 0.72;
  if (dx * dx + dy * dy < 0.035) {
    return [239, 68, 68, 255]; // Red badge
  }
  // Sheet paper body
  if (normY > 0.18 && normY < 0.82 && normX > 0.18 && normX < 0.78) {
    if (normY > 0.45 && normY < 0.75 && normX > 0.30 && normX < 0.65) {
      return [245, 158, 11, 255]; // Amber elevation linework
    }
    return [51, 65, 85, 255];
  }
  return [15, 23, 42, 255];
}

function drawHelpPixel(x, y, w, h) {
  const normX = x / w;
  const normY = y / h;
  if (x === 0 || y === 0 || x === w - 1 || y === h - 1) {
    return [30, 41, 59, 255];
  }
  const dx = normX - 0.5, dy = normY - 0.5;
  const distSq = dx * dx + dy * dy;
  if (distSq >= 0.09 && distSq <= 0.16) {
    return [56, 189, 248, 255]; // Cyan ring
  }
  if (normX >= 0.42 && normX <= 0.58 && normY >= 0.32 && normY <= 0.68) {
    return [255, 255, 255, 255]; // Question mark
  }
  return [15, 23, 42, 255];
}

// Write 24x24 & 16x16 PNGs
fs.writeFileSync(path.join(iconsDir, 'import_24.png'), createPNG(24, 24, drawImportPixel));
fs.writeFileSync(path.join(iconsDir, 'import_16.png'), createPNG(16, 16, drawImportPixel));

fs.writeFileSync(path.join(iconsDir, 'export_24.png'), createPNG(24, 24, drawExportPixel));
fs.writeFileSync(path.join(iconsDir, 'export_16.png'), createPNG(16, 16, drawExportPixel));

fs.writeFileSync(path.join(iconsDir, 'help_24.png'), createPNG(24, 24, drawHelpPixel));
fs.writeFileSync(path.join(iconsDir, 'help_16.png'), createPNG(16, 16, drawHelpPixel));

console.log('✓ Successfully generated all SketchUp toolbar icons in plugin/SketchupBridge/zynecad_bridge/icons/');
