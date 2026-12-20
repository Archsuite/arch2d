const puppeteer = require('puppeteer');
(async () => {
  const browser = await puppeteer.launch({ headless: 'new' });
  const page = await browser.newPage();
  
  await page.goto('http://localhost:8080', {waitUntil: 'networkidle0'});
  
  const result = await page.evaluate(() => {
    try {
      // Draw first line
      app.currentTool = 'line';
      app.toolState = { p1: {x:0, y:0} };
      app.onMouseDown({ offsetX: 100, offsetY: 100, button: 0, preventDefault: ()=>{} });
      
      // Draw second line
      app.currentTool = 'line';
      app.toolState = { p1: {x:100, y:100} };
      app.onMouseDown({ offsetX: 200, offsetY: 200, button: 0, preventDefault: ()=>{} });
      
      const entitiesBeforeUndo = app.entities.length;
      
      // Undo second line
      app.undo();
      const entitiesAfterFirstUndo = app.entities.length;
      
      // Undo first line
      app.undo();
      const entitiesAfterSecondUndo = app.entities.length;
      
      // Redo first line
      app.redo();
      const entitiesAfterFirstRedo = app.entities.length;
      
      return {
        entitiesBeforeUndo,
        entitiesAfterFirstUndo,
        entitiesAfterSecondUndo,
        entitiesAfterFirstRedo,
        undoStackLen: app.undoManager.undoStack.length,
        redoStackLen: app.undoManager.redoStack.length
      };
    } catch(e) {
      return { error: e.toString() };
    }
  });
  
  console.log('Result:', JSON.stringify(result, null, 2));
  await browser.close();
})();
