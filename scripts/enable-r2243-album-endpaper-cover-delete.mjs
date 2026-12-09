import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {brotliCompressSync,constants,gzipSync} from 'node:zlib';
const read=p=>fs.readFileSync(p,'utf8');
const one=(s,a,b)=>{if(s.split(a).length!==2)throw Error('R2243 anchor '+a.slice(0,120));return s.replace(a,()=>b)};
const region=(s,a,b,fn)=>{const i=s.indexOf(a),j=s.indexOf(b,i+a.length);if(i<0||j<=i)throw Error('R2243 region '+a);return s.slice(0,i)+fn(s.slice(i,j))+s.slice(j)};
function write(p,s){fs.writeFileSync(p,s);if(fs.existsSync(p+'.gz'))fs.writeFileSync(p+'.gz',gzipSync(s));if(fs.existsSync(p+'.br'))fs.writeFileSync(p+'.br',brotliCompressSync(s,{params:{[constants.BROTLI_PARAM_QUALITY]:5}}))}
const fee=read('scripts/r2243-endpaper.js.txt'),confirm=read('scripts/r2243-confirm-delete.js.txt'),menu=read('scripts/r2243-cover-menu.js.txt');
const catalogPath='dist/api/lab-print-catalog.js';
let catalog=read(catalogPath);
catalog=one(catalog,'export function normalizePrintCatalog(raw){',fee+'\nexport function normalizePrintCatalog(raw){');
catalog=one(catalog,'walkinAlbumCombinedModelRates:pb1811CleanCombinedModelRates(data.walkinAlbumCombinedModelRates)};', 'walkinAlbumCombinedModelRates:pb1811CleanCombinedModelRates(data.walkinAlbumCombinedModelRates),albumEndpaperRates:PB2243CleanEndpaperRates(data.albumEndpaperRates),walkinAlbumEndpaperRates:PB2243CleanEndpaperRates(data.walkinAlbumEndpaperRates)};');
write(catalogPath,catalog);
const publicOld=read('scripts/r2241-walkin-album-shared.js.txt');
let publicNew=publicOld;
// The existing R1810/R1811 audience-specific rates must not be replaced by colleague tariffs.
publicNew=one(publicNew,"&&(!combined||row.id==='album_binding_price')","");
publicNew=one(publicNew,"return {...row,...Object.fromEntries(PB2241Papers.map(p=>[p,price[p]==null?null:Number(price[p])]))};","return {...row,bindingPrice:tc.walkinAlbumBindingRates?.[String(row.printSizeId)]?.album_binding_price??null,...Object.fromEntries(PB2241Papers.map(p=>[p,price[p]==null?null:Number(price[p])]))};");
publicNew=one(publicNew,"combined?Number(tc.albumCombinedRates?.[String(row.printSizeId)]?.[p])>0:row[p]!=null&&Number(row[p])>=0","types.some(t=>combined?Number((t.id==='album_binding_price'?tc.walkinAlbumCombinedRates?.[String(row.printSizeId)]:tc.walkinAlbumCombinedModelRates?.[String(row.printSizeId)]?.[t.id])?.[p])>0:row[p]!=null&&Number(row[p])>=0&&Number(t.id==='album_binding_price'?row.bindingPrice:tc.walkinAlbumBindingRates?.[String(row.printSizeId)]?.[t.id])>0)");
publicNew=one(publicNew,"tc.rates?.[String(row.printSizeId)]?.[t.id]","tc.walkinAlbumBindingRates?.[String(row.printSizeId)]?.[t.id]");
publicNew=one(publicNew,"tc.albumCombinedRates?.[String(row.printSizeId)]||{}])):{}","tc.walkinAlbumCombinedRates?.[String(row.printSizeId)]||{}])):{},albumCombinedModelRates:combined?Object.fromEntries(sizes.map(row=>[String(row.printSizeId),tc.walkinAlbumCombinedModelRates?.[String(row.printSizeId)]||{}])):{},walkinAlbumEndpaperRates:Object.fromEntries(sizes.map(row=>[String(row.printSizeId),tc.walkinAlbumEndpaperRates?.[String(row.printSizeId)]??0]))");
publicNew=one(publicNew,"tc.albumCombinedRates?.[String(size?.printSizeId)]?.[paper]","(type==='album_binding_price'?tc.albumCombinedRates?.[String(size?.printSizeId)]:tc.albumCombinedModelRates?.[String(size?.printSizeId)]?.[type])?.[paper]");
publicNew=one(publicNew,"return (Number(print)+binding)*count+Number(raw)","return (Number(print)+binding)*count+PB2243Endpaper(tcOrAlbum(album),size,'walkin')+Number(raw)").replace("tcOrAlbum(album)","album.printTariffCatalog");
const server='dist/api/server.js';
let api=read(server);
api=one(api,publicOld,publicNew);
api=one(api,'async function pb1810SaveAlbumBindingPrices(',fee+'\nasync function pb1810SaveAlbumBindingPrices(');
api=region(api,'async function pb1810SaveAlbumBindingPrices(','async function albumOrderSnapshot(',s=>one(s,'  await c.query("UPDATE labs SET ui_preferences=jsonb_set',`  // Update only the selected audience; omission preserves old clients' saved fees.
  const feeField=audience==="walkin"?"walkinAlbumEndpaperRates":"albumEndpaperRates";
  const feeRates={...(updated[feeField]||{})};
  for(const row of rows)if(Object.hasOwn(row,"endpaperPrice")){
   const amount=clean(row.endpaperPrice),id=String(row.sizeId);
   if(amount==null)delete feeRates[id];else feeRates[id]=amount;
  }
  updated={...updated,[feeField]:feeRates};
  await c.query("UPDATE labs SET ui_preferences=jsonb_set`));
