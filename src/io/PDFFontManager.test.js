import { describe, it, expect, vi } from 'vitest';
import {
  cleanFontFamilyName,
  isStandardPdfFont,
  arrayBufferToBase64,
  registerCustomFontData,
  getDrawingFontFamilies,
  registerFontInDoc,
  prepareFontsForDrawing
} from './PDFFontManager.js';
import { Canvas2PDFContext } from './Canvas2PDFContext.js';

describe('PDFFontManager & Custom Font Vector PDF Export', () => {
  describe('1. cleanFontFamilyName', () => {
    it('should extract clean primary font family from complex CSS font strings and UI labels', () => {
      expect(cleanFontFamilyName("bold 12px 'Space Grotesk', Inter, sans-serif")).toBe('Space Grotesk');
      expect(cleanFontFamilyName('italic 600 14px "JetBrains Mono", monospace')).toBe('JetBrains Mono');
      expect(cleanFontFamilyName('bold 3.5px "Century Gothic", sans-serif')).toBe('Century Gothic');
      expect(cleanFontFamilyName('10px Syne')).toBe('Syne');
      expect(cleanFontFamilyName('Architxt')).toBe('Architxt');
      expect(cleanFontFamilyName('Arial, sans-serif')).toBe('Arial');
      expect(cleanFontFamilyName('Bebas Neue (Custom / Installed)')).toBe('Bebas Neue');
      expect(cleanFontFamilyName('Bebas Neue (Custom)')).toBe('Bebas Neue');
      expect(cleanFontFamilyName('"Bebas Neue", sans-serif')).toBe('Bebas Neue');
      expect(cleanFontFamilyName('Arial (Clean CAD Standard)')).toBe('Arial');
      expect(cleanFontFamilyName('')).toBe('helvetica');
      expect(cleanFontFamilyName(null)).toBe('helvetica');
    });

    it('should identify standard PDF built-in fonts', () => {
      expect(isStandardPdfFont('Helvetica')).toBe(true);
      expect(isStandardPdfFont('Courier')).toBe(true);
      expect(isStandardPdfFont('Times')).toBe(true);
      expect(isStandardPdfFont('Space Grotesk')).toBe(false);
      expect(isStandardPdfFont('JetBrains Mono')).toBe(false);
      expect(isStandardPdfFont('Century Gothic')).toBe(false);
      expect(isStandardPdfFont('Architxt')).toBe(false);
      expect(isStandardPdfFont('Bebas Neue')).toBe(false);
    });
  });

  describe('2. getDrawingFontFamilies', () => {
    it('should collect all unique custom fonts from entities and typography settings', () => {
      const entities = [
        { type: 'TEXT', font: 'Space Grotesk, Inter, sans-serif' },
        { type: 'DIMENSION', font: 'JetBrains Mono, monospace' },
        { type: 'SECTION_LINE', font: '"Century Gothic", sans-serif' },
        { type: 'ROOM', fontFamily: 'Bebas Neue (Custom / Installed)' },
        { type: 'LINE' } // no font
      ];
      const appSettings = {
        fontSettings: {
          masterFont: 'Bebas Neue (Custom / Installed)',
          datumFont: 'Space Grotesk, sans-serif',
          scheduleHeaderFont: 'Space Grotesk, sans-serif',
          scheduleCellFont: 'JetBrains Mono, monospace'
        },
        annotationPresets: {
          arch: { font: 'Architxt' }
        }
      };

      const families = getDrawingFontFamilies(entities, appSettings);
      expect(families).toContain('Space Grotesk');
      expect(families).toContain('JetBrains Mono');
      expect(families).toContain('Century Gothic');
      expect(families).toContain('Bebas Neue');
      expect(families).toContain('Architxt');
    });
  });

  describe('3. registerFontInDoc & Custom Font Embedding into jsPDF', () => {
    it('should register custom font into jsPDF VFS and font list', async () => {
      // Mock jsPDF doc instance
      const vfs = {};
      const fontList = {
        Helvetica: ['normal', 'bold'],
        Courier: ['normal', 'bold'],
        Times: ['normal', 'bold']
      };
      const mockDoc = {
        addFileToVFS: vi.fn((filename, base64) => {
          vfs[filename] = base64;
        }),
        addFont: vi.fn((filename, fontName, fontStyle) => {
          if (!fontList[fontName]) fontList[fontName] = [];
          fontList[fontName].push(fontStyle);
        }),
        getFontList: () => fontList,
        setFont: vi.fn((fontName, fontStyle) => {}),
        setFontSize: vi.fn(),
        getTextWidth: vi.fn(() => 25),
        text: vi.fn(),
        setTextColor: vi.fn()
      };

      // Register real base64 font data for Space Grotesk from bundled fonts
      const fs = await import('fs');
      const dummyBase64 = fs.readFileSync('public/fonts/SpaceGrotesk-Regular.ttf').toString('base64');
      registerCustomFontData('Space Grotesk', 'normal', dummyBase64);
      registerCustomFontData('Space Grotesk', 'bold', dummyBase64);

      const success = await registerFontInDoc(mockDoc, 'Space Grotesk', 'normal');
      expect(success).toBe(true);
      expect(mockDoc.addFileToVFS).toHaveBeenCalled();
      expect(mockDoc.addFont).toHaveBeenCalledWith(expect.stringContaining('SpaceGrotesk'), 'Space Grotesk', 'normal');
      expect(mockDoc.getFontList()['Space Grotesk']).toContain('normal');
    });
  });

  describe('4. Canvas2PDFContext Custom Font Resolution with jsPDF', () => {
    it('should resolve and apply custom registered font in Canvas2PDFContext', () => {
      const fontList = {
        Helvetica: ['normal', 'bold', 'italic', 'bolditalic'],
        Courier: ['normal', 'bold', 'italic', 'bolditalic'],
        Times: ['normal', 'bold', 'italic', 'bolditalic'],
        'Space Grotesk': ['normal', 'bold'],
        'JetBrains Mono': ['normal', 'bold'],
        'Century Gothic': ['normal', 'bold'],
        'Bebas Neue': ['normal', 'bold']
      };

      const setFontCalls = [];
      const mockDoc = {
        getFontList: () => fontList,
        setFont: vi.fn((fontName, fontStyle) => {
          setFontCalls.push({ fontName, fontStyle });
        }),
        setFontSize: vi.fn(),
        getTextWidth: vi.fn(() => 20),
        setTextColor: vi.fn(),
        text: vi.fn()
      };

      const ctx = new Canvas2PDFContext(mockDoc);

      // Test resolving Space Grotesk Bold
      ctx.font = "bold 14px 'Space Grotesk', Inter, sans-serif";
      const resolved = ctx._resolveFontFamily(ctx.font);
      expect(resolved).toBe('Space Grotesk');

      // Test fillText applying the exact registered custom font
      ctx.fillText('Architectural Floor Plan', 50, 50);
      expect(mockDoc.setFont).toHaveBeenCalledWith('Space Grotesk', 'bold');

      // Test resolving JetBrains Mono
      ctx.font = "12px 'JetBrains Mono', monospace";
      const resolvedMono = ctx._resolveFontFamily(ctx.font);
      expect(resolvedMono).toBe('JetBrains Mono');

      ctx.fillText('X: 1200, Y: 3400', 50, 70);
      expect(mockDoc.setFont).toHaveBeenCalledWith('JetBrains Mono', 'normal');

      // Test resolving Bebas Neue from custom installed font string
      ctx.font = '14px "Bebas Neue (Custom / Installed)", sans-serif';
      const resolvedBebas = ctx._resolveFontFamily(ctx.font);
      expect(resolvedBebas).toBe('Bebas Neue');

      ctx.fillText('Room 1 [ 101 ]', 50, 110);
      expect(mockDoc.setFont).toHaveBeenCalledWith('Bebas Neue', 'normal');
    });

    it('should safely fallback to standard PDF font when custom font is not registered', () => {
      const fontList = {
        Helvetica: ['normal', 'bold', 'italic', 'bolditalic'],
        Courier: ['normal', 'bold', 'italic', 'bolditalic'],
        Times: ['normal', 'bold', 'italic', 'bolditalic']
      };

      const mockDoc = {
        getFontList: () => fontList,
        setFont: vi.fn(),
        setFontSize: vi.fn(),
        getTextWidth: vi.fn(() => 15),
        setTextColor: vi.fn(),
        text: vi.fn()
      };

      const ctx = new Canvas2PDFContext(mockDoc);

      // Unregistered sans-serif font
      ctx.font = '14px UnknownArchitecturalSans, sans-serif';
      expect(ctx._resolveFontFamily(ctx.font)).toBe('helvetica');

      // Unregistered monospace font
      ctx.font = '12px UnknownCodeMono, monospace';
      expect(ctx._resolveFontFamily(ctx.font)).toBe('courier');

      // Unregistered serif font
      ctx.font = '14px UnknownSerifFont, serif';
      expect(ctx._resolveFontFamily(ctx.font)).toBe('times');
    });

    it('should load and register Bebas Neue font from local OS or web repository', async () => {
      const vfs = {};
      const fontList = { Helvetica: ['normal', 'bold'] };
      const mockDoc = {
        addFileToVFS: vi.fn((filename, base64) => { vfs[filename] = base64; }),
        addFont: vi.fn((filename, fontName, fontStyle) => {
          if (!fontList[fontName]) fontList[fontName] = [];
          fontList[fontName].push(fontStyle);
        }),
        getFontList: () => fontList
      };

      const success = await registerFontInDoc(mockDoc, 'Bebas Neue (Custom / Installed)', 'normal');
      expect(success).toBe(true);
      expect(mockDoc.addFont).toHaveBeenCalledWith(expect.stringContaining('BebasNeue'), 'Bebas Neue', 'normal');
      expect(mockDoc.getFontList()['Bebas Neue']).toContain('normal');
    });

    it('should discover fonts from active DOM elements', () => {
      // Mock document.getElementById
      const oldDoc = globalThis.document;
      globalThis.document = {
        getElementById: vi.fn((id) => {
          if (id === 'globalDimFont') return { value: 'Space Grotesk' };
          if (id === 'fontPm_masterFont') return { value: 'Syne' };
          if (id === 'doorTagFontFamily') return { value: 'JetBrains Mono' };
          return null;
        })
      };

      try {
        const families = getDrawingFontFamilies([], {});
        expect(families).toContain('Space Grotesk');
        expect(families).toContain('Syne');
        expect(families).toContain('JetBrains Mono');
      } finally {
        globalThis.document = oldDoc;
      }
    });

    it('should load and register bundled fonts (Space Grotesk, Syne, Inter, JetBrains Mono, Roboto) into jsPDF', async () => {
      const vfs = {};
      const fontList = { Helvetica: ['normal', 'bold'] };
      const mockDoc = {
        addFileToVFS: vi.fn((filename, base64) => { vfs[filename] = base64; }),
        addFont: vi.fn((filename, fontName, fontStyle) => {
          if (!fontList[fontName]) fontList[fontName] = [];
          fontList[fontName].push(fontStyle);
        }),
        getFontList: () => fontList
      };

      const fontsToTest = ['Space Grotesk', 'Syne', 'Inter', 'JetBrains Mono', 'Roboto'];
      for (const f of fontsToTest) {
        const okNormal = await registerFontInDoc(mockDoc, f, 'normal');
        expect(okNormal).toBe(true);
        expect(mockDoc.getFontList()[f]).toContain('normal');

        const okBold = await registerFontInDoc(mockDoc, f, 'bold');
        expect(okBold).toBe(true);
        expect(mockDoc.getFontList()[f]).toContain('bold');
      }
    });

    it('should load and register Chief Blueprint and architectural fonts into jsPDF', async () => {
      const vfs = {};
      const fontList = { Helvetica: ['normal', 'bold'] };
      const mockDoc = {
        addFileToVFS: vi.fn((filename, base64) => { vfs[filename] = base64; }),
        addFont: vi.fn((filename, fontName, fontStyle) => {
          if (!fontList[fontName]) fontList[fontName] = [];
          fontList[fontName].push(fontStyle);
        }),
        getFontList: () => fontList
      };

      const okNormal = await registerFontInDoc(mockDoc, 'Chief Blueprint', 'normal');
      expect(okNormal).toBe(true);
      expect(mockDoc.getFontList()['Chief Blueprint']).toContain('normal');

      const okBold = await registerFontInDoc(mockDoc, 'Chief Blueprint', 'bold');
      expect(okBold).toBe(true);
      expect(mockDoc.getFontList()['Chief Blueprint']).toContain('bold');

      // Test alias resolution in prepareFontsForDrawing
      await prepareFontsForDrawing(mockDoc, [
        { type: 'VIEWPORT', titleFont: 'Chief Blueprint' },
        { type: 'DIMENSION', font: '"Chief Blueprint", sans-serif' }
      ], {
        fontSettings: { masterFont: 'Chief Blueprint' }
      });

      expect(mockDoc.getFontList()['Chief Blueprint']).toBeDefined();
    });

    it('should render Chief Blueprint in Canvas2PDFContext without falling back to Helvetica', async () => {
      const { jsPDF } = await import('jspdf');
      const doc = new jsPDF({ unit: 'mm' });
      await prepareFontsForDrawing(doc, [{ titleFont: 'Chief Blueprint' }], { fontSettings: { masterFont: 'Chief Blueprint' } });
      
      const ctx = new Canvas2PDFContext(doc);
      ctx.font = "bold 4px 'Chief Blueprint'";
      expect(ctx._resolveFontFamily(ctx.font, 'bold')).toBe('Chief Blueprint');
      ctx.fillText('VIEWPORT 1', 20, 20);

      ctx.font = "2.2px 'Chief Blueprint'";
      expect(ctx._resolveFontFamily(ctx.font, 'normal')).toBe('Chief Blueprint');
      ctx.fillText('SCALE: 1:75', 20, 26);

      const pdfOutput = doc.output();
      expect(pdfOutput.length).toBeGreaterThan(10000);
      expect(pdfOutput).toContain('ChiefBlueprint');
    });
  });
});




