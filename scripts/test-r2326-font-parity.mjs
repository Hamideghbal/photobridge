import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {EventEmitter} from 'node:events';
import {createRequire} from 'node:module';
import {patchFontPage} from './enable-r2326-font-parity.mjs';
const require=createRequire(import.meta.url);
const native='apps/photographer-desktop/';
test('site and native font bytes and variable weights are identical',()=>{
 assert.deepEqual(fs.readFileSync(native+'notice-font.woff2'),fs.readFileSync('dist/web/assets/photobridge-handover-vazirmatn.woff2'));
 const pkg=JSON.parse(fs.readFileSync(native+'package.json','utf8'));
 for(const p of ['notice.html','tray-menu.html','native-dialog.html']){
  const s=fs.readFileSync(native+p,'utf8');
  assert.match(s,/@font-face\{[^}]*notice-font\.woff2[^}]*font-weight:100 900/);
  assert(pkg.build.files.includes(p));
 }
 assert(!fs.readFileSync(native+'desktop.cjs','utf8').includes('dialog.showMessageBox'));
});
test('all shared photographer documents preload same local font with a fresh CSS URL',()=>{
 for(const p of ['dist/web/index.html','dist/api/equipment-rental-book.html','dist/web/customer-crm.html']){
  const s=fs.readFileSync(p,'utf8');assert.match(s,/id="pb2326ProjectFontPreload"[^>]*photobridge-handover-vazirmatn\.woff2/);
  assert.match(s,/(?:index-UIRefine-v586|photobridge-r1766-crm-unified)\.css\?[^"']*fontRev=r2326/);assert.equal(patchFontPage(s),s);
 }
});
test('local dialog only accepts its own frame and closing cancels installation',async()=>{
 const {showProjectDialog}=require('../apps/photographer-desktop/native-dialog.cjs'),ipcMain=new EventEmitter();
 let w;
 class Win extends EventEmitter{
  constructor(){super();w=this;this.dead=false;this.webContents=new EventEmitter();this.webContents.mainFrame={};this.webContents.setWindowOpenHandler=()=>{};this.webContents.send=()=>{}}
  loadFile(){return Promise.resolve()}
  show(){} focus(){} isDestroyed(){return this.dead}
  destroy(){this.dead=true;this.emit('closed')}
 }
 const opts={BrowserWindow:Win,ipcMain,message:'نسخه جدید',buttons:['نصب','بعداً'],cancelId:1};
 const p=showProjectDialog(opts);await Promise.resolve();
 ipcMain.emit('pb:project-dialog-answer',{sender:{},senderFrame:{}},0);
 assert.equal(w.dead,false);
 ipcMain.emit('pb:project-dialog-answer',{sender:w.webContents,senderFrame:{}},0);assert.equal(w.dead,false);
 ipcMain.emit('pb:project-dialog-answer',{sender:w.webContents,senderFrame:w.webContents.mainFrame},0);
 assert.deepEqual(await p,{response:0});assert.equal(ipcMain.listenerCount('pb:project-dialog-answer'),0);
 const cancel=showProjectDialog(opts);await Promise.resolve();w.destroy();assert.deepEqual(await cancel,{response:1});
});
