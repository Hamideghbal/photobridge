// Final R2206 camera Store header and tab stability; web and frame stores keep prior behavior.
import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
import {gzipSync,brotliCompressSync,constants} from 'node:zlib';
const once=(s,a,b)=>{if(s.split(a).length!==2)throw Error('R2206 anchor missing or repeated: '+a.slice(0,100));return s.replace(a,()=>b)};
const runtime="// R2206: retain category/brand buttons and selection instead of rebuilding headers.\nfunction pb2206NativeCamera(){return (window.__PB_DESKTOP_APP__===true||document.body.classList.contains('pb1830CameraDesktop'))&&!!data?.shop&&!data.staffMode&&!['frame','chassis','frame_chassis'].includes(String(data.shop.business_category||''))}\nconst pb2206FilterPaint=new WeakMap();\nfunction pb2206StableFilter(el,html){\n if(!pb2206NativeCamera()){el.innerHTML=html;return}\n const prior=pb2206FilterPaint.get(el);\n if(prior?.html===html&&prior.first===el.firstElementChild&&prior.count===el.querySelectorAll('button').length)return;\n const t=document.createElement('template');t.innerHTML=html;\n const key=b=>b.dataset.categoryFilter!==undefined?'c:'+b.dataset.categoryFilter:'b:'+b.dataset.brandFilter;\n const old=new Map([...el.querySelectorAll(':scope > button')].map(b=>[key(b),b]));\n const keep=new Set();let cursor=el.firstElementChild;\n for(const incoming of [...t.content.children]){\n  let node=incoming;\n  if(incoming.tagName==='BUTTON'){\n   const existing=old.get(key(incoming));\n   if(existing){\n    node=existing;\n    const active=incoming.classList.contains('active');if(node.classList.contains('active')!==active)node.classList.toggle('active',active);\n    for(const selector of ['.pb868FilterLabel','.pb868FilterCount']){\n     const a=node.querySelector(selector),b=incoming.querySelector(selector);if(a&&b&&a.textContent!==b.textContent)a.textContent=b.textContent;\n    }\n   }\n  }else if(incoming.classList.contains('pb839FilterIndicator'))node=el.querySelector(':scope > .pb839FilterIndicator')||incoming;\n  keep.add(node);\n  if(node!==cursor)el.insertBefore(node,cursor);\n  cursor=node.nextElementSibling;\n }\n for(const node of [...el.children])if(!keep.has(node))node.remove();\n pb2206FilterPaint.set(el,{html,first:el.firstElementChild,count:el.querySelectorAll('button').length});\n}\n";
function block(s,id,edit){const a=s.indexOf('<script id="'+id+'">'),b=s.indexOf('</script>',a);if(a<0||b<a)throw Error('R2206 missing '+id);return s.slice(0,a)+edit(s.slice(a,b))+s.slice(b)}
export function patchPortal(s){
 if(s.includes('const pb2206FilterPaint='))return s;
 s=once(s,'function renderCategoryFilters(target,rows,active,scope){',runtime+'\nfunction renderCategoryFilters(target,rows,active,scope){');
 for(const [name,tail] of [['renderCategoryFilters','function pb918EquipmentBrand'],['renderBrandFilters','function applyEquipmentFilters']]){
  const a=s.indexOf('function '+name+'('),b=s.indexOf(tail,a);if(a<0||b<a)throw Error(name);
  let p=s.slice(a,b);
  p=once(p,"el.innerHTML='';","pb2206StableFilter(el,'');");
  p=once(p,"el.innerHTML=","pb2206StableFilter(el,");
  p=once(p,".join('');",".join(''));");
  if(name==='renderBrandFilters')p=once(p,"el.classList.remove('hidden');","if(!pb2206NativeCamera()||el.closest('.pb837FilterActive'))el.classList.remove('hidden');");
  s=s.slice(0,a)+p+s.slice(b);
 }
 s=once(s,"el.hidden=!(categoryOk&&brandOk)","if(el.hidden===(categoryOk&&brandOk))el.hidden=!(categoryOk&&brandOk)");
 s=once(s,"function pb839SyncOneFilterIndicator(row,activeSelector){","function pb839SyncOneFilterIndicator(row,activeSelector){if(pb2206NativeCamera())return;");
 s=once(s,"function pb837MountHeaderFilters(tab=pb837ActiveDesktopTab()){","function pb837MountHeaderFilters(tab=pb837ActiveDesktopTab()){if(pb2206NativeCamera()&&typeof window.pb917SyncSubnavigation==='function')return;");
 s=once(s,"if(!needsRender)pb842ObserveImages($('#'+tab)||document);","if(!needsRender){if(!pb2206NativeCamera()||!pb842ImageObserver)pb842ObserveImages($('#'+tab)||document);}");
 // Native booking keeps the finance query off the booking path and preserves
 // the same ordered per-day checks while allowing a few local reads in flight.
 const financeAfterBooking="if(accountingData)await loadAccounting();";
 for(const suffix of ['pb857ScheduleManualAvailability(true)',"pb843SetOfficeTab('calendar')"]){
  const anchor="await load({reloadExtra:false});"+financeAfterBooking+suffix;
  s=once(s,anchor,"await load({reloadExtra:false});if(accountingData&&(!pb2206NativeCamera()||pb837ActiveDesktopTab()==='accounting'))await loadAccounting();"+suffix);
 }
 const perDay="for(const day of manualDates){const out=await api('/api/rental/availability',{method:'POST',body:JSON.stringify({...base,startDate:day,endDate:day})});if(!out.available)failures.push({day,out})}";
 s=once(s,perDay,`const days=[...manualDates];
   const readDay=async day=>({day,out:await api('/api/rental/availability',{
    method:'POST',body:JSON.stringify({...base,startDate:day,endDate:day})
   })});
   const width=pb2206NativeCamera()?4:1;
   for(let i=0;i<days.length;i+=width){
    const results=await Promise.all(days.slice(i,i+width).map(readDay));
    failures.push(...results.filter(result=>!result.out.available));
   }`);
 s=once(s,"function pb838SyncDesktopTabIndicator(){","function pb838SyncDesktopTabIndicator(){if(pb2206NativeCamera())return;");
 s=once(s,"if(tab==='sales')pb842RenderTabContent('sales',true);","if(tab==='sales'&&(!pb2206NativeCamera()||!pb842RenderedTabs.has('sales')))pb842RenderTabContent('sales',true);");
 s=block(s,'pbR100F1028SubnavMotionRuntime',p=>once(p,"function sync(){for(const [rowSelector,activeSelector] of rows){","function sync(){for(const [rowSelector,activeSelector] of rows){if(pb2206NativeCamera())continue;"));
 s=block(s,'pbR100F96NavigationMotionRuntime',p=>once(p,"function movingIndicator(){","function movingIndicator(){if(pb2206NativeCamera())return;"));
 s=block(s,'pbR100F97HeaderMotionRuntime',p=>once(p,"function syncIndicators(){","function syncIndicators(){if(pb2206NativeCamera())return;"));
 s=block(s,'pb917SharedNavigationRuntime',p=>{
  p=once(p,"const navigationObserver=new MutationObserver(schedule);","const navigationObserver=new MutationObserver(records=>{if(!pb2206NativeCamera()||records.some(r=>r.type==='childList'||r.attributeName==='class'&&(r.target===host||r.target.matches?.('button,.pb917Row,.pb837FilterActive'))||r.attributeName==='style'&&r.target===host))schedule()});");
  // No work on hidden rails until selected: keep visibility and structural styles, not every chip.
  p=once(p,"  qa('button',el).forEach(b=>{","  if(pb2206NativeCamera()&&!on)return;\n  qa('button',el).forEach(b=>{");
  p=once(p,"sync();schedule();if(previous!==tab)","sync();if(!pb2206NativeCamera())schedule();if(previous!==tab)");
  return p;
 });
 s=block(s,'pb904r29WindowsOfficeWalletRuntime',p=>{
  p=once(p,"setTimeout(refreshWallet,0);setTimeout(refreshWallet,800);","setTimeout(refreshWallet,0);if(!pb2206NativeCamera())setTimeout(refreshWallet,800);");
  p=once(p,"if(el)el.textContent=value","if(el&&el.textContent!==value)el.textContent=value");
  return p;
 });
 s=block(s,'pbR100F94HeaderDepthRuntime',p=>once(p,"new MutationObserver(queue).observe(document.body","new MutationObserver(records=>{if(!pb2206NativeCamera()||records.some(r=>r.target===document.body||r.target.closest?.('header.top,#rentalHeaderFilterHost,#rentalDesktopPrimaryNav')))queue()}).observe(document.body"));
 const end=s.lastIndexOf('</body>');if(end<0)throw Error('R2206 missing body');
 return s.slice(0,end)+'<style id="pb2206StableFilterStyle">body.pb1830CameraDesktop #rentalHeaderFilterHost .categoryChip,body.pb1830CameraDesktop #rentalHeaderFilterHost .pb831BrandChip{animation:none!important;transition:background-color .12s ease,color .12s ease!important;transform:none!important}body.pb1830CameraDesktop #rentalHeaderFilterHost .pb839FilterIndicator,body.pb1830CameraDesktop #rentalHeaderFilterHost .pbR100F97SubIndicator{display:none!important}</style>'+s.slice(end);
}
export function run(){
 const p='dist/api/equipment-rental-portal.html',html=patchPortal(fs.readFileSync(p,'utf8'));
 for(const m of html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi))if(m[1].includes('pb2206NativeCamera'))new Function(m[1]);
 const bytes=Buffer.from(html);fs.writeFileSync(p,bytes);
 if(fs.existsSync(p+'.gz'))fs.writeFileSync(p+'.gz',gzipSync(bytes));
 if(fs.existsSync(p+'.br'))fs.writeFileSync(p+'.br',brotliCompressSync(bytes,{params:{[constants.BROTLI_PARAM_QUALITY]:5}}));
 execFileSync(process.execPath,['scripts/prepare-store-desktop-ui.mjs'],{stdio:'inherit'});
 console.log('[R2206] Native Store stable category/brand buttons and lighter header navigation');
}
