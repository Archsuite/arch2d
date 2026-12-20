import { describe, it, expect, beforeEach, vi } from 'vitest';
import { PluginManager } from './PluginManager.js';

describe('Plugin Ecosystem & Modular Studios', () => {
  let mockApp;
  let pm;
  let mockLocalStorage;

  beforeEach(() => {
    // Mock LocalStorage
    mockLocalStorage = {};
    global.localStorage = {
      getItem: vi.fn((key) => mockLocalStorage[key] || null),
      setItem: vi.fn((key, val) => { mockLocalStorage[key] = String(val); }),
      removeItem: vi.fn((key) => { delete mockLocalStorage[key]; }),
      clear: vi.fn(() => { mockLocalStorage = {}; })
    };

    // Mock DOM elements
    document.body.innerHTML = `
      <div id="pluginManagerList"></div>
      <div id="pluginCountBadge"></div>
      <input type="file" id="pluginFileInput">
      <div class="ribbon-tab" data-plugin-id="arch">Architecture</div>
      <div class="ribbon-tab" data-plugin-id="struct">Structural</div>
      <div class="ribbon-tab" data-plugin-id="mep">MEP</div>
      <div class="ribbon-tab" data-plugin-id="site">Site</div>
      <div class="ribbon-tab" data-plugin-id="presenter">Presenter</div>
      <div class="ribbon-tab" data-plugin-id="ai">AI Studio</div>
      <div id="leftDockRail">
        <button data-rail-cat="arch"></button>
        <button data-rail-cat="struct"></button>
        <button data-rail-cat="mep"></button>
        <button data-rail-cat="site"></button>
        <button data-rail-cat="presenter"></button>
        <button data-rail-cat="ai"></button>
      </div>
      <div id="archToolsPanel"></div>
      <div id="structToolsPanel"></div>
      <div id="mepToolsPanel"></div>
      <div id="siteToolsPanel"></div>
      <div id="presenterToolsPanel"></div>
      <div id="aiToolsPanel"></div>
    `;

    // Mock CADApplication
    mockApp = {
      entities: [],
      render: vi.fn(),
      cmdLog: vi.fn(),
      showToast: vi.fn(),
      setTool: vi.fn(),
      switchRibbonTab: vi.fn(),
      showLeftRailPanel: vi.fn(),
      openAIStudio: vi.fn(),
      autoDimensionFloorPlan: vi.fn(),
      autoGenerateRoomFloors: vi.fn(),
      generateQuickFloorPlan: vi.fn(),
      showMCPSchemaModal: vi.fn(),
      openAISettingsModal: vi.fn(),
      openLotSurveyModal: vi.fn(),
      canvas: { toDataURL: vi.fn(() => 'data:image/png;base64,mock') }
    };

    pm = new PluginManager(mockApp);
  });

  it('initializes all 6 official discipline studios active by default', () => {
    const requiredStudios = ['arch', 'struct', 'mep', 'site', 'presenter', 'ai'];
    
    requiredStudios.forEach(id => {
      expect(pm.plugins.has(id)).toBe(true);
      const p = pm.plugins.get(id);
      expect(p.active).toBe(true);
      expect(p.builtin).toBe(true);
      expect(p.commands.length).toBeGreaterThan(0);
    });
  });

  it('ensures 3D commands and zyne3d are purged', () => {
    expect(pm.plugins.has('zyne3d')).toBe(false);
    expect(pm.plugins.has('narra3d')).toBe(false);
    expect(pm.commands.has('LAUNCH_ZYNE3D')).toBe(false);
    expect(pm.commands.has('LAUNCH_NARRA3D')).toBe(false);
    expect(pm.commands.has('VIEW3D')).toBe(false);
  });

  it('executes discipline studio commands and delegates to app tools', () => {
    // Architecture
    pm.executeCommand('WALL', []);
    expect(mockApp.setTool).toHaveBeenCalledWith('wall');

    pm.executeCommand('DOOR', []);
    expect(mockApp.setTool).toHaveBeenCalledWith('door');

    // Structural
    pm.executeCommand('BEAM', []);
    expect(mockApp.setTool).toHaveBeenCalledWith('beam');

    pm.executeCommand('FOOTING', []);
    expect(mockApp.setTool).toHaveBeenCalledWith('footing');

    // MEP
    pm.executeCommand('DUCT', []);
    expect(mockApp.setTool).toHaveBeenCalledWith('duct');

    pm.executeCommand('PIPE', []);
    expect(mockApp.setTool).toHaveBeenCalledWith('pipe');

    // Site
    pm.executeCommand('TREE', []);
    expect(mockApp.setTool).toHaveBeenCalledWith('tree');

    // AI
    pm.executeCommand('AISTUDIO', []);
    expect(mockApp.openAIStudio).toHaveBeenCalled();
  });

  it('guards panel access via isPluginPanelAllowed when a studio is toggled off', () => {
    expect(pm.isPluginPanelAllowed('arch')).toBe(true);
    
    // Toggle Architecture OFF
    pm.togglePlugin('arch', false);
    expect(pm.isPluginPanelAllowed('arch')).toBe(false);
    
    // Re-enable Architecture
    pm.togglePlugin('arch', true);
    expect(pm.isPluginPanelAllowed('arch')).toBe(true);
  });

  it('synchronizes ribbon tab and rail visibility when studios are toggled', () => {
    const archTab = document.querySelector('.ribbon-tab[data-plugin-id="arch"]');
    const archRail = document.querySelector('#leftDockRail [data-rail-cat="arch"]');

    // Initially visible
    expect(archTab.style.display).toBe('');
    expect(archRail.style.display).toBe('');

    // Toggle OFF
    pm.togglePlugin('arch', false);
    expect(archTab.style.display).toBe('none');
    expect(archRail.style.display).toBe('none');

    // Toggle ON
    pm.togglePlugin('arch', true);
    expect(archTab.style.display).toBe('');
    expect(archRail.style.display).toBe('');
  });

  it('loads and parses .npi JSON plugin packages with custom commands and tools', () => {
    const sampleNpi = JSON.stringify({
      id: 'custom_annotator',
      name: 'Custom CAD Annotator',
      version: '1.2.0',
      description: 'Places custom inspection stamps',
      primaryCmd: 'STAMP',
      commands: [{ name: 'STAMP', description: 'Place stamp' }],
      tools: [{ name: 'Stamp', cmdName: 'STAMP' }],
      code: "Plinth.registerCommand('STAMP', () => Plinth.log('Stamp placed!'));"
    });

    pm.loadPlugin('custom_annotator.npi', sampleNpi, true);

    expect(pm.plugins.has('custom_annotator')).toBe(true);
    const custom = pm.plugins.get('custom_annotator');
    expect(custom.name).toBe('Custom CAD Annotator');
    expect(custom.version).toBe('1.2.0');
    expect(custom.builtin).toBe(false);
    expect(custom.commands).toContain('STAMP');

    // Test execution of custom command
    expect(pm.executeCommand('STAMP', [])).toBe(true);
    expect(mockApp.cmdLog).toHaveBeenCalledWith('[custom_annotator] Stamp placed!');
  });

  it('persists installed custom plugins and restores them on re-initialization', () => {
    const sampleNpi = JSON.stringify({
      id: 'beam_checker',
      name: 'Beam Capacity Checker',
      version: '1.0.0',
      code: "Plinth.registerCommand('CHECKBEAM', () => Plinth.log('Beam OK'));"
    });

    pm.loadPlugin('beam_checker.npi', sampleNpi, true);
    expect(mockLocalStorage['narra2d_installed_plugins']).toBeDefined();

    // Create a new PluginManager instance simulating page reload
    const pmReloaded = new PluginManager(mockApp);
    pmReloaded.restoreCustomPlugins();

    expect(pmReloaded.plugins.has('beam_checker')).toBe(true);
    expect(pmReloaded.plugins.get('beam_checker').name).toBe('Beam Capacity Checker');
  });

  it('uninstalls custom plugins and updates persistence', () => {
    global.confirm = vi.fn(() => true);

    const sampleNpi = JSON.stringify({
      id: 'temp_helper',
      name: 'Temporary Helper',
      version: '1.0.0',
      code: ""
    });

    pm.loadPlugin('temp_helper.npi', sampleNpi, true);
    expect(pm.plugins.has('temp_helper')).toBe(true);

    pm.uninstallPlugin('temp_helper');
    expect(pm.plugins.has('temp_helper')).toBe(false);

    // Verify localStorage updated
    const saved = JSON.parse(mockLocalStorage['narra2d_installed_plugins'] || '[]');
    expect(saved.find(p => p.filename.includes('temp_helper'))).toBeUndefined();
  });

  it('routes UNINSTALLPLUGIN and UNINSTALL commands and finds plugins by name or id', () => {
    global.confirm = vi.fn(() => true);

    const sampleNpi = JSON.stringify({
      id: 'hatch_suite',
      name: 'Custom Hatch Suite',
      version: '1.0.0',
      code: ""
    });

    pm.loadPlugin('hatch_suite.npi', sampleNpi, true);
    expect(pm.plugins.has('hatch_suite')).toBe(true);

    // Test findPlugin
    expect(pm.findPlugin('hatch_suite')).toBeDefined();
    expect(pm.findPlugin('Custom Hatch Suite')).toBeDefined();
    expect(pm.findPlugin('nonexistent')).toBeNull();

    // Test command route
    pm.executeCommand('UNINSTALLPLUGIN', ['Custom Hatch Suite']);
    expect(pm.plugins.has('hatch_suite')).toBe(false);
  });

  it('handles promptUninstall when no custom plugins exist or only one exists', () => {
    global.confirm = vi.fn(() => true);
    mockApp.openPluginManagerModal = vi.fn();

    // When no custom plugins exist
    pm.promptUninstall();
    expect(mockApp.cmdLog).toHaveBeenCalledWith(expect.stringContaining('No custom plugins'));

    // When 1 custom plugin exists
    pm.loadPlugin('solo.npi', JSON.stringify({ id: 'solo', name: 'Solo Plugin' }), true);
    pm.promptUninstall();
    expect(pm.plugins.has('solo')).toBe(false);
  });
});
