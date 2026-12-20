/**
 * FontManager.js — Windows & System Font Detection and Architectural Font Catalog
 * Automatically detects installed fonts on user's Windows PC via Local Font Access API & Canvas Probing.
 */

export const KNOWN_WINDOWS_AND_CAD_FONTS = [
  // Architectural CAD & Technical
  { family: 'ISOCPEUR', category: 'cad', label: 'ISOCPEUR (ISO CAD)' },
  { family: 'ISOCTEUR', category: 'cad', label: 'ISOCTEUR (ISO CAD Oblique)' },
  { family: 'DIN', category: 'cad', label: 'DIN (Standard Engineering)' },
  { family: 'DIN 1451', category: 'cad', label: 'DIN 1451 Mittelschrift' },
  { family: 'Technic', category: 'cad', label: 'Technic (AutoCAD Drafting)' },
  { family: 'TechnicLite', category: 'cad', label: 'TechnicLite' },
  { family: 'Stylus BT', category: 'cad', label: 'Stylus BT (Hand Drafted)' },
  { family: 'Chief Blueprint', category: 'cad', label: 'Chief Blueprint (Architectural Hand Lettering)' },
  { family: 'CityBlueprint', category: 'cad', label: 'CityBlueprint' },
  { family: 'CountryBlueprint', category: 'cad', label: 'CountryBlueprint' },
  { family: 'Romantic', category: 'cad', label: 'Romantic' },
  { family: 'Simplex', category: 'cad', label: 'Simplex' },
  { family: 'Complex', category: 'cad', label: 'Complex' },
  { family: 'Romans', category: 'cad', label: 'Romans' },
  { family: 'Monotxt', category: 'cad', label: 'Monotxt' },
  { family: 'Architxt', category: 'cad', label: 'Architxt (Hand Lettering)' },
  { family: 'DIN Pro', category: 'cad', label: 'DIN Pro (Technical)' },
  { family: 'BankGothic', category: 'cad', label: 'BankGothic (Display Title)' },
  { family: 'Swiss 721', category: 'cad', label: 'Swiss 721 (Clean Technical)' },

  // Standard Windows Typography
  { family: 'Segoe UI', category: 'windows', label: 'Segoe UI (Windows System)' },
  { family: 'Aptos', category: 'windows', label: 'Aptos (Modern Windows)' },
  { family: 'Aptos Display', category: 'windows', label: 'Aptos Display' },
  { family: 'Bebas Neue', category: 'windows', label: 'Bebas Neue (Architectural Caps)' },
  { family: 'Arial', category: 'windows', label: 'Arial' },
  { family: 'Calibri', category: 'windows', label: 'Calibri' },
  { family: 'Cambria', category: 'windows', label: 'Cambria' },
  { family: 'Century Gothic', category: 'windows', label: 'Century Gothic' },
  { family: 'Franklin Gothic Medium', category: 'windows', label: 'Franklin Gothic' },
  { family: 'Bahnschrift', category: 'windows', label: 'Bahnschrift (DIN-like)' },
  { family: 'Candara', category: 'windows', label: 'Candara' },
  { family: 'Corbel', category: 'windows', label: 'Corbel' },
  { family: 'Constantia', category: 'windows', label: 'Constantia' },
  { family: 'Trebuchet MS', category: 'windows', label: 'Trebuchet MS' },
  { family: 'Tahoma', category: 'windows', label: 'Tahoma' },
  { family: 'Verdana', category: 'windows', label: 'Verdana' },
  { family: 'Georgia', category: 'windows', label: 'Georgia' },
  { family: 'Times New Roman', category: 'windows', label: 'Times New Roman' },
  { family: 'Palatino Linotype', category: 'windows', label: 'Palatino Linotype' },
  { family: 'Garamond', category: 'windows', label: 'Garamond' },
  { family: 'Book Antiqua', category: 'windows', label: 'Book Antiqua' },
  { family: 'Impact', category: 'windows', label: 'Impact' },

  // Monospace & Engineering
  { family: 'Consolas', category: 'mono', label: 'Consolas (Windows Mono)' },
  { family: 'Courier New', category: 'mono', label: 'Courier New' },
  { family: 'Lucida Console', category: 'mono', label: 'Lucida Console' },
  { family: 'JetBrains Mono', category: 'mono', label: 'JetBrains Mono' },
  { family: 'Fira Code', category: 'mono', label: 'Fira Code' },

  // Modern Clean Web & Architectural Sans
  { family: 'Inter', category: 'modern', label: 'Inter (Architectural Minimal)' },
  { family: 'Syne', category: 'modern', label: 'Syne (Geometric Modern)' },
  { family: 'Space Grotesk', category: 'modern', label: 'Space Grotesk' },
  { family: 'Roboto', category: 'modern', label: 'Roboto' },
  { family: 'Open Sans', category: 'modern', label: 'Open Sans' },
  { family: 'Lato', category: 'modern', label: 'Lato' },
  { family: 'Montserrat', category: 'modern', label: 'Montserrat' },
  { family: 'Plus Jakarta Sans', category: 'modern', label: 'Plus Jakarta Sans' },

  // International Windows Fonts
  { family: 'Microsoft YaHei', category: 'intl', label: 'Microsoft YaHei' },
  { family: 'SimSun', category: 'intl', label: 'SimSun' },
  { family: 'Malgun Gothic', category: 'intl', label: 'Malgun Gothic' },
  { family: 'Yu Gothic', category: 'intl', label: 'Yu Gothic' },
  { family: 'Meiryo', category: 'intl', label: 'Meiryo' }
];

