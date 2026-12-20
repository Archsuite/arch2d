/**
 * PDFFontManager.js
 * 
 * Manages discovery, loading, caching, and registration of custom TrueType (TTF) fonts
 * into jsPDF for native scale-accurate vector PDF production.
 */

const fontCache = new Map();

// Known font endpoints for standard architectural CAD fonts
const KNOWN_FONT_URLS = {
  'space grotesk': {
    normal: 'https://fonts.gstatic.com/s/spacegrotesk/v22/V8mQoQDjQSkFtoMM3T6r8E7mF71Q-gOoraIAEj7oUUsj.ttf',
    bold: 'https://fonts.gstatic.com/s/spacegrotesk/v22/V8mQoQDjQSkFtoMM3T6r8E7mF71Q-gOoraIAEj4PVksj.ttf',
    localNormal: '/fonts/SpaceGrotesk-Regular.ttf',
    localBold: '/fonts/SpaceGrotesk-Bold.ttf'
  },
  'inter': {
    normal: '/fonts/Inter-Regular.ttf',
    bold: '/fonts/Inter-Bold.ttf',
    localNormal: '/fonts/Inter-Regular.ttf',
    localBold: '/fonts/Inter-Bold.ttf'
  },
  'jetbrains mono': {
    normal: '/fonts/JetBrainsMono-Regular.ttf',
    bold: '/fonts/JetBrainsMono-Bold.ttf',
    localNormal: '/fonts/JetBrainsMono-Regular.ttf',
    localBold: '/fonts/JetBrainsMono-Bold.ttf'
  },
  'syne': {
    normal: '/fonts/Syne-Regular.ttf',
    bold: '/fonts/Syne-Bold.ttf',
    localNormal: '/fonts/Syne-Regular.ttf',
    localBold: '/fonts/Syne-Bold.ttf'
  },
  'roboto': {
    normal: '/fonts/Roboto-Regular.ttf',
    bold: '/fonts/Roboto-Bold.ttf',
    localNormal: '/fonts/Roboto-Regular.ttf',
    localBold: '/fonts/Roboto-Bold.ttf'
  },
  'chief blueprint': {
    normal: '/fonts/Chief_Blueprint.ttf',
    bold: '/fonts/Chief_Blueprint_Bold.ttf',
    localNormal: '/fonts/Chief_Blueprint.ttf',
    localBold: '/fonts/Chief_Blueprint_Bold.ttf'
  },
  'chiefblueprint': {
    normal: '/fonts/Chief_Blueprint.ttf',
    bold: '/fonts/Chief_Blueprint_Bold.ttf',
    localNormal: '/fonts/Chief_Blueprint.ttf',
    localBold: '/fonts/Chief_Blueprint_Bold.ttf'
  },
  'blueprint': {
    normal: '/fonts/Chief_Blueprint.ttf',
    bold: '/fonts/Chief_Blueprint_Bold.ttf',
    localNormal: '/fonts/Chief_Blueprint.ttf',
    localBold: '/fonts/Chief_Blueprint_Bold.ttf'
  },
  'cityblueprint': {
    normal: '/fonts/Chief_Blueprint.ttf',
    bold: '/fonts/Chief_Blueprint_Bold.ttf',
    localNormal: '/fonts/Chief_Blueprint.ttf',
    localBold: '/fonts/Chief_Blueprint_Bold.ttf'
  },
  'countryblueprint': {
    normal: '/fonts/Chief_Blueprint.ttf',
    bold: '/fonts/Chief_Blueprint_Bold.ttf',
    localNormal: '/fonts/Chief_Blueprint.ttf',
    localBold: '/fonts/Chief_Blueprint_Bold.ttf'
  },
  'isocpeur': {
    normal: '/fonts/isocpeur.ttf',
    bold: '/fonts/isocpeur.ttf',
    localNormal: '/fonts/isocpeur.ttf',
    localBold: '/fonts/isocpeur.ttf'
  },
  'romans': {
    normal: '/fonts/romans__.ttf',
    bold: '/fonts/romans__.ttf',
    localNormal: '/fonts/romans__.ttf',
    localBold: '/fonts/romans__.ttf'
  },
  'simplex': {
    normal: '/fonts/simplex_.ttf',
    bold: '/fonts/simplex_.ttf',
    localNormal: '/fonts/simplex_.ttf',
    localBold: '/fonts/simplex_.ttf'
  },
  'technic': {
    normal: '/fonts/technic_.ttf',
    bold: '/fonts/technic_.ttf',
    localNormal: '/fonts/technic_.ttf',
    localBold: '/fonts/technic_.ttf'
  }
};

