const fs = require('fs');
const path = require('path');
const sharp = require('sharp');
const pngToIcoRaw = require('png-to-ico');
const pngToIco = pngToIcoRaw.default || pngToIcoRaw;

// 1. High-Precision SyneCAD Icon SVG (512x512)
const iconSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
  <defs>
    <!-- Background Gradient -->
    <linearGradient id="bgGrad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#181a26"/>
      <stop offset="50%" stop-color="#0e1017"/>
      <stop offset="100%" stop-color="#08090d"/>
    </linearGradient>

    <!-- Border Glow Gradient -->
    <linearGradient id="borderGrad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#38bdf8" stop-opacity="0.6"/>
      <stop offset="50%" stop-color="#818cf8" stop-opacity="0.3"/>
      <stop offset="100%" stop-color="#0284c7" stop-opacity="0.1"/>
    </linearGradient>

    <!-- Primary CAD Gradient (Electric Cyan to Royal Blue) -->
    <linearGradient id="cadGrad1" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#38bdf8"/>
      <stop offset="50%" stop-color="#0ea5e9"/>
      <stop offset="100%" stop-color="#2563eb"/>
    </linearGradient>

    <!-- Secondary Gradient (Sky Cyan to Deep Indigo) -->
    <linearGradient id="cadGrad2" x1="0%" y1="100%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#60a5fa"/>
      <stop offset="50%" stop-color="#3b82f6"/>
      <stop offset="100%" stop-color="#818cf8"/>
    </linearGradient>

    <!-- Accent Glow -->
    <linearGradient id="accentGrad" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#38bdf8"/>
      <stop offset="100%" stop-color="#a855f7"/>
    </linearGradient>

    <!-- Isometric Face Shading -->
    <linearGradient id="topFaceGrad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#38bdf8" stop-opacity="0.35"/>
      <stop offset="100%" stop-color="#0284c7" stop-opacity="0.15"/>
    </linearGradient>

    <linearGradient id="leftFaceGrad" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#0284c7" stop-opacity="0.3"/>
      <stop offset="100%" stop-color="#1e1b4b" stop-opacity="0.4"/>
    </linearGradient>

    <linearGradient id="rightFaceGrad" x1="100%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#3b82f6" stop-opacity="0.35"/>
      <stop offset="100%" stop-color="#1e3a8a" stop-opacity="0.2"/>
    </linearGradient>

    <!-- Drop Shadows and Glow Filters -->
    <filter id="glow" x="-20%" y="-20%" width="140%" height="140%">
      <feGaussianBlur stdDeviation="12" result="blur"/>
      <feComposite in="SourceGraphic" in2="blur" operator="over"/>
    </filter>

    <filter id="softGlow" x="-30%" y="-30%" width="160%" height="160%">
      <feGaussianBlur stdDeviation="20" result="blur"/>
    </filter>

    <filter id="iconShadow" x="-20%" y="-20%" width="140%" height="140%">
      <feDropShadow dx="0" dy="16" stdDeviation="24" flood-color="#000000" flood-opacity="0.6"/>
    </filter>
  </defs>

  <!-- Squircle Base with Drop Shadow -->
  <g filter="url(#iconShadow)">
    <rect x="24" y="24" width="464" height="464" rx="112" ry="112" fill="url(#bgGrad)"/>
    <rect x="24" y="24" width="464" height="464" rx="112" ry="112" fill="none" stroke="url(#borderGrad)" stroke-width="3"/>
  </g>

  <!-- Ambient Glow Behind Geometric Mark -->
  <circle cx="256" cy="256" r="140" fill="#0284c7" opacity="0.25" filter="url(#softGlow)"/>
  <circle cx="280" cy="240" r="90" fill="#38bdf8" opacity="0.2" filter="url(#softGlow)"/>

  <!-- CAD Background Grid / Drafting Guidelines -->
  <g stroke="#38bdf8" stroke-opacity="0.08" stroke-width="1.5">
    <line x1="80" y1="170" x2="432" y2="170"/>
    <line x1="80" y1="256" x2="432" y2="256"/>
    <line x1="80" y1="342" x2="432" y2="342"/>
    <line x1="170" y1="80" x2="170" y2="432"/>
    <line x1="256" y1="80" x2="256" y2="432"/>
    <line x1="342" y1="80" x2="342" y2="432"/>
  </g>

  <!-- Precision Drafting Compass Arc -->
  <path d="M 140 372 A 160 160 0 0 1 372 140" fill="none" stroke="#38bdf8" stroke-opacity="0.25" stroke-width="2" stroke-dasharray="6 6"/>
  <path d="M 256 120 L 256 392" fill="none" stroke="#38bdf8" stroke-opacity="0.12" stroke-width="1.5" stroke-dasharray="4 4"/>
  <path d="M 120 256 L 392 256" fill="none" stroke="#38bdf8" stroke-opacity="0.12" stroke-width="1.5" stroke-dasharray="4 4"/>

  <!-- Architectural 3D CAD Mark: Stylized SyneCAD 'S' Isometric Structure -->
  <g filter="url(#glow)">
    <!-- Top Level Extrusion Isometric Ribbon (Upper Loop) -->
    <!-- Top Face -->
    <polygon points="256,120 376,190 316,225 196,155" fill="url(#topFaceGrad)" stroke="#38bdf8" stroke-width="3" stroke-linejoin="round"/>
    <!-- Left Face -->
    <polygon points="196,155 316,225 316,265 196,195" fill="url(#leftFaceGrad)" stroke="#0ea5e9" stroke-width="3" stroke-linejoin="round"/>
    <!-- Right Outer Diagonal Rib -->
    <polygon points="376,190 376,230 316,265 316,225" fill="url(#rightFaceGrad)" stroke="#2563eb" stroke-width="3" stroke-linejoin="round"/>

    <!-- Central S-Fold Isometric Transition -->
    <polygon points="196,195 316,265 256,300 136,230" fill="url(#topFaceGrad)" stroke="#38bdf8" stroke-width="3" stroke-linejoin="round"/>
    <polygon points="136,230 196,195 196,235 136,270" fill="url(#leftFaceGrad)" stroke="#0284c7" stroke-width="3" stroke-linejoin="round"/>

    <!-- Bottom Level Extrusion Isometric Ribbon (Lower Loop) -->
    <polygon points="256,300 376,370 316,405 196,335" fill="url(#leftFaceGrad)" stroke="#60a5fa" stroke-width="3" stroke-linejoin="round"/>
    <polygon points="196,335 316,405 256,440 136,370" fill="url(#topFaceGrad)" stroke="#38bdf8" stroke-width="3" stroke-linejoin="round"/>
    <polygon points="316,405 376,370 376,330 316,365" fill="url(#rightFaceGrad)" stroke="#3b82f6" stroke-width="3" stroke-linejoin="round"/>

    <!-- Dynamic Main CAD Spine Line (Thick Primary Stroke) -->
    <path d="M 376 190 L 256 120 L 196 155 L 316 225 L 316 265 L 136 270 L 136 370 L 256 440 L 376 370" 
          fill="none" stroke="url(#cadGrad1)" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/>

    <path d="M 376 190 L 316 225 L 196 155 L 136 230 L 256 300 L 376 370" 
          fill="none" stroke="#ffffff" stroke-opacity="0.9" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>
  </g>

  <!-- Precision CAD Snap Grip Markers (Square drafting nodes at key vertices) -->
  <!-- Node 1 (Top Peak) -->
  <rect x="249" y="113" width="14" height="14" rx="2" fill="#38bdf8" stroke="#ffffff" stroke-width="2.5"/>
  <!-- Node 2 (Top Right) -->
  <rect x="369" y="183" width="14" height="14" rx="2" fill="#0ea5e9" stroke="#ffffff" stroke-width="2.5"/>
  <!-- Node 3 (Center Pivot) -->
  <circle cx="256" cy="256" r="6" fill="#38bdf8" stroke="#ffffff" stroke-width="2.5"/>
  <circle cx="256" cy="256" r="12" fill="none" stroke="#38bdf8" stroke-width="1.5" stroke-opacity="0.8"/>
  <!-- Node 4 (Bottom Left) -->
  <rect x="129" y="363" width="14" height="14" rx="2" fill="#38bdf8" stroke="#ffffff" stroke-width="2.5"/>
  <!-- Node 5 (Bottom Peak) -->
  <rect x="249" y="433" width="14" height="14" rx="2" fill="#2563eb" stroke="#ffffff" stroke-width="2.5"/>
  <!-- Node 6 (Bottom Right) -->
  <rect x="369" y="363" width="14" height="14" rx="2" fill="#60a5fa" stroke="#ffffff" stroke-width="2.5"/>

  <!-- High-Precision Center Crosshairs -->
  <line x1="256" y1="240" x2="256" y2="272" stroke="#ffffff" stroke-width="2" stroke-linecap="round"/>
  <line x1="240" y1="256" x2="272" y2="256" stroke="#ffffff" stroke-width="2" stroke-linecap="round"/>
