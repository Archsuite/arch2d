const puppeteer = require('puppeteer');

(async () => {
  const browser = await puppeteer.launch();
  const page = await browser.newPage();

  page.on('console', msg => {
    console.log(`[Browser Console ${msg.type()}] ${msg.text()}`);
  });

  page.on('pageerror', err => {
    console.error(`[Browser Error] ${err.toString()}`);
  });

  console.log('Navigating to http://localhost:8081/app.html...');
  await page.goto('http://localhost:8081/app.html', { waitUntil: 'networkidle2' });
  
  await browser.close();
})();
