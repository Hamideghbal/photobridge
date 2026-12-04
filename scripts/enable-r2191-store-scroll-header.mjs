// R2191: restore the real page scrollbar; remove only Windows camera header tint.
import fs from 'node:fs';
import {gzipSync,brotliCompressSync} from 'node:zlib';
import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
const portal='dist/api/equipment-rental-portal.html';
const marker='pbR2191StoreScrollNativeHeader';
export const css=`
/* Page scrollbar, not horizontal header scrollers or modal scrollers. */
@media(min-width:851px){
 html,html body.rentalAppReady{scrollbar-width:auto!important;scrollbar-color:#98a2b3 #f2f4f7!important;scrollbar-gutter:auto!important}
 html::-webkit-scrollbar,html body.rentalAppReady::-webkit-scrollbar{display:block!important;width:11px!important;height:0!important}
 html::-webkit-scrollbar-track,html body.rentalAppReady::-webkit-scrollbar-track{background:#f2f4f7!important}
 html::-webkit-scrollbar-thumb,html body.rentalAppReady::-webkit-scrollbar-thumb{background:#98a2b3!important;border:2px solid #f2f4f7!important;border-radius:8px!important}
}
/* R1830 marker is set only by the Store native overlay, never by web. */
html body.rentalAppReady.pb1830CameraDesktop::before{content:none!important;display:none!important;background:none!important;box-shadow:none!important}
html body.rentalAppReady.pb1830CameraDesktop .top,
html body.rentalAppReady.pb1830CameraDesktop #rentalDesktopPrimaryNav,
html body.rentalAppReady.pb1830CameraDesktop #rentalHeaderFilterHost{box-shadow:none!important}
`;
export function patch(s){const tag='<style id="'+marker+'">'+css+'</style>';if(s.includes('id="'+marker+'"'))return s;const end=s.lastIndexOf('</body>');assert.ok(end>=0,'Store portal missing body');return s.slice(0,end)+tag+s.slice(end)}
export function run(){const old=fs.readFileSync(portal,'utf8'),next=patch(old);assert.equal(patch(next),next);const b=Buffer.from(next);fs.writeFileSync(portal,b);if(fs.existsSync(portal+'.gz'))fs.writeFileSync(portal+'.gz',gzipSync(b));if(fs.existsSync(portal+'.br'))fs.writeFileSync(portal+'.br',brotliCompressSync(b));execFileSync(process.execPath,['scripts/prepare-store-desktop-ui.mjs'],{stdio:'inherit'});const dir='dist/web/desktop-ui/',m=JSON.parse(fs.readFileSync(dir+'manifest.json','utf8')),f=m.files.find(x=>x.name==='equipment-rental-portal.html');assert.equal(fs.readFileSync(dir+f.name,'utf8'),next);assert.equal(f.sha256,crypto.createHash('sha256').update(b).digest('hex'));console.log('[R2191] Store scrollbar and native header correction included in final web and Windows manifest');}
