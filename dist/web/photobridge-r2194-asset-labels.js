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
 const titles=new Map(items.map(i=>[String(i.id),String(i.model||i.item_label_name||'').trim()]));
 const rows=[],seen=new Set();let skipped=0,inactive=0;
 for(const a of assets){if(a.deleted_at)continue;const code=String(a.system_code??'').trim();if(!code){skipped++;continue}if(seen.has(code))throw Error('duplicate_asset_code');matrix(code);seen.add(code);if(a.active===false)inactive++;rows.push({code,name:String(a.item_label_name||titles.get(String(a.item_id))||'تجهیز').trim(),serial:String(a.serial_number||'')})}
 return {rows,skipped,inactive};
}
const sheetCSS='@page{size:A4 portrait;margin:7mm}*{box-sizing:border-box}html,body{margin:0;padding:0;background:#fff;color:#111;font-family:Tahoma,Arial,sans-serif}.pb2194Sheet{width:194mm;display:grid;grid-template-columns:repeat(5,38mm);grid-auto-rows:23mm;gap:.5mm 1mm;align-content:start;margin:0 auto;break-after:page;page-break-after:always}.pb2194Sheet:last-child{break-after:auto;page-break-after:auto}.pb2194Label{width:38mm;height:23mm;display:grid;grid-template-columns:18mm minmax(0,1fr);align-items:center;gap:1mm;padding:1mm;border:.15mm dashed #aaa;break-inside:avoid;overflow:hidden;background:white;color:black}.pb2194Sticker{width:18mm;align-self:center;display:flex;flex-direction:column;align-items:center;text-align:center;min-width:0}.pb2194Sticker svg{display:block;width:15.5mm;height:15.5mm;flex:none}.pb2194Info{min-width:0;text-align:center;overflow:hidden;overflow-wrap:anywhere;line-height:1.15}.pb2194Sticker b{display:block;direction:ltr;font:700 7.5pt/1.05 Arial,sans-serif}.pb2194Info span{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:3;overflow:hidden;font-size:6.5pt;margin:1mm 0}.pb2194Sticker small{max-width:100%;line-height:1;display:block;direction:ltr;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:5.5pt}';
function pages(rows){let html='';for(let i=0;i<rows.length;i+=60){html+='<section class="pb2194Sheet">'+rows.slice(i,i+60).map(a=>'<article class="pb2194Label">'+'<div class="pb2194Sticker">'+qr(a.code)+'<b>'+esc(a.code)+'</b>'+(a.serial?'<small>'+esc(a.serial)+'</small>':'')+'</div><div class="pb2194Info"><span>'+esc(a.name)+'</span></div></article>').join('')+'</section>'}return html}

/* Raster PDF: each complete label is a single lossless 1-bit image, including
   the text. PDF viewers cannot reflow, substitute fonts or reorder digits. */
