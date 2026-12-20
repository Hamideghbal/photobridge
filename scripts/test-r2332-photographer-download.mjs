import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const source=fs.readFileSync('scripts/r2314-launch.js','utf8').split('// R2319:')[0];
function fixture(pathname,role){
 const listeners={},storage=new Map(),requests=[],links=[],nodes=new Map();
 const create=tag=>({tag,isConnected:true,setAttribute(){},remove(){const i=links.indexOf(this);if(i>=0)links.splice(i,1);if(this.id)nodes.delete(this.id)},cloneNode(){return create(tag)},querySelector:()=>({prepend(){}}),querySelectorAll:()=>[],showModal(){this.open=true},close(){this.open=false;this.onclose?.()}});
 const header={isConnected:true,querySelector:()=>links[0],prepend(el){links.unshift(el)}};
 const document={documentElement:{},querySelector:s=>s.includes('pb1124PrimaryActions')?header:null,querySelectorAll:()=>links.slice(),getElementById:id=>nodes.get(id),createElement:create,body:{append(el){nodes.set(el.id,el)}}};
 const location={pathname};const window={addEventListener:(k,fn)=>listeners[k]=fn};window.top=window;
 const fetch=async (path,options)=>{requests.push(path);if(path==='/api/auth/me'){assert.equal(options.headers['x-photobridge-portal'],'photographer');return {ok:true,json:async()=>({user:{userId:'photo-A',labRole:role}})}}return {ok:true,json:async()=>({version:'1.0.24'})}};
 const localStorage={getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)};
 vm.runInNewContext(source,{window,document,location,navigator:{userAgent:'Mozilla Windows NT 10.0; Win64; x64'},MutationObserver:class{observe(){}},fetch,localStorage,queueMicrotask,setInterval:()=>0,Date,Set});
 return {links,nodes,requests,location,listeners,storage};
}
const settle=()=>new Promise(r=>setImmediate(r));
test('public homepage and sign-in never fetch or show Windows download',async()=>{
 for(const route of ['/','/photographer/login','/photographer/signup','/lab','/ai']){
  const f=fixture(route,'customer');await settle();assert.equal(f.requests.length,0);assert.equal(f.links.length,0);assert.equal(f.nodes.size,0);
 }
});
test('only signed-in photographer receives download and one-time introduction',async()=>{
 const denied=fixture('/photographer/gallery','owner');await settle();assert.deepEqual(denied.requests,['/api/auth/me']);assert.equal(denied.links.length,0);
 const f=fixture('/photographer/gallery','customer');await settle();assert.equal(f.links.length,1);assert.equal(f.links[0].href,'/api/public/photographer-desktop-release/download');assert.ok(f.nodes.has('pbWinPoster'));assert.ok(f.storage.has('pb:photographer:windows-intro:portal:r2336:photo-A'));
 f.location.pathname='/';f.listeners.popstate();await settle();assert.equal(f.links.length,0);assert.equal(f.nodes.size,0);
});
