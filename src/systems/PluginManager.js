export class PluginManager {
  constructor(app) {
    this.app = app;
    this.plugins = new Map(); // id -> { id, name, description, version, builtin, tools, commands, active, token, iconSvg, primaryCmd }
    this.commands = new Map(); // cmd -> { pluginId, callback }
    this.activePluginId = null;
    this.searchQuery = '';
    
    // Listen for file uploads
    const fileInput = document.getElementById('pluginFileInput');
    if (fileInput) {
      fileInput.addEventListener('change', (e) => {
        if (e.target.files.length > 0) {
          const file = e.target.files[0];
          const reader = new FileReader();
          reader.onload = (ev) => {
            this.loadPlugin(file.name, ev.target.result);
          };
          reader.readAsText(file);
        }
        fileInput.value = '';
      });
    }

    // Initialize built-in core studios (arch, struct, mep, site, presenter, ai)
    this.initBuiltinPlugins();
    this.syncRailVisibility();

    // Initial restore of custom installed plugins and saved status
    // Note: arch-manage files are NOT auto-loaded into the Plugin Manager.
    // The Plugin Manager starts EMPTY by default until a plugin is explicitly installed.
    setTimeout(() => {
      this.restoreCustomPlugins();
      this.restoreSavedStatus();
      this.updatePluginUI();
    }, 120);
  }

  initBuiltinPlugins() {
    // 1. Architecture Studio
    const archId = 'arch';
    this.plugins.set(archId, {
      id: archId,
      name: 'Architecture Studio',
      description: 'Parametric walls, doors, windows, stairs, roofs, ceilings, room tags & automated area schedules.',
      version: 'v1.0',
      builtin: true,
      ribbonTab: 'Architecture',
      railCat: 'arch',
      iconSvg: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M3 21h18M5 21V7l7-4 7 4v14M9 10h2v3H9zm4 0h2v3h-2zm-4 5h2v3H9zm4 0h2v3h-2z"/></svg>`,
      primaryCmd: 'WALL',
      tools: [
        { iconSvg: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="4" width="18" height="16" rx="2"/><line x1="3" y1="10" x2="21" y2="10"/><line x1="3" y1="16" x2="21" y2="16"/></svg>`, tooltip: 'Parametric Wall (WALL)', cmdName: 'WALL' }
      ],
      commands: ['WALL', 'AUTOWALL', 'DOOR', 'WINDOW', 'STAIR', 'ROOF', 'CEILING', 'ROOM', 'ROOMTAG', 'ARCHSCHEDULE'],
      active: false,
      token: null
    });
    this.commands.set('WALL', { pluginId: archId, callback: () => this.app.setTool('wall') });
    this.commands.set('AUTOWALL', { pluginId: archId, callback: () => this.app.setTool('autowall') });
    this.commands.set('DOOR', { pluginId: archId, callback: () => this.app.setTool('door') });
    this.commands.set('WINDOW', { pluginId: archId, callback: () => this.app.setTool('window') });
    this.commands.set('STAIR', { pluginId: archId, callback: () => this.app.setTool('stair') });
    this.commands.set('ROOF', { pluginId: archId, callback: () => this.app.setTool('roof') });
    this.commands.set('ROOM', { pluginId: archId, callback: () => this.app.setTool('room') });
    this.commands.set('ROOMTAG', { pluginId: archId, callback: () => this.app.setTool('roomTag') });
    this.commands.set('ARCHSCHEDULE', { pluginId: archId, callback: () => (this.app.generateRoomAreaSchedule ? this.app.generateRoomAreaSchedule() : null) });

    // 2. Structural Studio
    const structId = 'struct';
    this.plugins.set(structId, {
      id: structId,
      name: 'Structural Studio',
      description: 'Parametric beams, structural columns, foundation footings, trusses, rebar detailing & grid matrices.',
      version: 'v1.0',
      builtin: true,
      ribbonTab: 'Structural',
      railCat: 'struct',
      iconSvg: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="3" width="18" height="18" rx="1"/><path d="M3 9h18M3 15h18M9 3v18M15 3v18"/></svg>`,
      primaryCmd: 'BEAM',
      tools: [
        { iconSvg: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M4 6h16M4 18h16M12 6v12"/></svg>`, tooltip: 'Parametric Beam (BEAM)', cmdName: 'BEAM' }
      ],
      commands: ['BEAM', 'COLUMN', 'STRUCTCOL', 'FOOTING', 'TRUSS', 'REBAR', 'GRIDMATRIX', 'STRUCTSCHEDULE'],
      active: false,
      token: null
    });
    this.commands.set('BEAM', { pluginId: structId, callback: () => this.app.setTool('beam') });
    this.commands.set('COLUMN', { pluginId: structId, callback: () => this.app.setTool('column') });
    this.commands.set('STRUCTCOL', { pluginId: structId, callback: () => this.app.setTool('column') });
    this.commands.set('FOOTING', { pluginId: structId, callback: () => this.app.setTool('footing') });
    this.commands.set('TRUSS', { pluginId: structId, callback: () => this.app.setTool('truss') });
    this.commands.set('REBAR', { pluginId: structId, callback: () => this.app.setTool('rebar') });

    // 3. MEP Engineering Studio
    const mepId = 'mep';
    this.plugins.set(mepId, {
      id: mepId,
      name: 'MEP Engineering Studio',
      description: 'HVAC ducting & sizing runs, fire sprinkler matrix, plumbing piping networks & electrical distribution panels.',
      version: 'v1.0',
      builtin: true,
      ribbonTab: 'MEP',
      railCat: 'mep',
      iconSvg: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M4 12h16M12 4v16M8 8l8 8M16 8l-8 8"/></svg>`,
      primaryCmd: 'DUCT',
      tools: [
        { iconSvg: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="6" width="18" height="12" rx="1"/><line x1="3" y1="12" x2="21" y2="12"/></svg>`, tooltip: 'HVAC Duct (DUCT)', cmdName: 'DUCT' }
      ],
      commands: ['DUCT', 'PIPE', 'SPRINKLER', 'ELECTRICALPANEL'],
      active: false,
      token: null
    });
    this.commands.set('DUCT', { pluginId: mepId, callback: () => this.app.setTool('duct') });
    this.commands.set('PIPE', { pluginId: mepId, callback: () => this.app.setTool('pipe') });
    this.commands.set('SPRINKLER', { pluginId: mepId, callback: () => this.app.setTool('sprinkler') });
    this.commands.set('ELECTRICALPANEL', { pluginId: mepId, callback: () => this.app.setTool('electricalPanel') });

    // 4. Site & Landscape Studio
    const siteId = 'site';
    this.plugins.set(siteId, {
      id: siteId,
      name: 'Site & Landscape Studio',
      description: 'Plan-view trees, planting beds, hardscape, lot boundary survey studio, metes & bounds & true north arrows.',
      version: 'v1.0',
      builtin: true,
      ribbonTab: 'Site',
      railCat: 'site',
      iconSvg: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="10" r="7"/><path d="M12 17v5M9 22h6"/></svg>`,
      primaryCmd: 'TREE',
      tools: [
        { iconSvg: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="10" r="7"/><path d="M12 17v5M9 22h6"/></svg>`, tooltip: 'Landscape Tree (TREE)', cmdName: 'TREE' }
      ],
      commands: ['TREE', 'LOTSURVEY', 'NORTHARROW'],
      active: false,
      token: null
    });
    this.commands.set('TREE', { pluginId: siteId, callback: () => this.app.setTool('tree') });
    this.commands.set('LOTSURVEY', { pluginId: siteId, callback: () => (this.app.openLotSurveyModal ? this.app.openLotSurveyModal() : this.app.setTool('lot')) });
    this.commands.set('NORTHARROW', { pluginId: siteId, callback: () => this.app.setTool('northArrow') });

    // 5. Presenter & Portfolio Studio
    const presId = 'presenter';
    this.plugins.set(presId, {
      id: presId,
      name: 'Presenter & Portfolio Studio',
      description: 'Presentation cards, pill badges, hexagons, vector drop shadows, media asset tray & portfolio board alignment.',
      version: 'v1.0',
      builtin: true,
      ribbonTab: 'Presenter',
      railCat: 'presenter',
      iconSvg: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg>`,
      primaryCmd: 'PRESENTER',
      tools: [
        { iconSvg: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="3" width="18" height="18" rx="2"/></svg>`, tooltip: 'Presenter Suite', cmdName: 'PRESENTER' }
      ],
      commands: ['PRESENTER', 'MEDIATRAY', 'UPLOADMEDIA'],
      active: false,
      token: null
    });
    this.commands.set('PRESENTER', { pluginId: presId, callback: () => this.app.switchRibbonTab('Presenter') });
    this.commands.set('MEDIATRAY', { pluginId: presId, callback: () => this.app.showLeftRailPanel('presenter') });

    // 6. AI Architecture Studio Suite
    const aiId = 'ai';
    this.plugins.set(aiId, {
      id: aiId,
      name: 'AI Architecture Studio',
      description: 'Generative floor plan synthesizer, automated dimensioning, floor textures & Model Context Protocol (MCP) schema engine.',
      version: 'v2.4',
      builtin: true,
      ribbonTab: 'AIStudio',
      railCat: 'ai',
      iconSvg: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 2l2.4 7.2L22 12l-7.6 2.8L12 22l-2.4-7.2L2 12l7.6-2.8L12 2z"/><path d="M19 3l1 3 3 1-3 1-1 3-1-3-3-1 3-1 1-3z"/></svg>`,
      primaryCmd: 'AISTUDIO',
      tools: [
        { iconSvg: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 2l2.4 7.2L22 12l-7.6 2.8L12 22l-2.4-7.2L2 12l7.6-2.8L12 2z"/><path d="M19 3l1 3 3 1-3 1-1 3-1-3-3-1 3-1 1-3z"/></svg>`, tooltip: 'AI Studio Suite', cmdName: 'AISTUDIO' }
      ],
      commands: ['AISTUDIO', 'AIPLAN_BUNGALOW', 'AIPLAN_VILLA', 'AIPLAN_URBAN', 'AIPLAN_LOFT', 'AIPLAN_OFFICE', 'AUTODIM', 'AUTOFLOOR', 'MCPSCHEMA', 'AISETTINGS'],
      active: true,
      token: null
    });
    this.commands.set('AISTUDIO', { pluginId: aiId, callback: () => this.app.openAIStudio() });
    this.commands.set('AIPLAN_BUNGALOW', { pluginId: aiId, callback: () => this.app.generateQuickFloorPlan('bungalow_3bed') });
    this.commands.set('AIPLAN_VILLA', { pluginId: aiId, callback: () => this.app.generateQuickFloorPlan('modern_villa') });
    this.commands.set('AIPLAN_URBAN', { pluginId: aiId, callback: () => this.app.generateQuickFloorPlan('compact_urban') });
    this.commands.set('AIPLAN_LOFT', { pluginId: aiId, callback: () => this.app.generateQuickFloorPlan('studio_loft') });
    this.commands.set('AIPLAN_OFFICE', { pluginId: aiId, callback: () => this.app.generateQuickFloorPlan('office_suite') });
    this.commands.set('AUTODIM', { pluginId: aiId, callback: () => this.app.autoDimensionFloorPlan() });
    this.commands.set('AUTOFLOOR', { pluginId: aiId, callback: () => this.app.autoGenerateRoomFloors() });
    this.commands.set('MCPSCHEMA', { pluginId: aiId, callback: () => this.app.showMCPSchemaModal() });
    this.commands.set('AISETTINGS', { pluginId: aiId, callback: () => this.app.openAISettingsModal() });

    // 7. Annotation & Scale Preset Manager (optional plugin, disabled by default in web app)
    const presetsId = 'presets';
    this.plugins.set(presetsId, {
      id: presetsId,
      name: 'Annotation & Scale Preset Manager',
      description: 'Manage dimension styles, typography & fonts, tags & badges, datums & callouts, draw order, and model/layout selection highlighting presets.',
      version: 'v1.0',
      builtin: true,
      iconSvg: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><line x1="4" y1="21" x2="4" y2="14"/><line x1="4" y1="10" x2="4" y2="3"/><line x1="12" y1="21" x2="12" y2="12"/><line x1="12" y1="8" x2="12" y2="3"/><line x1="20" y1="21" x2="20" y2="16"/><line x1="20" y1="12" x2="20" y2="3"/></svg>`,
      primaryCmd: 'PRESETMANAGER',
      tools: [],
      commands: ['PRESETMANAGER'],
      active: false,
      token: null
    });
    this.commands.set('PRESETMANAGER', { pluginId: presetsId, callback: () => (this.app.openPresetModal ? this.app.openPresetModal() : null) });

    // Plugin Uninstaller Commands
    const handleUninstallCmd = (args) => {
      const target = Array.isArray(args) ? args.join(' ').trim() : (args || '');
      if (target) {
        this.uninstallPlugin(target);
      } else {
        this.promptUninstall();
      }
    };
    this.commands.set('UNINSTALLPLUGIN', { pluginId: 'core', callback: handleUninstallCmd });
    this.commands.set('UNINSTALL_PLUGIN', { pluginId: 'core', callback: handleUninstallCmd });
    this.commands.set('PLUGIN_UNINSTALL', { pluginId: 'core', callback: handleUninstallCmd });
    this.commands.set('PLUGINUNINSTALL', { pluginId: 'core', callback: handleUninstallCmd });
    this.commands.set('UNINSTALL', { pluginId: 'core', callback: handleUninstallCmd });
  }

  restoreSavedStatus() {
    try {
      const saved = localStorage.getItem('narra2d_plugins_enabled') || localStorage.getItem('zynecad_plugins_enabled');
      if (saved) {
        const statusMap = JSON.parse(saved);
        Object.entries(statusMap).forEach(([id, isActive]) => {
          if (this.plugins.has(id)) {
            this.plugins.get(id).active = !!isActive;
          }
        });
      }
    } catch (e) {
      console.warn("Failed to load plugin status:", e);
    }
    this.syncRailVisibility();
  }

  syncRailVisibility() {
    const PLUGIN_DOM_MAP = {
      'arch': { ribbonTabs: ['Architecture'], railCats: ['arch'], leftPanels: ['archToolsPanel'] },
      'struct': { ribbonTabs: ['Structural'], railCats: ['struct'], leftPanels: ['structToolsPanel'] },
      'mep': { ribbonTabs: ['MEP'], railCats: ['mep'], leftPanels: ['mepToolsPanel'] },
      'site': { ribbonTabs: ['Site'], railCats: ['site'], leftPanels: ['siteToolsPanel'] },
      'presenter': { ribbonTabs: ['Presenter'], railCats: ['presenter'], leftPanels: ['presenterToolsPanel'] },
      'ai': { ribbonTabs: ['AIStudio'], railCats: ['ai'], leftPanels: ['aiToolsPanel'], dockGroups: ['aistudio'] },
      'presets': { triggerSelector: '[data-plugin-id="presets"]' }
    };

    this.plugins.forEach((plugin, id) => {
      const isActive = plugin.active !== false;
      const map = PLUGIN_DOM_MAP[id];

      if (map) {
        if (map.triggerSelector) {
          document.querySelectorAll(map.triggerSelector).forEach(el => {
            el.style.display = isActive ? '' : 'none';
          });
          document.querySelectorAll('[data-preset-locked="true"]').forEach(el => {
            el.disabled = !isActive;
            el.style.opacity = isActive ? '' : '0.45';
            el.style.cursor = isActive ? '' : 'not-allowed';
            el.title = isActive
              ? 'Annotation & Scale Preset'
              : 'Install Annotation & Scale Preset Manager plugin to unlock';
          });
        }
        if (map.ribbonTabs) {
          map.ribbonTabs.forEach(tabName => {
            const tabEl = document.querySelector(`.ribbon-tab[data-plugin-id="${id}"]`) ||
                          Array.from(document.querySelectorAll('.ribbon-tab')).find(el => {
                            const txt = el.textContent.trim().toLowerCase();
                            return txt === tabName.toLowerCase() || (tabName === 'AIStudio' && txt === 'ai studio');
                          });
            if (tabEl) {
              tabEl.style.display = isActive ? '' : 'none';
              if (!isActive && tabEl.classList.contains('active') && this.app.switchRibbonTab) {
                this.app.switchRibbonTab('Home');
              }
            }
          });
        }
        if (map.railCats) {
          map.railCats.forEach(cat => {
            const railBtn = document.querySelector(`#leftDockRail [data-rail-cat="${cat}"]`);
            if (railBtn) {
              railBtn.style.display = isActive ? '' : 'none';
            }
          });
        }
        if (map.leftPanels) {
          map.leftPanels.forEach(panelId => {
            const panel = document.getElementById(panelId);
            if (panel && !isActive) {
              panel.style.display = 'none';
            }
          });
        }
      } else {
        const railBtn = document.querySelector(`#leftDockRail [data-rail-cat="${id}"]`);
        if (railBtn) {
          railBtn.style.opacity = isActive ? '1' : '0.35';
          railBtn.style.pointerEvents = isActive ? '' : 'none';
        }
      }
    });
  }

  isPluginPanelAllowed(category) {
    const PANEL_TO_PLUGIN = {
      'arch': 'arch',
      'struct': 'struct',
      'mep': 'mep',
      'site': 'site',
      'presenter': 'presenter',
      'ai': 'ai'
    };
    const pluginId = PANEL_TO_PLUGIN[category];
    if (!pluginId) return true; // not a mapped plugin panel (e.g. 'cad', 'library', 'plugin')
    const plugin = this.plugins.get(pluginId);
    if (!plugin || plugin.active === false) {
      if (this.app.showToast) {
        this.app.showToast(`Workspace "${plugin ? plugin.name : pluginId}" is disabled.`, 'info');
      }
      if (this.app.showLeftRailPanel) {
        setTimeout(() => this.app.showLeftRailPanel('cad'), 50);
      }
      return false;
    }
    return true;
  }

  getPlinthAPI(pluginId) {
    const app = this.app;
    const pm = this;
    return {
      registerCommand: (cmdName, callback) => {
        const cUpper = cmdName.toUpperCase();
        pm.commands.set(cUpper, { pluginId, callback });
        if (pm.plugins.has(pluginId)) {
          const p = pm.plugins.get(pluginId);
          if (!p.commands.includes(cUpper)) p.commands.push(cUpper);
        }
      },
      addToolButton: (iconSvg, tooltip, cmdName) => {
        if (pm.plugins.has(pluginId)) {
          pm.plugins.get(pluginId).tools.push({ iconSvg, tooltip, cmdName });
          pm.updatePluginUI();
        }
      },
      promptToken: (message) => {
        const token = prompt(`${message}\n\nEnter API Token:`, pm.plugins.get(pluginId)?.token || '');
        if (token !== null && pm.plugins.has(pluginId)) {
          pm.plugins.get(pluginId).token = token;
          return token;
        }
        return null;
      },
      getToken: () => pm.plugins.get(pluginId)?.token,
      getCanvasSnapshot: () => app.canvas ? app.canvas.toDataURL('image/png') : null,
      insertImage: (base64, x, y, width, height) => {
         const img = new Image();
         img.onload = () => {
             const e = { type: 'IMAGE', image: img, x, y, width, height };
             app.entities.push(e);
             app.render();
         };
         img.src = base64;
      },
      log: (msg) => app.cmdLog(`[${pluginId}] ${msg}`),
      getEntities: () => app.entities || [],
      addEntity: (e) => { if (app.entities) { app.entities.push(e); app.render(); } }
    };
  }

  loadPlugin(filename, rawContent, shouldPersist = true) {
    let isJsonPackage = filename.endsWith('.npi') || filename.endsWith('.json');
    let packageData = null;
    if (!filename.endsWith('.js')) {
      try {
        packageData = JSON.parse(rawContent);
        isJsonPackage = true;
      } catch (e) {
        // Not JSON, treat as raw JS code
      }
    }

    let pluginId, friendlyName, description, version, iconSvg, primaryCmd, code;

    if (isJsonPackage && packageData) {
      pluginId = (packageData.id || filename.replace(/\.(npi|json)$/i, '')).toLowerCase().replace(/[^a-z0-9_-]/g, '_');
      friendlyName = packageData.name || filename.replace(/\.(npi|json)$/i, '');
      description = packageData.description || 'Custom plugin package.';
      version = packageData.version || 'v1.0';
      iconSvg = packageData.icon || packageData.iconSvg || `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M19.439 7.85c0-1.571-1.274-2.85-2.846-2.85h-1.593v-1.15a2.85 2.85 0 0 0-5.7 0v1.15H7.707c-1.572 0-2.846 1.279-2.846 2.85v1.593h1.15a2.85 2.85 0 0 1 0 5.7h-1.15v1.593c0 1.572 1.274 2.85 2.846 2.85h1.593v-1.15a2.85 2.85 0 0 1 5.7 0v1.15h1.593c1.572 0 2.846-1.278 2.846-2.85v-1.593h-1.15a2.85 2.85 0 0 1 0-5.7h1.15V7.85z"/></svg>`;
      primaryCmd = packageData.primaryCmd || null;
      code = packageData.code || packageData.script || '';
    } else {
      pluginId = filename.replace(/\.[^/.]+$/, '').toLowerCase().replace(/[^a-z0-9_-]/g, '_');
      friendlyName = filename.replace(/\.[^/.]+$/, '');
      description = 'Custom user-installed JavaScript extension script.';
      version = 'v1.0';
      iconSvg = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M19.439 7.85c0-1.571-1.274-2.85-2.846-2.85h-1.593v-1.15a2.85 2.85 0 0 0-5.7 0v1.15H7.707c-1.572 0-2.846 1.279-2.846 2.85v1.593h1.15a2.85 2.85 0 0 1 0 5.7h-1.15v1.593c0 1.572 1.274 2.85 2.846 2.85h1.593v-1.15a2.85 2.85 0 0 1 5.7 0v1.15h1.593c1.572 0 2.846-1.278 2.846-2.85v-1.593h-1.15a2.85 2.85 0 0 1 0-5.7h1.15V7.85z"/></svg>`;
      primaryCmd = null;
      code = rawContent;
    }

    // Remove from uninstalled blacklist if user deliberately re-installs
    const STUDIO_ID_ALIASES = {
      'architecture-studio': 'arch',
      'architecture_studio': 'arch',
      'arch2d-architecture-studio': 'arch',
      'structural-studio': 'struct',
      'structural_studio': 'struct',
      'arch2d-structural-studio': 'struct',
      'mep-engineering': 'mep',
      'mep_engineering': 'mep',
      'arch2d-mep-engineering': 'mep',
      'site-landscape': 'site',
      'site_landscape': 'site',
      'arch2d-site-landscape': 'site',
      'annotation-preset-manager': 'presets',
      'annotation_preset_manager': 'presets',
      'arch2d-annotation-preset-manager': 'presets',
      'preset-manager': 'presets',
      'presenter-studio': 'presenter',
      'presenter_studio': 'presenter',
    };
    if (STUDIO_ID_ALIASES[pluginId]) {
      pluginId = STUDIO_ID_ALIASES[pluginId];
    }

    try {
      let uninstalled = JSON.parse(localStorage.getItem('plinth_uninstalled_plugins') || '[]');
      uninstalled = uninstalled.filter(id => id !== pluginId);
      localStorage.setItem('plinth_uninstalled_plugins', JSON.stringify(uninstalled));
    } catch(e) {}

    // If installing a packaged studio plugin matching a built-in module, activate it in place
    if (this.plugins.has(pluginId) && this.plugins.get(pluginId).builtin) {
      const existing = this.plugins.get(pluginId);
      existing.active = true;
      this.savePluginStatus();
      this.syncRailVisibility();
      this.updatePluginUI();
      if (this.app.showToast) {
        this.app.showToast(`${existing.name} plugin installed and enabled.`, 'success');
      }
      return true;
    }

    const pluginRecord = {
      id: pluginId,
      filename,
      rawPackage: rawContent,
      name: friendlyName,
      description: description,
      version: version,
      builtin: false,
      iconSvg: iconSvg,
      primaryCmd: primaryCmd,
      tools: [],
      commands: [],
      active: true,
      token: null
    };

    // Pre-register manifest commands if present
    if (isJsonPackage && packageData && Array.isArray(packageData.commands)) {
      packageData.commands.forEach(cmd => {
        const cName = (typeof cmd === 'string' ? cmd : cmd.name || cmd.cmdName || '').toUpperCase();
        if (cName) {
          pluginRecord.commands.push(cName);
        }
      });
    }

    // Pre-register manifest tools if present
    if (isJsonPackage && packageData && Array.isArray(packageData.tools)) {
      packageData.tools.forEach(tool => {
        pluginRecord.tools.push({
          iconSvg: tool.iconSvg || tool.icon || iconSvg,
          tooltip: tool.tooltip || tool.name || friendlyName,
          cmdName: (tool.cmdName || tool.command || primaryCmd || '').toUpperCase()
        });
      });
    }

    this.plugins.set(pluginId, pluginRecord);

    try {
      if (code && typeof code === 'string' && code.trim().length > 0) {
        const api = this.getPlinthAPI(pluginId);
        const runner = new Function('Plinth', code);
        runner(api);
      }
      this.app.cmdLog(`✓ Installed plugin: ${friendlyName} (${version})`);
      if (this.app.showToast) {
        this.app.showToast(`Plugin "${friendlyName}" installed successfully!`, 'success');
      }
      if (shouldPersist) {
        this.saveCustomPlugins();
      }
      this.updatePluginUI();
      return true;
    } catch(err) {
      this.app.cmdLog(`Error executing plugin ${friendlyName}: ${err.message}`);
      console.error(`Error executing plugin ${friendlyName}:`, err);
      if (pluginRecord.commands.length === 0 && pluginRecord.tools.length === 0) {
        this.plugins.delete(pluginId);
      }
      this.updatePluginUI();
      return false;
    }
  }

  saveCustomPlugins() {
    try {
      const list = [];
      this.plugins.forEach((p) => {
        if (!p.builtin && p.rawPackage && p.filename) {
          list.push({ filename: p.filename, code: p.rawPackage });
        }
      });
      const json = JSON.stringify(list);
      localStorage.setItem('narra2d_installed_plugins', json);
      localStorage.setItem('plinth_installed_plugins', json);
    } catch (e) {
      console.warn("Failed to persist custom plugins:", e);
    }
  }

  restoreCustomPlugins() {
    try {
      const uninstalled = new Set(JSON.parse(localStorage.getItem('plinth_uninstalled_plugins') || '[]'));
      const saved = localStorage.getItem('narra2d_installed_plugins') || localStorage.getItem('plinth_installed_plugins');
      if (saved) {
        const list = JSON.parse(saved);
        if (Array.isArray(list)) {
          list.forEach(item => {
            if (item && item.filename && item.code) {
              const testId = item.filename.replace(/\.[^/.]+$/, '').toLowerCase().replace(/[^a-z0-9_-]/g, '_');
              if (!uninstalled.has(testId)) {
                this.loadPlugin(item.filename, item.code, false);
              }
            }
          });
        }
      }
    } catch (e) {
      console.warn("Failed to restore custom plugins:", e);
    }
  }

  executeCommand(cmd, args = []) {
    const command = (cmd || '').toUpperCase();
    if (this.commands.has(command)) {
      const { pluginId, callback } = this.commands.get(command);
      const plugin = this.plugins.get(pluginId);
      if (!plugin || plugin.active !== false) {
        callback(args);
        return true;
      } else {
        if (this.app.showToast) {
          this.app.showToast(`Plugin "${plugin.name}" is disabled. Enable it in Plugin Manager.`, 'info');
        }
        this.app.cmdLog(`[PluginManager] "${plugin.name}" is disabled. Enable it in Plugin Manager.`);
        return true;
      }
    }
    return false;
  }

  togglePlugin(pluginId, state) {
    if (this.plugins.has(pluginId)) {
      const plugin = this.plugins.get(pluginId);
      plugin.active = !!state;

      // Persist enabled status
      const statusMap = {};
      this.plugins.forEach((p, id) => {
        statusMap[id] = p.active;
      });
      try {
        localStorage.setItem('narra2d_plugins_enabled', JSON.stringify(statusMap));
        localStorage.setItem('plinth_plugins_enabled', JSON.stringify(statusMap));
      } catch (e) {}

      this.syncRailVisibility();
      
      if (this.app.showToast) {
        this.app.showToast(`Plugin "${plugin.name}" ${plugin.active ? 'Enabled' : 'Disabled'}`, plugin.active ? 'success' : 'info');
      }
      this.app.cmdLog(`[PluginManager] "${plugin.name}" is now ${plugin.active ? 'Active' : 'Disabled'}.`);
      this.updatePluginUI();
    }
  }

  launchPlugin(pluginId) {
    if (!this.plugins.has(pluginId)) return;
    const plugin = this.plugins.get(pluginId);
    if (plugin.active === false) {
      if (this.app.showToast) this.app.showToast(`Plugin "${plugin.name}" is disabled. Toggle it ON first.`, 'info');
      return;
    }
    
    if (plugin.primaryCmd) {
      this.executeCommand(plugin.primaryCmd, []);
    } else if (plugin.tools && plugin.tools.length > 0 && plugin.tools[0].cmdName) {
      this.executeCommand(plugin.tools[0].cmdName, []);
    } else if (plugin.commands && plugin.commands.length > 0) {
      this.executeCommand(plugin.commands[0], []);
    } else {
      if (this.app.showToast) this.app.showToast(`Plugin "${plugin.name}" is running.`, 'info');
    }
  }

  findPlugin(identifier) {
    if (!identifier) return null;
    const clean = String(identifier).trim().toLowerCase();
    if (this.plugins.has(clean)) return this.plugins.get(clean);
    for (const [id, p] of this.plugins.entries()) {
      if (id.toLowerCase() === clean || (p.name && p.name.toLowerCase() === clean)) {
        return p;
      }
    }
    return null;
  }

  promptUninstall() {
    const customPlugins = [];
    this.plugins.forEach((p, id) => {
      if (!p.builtin) {
        customPlugins.push({ id, name: p.name });
      }
    });

    if (customPlugins.length === 0) {
      if (this.app.showToast) {
        this.app.showToast("No custom plugins installed to uninstall.", "info");
      }
      this.app.cmdLog("[PluginManager] No custom plugins installed to uninstall.");
      if (this.app.openPluginManagerModal) this.app.openPluginManagerModal();
      return;
    }

    if (customPlugins.length === 1) {
      this.uninstallPlugin(customPlugins[0].id);
      return;
    }

    const listStr = customPlugins.map((p, idx) => `${idx + 1}. ${p.name} [id: ${p.id}]`).join('\n');
    const input = prompt(`Uninstall Plugin:\n\n${listStr}\n\nEnter the number, ID, or name of the plugin to uninstall:`);
    if (!input) return;

    const trimmed = input.trim();
    const num = parseInt(trimmed, 10);
    if (!isNaN(num) && num >= 1 && num <= customPlugins.length) {
      this.uninstallPlugin(customPlugins[num - 1].id);
    } else {
      this.uninstallPlugin(trimmed);
    }
  }

  uninstallPlugin(target) {
    if (!target) {
      this.promptUninstall();
      return;
    }

    const plugin = this.findPlugin(target);
    if (!plugin) {
      if (this.app.showToast) this.app.showToast(`Plugin "${target}" not found.`, 'info');
      this.app.cmdLog(`[PluginManager] Plugin "${target}" not found.`);
      return;
    }

    if (plugin.builtin) {
      const confirmDisable = confirm(`"${plugin.name}" is an official built-in studio.\n\nWould you like to disable and hide it from your workspace?`);
      if (confirmDisable) {
        this.togglePlugin(plugin.id, false);
      }
      return;
    }

    if (confirm(`Are you sure you want to completely uninstall plugin "${plugin.name}"?`)) {
      const pid = plugin.id;

      // 1. Remove commands registered by this plugin
      if (Array.isArray(plugin.commands)) {
        plugin.commands.forEach(cmd => {
          this.commands.delete(cmd.toUpperCase());
        });
      }
      if (plugin.primaryCmd) {
        this.commands.delete(plugin.primaryCmd.toUpperCase());
      }

      // 2. Remove plugin record
      this.plugins.delete(pid);

      // 3. Blacklist in uninstalled tracker so it never auto-loads
      try {
        const uninstalled = JSON.parse(localStorage.getItem('plinth_uninstalled_plugins') || '[]');
        if (!uninstalled.includes(pid)) {
          uninstalled.push(pid);
          localStorage.setItem('plinth_uninstalled_plugins', JSON.stringify(uninstalled));
        }
      } catch(e) {}

      // 4. Save updated custom plugins list
      this.saveCustomPlugins();

      // 5. If 3D plugin was active, turn off 3D viewer
      if (pid === 'zyne3d' || pid === 'narra3d') {
        if (typeof this.app.toggle3DPlugin === 'function') {
          this.app.toggle3DPlugin(false);
        }
      }

      this.syncRailVisibility();
      this.app.cmdLog(`[PluginManager] Successfully uninstalled plugin "${plugin.name}".`);
      if (this.app.showToast) this.app.showToast(`Plugin "${plugin.name}" uninstalled.`, 'info');
      this.updatePluginUI();
    }
  }

  filterPluginList(query) {
    this.searchQuery = (query || '').toLowerCase().trim();
    this.updatePluginUI();
  }

  openInstallersFolder() {
    if (typeof window.require === 'function') {
      try {
        const electron = window.require('electron');
        const path = window.require('path');
        const folderPath = path.resolve('D:/myCADapp/plugin_installers');
        if (electron && electron.shell && electron.shell.openPath) {
          electron.shell.openPath(folderPath);
          this.app.cmdLog(`Opened plugin installers directory: ${folderPath}`);
          return;
        }
      } catch (e) {
        console.warn("Could not open folder via electron shell:", e);
      }
    }
    const fileInput = document.getElementById('pluginFileInput');
    if (fileInput) fileInput.click();
  }

  installPresetPlugin(presetId) {
    const PRESETS = {
      'zyne3d': { filename: 'Zyne3D.npi', name: 'Zyne 3D Archviz Studio' },
      'architrack': { filename: 'ArchiTrack.npi', name: 'ArchiTrack Project Suite' },
      'sketchup': { filename: 'SketchUpBridge.npi', name: 'Trimble SketchUp Bridge' },
      'sample': { filename: 'sample-starter-plugin.npi', name: 'Community Grid Helper' }
    };

    const preset = PRESETS[presetId];
    if (!preset) return;

    if (this.plugins.has(presetId)) {
      if (this.app.showToast) this.app.showToast(`Plugin "${preset.name}" is already installed!`, 'info');
      return;
    }

    if (typeof window.require === 'function') {
      try {
        const fs = window.require('fs');
        const path = window.require('path');
        const filePath = path.resolve('D:/myCADapp/plugin_installers', preset.filename);
        if (fs.existsSync(filePath)) {
          const content = fs.readFileSync(filePath, 'utf8');
          this.loadPlugin(preset.filename, content);
          return;
        }
      } catch (e) {
        console.warn("Direct file read failed, falling back to fetch:", e);
      }
    }

    // Web Fallback: Fetch from /plugins/
    fetch(`/plugins/${preset.filename}`)
      .then(r => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.text();
      })
      .then(content => {
        this.loadPlugin(preset.filename, content);
      })
      .catch(err => {
        console.error("Preset install error:", err);
        if (this.app.showToast) this.app.showToast(`Could not load preset installer: ${err.message}`, 'error');
      });
  }

  updatePluginUI() {
    const listContainer = document.getElementById('pluginManagerList');
    const countBadge = document.getElementById('pluginCountBadge');
    if (!listContainer) return;
    
    listContainer.innerHTML = '';
    
    let customActiveCount = 0;
    let customTotalCount = 0;

    const query = this.searchQuery;

    // The Plugin Manager UI only displays user-installed add-on plugins (default is empty)
    this.plugins.forEach((plugin, id) => {
      if (plugin.builtin) return; // Do not clutter plugin manager with built-in core studios

      customTotalCount++;
      if (plugin.active !== false) customActiveCount++;

      // Search match
      if (query) {
        const matchesName = plugin.name.toLowerCase().includes(query);
        const matchesDesc = (plugin.description || '').toLowerCase().includes(query);
        if (!matchesName && !matchesDesc) return;
      }

      const card = document.createElement('div');
      card.className = `plugin-card ${plugin.active === false ? 'disabled' : ''}`;
      card.setAttribute('data-plugin-id', id);
      card.style.cssText = 'background:var(--bg-surface, #1e2025); border:1px solid var(--border); border-radius:5px; padding:10px; display:flex; flex-direction:column; gap:6px;';

      const isChecked = plugin.active !== false;

      card.innerHTML = `
        <!-- Top Row: Icon + Meta + Switch -->
        <div style="display:flex; align-items:center; justify-content:space-between; gap:8px;">
          <div style="display:flex; align-items:center; gap:8px; flex:1; min-width:0;">
            <div style="width:28px; height:28px; border-radius:5px; background:rgba(14, 165, 233, 0.12); border:1px solid rgba(14, 165, 233, 0.3); display:flex; align-items:center; justify-content:center; color:var(--accent); flex-shrink:0;">
              ${plugin.iconSvg || '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M19.439 7.85c0-1.571-1.274-2.85-2.846-2.85h-1.593v-1.15a2.85 2.85 0 0 0-5.7 0v1.15H7.707c-1.572 0-2.846 1.279-2.846 2.85v1.593h1.15a2.85 2.85 0 0 1 0 5.7h-1.15v1.593c0 1.572 1.274 2.85 2.846 2.85h1.593v-1.15a2.85 2.85 0 0 1 5.7 0v1.15h1.593c1.572 0 2.846-1.278 2.846-2.85v-1.593h-1.15a2.85 2.85 0 0 1 0-5.7h1.15V7.85z"/></svg>'}
            </div>
            <div style="flex:1; min-width:0;">
              <div style="display:flex; align-items:center; gap:5px;">
                <span style="font-size:11px; font-weight:700; color:var(--text-primary); white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${plugin.name}</span>
                <span style="font-size:8.5px; padding:1px 4px; border-radius:3px; background:rgba(14, 165, 233, 0.15); color:var(--accent); font-weight:600; flex-shrink:0;">Installed</span>
              </div>
              <div style="font-size:9.5px; color:var(--text-secondary); margin-top:1px;">
                <span>${plugin.version || 'v1.0'}</span> • <span style="font-weight:600; color:${isChecked ? '#22c55e' : '#94a3b8'};">${isChecked ? 'Active' : 'Disabled'}</span>
              </div>
            </div>
          </div>
          
          <!-- Toggle Switch -->
          <label class="plugin-switch" title="${isChecked ? 'Disable Plugin' : 'Enable Plugin'}">
            <input type="checkbox" ${isChecked ? 'checked' : ''} onchange="app.pluginManager.togglePlugin('${id}', this.checked)">
            <span class="plugin-slider"></span>
          </label>
        </div>

        <!-- Description -->
        <div style="font-size:9.5px; color:var(--text-secondary); line-height:1.35; padding:0 2px;">
          ${plugin.description || 'Custom CAD extension plugin.'}
        </div>

        <!-- Actions -->
        <div style="display:flex; align-items:center; justify-content:space-between; gap:6px; padding-top:6px; border-top:1px solid var(--border);">
          <div style="display:flex; align-items:center; gap:5px;">
            <button class="action-btn" style="padding:3px 8px; font-size:10px; font-weight:600; border-radius:4px; display:flex; align-items:center; gap:4px; cursor:pointer; background:var(--bg-input); border:1px solid var(--border); color:var(--text-primary); ${isChecked ? '' : 'opacity:0.4; pointer-events:none;'}" onclick="app.pluginManager.launchPlugin('${id}')" title="Run / Launch Plugin">
              <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polygon points="5 3 19 12 5 21 5 3"/></svg>
              <span>Launch</span>
            </button>
            <button class="action-btn" style="padding:3px 7px; font-size:9.5px; font-weight:500; border-radius:4px; display:flex; align-items:center; gap:3px; cursor:pointer; background:transparent; border:1px solid var(--border); color:var(--text-secondary);" onclick="app.pluginManager.togglePlugin('${id}', ${!isChecked})" title="${isChecked ? 'Disable Plugin' : 'Enable Plugin'}">
              <span>${isChecked ? 'Disable' : 'Enable'}</span>
            </button>
          </div>
          
          <button class="action-btn" style="padding:3px 8px; font-size:10px; font-weight:600; color:#ef4444; border:1px solid rgba(239,68,68,0.35); background:rgba(239,68,68,0.08); border-radius:4px; display:flex; align-items:center; gap:4px; cursor:pointer;" onclick="app.pluginManager.uninstallPlugin('${id}')" title="Uninstall and remove ${plugin.name}">
            <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
            <span>Uninstall</span>
          </button>
        </div>
      `;

      listContainer.appendChild(card);
    });

    if (countBadge) {
      countBadge.textContent = `${customActiveCount} / ${customTotalCount} Active`;
    }

    // Default Empty State: When no user plugins are installed
    if (customTotalCount === 0) {
      listContainer.innerHTML = `
        <div style="flex:1; display:flex; flex-direction:column; align-items:center; justify-content:center; padding:24px 14px; text-align:center; color:var(--text-secondary);">
          <div style="width:44px; height:44px; border-radius:8px; background:rgba(14, 165, 233, 0.08); border:1px solid rgba(14, 165, 233, 0.2); display:flex; align-items:center; justify-content:center; margin-bottom:10px; color:var(--accent);">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M19.439 7.85c0-1.571-1.274-2.85-2.846-2.85h-1.593v-1.15a2.85 2.85 0 0 0-5.7 0v1.15H7.707c-1.572 0-2.846 1.279-2.846 2.85v1.593h1.15a2.85 2.85 0 0 1 0 5.7h-1.15v1.593c0 1.572 1.274 2.85 2.846 2.85h1.593v-1.15a2.85 2.85 0 0 1 5.7 0v1.15h1.593c1.572 0 2.846-1.278 2.846-2.85v-1.593h-1.15a2.85 2.85 0 0 1 0-5.7h1.15V7.85z"/></svg>
          </div>
          <div style="font-size:12px; font-weight:700; color:var(--text-primary); margin-bottom:4px;">No Plugins Installed</div>
          <div style="font-size:10.5px; color:var(--text-secondary); max-width:210px; line-height:1.45; margin-bottom:14px;">
            The plugin manager is currently empty. Install plugin packages from the installers folder to extend Plinth CAD.
          </div>
          
          <div style="display:flex; flex-direction:column; gap:6px; width:100%; max-width:230px;">
            <button class="action-btn primary" style="font-size:11px; font-weight:600; padding:6px 12px; cursor:pointer; display:flex; align-items:center; justify-content:center; gap:5px; background:var(--accent); color:#fff; border:none; border-radius:4px;" onclick="document.getElementById('pluginFileInput').click()">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
              <span>+ Install Plugin (.npi, .js)</span>
            </button>
            <button class="action-btn" style="font-size:10.5px; font-weight:500; padding:5px 12px; cursor:pointer; display:flex; align-items:center; justify-content:center; gap:5px; background:var(--bg-input); border:1px solid var(--border); border-radius:4px; color:var(--text-primary);" onclick="app.pluginManager.openInstallersFolder()" title="Open plugin_installers directory on disk">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/></svg>
              <span>Open Installers Folder</span>
            </button>
          </div>

          <!-- Quick Install Section for Available Installers -->
          <div style="margin-top:16px; padding-top:14px; border-top:1px solid var(--border); width:100%; text-align:left;">
            <div style="font-size:10px; font-weight:700; color:var(--text-primary); text-transform:uppercase; letter-spacing:0.5px; margin-bottom:8px;">Available Plugin Packages:</div>
            
            <div style="display:flex; flex-direction:column; gap:6px;">
              <!-- Zyne 3D -->
              <div style="display:flex; align-items:center; justify-content:space-between; background:var(--bg-input); border:1px solid var(--border); border-radius:4px; padding:6px 8px;">
                <div style="min-width:0; flex:1;">
                  <div style="font-size:10.5px; font-weight:600; color:var(--text-primary);">Zyne 3D Archviz Studio</div>
                  <div style="font-size:9px; color:var(--text-secondary);">Realtime 3D Viewport</div>
                </div>
                <button class="action-btn primary" style="font-size:9.5px; font-weight:600; padding:3px 8px; border-radius:3px; background:rgba(14, 165, 233, 0.15); color:var(--accent); border:1px solid rgba(14, 165, 233, 0.3); cursor:pointer;" onclick="app.pluginManager.installPresetPlugin('zyne3d')">+ Install</button>
              </div>

              <!-- ArchiTrack -->
              <div style="display:flex; align-items:center; justify-content:space-between; background:var(--bg-input); border:1px solid var(--border); border-radius:4px; padding:6px 8px;">
                <div style="min-width:0; flex:1;">
                  <div style="font-size:10.5px; font-weight:600; color:var(--text-primary);">ArchiTrack Project Suite</div>
                  <div style="font-size:9px; color:var(--text-secondary);">Gantt Timelines & Cost</div>
                </div>
                <button class="action-btn primary" style="font-size:9.5px; font-weight:600; padding:3px 8px; border-radius:3px; background:rgba(14, 165, 233, 0.15); color:var(--accent); border:1px solid rgba(14, 165, 233, 0.3); cursor:pointer;" onclick="app.pluginManager.installPresetPlugin('architrack')">+ Install</button>
              </div>

              <!-- SketchUp Bridge -->
              <div style="display:flex; align-items:center; justify-content:space-between; background:var(--bg-input); border:1px solid var(--border); border-radius:4px; padding:6px 8px;">
                <div style="min-width:0; flex:1;">
                  <div style="font-size:10.5px; font-weight:600; color:var(--text-primary);">Trimble SketchUp Bridge</div>
                  <div style="font-size:9px; color:var(--text-secondary);">Blueprint Set (.narrabook)</div>
                </div>
                <button class="action-btn primary" style="font-size:9.5px; font-weight:600; padding:3px 8px; border-radius:3px; background:rgba(14, 165, 233, 0.15); color:var(--accent); border:1px solid rgba(14, 165, 233, 0.3); cursor:pointer;" onclick="app.pluginManager.installPresetPlugin('sketchup')">+ Install</button>
              </div>
            </div>
          </div>
        </div>
      `;
    } else if (query && listContainer.children.length === 0) {
      listContainer.innerHTML = `
        <div style="padding:24px 14px; text-align:center; color:var(--text-secondary); font-size:11px;">
          No installed plugins match "${query}".
        </div>
      `;
    }
  }
}
