import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {verifiedTabs,selectWithRetry} from './r2353-legacy-stability.mjs';
import {handlePhotographerTabSettings} from '../dist/api/photographer-tab-settings.js';

const verified={accountVerified:true,adminBypass:true,connectedLab:true,tabs:{ai:true,album:true,instagram:true,customers:false,calendar:true}};
const anonymous={...verified,accountVerified:false,adminBypass:false,tabs:{...verified.tabs,ai:false}};
test('only complete authenticated settings can change visible native tabs, including explicit disabled tabs',()=>{
 assert(verifiedTabs(verified));assert(!verifiedTabs(anonymous));assert(!verifiedTabs({tabs:{ai:true}}));
 assert(!verifiedTabs({...verified,tabs:{...verified.tabs,calendar:undefined}}));
 assert(verifiedTabs({...verified,adminBypass:false,tabs:{...verified.tabs,ai:false}}));
});
test('server distinguishes public settings from a resolved admin session',async()=>{
 const pool={query:async sql=>sql.includes('platform_settings')?{rows:[{value:{ai:false,album:false,instagram:false,customers:false}}]}:{rowCount:1}};
 const read=async a=>{let result;await handlePhotographerTabSettings({req:{method:'GET',headers:{'x-photobridge-portal':'photographer'}},res:{setHeader(){}},url:{pathname:'/api/photographer/navigation-tabs'},a,pool,sendJson:(_,status,data)=>{assert.equal(status,200);result=data}});return result};
 const publicData=await read(null);assert.equal(publicData.accountVerified,false);assert.equal(publicData.tabs.ai,false);
 const admin=await read({userId:'fake-account',platformRole:'platform_admin'});assert(verifiedTabs(admin));assert.equal(admin.tabs.ai,true);assert.equal(admin.tabs.customers,false);
});

test('transient view-only selection retries once, permission errors and superseded selections do not',async()=>{
 let calls=0;
 assert(await selectWithRetry(async()=>{if(++calls===1)throw {status:503}},()=>true,async()=>{},()=>true));assert.equal(calls,2);
 for(const status of [401,403,404]){calls=0;await assert.rejects(selectWithRetry(async()=>{calls++;throw {status}},()=>true,async()=>{},()=>true),e=>e.status===status);assert.equal(calls,1)}
 let current=true;calls=0;
 assert.equal(await selectWithRetry(async()=>{calls++;throw {status:0}},()=>current,async()=>{current=false},()=>true),false);assert.equal(calls,1);
});

test('Chromium 108 offline cache preserves verified account, rejects anonymous/old data and separates sessions',async()=>{
 const src=fs.readFileSync('dist/web/pb-photo-offline.js','utf8'),map=new Map();
 const cache={match:async k=>map.get(k)?.clone(),put:async(k,v)=>map.set(k,v.clone()),delete:async k=>map.delete(k)};
 const caches={open:async()=>cache,delete:async()=>{map.clear()}};
 const location=new URL('https://photobridge.ir/photographer/gallery');
 let secret=Buffer.alloc(32,1).toString('base64'),data=verified,fail=false;
 const navigator={userAgent:'Mozilla Chrome/108.0.0.0 PhotoBridgePhotographerDesktop/1.0.27',onLine:true};
 const window={photoBridgeQueue:{offlineKey:async()=>secret},addEventListener(){},fetch:async()=>{if(fail)throw new TypeError('network');return new Response(JSON.stringify(data),{headers:{'content-type':'application/json'}})}};window.top=window;
 vm.runInNewContext(src,{window,location,navigator,URL,URLSearchParams,Headers,Response,Blob,AbortController,AbortSignal:{timeout:AbortSignal.timeout.bind(AbortSignal)},crypto:globalThis.crypto,caches,TextEncoder,TextDecoder,atob,document:{addEventListener(){}},performance:{setResourceTimingBufferSize(){}},setTimeout,clearTimeout,setInterval(){}});
 const read=()=>window.fetch('/api/photographer/navigation-tabs',{headers:{'x-photobridge-portal':'photographer'},signal:new AbortController().signal});
 assert.deepEqual(await (await read()).json(),verified);
 data=anonymous;assert.deepEqual(await (await read()).json(),anonymous);
 fail=true;const offline=await read();assert.equal(offline.headers.get('x-photobridge-offline'),'1');assert.deepEqual(await offline.json(),verified);
 secret=Buffer.alloc(32,2).toString('base64');await assert.rejects(read(),/network/);
});

test('generated navigation wires verified settings, native cache isolation, retry, and store selection',()=>{
 const nav=fs.readFileSync('dist/web/photobridge-r1126-desktop-navigation.js','utf8'),tabs=fs.readFileSync('dist/web/photobridge-r1099-photographer-tabs.js','utf8'),store=fs.readFileSync('dist/api/equipment-rental-book.html','utf8');
 for(const js of [nav,tabs])assert.doesNotThrow(()=>new Function(js));
 assert.match(nav,/if\(e.detail\?\.tabs&&\(!pb2344Native\|\|verifiedTabs\(e.detail\)\)\)/);
 assert.match(nav,/JSON.parse\(pb2344Native\?'null'/);
 assert.match(nav,/function queueWarmPanels\(\)\{if\(pb2344Native/);
 assert.match(tabs,/pb2353Native&&!verifiedTabs\(next\)/);
 assert.match(tabs,/pb2353Retry<4/);
 assert.match(store,/selectWithRetry\(\(\)=>api\('\/api\/customer\/equipment-rental\/shops\//);
});

test('initial anonymous result schedules retry, then confirmed settings appear without switching tabs',async()=>{
 const generated=fs.readFileSync('dist/web/photobridge-r1099-photographer-tabs.js','utf8');
 const source=generated.slice(generated.indexOf('async function load(){'),generated.indexOf('function init(){'));
 let next=anonymous,timer,events=[];
 const ctx={photographer:()=>true,pb2353Native:true,verifiedTabs,sessionEpoch:0,inFlight:false,loadedPath:null,settings:null,pb2353Retry:0,pb2353Timer:0,api:async()=>next,location:new URL('https://photobridge.ir/photographer/gallery?pbDesktopPanel=gallery'),URLSearchParams,sessionStorage:{setItem(){},getItem(){return '1'}},document:{documentElement:{dataset:{},classList:{contains:()=>false}}},matchMedia:()=>({matches:true}),window:{dispatchEvent:e=>events.push(e.detail)},CustomEvent:class{constructor(_,o){this.detail=o.detail}},apply(){},releaseStableDock(){},clearTimeout(){},setTimeout:cb=>{timer=cb;return 1}};
 const load=vm.runInNewContext('('+source.trim()+')',ctx);
 await load();assert.equal(events.length,0);assert.equal(ctx.settings,null);assert.equal(typeof timer,'function');assert.equal(ctx.inFlight,false);
 next=verified;await timer();await new Promise(r=>setImmediate(r));assert.equal(events.length,1);assert.equal(events[0],verified);assert.equal(ctx.pb2353Retry,0);
});