export function isValidTTF(buffer) {
  if (!buffer) return false;
  let rawBuf = buffer;
  if (typeof buffer === 'string') {
    try {
      if (typeof Buffer !== 'undefined') {
        rawBuf = Buffer.from(buffer, 'base64');
      } else if (typeof atob === 'function') {
        const bin = atob(buffer);
        const arr = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
        rawBuf = arr.buffer;
      }
    } catch (e) {
      return false;
    }
  }

  let view = null;
  let totalLen = 0;
  if (rawBuf instanceof ArrayBuffer) {
    if (rawBuf.byteLength < 12) return false;
    view = new DataView(rawBuf, 0, rawBuf.byteLength);
    totalLen = rawBuf.byteLength;
  } else if (ArrayBuffer.isView(rawBuf)) {
    if (rawBuf.byteLength < 12) return false;
    view = new DataView(rawBuf.buffer, rawBuf.byteOffset, rawBuf.byteLength);
    totalLen = rawBuf.byteLength;
  } else {
    return false;
  }

  const tag = view.getUint32(0, false);
  // Strictly require standalone TrueType (0x00010000 or 0x74727565). Reject OTTO (0x4F54544F) and TTC (0x74746366)
  if (tag !== 0x00010000 && tag !== 0x74727565) return false;

  const numTables = view.getUint16(4, false);
  if (totalLen < 12 + numTables * 16) return false;

  let hasCmap = false;
  let hasGlyf = false;
  let hasLoca = false;

  for (let i = 0; i < numTables; i++) {
    const tableOffset = 12 + i * 16;
    const tableTag = view.getUint32(tableOffset, false);
    if (tableTag === 0x636D6170) hasCmap = true; // 'cmap'
    else if (tableTag === 0x676C7966) hasGlyf = true; // 'glyf'
    else if (tableTag === 0x6C6F6361) hasLoca = true; // 'loca'
    else if (tableTag === 0x43464620) return false;   // 'CFF ' (CFF OpenType outline - not supported by jsPDF TTFFont)
  }

  return hasCmap && hasGlyf && hasLoca;
}

const STANDARD_PDF_FONTS = new Set([
  'helvetica', 'arial', 'sans-serif', 'sans', 'system-ui',
  'courier', 'courier new', 'monospace',
  'times', 'times new roman', 'serif',
  'symbol', 'zapfdingbats'
]);

export function cleanFontFamilyName(raw) {
  if (!raw) return 'helvetica';
  let s = String(raw)
    .replace(/\([^)]*\)/g, '') // Strip anything in parentheses like (Custom / Installed), (Custom), etc.
    .replace(/\b(italic|oblique|bold|bolder|normal|\d+00)\b/gi, '')
    .replace(/\b\d+(\.\d+)?(px|pt|em|rem|%)\b/gi, '')
    .replace(/\/[\d\.]+(px|pt|em|rem|%)?/g, '')
    .trim();
  const first = s.split(',')[0].replace(/['"]/g, '').trim();
  return first || 'helvetica';
}

export function isStandardPdfFont(fontFamily) {
  if (!fontFamily) return true;
  const clean = cleanFontFamilyName(fontFamily).toLowerCase();
  return STANDARD_PDF_FONTS.has(clean);
}

export function arrayBufferToBase64(buffer) {
  if (!buffer) return '';
  if (typeof Buffer !== 'undefined') {
    return Buffer.from(buffer).toString('base64');
  }
  let binary = '';
  const bytes = new Uint8Array(buffer);
  const chunkSize = 8192;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunkSize));
  }
  return (typeof btoa === 'function') ? btoa(binary) : binary;
}

