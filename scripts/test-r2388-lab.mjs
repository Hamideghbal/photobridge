import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {listLabOrdersPage} from '../dist/api/lab-order-pages-r1944.cjs';
import {noPrintOrderSql} from '../dist/api/no-print-workflow.js';
for(const root of ['dist/web','dist/web/lab-desktop-ui'])test(root+' lab fit, frame and tariff controls',()=>{
 const s=fs.readFileSync(root+'/assets/index-UIRefine-v655-r84.js','utf8');
 const editor=s.slice(s.indexOf('function rb({item:t,'),s.indexOf('function Vc(t)',s.indexOf('function rb({item:t,')));
 const body=editor.slice(editor.indexOf('ae=()=>{')+7,editor.indexOf('};x.useEffect',editor.indexOf('ae=()=>{'))+1);
 const calc=Function('m','t','me','p','h','y','G','return (()=>'+body+')()');
 for(const m of [0,90,180,270])for(const G of [true,false])for(const [width,height] of [[1500,1000],[600,1600],[800,800]]){
  const t={width,height,pbLabFit:true},box=calc(m,t,1.4,1,.5,.5,G);
  assert.equal(box.quarter,m);assert.equal(box.cw>box.ch,G);
  assert.ok(box.cw>=box.rw&&box.ch>=box.rh&&box.x<=0&&box.y<=0);
  assert.ok(calc(m,t,1.4,2,.5,.5,G).cw<box.cw);
 }
 assert.ok(editor.includes("Le.fillStyle='#fff'")&&editor.includes('pb2388Frame'));
 for(const [a,b] of [['Qj','Zj'],['tw','Na']]){
  const i=s.indexOf('function '+a+'('),part=s.slice(i,s.indexOf('function '+b+'(',i));
  assert.ok(part.includes('pb2388Print(')&&!part.includes('window.open('));
 }
 assert.ok(s.includes('x.useEffect(pb2388FocusForms,[])')&&s.includes('pb1798NoPrintOrder(le)'));
});
test('paged lab flow uses the exact server product-only rule',async()=>{
 let sql='';
 await listLabOrdersPage({query:async q=>{sql=q;return {rows:[]}}},'demo',new URL('https://local/api/lab/orders?paged=1'));
 assert.ok(sql.includes(noPrintOrderSql('o')+' AS no_print_order'));
});
import vm from 'node:vm';
test('native tariff dialogs regain focus and both print actions work without popup windows',()=>{
 const handlers={},made=[],ctx={window:{pbNativeStorage:{},focus(){}},requestAnimationFrame:f=>f(),
  MutationObserver:class{constructor(f){ctx.watch=f}observe(){}disconnect(){}},
  document:{hasFocus:()=>false,body:{append(){}},addEventListener:(k,f)=>handlers[k]=f,removeEventListener(){},
   createElement(tag){const n={style:{},setAttribute(){},addEventListener(){},append(){},showModal(){this.open=true},contentDocument:{querySelector:()=>true},contentWindow:{focus(){},print(){ctx.count++}}};made.push([tag,n]);return n}},count:0};
 vm.runInNewContext(fs.readFileSync('scripts/r2388-lab-runtime.js.txt','utf8'),ctx);
 const stop=ctx.pb2388FocusForms();
 for(let i=0;i<16;i++){
   let active;
   const box={nodeType:1,isConnected:true,getClientRects:()=>[1],matches:()=>true,contains:()=>false,querySelector:()=>field};
   const field={...box,focus:()=>active=field,closest:()=>box};
   ctx.watch([{addedNodes:[box]}]);assert.equal(active,field);
   const second={...field,focus:()=>active=second};
   handlers.pointerdown({target:second});assert.equal(active,second);
 }
 stop();
 for(const title of ['چاپ و صحافی','مشتری آزاد']){
   ctx.pb2388Print('<table>'+title+'</table><script>window.print()</script>');
   const frame=made.filter(([tag])=>tag==='iframe').at(-1)[1];
   assert.equal(frame.srcdoc,'<table>'+title+'</table>');frame.onload();
 }
 assert.equal(ctx.count,2);
});
test('pre-registration: cancel sends nothing and queued deletion stays unconfirmed',async()=>{
 const source=fs.readFileSync('scripts/r2381-ui.txt','utf8');
 const calls=[],events=[],state=[];
 let cursor=0,result={ok:true,queued:true};
 const node=(type,props)=>({type,...props});
 const ctx={e:{jsxs:node,jsx:node},On:'dialog',x:{
  useState:init=>{const index=cursor++;if(!(index in state))state[index]=init;return [state[index],v=>state[index]=v]},
  useRef:()=>({current:false})},Me:async(url,opt)=>{calls.push([url,opt.method]);return result},
  window:{dispatchEvent:event=>events.push(event.type)},Event,CustomEvent};
 vm.runInNewContext(source,ctx);
 const render=()=>{cursor=0;return ctx.PB2381Actions({customer:{id:'demo',name:'test',registrationPending:true},onSaved:async()=>{}}).children};
 const buttons=()=>render()[2].children.children.at(-1).children;
 render()[1].onClick();assert.equal(calls.length,0);
 buttons()[0].onClick();assert.equal(calls.length,0);
 render()[1].onClick();await buttons()[1].onClick();assert.deepEqual(events,[]);
 result={ok:true,membershipOnly:true};await buttons()[1].onClick();
 assert.equal(events[0],'pb2389-removed');assert.deepEqual(calls.at(-1),['/api/lab/customers/demo','DELETE']);
});

