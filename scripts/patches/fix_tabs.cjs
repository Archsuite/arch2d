const fs = require('fs');

// Fix style.css
let css = fs.readFileSync('src/style.css', 'utf8');

css = css.replace(
  `.file-tab.active {
  background: var(--bg-base);
  color: var(--accent);
  border-color: var(--accent);
  border-bottom-color: var(--bg-base);
}`,
  `.file-tab.active {
  background: var(--bg-base);
  color: var(--accent);
  border-color: var(--accent);
  margin-bottom: -1px;
  border-bottom: 1px solid var(--bg-base);
  position: relative;
  z-index: 1;
}`
);

fs.writeFileSync('src/style.css', css);

// Fix CADApplication.js
let js = fs.readFileSync('src/app/CADApplication.js', 'utf8');

js = js.replace(
  `  switchDocument(index) {
    if (this.activeDocId === index) return;
    if (this.documents[this.activeDocId] !== undefined) {
      this.documents[this.activeDocId] = this.captureDocumentState();
    }
    this.activeDocId = index;
    if (this.documents[index]) {
      this.loadDocumentState(this.documents[index]);
    }
    const tabs = document.querySelectorAll('.file-tab');
    tabs.forEach((t, i) => {
      if (i === index) t.classList.add('active');
      else t.classList.remove('active');
    });
  }`,
  `  switchDocument(index) {
    if (this.activeDocId === index) return;
    if (this.documents[this.activeDocId] !== undefined) {
      this.documents[this.activeDocId] = this.captureDocumentState();
    }
    this.activeDocId = index;
    // Set active tab class BEFORE loading state so updateTitle() targets correctly
    const tabs = document.querySelectorAll('.file-tab');
    tabs.forEach((t, i) => {
      if (i === index) t.classList.add('active');
      else t.classList.remove('active');
    });
    if (this.documents[index]) {
      this.loadDocumentState(this.documents[index]);
    }
  }`
);

fs.writeFileSync('src/app/CADApplication.js', js);
console.log("Fixed tab syncing and CSS borders!");
