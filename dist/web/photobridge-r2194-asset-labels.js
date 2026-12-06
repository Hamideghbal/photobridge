/* R2194: all existing physical asset labels; local QR Model 2, version 1-L.
   The server allocates 8-digit system codes. PB|code| is the existing
   newly-created asset label payload; the scanner resolves the system code. */
(()=>{
'use strict';
if(globalThis.pb2194AssetLabels)return;
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function matrix(code){
 const value='PB|'+String(code)+'|';
 if(!/^[0-9]{1,13}$/.test(String(code)))throw Error('unsupported_asset_code');
 const bits=[];const put=(n,len)=>{for(let i=len-1;i>=0;i--)bits.push((n>>>i)&1)};
 put(4,4);put(value.length,8);for(const ch of value)put(ch.charCodeAt(0),8);
 put(0,Math.min(4,152-bits.length));while(bits.length%8)bits.push(0);
 const bytes=[];for(let i=0;i<bits.length;i+=8)bytes.push(bits.slice(i,i+8).reduce((a,b)=>(a<<1)|b,0));
 for(let n=0;bytes.length<19;n++)bytes.push(n%2?17:236);
 function mul(a,b){let v=0;while(b){if(b&1)v^=a;b>>>=1;a<<=1;if(a&256)a^=285}return v}
 let poly=[1],root=1;
 for(let i=0;i<7;i++){const next=Array(poly.length+1).fill(0);poly.forEach((v,j)=>{next[j]^=v;next[j+1]^=mul(v,root)});poly=next;root=mul(root,2)}
 const remainder=bytes.concat(Array(7).fill(0));
 for(let i=0;i<19;i++){const factor=remainder[i];for(let j=0;j<poly.length;j++)remainder[i+j]^=mul(poly[j],factor)}
 const words=bytes.concat(remainder.slice(19));
 const n=21,m=Array.from({length:n},()=>Array(n).fill(false)),fixed=Array.from({length:n},()=>Array(n).fill(false));
 const set=(x,y,v)=>{if(x>=0&&y>=0&&x<n&&y<n){m[y][x]=!!v;fixed[y][x]=true}};
 for(let i=0;i<n;i++){set(6,i,i%2===0);set(i,6,i%2===0)}
 for(const [cx,cy] of [[3,3],[17,3],[3,17]])for(let dy=-4;dy<=4;dy++)for(let dx=-4;dx<=4;dx++){const d=Math.max(Math.abs(dx),Math.abs(dy));set(cx+dx,cy+dy,d!==2&&d!==4)}
 const format=0x77c4,bit=i=>(format>>>i)&1;
 for(let i=0;i<=5;i++)set(8,i,bit(i));set(8,7,bit(6));set(8,8,bit(7));set(7,8,bit(8));for(let i=9;i<15;i++)set(14-i,8,bit(i));
 for(let i=0;i<8;i++)set(n-1-i,8,bit(i));for(let i=8;i<15;i++)set(8,n-15+i,bit(i));set(8,n-8,true);
 let k=0;
 for(let right=n-1;right>=1;right-=2){if(right===6)right=5;for(let v=0;v<n;v++){const y=((right+1)&2)===0?n-1-v:v;for(let j=0;j<2;j++){const x=right-j;if(fixed[y][x])continue;const b=(words[k>>>3]>>>(7-(k&7)))&1;m[y][x]=!!(b^((x+y)%2===0));k++}}}
 if(k!==208)throw Error('qr_matrix_integrity');return m;
}
function qr(code){const m=matrix(code);let d='';m.forEach((row,y)=>row.forEach((v,x)=>{if(v)d+='M'+(x+4)+' '+(y+4)+'h1v1h-1z'}));return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 29 29" shape-rendering="crispEdges" aria-label="QR '+esc(code)+'"><rect width="29" height="29" fill="white"/><path d="'+d+'" fill="black"/></svg>'}
function collect(assets,items=[]){
 if(!Array.isArray(assets))throw Error('asset_list_invalid');
 const titles=new Map(items.map(i=>[String(i.id),i.title||i.model||'تجهیز']));
 const rows=[],seen=new Set();let skipped=0,inactive=0;
 for(const a of assets){if(a.deleted_at)continue;const code=String(a.system_code??'').trim();if(!code){skipped++;continue}if(seen.has(code))throw Error('duplicate_asset_code');matrix(code);seen.add(code);if(a.active===false)inactive++;rows.push({code,name:String(a.item_title||titles.get(String(a.item_id))||'تجهیز'),serial:String(a.serial_number||'')})}
 return {rows,skipped,inactive};
}
const sheetCSS='@page{size:A4 portrait;margin:7mm}*{box-sizing:border-box}html,body{margin:0;padding:0;background:#fff;color:#111;font-family:Tahoma,Arial,sans-serif}.pb2194Sheet{width:194mm;display:grid;grid-template-columns:repeat(5,38mm);grid-auto-rows:23mm;gap:.5mm 1mm;align-content:start;margin:0 auto;break-after:page;page-break-after:always}.pb2194Sheet:last-child{break-after:auto;page-break-after:auto}.pb2194Label{width:38mm;height:23mm;display:grid;grid-template-columns:18mm minmax(0,1fr);align-items:center;gap:1mm;padding:1mm;border:.15mm dashed #aaa;break-inside:avoid;overflow:hidden;background:white;color:black}.pb2194Sticker{width:18mm;align-self:center;display:flex;flex-direction:column;align-items:center;text-align:center;min-width:0}.pb2194Sticker svg{display:block;width:15.5mm;height:15.5mm;flex:none}.pb2194Info{min-width:0;text-align:center;overflow:hidden;overflow-wrap:anywhere;line-height:1.15}.pb2194Sticker b{display:block;direction:ltr;font:700 7.5pt/1.05 Arial,sans-serif}.pb2194Info span{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:3;overflow:hidden;font-size:6.5pt;margin:1mm 0}.pb2194Sticker small{max-width:100%;line-height:1;display:block;direction:ltr;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:5.5pt}';
function pages(rows){let html='';for(let i=0;i<rows.length;i+=60){html+='<section class="pb2194Sheet">'+rows.slice(i,i+60).map(a=>'<article class="pb2194Label">'+'<div class="pb2194Sticker">'+qr(a.code)+'<b>'+esc(a.code)+'</b>'+(a.serial?'<small>'+esc(a.serial)+'</small>':'')+'</div><div class="pb2194Info"><span>'+esc(a.name)+'</span></div></article>').join('')+'</section>'}return html}
globalThis.pb2194AssetLabels={matrix,collect,pages,sheetCSS};
if(typeof document==='undefined')return;
const button=document.getElementById('pb2194AllAssetLabels');if(!button)return;
const fa=n=>Number(n).toLocaleString('fa-IR');
let busy=false,preview=null;
function close(){preview?.remove();preview=null;button.focus({preventScroll:true})}
button.addEventListener('click',async()=>{
 if(busy||preview)return;busy=true;button.disabled=true;const original=button.textContent;button.textContent='در حال دریافت تمام QRها…';
 try{
  const snapshot=typeof data!=='undefined'?data:null,shopId=String(snapshot?.shop?.id||'');
  if(!shopId||snapshot.staffMode)throw Error('no_shop');
  const response=await api('/api/rental/assets');
  if(String((typeof data!=='undefined'?data?.shop?.id:'')||'')!==shopId)throw Error('account_changed');
  const result=collect(response.assets,snapshot.items||[]);
  if(!result.rows.length){window.storeNotice?.('هیچ واحد دارای QR برای چاپ وجود ندارد.','چاپ QR');return}
  const doc='<!doctype html><html lang="fa" dir="ltr"><head><meta charset="utf-8"><title>QR تجهیزات</title><style>'+sheetCSS+'@media screen{body{padding:7mm;background:#eef2f6}.pb2194Sheet{background:#fff;margin:0 auto 7mm;padding:0;min-height:282mm;box-shadow:0 2px 8px #0002}}</style></head><body>'+pages(result.rows)+'</body></html>';
  const overlay=document.createElement('div');overlay.id='pb2194LabelPreview';overlay.setAttribute('role','dialog');overlay.setAttribute('aria-modal','true');
  overlay.innerHTML='<section><header><div><b>چاپ دسته‌جمعی QR تجهیزات</b><small>'+fa(result.rows.length)+' لیبل · '+fa(Math.ceil(result.rows.length/60))+' صفحه A4'+(result.skipped?' · '+fa(result.skipped)+' بدون کد':'')+(result.inactive?' · '+fa(result.inactive)+' واحد غیرفعال (قابل اسکن در تحویل نیست)':'')+'</small><small>کاغذ A4، مقیاس ۱۰۰٪، بدون سربرگ و پابرگ</small></div><button type="button" data-print disabled>چاپ / ذخیره PDF</button><button type="button" data-close>بستن</button></header><iframe title="پیش‌نمایش لیبل‌های A4"></iframe></section>';
  preview=overlay;const frame=overlay.querySelector('iframe'),print=overlay.querySelector('[data-print]');
  frame.addEventListener('load',()=>{if(preview===overlay)print.disabled=false},{once:true});
  frame.srcdoc=doc;overlay.querySelector('[data-close]').onclick=close;
  print.onclick=()=>{try{if(String(data?.shop?.id||'')!==shopId){close();throw Error('account_changed')}frame.contentWindow.focus();frame.contentWindow.print()}catch{window.storeNotice?.('چاپ باز نشد. دوباره تلاش کنید.','چاپ QR')}};
  document.body.append(overlay);overlay.querySelector('[data-close]').focus();
 }catch(e){window.storeNotice?.(e?.message==='duplicate_asset_code'?'کد تکراری در واحدهای فروشگاه وجود دارد؛ خروجی ناقص چاپ نشد.':e?.message==='unsupported_asset_code'?'یک کد خارج از قالب استاندارد وجود دارد؛ ابتدا کد را بررسی کنید.':'فهرست کامل QR دریافت نشد؛ دوباره تلاش کنید.','چاپ QR')}
 finally{busy=false;button.disabled=false;button.textContent=original}
});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&preview)close()});
})();
