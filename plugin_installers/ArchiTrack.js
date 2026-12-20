Plinth.addToolButton(
  '<svg width="100%" height="100%" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M4 22V8l8-4 8 4v14" stroke="currentColor"/><path d="M12 22V12" stroke="var(--accent)" stroke-width="2"/><path d="M8 22v-6" stroke="currentColor"/><path d="M16 22v-6" stroke="currentColor"/><path d="M2 22h20" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="7" r="2" fill="var(--accent)" stroke="none"/></svg>',
  'ArchiTrack',
  'LAUNCH_ARCHITRACK'
);

Plinth.registerCommand('LAUNCH_ARCHITRACK', function() {
  if (typeof window.require !== 'function') {
    // Web Preview Mode: Open ArchiTrack in a new browser window
    const popup = window.open('/arch-manage/App/index.html', 'ArchiTrack', 'width=1200,height=800,menubar=no,toolbar=no,location=no,status=no');
    
    // If the browser blocks the popup, fallback to opening in a new tab
    if (!popup || popup.closed || typeof popup.closed == 'undefined') {
        window.open('/arch-manage/App/index.html', '_blank');
    }
    return;
  }
  
  const electron = window.require('electron');
  const path = window.require('path');
  
  // The path to the standalone ArchiTrack app index.html
  // Using absolute path for reliability based on your workspace
  const htmlPath = path.resolve('D:/myCADapp/arch-manage/App/index.html');
  
  electron.ipcRenderer.send('plugin:openWindow', htmlPath, 'ArchiTrack - Project Monitor');
});

Plinth.log("ArchiTrack Launcher Plugin loaded successfully.");
