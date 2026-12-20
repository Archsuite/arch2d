const puppeteer = require('puppeteer');

(async () => {
  const browser = await puppeteer.launch();
  const page = await browser.newPage();

  page.on('response', response => {
    const url = response.url();
    if (url.endsWith('.js') && response.headers()['content-type']?.includes('text/html')) {
      console.log(`[VITE ERROR] Served HTML for JS request: ${url}`);
    }
  });

  page.on('pageerror', err => {
    console.error(`[Browser Error] ${err.toString()}`);
  });

  await page.goto('http://localhost:8080/app.html', { waitUntil: 'networkidle2' });
  await browser.close();
})();
