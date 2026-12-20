/**
 * Zyne3D Plugin Launcher for ZyneCAD
 * 
 * Modular architectural extension that connects ZyneCAD 2D Floor Plans
 * to the standalone Zyne3D Realtime Archviz Studio.
 */

Plinth.addToolButton(
  '<svg width="100%" height="100%" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"><path d="M12 2.5l8.5 4.75v9.5L12 21.5l-8.5-4.75v-9.5z" stroke="#38bdf8"/><path d="M3.5 7.25L12 12l8.5-4.75M12 12v9.5" stroke="currentColor" opacity="0.7"/></svg>',
  'Zyne3D Archviz',
  'LAUNCH_ZYNE3D'
);

Plinth.registerCommand('LAUNCH_ZYNE3D', function() {
  // 1. Serialize active 2D floor plan entities
  try {
    const rawEntities = Plinth.getEntities ? Plinth.getEntities() : [];
    const payload = {
      timestamp: Date.now(),
      entities: rawEntities.map(e => {
        return {
          id: e.id,
          type: e.type,
          p1: e.p1 ? { x: e.p1.x, y: e.p1.y } : undefined,
          p2: e.p2 ? { x: e.p2.x, y: e.p2.y } : undefined,
          thickness: e.thickness,
          height: e.height,
          wallLayers: e.wallLayers,
          wallId: e.wallId,
          kind: e.kind,
          openingType: e.openingType || e.kind,
          doorType: e.doorType,
          doorStyle: e.doorStyle,
          doorPanelStyle: e.doorPanelStyle,
          windowStyle: e.windowStyle,
          windowShape: e.windowShape,
          offset: e.offset,
          tagSill: e.tagSill,
          tagHeight: e.tagHeight,
          sillHeight: e.sillHeight,
          width: e.width,
          depth: e.depth,
          shape: e.shape,
          position: e.position ? { x: e.position.x, y: e.position.y } : undefined,
          tag: e.tag,
          bubbleRadius: e.bubbleRadius,
          x: e.x,
          y: e.y,
          points: e.points ? e.points.map(p => ({ x: p.x, y: p.y })) : undefined,
          boundary: e.boundary ? e.boundary.map(p => ({ x: p.x, y: p.y })) : undefined,
          poly: e.poly ? e.poly.map(p => ({ x: p.x, y: p.y })) : undefined,
          name: e.name,
          blockName: e.blockName,
          rotation: e.rotation,
          scale: e.scale
        };
      })
    };

    const jsonStr = JSON.stringify(payload);
    
    // Web LocalStorage & BroadcastChannel
    try { localStorage.setItem('zyne3d_floorplan_payload', jsonStr); } catch (e) {}
    try {
      const bc = new BroadcastChannel('zyne3d_sync_channel');
      bc.postMessage(payload);
    } catch (e) {}

    // Electron File Exchange for standalone app
    if (typeof window.require === 'function') {
      try {
        const fs = window.require('fs');
        const path = window.require('path');
        const tempDir = 'C:/Temp';
        if (!fs.existsSync(tempDir)) fs.mkdirSync(tempDir, { recursive: true });
        fs.writeFileSync(path.join(tempDir, 'zyne3d_floorplan.json'), jsonStr, 'utf8');
        fs.writeFileSync(path.resolve('D:/myCADapp/plugin/Zyne3D/zyne3d_floorplan.json'), jsonStr, 'utf8');
      } catch (e) {
        console.warn('[Zyne3D Plugin] File write error:', e);
      }
    }
  } catch (err) {
    console.warn('[Zyne3D Plugin] Failed to serialize floor plan:', err);
  }

  // 2. Launch Zyne3D Viewport
  if (typeof window.require !== 'function') {
    // Web Mode
    const popup = window.open('/plugin/Zyne3D/index.html', 'Zyne3D', 'width=1280,height=800,menubar=no,toolbar=no,location=no,status=no');
    if (!popup || popup.closed || typeof popup.closed === 'undefined') {
      window.open('/plugin/Zyne3D/index.html', '_blank');
    }
    return;
  }

  // Electron Desktop Mode
  try {
    const electron = window.require('electron');
    const path = window.require('path');
    const htmlPath = path.resolve('D:/myCADapp/plugin/Zyne3D/index.html');
    electron.ipcRenderer.send('plugin:openWindow', htmlPath, 'Zyne3D — Realtime Archviz Studio');
  } catch (err) {
    console.error('[Zyne3D Plugin] Electron launch error:', err);
  }
});

Plinth.log("Zyne3D Realtime Archviz Plugin loaded successfully.");
