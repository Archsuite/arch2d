const fs = require('fs');

const data = JSON.parse(fs.readFileSync('package.json', 'utf8'));

// Add main
data.main = "electron/main.cjs";

// Update scripts
data.scripts = data.scripts || {};
data.scripts["electron:dev"] = "concurrently \"vite\" \"wait-on http://localhost:5173 && electron . --dev\"";
data.scripts["electron:build"] = "vite build && electron-builder";

// Add build config
data.build = {
  "appId": "com.plinthcad.app",
  "productName": "Plinth CAD",
  "directories": {
    "output": "release"
  },
  "files": [
    "dist/**/*",
    "electron/**/*",
    "package.json"
  ],
  "win": {
    "target": "nsis"
  },
  "nsis": {
    "oneClick": false,
    "allowToChangeInstallationDirectory": true,
    "createDesktopShortcut": true,
    "createStartMenuShortcut": true,
    "uninstallDisplayName": "Plinth CAD Uninstaller"
  }
};

fs.writeFileSync('package.json', JSON.stringify(data, null, 2));
console.log('package.json updated');
