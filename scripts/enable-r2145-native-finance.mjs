// R2145: installed Lab financial forms; no server or ledger mutations.
import fs from 'node:fs';
import crypto from 'node:crypto';
import zlib from 'node:zlib';
import {execFileSync} from 'node:child_process';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const {patchNativeFinance,patchManual,pb2145CacheUrl}=require('./r2145-native-finance.cjs');
const root='dist/web/lab-desktop-ui',asset='assets/index-UIRefine-v655-r84.js',manual='photobridge-r1176-lab-finance.js';
const read=p=>fs.readFileSync(root+'/'+p,'utf8'),write=(p,s)=>fs.writeFileSync(root+'/'+p,s);
write(asset,patchNativeFinance(read(asset)));
write(manual,patchManual(read(manual)));
let html=read('index.html');
const style='<style id="pb2145FinanceStyle">html body dialog.pb2145FinanceDialog[open]{display:block!important;position:fixed;inset:0;margin:auto;max-height:calc(100vh - 32px);width:min(650px,calc(100vw - 32px));overflow:auto}html body dialog.pb2145FinanceDialog:not([open]){display:none!important}html body dialog.pb2145FinanceDialog::backdrop{backdrop-filter:none!important;background:#142d4d70}html body dialog.pb2145FinanceDialog :is(input,textarea){pointer-events:auto!important;user-select:text!important;-webkit-user-select:text!important;-webkit-app-region:no-drag!important}html body dialog.pb2145FinanceDialog .pbSelectMenuPortal{position:fixed!important}.pb2145FinanceFeedback{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:12px;margin:10px;border:1px solid #d6e3f1;border-radius:10px;background:#fff;color:#243650;direction:rtl;font:13px/1.7 Vazirmatn,Tahoma,sans-serif}.pb2145FinanceFeedback button{border:0;background:transparent;cursor:pointer;font-size:18px}body>.pb2145FinanceFeedback{position:fixed;top:20px;left:50%;transform:translateX(-50%);z-index:2147483647;width:min(460px,calc(100vw - 40px));box-shadow:0 6px 24px #17203322}dialog .pb2145FinanceFeedback{position:sticky;bottom:0;z-index:3}</style>';
if(!html.includes('id="pb2145FinanceStyle"'))html=html.replace('</head>',style+'</head>');
const repairStyle="<style id=\"pb2148FinanceStyle\">html body dialog.modal.card.pb1970ModelDialog.pb2145FinanceDialog[open]{box-sizing:border-box!important;display:flex!important;flex-direction:column!important;height:auto!important;min-height:0!important;max-height:calc(100vh - 40px)!important;width:min(650px,calc(100vw - 40px))!important;max-width:calc(100vw - 40px)!important;overflow:hidden!important;padding:0!important;transform:none!important;inset:0!important;margin:auto!important}\nhtml body dialog.pb2145FinanceDialog[open]>.modalHead{flex:0 0 auto!important;min-height:0!important}\nhtml body dialog.pb2145FinanceDialog[open]>.modalContent{flex:0 1 auto!important;min-height:0!important;height:auto!important;max-height:none!important;overflow-y:auto!important;overflow-x:hidden!important;scrollbar-gutter:auto!important;box-sizing:border-box!important}\nhtml body dialog.pb2145FinanceDialog .financeFormGrid{min-height:0!important;max-height:none!important;height:auto!important;overflow:visible!important}\nhtml body #root#root .financeWorkspace select.pb2148NativeSelect,html body dialog.pb2145FinanceDialog select.pb2148NativeSelect{display:block!important;box-sizing:border-box!important;appearance:auto!important;-webkit-appearance:menulist!important;width:100%!important;min-width:0!important;max-width:100%!important;height:34px!important;min-height:34px!important;max-height:34px!important;padding:0 8px!important;margin:0!important;border:1px solid #d3def2!important;border-radius:8px!important;background:#fff!important;color:#243650!important;cursor:pointer!important;pointer-events:auto!important;font:12px Vazirmatn,Tahoma,sans-serif!important;overflow:visible!important;-webkit-app-region:no-drag!important}\nhtml body dialog.pb2145FinanceDialog select.pb2148NativeSelect{height:36px!important;min-height:36px!important;max-height:36px!important}\nhtml body .pb2148NativeSelect option{color:#243650;background:#fff}\nhtml body .financeWorkspace .pb2148ReceiptPager{display:flex;justify-content:center;align-items:center;gap:12px;padding:8px 0}\nhtml body .financeWorkspace .pb2148ReceiptPager button{min-width:72px;min-height:30px}\n</style>";
if(!html.includes('id="pb2148FinanceStyle"'))html=html.replace('</head>',repairStyle+'</head>');
html=html.replace(/index-UIRefine-v655-r84\.js\?[^"'\s>]*/g,pb2145CacheUrl);
if(!html.includes('nativeFinanceForms=r2145'))throw Error('[R2145] native cache token missing');
html=html.replace(/(photobridge-r1176-lab-finance\.js)(?:\?[^"'\s>]*)?/g,'$1?v=r2145&repair=r2148');
write('index.html',html);
const manifest=JSON.parse(read('manifest.json'));
const sha=p=>crypto.createHash('sha256').update(fs.readFileSync(root+'/'+p)).digest('hex');
for(const name of [asset,manual,'index.html']){
 const file=root+'/'+name,bytes=fs.readFileSync(file);
 for(const [ext,encode] of [['.br',zlib.brotliCompressSync],['.gz',zlib.gzipSync]])if(fs.existsSync(file+ext))fs.writeFileSync(file+ext,encode(bytes));
 for(const suffix of ['','.br','.gz']){
  const n=name+suffix,row=manifest.files.find(x=>x.name===n);
  if(row)row.sha256=sha(n);else if(!suffix)throw Error('[R2145] native manifest missing '+n);
 }
 if(name.endsWith('.js'))execFileSync(process.execPath,['--check',file],{stdio:'inherit'});
}
manifest.build=crypto.createHash('sha256').update(JSON.stringify(manifest.files)).digest('hex');
manifest.generatedAt=new Date().toISOString();
write('manifest.json',JSON.stringify(manifest));
console.log('[R2148] native invoice reconciliation, real financial dropdown, compact dialogs, bounded receipt pages and asset integrity');
