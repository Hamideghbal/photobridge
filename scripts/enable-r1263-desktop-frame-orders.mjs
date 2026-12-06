import fs from 'node:fs';
import path from 'node:path';
const root=path.resolve('apps/store-desktop'),hostFile=path.join(root,'host.cjs');
if(!fs.existsSync(hostFile))throw Error('Restore native Windows source archive first');
let source=fs.readFileSync(hostFile,'utf8');
const anchor="const http=require('node:http'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');";
const boot="const {Store}=require('./store.cjs');require('./offline-frame-orders.cjs').install(Store);";
if(!source.includes(boot)){if(!source.includes(anchor))throw Error('Unsupported archived Windows host source');source=source.replace(anchor,anchor+'\n'+boot)}
const block="if(url.pathname==='/desktop/status'){";
const extra="if(url.pathname==='/desktop/frame-manual-status'&&req.method==='GET'){const snap=store.snapshot(),shop=snap?.entities?.shop?.[0]||snap?.meta?.shop,frame=['frame','chassis','frame_chassis'].includes(String(shop?.business_category||''));return json(res,200,{supported:true,signedIn:!!store.get('auth'),shopId:store.get('shopId'),enabled:frame&&shop?.sale_enabled!==false});}\n  ";
if(!source.includes("url.pathname==='/desktop/frame-manual-status'")){if(!source.includes(block))throw Error('Native status route not found');source=source.replace(block,extra+block)}
// Guard the native host before local mutation, outbox reconciliation or upload.
const guardImport="const subscriptionGuard=require('./subscription-guard.cjs');";
const beforePrint="  if(url.pathname==='/desktop/print-commitment'&&req.method==='POST'){";
const guard=`  if(store.get('auth')&&subscriptionGuard.protectedWrite(req.method,url.pathname)){
   const snapshot=store.snapshot(),shop=snapshot?.entities?.shop?.[0]||snapshot?.meta?.shop;
   const now=Math.max(Date.now(),Date.parse(snapshot?.serverTime)||0);
   const blocked=subscriptionGuard.blocked(shop,snapshot?.meta?.subscription,now);
   if(blocked)return json(res,423,blocked);
  }
`;
if(!source.includes(guardImport)){
 if(!source.includes(boot)||source.split(beforePrint).length!==2)throw Error('Native Store subscription guard anchor missing');
 source=source.replace(boot,boot+'\n'+guardImport).replace(beforePrint,guard+beforePrint);
}
const statusPayload="{...state,uiBuild:";
const statusWithVersion="{...state,appVersion:require('./package.json').version,uiBuild:";
if(!source.includes(statusWithVersion)){
 if(source.split(statusPayload).length!==2)throw Error('Native Store status payload anchor missing');
 source=source.replace(statusPayload,statusWithVersion);
}
fs.writeFileSync(hostFile,source);
console.log('Native store: offline frame order support enabled in restored sources');
