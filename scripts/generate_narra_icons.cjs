const fs = require('fs');
const path = require('path');
const sharp = require('sharp');
const pngToIco = require('png-to-ico').default || require('png-to-ico');

const possibleSources = [
  'C:/Users/dpbau/OneDrive/Desktop/NarraCAD.png',
  'C:/Users/dpbau/Desktop/NarraCAD.png',
  'C:/Users/dpbau/.gemini/antigravity/brain/33bb6610-a82e-4d63-af05-9bd24b38b679/.user_uploaded/media_1790954221213.png',
  'C:/Users/dpbau/OneDrive/Desktop/Narra2D.png',
  'C:/Users/dpbau/Desktop/Narra2D.png'
];
const desktopSource = possibleSources.find(p => fs.existsSync(p));
const rootDir = path.resolve(__dirname, '..');
const publicDir = path.join(rootDir, 'public');
const electronDir = path.join(rootDir, 'electron');
const tauriIconsDir = path.join(rootDir, 'src-tauri', 'icons');

async function generateAll() {
  console.log('--- Generating NarraCAD / Narra2D Icon & Logo Suite ---');
  if (!desktopSource || !fs.existsSync(desktopSource)) {
    throw new Error(`Source icon not found. Checked: ${possibleSources.join(', ')}`);
  }
  console.log(`Using source icon from: ${desktopSource}`);

  // 1. Copy original source to public
  const rawBuf = fs.readFileSync(desktopSource);
  fs.writeFileSync(path.join(publicDir, 'NarraCAD.png'), rawBuf);
  fs.writeFileSync(path.join(publicDir, 'Narra.png'), rawBuf);
  fs.writeFileSync(path.join(publicDir, 'Narra2D.png'), rawBuf);
  fs.writeFileSync(path.join(publicDir, 'logo.png'), rawBuf);
  console.log('✓ Copied source to public/NarraCAD.png, public/Narra.png, public/Narra2D.png, public/logo.png');

  // 2. Generate standard public icon sizes (16, 24, 32, 48, 64, 128, 192, 256, 512)
  const sizes = [16, 24, 32, 48, 64, 128, 192, 256, 512];
  for (const s of sizes) {
    const outPath = path.join(publicDir, `icon_${s}.png`);
    await sharp(rawBuf)
      .resize(s, s, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
      .png()
      .toFile(outPath);
    console.log(`✓ Generated public/icon_${s}.png`);
  }

  // Generate public/favicon.png (64x64)
  await sharp(rawBuf)
    .resize(64, 64, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png()
    .toFile(path.join(publicDir, 'favicon.png'));
  console.log('✓ Generated public/favicon.png');

  // 3. icon_square.png & icon.png (256x256)
  await sharp(rawBuf)
    .resize(512, 512, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png()
    .toFile(path.join(publicDir, 'icon_square.png'));
  
  await sharp(rawBuf)
    .resize(256, 256, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png()
    .toFile(path.join(publicDir, 'icon.png'));

  // Also root icon.png and electron icon
  await sharp(rawBuf)
    .resize(256, 256, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png()
    .toFile(path.join(rootDir, 'icon.png'));

  if (fs.existsSync(electronDir)) {
    await sharp(rawBuf)
      .resize(256, 256, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
      .png()
      .toFile(path.join(electronDir, 'icon.png'));
  }
  console.log('✓ Generated icon.png and icon_square.png');

  // 4. Generate multi-resolution public/icon.ico
  const icoSizes = [16, 24, 32, 48, 64, 128, 256];
  const icoPngPaths = icoSizes.map(s => path.join(publicDir, `icon_${s}.png`));
  const icoBuffer = await pngToIco(icoPngPaths);
  fs.writeFileSync(path.join(publicDir, 'icon.ico'), icoBuffer);
  if (fs.existsSync(electronDir)) {
    fs.writeFileSync(path.join(electronDir, 'icon.ico'), icoBuffer);
  }
  console.log(`✓ Generated public/icon.ico and electron/icon.ico (${icoBuffer.length} bytes)`);

  // 5. Generate src-tauri/icons if directory exists
  if (fs.existsSync(tauriIconsDir)) {
    await sharp(rawBuf).resize(32, 32, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toFile(path.join(tauriIconsDir, '32x32.png'));
    await sharp(rawBuf).resize(128, 128, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toFile(path.join(tauriIconsDir, '128x128.png'));
    await sharp(rawBuf).resize(256, 256, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toFile(path.join(tauriIconsDir, '128x128@2x.png'));
    await sharp(rawBuf).resize(256, 256, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toFile(path.join(tauriIconsDir, 'icon.png'));
    fs.writeFileSync(path.join(tauriIconsDir, 'icon.ico'), icoBuffer);

    const tauriSquareSizes = [
      { name: 'Square30x30Logo.png', size: 30 },
      { name: 'Square44x44Logo.png', size: 44 },
      { name: 'Square71x71Logo.png', size: 71 },
      { name: 'Square89x89Logo.png', size: 89 },
      { name: 'Square107x107Logo.png', size: 107 },
      { name: 'Square142x142Logo.png', size: 142 },
      { name: 'Square150x150Logo.png', size: 150 },
      { name: 'Square284x284Logo.png', size: 284 },
      { name: 'Square310x310Logo.png', size: 310 },
      { name: 'StoreLogo.png', size: 50 },
    ];
    for (const t of tauriSquareSizes) {
      await sharp(rawBuf).resize(t.size, t.size, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toFile(path.join(tauriIconsDir, t.name));
    }
    console.log('✓ Generated src-tauri/icons suite');
  }

  // 6. Generate favicon.svg and public/icon.svg with embedded high-res Narra2D PNG
  const b64_256 = fs.readFileSync(path.join(publicDir, 'icon_256.png')).toString('base64');
  const faviconSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" width="256" height="256">
  <image href="data:image/png;base64,${b64_256}" x="0" y="0" width="256" height="256" preserveAspectRatio="xMidYMid meet"/>
</svg>\n`;
  fs.writeFileSync(path.join(publicDir, 'favicon.svg'), faviconSvg, 'utf8');
  fs.writeFileSync(path.join(publicDir, 'icon.svg'), faviconSvg, 'utf8');
  console.log('✓ Generated public/favicon.svg and public/icon.svg');

  // 7. Generate public/logo.svg (Horizontal banner with Narra2D icon + modern typography)
  const logoSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 140" width="600" height="140">
  <defs>
    <linearGradient id="tileGrad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#18181b" />
      <stop offset="100%" stop-color="#09090b" />
    </linearGradient>
  </defs>

  <!-- App Icon Tile -->
  <g transform="translate(10, 10)">
    <rect width="120" height="120" rx="24" fill="url(#tileGrad)" stroke="#27272a" stroke-width="1.5"/>
    <image href="data:image/png;base64,${b64_256}" x="12" y="12" width="96" height="96" preserveAspectRatio="xMidYMid meet"/>
  </g>

  <!-- Typography -->
  <g transform="translate(150, 78)">
    <text font-family="'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif" font-size="52" font-weight="800" letter-spacing="-1.5" fill="#ffffff">
      Narra<tspan fill="#38bdf8" font-weight="600">2D</tspan>
    </text>
    <text y="28" font-family="'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif" font-size="11.5" font-weight="600" letter-spacing="3.0" fill="#71717a">
      PRECISION ARCHITECTURAL PLATFORM
    </text>
  </g>
</svg>\n`;
  fs.writeFileSync(path.join(publicDir, 'logo.svg'), logoSvg, 'utf8');
  console.log('✓ Generated public/logo.svg');

  console.log('\n✅ All Narra2D logo and icon assets successfully generated!');
}

generateAll().catch(err => {
  console.error('Fatal error generating icons:', err);
  process.exit(1);
});
