const fs = require('fs');
let js = fs.readFileSync('src/systems/ToolManager.js', 'utf8');

const searchStr = `  async handleLibraryImport(event) {
    const files = event.target.files;
    if (!files || files.length === 0) return;
    
    let importCount = 0;
    for (let i = 0; i < files.length; i++) {
      let tabImported = document.getElementById('catTabImported');
      if (tabImported) {
        tabImported.style.display = 'block';
        this.selectLibraryCategory('Imported', tabImported);
      } else {
        this.selectLibraryCategory('Imported');
      }
      this.cmdLog(\`Imported \${importCount} blocks to the library.\`);
    } else {
      this.cmdLog(\`No valid DXF objects found to import.\`);
    }
    
    // Clear the input so the user can import the exact same folder again if needed
    event.target.value = '';
  }`;

const correctBody = `  async handleLibraryImport(event) {
    const files = event.target.files;
    if (!files || files.length === 0) return;
    
    let importCount = 0;
    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      if (!file.name.toLowerCase().endsWith('.dxf')) continue;
      
      try {
        const text = await file.text();
        const parsed = DXFHandler.parse(text);
        if (parsed) {
          let hasBlocks = parsed.metadata && parsed.metadata.blocks && parsed.metadata.blocks.size > 0;
          let hasEntities = parsed.entities && parsed.entities.length > 0;

          if (hasEntities || hasBlocks) {
            if (hasBlocks) {
              parsed.metadata.blocks.forEach((nestedBlock, nestedName) => {
                if (!this.blocks.has(nestedName)) {
                  this.blocks.set(nestedName, nestedBlock);
                  let foundDefault = false;
                  for (let j = 0; j < DefaultLibrary.blocks.length; j++) {
                    if (DefaultLibrary.blocks[j].name === nestedName) {
                      DefaultLibrary.blocks[j] = nestedBlock;
                      foundDefault = true;
                      break;
                    }
                  }
                  if (!foundDefault) {
                    DefaultLibrary.blocks.push(nestedBlock);
                  }
                }
              });
            }
            
            if (hasEntities) {
              const blockName = file.name.replace(/\\.dxf$/i, '');
              let minX=Infinity, minY=Infinity, maxX=-Infinity, maxY=-Infinity;
              parsed.entities.forEach(e => {
                if (e.getBounds) {
                   const bounds = e.getBounds();
                   if (bounds.min.x < minX) minX = bounds.min.x;
                   if (bounds.min.y < minY) minY = bounds.min.y;
                   if (bounds.max.x > maxX) maxX = bounds.max.x;
                   if (bounds.max.y > maxY) maxY = bounds.max.y;
                }
              });
              const cx = minX === Infinity ? 0 : (minX + maxX)/2;
              const cy = minY === Infinity ? 0 : (minY + maxY)/2;
              
              const b = new BlockEntity(blockName, parsed.entities, new Vec2(cx, cy));
              b.category = 'Imported';
              
              let existing = null;
              let idx = -1;
              for (let j = 0; j < DefaultLibrary.blocks.length; j++) {
                 if (DefaultLibrary.blocks[j].name === blockName) {
                    existing = DefaultLibrary.blocks[j];
                    idx = j;
                    break;
                 }
              }
              if (idx !== -1) {
                 DefaultLibrary.blocks[idx] = b;
              } else {
                 DefaultLibrary.blocks.push(b);
              }
              this.blocks.set(blockName, b);
            }
            importCount++;
          }
        }
      } catch (e) {
        console.error(\`Failed to import \${file.name}:\`, e);
      }
    }
    
    if (importCount > 0) {
      let tabImported = document.getElementById('catTabImported');
      if (tabImported) {
        tabImported.style.display = 'block';
        this.selectLibraryCategory('Imported', tabImported);
      } else {
        this.selectLibraryCategory('Imported');
      }
      this.cmdLog(\`Imported \${importCount} blocks to the library.\`);
    } else {
      this.cmdLog(\`No valid DXF objects found to import.\`);
    }
    
    // Clear the input so the user can import the exact same folder again if needed
    event.target.value = '';
  }`;

if (js.includes(searchStr)) {
  js = js.replace(searchStr, correctBody);
  fs.writeFileSync('src/systems/ToolManager.js', js);
  console.log("SUCCESS");
} else {
  console.log("String not found!");
}
