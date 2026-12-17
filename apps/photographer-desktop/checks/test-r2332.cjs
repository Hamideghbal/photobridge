const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm');
const {renderer,allowed}=require('../portal-recovery.cjs');
test('native recovery scope excludes external and non-photographer routes',()=>{
 for(const url of ['https://photobridge.ir/photographer/album-design','https://photobridge.ir/photographer/ai/retouch','https://photobridge.ir/equipment-rental/book','https://photobridge.ir/customer-crm.html'])assert.equal(allowed(url),true);
 for(const url of ['https://photobridge.ir/admin','https://photobridge.ir/lab','https://example.com/photographer','file:///photographer'])assert.equal(allowed(url),false);
});
test('Store click restores actual chooser, removes overlay and does not reopen after selection; new embedded documents receive project font',()=>{
 let calls=0,choosing=false,listener={},tick,scheduled,loader={hidden:false,style:{setProperty(){}}};
 function doc(pathname){const nodes=new Map();const d={location:{origin:'https://photobridge.ir',pathname},head:{append(el){nodes.set(el.id,el)}},fonts:new Set(),createElement:()=>({}),getElementById:id=>nodes.get(id),querySelectorAll:()=>[],readyState:'complete'};d.defaultView={FontFace:class{load(){return Promise.resolve(this)}},getComputedStyle:()=>({visibility:'visible'}),Uint8Array,atob};return d}
 const outer=doc('/photographer/gallery'),inner=doc('/equipment-rental/book');
 const show={ownerDocument:inner,getClientRects:()=>choosing?[{}]:[],childElementCount:1};
 const oldGet=inner.getElementById;inner.getElementById=id=>['storeChooserListR96','storeChooserPanelR96'].includes(id)?show:oldGet(id);
 inner.body={classList:{contains:()=>choosing}};inner.defaultView.pb2330ReturnStoreChooser=()=>{calls++;choosing=true;return true};
 const frame={contentDocument:inner},panel={querySelector:s=>s==='iframe'?frame:loader};outer.querySelector=()=>panel;outer.querySelectorAll=()=>[frame];
 const window={addEventListener:(name,fn)=>listener[name]=fn};window.top=window;
 vm.runInNewContext('('+renderer.toString()+')("")',{window,document:outer,location:outer.location,Date,WeakSet,setInterval:fn=>tick=fn,setTimeout:fn=>scheduled=fn});
 assert.ok(outer.getElementById('pb2332ProjectFont'));assert.ok(inner.getElementById('pb2332ProjectFont'));assert.equal(calls,0);
 listener.pointerdown({target:{closest:()=>true}});scheduled();assert.equal(calls,1);assert.equal(loader.hidden,true);
 choosing=false;tick();assert.equal(calls,1);
 const newDoc=doc('/photographer/album-design');frame.contentDocument=newDoc;tick();assert.ok(newDoc.getElementById('pb2332ProjectFont'));
});