export function registerCustomFontData(fontFamily, fontStyle = 'normal', base64OrBuffer) {
  if (!fontFamily || !base64OrBuffer) return;
  const clean = cleanFontFamilyName(fontFamily).toLowerCase();
  const style = fontStyle.toLowerCase().includes('bold') ? 'bold' : 'normal';
  const key = `${clean}_${style}`;
  if (typeof base64OrBuffer === 'string') {
    fontCache.set(key, base64OrBuffer);
  } else if (base64OrBuffer instanceof ArrayBuffer || ArrayBuffer.isView(base64OrBuffer)) {
    fontCache.set(key, arrayBufferToBase64(base64OrBuffer));
  }
}

async function tryReadLocalSystemFont(cleanName, style) {
  let fsMod = null;
  let pathMod = null;

  if (typeof window !== 'undefined' && window.require) {
    try {
      fsMod = window.require('fs');
      pathMod = window.require('path');
    } catch (e) {}
  }
  if (!fsMod && typeof require === 'function') {
    try {
      fsMod = require('fs');
      pathMod = require('path');
    } catch (e) {}
  }
  if (!fsMod && typeof process !== 'undefined' && process.versions && process.versions.node) {
    try {
      const fsReq = await import('fs').catch(() => null);
      const pathReq = await import('path').catch(() => null);
      fsMod = fsReq?.default || fsReq;
      pathMod = pathReq?.default || pathReq;
    } catch (e) {}
  }

  if (fsMod && pathMod && typeof process !== 'undefined' && process.platform === 'win32') {
    const winFontsDir = 'C:\\Windows\\Fonts';
    try {
      if (fsMod.existsSync(winFontsDir)) {
        const isBold = style === 'bold';
        const cleanNoSpace = cleanName.toLowerCase().replace(/[\s_-]/g, '');
        const files = fsMod.readdirSync(winFontsDir);
        for (const f of files) {
          const ext = pathMod.extname(f).toLowerCase();
          if (ext !== '.ttf') continue; // Only accept standalone .ttf
          const b = pathMod.basename(f, ext).toLowerCase();
          const bNorm = b.replace(/[\s_-]/g, '');
          if (bNorm.startsWith(cleanNoSpace) || cleanNoSpace.startsWith(bNorm) || bNorm.includes(cleanNoSpace)) {
            const fHasBold = b.includes('bold') || b.includes('bd') || b.includes('700');
            if ((isBold && fHasBold) || (!isBold && !fHasBold)) {
              const fullPath = pathMod.join(winFontsDir, f);
              const buf = fsMod.readFileSync(fullPath);
              if (isValidTTF(buf)) {
                return arrayBufferToBase64(buf);
              }
            }
          }
        }
      }
    } catch (e) {}
  }
  return null;
}

async function tryQueryBrowserLocalFont(cleanName, style) {
  // Prohibit querying browser local OS fonts for jsPDF embedding to prevent V8 crashes.
  return null;
}

