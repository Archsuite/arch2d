const fs = require('fs');
let js = fs.readFileSync('src/app/CADApplication.js', 'utf8');

const oldDragRegex = /startDragQuickProps\(e\) \{[\s\S]*?window\.addEventListener\('mouseup', mouseUp\);\s*\}/;

const newDrag = `startDragQuickProps(e) {
    this.qpDragging = true;
    this.qpStartX = e.clientX;
    this.qpStartY = e.clientY;
    const qp = document.getElementById('quickPropsPanel');
    
    // Read the current local style offsets instead of the absolute window rect
    this.qpInitialLeft = parseFloat(qp.style.left) || 0;
    this.qpInitialTop = parseFloat(qp.style.top) || 0;
    
    const mouseMove = (ev) => {
      if (!this.qpDragging) return;
      const dx = ev.clientX - this.qpStartX;
      const dy = ev.clientY - this.qpStartY;
      qp.style.left = (this.qpInitialLeft + dx) + 'px';
      qp.style.top = (this.qpInitialTop + dy) + 'px';
    };
    const mouseUp = () => {
      this.qpDragging = false;
      window.removeEventListener('mousemove', mouseMove);
      window.removeEventListener('mouseup', mouseUp);
    };
    window.addEventListener('mousemove', mouseMove);
    window.addEventListener('mouseup', mouseUp);
  }`;

if (js.match(oldDragRegex)) {
  js = js.replace(oldDragRegex, newDrag);
  fs.writeFileSync('src/app/CADApplication.js', js);
  console.log("Fixed Quick Properties jumping bug!");
} else {
  console.log("Could not find startDragQuickProps!");
}
