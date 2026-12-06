'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto');
const hash=b=>crypto.createHash('sha256').update(b).digest('hex');
const read=p=>fs.readFileSync(p,'utf8');
test('R2224 Lab native manifest includes the same marketer renderer, CSS and local template',()=>{
 const root='dist/web/lab-desktop-ui/',m=JSON.parse(read(root+'manifest.json'));
 for(const name of ['lab-marketers-nav-r2221.js','lab-marketers-r2221.js','lab-marketers-workspace-r2221.css','lab-marketers-r2220.css','lab-marketers-manager-r2224.html','photobridge-r1147-lab-admin-header.js','photobridge-r1372-third-header.js','index.html']){
  const item=m.files.find(x=>x.name===name);
  assert(item,name);assert.equal(item.sha256,hash(fs.readFileSync(root+name)));
 }
 assert.equal(m.build,hash(JSON.stringify(m.files)));
 assert.equal(read(root+'lab-marketers-manager-r2224.html'),read('dist/api/lab-marketers.html'));
 assert.equal(read(root+'lab-marketers-r2221.js'),read('dist/web/lab-marketers-r2221.js'));
 assert.match(read(root+'index.html'),/lab-marketers-nav-r2221\.js\?v=r2226/);
 assert.match(read(root+'photobridge-r1147-lab-admin-header.js'),/R2221 marketer header/);
 assert.match(read(root+'photobridge-r1372-third-header.js'),/_marketerToolbar/);
 assert.match(read(root+'lab-marketers-nav-r2221.js'),/lab-marketers-manager-r2224\.html/);
});
test('native marketer writes use legacy live upload path, not cached reads or outbox acknowledgement',()=>{
 const host=read('scripts/r1388-native/host.cjs'),nav=read('dist/web/lab-marketers-nav-r2221.js'),js=read('dist/web/lab-marketers-r2221.js'),api=read('dist/api/lab-marketers.js');
 const regex=host.match(/const OFFLINE_BLOCK=(\/[^\n]+\/i);/);
 assert(regex);assert(new Function('return '+regex[1])().test('/api/lab/marketers/upload'));
 assert.match(nav,/nativeConfirmed !== true/);assert.match(js,/nativeConfirmed !== true/);
 assert.match(api,/nativeUpload && !req\.headers\.origin/);
 assert.match(api,/const nativeUpload = url\.pathname === root \+ '\/upload'/);
});
