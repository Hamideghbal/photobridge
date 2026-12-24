import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {patchPage} from './enable-r2344-photographer-shell.mjs';
test('native desktop tabs share the same vertical box without changing typography',()=>{
 const html=patchPage('<html><head></head><body></body></html>');
 const rule=html.match(/\/\* R2355: all native main tabs[^]*?button\[data-pb1126-kind\]\{([^}]+)\}/)[1];
 for(const prop of ['display:inline-flex','align-items:center','justify-content:center','align-self:center','height:44px','margin-block:0','padding-block:0'])assert(rule.includes(prop+'!important'),prop);
 assert(!/font-/.test(rule));
});
test('native loader anchor and logo size are independent of guide, footer or viewport snapshots',()=>{
 const script=fs.readFileSync('scripts/enable-r2284-stable-guides.mjs','utf8');
 const body=script.slice(script.indexOf('function addBrand('),script.indexOf('function panelBrand('));
 function run(ua,bottom,viewport){
  const node=()=>({style:{setProperty(k,v){this[k]=v}},children:[],append(...x){this.children.push(...x)}});
  const shadow=node();shadow.host={id:viewport?"pb2285Paint":bottom?"panel":"pb2345StartupBrand"};
  const fn=vm.runInNewContext('('+body.trim()+')',{document:{createElement:node},brandRules:'',brandMarkup:'<svg/>',navigator:{userAgent:ua}});
  fn(shadow,bottom,viewport);
  const stage=shadow.children[1],brand=stage.children[0];
  return {stage:stage.style.cssText,width:brand.style.width};
 }
 const ua='Mozilla Chrome/108.0 PhotoBridgePhotographerDesktop/1.0.28';
 const startup=run(ua,0),panel=run(ua,132),refresh=run(ua,204,{width:1250,height:760});
 assert.deepEqual(startup,refresh);assert.match(startup.stage,/left:50vw;top:50vh/);assert.equal(startup.width,panel.width);assert.match(panel.stage,/position:fixed/);
 assert.match(startup.stage,/position:fixed;.*left:50%;top:50%/);
 assert.equal(startup.width,'min(208px,35vw,32vh)');
 assert.equal(run('Mozilla Chrome/140',132).stage,undefined);
});

test('native brand suppresses secondary lab spinners during handoff',()=>{
 const html=patchPage('<html><head></head><body></body></html>');
 assert(html.includes('.pbR100F37LabEnterBoot) body::after'));
 assert(html.includes('#pb2253LabFeedback>i'));
});

test('native store suppresses its duplicate bottom destinations, leaving mobile and outer nav alone',()=>{
 const html=patchPage('<html><head></head><body></body></html>');
 const rules=html.split('/* R2375 Only')[1].split('/* R2351: keep')[0];
 assert.match(rules,/html\.pb2344Native body #photographerStoreBottomNav,/);
 assert.match(rules,/display:none!important/);
 assert(!rules.includes('#pb1126DesktopHeader'));
 assert(rules.split('\n').filter(l=>l.startsWith('html')).every(l=>l.startsWith('html.pb2344Native')&&l.includes('#photographerStoreBottomNav')));
});
