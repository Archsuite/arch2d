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
  
  await page.evaluate(() => {
    app.renderFrame();
  });
  
  await browser.close();
})();