async function tryFetchLocalPublicFont(cleanName, style) {
  if (typeof fetch !== 'function') return null;
  const isBold = style === 'bold';
  const cleanNoSpace = cleanName.toLowerCase().replace(/[\s_-]/g, '');
  const cleanUnderscore = cleanName.replace(/\s+/g, '_');

  const candidates = [
    `/fonts/${cleanUnderscore}${isBold ? '_Bold' : ''}.ttf`,
    `/fonts/${cleanUnderscore}.ttf`,
    `/fonts/${cleanName.replace(/\s+/g, '')}-${isBold ? 'Bold' : 'Regular'}.ttf`,
    `/fonts/${cleanName.replace(/\s+/g, '')}.ttf`,
    `/fonts/${cleanNoSpace}${isBold ? '_bold' : ''}.ttf`,
    `/fonts/${cleanNoSpace}.ttf`
  ];

  for (const relUrl of candidates) {
    try {
      let fetchUrl = relUrl;
      if (typeof window !== 'undefined' && window.location && relUrl.startsWith('/')) {
        if (window.location.protocol === 'http:' || window.location.protocol === 'https:') {
          fetchUrl = `${window.location.origin}${relUrl}`;
        } else {
          try {
            fetchUrl = new URL('.' + relUrl, window.location.href).href;
          } catch (e) {
            fetchUrl = relUrl;
          }
        }
      }
      const res = await fetch(fetchUrl);
      if (res.ok) {
        const buf = await res.arrayBuffer();
        if (buf && isValidTTF(buf)) {
          return arrayBufferToBase64(buf);
        }
      }
    } catch (e) {}
  }
  return null;
}

async function tryReadPublicBundleFont(cleanName, style) {
  let fsMod = null;
  let pathMod = null;

  // 1. Electron Desktop (nodeIntegration / preload)
  if (typeof window !== 'undefined' && window.require) {
    try {
      fsMod = window.require('fs');
      pathMod = window.require('path');
    } catch (e) {}
  }

  // 2. CommonJS require (Node / tests / packaged runtime)
  if (!fsMod && typeof require === 'function') {
    try {
      fsMod = require('fs');
      pathMod = require('path');
    } catch (e) {}
  }

  // 3. Dynamic ES import (modern Node runtime)
  if (!fsMod && typeof process !== 'undefined' && process.versions && process.versions.node) {
    try {
      const fsReq = await import('fs').catch(() => null);
      const pathReq = await import('path').catch(() => null);
      fsMod = fsReq?.default || fsReq;
      pathMod = pathReq?.default || pathReq;
    } catch (e) {}
  }

  if (fsMod && pathMod) {
    try {
      const publicDirs = [];

      // A. Process cwd
      if (typeof process !== 'undefined' && typeof process.cwd === 'function') {
        try {
          const cwd = process.cwd();
          publicDirs.push(
            pathMod.join(cwd, 'public', 'fonts'),
            pathMod.join(cwd, 'dist', 'fonts')
          );
        } catch (e) {}
      }

      // B. Window location or current document path in Electron
      if (typeof window !== 'undefined' && window.location && window.location.pathname) {
        try {
          let pName = decodeURIComponent(window.location.pathname);
          pName = pName.replace(/^\/([a-zA-Z]:)/, '$1');
          const appDir = pathMod.dirname(pName);
          publicDirs.push(
            pathMod.join(appDir, 'fonts'),
            pathMod.join(appDir, 'public', 'fonts'),
            pathMod.join(appDir, 'dist', 'fonts'),
            pathMod.join(appDir, '..', 'public', 'fonts'),
            pathMod.join(appDir, '..', 'dist', 'fonts')
          );
        } catch (e) {}
      }

      // C. __dirname
      if (typeof __dirname !== 'undefined') {
        publicDirs.push(
          pathMod.join(__dirname, 'fonts'),
          pathMod.join(__dirname, '../fonts'),
          pathMod.join(__dirname, '../public/fonts'),
          pathMod.join(__dirname, '../dist/fonts'),
          pathMod.join(__dirname, '../../public/fonts'),
          pathMod.join(__dirname, '../../dist/fonts')
        );
      }

      // D. Packaged Electron resourcesPath
      if (typeof process !== 'undefined' && process.resourcesPath) {
        publicDirs.push(
          pathMod.join(process.resourcesPath, 'fonts'),
          pathMod.join(process.resourcesPath, 'dist', 'fonts'),
          pathMod.join(process.resourcesPath, 'app.asar.unpacked', 'dist', 'fonts'),
          pathMod.join(process.resourcesPath, 'app.asar.unpacked', 'public', 'fonts'),
          pathMod.join(process.resourcesPath, 'app', 'dist', 'fonts'),
          pathMod.join(process.resourcesPath, 'app', 'public', 'fonts')
        );
      }

      const isBold = style === 'bold';
      const cleanNoSpace = cleanName.toLowerCase().replace(/[\s_-]/g, '');
      for (const pDir of publicDirs) {
        try {
          if (!fsMod.existsSync(pDir)) continue;
          const files = fsMod.readdirSync(pDir);
          for (const f of files) {
            const ext = pathMod.extname(f).toLowerCase();
            if (ext !== '.ttf' && ext !== '.otf') continue;
            const b = pathMod.basename(f, ext).toLowerCase();
            const bNorm = b.replace(/[\s_-]/g, '');
            if (bNorm.startsWith(cleanNoSpace) || cleanNoSpace.startsWith(bNorm) || bNorm.includes(cleanNoSpace)) {
              const fHasBold = b.includes('bold') || b.includes('bd') || b.includes('700');
              if ((isBold && fHasBold) || (!isBold && !fHasBold)) {
                const buf = fsMod.readFileSync(pathMod.join(pDir, f));
                if (isValidTTF(buf)) {
                  return arrayBufferToBase64(buf);
                }
              }
            }
          }
        } catch (dirErr) {}
      }
    } catch (e) {}
  }
  return null;
}