test('native finance hides only hidden memberships after a stale reload',()=>{
 const ctx={};vm.runInNewContext(fs.readFileSync('scripts/r2381-ui.txt','utf8'),ctx);
 const hidden=new Set(['old']);
 const active={id:'current'},list=[active,{id:'old'}];
 assert.equal(ctx.pb2389Visible(list,hidden,true).length,1);
 assert.equal(ctx.pb2389Visible(list,hidden,true)[0],active);
 assert.equal(ctx.pb2389Visible(list,new Set(),true),list);
 for(const rows of [[{customer_id:'old'}],[{entries:[{customer_id:'old'}]}]])assert.equal(ctx.pb2389Visible(rows,hidden).length,0);
 const src=fs.readFileSync('dist/web/lab-desktop-ui/assets/index-UIRefine-v655-r84.js','utf8');
 for(const mark of ['[E,C]=x.useState','[r,o]=x.useState','[T,k]=x.useState','[h,S]=x.useState','_setPbCustomerSearch','pb2389UseFinance(t)'])assert.ok(src.includes(mark),mark)
});
test('R2391 walk-in uses the current native download root without picking another folder',async()=>{
 const src=fs.readFileSync('dist/web/lab-desktop-ui/assets/index-UIRefine-v655-r84.js','utf8');
 assert.ok(src.includes('root:pb2391IntakeRoot,permission:Vs'));
 const root={rootId:'selected'},ctx={window:{pbNativeStorage:{}},pb1550DefaultRoot:async choose=>{assert.equal(choose,false);return root},qs:()=>null};
 vm.runInNewContext(src.match(/async function pb2391IntakeRoot\(\)\{[^\n]+?\}/)[0],ctx);
 assert.equal(await ctx.pb2391IntakeRoot(),root);
 ctx.pb1550DefaultRoot=async()=>{throw Error('not_primary_download_device')};
 await assert.rejects(ctx.pb2391IntakeRoot(),/not_primary_download_device/);
});
test('R2391 stale pending rows stay removed on remount but a real rejoin restores them',async()=>{
 const store=new Map(),events={},source=fs.readFileSync('scripts/r2381-ui.txt','utf8');
 let state,reply,cleanup;
 const ctx={localStorage:{getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)},window:{addEventListener:(k,f)=>events[k]=f,removeEventListener:k=>delete events[k]},
 Me:async()=>reply,x:{useState:init=>[state??=init(),v=>state=v],useLayoutEffect:f=>{cleanup=f()}}};
 vm.runInNewContext(source,ctx);
 const list=(id,created_at)=>ctx.pb2389Directory({lab:{id},customers:[{id:'p',registrationPending:true,created_at}]}).customers;
 assert.equal(list('a',1).length,1);events['pb2389-removed']({detail:{id:'p'}});cleanup();state=null;
 assert.equal(list('a',2).length,0);cleanup();state=null;
 assert.equal(list('b',2).length,1);cleanup();state=null;
 reply={customers:[{id:'p',hidden:false}]};assert.equal(list('a',3).length,0);await events.focus();
 reply={customers:[]};await events.online();assert.equal(list('a',4).length,1);
});
