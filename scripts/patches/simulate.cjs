const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  
  // Navigate to test server
  await page.goto('http://127.0.0.1:8080');
  
  // Wait for app to load
  await page.waitForFunction(() => window.app !== undefined);
  
  // Expose a function to collect logs
  const logs = [];
  page.on('console', msg => logs.push(msg.text()));
  
  // Draw a line
  await page.evaluate(() => {
    app.setTool('line');
    app.onMouseDown({ button: 0, clientX: 100, clientY: 100 });
    app.onMouseDown({ button: 0, clientX: 200, clientY: 200 });
    app.setTool('select');
  });
  
  // Select the line
  await page.evaluate(() => {
    app.onMouseDown({ button: 0, clientX: 150, clientY: 150 });
  });
  
  // Use Object tool to group it
  await page.evaluate(() => {
    // Override prompt
    window.prompt = (msg) => {
      if(msg.includes("Enter a name")) return "test ";
      if(msg.includes("Category")) return "Architecture";
      return "";
    };
    app.handleObject();
  });
  
  // Wait a bit
  await page.waitForTimeout(500);
  
  // Now try to insert the object directly (simulate clicking library item)
  await page.evaluate(() => {
    app.insertLibraryObject("test ");
  });
  
  // Click on the canvas to place it
  await page.evaluate(() => {
    app.onMouseDown({ button: 0, clientX: 300, clientY: 300 });
  });
  
  // Get cmdLog contents
  const cmdLog = await page.evaluate(() => {
    return document.getElementById('cmdLog').innerText;
  });
  
  console.log("=== CMD LOG ===");
  console.log(cmdLog);
  console.log("=== CONSOLE LOGS ===");
  console.log(logs.join('\n'));
  
  await browser.close();
})();
