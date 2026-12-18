import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {generate,patchNav,patchOffline,patchPage} from './enable-r2344-photographer-shell.mjs';
import shell from '../apps/photographer-desktop/ui-shell.cjs';
test('final desktop nav has explicit Store, account event recovery and prepaint font',()=>{
 const n=fs.readFileSync('dist/web/photobridge-r1126-desktop-navigation.js','utf8');
 const o=fs.readFileSync('dist/web/pb-photo-offline.js','utf8');
 const html=fs.readFileSync('dist/web/index.html','utf8');
 assert.match(n,/R2344 native header/);assert.match(n,/\['store','فروشگاه'/);assert.match(n,/pb2344AuthDenied=event\.detail\?\.labRole!==\'customer\'/);assert.match(n,/queueMicrotask\(schedule\)/);
 assert.match(n,/chrome\?\.parentElement\?\.remove\(\);chrome=null/);
 assert.match(o,/!bridge\.nativeUiBundle&&/);assert.match(o,/AES-GCM/);
 assert.match(html,/pb2344NativePrepaint/);assert.match(html,/font-display:block/);
 assert.equal(patchNav(n),n);assert.equal(patchOffline(o),o);assert.equal(patchPage(html),html);
});
test('final generated local UI includes entry, store, CRM, project font and all manifest hashes',()=>{
 const web='dist/web',m=shell.validate(JSON.parse(fs.readFileSync(path.join(web,'pb-native-shell/manifest.json'),'utf8')));
 assert.equal(m.revision,fs.readFileSync('DEPLOY_REVISION.txt','utf8').trim());assert.equal(fs.readFileSync(path.join(web,'pb-native-shell/revision.txt'),'utf8').trim(),m.revision);
 for(const f of m.files){const b=fs.readFileSync(path.join(web,f.source.slice(1)));assert.equal(b.length,f.size,f.path);assert.equal(shell.hash(b),f.sha256,f.path);}
 assert.ok(m.files.some(f=>f.path==='/photobridge-r1126-desktop-navigation.js'));
 assert.ok(m.files.some(f=>f.path==='/pb-photo-offline.js'));
 assert.ok(m.files.some(f=>f.path.includes('/assets/index-')&&f.path.endsWith('.js')));
});
