const puppeteer = require('puppeteer');
(async () => {
  const browser = await puppeteer.launch({ headless: 'new' });
  const page = await browser.newPage();
  
  await page.goto('http://localhost:8080', {waitUntil: 'networkidle0'});
  
  const state = await page.evaluate(() => {
    return {
      w: app.canvas.width,
      h: app.canvas.height,
      viewports: app.viewports,
      grid: app.showGrid
    };
  });
  console.log('State:', JSON.stringify(state, null, 2));
  
  await browser.close();
})();