async function tryFetchGoogleFont(cleanName, style) {
  if (typeof fetch !== 'function') return null;
  try {
    const weightParam = style === 'bold' ? '700' : '400';
    const cssUrl = `https://fonts.googleapis.com/css2?family=${encodeURIComponent(cleanName)}:wght@${weightParam}&display=swap`;
    const cssRes = await fetch(cssUrl, {
      headers: { 'User-Agent': '' }
    });
    if (cssRes.ok) {
      const cssText = await cssRes.text();
      const urlMatch = cssText.match(/src:\s*url\((https:\/\/[^)]+\.ttf)\)/i);
      if (urlMatch && urlMatch[1]) {
        const fontRes = await fetch(urlMatch[1]);
        if (fontRes.ok) {
          const buf = await fontRes.arrayBuffer();
          if (buf && isValidTTF(buf)) {
            return arrayBufferToBase64(buf);
          }
        }
      }
    }
  } catch (err) {}
  return null;
}

export async function loadFontBase64(fontFamily, fontStyle = 'normal', appSettings = null) {
  const clean = cleanFontFamilyName(fontFamily);
  const cleanLower = clean.toLowerCase();
  if (isStandardPdfFont(cleanLower)) return null;

  const style = (fontStyle && String(fontStyle).toLowerCase().includes('bold')) ? 'bold' : 'normal';
  const cacheKey = `${cleanLower}_${style}`;

  // 1. Check in-memory cache
  if (fontCache.has(cacheKey)) {
    return fontCache.get(cacheKey);
  }

  // 2. Check custom user-loaded font data in appSettings
  if (appSettings?._customFontData && appSettings._customFontData[cacheKey]) {
    const data = appSettings._customFontData[cacheKey];
    if (isValidTTF(data)) {
      fontCache.set(cacheKey, data);
      return data;
    }
  }

  // 3. Check pre-bundled local public/fonts directory (instant offline access)
  const bundledB64 = await tryReadPublicBundleFont(clean, style);
  if (bundledB64) {
    fontCache.set(cacheKey, bundledB64);
    return bundledB64;
  }

  // 4. Check known font URLs
  const known = KNOWN_FONT_URLS[cleanLower];
  if (known) {
    const urlsToTry = [];
    const url = style === 'bold' ? known.bold : known.normal;
    const localUrl = style === 'bold' ? known.localBold : known.localNormal;
    if (localUrl) urlsToTry.push(localUrl);
    if (url && url !== localUrl) urlsToTry.push(url);

    for (const u of urlsToTry) {
      try {
        if (typeof fetch === 'function') {
          let fetchUrl = u;
          if (typeof window !== 'undefined' && window.location && u.startsWith('/')) {
            if (window.location.protocol === 'http:' || window.location.protocol === 'https:') {
              fetchUrl = `${window.location.origin}${u}`;
            } else {
              try {
                fetchUrl = new URL('.' + u, window.location.href).href;
              } catch (e) {
                fetchUrl = u;
              }
            }
          }
          const res = await fetch(fetchUrl);
          if (res.ok) {
            const buf = await res.arrayBuffer();
            if (buf && isValidTTF(buf)) {
              const b64 = arrayBufferToBase64(buf);
              fontCache.set(cacheKey, b64);
              return b64;
            }
          }
        }
      } catch (err) {
        // Continue to next fallback
      }
    }
  }

  // 4b. Check public/fonts via HTTP fetch (dynamic discovery in browser environment)
  const publicFetchB64 = await tryFetchLocalPublicFont(clean, style);
  if (publicFetchB64 && isValidTTF(publicFetchB64)) {
    fontCache.set(cacheKey, publicFetchB64);
    return publicFetchB64;
  }

  // 5. Check local OS installed fonts (Electron Desktop / Node)
  const localSysB64 = await tryReadLocalSystemFont(clean, style);
  if (localSysB64 && isValidTTF(localSysB64)) {
    fontCache.set(cacheKey, localSysB64);
    return localSysB64;
  }

  // 6. Check browser Font Access API (window.queryLocalFonts)
  const browserLocalB64 = await tryQueryBrowserLocalFont(clean, style);
  if (browserLocalB64 && isValidTTF(browserLocalB64)) {
    fontCache.set(cacheKey, browserLocalB64);
    return browserLocalB64;
  }

  // 7. Try dynamic Google Fonts API fetch for web fonts
  const googleB64 = await tryFetchGoogleFont(clean, style);
  if (googleB64 && isValidTTF(googleB64)) {
    fontCache.set(cacheKey, googleB64);
    return googleB64;
  }

  return null;
}

