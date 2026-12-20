const puppeteer = require('puppeteer');
(async () => {
  const browser = await puppeteer.launch({ headless: 'new' });
  const page = await browser.newPage();
  
  page.on('console', msg => {
    if(msg.type() === 'error') console.log('PAGE ERROR:', msg.text());
  });
  page.on('pageerror', err => {
    console.log('PAGE EXCEPTION:', err.toString());
  });
  
  await page.goto('http://localhost:8080', {waitUntil: 'networkidle0'});
  
  const result = await page.evaluate(() => {
    try {
      app.currentTool = 'line';
      app.toolState = { p1: {x:0, y:0} };
      app.onMouseDown({ offsetX: 100, offsetY: 100, button: 0, preventDefault: ()=>{} });
      
      const beforeUndo = app.entities.length;
      
      // Simulate clicking the Undo button
      document.querySelector('div[title="Undo (Ctrl+Z)"]').click();
      
      const afterUndo = app.entities.length;
      
      // Simulate pressing Ctrl+Z
      app.currentTool = 'line';
      app.toolState = { p1: {x:0, y:0} };
      app.onMouseDown({ offsetX: 200, offsetY: 200, button: 0, preventDefault: ()=>{} });
      
      const beforeCtrlZ = app.entities.length;
      
      const event = new KeyboardEvent('keydown', { key: 'z', ctrlKey: true, bubbles: true });
      window.dispatchEvent(event);
      
      const afterCtrlZ = app.entities.length;
      
      return { beforeUndo, afterUndo, beforeCtrlZ, afterCtrlZ };
    } catch(e) {
      return { error: e.toString() };
    }
  });
  
  console.log('Result:', JSON.stringify(result, null, 2));
  await browser.close();
})();
