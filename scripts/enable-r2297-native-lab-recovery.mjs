import {photographerNoticePatch} from './r2313-photographer-notices.mjs';
// R2297: update only recovery in the frozen Lab UI and final fingerprinted web asset.
import {patchLabDelete} from './r2313-lab-delete.mjs';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {gzipSync,brotliCompressSync} from 'node:zlib';
import {execFileSync} from 'node:child_process';
const web='dist/web',native=web+'/lab-desktop-ui',bundle='assets/index-UIRefine-v655-r84.js';
const sha=b=>createHash('sha256').update(b).digest('hex');
const read=p=>fs.readFileSync(p,'utf8');
function write(p,s){const b=Buffer.from(s);fs.writeFileSync(p,b);if(fs.existsSync(p+'.gz'))fs.writeFileSync(p+'.gz',gzipSync(b));if(fs.existsSync(p+'.br'))fs.writeFileSync(p+'.br',brotliCompressSync(b))}
function one(s,a,b){if(s.split(a).length!==2)throw Error('R2297 anchor '+a.slice(0,100));return s.replace(a,()=>b)}
function patch(s){
 if(!s.includes('F=t==="admin"?"admin":"account",M=async'))s=one(s,'F=t==="photographer"?"photographer":t,M=async','F=t==="admin"?"admin":"account",M=async');
 if(!s.includes('typeof v.challengeId!=="string"'))s=one(s,'p(v.challengeId),r("code")','(typeof v.challengeId!=="string"||!v.challengeId)?w("پاسخ معتبر بازیابی از سرور دریافت نشد؛ دوباره تلاش کنید."): (p(v.challengeId),r("code"))');
 if(!s.includes('typeof v.resetToken!=="string"'))s=one(s,'h(v.resetToken),r("password")','(typeof v.resetToken!=="string"||!v.resetToken)?w("تأیید کد از سرور دریافت نشد؛ دوباره تلاش کنید."): (h(v.resetToken),r("password"))');
 return s;
}
write(native+'/'+bundle,patchLabDelete(patch(read(native+'/'+bundle))));
write(web+'/'+bundle,patchLabDelete(read(web+'/'+bundle)));
let html=read(native+'/index.html');
const links=[...html.matchAll(/assets\/index-UIRefine-v655-r84\.js(?:\?[^"'\s>]+)?/g)];
if(links.length!==1)throw Error('R2297 native bundle references '+links.length);
if(!links[0][0].includes('nativeRecovery=r2297&rates=r2299&invite=r2301'))html=one(html,links[0][0],links[0][0]+(links[0][0].includes('?')?'&':'?')+'nativeRecovery=r2297&rates=r2299&invite=r2301&delete=r2313');
write(native+'/index.html',html);
const mp=native+'/manifest.json',manifest=JSON.parse(read(mp));
if(manifest.channel!=='lab')throw Error('R2297 invalid Lab manifest');
for(const name of [bundle,'index.html']){const entry=manifest.files.find(f=>f.name===name);if(!entry||entry.url!=='/lab-desktop-ui/'+name)throw Error('R2297 missing '+name);entry.sha256=sha(fs.readFileSync(native+'/'+name))}
manifest.build=sha(JSON.stringify(manifest.files));manifest.generatedAt=new Date().toISOString();write(mp,JSON.stringify(manifest));
const sf='dist/api/server.js',server=photographerNoticePatch(read(sf));
// The normal invoice view may reconcile discounts. Background reads must never change them.
const invoiceStart=server.indexOf("if (req.method === 'GET' && url.pathname === '/api/customer/invoices')")
const invoiceEnd=server.indexOf("if (req.method === 'GET' && url.pathname === '/api/customer/accounting-export/history')",invoiceStart)
if(invoiceStart<0||invoiceEnd<invoiceStart)throw Error('R2313 invoice route')
const invoice=one(server.slice(invoiceStart,invoiceEnd),"await c.query('BEGIN');\n                await reconcileCustomerDiscounts(c, labId, a.userId);",`const readingOfflineCopy=url.searchParams.get('_offlineCopy')==='1';
                await c.query(readingOfflineCopy?'BEGIN READ ONLY':'BEGIN');
                if(!readingOfflineCopy)await reconcileCustomerDiscounts(c, labId, a.userId);`)
const patchedServer=one(server.slice(0,invoiceStart)+invoice+server.slice(invoiceEnd),'req.PB1852labId=labId;',"req.PB1852labId=labId;res.setHeader('X-PhotoBridge-Lab',String(labId));")
const m=[...server.matchAll(/raw\.replaceAll\('\/assets\/index-UIRefine-v655-r84\.js\?', '\/(assets\/index-UIRefine-v655-r84\.lab-[0-9a-f]{16}\.js)\?'\)/g)];
if(m.length!==1)throw Error('R2297 browser fingerprint anchor '+m.length);
const bytes=fs.readFileSync(web+'/'+bundle),current=bundle.replace(/\.js$/,'.lab-'+sha(bytes).slice(0,16)+'.js');
write(web+'/'+current,bytes);
for(const [suffix,compress] of [['.gz',gzipSync],['.br',brotliCompressSync]])if(fs.existsSync(web+'/'+bundle+suffix))fs.writeFileSync(web+'/'+current+suffix,compress(bytes));
write(sf,one(patchedServer,m[0][0],m[0][0].replace(m[0][1],current)));
for(const file of [native+'/'+bundle,web+'/'+current,sf])execFileSync(process.execPath,['--check',file],{stdio:'inherit'});
for(const s of [read(native+'/'+bundle),read(web+'/'+current)])for(const token of ['F=t==="admin"?"admin":"account",M=async','typeof v.challengeId!=="string"','typeof v.resetToken!=="string"'])if(!s.includes(token))throw Error('R2297 recovery contract '+token);
console.log('[R2297] final Lab web and Windows recovery assets verified');