api=region(api,'async function albumOrderSnapshot(','\nasync function ',s=>{
 s=one(s,'    const extrasTotal = extraLines.reduce((n, x) => n + x.lineTotal, 0);',`    // Freeze the fee as one mandatory invoice line. Existing invoice/price-correction
    // paths already sum frozen extras, so the amount is never multiplied by spreads.
    const pb2243EndpaperLine=customSize?null:PB2243EndpaperLine(catalog.printTariffCatalog,size,coverAudience);
    if(pb2243EndpaperLine)extraLines.push(pb2243EndpaperLine);
    const extrasTotal = extraLines.reduce((n, x) => n + x.lineTotal, 0);`);
 return one(s,'coverAudience, packagePrice, extrasTotal, total','coverAudience, endpaperPrice:pb2243EndpaperLine?.unitPrice||0, packagePrice, extrasTotal, total');
});
write(server,api);
const originalModal=read('scripts/r1816-album-binding-modal.js.txt');
let modal=originalModal;
modal=one(modal,'data[String(row.id)]={};','data[String(row.id)]={endpaperPrice:String((audience==="walkin"?catalog.walkinAlbumEndpaperRates:catalog.albumEndpaperRates)?.[String(row.id)]??"")};');
modal=one(modal,'return activeId==="album_binding_price"?{sizeId,combinedAlbumRates:values}:{sizeId,combinedModelRates:{[activeId]:values}};','return activeId==="album_binding_price"?{sizeId,endpaperPrice:clean(entry.endpaperPrice),combinedAlbumRates:values}:{sizeId,endpaperPrice:clean(entry.endpaperPrice),combinedModelRates:{[activeId]:values}};');
modal=one(modal,'return {sizeId,basePrice,customRates:','return {sizeId,endpaperPrice:clean(entry.endpaperPrice),basePrice,customRates:');
modal=one(modal,'e.jsx("th",{scope:"col",children:title},key))','e.jsx("th",{scope:"col",children:title},key)),e.jsx("th",{scope:"col",title:"مبلغ ثابت هر سایز؛ فقط یک بار برای کل آلبوم، مستقل از تعداد لت و مدل صحافی.",children:"بدرقه"})');
modal=one(modal,'     })},key))','     })},key)),e.jsx("td",{children:e.jsx("input",{type:"text",inputMode:"numeric",dir:"ltr",disabled:busy,value:pb1816GroupedMoney(draft[String(row.id)]?.endpaperPrice??""),"aria-label":"بدرقه "+gr(row.label),placeholder:"—",onChange:ev=>update(String(row.id),"endpaperPrice",pb1816DigitsOnly(ev.target.value))})})');
modal=one(modal,'e.jsxs("div",{className:"pb1810AlbumModalScroll",children:[','e.jsxs("div",{className:"pb1810AlbumModalScroll",children:[e.jsx("p",{className:"pb2243EndpaperHint",children:"بدرقه: هزینه ثابت هر سایز آلبوم، مستقل از مدل صحافی؛ فقط یک‌بار به مبلغ کل افزوده می‌شود. خالی یا صفر یعنی بدون هزینه. تعرفه مشتری آزاد و همکار جداگانه است."}),');
const bundle='assets/index-UIRefine-v655-r84.js',intake='photobridge-r1137-lab-local-intake.js';
for(const root of ['dist/web','dist/web/lab-desktop-ui']){
 const p=root+'/'+bundle;
 let ui=read(p);
 ui=one(ui,originalModal,modal);
 ui=region(ui,'function PB2230CoverMenu(','\nfunction PB2229CoverEditor(',()=>menu);
 ui=region(ui,'function Kv(','function ',s=>{
  s=one(s,'Va=ja?null:ma+_a+Ha+Ia+fa,','pb2243Fee=Q?0:PB2243Endpaper(l.printTariffCatalog,Be,"colleague"),Va=ja?null:ma+_a+Ha+Ia+fa+pb2243Fee,');
  return one(s,'className:"albumQuoteRows",children:[','className:"albumQuoteRows",children:[pb2243Fee>0&&e.jsxs("div",{children:[e.jsx("span",{children:"بدرقه · یک بار برای آلبوم"}),e.jsx("b",{children:V(pb2243Fee)})]}),');
 });
 ui=region(ui,'function ej(','function ',s=>{
  s=one(s,'A=(ue,P)=>{if(PB1854snapshot?.orderId){void PB1855remove(P);return;}','A=async(ue,P)=>{if(PB1854snapshot?.orderId){void PB1855remove(P);return;}const pb2246manager=PB1854manager.current,pb2246context=PB1854context.current,pb2246photo=E.current.find(g=>g.id===ue)?.files.find(f=>f.id===P);if(!pb2246photo||h.current||PB1855actionRef.current||!await PB2243ConfirmDelete(1,false,"single")||h.current||PB1855actionRef.current||PB1854manager.current!==pb2246manager||PB1854context.current!==pb2246context||pb2246manager?.snapshot()?.orderId||E.current.find(g=>g.id===ue)?.files.find(f=>f.id===P)!==pb2246photo)return;');
  s=one(s,'D=ue=>{','D=async ue=>{');
  s=one(s,'const P=E.current.find(b=>b.id===ue);if(P)for(const b of P.files)zs(b);','const P=E.current.find(b=>b.id===ue);if(!P||!await PB2243ConfirmDelete(P.files.length)||E.current.find(b=>b.id===ue)!==P)return;for(const b of P.files)zs(b);');
  return one(s,"!window.confirm('این ارسال از صف کنار گذاشته شود؟ عکس‌های اصلیِ ذخیره‌شده در سرور پاک نمی‌شوند.')","!await PB2243ConfirmDelete(E.current.reduce((n,g)=>n+g.files.length,0),true)||PB1855actionRef.current||PB1854manager.current!==manager");
 });
 if(ui.includes(publicOld)){
  ui=one(ui,publicOld,publicNew);
  ui=one(ui,'setBinding,!size||combined)','setBinding,!size)');
  ui=one(ui,'info.showPrices&&e.jsx("b",{children:quote==null?', 'info.showPrices&&PB2243Endpaper(album.printTariffCatalog,size,"walkin")>0&&e.jsx("small",{children:"بدرقه: "+V(PB2243Endpaper(album.printTariffCatalog,size,"walkin"))+" تومان · یک بار"}),info.showPrices&&e.jsx("b",{children:quote==null?');
 }
 ui+='\n'+fee+'\n'+confirm+'\n';
 write(p,ui);
 const ip=root+'/'+intake;
 let local=read(ip);
 local=region(local,'function pb1184AlbumConfigurator(','\nasync function open(',s=>one(s,'  return{rows,total,missing,count:list.length,sizeLabel:',`  const pb2243Fee=list.length?PB2243Endpaper(album.printTariffCatalog,size,coverAudience.value):0;
  if(pb2243Fee>0){total+=pb2243Fee;rows.push(['بدرقه · یک بار',pb2243Fee.toLocaleString('fa-IR')+' تومان'])}
  return{rows,total,missing,count:list.length,sizeLabel:`));
 local=one(local,"remove.onclick=()=>{if(locked||submitting)return;groups=groups.filter(x=>x!==group);","remove.onclick=async()=>{const count=group.items.length;if(locked||submitting||!await PB2243ConfirmDelete(count)||locked||submitting||!groups.includes(group)||group.items.length!==count)return;groups=groups.filter(x=>x!==group);");
 local=one(local,"del.onclick=()=>{if(locked||submitting)return;URL.revokeObjectURL(item.preview);","del.onclick=async()=>{if(locked||submitting||!await PB2243ConfirmDelete(1,false,'single')||locked||submitting||!groups.includes(group)||!group.items.includes(item))return;URL.revokeObjectURL(item.preview);");
 local=one(local,'function syncEntries(){',"/* R2247: refuse file picking before a print size is selected. */\n function pb2247SizeReady(){\n  if(albumMode||String(defaultSize.value||'').trim())return true;\n  pendingFiles=[];fileInput.value='';delete modal.dataset.pb1924SelectArmed;\n  error.textContent='ابتدا سایز چاپ را انتخاب کنید، سپس عکس‌ها را انتخاب کنید.';\n  PB2247SizeNotice(defaultSize);return false;\n }\n modal.addEventListener('click',event=>{\n  const button=event.target?.closest?.('button');\n  const mainPicker=event.target===fileInput||button===choose||button===add||!!(button&&settings.contains(button)&&['انتخاب عکس‌ها','کپی عکس','انتقال عکس'].includes(button.getAttribute('aria-label')||button.textContent.trim()));\n  if(mainPicker&&!pb2247SizeReady()){event.preventDefault();event.stopImmediatePropagation()}\n },true);\n modal.addEventListener('change',event=>{\n  if(event.target===fileInput&&!pb2247SizeReady()){event.preventDefault();event.stopImmediatePropagation()}\n },true);\n function syncEntries(){");
 // Cover direct file selection and the return from a native / browser picker.
 const pickerStart=local.indexOf('const selectPhotos=async mode=>{'),pickerEnd=local.indexOf('const list=',pickerStart);
 if(pickerStart>=0&&pickerEnd>pickerStart){let part=local.slice(pickerStart,pickerEnd);part=one(part,'const selectPhotos=async mode=>{','const selectPhotos=async mode=>{if(!pb2247SizeReady())return;');const call='await window.pb1466IntakeMove.pick(mode);';if(part.includes(call))part=one(part,call,call+'if(!pb2247SizeReady())return;');local=local.slice(0,pickerStart)+part+local.slice(pickerEnd);}
 local=one(local,'add.onclick=async()=>{','add.onclick=async()=>{if(!pb2247SizeReady())return;');
 const appendAnchor=/async function appendFiles\(group,files,size,paper(?:,sourceAction='copy')?\)\{/g;const appendMatches=[...local.matchAll(appendAnchor)];if(appendMatches.length!==1)throw Error('R2247 appendFiles anchor');local=local.replace(appendAnchor,m=>m+"if(!albumMode&&!String(size||'').trim())throw Error('ابتدا سایز چاپ را انتخاب کنید، سپس عکس‌ها را انتخاب کنید.');");
 // Keep these helpers in the intake closure's lexical scope via hoisted declarations.
 local+='\n'+fee+'\n'+confirm+'\n';
 write(ip,local);
 const html=root+'/index.html';
 write(html,read(html).replace(/(index-UIRefine-v655-r84\.js\?[^"']*)/g,u=>u+'&albumEndpaper=r2243&photoDelete=r2246').replace(/(photobridge-r1137-lab-local-intake\.js\?[^"']*)/g,u=>u+'&photoDelete=r2246&manualSize=r2247'));
 for(const file of [p,ip])execFileSync(process.execPath,['--check',file],{stdio:'inherit'});
}
for(const file of [server,catalogPath])execFileSync(process.execPath,['--check',file],{stdio:'inherit'});
const native='dist/web/lab-desktop-ui',mp=native+'/manifest.json',manifest=JSON.parse(read(mp));
const hash=b=>createHash('sha256').update(b).digest('hex');
for(const name of [bundle,intake,'index.html']){
 const row=manifest.files.find(f=>f.name===name);
 if(!row)throw Error('R2243 missing native asset '+name);
 row.sha256=hash(fs.readFileSync(native+'/'+name));
}
manifest.build=hash(JSON.stringify(manifest.files));manifest.generatedAt=new Date().toISOString();write(mp,JSON.stringify(manifest));
console.log('[R2243] once-per-album endpaper charge, independent public tariff, accessible cover inputs and group delete confirmation');
