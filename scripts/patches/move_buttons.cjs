const fs = require('fs');

let html = fs.readFileSync('index.html', 'utf8');

// The block to extract
const blockStart = '<div class="toolbar-btn" onclick="app.showHomeScreen()" title="Home">';
const blockEndStr = '<div class="toolbar-sep"></div>';
// We need to find the specific blockEnd that precedes tbSelect
const tbSelectStr = '<div class="toolbar-btn" id="tbSelect"';

const startIndex = html.indexOf(blockStart);
const tbSelectIndex = html.indexOf(tbSelectStr);
const blockEndIndex = html.lastIndexOf(blockEndStr, tbSelectIndex) + blockEndStr.length;

const extractedBlock = html.substring(startIndex, blockEndIndex);

// Remove the block from toolbar
html = html.substring(0, startIndex) + html.substring(blockEndIndex);

// Inject into titlebar-controls
const targetStr = '<div class="window-btn minimize"';
const targetIndex = html.indexOf(targetStr);

const wrapper = `
    <div style="display:flex; align-items:center; margin-right:15px; -webkit-app-region: no-drag;">
      ${extractedBlock}
    </div>
    `;

html = html.substring(0, targetIndex) + wrapper + html.substring(targetIndex);

fs.writeFileSync('index.html', html);
console.log("Moved toolbar buttons to titlebar!");
