import { describe, it, expect, beforeEach } from 'vitest';
import { Layer, LineEntity } from '../entities/Geometry.js';

describe('Selection Layer Sync and Simplified Layer List', () => {
  let app;
  let docElements;

  beforeEach(() => {
    // Setup mock DOM elements
    docElements = {
      rightDockLayerSelect: document.createElement('select'),
      ribbonLayerSelect: document.createElement('select'),
      toolbarLayer: document.createElement('select'),
      rightDockSimplifiedLayerList: document.createElement('div'),
      simplifiedLayerCount: document.createElement('span'),
      entityCount: document.createElement('span')
    };
    docElements.rightDockLayerSelect.id = 'rightDockLayerSelect';
    docElements.ribbonLayerSelect.id = 'ribbonLayerSelect';
    docElements.toolbarLayer.id = 'toolbarLayer';
    docElements.rightDockSimplifiedLayerList.id = 'rightDockSimplifiedLayerList';
    docElements.simplifiedLayerCount.id = 'simplifiedLayerCount';
    docElements.entityCount.id = 'entityCount';

    document.body.innerHTML = '';
    Object.values(docElements).forEach(el => document.body.appendChild(el));

    // Construct mock CAD application with the layer sync methods
    app = {
      layers: new Map([
        ['0', new Layer('0', '#ffffff')],
        ['WALLS', new Layer('WALLS', '#38bdf8')],
        ['DOORS', new Layer('DOORS', '#f59e0b')],
        ['WINDOWS', new Layer('WINDOWS', '#22c55e')]
      ]),
      entities: [],
      selectedEntities: [],
      selectedEntitiesSet: new Set(),
      currentLayer: '0',
      cmdLogMsgs: [],
      cmdLog(msg) { this.cmdLogMsgs.push(msg); },
      render() {},
      updatePropertiesPanel() {},
      saveLayerDefaults() {},

      getCommonProp(prop) {
        if (!this.selectedEntities.length) return undefined;
        let val = this.selectedEntities[0][prop];
        for (let i = 1; i < this.selectedEntities.length; i++) {
          if (this.selectedEntities[i][prop] !== val) return '*VARIES*';
        }
        return val;
      },

      changeEntityProp(prop, value) {
        if (!this.selectedEntities.length || value === '*VARIES*') return;
        this.selectedEntities.forEach(e => {
          e[prop] = value;
        });
      },

      setCurrentLayer(name) {
        this.currentLayer = name;
        const el = document.getElementById('toolbarLayer');
        if (el) el.value = name;
        const ribbonEl = document.getElementById('ribbonLayerSelect');
        if (ribbonEl) ribbonEl.value = name;
        const rightEl = document.getElementById('rightDockLayerSelect');
        if (rightEl) rightEl.value = name;
      },

      setActiveLayer(name) {
        this.setCurrentLayer(name);
        if (this.selectedEntities && this.selectedEntities.length > 0) {
          this.changeEntityProp('layer', name);
        }
        this.syncSelectionLayerUI();
        if (this.updatePropertiesPanel) this.updatePropertiesPanel();
        this.render();
      },

      updateRibbonLayerSelect() {
        const selects = [document.getElementById('ribbonLayerSelect'), document.getElementById('rightDockLayerSelect')].filter(Boolean);
        if (!selects.length) return;

        let activeLayerName = this.currentLayer || '0';
        let isVaries = false;
        if (this.selectedEntities && this.selectedEntities.length > 0) {
          const cLayer = (typeof this.getCommonProp === 'function') ? this.getCommonProp('layer') : (this.selectedEntities[0]?.layer || '0');
          if (cLayer === '*VARIES*') {
            isVaries = true;
          } else if (cLayer) {
            activeLayerName = cLayer;
          }
        }

        selects.forEach(sel => {
          sel.innerHTML = '';
          if (isVaries) {
            const varOpt = document.createElement('option');
            varOpt.value = '*VARIES*';
            varOpt.textContent = '*VARIES*';
            varOpt.selected = true;
            sel.appendChild(varOpt);
          }
          this.layers.forEach(layer => {
            const opt = document.createElement('option');
            opt.value = layer.name;
            opt.textContent = layer.name;
            if (!isVaries && layer.name === activeLayerName) opt.selected = true;
            sel.appendChild(opt);
          });
        });
        this.renderSimplifiedLayerList();
      },

      updateSelection() {
        this.selectedEntities = this.entities.filter(e => e.selected);
        this.selectedEntitiesSet = new Set(this.selectedEntities);
        this.syncSelectionLayerUI();
      },

      clearSelection() {
        this.entities.forEach(e => e.selected = false);
        this.selectedEntities = [];
        this.updateSelection();
      },

      selectOrAssignLayer(name) {
        if (!name || !this.layers.has(name)) return;
        if (this.selectedEntities && this.selectedEntities.length > 0) {
          this.changeEntityProp('layer', name);
          this.cmdLog(`Assigned ${this.selectedEntities.length} selected object(s) to layer "${name}".`);
        } else {
          this.cmdLog(`Current layer set to "${name}".`);
        }
        this.setCurrentLayer(name);
        this.syncSelectionLayerUI();
        this.render();
      },

      syncSelectionLayerUI() {
        const rightSelect = document.getElementById('rightDockLayerSelect');
        const ribbonSelect = document.getElementById('ribbonLayerSelect');
        const toolbarSelect = document.getElementById('toolbarLayer');

        let targetLayer = this.currentLayer || '0';
        let isVaries = false;

        if (this.selectedEntities && this.selectedEntities.length > 0) {
          const cLayer = (typeof this.getCommonProp === 'function') ? this.getCommonProp('layer') : (this.selectedEntities[0]?.layer || '0');
          if (cLayer === '*VARIES*') {
            isVaries = true;
          } else if (cLayer) {
            targetLayer = cLayer;
            this.currentLayer = targetLayer;
          }
        }

        const selects = [rightSelect, ribbonSelect, toolbarSelect].filter(Boolean);
        selects.forEach(sel => {
          const existingVaries = sel.querySelector('option[value="*VARIES*"]');
          if (existingVaries) existingVaries.remove();

          if (isVaries) {
            const opt = document.createElement('option');
            opt.value = '*VARIES*';
            opt.textContent = '*VARIES*';
            sel.insertBefore(opt, sel.firstChild);
            sel.value = '*VARIES*';
          } else {
            if (targetLayer && !sel.querySelector(`option[value="${targetLayer}"]`)) {
              const opt = document.createElement('option');
              opt.value = targetLayer;
              opt.textContent = targetLayer;
              sel.appendChild(opt);
            }
            sel.value = targetLayer;
          }
        });

        this.renderSimplifiedLayerList();
      },

      renderSimplifiedLayerList() {
        const listEl = document.getElementById('rightDockSimplifiedLayerList');
        if (!listEl) return;

        const countEl = document.getElementById('simplifiedLayerCount');
        if (countEl) {
          countEl.textContent = `${this.layers.size} layers`;
        }

        let activeLayerName = this.currentLayer || '0';
        if (this.selectedEntities && this.selectedEntities.length > 0) {
          const cLayer = (typeof this.getCommonProp === 'function') ? this.getCommonProp('layer') : this.selectedEntities[0]?.layer;
          if (cLayer && cLayer !== '*VARIES*') {
            activeLayerName = cLayer;
          }
        }

        let html = '';
        this.layers.forEach((layer, name) => {
          const isActive = (name === activeLayerName);
          const isVisible = layer.visible !== false;
          const isLocked = !!layer.locked;
          const isFrozen = !!layer.frozen;
          const col = layer.color || '#ffffff';

          html += `
            <div class="simplified-layer-item ${isActive ? 'active' : ''}" data-layer="${name}">
              <div class="simplified-layer-active-indicator">${isActive ? '✓' : ''}</div>
              <div class="simplified-layer-swatch" style="background:${col};"></div>
              <span class="simplified-layer-name">${name}</span>
              <div class="simplified-layer-actions">
                <button class="simplified-layer-action-btn ${isVisible ? '' : 'is-hidden'}">vis</button>
                <button class="simplified-layer-action-btn ${isLocked ? 'is-locked' : ''}">lock</button>
                <button class="simplified-layer-action-btn ${isFrozen ? 'is-frozen' : ''}">freeze</button>
              </div>
            </div>
          `;
        });

        listEl.innerHTML = html;
      },

      toggleLayerVisibility(name) {
        const l = this.layers.get(name);
        if (l) {
          l.visible = !l.visible;
          this.renderSimplifiedLayerList();
        }
      },

      toggleLayerLock(name) {
        const l = this.layers.get(name);
        if (l) {
          l.locked = !l.locked;
          this.renderSimplifiedLayerList();
        }
      },

      toggleLayerFreeze(name) {
        const l = this.layers.get(name);
        if (l) {
          if (name === this.currentLayer) return;
          l.frozen = !l.frozen;
          this.renderSimplifiedLayerList();
        }
      }
    };

    app.updateRibbonLayerSelect();
  });

  it('activates entity layer in layer selections when an entity is selected', () => {
    const line = new LineEntity({ x: 0, y: 0 }, { x: 100, y: 0 });
    line.layer = 'DOORS';
    app.entities.push(line);

    // Initial state: currentLayer is '0'
    expect(app.currentLayer).toBe('0');
    expect(docElements.rightDockLayerSelect.value).toBe('0');
    expect(docElements.ribbonLayerSelect.value).toBe('0');

    // Select the line entity
    line.selected = true;
    app.updateSelection();

    // Verify currentLayer and dropdowns are synced to 'DOORS'
    expect(app.currentLayer).toBe('DOORS');
    expect(docElements.rightDockLayerSelect.value).toBe('DOORS');
    expect(docElements.ribbonLayerSelect.value).toBe('DOORS');

    // Verify simplified list highlights DOORS
    const activeRow = docElements.rightDockSimplifiedLayerList.querySelector('.simplified-layer-item.active');
    expect(activeRow).not.toBeNull();
    expect(activeRow.getAttribute('data-layer')).toBe('DOORS');
  });

  it('handles multiple entities with different layers by showing *VARIES*', () => {
    const e1 = new LineEntity({ x: 0, y: 0 }, { x: 100, y: 0 });
    e1.layer = 'WALLS';
    e1.selected = true;

    const e2 = new LineEntity({ x: 100, y: 0 }, { x: 200, y: 0 });
    e2.layer = 'WINDOWS';
    e2.selected = true;

    app.entities.push(e1, e2);
    app.updateSelection();

    expect(docElements.rightDockLayerSelect.value).toBe('*VARIES*');
    expect(docElements.ribbonLayerSelect.value).toBe('*VARIES*');
  });

  it('restores current layer in dropdowns when selection is cleared', () => {
    const line = new LineEntity({ x: 0, y: 0 }, { x: 100, y: 0 });
    line.layer = 'WALLS';
    line.selected = true;
    app.entities.push(line);

    app.updateSelection();
    expect(docElements.rightDockLayerSelect.value).toBe('WALLS');

    // Clear selection
    app.clearSelection();
    expect(app.selectedEntities.length).toBe(0);
    expect(docElements.rightDockLayerSelect.value).toBe('WALLS'); // current active layer
    expect(docElements.rightDockLayerSelect.querySelector('option[value="*VARIES*"]')).toBeNull();
  });

  it('assigns layer to selected entities when changing layer dropdown', () => {
    const line = new LineEntity({ x: 0, y: 0 }, { x: 100, y: 0 });
    line.layer = 'WALLS';
    line.selected = true;
    app.entities.push(line);
    app.updateSelection();

    // User selects 'WINDOWS' from the dropdown
    app.setActiveLayer('WINDOWS');

    expect(line.layer).toBe('WINDOWS');
    expect(app.currentLayer).toBe('WINDOWS');
    expect(docElements.rightDockLayerSelect.value).toBe('WINDOWS');

    const activeRow = docElements.rightDockSimplifiedLayerList.querySelector('.simplified-layer-item.active');
    expect(activeRow.getAttribute('data-layer')).toBe('WINDOWS');
  });

  it('selectOrAssignLayer sets active layer or assigns selected entities', () => {
    const line = new LineEntity({ x: 0, y: 0 }, { x: 100, y: 0 });
    line.layer = '0';
    line.selected = true;
    app.entities.push(line);
    app.updateSelection();

    // Click on 'DOORS' in simplified layer list while entity is selected
    app.selectOrAssignLayer('DOORS');
    expect(line.layer).toBe('DOORS');
    expect(app.currentLayer).toBe('DOORS');

    // Clear selection and click 'WALLS'
    app.clearSelection();
    app.selectOrAssignLayer('WALLS');
    expect(app.currentLayer).toBe('WALLS');
    expect(docElements.rightDockLayerSelect.value).toBe('WALLS');
  });

  it('renders simplified layer list with correct count, swatches, and quick action toggles', () => {
    app.renderSimplifiedLayerList();

    expect(docElements.simplifiedLayerCount.textContent).toBe('4 layers');
    const items = docElements.rightDockSimplifiedLayerList.querySelectorAll('.simplified-layer-item');
    expect(items.length).toBe(4);

    // Toggle visibility of WALLS
    app.toggleLayerVisibility('WALLS');
    expect(app.layers.get('WALLS').visible).toBe(false);

    // Toggle lock of WALLS
    app.toggleLayerLock('WALLS');
    expect(app.layers.get('WALLS').locked).toBe(true);

    // Freeze of WINDOWS
    app.toggleLayerFreeze('WINDOWS');
    expect(app.layers.get('WINDOWS').frozen).toBe(true);
  });
});
