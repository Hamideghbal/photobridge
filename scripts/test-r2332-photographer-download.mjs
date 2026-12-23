import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const source=fs.readFileSync('scripts/r2314-launch.js','utf8').split('// R2319:')[0];
function fixture(pathname,role,ua='Mozilla Windows NT 10.0; Win64; x64',versions={ia32:'1.0.28',x64:'1.0.28'}){
 const listeners={},storage=new Map(),requests=[],links=[],nodes=new Map();let now=100000,tick;
 const matches=(el,s)=>s.includes('button.pbWinArchOptions')&&!s.includes('a.pbWinDownload')?el.className==='pbWinArchOptions':s.includes('a.pbWinDownload')?el.className==='pbWinDownload'||(s.includes('button.pbWinArchOptions')&&el.className==='pbWinArchOptions'):true;
 const create=tag=>{
  const children=[],attrs={};const el={tag,isConnected:true,children,setAttribute(k,v){attrs[k]=v;if(k==='href')this.href=v},getAttribute:k=>attrs[k]??null,removeAttribute(k){delete attrs[k]},remove(){for(const arr of [links,children]){const i=arr.indexOf(this);if(i>=0)arr.splice(i,1)}if(this.id)nodes.delete(this.id)},cloneNode(){const c=create(tag);Object.assign(c,{href:this.href,className:this.className});return c},querySelector:s=>s==='footer'?{prepend(x){children.unshift(x)},append(x){children.push(x)}}:children.find(x=>matches(x,s))||null,querySelectorAll:()=>[],showModal(){this.open=true},close(){this.open=false;this.onclose?.()}};
  return el;
 };
 const header={isConnected:true,querySelector:s=>links.find(x=>matches(x,s))||null,prepend(el){links.unshift(el)}};
 const document={documentElement:{},querySelector:s=>s.includes('pb1124PrimaryActions')?header:null,querySelectorAll:s=>links.filter(x=>matches(x,s)),getElementById:id=>nodes.get(id),createElement:create,body:{append(el){nodes.set(el.id,el)}}};
 const location={pathname};const window={addEventListener:(k,fn)=>listeners[k]=fn};window.top=window;
 const fetch=async (path,options)=>{requests.push(path);if(path==='/api/auth/me'){assert.equal(options.headers['x-photobridge-portal'],'photographer');return {ok:true,json:async()=>({user:{userId:'photo-A',labRole:role}})}}if(path==='/api/public/photographer-desktop-release')return {ok:true,json:async()=>({version:'1.0.25',channel:'photographer'})};const arch=path.endsWith('ia32')?'ia32':'x64';return {ok:!!versions[arch],json:async()=>({version:versions[arch],arch,channel:'photographer-legacy'})}};
 const localStorage={getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)};
 vm.runInNewContext(source,{window,document,location,navigator:{userAgent:ua},MutationObserver:class{observe(){}},fetch,localStorage,queueMicrotask,setInterval:fn=>{tick=fn},Date:{now:()=>now},Set});
 return {links,nodes,requests,location,listeners,storage,versions,advance(ms){now+=ms;tick()},primary:()=>links.find(x=>x.className==='pbWinDownload'),manual:()=>links.find(x=>x.className==='pbWinArchOptions')};
}
const settle=()=>new Promise(r=>setImmediate(r));
test('public homepage and sign-in never fetch or show Windows download',async()=>{
 for(const route of ['/','/photographer/login','/photographer/signup','/lab','/ai']){
  const f=fixture(route,'customer');await settle();assert.equal(f.requests.length,0);assert.equal(f.links.length,0);assert.equal(f.nodes.size,0);
 }
});
test('only signed-in photographer receives download and one-time introduction',async()=>{
 const denied=fixture('/photographer/gallery','owner');await settle();assert.deepEqual(denied.requests,['/api/auth/me']);assert.equal(denied.links.length,0);
 const f=fixture('/photographer/gallery','customer');await settle();assert.equal(f.primary().href,'/api/public/photographer-legacy-x64/download');assert.ok(f.manual());assert(!f.requests.includes('/api/public/photographer-desktop-release'));assert.ok(f.nodes.has('pbWinPoster'));assert.ok(f.storage.has('pb:photographer:windows-intro:portal:r2336:photo-A'));
 f.location.pathname='/';f.listeners.popstate();await settle();assert.equal(f.links.length,0);assert.equal(f.nodes.size,0);
});

test('Windows 7, 10 and 11 download only the new compatible architecture, and manual options remain available',async()=>{
 for(const [ua,arch] of [['Windows NT 6.1; WOW64','x64'],['Windows NT 6.1; Win32','ia32'],['Windows NT 10.0; Win64; x64','x64'],['Windows NT 10.0; Win32','ia32']]){
  const f=fixture('/photographer/gallery','customer',ua);await settle();
  assert.equal(f.primary().href,'/api/public/photographer-legacy-'+arch+'/download');
  assert.match(f.primary().title,/1\.0\.28/);
  assert(!f.requests.includes('/api/public/photographer-desktop-release'));
  f.manual().onclick();const dialog=f.nodes.get('pbWinArchPicker');assert.ok(dialog);
  assert.deepEqual(dialog.children.filter(x=>x.tag==='a').map(x=>x.href),['/api/public/photographer-legacy-ia32/download','/api/public/photographer-legacy-x64/download']);
 }
});
test('unknown bitness offers only compatible choices, missing matching build cannot fall back to modern',async()=>{
 const unknown=fixture('/photographer/gallery','customer','Windows NT 6.1');await settle();assert.equal(unknown.primary().href,'#');
 const missing=fixture('/photographer/gallery','customer','Windows NT 10.0; Win64; x64',{ia32:'1.0.28'});await settle();assert.equal(missing.primary(),undefined);assert(!missing.requests.includes('/api/public/photographer-desktop-release'));
});
test('a newly uploaded manifest becomes visible without reloading the portal',async()=>{
 const f=fixture('/photographer/gallery','customer');await settle();assert.match(f.primary().title,/1\.0\.28/);
 f.versions.x64='1.0.29';f.advance(65000);await settle();assert.match(f.primary().title,/1\.0\.29/);
});