const mm=72/25.4, labelH=23;
const labelWidth=mode=>mode==='roll'?30:38;
function layout(count,mode){
 if(!Number.isSafeInteger(count)||count<1)throw Error('empty_label_list');
 const roll=mode==='roll';
 if(!roll&&mode!=='a4')throw Error('unknown_label_format');
 const cols=roll?3:5, width=roll?100:210, gapX=1,gapY=.5, marginY=7,labelW=labelWidth(mode);
 // Standard PDF page length is bounded; continue on another roll page only
 // beyond 5 metres, without splitting any physical label.
 const rowsPerPage=roll?Math.floor((5000-2*marginY+gapY)/(labelH+gapY)):12;
 const perPage=cols*rowsPerPage,pages=[];
 for(let i=0;i<count;i+=perPage){
  const n=Math.min(perPage,count-i),rows=Math.ceil(n/cols);
  const height=roll?2*marginY+rows*labelH+(rows-1)*gapY:297;
  const left=(width-cols*labelW-(cols-1)*gapX)/2;
  pages.push({width,height,labelW,labelH,labels:Array.from({length:n},(_,j)=>({index:i+j,x:left+(j%cols)*(labelW+gapX),y:marginY+Math.floor(j/cols)*(labelH+gapY)}))});
 }
 return pages;
}
function fitText(ctx,text,x,y,max,size,min,dir,weight=400){
 ctx.direction=dir;ctx.textAlign='center';ctx.textBaseline='middle';
 for(let n=size;n>=min;n--){ctx.font=weight+' '+n+'px Tahoma,Arial,sans-serif';if(ctx.measureText(text).width<=max)break}
 ctx.fillText(text,x,y,max);
}
function nameLines(ctx,text,max){
 const words=String(text||'تجهیز').trim().split(/\s+/);
 const lines=[];let line='';
 for(const word of words){
  const next=line?line+' '+word:word;
  if(line&&ctx.measureText(next).width>max){lines.push(line);line=word}else line=next;
 }
 if(line)lines.push(line);
 // Never discard the name; compress the remaining words into the second line.
 return lines.length>2?[lines[0],lines.slice(1).join(' ')]:lines;
}
function rasterLabel(row,mode='a4',doc=document){
 const c=doc.createElement('canvas'),px=600/25.4,w=labelWidth(mode);
 c.width=Math.round(w*px);c.height=Math.round(labelH*px);
 const ctx=c.getContext('2d',{willReadFrequently:true});if(!ctx)throw Error('canvas_unavailable');
 ctx.fillStyle='#fff';ctx.fillRect(0,0,c.width,c.height);ctx.fillStyle='#000';
 // Keep the existing QR module size (12 pixels at 600 dpi) and its full
 // four-module quiet zone; only the surrounding text layout is compacted.
 const m=matrix(row.code),unit=Math.floor(15.5*px/29),qrSize=unit*29;
 const cx=c.width/2,left=Math.round(cx-qrSize/2),top=Math.round(.3*px);
 for(let y=0;y<21;y++)for(let x=0;x<21;x++)if(m[y][x])ctx.fillRect(left+(x+4)*unit,top+(y+4)*unit,unit,unit);
 const bottom=top+qrSize;
 fitText(ctx,row.code,cx,bottom+1.15*px,qrSize,Math.round(2.2*px),Math.round(1.45*px),'ltr',700);
 if(row.serial)fitText(ctx,row.serial,cx,bottom+3.1*px,qrSize,Math.round(1.75*px),Math.round(1.15*px),'ltr');
 const max=(w-2)*px;
 ctx.font='400 '+Math.round(1.65*px)+'px Tahoma,Arial,sans-serif';
 const lines=nameLines(ctx,row.name,max);
 lines.forEach((v,i)=>fitText(ctx,v,cx,bottom+(lines.length===1?6.0:5.1+i*1.65)*px,max,Math.round(1.65*px),Math.round(1.25*px),'inherit'));
 const rgba=ctx.getImageData(0,0,c.width,c.height).data,stride=Math.ceil(c.width/8),bits=new Uint8Array(stride*c.height).fill(255);
 for(let y=0;y<c.height;y++)for(let x=0;x<c.width;x++)if(rgba[(y*c.width+x)*4]<128)bits[y*stride+(x>>3)]&=~(128>>(x&7));
 return {width:c.width,height:c.height,bits};
}
// PDF RunLengthDecode, followed by ASCII hex so byte offsets are deterministic.
function encoded(bits){
 const out=[];let i=0;
 while(i<bits.length){
  let n=1;while(n<128&&i+n<bits.length&&bits[i+n]===bits[i])n++;
  if(n>=3){out.push(257-n,bits[i]);i+=n;continue}
  const a=i;i+=n;
  while(i<bits.length&&i-a<128){let k=1;while(k<3&&i+k<bits.length&&bits[i+k]===bits[i])k++;if(k>=3)break;i++}
  out.push(i-a-1);for(let j=a;j<i;j++)out.push(bits[j]);
 }
 out.push(128);return out.map(b=>b.toString(16).padStart(2,'0')).join('')+'>';
}
function makePDF(rows,mode,raster=rasterLabel){
 const plan=layout(rows.length,mode), objects=[null,null], pageIds=[];
 const add=s=>{objects.push(s);return objects.length};
 const num=n=>(n*mm).toFixed(5);
 const stream=(dict,bytes)=>'<< '+dict+' /Length '+bytes.length+' >>\nstream\n'+bytes+'\nendstream';
 for(const page of plan){
  const resources=[],ops=[];
  for(const a of page.labels){
   const image=raster(rows[a.index],mode);
   const id=add(stream('/Type /XObject /Subtype /Image /Width '+image.width+' /Height '+image.height+' /ColorSpace /DeviceGray /BitsPerComponent 1 /Interpolate false /Filter [/ASCIIHexDecode /RunLengthDecode]',encoded(image.bits)));
   const key='Im'+a.index;resources.push('/'+key+' '+id+' 0 R');
   ops.push('q '+num(page.labelW)+' 0 0 '+num(page.labelH)+' '+num(a.x)+' '+num(page.height-a.y-page.labelH)+' cm /'+key+' Do Q');
  }
  const contents=add(stream('',ops.join('\n')));
  pageIds.push(add('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 '+num(page.width)+' '+num(page.height)+'] /Resources << /XObject << '+resources.join(' ')+' >> >> /Contents '+contents+' 0 R >>'));
 }
 objects[0]='<< /Type /Catalog /Pages 2 0 R >>';
 objects[1]='<< /Type /Pages /Count '+pageIds.length+' /Kids ['+pageIds.map(id=>id+' 0 R').join(' ')+'] >>';
 let pdf='%PDF-1.4\n', offsets=[0];
 objects.forEach((obj,i)=>{offsets.push(pdf.length);pdf+=(i+1)+' 0 obj\n'+obj+'\nendobj\n'});
 const xref=pdf.length;
 return pdf+'xref\n0 '+offsets.length+'\n0000000000 65535 f \n'+offsets.slice(1).map(o=>String(o).padStart(10,'0')+' 00000 n \n').join('')+'trailer\n<< /Size '+offsets.length+' /Root 1 0 R >>\nstartxref\n'+xref+'\n%%EOF\n';
}
globalThis.pb2194AssetLabels={matrix,collect,pages,sheetCSS,layout,makePDF,encoded,rasterLabel};
if(typeof document==='undefined')return;
const button=document.getElementById('pb2194AllAssetLabels'),roll=document.getElementById('pb2194RollAssetLabels');
if(!button||!roll)return;
let busy=false;
async function download(mode,clicked){
 if(busy)return;busy=true;button.disabled=roll.disabled=true;
 const original=clicked.textContent;clicked.textContent='در حال ساخت PDF…';
 try{
  const snapshot=typeof data!=='undefined'?data:null,shopId=String(snapshot?.shop?.id||'');
  if(!shopId||snapshot.staffMode)throw Error('no_shop');
  const response=await api('/api/rental/assets');
  if(String((typeof data!=='undefined'?data?.shop?.id:'')||'')!==shopId)throw Error('account_changed');
  const result=collect(response.assets,snapshot.items||[]);
  if(!result.rows.length){window.storeNotice?.('هیچ واحد دارای QR برای چاپ وجود ندارد.','چاپ QR');return}
  if(result.skipped)window.storeNotice?.(result.skipped+' واحد بدون کد QR در فایل قرار نگرفت.','چاپ QR');
  if(document.fonts?.ready)await document.fonts.ready;
  if(String(data?.shop?.id||'')!==shopId)throw Error('account_changed');
  const pdf=makePDF(result.rows,mode);
  const url=URL.createObjectURL(new Blob([pdf],{type:'application/pdf'}));
  const link=document.createElement('a');link.href=url;link.download='PhotoBridge-QR-'+(mode==='roll'?'Roll-100mm':'A4')+'.pdf';
  document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
 }catch(e){window.storeNotice?.(e?.message==='duplicate_asset_code'?'کد تکراری در واحدهای فروشگاه وجود دارد؛ خروجی ناقص چاپ نشد.':e?.message==='unsupported_asset_code'?'یک کد خارج از قالب استاندارد وجود دارد؛ ابتدا کد را بررسی کنید.':'ساخت فایل کامل QR انجام نشد؛ دوباره تلاش کنید.','چاپ QR')}
 finally{busy=false;button.disabled=roll.disabled=false;clicked.textContent=original}
}
button.addEventListener('click',()=>download('a4',button));
roll.addEventListener('click',()=>download('roll',roll));
})();
