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
 if(!html.includes('/pb-photo-offline.js'))html=html.slice(0,h+6)+'<script src="/pb-photo-offline.js?v=2319"></script>'+html.slice(h+6);
 const responseAnchor="if(!r.ok)throw {status:r.status,...(d||{})};return d";
 if(html.split(responseAnchor).length!==2)throw Error('R2319 Store API response anchor');
 html=html.replace(responseAnchor,"if(!r.ok)throw {status:r.status,...(d||{})};if(r.headers.get('X-PhotoBridge-Offline')==='1'&&d&&typeof d==='object')Object.defineProperty(d,'pb2319Offline',{value:true});return d");
 const start=html.indexOf('async function boot(){'),close=start<0?null:/\n\}[ \t]*(?=\r?\n|$)/.exec(html.slice(start)),end=close?start+close.index+close[0].length:-1;
 if(start<0||end<0)throw Error('R2319 store boot');
 let boot=html.slice(start,end);
 const old="try{const cached=JSON.parse(sessionStorage.getItem(STORE_CHOOSER_CACHE_KEY)||'null');";
 if(boot.split(old).length!==2)throw Error('R2319 cache read');
 boot=boot.replace(old,"try{const cached=pb2319NativeStore()?null:JSON.parse(sessionStorage.getItem(STORE_CHOOSER_CACHE_KEY)||'null');");
 boot=boot.replace("try{sessionStorage.setItem(STORE_CHOOSER_CACHE_KEY,","try{if(!pb2319NativeStore())sessionStorage.setItem(STORE_CHOOSER_CACHE_KEY,");
 // Hook the common commit point of the fetched list, not the expression
 // that obtains it (several earlier build stages rewrite that expression).
 const commit=/\bstoreDiscoveryScopedV904\s*=\s*Boolean\(\s*d\.scoped\s*\)\s*;\s*shops\s*=/g;
 const commits=[...boot.matchAll(commit)];
 if(commits.length!==1)throw Error('R2321 Store list commit missing or ambiguous: '+commits.length+'; '+boot.split('\n').filter(l=>/d\.shops|d\.scoped|await api|await Promise/.test(l)).map(l=>l.trim().slice(0,240)).join(' | '));
 boot=boot.replace(commit,match=>"if(!d||!Array.isArray(d.shops))throw {status:0,error:'invalid_store_list'};\n    pb2319AcceptStoreList(d);\n    $('#authNeeded').style.display='none';\n    "+match);
 const fail="    $('#app').style.display='none';document.body.classList.remove('pbR96ChoosingStore');";
 if(!boot.includes(fail))throw Error('R2319 store failure');
 boot=boot.replace(fail,`    if(pb2319NativeStore()&&e?.status!==401&&e?.status!==403){
      pb2319StoreRecovery.failed=true;
      $('#app').style.display='block';$('#authNeeded').style.display='none';
      if(!shops.length){const root=$('#storeChooserListR96');if(root){root.replaceChildren();const note=document.createElement('div');note.className='pbR96StoreEmpty';note.textContent=navigator.onLine?'ارتباط با فروشگاه برقرار نشد؛ اتصال به‌صورت خودکار دوباره بررسی می‌شود.':'در حالت آفلاین هنوز فهرستی برای این حساب ذخیره نشده است.';root.append(note)}}
      pb2319RetryStore();return;
    }
`+fail);
 boot=boot.replace("    renderShops();renderStoreChooserR96();\n    if(/","    renderShops();renderStoreChooserR96();\n    if(pb2319StoreRecovery.failed)pb2319RetryStore();\n    if(/");
 const helper="const pb2319StoreRecovery={attempt:0,failed:false,timer:null,running:false};\nfunction pb2319AcceptStoreList(d){pb2319StoreRecovery.failed=Boolean(d.pb2319Offline)||!navigator.onLine;if(!pb2319StoreRecovery.failed)pb2319StoreRecovery.attempt=0;clearTimeout(pb2319StoreRecovery.timer);if(pb2319StoreRecovery.failed)pb2319RetryStore()}\nfunction pb2319NativeStore(){try{return !!window.top.photoBridgeQueue?.offlineKey&&new URLSearchParams(location.search).get('pbDesktopFrameStore')==='1'}catch{return false}}\nfunction pb2319RetryStore(immediate=false){if(!pb2319NativeStore()||!pb2319StoreRecovery.failed||!navigator.onLine||shopId||pb2319StoreRecovery.running)return;clearTimeout(pb2319StoreRecovery.timer);const delay=immediate?0:Math.min(30000,2000*2**Math.min(pb2319StoreRecovery.attempt++,4));pb2319StoreRecovery.timer=setTimeout(async()=>{if(shopId||!navigator.onLine||pb2319StoreRecovery.running)return;pb2319StoreRecovery.running=true;try{await boot()}finally{pb2319StoreRecovery.running=false;if(pb2319StoreRecovery.failed)pb2319RetryStore()}},delay)}\nwindow.addEventListener('online',()=>pb2319RetryStore(true));\n";
 html=html.slice(0,start)+helper+boot+html.slice(end);
 // The later live-invite poll reads the same data. Prevent unscoped writes
 // and let a successful live poll reset recovery even if the list is unchanged.
 const liveStart=html.indexOf('async function pb2295RefreshChooser(){');
 if(liveStart>=0){
  const liveEnd=html.indexOf('\n}',liveStart)+2;
  if(liveEnd<liveStart)throw Error('R2321 live chooser boundary');
  let live=html.slice(liveStart,liveEnd);
  const liveAnchor="if(!Array.isArray(d?.shops)||!document.body.classList.contains('pbR96ChoosingStore'))return;";
  if(live.split(liveAnchor).length!==2)throw Error('R2321 live chooser response anchor');
  live=live.replace(liveAnchor,liveAnchor+'\n  if(pb2319NativeStore())pb2319AcceptStoreList(d);');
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