</svg>`;

// 2. Horizontal Logo SVG (Logo Mark + SyneCAD Typography)
const logoSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 140" width="600" height="140">
  <defs>
    <linearGradient id="bgGradL" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#181a26"/>
      <stop offset="100%" stop-color="#08090d"/>
    </linearGradient>
    <linearGradient id="borderGradL" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#38bdf8" stop-opacity="0.6"/>
      <stop offset="100%" stop-color="#0284c7" stop-opacity="0.2"/>
    </linearGradient>
    <linearGradient id="cadGradL" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#38bdf8"/>
      <stop offset="50%" stop-color="#0ea5e9"/>
      <stop offset="100%" stop-color="#2563eb"/>
    </linearGradient>
    <filter id="glowL" x="-20%" y="-20%" width="140%" height="140%">
      <feGaussianBlur stdDeviation="4" result="blur"/>
      <feComposite in="SourceGraphic" in2="blur" operator="over"/>
    </filter>
  </defs>

  <!-- Left Icon Mark (120x120) -->
  <g transform="translate(10, 10)">
    <rect x="0" y="0" width="120" height="120" rx="30" ry="30" fill="url(#bgGradL)" stroke="url(#borderGradL)" stroke-width="1.5"/>
    <!-- Scaled Mark -->
    <g transform="translate(10, 10) scale(0.195)">
      <!-- Top Face -->
      <polygon points="256,120 376,190 316,225 196,155" fill="#38bdf8" fill-opacity="0.3" stroke="#38bdf8" stroke-width="6"/>
      <polygon points="196,155 316,225 316,265 196,195" fill="#0284c7" fill-opacity="0.3" stroke="#0ea5e9" stroke-width="6"/>
      <polygon points="196,195 316,265 256,300 136,230" fill="#38bdf8" fill-opacity="0.3" stroke="#38bdf8" stroke-width="6"/>
      <polygon points="196,335 316,405 256,440 136,370" fill="#38bdf8" fill-opacity="0.3" stroke="#38bdf8" stroke-width="6"/>
      
      <!-- Primary Stroke -->
      <path d="M 376 190 L 256 120 L 196 155 L 316 225 L 316 265 L 136 270 L 136 370 L 256 440 L 376 370" 
            fill="none" stroke="url(#cadGradL)" stroke-width="16" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M 376 190 L 316 225 L 196 155 L 136 230 L 256 300 L 376 370" 
            fill="none" stroke="#ffffff" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>
      <!-- Snap Nodes -->
      <rect x="246" y="110" width="20" height="20" rx="3" fill="#38bdf8" stroke="#ffffff" stroke-width="4"/>
      <rect x="366" y="180" width="20" height="20" rx="3" fill="#0ea5e9" stroke="#ffffff" stroke-width="4"/>
      <rect x="126" y="360" width="20" height="20" rx="3" fill="#38bdf8" stroke="#ffffff" stroke-width="4"/>
      <rect x="246" y="430" width="20" height="20" rx="3" fill="#2563eb" stroke="#ffffff" stroke-width="4"/>
      <circle cx="256" cy="256" r="10" fill="#38bdf8" stroke="#ffffff" stroke-width="4"/>
    </g>
  </g>

  <!-- Typography -->
  <g transform="translate(150, 78)">
    <text font-family="'Syne', 'Inter', system-ui, sans-serif" font-size="56" font-weight="800" letter-spacing="-2" fill="#f8fafc">Syne<tspan fill="#38bdf8">CAD</tspan></text>
    <text y="28" font-family="'JetBrains Mono', monospace" font-size="14" font-weight="600" letter-spacing="3.5" fill="#94a3b8">ARCHITECTURAL ENGINE</text>
  </g>
</svg>`;

