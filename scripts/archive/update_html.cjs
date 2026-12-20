const fs = require('fs');

let html = fs.readFileSync('D:\\myCADapp\\app.html', 'utf8');

// Insert Jamb Depth after Frame/Jamb Thickness
const jambThicknessDiv = `<div style="display: flex; justify-content: space-between; align-items: center;">
          <label style="font-size: 11px;">Frame/Jamb Thickness:</label>
          <input type="number" id="openingSettingsFrameThickness" value="50" style="width: 80px; padding: 4px; background: var(--bg-dark); color: var(--text-primary); border: 1px solid var(--border); border-radius: 4px;" />
        </div>`;

const jambDepthDiv = `
        <div style="display: flex; justify-content: space-between; align-items: center;">
          <label style="font-size: 11px;">Jamb Depth (0 = flush with wall):</label>
          <input type="number" id="openingSettingsJambDepth" value="0" style="width: 80px; padding: 4px; background: var(--bg-dark); color: var(--text-primary); border: 1px solid var(--border); border-radius: 4px;" />
        </div>`;

html = html.replace(jambThicknessDiv, jambThicknessDiv + jambDepthDiv);

// Insert Swing Color after Swing Style
const swingStyleDivRegex = /<div id="openingSettingsSwingRow"[\s\S]*?<\/div>/;
const swingStyleMatch = html.match(swingStyleDivRegex);

if (swingStyleMatch) {
  const swingColorDiv = `
        <div id="openingSettingsSwingColorRow" style="display: flex; justify-content: space-between; align-items: center;">
          <label style="font-size: 11px;">Swing Color:</label>
          <input type="color" id="openingSettingsSwingColor" value="#888888" style="width: 120px; padding: 0; background: transparent; border: 1px solid var(--border); border-radius: 4px; cursor: pointer; height: 26px;" />
        </div>`;
  html = html.replace(swingStyleMatch[0], swingStyleMatch[0] + swingColorDiv);
}

fs.writeFileSync('D:\\myCADapp\\app.html', html);
console.log('Successfully updated app.html');
