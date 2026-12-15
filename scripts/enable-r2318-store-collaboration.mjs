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
if(process.argv[1]?.endsWith('enable-r2318-store-collaboration.mjs')){
 const file='dist/api/equipment-rental-book.html';
 const html=patchStoreCollaboration(fs.readFileSync(file,'utf8'),fs.readFileSync('dist/web/photobridge-v904r99-lab-chooser.js','utf8'));
 for(const match of html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/g))if(match[1].trim())new Function(match[1]);
 const bytes=Buffer.from(html);fs.writeFileSync(file,bytes);
 if(fs.existsSync(file+'.gz'))fs.writeFileSync(file+'.gz',zlib.gzipSync(bytes));
 if(fs.existsSync(file+'.br'))fs.writeFileSync(file+'.br',zlib.brotliCompressSync(bytes));
 console.log('[R2318] Store collaboration feedback matches the photographer lab toast');
}
