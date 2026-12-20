const puppeteer = require('puppeteer');
(async () => {
  const browser = await puppeteer.launch({ headless: 'new' });
  const page = await browser.newPage();
  
  await page.goto('http://localhost:8080', {waitUntil: 'networkidle0'});
  
  const result = await page.evaluate(() => {
    let undoCalled = false;
    const oldUndo = app.undo;
    app.undo = () => { undoCalled = true; oldUndo.call(app); };
    
    app.currentTool = 'line';
    app.toolState = { p1: {x:0, y:0} };
    app.onMouseDown({ offsetX: 200, offsetY: 200, button: 0, preventDefault: ()=>{} });
    
    const event = new KeyboardEvent('keydown', { key: 'z', ctrlKey: true, bubbles: true });
    document.dispatchEvent(event);
    
    app.undo = oldUndo;
    return { undoCalled };
  });
  
  console.log('Result:', JSON.stringify(result, null, 2));
  await browser.close();
})();
