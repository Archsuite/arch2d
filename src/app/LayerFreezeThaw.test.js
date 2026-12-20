import { describe, it, expect, beforeEach, vi } from 'vitest';
import { CADApplication } from './CADApplication.js';
import { LineEntity } from '../entities/Geometry.js';
import { Vec2 } from '../math/Vec2.js';

describe('CADApplication: Layer Freeze & Thaw Suite', () => {
  let app;

  beforeEach(() => {
    document.body.innerHTML = `
      <canvas id="cadCanvas" width="800" height="600"></canvas>
      <input id="cmdInput" />
      <div id="cmdLog"></div>
      <div id="commandHistoryContainer"></div>
      <select id="ribbonLayerSelect"></select>
      <select id="rightDockLayerSelect"></select>
      <select id="activeAnnotationPreset"></select>
      <select id="dimUnitFormat"><option value="mm">mm</option></select>
      <div id="ribbonToolFreezeLayer"></div>
      <div id="ribbonToolThawLayers"></div>
    `;

    app = new CADApplication();
    app.layers.set('A-WALL', { name: 'A-WALL', color: '#ff0000', visible: true, locked: false, frozen: false });
    app.layers.set('A-DOOR', { name: 'A-DOOR', color: '#00ff00', visible: true, locked: false, frozen: false });
  });

  it('freezes the layer of selected entity and skips current layer', () => {
    const line = new LineEntity(new Vec2(0, 0), new Vec2(100, 100));
    line.layer = 'A-WALL';
    app.addEntity(line);
    app.selectedEntities = [line];

    expect(app.layers.get('A-WALL').frozen).toBe(false);
    app.freezeSelectedLayer();
    expect(app.layers.get('A-WALL').frozen).toBe(true);

    // Current layer protection
    app.setCurrentLayer('A-DOOR');
    const doorLine = new LineEntity(new Vec2(10, 10), new Vec2(50, 50));
    doorLine.layer = 'A-DOOR';
    app.addEntity(doorLine);
    app.selectedEntities = [doorLine];

    app.freezeSelectedLayer();
    expect(app.layers.get('A-DOOR').frozen).toBe(false);
  });

  it('unfreezes all layers via unfreezeAllLayers', () => {
    app.layers.get('A-WALL').frozen = true;
    app.layers.get('A-DOOR').frozen = true;

    expect(app.layers.get('A-WALL').frozen).toBe(true);
    expect(app.layers.get('A-DOOR').frozen).toBe(true);

    app.unfreezeAllLayers();

    expect(app.layers.get('A-WALL').frozen).toBe(false);
    expect(app.layers.get('A-DOOR').frozen).toBe(false);
  });

  it('processes LAYFRZ and LAYTHW CLI commands', () => {
    const line = new LineEntity(new Vec2(0, 0), new Vec2(100, 100));
    line.layer = 'A-WALL';
    app.addEntity(line);
    app.selectedEntities = [line];

    app.processCommand('LAYFRZ');
    expect(app.layers.get('A-WALL').frozen).toBe(true);

    app.processCommand('LAYTHW');
    expect(app.layers.get('A-WALL').frozen).toBe(false);
  });
});
