import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';

const sourceDir = path.resolve('d:/myCADapp/plugin/SketchupBridge');
const stagingDir = path.resolve('d:/myCADapp/scratch/rbz_staging');
const outPath = path.join(sourceDir, 'zynecad_sketchup_bridge.rbz');
const publicOut = path.resolve('d:/myCADapp/public/zynecad_sketchup_bridge.rbz');

console.log('Packaging SketchUp Ruby Extension to .rbz...');

// Prepare staging folder
if (fs.existsSync(stagingDir)) {
  fs.rmSync(stagingDir, { recursive: true, force: true });
}
fs.mkdirSync(stagingDir, { recursive: true });

// Copy zynecad_bridge.rb
fs.copyFileSync(
  path.join(sourceDir, 'zynecad_bridge.rb'),
  path.join(stagingDir, 'zynecad_bridge.rb')
);

// Copy zynecad_bridge directory recursively
const targetSubdir = path.join(stagingDir, 'zynecad_bridge');
fs.cpSync(path.join(sourceDir, 'zynecad_bridge'), targetSubdir, { recursive: true });

// Remove old zip if present
if (fs.existsSync(outPath)) fs.unlinkSync(outPath);
if (fs.existsSync(publicOut)) fs.unlinkSync(publicOut);

// Use PowerShell Compress-Archive
const tempZip = path.resolve('d:/myCADapp/scratch/bridge.zip');
if (fs.existsSync(tempZip)) fs.unlinkSync(tempZip);

execSync(`powershell -Command "Compress-Archive -Path '${stagingDir}\\*' -DestinationPath '${tempZip}' -Force"`, { stdio: 'inherit' });

fs.renameSync(tempZip, outPath);
fs.copyFileSync(outPath, publicOut);

console.log(`✓ RBZ Created: ${outPath} (${fs.statSync(outPath).size} bytes)`);
console.log(`✓ Copied to public/ for web app downloads: ${publicOut}`);