async function buildAllIcons() {
  const publicDir = path.join(__dirname, 'public');

  // Save SVG files
  fs.writeFileSync(path.join(publicDir, 'favicon.svg'), iconSvg);
  fs.writeFileSync(path.join(publicDir, 'icon.svg'), iconSvg);
  fs.writeFileSync(path.join(publicDir, 'logo.svg'), logoSvg);
  console.log('✅ SVG files written.');

  // Generate PNG sizes with sharp
  const sizes = [16, 32, 48, 64, 128, 192, 256, 512];
  const pngBuffers = {};

  for (const s of sizes) {
    const pngPath = path.join(publicDir, `icon_${s}.png`);
    const buf = await sharp(Buffer.from(iconSvg))
      .resize(s, s)
      .png()
      .toBuffer();
    fs.writeFileSync(pngPath, buf);
    pngBuffers[s] = pngPath;
    console.log(`✅ Generated icon_${s}.png`);
  }

  // Generate main icon.png (512x512) and icon_square.png (256x256)
  fs.copyFileSync(pngBuffers[512], path.join(publicDir, 'icon.png'));
  fs.copyFileSync(pngBuffers[256], path.join(publicDir, 'icon_square.png'));
  console.log('✅ icon.png and icon_square.png updated.');

  // Generate logo.png from logoSvg
  const logoBuf = await sharp(Buffer.from(logoSvg))
    .resize(600, 140)
    .png()
    .toBuffer();
  fs.writeFileSync(path.join(publicDir, 'logo.png'), logoBuf);
  console.log('✅ logo.png generated.');

  // Generate multi-resolution icon.ico using png-to-ico
  const icoInputFiles = [
    pngBuffers[256],
    pngBuffers[128],
    pngBuffers[64],
    pngBuffers[48],
    pngBuffers[32],
    pngBuffers[16]
  ];
  
  const icoBuf = await pngToIco(icoInputFiles);
  fs.writeFileSync(path.join(publicDir, 'icon.ico'), icoBuf);
  console.log(`✅ Multi-resolution icon.ico generated (${icoBuf.length} bytes)!`);
}

buildAllIcons().catch(err => {
  console.error('Error generating icons:', err);
  process.exit(1);
});