export class FontManager {
  constructor() {
    this.detectedFonts = new Set();
    this.customLocalFonts = new Set();
    this.userCustomFonts = new Set();
    this.isInitialized = false;
    this._loadSavedCustomFonts();
  }

  _loadSavedCustomFonts() {
    if (typeof localStorage === 'undefined') return;
    try {
      const saved = localStorage.getItem('dsacad_custom_user_fonts');
      if (saved) {
        const arr = JSON.parse(saved);
        if (Array.isArray(arr)) {
          arr.forEach(f => {
            if (f && typeof f === 'string') {
              this.userCustomFonts.add(f.trim());
              this.detectedFonts.add(f.trim());
            }
          });
        }
      }
    } catch (e) {
      console.warn('Failed to load custom user fonts from storage:', e);
    }
  }

  _saveCustomFonts() {
    if (typeof localStorage === 'undefined') return;
    try {
      localStorage.setItem('dsacad_custom_user_fonts', JSON.stringify(Array.from(this.userCustomFonts)));
    } catch (e) {
      console.warn('Failed to save custom user fonts to storage:', e);
    }
  }

  /**
   * Add a custom font available on user PC
   */
  addCustomFont(fontFamily) {
    if (!fontFamily || typeof fontFamily !== 'string') return false;
    const cleanName = fontFamily.replace(/['",]/g, '').trim();
    if (!cleanName) return false;

    this.userCustomFonts.add(cleanName);
    this.customLocalFonts.add(cleanName);
    this.detectedFonts.add(cleanName);
    this._saveCustomFonts();
    return true;
  }

  /**
   * Probe whether a font is physically installed and rendered on this PC
   */
  isFontInstalled(fontFamily) {
    if (typeof document === 'undefined') return true;
    try {
      const testString = 'mmmmmmmmmmlli!@#$%^&*()_+1234567890';
      const testSize = '72px';
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      if (!ctx) return false;

      ctx.font = `${testSize} monospace`;
      const monoWidth = ctx.measureText(testString).width;

      ctx.font = `${testSize} sans-serif`;
      const sansWidth = ctx.measureText(testString).width;

      ctx.font = `${testSize} serif`;
      const serifWidth = ctx.measureText(testString).width;

      ctx.font = `${testSize} "${fontFamily}", monospace`;
      const testMonoWidth = ctx.measureText(testString).width;

      ctx.font = `${testSize} "${fontFamily}", sans-serif`;
      const testSansWidth = ctx.measureText(testString).width;

      ctx.font = `${testSize} "${fontFamily}", serif`;
      const testSerifWidth = ctx.measureText(testString).width;

      return (testMonoWidth !== monoWidth) || (testSansWidth !== sansWidth) || (testSerifWidth !== serifWidth);
    } catch (err) {
      return false;
    }
  }

  /**
   * Automatically detect all installed Windows system fonts and compile active font list
   */
  async detectInstalledFonts() {
    this.detectedFonts.clear();
    this._loadSavedCustomFonts();

    // 1. Try modern Windows Local Font Access API (Chromium / Electron)
    if (typeof window !== 'undefined' && 'queryLocalFonts' in window) {
      try {
        const localFonts = await window.queryLocalFonts();
        for (const fontData of localFonts) {
          if (fontData.family) {
            this.detectedFonts.add(fontData.family);
            this.customLocalFonts.add(fontData.family);
          }
        }
      } catch (e) {
        // Permission dismissed or not granted; fallback to canvas probe
      }
    }

    // 2. Probe catalog of 50+ known Windows & CAD fonts
    for (const fontItem of KNOWN_WINDOWS_AND_CAD_FONTS) {
      if (this.isFontInstalled(fontItem.family)) {
        this.detectedFonts.add(fontItem.family);
      }
    }

    // Ensure baseline universal web defaults
    ['Arial', 'Segoe UI', 'Calibri', 'Inter', 'Helvetica', 'Times New Roman', 'Courier New', 'Consolas', 'JetBrains Mono', 'Space Grotesk'].forEach(f => {
      this.detectedFonts.add(f);
    });

    this.isInitialized = true;
    return Array.from(this.detectedFonts);
  }

  /**
   * Populate a <select> dropdown with categorized, installed Windows fonts
   */
  populateFontSelect(selectEl, currentValue) {
    if (!selectEl) return;
    if (typeof document === 'undefined') return;
    const current = (currentValue || selectEl.value || 'Arial, sans-serif').trim();
    const cleanCurrent = current.replace(/['"]/g, '').toLowerCase();

    selectEl.innerHTML = '';

    let hasSelected = false;

    const createOpt = (val, label) => {
      const opt = document.createElement('option');
      opt.value = val;
      opt.textContent = label || val;
      
      const cleanVal = val.replace(/['"]/g, '').toLowerCase();
      const firstVal = cleanVal.split(',')[0].trim();
      const firstCurrent = cleanCurrent.split(',')[0].trim();

      if (!hasSelected && (val === current || cleanVal === cleanCurrent || firstVal === firstCurrent)) {
        opt.selected = true;
        hasSelected = true;
      }
      return opt;
    };

    // Category 0: User Custom Added Fonts (if any)
    if (this.userCustomFonts.size > 0) {
      const userGroup = document.createElement('optgroup');
      userGroup.label = 'User Custom Fonts';
      this.userCustomFonts.forEach(fam => {
        userGroup.appendChild(createOpt(`"${fam}", sans-serif`, `${fam} (Custom)`));
      });
      selectEl.appendChild(userGroup);
    }

    // Category 1: CAD & Architectural Fonts
    const cadGroup = document.createElement('optgroup');
    cadGroup.label = 'Architectural & CAD Drafting';
    const cadFonts = KNOWN_WINDOWS_AND_CAD_FONTS.filter(f => f.category === 'cad');
    cadFonts.forEach(f => {
      const isInst = this.detectedFonts.has(f.family);
      cadGroup.appendChild(createOpt(`"${f.family}", sans-serif`, `${f.label}${isInst ? ' [Installed]' : ''}`));
    });
    selectEl.appendChild(cadGroup);

    // Category 2: Windows System Typography
    const winGroup = document.createElement('optgroup');
    winGroup.label = 'Windows System Fonts';
    const winFonts = KNOWN_WINDOWS_AND_CAD_FONTS.filter(f => f.category === 'windows');
    winFonts.forEach(f => {
      const isInst = this.detectedFonts.has(f.family);
      winGroup.appendChild(createOpt(`"${f.family}", sans-serif`, `${f.label}${isInst ? ' [Installed]' : ''}`));
    });
    selectEl.appendChild(winGroup);

    // Category 3: Modern & Monospace
    const modGroup = document.createElement('optgroup');
    modGroup.label = 'Modern & Monospace';
    const modFonts = KNOWN_WINDOWS_AND_CAD_FONTS.filter(f => f.category === 'mono' || f.category === 'modern');
    modFonts.forEach(f => {
      const isInst = this.detectedFonts.has(f.family);
      modGroup.appendChild(createOpt(`"${f.family}", ${f.category === 'mono' ? 'monospace' : 'sans-serif'}`, `${f.label}${isInst ? ' [Installed]' : ''}`));
    });
    selectEl.appendChild(modGroup);

    // Category 4: Custom Windows PC Installed Fonts (if detected via Local Font Access API)
    if (this.customLocalFonts.size > 0) {
      const localGroup = document.createElement('optgroup');
      localGroup.label = 'Installed Windows PC Fonts';
      const sortedLocal = Array.from(this.customLocalFonts).sort();
      sortedLocal.forEach(fam => {
        if (!KNOWN_WINDOWS_AND_CAD_FONTS.some(k => k.family.toLowerCase() === fam.toLowerCase()) && !this.userCustomFonts.has(fam)) {
          localGroup.appendChild(createOpt(`"${fam}", sans-serif`, fam));
        }
      });
      if (localGroup.children.length > 0) {
        selectEl.appendChild(localGroup);
      }
    }

    // Fallback: If current value was not in any group, append it as a custom entry
    if (!hasSelected && current && current !== 'none') {
      const customOpt = document.createElement('option');
      customOpt.value = current;
      customOpt.textContent = `${current.replace(/['"]/g, '').split(',')[0]} (Current)`;
      customOpt.selected = true;
      selectEl.insertBefore(customOpt, selectEl.firstChild);
    }
  }
}

export class FastTextMetricsCache {
  constructor(maxEntries = 4096) {
    this.cache = new Map();
    this.maxEntries = maxEntries;
  }

  measureText(ctx, text, font) {
    if (!text) return { width: 0, actualBoundingBoxAscent: 0, actualBoundingBoxDescent: 0 };
    const fontStr = font || ctx.font || '12px sans-serif';
    const key = `${fontStr}__${text}`;
    
    let m = this.cache.get(key);
    if (m !== undefined) return m;

    if (font && ctx.font !== font) ctx.font = font;
    const raw = ctx.measureText(text);
    m = {
      width: raw.width,
      actualBoundingBoxAscent: raw.actualBoundingBoxAscent || 0,
      actualBoundingBoxDescent: raw.actualBoundingBoxDescent || 0
    };

    if (this.cache.size >= this.maxEntries) {
      const firstKey = this.cache.keys().next().value;
      this.cache.delete(firstKey);
    }
    this.cache.set(key, m);
    return m;
  }

  clear() {
    this.cache.clear();
  }
}

export const fastTextMetrics = new FastTextMetricsCache();
export const globalFontManager = new FontManager();
