import { describe, it, expect, beforeEach, vi } from 'vitest';
import { CADApplication } from './CADApplication.js';
import { DefaultLibrary } from './DefaultLibrary.js';

describe('Object Library: AutoCAD Professional Icon & UI Redesign', () => {
  let app;

  beforeEach(() => {
    document.body.innerHTML = `
      <div id="libraryToolsPanel">
        <button id="libScopeTab_standard" class="color-tab-btn active"></button>
        <span id="libStandardCountBadge">0</span>
        <button id="libScopeTab_indrawing" class="color-tab-btn"></button>
        <span id="libInDrawingCountBadge">0</span>
        <button id="libDensityBtn"></button>
        <button id="libNewBlockBtn"></button>
        <input type="text" id="librarySearchInput" />
        <select id="libraryCategorySelect"></select>
        <div id="libraryCategoryPills"></div>
        <div id="libraryQuickChips">
          <button class="quick-chip-btn fav-chip" data-tag="favorite"></button>
          <button class="quick-chip-btn" data-tag="desk"></button>
          <button class="quick-chip-btn" data-tag="table"></button>
        </div>
        <div id="libraryContent"></div>
      </div>
      <canvas id="cadCanvas" width="800" height="600"></canvas>
      <input id="cmdInput" />
      <div id="cmdOutput"></div>
      <div id="cmdPrompt"></div>
      <select id="ribbonLayerSelect"></select>
      <select id="rightDockLayerSelect"></select>
      <select id="activeAnnotationPreset"></select>
      <select id="dimUnitFormat"><option value="mm">mm</option></select>
    `;

    app = new CADApplication();
    DefaultLibrary.blocks = [
      {
        name: 'Office Desk Standard',
        category: 'Furniture',
        folder: 'Furniture',
        dimensions: { width: 1400, depth: 700 },
        tags: ['desk', 'office'],
        entities: []
      }
    ];
  });

  it('renders category pills with thin-line SVG icons and clean Favorites label', () => {
    app.renderLibraryCatalog();

    const pillsContainer = document.getElementById('libraryCategoryPills');
    expect(pillsContainer).not.toBeNull();
    const pills = Array.from(pillsContainer.querySelectorAll('.lib-pill-btn'));
    expect(pills.length).toBeGreaterThan(0);

    // Verify 'Favorites' pill exists and does not use raw emoji/text star
    const favPill = pills.find(p => p.textContent.includes('Favorites'));
    expect(favPill).toBeDefined();
    expect(favPill.innerHTML).toContain('svg');
    expect(favPill.innerHTML).toContain('#f97316');
    expect(favPill.textContent).not.toContain('★');

    // Verify 'All' pill has thin-line SVG with #38bdf8 accent
    const allPill = pills.find(p => p.textContent.includes('All'));
    expect(allPill).toBeDefined();
    expect(allPill.innerHTML).toContain('#38bdf8');
  });

  it('filters by quick tag and toggles favorites seamlessly', () => {
    app.renderLibraryCatalog();

    // Trigger favorite quick tag
    app.filterLibraryQuickTag('favorite');
    expect(app.activeLibraryCategory).toBe('Favorites');

    // Toggle off back to All
    app.filterLibraryQuickTag('favorite');
    expect(app.activeLibraryCategory).toBe('All');

    // Filter by desk tag
    app.filterLibraryQuickTag('desk');
    expect(app.librarySearchQuery).toBe('desk');
  });

  it('renders card favorite toggle using vector SVG star with theme-aware styling', () => {
    app.renderLibraryCatalog();

    const contentContainer = document.getElementById('libraryContent');
    const cards = Array.from(contentContainer.querySelectorAll('.card'));
    expect(cards.length).toBeGreaterThan(0);

    const firstCard = cards[0];
    const favBtn = firstCard.querySelector('.block-fav-btn');
    expect(favBtn).not.toBeNull();
    // Star must be an SVG icon, not raw unicode character
    expect(favBtn.innerHTML).toContain('<svg');
    expect(favBtn.innerHTML).not.toContain('★');

    // Toggle favorite
    const blockName = firstCard.querySelector('.title').textContent;
    app.toggleFavoriteBlock(blockName);
    expect(app.favoriteBlocks.has(blockName)).toBe(true);

    // Re-render and check that the button now has the favorited class and orange fill
    app.renderLibraryCatalog();
    const updatedCard = document.getElementById('libraryContent').querySelector('.card');
    const updatedFavBtn = updatedCard.querySelector('.block-fav-btn');
    expect(updatedFavBtn.classList.contains('favorited')).toBe(true);
    expect(updatedFavBtn.innerHTML).toContain('#f97316');
  });

  it('switches library scope and synchronizes count badge styling', () => {
    app.switchLibraryScope('indrawing');
    expect(app.activeLibraryScope).toBe('indrawing');

    const badgeInD = document.getElementById('libInDrawingCountBadge');
    expect(badgeInD.style.color).toBe('var(--text-primary)');

    app.switchLibraryScope('standard');
    expect(app.activeLibraryScope).toBe('standard');

    const badgeStd = document.getElementById('libStandardCountBadge');
    expect(badgeStd.style.color).toBe('var(--text-primary)');
  });
});