export function getDrawingFontFamilies(entities = [], appSettings = {}) {
  const families = new Set();

  const addFont = (fStr) => {
    if (!fStr || typeof fStr !== 'string') return;
    const clean = cleanFontFamilyName(fStr);
    if (clean && !isStandardPdfFont(clean)) {
      families.add(clean);
    }
  };

  // 0. Scan active DOM elements (definitive source of truth for UI state in DOM)
  if (typeof document !== 'undefined') {
    const domIds = [
      'globalDimFont', 'fontPm_masterFont', 'fontPm_dimFont', 'fontPm_textFont',
      'fontPm_titleFont', 'fontPm_tagFont', 'fontPm_drawingTitleFont', 'fontPm_datumFont',
      'fontPm_scheduleHeaderFont', 'fontPm_scheduleCellFont', 'fontPm_leaderFont',
      'tagFontFamily', 'doorTagFontFamily', 'windowTagFontFamily', 'roomTagFontFamily'
    ];
    for (const id of domIds) {
      try {
        const el = document.getElementById(id);
        if (el && el.value) addFont(el.value);
      } catch (e) {}
    }
  }

  // 1. Scan app typography settings
  const fs = appSettings?.fontSettings;
  if (fs) {
    addFont(fs.masterFont);
    addFont(fs.drawingTitleFont);
    addFont(fs.titleFont);
    addFont(fs.datumFont);
    addFont(fs.scheduleHeaderFont);
    addFont(fs.scheduleCellFont);
    addFont(fs.tagFont);
    addFont(fs.textFont);
    addFont(fs.leaderFont);
    addFont(fs.dimFont);
    if (fs.categories && typeof fs.categories === 'object') {
      Object.values(fs.categories).forEach(c => {
        if (c && c.font) addFont(c.font);
        if (c && c.family) addFont(c.family);
      });
    }
  }

  // Global / app-level font settings
  if (appSettings) {
    if (appSettings.globalDimFont) addFont(appSettings.globalDimFont);
    if (appSettings.font) addFont(appSettings.font);
    if (appSettings.fontFamily) addFont(appSettings.fontFamily);
    if (appSettings.titleBlock?.fontFamily) addFont(appSettings.titleBlock.fontFamily);
    if (appSettings.titleBlock?.font) addFont(appSettings.titleBlock.font);
  }

  // Window app state fallback
  if (typeof window !== 'undefined' && window.app) {
    if (window.app.globalDimFont) addFont(window.app.globalDimFont);
    if (window.app.currentFont) addFont(window.app.currentFont);
  }

  // 2. Scan tag settings font override
  if (appSettings?.tagSettings?.fontOverride) {
    addFont(appSettings.tagSettings.fontOverride);
  }
  if (appSettings?.tagSettings) {
    addFont(appSettings.tagSettings.font);
    addFont(appSettings.tagSettings.fontFamily);
    addFont(appSettings.tagSettings.doorTagFontFamily);
    addFont(appSettings.tagSettings.windowTagFontFamily);
    addFont(appSettings.tagSettings.roomTagFontFamily);
  }

  // 3. Scan annotation presets
  const presets = appSettings?.annotationPresets;
  if (presets && typeof presets === 'object') {
    Object.values(presets).forEach(p => {
      if (p && p.font) addFont(p.font);
    });
  }

  // 4. Scan entities (custom fonts actually used in drawing)
  if (Array.isArray(entities)) {
    const scanEntity = (e) => {
      if (!e) return;
      if (e.font) addFont(e.font);
      if (e.fontFamily) addFont(e.fontFamily);
      if (e.globalDimFont) addFont(e.globalDimFont);
      if (e.dimFont) addFont(e.dimFont);
      if (e.titleFont) addFont(e.titleFont);
      if (e.headerFont) addFont(e.headerFont);
      if (e.cellFont) addFont(e.cellFont);
      if (e.type === 'INSERT' && typeof e.getTransformedEntities === 'function') {
        try {
          const children = e.getTransformedEntities();
          if (Array.isArray(children)) children.forEach(scanEntity);
        } catch (_) {}
      }
    };
    entities.forEach(scanEntity);
  }

  return Array.from(families);
}

