const fs = require('fs');
let js = fs.readFileSync('src/systems/ToolManager.js', 'utf8');

const regex = /const parsed = DXFHandler\.parse\(text\);[\s\S]*?importCount\+\+;\s*\}\s*\}\s*\} catch \(e\) \{/m;

const replacement = `const parsed = DXFHandler.parse(text);
        if (parsed) {
          let hasImported = false;
          
          // 1. Extract any embedded Dictionary Blocks
          if (parsed.metadata && parsed.metadata.blocks && parsed.metadata.blocks.size > 0) {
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
                hasImported = true;
              }
            });
          }
          
          // 2. Wrap Model Space entities into a Block (if they exist)
          if (parsed.entities && parsed.entities.length > 0) {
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
            hasImported = true;
          }
          
          if (hasImported) importCount++;
        }
      } catch (e) {`;

js = js.replace(regex, replacement);
fs.writeFileSync('src/systems/ToolManager.js', js);
console.log("Updated ToolManager Library DXF import logic.");
