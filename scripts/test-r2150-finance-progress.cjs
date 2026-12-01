'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto'),zlib=require('node:zlib');
const {patch2150Manual,patch2150Ui,pb2150Outcome,pb2150Status,pb2150Error}=require('./r2150-finance-progress.cjs');
test('confirmed records, queued offline records, and unknown responses are distinct',()=>{
 for(const key of ['invoice','payment','adjustment']){
  assert.equal(pb2150Outcome({[key]:{id:'confirmed'}},key),'confirmed');
  assert.equal(pb2150Outcome({queued:true,[key]:{id:'local'}},key),'queued');
  assert.equal(pb2150Outcome({operationId:'pending'},key),'queued');
  assert.equal(pb2150Outcome({},key),'unknown');
 }
 assert.equal(pb2150Error({data:{error:'adjustment_exceeds_balance'}},'تخفیف').state,'rejected');
 assert.equal(pb2150Error(new Error('network'),'پرداخت').state,'unknown');
});
test('in-app status remains pending until explicitly completed, prevents duplicates and has no raw alerts',()=>{
 let active=null,scheduled=[];
 class El{
  constructor(tag){this.tag=tag;this.children=[];this.dataset={};this.attrs={};this.events={};this.open=false}
  setAttribute(k,v){this.attrs[k]=v}append(...children){this.children.push(...children)}
  addEventListener(k,f){this.events[k]=f}focus(){}showModal(){this.open=true;active=this}
  close(){this.open=false;this.events.close?.()}remove(){if(active===this)active=null}
 }
 const doc={createElement:t=>new El(t),querySelector:()=>active?.open?active:null,body:new El('body')};
 const make=new Function('document','setTimeout','clearTimeout',pb2150Status.toString()+';return pb2150Status')(doc,(f)=>{scheduled.push(f);return scheduled.length},()=>{});
 const op=make('ثبت فاکتور');assert(active.open);assert.equal(active.dataset.state,'pending');assert.equal(make('ثبت پرداخت'),null);
 let prevented=false;active.events.cancel({preventDefault(){prevented=true}});assert(prevented&&active.open);assert.equal(scheduled.length,0);
 op.finish('confirmed','ثبت شد');assert.equal(active.dataset.state,'confirmed');assert.equal(active.children[0].children[3].hidden,false);
 scheduled[0]();assert.equal(active,null);
 const queued=make('ثبت تخفیف');queued.finish('queued','در صف');assert.equal(active.dataset.state,'queued');assert.equal(scheduled.length,1);active.children[0].children[3].onclick();assert.equal(active,null);
 const unknown=make('ثبت پرداخت');unknown.finish('unknown','نامشخص');assert.equal(active.dataset.state,'unknown');assert.equal(scheduled.length,1);
});
test('final web and Windows assets include pending states before writes, confirmed response before close, and valid encoded files',()=>{
 for(const root of ['dist/web','dist/web/lab-desktop-ui']){
  const asset='assets/index-UIRefine-v655-r84.js',manual='photobridge-r1176-lab-finance.js';
  const read=n=>fs.readFileSync(root+'/'+n,'utf8'),ui=read(asset),m=read(manual),html=read('index.html');
  assert.equal(patch2150Ui(ui),ui);assert.equal(patch2150Manual(m),m);assert(html.includes('pb2150FinanceStatusStyle'));assert((html.match(/writeProgress=r2150/g)||[]).length>=2);
  const a=m.indexOf('function manual('),b=m.indexOf('const escape=',a),region=m.slice(a,b);
  assert(!/\b(?:alert|confirm)\(/.test(region));assert(region.indexOf("pb2150Status('ثبت فاکتور')")<region.indexOf("await api('/api/lab/invoices/manual'"));assert(region.indexOf("pb2150Outcome(out,'invoice')")<region.indexOf('dialog.close();void Promise.resolve().then(refresh)'));
  const f=ui.slice(ui.indexOf('function ub({role:t,'),ui.indexOf('}function hb(',ui.indexOf('function ub({role:t,')));
  for(const [a,b,key,route] of [['const oe=async()=>',',ee=async()=>','payment','/api/lab/finance/payments'],[',Q=async()=>',',ye=async()=>','adjustment','/api/lab/finance/customer-adjustments']]){
   const h=f.slice(f.indexOf(a),f.indexOf(b,f.indexOf(a)));assert(!/\balert\(/.test(h));assert(h.indexOf('pb2150Status(')<h.indexOf(route));assert(h.includes('await pb2150Paint()'));assert(h.includes('pb2150Outcome(result,"'+key+'")'));assert(h.includes('state==="unknown"'));
  }
  for(const n of [asset,manual,'index.html'])for(const [suffix,decode] of [['.br',zlib.brotliDecompressSync],['.gz',zlib.gunzipSync]])if(fs.existsSync(root+'/'+n+suffix))assert(decode(fs.readFileSync(root+'/'+n+suffix)).equals(fs.readFileSync(root+'/'+n)));
  if(root.endsWith('lab-desktop-ui')){const manifest=JSON.parse(read('manifest.json'));for(const n of [asset,manual,'index.html'])assert.equal(manifest.files.find(x=>x.name===n).sha256,crypto.createHash('sha256').update(fs.readFileSync(root+'/'+n)).digest('hex'));}
 }
});
