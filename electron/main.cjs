/**
 * Narra2D
 * Copyright 2026 David Paul Sales
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *     http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

const { app, BrowserWindow, ipcMain, dialog } = require('electron');
let autoUpdater;
try {
  autoUpdater = require('electron-updater').autoUpdater;
} catch (e) {}
const path = require('path');
const fs = require('fs');

// Dedicated Application Identity & Isolated UserData Directory
app.name = 'Arch2D';
if (process.platform === 'win32') {
  app.setAppUserModelId('com.arch2d.app');
}

// 2D & 3D Hardware GPU Acceleration & Dynamic Graphics Switching
let gpuPref = 'high_performance';
let disableGpu = false;
try {
  const prefPath = path.join(app.getPath('userData'), 'gpu-preference.json');
  if (fs.existsSync(prefPath)) {
    const data = JSON.parse(fs.readFileSync(prefPath, 'utf8'));
    if (data && data.gpuPreference) gpuPref = data.gpuPreference;
    if (data && data.gpuAcceleration === false) disableGpu = true;
  }
} catch (e) {}

if (disableGpu || gpuPref === 'cpu_safe') {
  app.commandLine.appendSwitch('disable-gpu');
} else {
  if (gpuPref === 'high_performance' || gpuPref === 'hybrid') {
    app.commandLine.appendSwitch('force_high_performance_gpu');
  } else if (gpuPref === 'low_power') {
    app.commandLine.appendSwitch('force_low_power_gpu');
  }
  // Native Direct3D 11 ANGLE & Out-Of-Process GPU Canvas Pipeline (Matches Google Chrome performance)
  app.commandLine.appendSwitch('use-angle', 'd3d11');
  app.commandLine.appendSwitch('enable-gpu-rasterization');
  app.commandLine.appendSwitch('enable-oop-rasterization');
  app.commandLine.appendSwitch('canvas-oop-rasterization');
  app.commandLine.appendSwitch('enable-accelerated-2d-canvas');
  app.commandLine.appendSwitch('ignore-gpu-blocklist');
  app.commandLine.appendSwitch('disable-renderer-backgrounding');
  app.commandLine.appendSwitch('enable-features', 'CanvasOopRasterization,DirectCompositionOverlays,Accelerated2dCanvas,SharedArrayBuffer');
  app.commandLine.appendSwitch('disable-features', 'CalculateNativeWinOcclusion');
}

// Industry-Standard 8GB+ System RAM Allocation & High-Performance Cache Limits
app.commandLine.appendSwitch('js-flags', '--max-old-space-size=8192');
app.commandLine.appendSwitch('disk-cache-size', '1073741824');
app.commandLine.appendSwitch('media-cache-size', '536870912');
app.commandLine.appendSwitch('max-active-webgl-contexts', '32');

let mainWindow;
let isDocumentDirty = false;
let isForcingClose = false;

function extractFilePathFromArgv(argv) {
  if (!Array.isArray(argv)) return null;
  const validExts = ['.acp', '.dxf', '.dwg', '.bak', '.sv$'];
  for (let i = 1; i < argv.length; i++) {
    const arg = argv[i];
    if (arg && !arg.startsWith('--') && !arg.startsWith('-')) {
      const ext = path.extname(arg).toLowerCase();
      if (validExts.includes(ext) || arg.toLowerCase().endsWith('.acp.sv$')) {
        if (fs.existsSync(arg)) {
          return path.resolve(arg);
        }
      }
    }
  }
  return null;
}

const gotTheLock = app.requestSingleInstanceLock();
if (!gotTheLock) {
  app.quit();
} else {
  app.on('second-instance', (event, commandLine, workingDirectory) => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
      const filePath = extractFilePathFromArgv(commandLine);
      if (filePath && mainWindow.webContents) {
        mainWindow.webContents.send('open-file-path', filePath);
      }
    }
  });
}

ipcMain.on('save-gpu-preference', (event, data) => {
  try {
    const prefPath = path.join(app.getPath('userData'), 'gpu-preference.json');
    fs.writeFileSync(prefPath, JSON.stringify(data, null, 2));
  } catch (e) {}
});

function clearAppSessionLock() {
  try {
    const lockFile = path.join(app.getPath('userData'), 'app_session.lock');
    if (fs.existsSync(lockFile)) fs.unlinkSync(lockFile);
  } catch (e) {}
}

ipcMain.on('relaunch-app', () => {
  isDocumentDirty = false;
  clearAppSessionLock();
  app.relaunch();
  app.exit(0);
});

ipcMain.on('set-dirty', (event, val) => {
  isDocumentDirty = val;
});

ipcMain.on('force-close', () => {
  isForcingClose = true;
  isDocumentDirty = false;
  clearAppSessionLock();
  const win = (mainWindow && !mainWindow.isDestroyed()) ? mainWindow : BrowserWindow.getFocusedWindow();
  if (win && !win.isDestroyed()) {
    win.close();
  }
});

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    frame: false,
    titleBarStyle: 'hidden',
    webPreferences: {
      nodeIntegration: true,
      contextIsolation: false,
      backgroundThrottling: false,
      webgl: true
    },
    icon: [
      path.join(__dirname, 'icon.ico'),
      path.join(__dirname, '../public/icon.ico'),
      path.join(__dirname, '../dist/icon.ico'),
      path.join(__dirname, 'icon.png'),
      path.join(__dirname, '../public/icon.png')
    ].find(p => fs.existsSync(p))
  });

  mainWindow.setMenuBarVisibility(false);
  mainWindow.maximize();

  mainWindow.once('ready-to-show', () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.maximize();
      try {
        const { screen } = require('electron');
        const display = screen.getPrimaryDisplay();
        if (display && display.workArea) {
          const b = mainWindow.getBounds();
          if (b.width < display.workArea.width - 30 || b.height < display.workArea.height - 30) {
            mainWindow.setBounds(display.workArea);
          }
        }
      } catch (e) {}
    }
  });

  mainWindow.webContents.once('did-finish-load', () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('window:isMaximized-change', mainWindow.isMaximized());
    }
  });

  mainWindow.on('maximize', () => {
    if (mainWindow && mainWindow.webContents) {
      mainWindow.webContents.send('window:isMaximized-change', true);
    }
  });

  mainWindow.on('unmaximize', () => {
    if (mainWindow && mainWindow.webContents) {
      mainWindow.webContents.send('window:isMaximized-change', false);
    }
  });

  mainWindow.on('restore', () => {
    if (mainWindow && mainWindow.webContents) {
      mainWindow.webContents.send('window:isMaximized-change', mainWindow.isMaximized());
    }
  });

  mainWindow.on('enter-full-screen', () => {
    if (mainWindow && mainWindow.webContents) {
      mainWindow.webContents.send('window:isMaximized-change', true);
    }
  });

  mainWindow.on('leave-full-screen', () => {
    if (mainWindow && mainWindow.webContents) {
      mainWindow.webContents.send('window:isMaximized-change', mainWindow.isMaximized());
    }
  });

  // If running in dev mode, we connect to the Vite server
  if (process.argv.includes('--dev')) {
    const portArg = process.argv.find(a => a.startsWith('--port='));
    const devPort = portArg ? portArg.split('=')[1] : (process.env.PORT || 8080);
    const targetUrl = `http://127.0.0.1:${devPort}/app.html`;
    mainWindow.loadURL(targetUrl);

    mainWindow.webContents.on('did-fail-load', (event, errorCode, errorDescription, validatedURL) => {
      if (process.argv.includes('--dev') && validatedURL && validatedURL.includes('app.html')) {
        console.log(`[Electron Dev] Dev server not yet ready (${errorDescription}), retrying in 600ms...`);
        setTimeout(() => {
          if (mainWindow && !mainWindow.isDestroyed()) {
            mainWindow.loadURL(targetUrl);
          }
        }, 600);
      }
    });
  } else {
    // In production, we load the built app.html from dist (skipping the landing page)
    mainWindow.loadFile(path.join(__dirname, '../dist/app.html'));
  }

  // Prevent rogue navigation from turning the main CAD window blank white
  mainWindow.webContents.on('will-navigate', (event, url) => {
    if (!url.includes('app.html')) {
      event.preventDefault();
    }
  });

  // Handle renderer crash gracefully to prevent permanently blank white window
  mainWindow.webContents.on('render-process-gone', (event, details) => {
    console.error('[Electron Process Crash] Renderer process gone:', details);
    if (details && (details.reason === 'crashed' || details.reason === 'oom' || details.reason === 'killed')) {
      if (mainWindow && !mainWindow.isDestroyed()) {
        dialog.showMessageBox(mainWindow, {
          type: 'warning',
          title: 'Workspace Recovery',
          message: 'The CAD graphics renderer process encountered an unexpected issue and was restarted.',
          buttons: ['Reload Workspace']
        }).then(() => {
          if (mainWindow && !mainWindow.isDestroyed()) {
            mainWindow.reload();
          }
        }).catch(() => {});
      }
    }
  });

  // Block window.open from popping up unstyled frameless white windows on top of CAD canvas
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url && (url.startsWith('http://') || url.startsWith('https://'))) {
      const { shell } = require('electron');
      shell.openExternal(url);
    }
    return { action: 'deny' };
  });

  mainWindow.webContents.on('did-finish-load', () => {
    const initialFile = extractFilePathFromArgv(process.argv);
    if (initialFile) {
      setTimeout(() => {
        if (mainWindow && mainWindow.webContents) {
          mainWindow.webContents.send('open-file-path', initialFile);
        }
      }, 500);
    }
  });

  mainWindow.on('close', (e) => {
    if (isForcingClose) {
      clearAppSessionLock();
      return;
    }

    if (isDocumentDirty) {
      e.preventDefault();
      const targetWin = (mainWindow && !mainWindow.isDestroyed()) ? mainWindow : BrowserWindow.fromWebContents(e.sender);
      if (!targetWin || targetWin.isDestroyed()) {
        isForcingClose = true;
        clearAppSessionLock();
        return;
      }

      const choice = dialog.showMessageBoxSync(targetWin, {
        type: 'question',
        buttons: ['Save', 'Discard', 'Cancel'],
        defaultId: 0,
        cancelId: 2,
        title: 'Confirm Close',
        message: 'You have unsaved changes. Do you want to save your work before closing?'
      });

      if (choice === 0) {
        // Save: instruct renderer to save and then force-close
        if (targetWin.webContents && !targetWin.webContents.isDestroyed()) {
          targetWin.webContents.send('trigger-save-and-close');
        } else {
          isForcingClose = true;
          isDocumentDirty = false;
          clearAppSessionLock();
          targetWin.close();
        }
      } else if (choice === 1) {
        // Discard: mark forcing close, clean locks, and close window
        isForcingClose = true;
        isDocumentDirty = false;
        clearAppSessionLock();
        targetWin.close();
      }
      // choice === 2: Cancel (already prevented default, stay open)
    } else {
      clearAppSessionLock();
    }
  });

  mainWindow.on('closed', () => {
    clearAppSessionLock();
    mainWindow = null;
    isForcingClose = false;
  });
}

let wasPreviousCrash = false;

app.on('ready', () => {
  try {
    const lockFile = path.join(app.getPath('userData'), 'app_session.lock');
    if (fs.existsSync(lockFile)) {
      wasPreviousCrash = true;
    }
    fs.writeFileSync(lockFile, JSON.stringify({ pid: process.pid, time: Date.now() }), 'utf8');
  } catch (e) {}

  createWindow();
  
  // Check for updates
  try {
    if (autoUpdater) {
      autoUpdater.checkForUpdatesAndNotify().catch(() => {});
    }
  } catch (err) {}
});

app.on('before-quit', () => {
  clearAppSessionLock();
});

app.on('will-quit', () => {
  clearAppSessionLock();
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('activate', () => {
  if (mainWindow === null) {
    createWindow();
  }
});

try {
  if (autoUpdater) {
    autoUpdater.on('update-available', () => {
      console.log('Update available.');
    });

    autoUpdater.on('update-downloaded', () => {
      console.log('Update downloaded. Quitting and installing...');
      autoUpdater.quitAndInstall();
    });
  }
} catch (err) {}

ipcMain.handle('dialog:showOpenDialog', async (event, options) => {
  try {
    const parentWin = (mainWindow && !mainWindow.isDestroyed()) ? mainWindow : null;
    const result = parentWin ? await dialog.showOpenDialog(parentWin, options) : await dialog.showOpenDialog(options);
    return result;
  } catch (err) {
    return { canceled: true, filePaths: [], error: err.message };
  }
});

ipcMain.handle('dialog:showSaveDialog', async (event, options) => {
  try {
    const parentWin = (mainWindow && !mainWindow.isDestroyed()) ? mainWindow : null;
    const result = parentWin ? await dialog.showSaveDialog(parentWin, options) : await dialog.showSaveDialog(options);
    return result;
  } catch (err) {
    return { canceled: true, error: err.message };
  }
});

ipcMain.handle('app:batchPrintHtml', async (event, html) => {
  return new Promise((resolve) => {
    let printWin = new BrowserWindow({
      show: false,
      webPreferences: {
        nodeIntegration: false,
        contextIsolation: true
      }
    });

    const os = require('os');
    const tempPrintFile = path.join(os.tmpdir(), `cad_print_${Date.now()}_${Math.random().toString(36).slice(2, 8)}.html`);
    let hasTempFile = false;
    try {
      fs.writeFileSync(tempPrintFile, html, 'utf8');
      hasTempFile = true;
    } catch (writeErr) {
      console.warn('[Electron Print] Could not write temp print file, falling back to data URL:', writeErr);
    }

    const cleanupTemp = () => {
      if (hasTempFile) {
        try {
          if (fs.existsSync(tempPrintFile)) fs.unlinkSync(tempPrintFile);
        } catch (e) {}
      }
    };

    if (hasTempFile) {
      printWin.loadFile(tempPrintFile);
    } else {
      printWin.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(html)}`);
    }

    printWin.webContents.on('did-finish-load', () => {
      printWin.webContents.print({ silent: false, printBackground: true }, (success, failureReason) => {
        cleanupTemp();
        if (printWin && !printWin.isDestroyed()) printWin.close();
        resolve({ success, failureReason });
      });
    });

    printWin.webContents.on('did-fail-load', (e, code, desc) => {
      cleanupTemp();
      if (printWin && !printWin.isDestroyed()) printWin.close();
      resolve({ success: false, error: desc });
    });
  });
});

ipcMain.handle('fs:readFile', async (event, filePath, encoding) => {
  try {
    const rawBuf = fs.readFileSync(filePath);
    // Automatic ZIP / DWG / Binary Detection:
    // If file is ZIP (.acp: PK\x03\x04) or AutoCAD DWG (.dwg / AC10...), return raw Buffer directly
    // This prevents UTF-8 decoding from corrupting compressed .acp bundles and binary .dwg files
    const isZip = rawBuf.length >= 4 && rawBuf[0] === 0x50 && rawBuf[1] === 0x4B && rawBuf[2] === 0x03 && rawBuf[3] === 0x04;
    const isDwg = (filePath && filePath.toLowerCase().endsWith('.dwg')) ||
                  (rawBuf.length >= 4 && rawBuf[0] === 0x41 && rawBuf[1] === 0x43 && rawBuf[2] === 0x31 && rawBuf[3] === 0x30);

    if (isZip || isDwg || encoding === 'buffer' || encoding === 'binary') {
      const uint8 = new Uint8Array(rawBuf.buffer, rawBuf.byteOffset, rawBuf.byteLength);
      return { success: true, data: uint8, isBinary: true, isDwg };
    }
    const data = encoding ? rawBuf.toString(encoding) : rawBuf.toString('utf8');
    return { success: true, data };
  } catch (err) {
    return { success: false, error: err.message };
  }
});

ipcMain.handle('fs:readFileBuffer', async (event, filePath) => {
  try {
    const rawBuf = fs.readFileSync(filePath);
    const uint8 = new Uint8Array(rawBuf.buffer, rawBuf.byteOffset, rawBuf.byteLength);
    return { success: true, data: uint8, isBinary: true };
  } catch (err) {
    return { success: false, error: err.message };
  }
});

let dwgdxfModule = null;
let dwgdxfInitialized = false;

function getDwgdxfWasmUrl() {
  const candidateDirs = [
    path.join(__dirname, '../node_modules/dwgdxf/dist/wasm'),
    path.join(__dirname, '../public/wasm/dwgdxf'),
    path.join(__dirname, '../dist/wasm/dwgdxf'),
    path.join(process.resourcesPath || '', 'app/dist/wasm/dwgdxf'),
    path.join(process.resourcesPath || '', 'app.asar.unpacked/node_modules/dwgdxf/dist/wasm')
  ];

  for (const dir of candidateDirs) {
    if (dir && fs.existsSync(dir) && fs.existsSync(path.join(dir, 'dwgdxf_bg.wasm'))) {
      const normalized = dir.replace(/\\/g, '/');
      return 'file:///' + (normalized.startsWith('/') ? normalized.substring(1) : normalized);
    }
  }
  return null;
}

ipcMain.handle('dwg:convertToDXF', async (event, dataOrPath) => {
  try {
    let uint8;
    if (typeof dataOrPath === 'string') {
      const raw = fs.readFileSync(dataOrPath);
      uint8 = new Uint8Array(raw.buffer, raw.byteOffset, raw.byteLength);
    } else if (Buffer.isBuffer(dataOrPath)) {
      uint8 = new Uint8Array(dataOrPath.buffer, dataOrPath.byteOffset, dataOrPath.byteLength);
    } else if (dataOrPath instanceof Uint8Array) {
      uint8 = dataOrPath;
    } else if (dataOrPath && Array.isArray(dataOrPath.data)) {
      uint8 = new Uint8Array(dataOrPath.data);
    } else if (dataOrPath && dataOrPath.buffer) {
      uint8 = new Uint8Array(dataOrPath.buffer);
    } else {
      throw new Error('Invalid DWG data provided to dwg:convertToDXF');
    }

    if (!dwgdxfModule) {
      try {
        dwgdxfModule = require('dwgdxf');
      } catch (reqErr) {
        throw new Error('dwgdxf module not found: ' + reqErr.message);
      }
    }

    if (!dwgdxfInitialized) {
      const wasmUrl = getDwgdxfWasmUrl();
      if (wasmUrl) {
        await dwgdxfModule.init({ wasmBase: wasmUrl });
      } else {
        await dwgdxfModule.init();
      }
      dwgdxfInitialized = true;
    }

    const startTime = Date.now();
    const dxfBytes = await dwgdxfModule.convertDwgToDxf(uint8);
    const dxfText = Buffer.from(dxfBytes).toString('utf8');
    const durationMs = Date.now() - startTime;

    return {
      success: true,
      dxfText,
      durationMs,
      dxfByteLength: dxfBytes.length
    };
  } catch (err) {
    console.error('[Electron IPC] dwg:convertToDXF error:', err);
    return {
      success: false,
      error: err.message || String(err)
    };
  }
});

ipcMain.handle('fs:writeFile', async (event, filePath, data, encoding) => {
  try {
    if (encoding === 'binary' || encoding === 'base64') {
      const buf = Buffer.isBuffer(data) ? data : Buffer.from(data, encoding);
      fs.writeFileSync(filePath, buf);
    } else if (Buffer.isBuffer(data) || data instanceof Uint8Array || Array.isArray(data)) {
      fs.writeFileSync(filePath, Buffer.from(data));
    } else {
      fs.writeFileSync(filePath, data, encoding || 'utf8');
    }
    return { success: true };
  } catch (err) {
    return { success: false, error: err.message };
  }
});

ipcMain.handle('fs:atomicWriteFile', async (event, filePath, data, encoding) => {
  try {
    const dir = path.dirname(filePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    const tmpPath = `${filePath}.tmp_${Date.now()}`;
    if (encoding === 'binary' || encoding === 'base64') {
      const buf = Buffer.isBuffer(data) ? data : Buffer.from(data, encoding);
      fs.writeFileSync(tmpPath, buf);
    } else if (Buffer.isBuffer(data) || data instanceof Uint8Array || Array.isArray(data)) {
      fs.writeFileSync(tmpPath, Buffer.from(data));
    } else {
      fs.writeFileSync(tmpPath, data, encoding || 'utf8');
    }
    const stat = fs.statSync(tmpPath);
    if (stat.size === 0 && (typeof data === 'string' ? data.length > 0 : true)) {
      throw new Error('Zero-byte temporary file detected, atomic write aborted.');
    }
    if (fs.existsSync(filePath)) {
      try { fs.unlinkSync(filePath); } catch (e) {}
    }
    fs.renameSync(tmpPath, filePath);
    return { success: true };
  } catch (err) {
    return { success: false, error: err.message };
  }
});

ipcMain.handle('fs:exists', async (event, filePath) => {
  return fs.existsSync(filePath);
});

ipcMain.handle('fs:copyFile', async (event, src, dest) => {
  try {
    fs.copyFileSync(src, dest);
    return { success: true };
  } catch (err) {
    return { success: false, error: err.message };
  }
});

ipcMain.handle('fs:rename', async (event, src, dest) => {
  try {
    if (fs.existsSync(dest)) {
      fs.unlinkSync(dest);
    }
    fs.renameSync(src, dest);
    return { success: true };
  } catch (err) {
    return { success: false, error: err.message };
  }
});

ipcMain.handle('fs:unlink', async (event, filePath) => {
  try {
    fs.unlinkSync(filePath);
    return { success: true };
  } catch (err) {
    return { success: false, error: err.message };
  }
});

// Sync/async unhandled unlink for beforeunload
ipcMain.on('fs:unlink', (event, filePath) => {
  try { fs.unlinkSync(filePath); } catch (e) {}
});

ipcMain.handle('fs:mkdir', async (event, dirPath) => {
  try {
    if (!fs.existsSync(dirPath)) {
      fs.mkdirSync(dirPath, { recursive: true });
    }
    return { success: true };
  } catch (err) {
    return { success: false, error: err.message };
  }
});

ipcMain.handle('fs:readDir', async (event, dirPath) => {
  try {
    const files = fs.readdirSync(dirPath);
    return { success: true, files };
  } catch (err) {
    return { success: false, error: err.message };
  }
});

ipcMain.handle('fs:stat', async (event, filePath) => {
  try {
    const stats = fs.statSync(filePath);
    return { 
      success: true, 
      stats: {
        size: stats.size,
        mtimeMs: stats.mtimeMs
      }
    };
  } catch (err) {
    return { success: false, error: err.message };
  }
});

ipcMain.handle('app:getPath', async (event, name) => {
  return app.getPath(name);
});

ipcMain.handle('app:getAutosaveDir', async () => {
  try {
    const autoDir = path.join(app.getPath('userData'), 'Autosave');
    if (!fs.existsSync(autoDir)) {
      fs.mkdirSync(autoDir, { recursive: true });
    }
    return { success: true, path: autoDir };
  } catch (err) {
    const tempDir = path.join(app.getPath('temp'), 'Arch2D_Autosave');
    if (!fs.existsSync(tempDir)) fs.mkdirSync(tempDir, { recursive: true });
    return { success: true, path: tempDir };
  }
});

ipcMain.handle('app:openAutosaveFolder', async () => {
  const { shell } = require('electron');
  try {
    const autoDir = path.join(app.getPath('userData'), 'Autosave');
    if (!fs.existsSync(autoDir)) fs.mkdirSync(autoDir, { recursive: true });
    await shell.openPath(autoDir);
    return { success: true };
  } catch (err) {
    return { success: false, error: err.message };
  }
});

ipcMain.handle('fs:writeLockFile', async (event, lockPath, meta) => {
  try {
    const lockData = JSON.stringify({
      pid: process.pid,
      user: process.env.USERNAME || process.env.USER || 'User',
      machine: process.env.COMPUTERNAME || 'PC',
      timestamp: new Date().toISOString(),
      ...(meta || {})
    }, null, 2);
    fs.writeFileSync(lockPath, lockData, 'utf8');
    return { success: true };
  } catch (err) {
    return { success: false, error: err.message };
  }
});

ipcMain.handle('fs:removeLockFile', async (event, lockPath) => {
  try {
    if (fs.existsSync(lockPath)) {
      fs.unlinkSync(lockPath);
    }
    return { success: true };
  } catch (err) {
    return { success: false, error: err.message };
  }
});

ipcMain.handle('fs:checkLockFile', async (event, lockPath) => {
  try {
    if (fs.existsSync(lockPath)) {
      const data = fs.readFileSync(lockPath, 'utf8');
      return { exists: true, data: JSON.parse(data) };
    }
    return { exists: false };
  } catch (err) {
    return { exists: false, error: err.message };
  }
});

ipcMain.handle('app:checkCrashState', async () => {
  const crashed = wasPreviousCrash;
  wasPreviousCrash = false;
  return { crashed };
});

ipcMain.handle('app:getUserTexturesPath', async () => {
  try {
    const userTexDir = path.join(app.getPath('userData'), 'textures');
    if (!fs.existsSync(userTexDir)) {
      fs.mkdirSync(userTexDir, { recursive: true });
    }
    return { success: true, path: userTexDir };
  } catch (err) {
    return { success: false, error: err.message };
  }
});

ipcMain.handle('app:openPath', async (event, targetPath) => {
  const { shell } = require('electron');
  try {
    if (fs.existsSync(targetPath)) {
      await shell.openPath(targetPath);
      return { success: true };
    }
    return { success: false, error: 'Path not found' };
  } catch (err) {
    return { success: false, error: err.message };
  }
});

ipcMain.handle('fs:readDirectoryImages', async (event, dirPath) => {
  try {
    if (!dirPath || !fs.existsSync(dirPath)) {
      return { success: false, error: 'Directory does not exist', images: [] };
    }
    const entries = fs.readdirSync(dirPath, { withFileTypes: true });
    const validExts = new Set(['.png', '.jpg', '.jpeg', '.webp', '.svg', '.bmp', '.gif']);
    const images = [];
    for (const entry of entries) {
      if (entry.isFile()) {
        const ext = path.extname(entry.name).toLowerCase();
        if (validExts.has(ext)) {
          const fullPath = path.join(dirPath, entry.name);
          try {
            const buf = fs.readFileSync(fullPath);
            const mime = ext === '.png' ? 'image/png' : (ext === '.webp' ? 'image/webp' : (ext === '.svg' ? 'image/svg+xml' : 'image/jpeg'));
            const dataUrl = `data:${mime};base64,${buf.toString('base64')}`;
            images.push({
              name: entry.name,
              path: fullPath,
              dataUrl: dataUrl
            });
          } catch (e) {
            console.warn(`[Electron] Error reading image ${fullPath}:`, e);
          }
        }
      }
    }
    return { success: true, images };
  } catch (err) {
    return { success: false, error: err.message, images: [] };
  }
});

// ---- Custom Window Controls ----
function getTargetWindow(event) {
  if (event && event.sender) {
    const win = BrowserWindow.fromWebContents(event.sender);
    if (win && !win.isDestroyed()) return win;
  }
  if (mainWindow && !mainWindow.isDestroyed()) return mainWindow;
  const focused = BrowserWindow.getFocusedWindow();
  if (focused && !focused.isDestroyed()) return focused;
  return null;
}

ipcMain.on('window:minimize', (event) => {
  const win = getTargetWindow(event);
  if (win) win.minimize();
});

ipcMain.on('window:maximize', (event) => {
  const win = getTargetWindow(event);
  if (!win) return;
  
  const { screen } = require('electron');
  const display = screen.getDisplayMatching(win.getBounds()) || screen.getPrimaryDisplay();
  const workArea = display ? display.workArea : null;
  const currentBounds = win.getBounds();

  // On Windows frameless windows (frame: false), Windows Aero Snap can trap
  // the window in half-screen or report isMaximized() improperly.
  const isCoveringWorkArea = workArea ? (
    Math.abs(currentBounds.x - workArea.x) <= 15 &&
    Math.abs(currentBounds.y - workArea.y) <= 15 &&
    Math.abs(currentBounds.width - workArea.width) <= 25 &&
    Math.abs(currentBounds.height - workArea.height) <= 25
  ) : false;

  if (win.isMaximized() || isCoveringWorkArea) {
    win.unmaximize();
    setTimeout(() => {
      if (!win.isDestroyed()) {
        const b = win.getBounds();
        if (workArea && Math.abs(b.width - workArea.width) <= 25 && Math.abs(b.height - workArea.height) <= 25) {
          const w = Math.min(1280, Math.floor(workArea.width * 0.85));
          const h = Math.min(840, Math.floor(workArea.height * 0.85));
          win.setBounds({
            x: Math.floor(workArea.x + (workArea.width - w) / 2),
            y: Math.floor(workArea.y + (workArea.height - h) / 2),
            width: w,
            height: h
          });
        }
        win.webContents.send('window:isMaximized-change', false);
      }
    }, 60);
  } else {
    win.maximize();
    setTimeout(() => {
      if (!win.isDestroyed()) {
        const b = win.getBounds();
        const stillNotFull = workArea && (
          b.width < workArea.width - 30 ||
          b.height < workArea.height - 30
        );
        if (stillNotFull || !win.isMaximized()) {
          if (workArea) win.setBounds(workArea);
        }
        win.webContents.send('window:isMaximized-change', true);
      }
    }, 60);
  }
});

ipcMain.on('window:toggleFullscreen', (event) => {
  const win = getTargetWindow(event);
  if (!win) return;
  win.setFullScreen(!win.isFullScreen());
});

ipcMain.on('window:close', (event) => {
  const win = getTargetWindow(event);
  if (win && !win.isDestroyed()) win.close();
});

ipcMain.handle('window:isMaximized', (event) => {
  const win = getTargetWindow(event);
  if (!win) return false;
  if (win.isMaximized()) return true;
  try {
    const { screen } = require('electron');
    const display = screen.getDisplayMatching(win.getBounds()) || screen.getPrimaryDisplay();
    const workArea = display ? display.workArea : null;
    if (!workArea) return false;
    const b = win.getBounds();
    return (Math.abs(b.width - workArea.width) <= 25 && Math.abs(b.height - workArea.height) <= 25);
  } catch (e) {
    return false;
  }
});

ipcMain.handle('window:isFullscreen', (event) => {
  const win = getTargetWindow(event);
  return win ? win.isFullScreen() : false;
});

// ---- Plugin Window Controls ----
ipcMain.on('plugin:openWindow', (event, filePath, title) => {
  const pluginWin = new BrowserWindow({
    width: 1200,
    height: 800,
    title: title || 'Plugin',
    webPreferences: {
      nodeIntegration: true,
      contextIsolation: false
    }
  });
  pluginWin.setMenuBarVisibility(false);
  pluginWin.loadFile(path.resolve(filePath));
});
