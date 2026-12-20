const http = require('http');

function fetchFile(path) {
  return new Promise((resolve, reject) => {
    http.get('http://localhost:8080' + path, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        if (data.startsWith('<')) {
          console.log(\`[FAIL] \${path} returned HTML:\\n\${data.substring(0, 500)}\`);
        } else {
          console.log(\`[OK] \${path} returned JS\`);
        }
        resolve();
      });
    }).on('error', reject);
  });
}

(async () => {
  await fetchFile('/src/main.js');
  await fetchFile('/src/app/CADApplication.js');
  await fetchFile('/src/entities/Geometry.js');
  await fetchFile('/src/app/app.js');
})();