export async function registerFontInDoc(doc, fontFamily, fontStyle = 'normal', appSettings = null) {
  if (!doc || !fontFamily) return false;
  if (typeof doc.addFileToVFS !== 'function' || typeof doc.addFont !== 'function') return false;

  const cleanName = cleanFontFamilyName(fontFamily);
  if (isStandardPdfFont(cleanName)) return true;

  const style = (fontStyle && String(fontStyle).toLowerCase().includes('bold')) ? 'bold' : 'normal';

  // Check if already registered and functional in doc
  if (typeof doc.getFontList === 'function') {
    try {
      const list = doc.getFontList();
      if (list && list[cleanName] && list[cleanName].includes(style)) {
        doc.setFont(cleanName, style);
        const w = doc.getTextWidth('Ag1');
        if (typeof w === 'number' && !isNaN(w) && w > 0) {
          return true;
        }
      }
    } catch (e) {
      // Not yet functional; re-register
    }
  }

  const base64Data = await loadFontBase64(cleanName, style, appSettings);
  if (!base64Data || !isValidTTF(base64Data)) {
    return false;
  }

  const vfsName = `${cleanName.replace(/[^a-zA-Z0-9_-]/g, '')}-${style}.ttf`;
  try {
    doc.addFileToVFS(vfsName, base64Data);
    doc.addFont(vfsName, cleanName, style);

    // Validate that jsPDF can actually use this font to measure text without throwing
    if (typeof doc.setFont === 'function' && typeof doc.getTextWidth === 'function') {
      doc.setFont(cleanName, style);
      const testW = doc.getTextWidth('Ag1');
      if (typeof testW !== 'number' || isNaN(testW) || testW <= 0) {
        throw new Error('Font validation failed: invalid text width returned');
      }
    }
    return true;
  } catch (err) {
    console.warn(`[PDFFontManager] Could not register ${cleanName} in jsPDF:`, err);
    // Purge corrupted font record from jsPDF registry so subsequent lookups do not pick it
    try {
      if (typeof doc.getFontList === 'function') {
        const list = doc.getFontList();
        if (list && list[cleanName]) {
          const sIdx = list[cleanName].indexOf(style);
          if (sIdx !== -1) list[cleanName].splice(sIdx, 1);
          if (list[cleanName].length === 0) delete list[cleanName];
        }
      }
      if (doc.internal?.fonts) {
        delete doc.internal.fonts[vfsName];
        delete doc.internal.fonts[cleanName];
      }
    } catch (cleanupErr) {}
    return false;
  }
}

