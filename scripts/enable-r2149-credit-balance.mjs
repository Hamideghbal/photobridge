// R2149: final Lab credit balance and content-sized native dialogs, before final encoding.
import fs from 'node:fs';
import {createRequire} from 'node:module';
import {execFileSync} from 'node:child_process';
const require=createRequire(import.meta.url),{pb2149Server,pb2149Ui}=require('./r2149-credit-balance.cjs');
const read=p=>fs.readFileSync(p,'utf8'),write=(p,s)=>fs.writeFileSync(p,s);
const server='dist/api/server.js';
write(server,pb2149Server(read(server)));
execFileSync(process.execPath,['--check',server],{stdio:'inherit'});
const commonCss='<style id="pb2149CreditStyle">.financeWorkspace .pb2149Creditor{color:#14734b!important}.pb2149PaymentHint{display:block;color:#526174;font-size:11px;line-height:1.55;margin:5px 0 0}</style>';
const nativeCss='<style id="pb2149ModalSizing">\
html body dialog.modal.card.pb1970ModelDialog.pb2145FinanceDialog[open]{display:flex!important;flex-direction:column!important;box-sizing:border-box!important;position:fixed!important;inset:0!important;margin:auto!important;height:fit-content!important;block-size:fit-content!important;min-height:0!important;min-block-size:0!important;max-height:calc(100vh - 40px)!important;max-block-size:calc(100vh - 40px)!important;overflow:hidden!important;padding:0!important;align-content:start!important;justify-content:flex-start!important}\
html body dialog.modal.card.pb1970ModelDialog.pb2145FinanceDialog[open]>.modalHead{flex:0 0 auto!important;min-height:0!important;height:auto!important;margin:0!important}\
html body dialog.modal.card.pb1970ModelDialog.pb2145FinanceDialog[open]>.modalContent{display:block!important;box-sizing:border-box!important;flex:0 1 auto!important;min-height:0!important;min-block-size:0!important;height:auto!important;block-size:auto!important;max-height:none!important;max-block-size:none!important;overflow-y:auto!important;overflow-x:hidden!important;scrollbar-gutter:auto!important;scrollbar-width:thin;padding:12px 16px!important;margin:0!important}\
html body dialog.modal.card.pb1970ModelDialog.pb2145FinanceDialog[open] .financeFormGrid{height:auto!important;min-height:0!important;max-height:none!important;overflow:visible!important;margin-bottom:0!important;align-content:start!important}\
html body dialog.modal.card.pb1970ModelDialog.pb2145FinanceDialog[open] .modalActions{position:static!important;height:auto!important;min-height:0!important;margin:10px 0 0!important;padding:0!important;flex:0 0 auto!important}\
html body dialog.pb2145FinanceDialog[open]>.modalContent::-webkit-scrollbar{width:7px}\
html body dialog.pb2145FinanceDialog[open]>.modalContent::-webkit-scrollbar-thumb{background:#c0ccda;border-radius:8px}\
html body dialog.pb2145FinanceDialog[open]>.modalContent::-webkit-scrollbar-track{background:transparent}\
</style>';
for(const root of ['dist/web','dist/web/lab-desktop-ui']){
 const asset=root+'/assets/index-UIRefine-v655-r84.js',htmlPath=root+'/index.html';
 write(asset,pb2149Ui(read(asset)));execFileSync(process.execPath,['--check',asset],{stdio:'inherit'});
 let html=read(htmlPath);
 if(!html.includes('id="pb2149CreditStyle"'))html=html.replace('</head>',commonCss+(root.endsWith('/lab-desktop-ui')?nativeCss:'')+'</head>');
 html=html.replace(/index-UIRefine-v655-r84\.js\?[^"'\s>]*/g,url=>url.includes('&creditBalance=r2149')?url:url.replace(/(\?|&)(?=coverColors=180)/, '$1creditBalance=r2149&'));
 if(!html.includes('creditBalance=r2149')){
  html=html.replace(/index-UIRefine-v655-r84\.js\?[^"'\s>]*/g,url=>url.replace('?', '?creditBalance=r2149&'));
 }
 if(!html.includes('creditBalance=r2149'))throw Error('[R2149] cache token missing '+root);
 write(htmlPath,html);
}
console.log('[R2149] confirmed Lab credit balance and content-sized native finance dialogs');
