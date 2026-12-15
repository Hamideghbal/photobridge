import fs from 'node:fs';
import zlib from 'node:zlib';
export function patchStoreCollaboration(html,labRuntime){
 const marker='id="pb2318StoreCollaborationToast"';
 if(html.includes(marker))return html;
 const style=labRuntime.match(/\.pbR99LabMsg\{[^}]+\}/)?.[0];
 if(!style)throw Error('R2318 lab toast style missing');
 const start=html.indexOf('async function requestCollaboration('),end=html.indexOf('\nfunction filterRowsR68(',start);
 if(start<0||end<0)throw Error('R2318 collaboration handler missing');
 let part=html.slice(start,end);
 const ok="alert('درخواست دعوت / همکاری برای فروشگاه ارسال شد.')";
 if(part.split(ok).length!==2||part.split('alert(({photographer_auth_required:').length!==2)throw Error('R2318 collaboration feedback anchor');
 part=part.replace(ok,"pb2318StoreToast('درخواست همکاری برای فروشگاه ارسال شد.')").replace('alert(({photographer_auth_required:',"pb2318StoreToast(({photographer_auth_required:");
 const toast="function pb2318StoreToast(text){document.querySelector('.pb2318StoreMsg')?.remove();const x=document.createElement('div');x.className='pb2318StoreMsg';x.dir='rtl';x.setAttribute('role','status');x.setAttribute('aria-live','polite');x.textContent=text;document.body.appendChild(x);setTimeout(()=>x.remove(),3200)}\n";
 html=html.slice(0,start)+toast+part+html.slice(end);
 const css=style.replaceAll('.pbR99LabMsg','.pb2318StoreMsg')+'.pb2318StoreMsg{box-sizing:border-box;max-width:calc(100vw - 28px);font-family:Vazirmatn,Tahoma,sans-serif;line-height:1.8}@media(max-width:820px){.pb2318StoreMsg{bottom:calc(88px + env(safe-area-inset-bottom,0px))}}';
 const head=html.indexOf('</head>');
 if(head<0||head>html.indexOf('<body'))throw Error('R2318 outer head');
 return html.slice(0,head)+'<style '+marker+'>'+css+'</style>'+html.slice(head);
}

