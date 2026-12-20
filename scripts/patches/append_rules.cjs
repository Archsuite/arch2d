const fs = require('fs');
let c = fs.readFileSync('.agents/AGENTS.md', 'utf8');

const newRules = `
# Core Architecture & Monolith Rules
1. **CADApplication.js Monolith**: The application relies heavily on \`CADApplication.js\` as a monolithic core file that handles tool logic, drawing, and UI event callbacks. While there are separate files like \`ToolManager.js\` or \`UIManager.js\` in the \`src/systems/\` folder, always verify if a function is actually actively called/instantiated from \`CADApplication.js\` before modifying the external systems, as some might be orphaned or out of sync from a previous refactor. 

# Theme & CSS Architecture Rules
1. **CSS Custom Properties**: The theme system relies entirely on CSS Custom Properties (e.g. \`--bg-dark\`, \`--text-primary\`) defined in \`style.css\`. 
2. **Theme Toggling**: To toggle themes, apply the \`data-theme="light"\` attribute to \`document.documentElement\` (e.g. \`document.documentElement.setAttribute('data-theme', 'light')\`). Do NOT manually override inline styles using \`setProperty()\` in Javascript, as this is brittle and fails to cover hover states, input fields, and dynamic UI elements.
`;

c += newRules;
fs.writeFileSync('.agents/AGENTS.md', c);
console.log('Appended rules to AGENTS.md');
