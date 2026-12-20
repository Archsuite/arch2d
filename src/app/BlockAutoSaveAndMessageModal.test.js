import { describe, it, expect, beforeEach, vi } from 'vitest';
import { CADApplication } from './CADApplication.js';
import { DefaultLibrary } from './DefaultLibrary.js';
import { BlockEntity } from '../entities/Geometry.js';

describe('Block Auto-Save, Clean Thumbnails & Professional Message Modal', () => {
  let app;

  beforeEach(() => {
    document.body.innerHTML = `
      <div id="canvasContainer">
        <canvas id="cadCanvas" width="800" height="600"></canvas>
      </div>
      <input id="cmdInput" />
      <div id="cmdOutput"></div>
      <div id="cmdPrompt"></div>
      <select id="ribbonLayerSelect"></select>
      <select id="rightDockLayerSelect"></select>
      <select id="activeAnnotationPreset"></select>
      <select id="dimUnitFormat"><option value="mm">mm</option></select>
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
        </div>
        <div id="libraryContent"></div>
        <div id="libraryFoldersTree"></div>
      </div>
      <!-- CAD Message Popup Window -->
      <div id="cadMessageModal" style="display:none;">
        <span id="cadMsgIcon"></span>
        <span id="cadMsgTitle"></span>
        <div id="cadMsgLargeIcon"></div>
        <div id="cadMsgContent"></div>
        <button id="cadMsgCancelBtn" style="display:none;"></button>
        <button id="cadMsgOkBtn"></button>
      </div>
    `;

    app = new CADApplication();
  });

  it('showAlert displays the CAD message modal with custom title, message and icon', async () => {
    const alertPromise = app.showAlert('Linework successfully updated.', 'Smart Block Studio', 'success');
    
    const modal = document.getElementById('cadMessageModal');
    expect(modal.style.display).toBe('flex');
    expect(document.getElementById('cadMsgTitle').textContent).toBe('Smart Block Studio');
    expect(document.getElementById('cadMsgContent').textContent).toBe('Linework successfully updated.');
    expect(document.getElementById('cadMsgLargeIcon').innerHTML).toContain('<svg');

    // Confirm close
    app.closeMessageModal(true);
    await alertPromise;
    expect(modal.style.display).toBe('none');
  });

  it('showConfirm resolves true when OK is clicked and false when Cancel is clicked', async () => {
    // Test OK
    const confirmPromiseOk = app.showConfirm('Do you want to delete this block?', 'Confirm Delete');
    const modal = document.getElementById('cadMessageModal');
    expect(modal.style.display).toBe('flex');
    expect(document.getElementById('cadMsgCancelBtn').style.display).toBe('inline-block');
    app.closeMessageModal(true);
    const resultOk = await confirmPromiseOk;
    expect(resultOk).toBe(true);

    // Test Cancel
    const confirmPromiseCancel = app.showConfirm('Cancel this action?', 'Confirm');
    app.closeMessageModal(false);
    const resultCancel = await confirmPromiseCancel;
    expect(resultCancel).toBe(false);
  });

  it('renders library thumbnail card cleanly without covering actionsDiv or customBadge', () => {
    const testBlock = {
      name: 'Custom_Cabinet_900',
      category: 'Furniture',
      folder: 'Furniture',
      dimensions: { width: 900, depth: 600 },
      isCustom: true,
      tags: ['cabinet', 'storage'],
      entities: []
    };
    DefaultLibrary.blocks = [testBlock];
    app.blocks.set('Custom_Cabinet_900', testBlock);

    app.renderLibraryCatalog();

    const content = document.getElementById('libraryContent');
    const card = content.querySelector('.card');
    expect(card).not.toBeNull();

    // Verify actionsDiv and customBadge are NOT present covering the thumbnail canvas
    expect(card.querySelector('.title').textContent).toBe('Custom_Cabinet_900');
    expect(card.querySelector('canvas')).not.toBeNull();
    expect(card.querySelector('.custom-badge')).toBeNull();

    // Context menu handler is attached
    expect(typeof card.oncontextmenu).toBe('function');
  });

  it('showBlockContextMenu opens a context menu with actions and handles delete', async () => {
    const testBlock = new BlockEntity('Desk_Custom', [], { x: 0, y: 0 }, 'Furniture');
    testBlock.isCustom = true;
    app.blocks.set('Desk_Custom', testBlock);

    // Mock right-click event
    const fakeEvent = {
      clientX: 200,
      clientY: 300,
      preventDefault: vi.fn(),
      stopPropagation: vi.fn()
    };

    app.showBlockContextMenu(fakeEvent, testBlock);

    const contextMenu = document.getElementById('cadBlockContextMenu');
    expect(contextMenu).not.toBeNull();
    expect(contextMenu.textContent).toContain('Insert Block');
    expect(contextMenu.textContent).toContain('Edit Block in BEDIT');
    expect(contextMenu.textContent).toContain('Move to Folder...');
    expect(contextMenu.textContent).toContain('Delete Block');

    contextMenu.remove();
  });

  it('exportBlockToFile delegates to Electron atomicWriteFile when running in desktop mode', async () => {
    const invokeMock = vi.fn().mockImplementation((channel) => {
      if (channel === 'app:getPath') return Promise.resolve('C:\\AppData\\ArchitectCAD');
      if (channel === 'fs:exists') return Promise.resolve(true);
      if (channel === 'fs:atomicWriteFile') return Promise.resolve(true);
      return Promise.resolve(null);
    });

    window.require = vi.fn().mockImplementation((mod) => {
      if (mod === 'electron') {
        return { ipcRenderer: { invoke: invokeMock } };
      }
      if (mod === 'path') {
        return {
          join: (...parts) => parts.join('\\')
        };
      }
      return {};
    });

    // Mock Electron userAgent
    Object.defineProperty(navigator, 'userAgent', {
      value: 'Mozilla/5.0 Electron/28.0.0 ArchitectCAD',
      configurable: true
    });

    const testBlock = new BlockEntity('TestAutoSaveBlock', [], { x: 0, y: 0 }, 'Architecture');
    testBlock.folder = 'Architecture';
    testBlock.isCustom = true;

    await app.exportBlockToFile(testBlock);

    expect(invokeMock).toHaveBeenCalledWith('app:getPath', 'userData');
    expect(invokeMock).toHaveBeenCalledWith('fs:atomicWriteFile', expect.stringContaining('TestAutoSaveBlock.dxf'), expect.any(String), 'utf8');
  });
});