export function patchStoreOffline(html){
 if(html.includes('pb2319StoreRecovery'))return html;
 const h=html.indexOf('<head>');
 if(h<0||h>1000)throw Error('R2319 store head');
 if(!html.includes('/pb-photo-offline.js'))html=html.slice(0,h+6)+'<script src="/pb-photo-offline.js?v=2324"></script>'+html.slice(h+6);
 const responseAnchor="if(!r.ok)throw {status:r.status,...(d||{})};return d";
 if(html.split(responseAnchor).length!==2)throw Error('R2319 Store API response anchor');
 html=html.replace(responseAnchor,"if(!r.ok)throw {status:r.status,...(d||{})};if(r.headers.get('X-PhotoBridge-Offline')==='1'&&d&&typeof d==='object')Object.defineProperty(d,'pb2319Offline',{value:true});return d");
 const bootAnchor='async function boot(){';
 if(html.split(bootAnchor).length!==2)throw Error('R2322 Store boot anchor');
 // Native initialization is independent of legacy build-time transformations.
 // The existing web flow is untouched. Only the native, account-scoped
 // fetch wrapper may supply cached data; no plaintext chooser cache is read.
 const helper=String.raw`
const pb2319StoreRecovery={attempt:0,failed:false,timer:null,running:false,booting:false,lastError:''};
function pb2319NativeStore(){try{return !!window.top.photoBridgeQueue?.offlineKey&&new URLSearchParams(location.search).get('pbDesktopFrameStore')==='1'}catch{return false}}
function pb2319AcceptStoreList(d){
 pb2319StoreRecovery.failed=Boolean(d.pb2319Offline)||!navigator.onLine;
 if(!pb2319StoreRecovery.failed){pb2319StoreRecovery.attempt=0;pb2319StoreRecovery.lastError=''}
 clearTimeout(pb2319StoreRecovery.timer);pb2319StoreRecovery.timer=null;
}
function pb2319RetryStore(immediate=false){
 const state=pb2319StoreRecovery;
 if(!pb2319NativeStore()||!state.failed||!navigator.onLine||shopId||state.running||state.booting)return;
 clearTimeout(state.timer);
 const delay=immediate?0:Math.min(30000,2000*2**Math.min(state.attempt++,4));
 state.timer=setTimeout(async()=>{
  state.timer=null;
  if(shopId||!navigator.onLine||state.running||state.booting)return;
  state.running=true;
  try{await boot()}finally{state.running=false;if(state.failed)pb2319RetryStore()}
 },delay)
}
if(pb2319NativeStore())window.addEventListener('online',()=>pb2319RetryStore(true));
async function pb2322NativeBoot(){
 const state=pb2319StoreRecovery;
 if(state.booting)return;
 state.booting=true;
 try{
  const params=new URLSearchParams(location.search),requestedPanel=String(params.get('panel')||''),walletPayment=String(params.get('walletPayment')||''),directShop=String(params.get('pbDirectShop')||'');
  requestedStorePanelR96=requestedPanel||(walletPayment?'sales':'store');pendingWalletPaymentR96=walletPayment;
  shopId='';setDefaultDates();
  enterStoreChooserR96(requestedStorePanelR96);
  $('#app').style.display='block';$('#authNeeded').style.display='none';
  void loadPhotographerIdentity().catch(()=>null);
  const d=await api('/api/customer/equipment-rental/shops');
  if(!d||!Array.isArray(d.shops))throw {status:0,error:'invalid_store_list'};
  storeDiscoveryScopedV904=Boolean(d.scoped);
  shops=[...new Map(d.shops.filter(x=>x&&x.id).map(x=>[String(x.id),x])).values()].sort((a,b)=>Number(Boolean(b.is_primary))-Number(Boolean(a.is_primary)));
  renderShops();renderStoreChooserR96();
  pb2319AcceptStoreList(d);
  if(!state.failed&&/^[0-9a-f-]{36}$/i.test(directShop)&&shops.some(s=>String(s.id)===directShop))await selectShop(directShop,true);
  if(!state.failed&&walletPayment){params.delete('walletPayment');const qs=params.toString();history.replaceState(null,'',location.pathname+(qs?'?'+qs:''))}
 }catch(e){
  state.lastError=String(e?.message||e?.error||e?.status||e||'unknown');
  if(e?.status===401||e?.status===403){
   state.failed=false;state.attempt=0;clearTimeout(state.timer);state.timer=null;
   shops=[];$('#app').style.display='none';document.body.classList.remove('pbR96ChoosingStore');$('#authNeeded').style.display='block';return;
  }
  state.failed=true;$('#app').style.display='block';$('#authNeeded').style.display='none';
  if(!shops.length){const root=$('#storeChooserListR96');if(root){root.replaceChildren();root.__pb1837Markup=null;const note=document.createElement('div');note.className='pbR96StoreEmpty';note.textContent=navigator.onLine?'ارتباط با فروشگاه برقرار نشد؛ اتصال به‌صورت خودکار دوباره بررسی می‌شود.':'در حالت آفلاین هنوز فهرستی برای این حساب ذخیره نشده است.';root.append(note)}}
 }finally{state.booting=false;if(state.failed)pb2319RetryStore()}
}
`;
 html=html.replace(bootAnchor,()=>helper+'\n'+bootAnchor+'\n if(pb2319NativeStore())return pb2322NativeBoot();');
 // The later live-invite poll reads the same data. Prevent unscoped writes
 // and let a successful live poll reset recovery even if the list is unchanged.
 const liveStart=html.indexOf('async function pb2295RefreshChooser(){');
 if(liveStart>=0){
  const liveEnd=html.indexOf('\n}',liveStart)+2;
  if(liveEnd<liveStart)throw Error('R2321 live chooser boundary');
  let live=html.slice(liveStart,liveEnd);
  live=live.replace('if(pb2295ChooserBusy||','if((pb2319NativeStore()&&(pb2319StoreRecovery.booting||pb2319StoreRecovery.running))||pb2295ChooserBusy||');
  const liveAnchor="if(!Array.isArray(d?.shops)||!document.body.classList.contains('pbR96ChoosingStore'))return;";
  if(live.split(liveAnchor).length!==2)throw Error('R2321 live chooser response anchor');
  live=live.replace(liveAnchor,liveAnchor+'\n  if(pb2319NativeStore()){pb2319AcceptStoreList(d);if(pb2319StoreRecovery.failed)pb2319RetryStore();}');
  live=live.replace("try{sessionStorage.setItem(STORE_CHOOSER_CACHE_KEY,","try{if(!pb2319NativeStore())sessionStorage.setItem(STORE_CHOOSER_CACHE_KEY,");
  html=html.slice(0,liveStart)+live+html.slice(liveEnd);
 }
 return html;
}

if(process.argv[1]?.endsWith('enable-r2318-store-collaboration.mjs')){
 const file='dist/api/equipment-rental-book.html';
 const html=patchStoreOffline(patchStoreCollaboration(fs.readFileSync(file,'utf8'),fs.readFileSync('dist/web/photobridge-v904r99-lab-chooser.js','utf8')));
 for(const match of html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/g))if(match[1].trim())new Function(match[1]);
 const bytes=Buffer.from(html);fs.writeFileSync(file,bytes);
 if(fs.existsSync(file+'.gz'))fs.writeFileSync(file+'.gz',zlib.gzipSync(bytes));
 if(fs.existsSync(file+'.br'))fs.writeFileSync(file+'.br',zlib.brotliCompressSync(bytes));
 console.log('[R2318] Store collaboration feedback matches the photographer lab toast');
}