export async function prepareFontsForDrawing(doc, entities = [], appSettings = {}) {
  if (!doc || typeof doc.addFileToVFS !== 'function' || typeof doc.addFont !== 'function') return;

  const families = getDrawingFontFamilies(entities, appSettings);
  if (families.length === 0) return;

  for (const fam of families) {
    try {
      await registerFontInDoc(doc, fam, 'normal', appSettings);
    } catch (e) {
      console.warn(`[PDFFontManager] Error registering font ${fam} normal:`, e);
    }
    try {
      await registerFontInDoc(doc, fam, 'bold', appSettings);
    } catch (e) {
      console.warn(`[PDFFontManager] Error registering font ${fam} bold:`, e);
    }
  }
}

export function resolvePDFFontFamily(doc, rawFont, defaultStyle = 'normal') {
  if (!rawFont) return 'helvetica';
  const clean = cleanFontFamilyName(rawFont);
  if (!clean) return 'helvetica';

  const lower = clean.toLowerCase();
  if (lower === 'serif' || lower.includes('times') || lower.includes('roman')) return 'times';
  if (lower === 'monospace' || lower.includes('courier') || lower.includes('mono')) return 'courier';
  if (lower === 'sans-serif' || lower === 'helvetica' || lower === 'arial') return 'helvetica';

  if (doc && typeof doc.getFontList === 'function') {
    try {
      const list = doc.getFontList();
      if (list && typeof list === 'object') {
        const registeredKeys = Object.keys(list);
        const matchedKey = registeredKeys.find(k => {
          const kLower = k.toLowerCase();
          return kLower === lower || kLower.replace(/[\s_-]/g, '') === lower.replace(/[\s_-]/g, '');
        });
        if (matchedKey && Array.isArray(list[matchedKey])) {
          const availableStyles = list[matchedKey];
          const isBold = defaultStyle === 'bold';
          const targetStyle = (isBold && availableStyles.includes('bold')) ? 'bold' : (availableStyles.includes('normal') ? 'normal' : availableStyles[0]);
          if (targetStyle) {
            try {
              doc.setFont(matchedKey, targetStyle);
              const testW = doc.getTextWidth('Ag1');
              if (typeof testW === 'number' && !isNaN(testW) && testW > 0) {
                return matchedKey;
              }
            } catch (e) {}
          }
        }
      }
    } catch (e) {}
  }

  // Fallback heuristic based on font name
  if (lower.includes('mono') || lower.includes('consolas') || lower.includes('courier')) return 'courier';
  if (lower.includes('serif') && !lower.includes('sans-serif')) return 'times';
  return 'helvetica';
}

