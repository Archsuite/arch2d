import { createServer } from 'vite';
import { spawn } from 'child_process';
import electronPath from 'electron';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

const PORT = 8080;
const HOST = '127.0.0.1';

// Check if SaaS Vite server is already running on port 8080
function isServerRunning(host, port) {
  return new Promise((resolve) => {
    const req = http.get({
      host,
      port,
      path: '/app.html',
      timeout: 800
    }, (res) => {
      resolve(true);
      res.resume();
    });
    req.on('error', () => resolve(false));
    req.on('timeout', () => {
      req.destroy();
      resolve(false);
    });
  });
}

async function start() {
  console.log('=====================================================');
  console.log('       ArchitectCAD SaaS-Derived Desktop Runner      ');
  console.log('=====================================================');
  console.log(`  - Target Host: ${HOST}`);
  console.log(`  - Target Port: ${PORT} (Matches SaaS Server Exactly)`);
  console.log('  - Live Code Sync with Instant Hot-Reload');
  console.log('=====================================================\n');

  const alreadyRunning = await isServerRunning(HOST, PORT);
  let viteServer = null;

  if (alreadyRunning) {
    console.log(`[Desktop Runner] Detected active SaaS Vite server on http://${HOST}:${PORT}. Connecting directly...`);
  } else {
    console.log(`[Desktop Runner] Starting live Vite server on http://${HOST}:${PORT}...`);
    viteServer = await createServer({
      root: rootDir,
      server: {
        port: PORT,
        host: HOST,
        strictPort: true
      }
    });
    await viteServer.listen();
    console.log(`[Desktop Runner] Vite server ready at http://${HOST}:${PORT}/app.html`);
  }

  console.log('[Desktop Runner] Launching Electron window...');
  const electronProcess = spawn(electronPath, [rootDir, '--dev', `--port=${PORT}`], {
    cwd: rootDir,
    stdio: 'inherit',
    env: { ...process.env, PORT: String(PORT) }
  });

  let isExiting = false;
  const cleanup = async () => {
    if (isExiting) return;
    isExiting = true;
    if (viteServer) {
      console.log('\n[Desktop Runner] Shutting down Vite server...');
      try {
        await viteServer.close();
      } catch (_) {}
    }
    console.log('[Desktop Runner] Session complete. Exiting.');
    process.exit(0);
  };

  electronProcess.on('close', async (code) => {
    console.log(`[Desktop Runner] Electron window closed (exit code ${code}).`);
    await cleanup();
  });

  electronProcess.on('error', async (err) => {
    console.error('[Desktop Runner] Failed to spawn Electron:', err);
    await cleanup();
  });

  process.on('SIGINT', cleanup);
  process.on('SIGTERM', cleanup);
}

start().catch(err => {
  console.error('[Desktop Runner] Fatal error:', err);
  process.exit(1);
});
