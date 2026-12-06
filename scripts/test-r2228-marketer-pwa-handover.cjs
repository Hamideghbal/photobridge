const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const read=p=>fs.readFileSync(p,'utf8');
test('R2228 dedicated PWA installs to independent marketer route and does not cache private data',()=>{
 const m=JSON.parse(read('dist/web/lab-marketer-r2228.webmanifest'));
 assert.equal(m.id,'/lab/marketer-app');assert.equal(m.scope,'/lab/marketer');assert.match(m.start_url,/^\/lab\/marketer\?app=marketer/);
 const html=read('dist/api/lab-marketer-portal.html');assert.match(html,/lab-marketer-r2228.webmanifest/);assert.match(html,/portal-install-button/);
 assert(!read('dist/web/lab-marketer-sw-r2228.js').includes('caches.'));
 const js=read('dist/web/lab-marketers-r2221.js');assert.match(js,/beforeinstallprompt/);assert.match(js,/تأیید دریافت درخواست/);assert.match(js,/ثبت تحویل به بازاریاب/);
 assert.match(read('dist/api/lab-marketers.js'),/AND r.accepted_at IS NOT NULL/);
 new Function(read('dist/web/lab-marketer-sw-r2228.js'));
});
