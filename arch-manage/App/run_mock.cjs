const fs = require('fs');
let js = fs.readFileSync('temp.js', 'utf-8');
js = "const window = {}; const document = { getElementById: () => ({ style: {}, classList: { add: ()=>{}, remove: ()=>{} }, firstElementChild: { animate: ()=>{} } }), querySelectorAll: () => [], querySelector: () => null }; const sessionStorage = { getItem: () => 'false', setItem: () => {} }; const confirm = () => true; const alert = () => {}; " + js;
fs.writeFileSync('temp_mock.js', js);
