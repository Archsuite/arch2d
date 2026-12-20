const sharp = require('sharp');
const { default: pngToIco } = require('png-to-ico');
const fs = require('fs');
const path = require('path');

const sizes = [16, 32, 48, 64, 128, 256];
const input = path.join(__dirname, 'public', 'logo.png');

async function run() {
  console.log('Generating icon sizes from logo...');
  
  // Generate all sizes as true PNGs using sharp
  for (const size of sizes) {
    const out = path.join(__dirname, 'public', `icon_${size}.png`);
    await sharp(input)
      .resize(size, size, { fit: 'cover' })
      .png()
      .toFile(out);
    console.log(`  Created ${size}x${size} → ${out}`);
  }

  // Combine all into one .ico
  const pngFiles = sizes.map(s => path.join(__dirname, 'public', `icon_${s}.png`));
  const ico = await pngToIco(pngFiles);
  const icoPath = path.join(__dirname, 'public', 'icon.ico');
  fs.writeFileSync(icoPath, ico);
  console.log(`\n✅ icon.ico created (${ico.length} bytes) → ${icoPath}`);

  // Also copy the 256x256 PNG as the main icon.png for electron
  const mainIconPath = path.join(__dirname, 'public', 'icon.png');
  fs.copyFileSync(path.join(__dirname, 'public', 'icon_256.png'), mainIconPath);
  console.log(`✅ icon.png copied for Electron window icon.`);
}

run().catch(e => console.error('Error:', e.message));
