Plinth.addToolButton(
  '<svg width="100%" height="100%" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><polyline points="3.27 6.96 12 12.01 20.73 6.96"/><line x1="12" y1="22.08" x2="12" y2="12"/></svg>',
  'SketchUp Bridge',
  'SKETCHUP'
);
Plinth.registerCommand('SKETCHUP', function() { window.app && window.app.openSketchupBridgeModal ? window.app.openSketchupBridgeModal('import') : null; });
Plinth.registerCommand('NARRABOOK', function() { window.app && window.app.openSketchupBridgeModal ? window.app.openSketchupBridgeModal('import') : null; });
Plinth.registerCommand('ZYNEBOOK', function() { window.app && window.app.openSketchupBridgeModal ? window.app.openSketchupBridgeModal('import') : null; });
Plinth.registerCommand('SKETCHUP_EXPORT', function() { window.app && window.app.openSketchupBridgeModal ? window.app.openSketchupBridgeModal('export') : null; });
Plinth.log('Trimble SketchUp Bridge & Blueprint Suite loaded.');