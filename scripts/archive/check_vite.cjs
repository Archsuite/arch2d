const http = require('http');

function checkURL(url) {
  return new Promise((resolve, reject) => {
    http.get(url, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        if (data.trim().startsWith('<')) {
          console.log(`[FAIL] ${url} returned HTML`);
          console.log(data.substring(0, 300));
        } else {
          console.log(`[OK] ${url} returned JS`);
        }
        resolve();
      });
    }).on('error', reject);
  });
}

(async () => {
  await checkURL('http://localhost:8080/src/app/CADApplication.js');
  await checkURL('http://localhost:8080/src/entities/Geometry.js');
  await checkURL('http://localhost:8080/src/app/app.js');
})();
