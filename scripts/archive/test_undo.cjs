const puppeteer = require('puppeteer');
(async () => {
  const browser = await puppeteer.launch({ headless: 'new' });
  const page = await browser.newPage();
  
  await page.goto('http://localhost:8080', {waitUntil: 'networkidle0'});
  
  const result = await page.evaluate(() => {
    try {
      app.currentTool = 'line';
      app.toolState = { p1: {x:0, y:0} };
      app.onMouseDown({ offsetX: 100, offsetY: 100, button: 0, preventDefault: ()=>{} });
      
      const beforeUndo = app.entities.length;
      app.undo();
      const afterUndo = app.entities.length;
      
      return { beforeUndo, afterUndo, hasUndoManager: !!app.undoManager, entitiesLength: app.entities.length, undoStack: app.undoManager.undoStack.length };
    } catch(e) {
      return { error: e.toString() };
    }
  });
  
  console.log('Result:', JSON.stringify(result, null, 2));
  await browser.close();
})();
