const fs = require('fs');

let js = fs.readFileSync('src/app/CADApplication.js', 'utf8');

const oldReindex = `      remaining.forEach((t, i) => {
        t.id = 'tab-' + i;
        t.onclick = () => this.switchDocument(i);
        const closeBtn = t.querySelector('.file-tab-close');
        if(closeBtn) closeBtn.onclick = (e) => this.closeDocument(i, e);
      });`;

const newReindex = `      remaining.forEach((t, i) => {
        t.id = 'tab-' + i;
        t.setAttribute('onclick', 'app.switchDocument(' + i + ')');
        t.onclick = null;
        const closeBtn = t.querySelector('.file-tab-close');
        if(closeBtn) {
           closeBtn.setAttribute('onclick', 'app.closeDocument(' + i + ', event)');
           closeBtn.onclick = null;
        }
      });`;

if (js.includes(oldReindex)) {
  js = js.replace(oldReindex, newReindex);
  fs.writeFileSync('src/app/CADApplication.js', js);
  console.log("Fixed tab double-firing bug!");
} else {
  console.log("Could not find the reindex loop in closeDocument!");
}
