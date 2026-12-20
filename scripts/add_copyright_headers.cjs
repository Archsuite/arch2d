/**
 * Plinth CAD — add_copyright_headers.cjs
 * Adds Apache 2.0 copyright header to all source JS files.
 */
const fs = require('fs');
const path = require('path');

const HEADER = `/**
 * Plinth CAD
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

`;

const targetFiles = [
  'src/app/CADApplication.js',
  'src/entities/Geometry.js',
  'src/math/Vec2.js',
  'src/core/Layer.js',
  'src/core/Transform.js',
  'src/io/DXFHandler.js',
  'src/systems/SnapSystem.js',
  'src/systems/UndoManager.js',
  'src/main.js',
  'electron/main.cjs',
];

let count = 0;
for (const relPath of targetFiles) {
  const fullPath = path.join(__dirname, relPath);
  if (!fs.existsSync(fullPath)) {
    console.log(`SKIP (not found): ${relPath}`);
    continue;
  }
  let content = fs.readFileSync(fullPath, 'utf8');
  
  // Skip if already has copyright
  if (content.includes('Copyright 2026 David Paul Sales')) {
    console.log(`SKIP (already has header): ${relPath}`);
    continue;
  }
  
  // Remove any old header starting with // ==== or similar if found
  content = content.replace(/^\/\/ ={3,}[\s\S]*?={3,}\n/m, '');
  
  fs.writeFileSync(fullPath, HEADER + content.trimStart(), 'utf8');
  console.log(`✅ Added header: ${relPath}`);
  count++;
}

console.log(`\nDone! ${count} files updated.`);
