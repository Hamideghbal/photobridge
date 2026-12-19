import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import crypto from 'node:crypto';
import {normalizePrintCatalog,renamePrintType} from '../dist/api/lab-print-catalog.js';
const bundle='assets/index-UIRefine-v655-r84.js';
const read=p=>fs.readFileSync(p,'utf8');
const web=read('dist/web/'+bundle);
const native=read('dist/web/lab-desktop-ui/'+bundle);
function part(s,a,b){const i=s.indexOf(a),j=s.indexOf(b,i+a.length);assert(i>=0&&j>i,a);return s.slice(i,j)}
test('R2350 base model can be renamed while preserving ID, activity and existing price matrices',()=>{
 const initial=normalizePrintCatalog({albumCombinedRates:{size1:{luster:3500}},walkinAlbumCombinedRates:{size1:{luster:4500}}});
 const next=renamePrintType(initial,'album_binding_price','صحافی آزمایشی');
 const saved=normalizePrintCatalog(next);
 const base=saved.types.find(t=>t.id==='album_binding_price');
 assert.equal(base.name,'صحافی آزمایشی');assert.equal(base.legacy,true);assert.equal(base.active,true);
 for(const key of ['rates','walkinRates','albumCombinedRates','walkinAlbumCombinedRates'])assert.deepEqual(saved[key],initial[key]);
});
for(const [name,source] of [['web',web],['Windows',native]])test('R2350 '+name+' normal input for base name and general switch; verified update',()=>{
 const modal=part(source,'function PB1811AlbumBindingPriceModal(','className:"pb1816FooterActions"');
 assert(!modal.includes('window.prompt('));assert(modal.includes('nameEdit&&e.jsxs("form"'));assert(modal.includes('onClick:()=>action("rename")'));assert(modal.includes('t.name===name'));
 const general=part(source,'children:"عمومی و اعلان‌ها"','children:"صدای سفارش جدید"');
 assert(general.includes('PB2350AlbumServiceSetting'));
 const toggle=part(source,'function PB2350AlbumServiceSetting','async function pb2350CreateFolderIdentity');
 assert(toggle.includes('result.enabled!==next'));assert(toggle.includes('/api/lab/album-settings/enabled'));
 assert(source.includes('setSettings(old=>({...old,[key]:!active}))'));
});
test('R2350 first native selection creates missing deferred marker, with no second picker or write',async()=>{
 const source=read('scripts/r2132-storage-identity-recovery.js');
 let stored=null,writes=0,opens=0;
 const name='.photobridge-folder-id.json';
 const root={async getFileHandle(n){assert.equal(n,name);opens++;return {async getFile(){if(stored===null)throw Object.assign(Error('ENOENT '+name),{code:'ENOENT'});return {size:stored.length,text:async()=>stored}},async createWritable(){let value;return {async write(v){value=v;writes++},async close(){stored=value},async abort(){}}}}}};
 const ctx=vm.createContext({crypto,PB1395Marker:name,window:{confirm:()=>true},setTimeout,DOMException});
 vm.runInContext(source+'\n'+part(web,'async function pb2350CreateFolderIdentity','async function pb2350VerifySavedFolder'),ctx);
 const fn=vm.runInContext('pb2350CreateFolderIdentity',ctx);const id=await fn(root);
 assert.equal(JSON.parse(stored).id,id);assert.equal(writes,1);assert(opens>=3);
 await assert.rejects(fn(root));assert.equal(writes,1);
});
test('R2350 saved folder verification retries only read, fails safely if identity cannot be verified',async()=>{
 let reads=0;const root={isSameEntry:async other=>other===root,queryPermission:async()=> 'granted'};
 const ctx=vm.createContext({setTimeout:resolve=>resolve(),pb1395FolderId:async()=> 'same'});
 const body=web.slice(web.indexOf('async function pb2350VerifySavedFolder'));
 const fn=vm.runInContext(body+'\npb2350VerifySavedFolder',ctx);
 assert.equal(await fn({root,state:{folderId:'same'}},async()=>++reads===1?null:root),root);
 assert.equal(reads,2);await assert.rejects(fn({root,state:{folderId:'wrong'}},async()=>root));
});
test('R2350 catalog updates cannot silently turn album back on; final assets hashes valid',()=>{
 const server=read('dist/api/server.js');
 assert(!server.includes('UPDATE labs SET album_enabled=true,ui_preferences='));
 assert(!server.includes('UPDATE labs SET album_enabled=$2,ui_preferences='));
 const manifest=JSON.parse(read('dist/web/lab-desktop-ui/manifest.json'));
 const row=manifest.files.find(f=>f.name===bundle);
 assert.equal(row.sha256,crypto.createHash('sha256').update(native).digest('hex'));
 const hash=crypto.createHash('sha256').update(web).digest('hex').slice(0,16);
 assert(server.includes('index-UIRefine-v655-r84.lab-'+hash+'.js'));
 assert.equal(read('dist/web/assets/index-UIRefine-v655-r84.lab-'+hash+'.js'),web);
});
