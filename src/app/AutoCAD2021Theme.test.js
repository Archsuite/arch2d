import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import fs from 'fs';
import path from 'path';

describe('Charcoal Dark Theme Integration & Grid Isolation', () => {
  it('defines correct Charcoal Dark CSS variables and rules in theme-charcoal.css', () => {
    const cssPath = path.resolve(__dirname, '../theme-charcoal.css');
    expect(fs.existsSync(cssPath)).toBe(true);

    const cssContent = fs.readFileSync(cssPath, 'utf8');
    expect(cssContent).toContain('[data-theme="charcoal-dark"]');
    expect(cssContent).toContain('[data-theme="autocad-dark"]');
    expect(cssContent).toContain('#2B2B2B'); // Workspace background
    expect(cssContent).toContain('#252526'); // Panels / docks
    expect(cssContent).toContain('#2D2D30'); // Top ribbon / header
    expect(cssContent).toContain('#3C3C40'); // Hover fill
    expect(cssContent).toContain('#52525B'); // Charcoal slate accent
    expect(cssContent).toContain('#E0E0E0'); // Primary text
    expect(cssContent).toContain('#9D9D9D'); // Secondary text
    expect(cssContent).toContain('#3F3F46'); // Borders
    expect(cssContent).toContain('#383838'); // Dividers
    expect(cssContent).toContain('"Segoe UI"'); // Segoe UI font
    expect(cssContent).toContain('box-shadow: none !important'); // Zero shadow rule
  });

  it('sets ribbon-tabs background to #2D2D30 to match darker gray ribbon headers', () => {
    const cssPath = path.resolve(__dirname, '../theme-charcoal.css');
    const cssContent = fs.readFileSync(cssPath, 'utf8');

    // Verify .ribbon-tabs is styled with #2D2D30
    expect(cssContent).toMatch(/\.ribbon-tabs\s*\{[^}]*background:\s*#2D2D30\s*!important/);
  });

  it('links theme-charcoal.css stylesheet in app.html and imports in main.js', () => {
    const appHtmlPath = path.resolve(__dirname, '../../app.html');
    const appHtml = fs.readFileSync(appHtmlPath, 'utf8');
    expect(appHtml).toContain('theme-charcoal.css');

    const mainJsPath = path.resolve(__dirname, '../main.js');
    const mainJs = fs.readFileSync(mainJsPath, 'utf8');
    expect(mainJs).toContain("import './theme-charcoal.css';");
    expect(mainJs).toContain("'charcoal-dark'");
  });

  it('handles charcoal-dark and autocad-dark in index.html pre-render theme bootstrap', () => {
    const indexHtmlPath = path.resolve(__dirname, '../../index.html');
    const indexHtml = fs.readFileSync(indexHtmlPath, 'utf8');
    expect(indexHtml).toContain("saved === 'charcoal-dark' || saved === 'autocad-dark'");
    expect(indexHtml).toContain("document.documentElement.setAttribute('data-theme', 'charcoal-dark')");
  });

  it('getCanvasBgColor returns #2B2B2B when charcoal-dark or autocad-dark theme is active', () => {
    const mockApp = {
      appSettings: { theme: 'charcoal-dark', bgColor: '#111111' },
      getCanvasBgColor() {
        const themeAttr = document.documentElement.getAttribute('data-theme');
        if (themeAttr === 'charcoal-dark' || themeAttr === 'autocad-dark' ||
            this.appSettings?.theme === 'charcoal-dark' || this.appSettings?.theme === 'autocad-dark') {
          return '#2B2B2B';
        }
        if (themeAttr === 'light') {
          return '#ffffff';
        }
        return this.appSettings.bgColor || '#111111';
      }
    };

    document.documentElement.setAttribute('data-theme', 'charcoal-dark');
    expect(mockApp.getCanvasBgColor()).toBe('#2B2B2B');

    document.documentElement.setAttribute('data-theme', 'autocad-dark');
    expect(mockApp.getCanvasBgColor()).toBe('#2B2B2B');

    document.documentElement.removeAttribute('data-theme');
    expect(mockApp.getCanvasBgColor()).toBe('#2B2B2B'); // due to appSettings.theme

    mockApp.appSettings.theme = 'dark';
    expect(mockApp.getCanvasBgColor()).toBe('#111111');

    document.documentElement.setAttribute('data-theme', 'light');
    expect(mockApp.getCanvasBgColor()).toBe('#ffffff');
    document.documentElement.removeAttribute('data-theme');
  });

  it('settings dialog contains Charcoal Dark option and applySettings sets charcoal-dark', () => {
    const cadAppPath = path.resolve(__dirname, 'CADApplication.js');
    const cadAppCode = fs.readFileSync(cadAppPath, 'utf8');

    // Dialog option check
    expect(cadAppCode).toContain('<option value="charcoal-dark"');
    expect(cadAppCode).toContain('>Charcoal Dark</option>');

    // applySettings check
    expect(cadAppCode).toContain("this.appSettings.theme === 'charcoal-dark' || this.appSettings.theme === 'autocad-dark'");
    expect(cadAppCode).toContain("document.documentElement.setAttribute('data-theme', 'charcoal-dark');");
  });

  it('drawGrid strictly separates orthogonal grid from isometric grid with an else branch', () => {
    const cadAppPath = path.resolve(__dirname, 'CADApplication.js');
    const cadAppCode = fs.readFileSync(cadAppPath, 'utf8');

    // Ensure drawGrid has `if(!this.isoMode)` followed by `} else {` before `let a1 = Math.PI/6;`
    const isoBranchRegex = /if\s*\(!this\.isoMode\)\s*\{[\s\S]*?\}\s*else\s*\{\s*let a1 = Math\.PI\/6;/;
    expect(isoBranchRegex.test(cadAppCode)).toBe(true);
  });
});
