import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const full=fs.readFileSync('scripts/r2314-launch.js','utf8');
const source=full.slice(full.indexOf(';(()=>{',full.indexOf('// R2319:')));
const old='2026-12-18-r2335-rental',next='2026-12-18-r2336-portal';
const settle=()=>new Promise(r=>setImmediate(r));
function fixture({native=true,revision=old,storage=new Map(),target=next}={}){
 let time=100000,edits=false,online=true,reloads=0,checks=0;
 const timers=new Map(),notes=[],listeners={},document={readyState:'complete',hidden:false,documentElement:{classList:{contains:()=>false}},querySelector:s=>s.includes('meta[')?{content:revision}:null,querySelectorAll:s=>edits&&s.includes('textarea:focus')?[{getClientRects:()=>[{}],ownerDocument:{defaultView:{getComputedStyle:()=>({visibility:'visible'})}}}]:[],addEventListener:(k,fn)=>listeners[k]=fn,createElement:()=>({setAttribute(){},remove(){}}),body:{append:el=>notes.push(el)}};
 const win={photoBridgeQueue:{nativeUiUpdater:native},addEventListener:(k,fn)=>listeners[k]=fn};win.top=win;
 const ss={getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)};
 vm.runInNewContext(source,{window:win,document,location:{pathname:'/photographer',reload:()=>reloads++},navigator:{get onLine(){return online}},Date:{now:()=>time},sessionStorage:ss,fetch:async()=>{checks++;return {ok:true,text:async()=>target,headers:{get:()=>''}}},DOMParser:class{parseFromString(s){return {querySelector:()=>({content:s})}}},AbortSignal,WeakSet,JSON,setTimeout:()=>0,setInterval:(fn,ms)=>timers.set(ms,fn)});
 return {storage,notes,document,win,advance:ms=>{time+=ms},tick:()=>timers.get(2000)(),check:()=>timers.get(15000)(),edit:v=>edits=v,online:v=>online=v,reloads:()=>reloads,checks:()=>checks};
}
test('installed app automatically checks UI even when native updater is advertised; waits briefly then reloads idle page',async()=>{
 const f=fixture();await settle();assert.equal(f.checks(),1);assert.equal(f.reloads(),0);
 f.advance(14999);f.tick();assert.equal(f.reloads(),0);
 f.advance(1);f.tick();assert.equal(f.reloads(),1);f.tick();assert.equal(f.reloads(),1);
 assert.equal(JSON.parse(f.storage.get('pb2319-ui-reload')).revision,next);
 const loaded=fixture({revision:next,storage:f.storage});await settle();assert.equal(loaded.notes.length,1);assert.match(loaded.notes[0].textContent,/R2336/);assert.equal(loaded.storage.has('pb2319-ui-reload'),false);
});
test('automatic UI update defers while editing or offline then resumes without manual action',async()=>{
 const f=fixture();await settle();f.advance(16000);f.edit(true);f.tick();assert.equal(f.reloads(),0);
 f.edit(false);f.online(false);f.tick();assert.equal(f.reloads(),0);
 f.online(true);f.tick();assert.equal(f.reloads(),1);
});
test('no UI reload when the server already matches current revision',async()=>{
 const f=fixture({target:old});await settle();f.advance(60000);await f.check();f.tick();assert.equal(f.reloads(),0);
});
