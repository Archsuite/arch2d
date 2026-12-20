const fs = require('fs');
let c = fs.readFileSync('src/systems/ToolManager.js', 'utf8');

const targetRegex = /    \} else \{\n      this\.setTool\(this\.currentTool\);\n    \}\n  \}\n\n\n\n  drawToolPreview\(wp, sp\) \{/;
const replacement = `    } else {
      this.setTool(this.currentTool);
    }
  }

  cancelTool() {
    this.setTool('select');
    if (this.app.selectionManager) this.app.selectionManager.clearSelection();
    this.toolState = {};
    this.app.lastPoint = null;
    document.getElementById('cmdPrompt').textContent='Command:';
    this.app.needsFullRender = true;
  }

  drawToolPreview(wp, sp) {`;

c = c.replace(targetRegex, replacement);
fs.writeFileSync('src/systems/ToolManager.js', c);
console.log("Restored cancelTool()");
