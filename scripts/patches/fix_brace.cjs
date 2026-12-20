const fs = require('fs');
let js = fs.readFileSync('src/app/CADApplication.js', 'utf8');

js = js.replace(
  `  }
  }
  
  async onDblClick(e) {`,
  `  }
  
  async onDblClick(e) {`
);

fs.writeFileSync('src/app/CADApplication.js', js);
console.log("Fixed extra closing brace syntax error!");
