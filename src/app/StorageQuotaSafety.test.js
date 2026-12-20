import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { CADApplication } from './CADApplication.js';

function setupDOM() {
  document.body.innerHTML = `
    <div id="canvasContainer" style="width: 800px; height: 600px;">
      <canvas id="cadCanvas"></canvas>
    </div>
    <div id="cmdOutput"></div>
    <div id="cmdPrompt"></div>
    <input id="cmdInput" type="text" />
    <span id="zoomLevel"></span>
    <input id="snapEndpoint" type="checkbox" checked />
    <input id="snapMidpoint" type="checkbox" checked />
    <input id="snapCenter" type="checkbox" checked />
    <input id="snapIntersection" type="checkbox" checked />
    <input id="snapNearest" type="checkbox" />
  `;

  const canvas = document.getElementById('cadCanvas');
  canvas.getContext = () => ({
    save: vi.fn(),
    restore: vi.fn(),
    beginPath: vi.fn(),
    closePath: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    stroke: vi.fn(),
    fill: vi.fn(),
    clearRect: vi.fn(),
    measureText: vi.fn(() => ({ width: 50 })),
    setLineDash: vi.fn()
  });
}

describe('Storage Quota Safety & Cache Purge', () => {
  let app;

  beforeEach(() => {
    localStorage.clear();
    setupDOM();
    app = new CADApplication();
  });

  afterEach(() => {
    localStorage.clear();
  });

  it('purgeHeavyStorageCaches removes heavy DXF and cloud cache keys', () => {
    localStorage.setItem('dsa_recent_dxf_123', 'SAMPLE_HEAVY_DXF_CONTENT');
    localStorage.setItem('synecad_cache_file.dxf', 'SAMPLE_CACHE');
    localStorage.setItem('acp_auto_backup', 'SAMPLE_BACKUP');
    localStorage.setItem('zynecad_last_saved_dxf', 'LAST_SAVED_DXF');
    localStorage.setItem('zyne3d_floorplan_payload', '3D_PAYLOAD');
    localStorage.setItem('narra2d_custom_blocks', JSON.stringify([{ name: 'TestBlock' }]));
    localStorage.setItem('architectcad_custom_blocks', JSON.stringify([{ name: 'OldBlock0' }]));
    localStorage.setItem('plinthcad_custom_blocks', JSON.stringify([{ name: 'OldBlock' }]));
    localStorage.setItem('zynecad_custom_blocks', JSON.stringify([{ name: 'OldBlock2' }]));

    app.purgeHeavyStorageCaches();

    expect(localStorage.getItem('dsa_recent_dxf_123')).toBeNull();
    expect(localStorage.getItem('synecad_cache_file.dxf')).toBeNull();
    expect(localStorage.getItem('acp_auto_backup')).toBeNull();
    expect(localStorage.getItem('zynecad_last_saved_dxf')).toBeNull();
    expect(localStorage.getItem('zyne3d_floorplan_payload')).toBeNull();
    // Redundant block keys should be removed since narra2d_custom_blocks exists
    expect(localStorage.getItem('architectcad_custom_blocks')).toBeNull();
    expect(localStorage.getItem('plinthcad_custom_blocks')).toBeNull();
    expect(localStorage.getItem('zynecad_custom_blocks')).toBeNull();
    expect(localStorage.getItem('narra2d_custom_blocks')).not.toBeNull();
  });

  it('safeSetLocalStorage catches QuotaExceededError, purges, and succeeds on retry', () => {
    let quotaErrorTriggered = true;
    const realSetItem = localStorage.setItem.bind(localStorage);

    localStorage.setItem('dsa_recent_dxf_dummy', 'junk');

    vi.spyOn(Storage.prototype, 'setItem').mockImplementation((key, val) => {
      if (quotaErrorTriggered && key === 'dsacad_settings') {
        quotaErrorTriggered = false;
        const err = new Error("Failed to execute 'setItem' on 'Storage': Setting the value of 'dsacad_settings' exceeded the quota.");
        err.name = 'QuotaExceededError';
        throw err;
      }
      return realSetItem(key, val);
    });

    const result = app.safeSetLocalStorage('dsacad_settings', JSON.stringify({ test: 123 }));
    expect(result).toBe(true);
    expect(localStorage.getItem('dsa_recent_dxf_dummy')).toBeNull(); // was purged during quota recovery
  });

  it('addRecentFile caps DXF caching to <= 250 KB and avoids QuotaExceededError', () => {
    // DXF string > 250 KB
    const hugeDxf = '0\nSECTION\n2\nENTITIES\n' + 'X'.repeat(300000);
    app.addRecentFile('C:/test/drawing.dxf', 'drawing.dxf', null, null, null, hugeDxf);

    // Large DXF should NOT be placed in localStorage
    let storedDxf = null;
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith('dsa_recent_dxf_')) storedDxf = k;
    }
    expect(storedDxf).toBeNull();

    // Small DXF <= 250 KB should be stored safely
    const smallDxf = '0\nSECTION\n2\nENTITIES\n0\nLINE\n8\n0\n10\n0\n20\n0\n11\n10\n21\n10\n0\nENDSEC\n0\nEOF\n';
    app.addRecentFile('C:/test/small.dxf', 'small.dxf', null, null, null, smallDxf);

    let storedSmallDxf = null;
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith('dsa_recent_dxf_')) storedSmallDxf = k;
    }
    expect(storedSmallDxf).not.toBeNull();
  });

  it('saveSettings never throws even when localStorage throws a fatal Quota error', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      const err = new Error("Storage full");
      err.name = 'QuotaExceededError';
      throw err;
    });

    // Should run smoothly without throwing
    expect(() => {
      app.saveSettings();
    }).not.toThrow();
  });
});
