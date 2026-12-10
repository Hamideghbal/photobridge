import fs from 'node:fs';
const file='dist/web/index.html', name='photobridge-r2254-mobile-order-dock.css';
const html=fs.readFileSync(file,'utf8');
if(!html.includes('</head>')) throw Error('[R2254] head missing');
fs.copyFileSync('scripts/r2254-mobile-order-dock.css','dist/web/'+name);
if(!html.includes(name))fs.writeFileSync(file,html.replace('</head>','<link rel="stylesheet" href="/'+name+'?v=r2254"></head>'));
console.log('[R2254] mobile order dock: midpoint band, overview plus, native composer actions');
