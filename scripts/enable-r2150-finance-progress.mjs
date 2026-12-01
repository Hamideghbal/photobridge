import fs from 'node:fs';
import crypto from 'node:crypto';
import zlib from 'node:zlib';
import {createRequire} from 'node:module';
import {execFileSync} from 'node:child_process';
const require=createRequire(import.meta.url),{patch2150Manual,patch2150Ui}=require('./r2150-finance-progress.cjs');
const style='<style id="pb2150FinanceStatusStyle">\
html body dialog.pb2150FinanceStatus[open]{display:block!important;position:fixed!important;inset:0!important;margin:auto!important;box-sizing:border-box!important;width:min(380px,calc(100vw - 32px))!important;max-width:calc(100vw - 32px)!important;height:fit-content!important;min-height:0!important;max-height:calc(100vh - 32px)!important;border:0!important;padding:0!important;overflow:auto!important;background:#fff!important;border-radius:16px!important;color:#26364b!important;box-shadow:0 12px 50px #12203340!important;transform:none!important}\
html body dialog.pb2150FinanceStatus:not([open]){display:none!important}\
html body dialog.pb2150FinanceStatus::backdrop{background:#142d4d55!important;backdrop-filter:none!important}\
.pb2150FinanceStatusBox{box-sizing:border-box;display:flex;flex-direction:column;align-items:center;text-align:center;gap:12px;padding:24px 18px;font:13px/1.8 Vazirmatn,Tahoma,sans-serif}\
.pb2150FinanceStatusBox h3{margin:0;font:800 16px/1.5 Vazirmatn,Tahoma,sans-serif}.pb2150FinanceStatusBox p{margin:0;color:#526174}\
.pb2150FinanceStatusIcon{display:grid;place-items:center;box-sizing:border-box;width:36px;height:36px;border-radius:50%;font-size:23px;font-weight:800;color:#315ecb;background:#eef3ff}\
.pb2150FinanceStatus[data-state=pending] .pb2150FinanceStatusIcon{background:transparent;border:3px solid #dce5f6;border-top-color:#315ecb;animation:pb2150Spin .9s linear infinite}\
.pb2150FinanceStatus[data-state=confirmed] .pb2150FinanceStatusIcon{background:#e8f7ef;color:#187449}\
.pb2150FinanceStatus[data-state=unknown] .pb2150FinanceStatusIcon,.pb2150FinanceStatus[data-state=rejected] .pb2150FinanceStatusIcon{background:#fff3dc;color:#92580b}\
.pb2150FinanceStatusBox button{min-width:100px;min-height:34px;border:1px solid #d3def2;border-radius:8px;background:#fff;color:#315ecb;font:800 12px Vazirmatn,Tahoma,sans-serif;cursor:pointer}\
.pb2150FinanceStatusBox button[hidden]{display:none!important}\
@keyframes pb2150Spin{to{transform:rotate(360deg)}}@media(prefers-reduced-motion:reduce){.pb2150FinanceStatusIcon{animation:none!important}}\
</style>';
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
for(const root of ['dist/web','dist/web/lab-desktop-ui']){
 const asset='assets/index-UIRefine-v655-r84.js',manual='photobridge-r1176-lab-finance.js';
 const read=n=>fs.readFileSync(root+'/'+n,'utf8'),write=(n,s)=>fs.writeFileSync(root+'/'+n,s);
 write(asset,patch2150Ui(read(asset)));write(manual,patch2150Manual(read(manual)));
 let html=read('index.html');
 if(!html.includes('id="pb2150FinanceStatusStyle"'))html=html.replace('</head>',style+'</head>');
 html=html.replace(/photobridge-r1176-lab-finance\.js\?[^"'\s>]*/g,url=>url.includes('&writeProgress=r2150')?url:url+'&writeProgress=r2150');
 html=html.replace(/index-UIRefine-v655-r84\.js\?[^"'\s>]*/g,url=>url.includes('&writeProgress=r2150')?url:url.replace(/(\?[^&]+)(?=&|$)/,'$1&writeProgress=r2150'));
 if((html.match(/writeProgress=r2150/g)||[]).length<2)throw Error('[R2150] cache keys missing '+root);
 write('index.html',html);
 const changed=[];
 for(const n of [asset,manual,'index.html']){
  const file=root+'/'+n,bytes=fs.readFileSync(file);changed.push(n);
  for(const [suffix,encode] of [['.br',zlib.brotliCompressSync],['.gz',zlib.gzipSync]])if(fs.existsSync(file+suffix)){fs.writeFileSync(file+suffix,encode(bytes));changed.push(n+suffix)}
  if(n.endsWith('.js'))execFileSync(process.execPath,['--check',file],{stdio:'inherit'});
 }
 if(root.endsWith('/lab-desktop-ui')){
  const manifest=JSON.parse(read('manifest.json'));
  for(const n of changed){const row=manifest.files.find(x=>x.name===n);if(row)row.sha256=sha(fs.readFileSync(root+'/'+n));else if(!/\.(br|gz)$/.test(n))throw Error('[R2150] missing manifest row '+n)}
  manifest.build=sha(Buffer.from(JSON.stringify(manifest.files)));manifest.generatedAt=new Date().toISOString();write('manifest.json',JSON.stringify(manifest));
 }
}
console.log('[R2150] in-app finance write progress and result, web/native asset integrity');
