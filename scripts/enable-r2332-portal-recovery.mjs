import fs from 'node:fs';
import {gzipSync,brotliCompressSync} from 'node:zlib';
import recovery from '../apps/photographer-desktop/portal-recovery.cjs';
export function patchNav(s){
 if(s.includes('/* R2332 chooser entry */'))return s;
 const anchor="  if(key==='store'){";
 // Patch the explicit main-tab navigation, not another Store-specific branch.
 const start=s.indexOf('function navigate(key)');const at=s.indexOf(anchor,start);
 if(start<0||at<0)throw Error('R2332 navigate anchor missing');
 const end=s.indexOf('\n   return;\n  }',at);
 if(end<0)throw Error('R2332 navigate boundary missing');
 return s.slice(0,at)+String.raw`  if(key==='store'){/* R2332 chooser entry */
   open('store');
   const panel=panels.get('store'),frame=panel?.querySelector('iframe');
   if(!frame)return;
   const until=Date.now()+15000;
   function showChooser(){
    if(selected!=='store'||!frame.isConnected)return;
    try{
     const d=frame.contentDocument;
     if(d?.location.pathname==='/equipment-rental/book'&&d.readyState==='complete'){
      const auth=d.getElementById('authNeeded');
      if(auth?.getClientRects().length)return;
      if(d.body?.classList.contains('pbR96ChoosingStore')&&d.getElementById('storeChooserListR96')?.childElementCount){schedule();return}
      if(openStoreChooser(d)){schedule();if(d.body?.classList.contains('pbR96ChoosingStore'))return}
     }
    }catch{}
    if(Date.now()<until)setTimeout(showChooser,250);
   }
   showChooser();`+s.slice(end);
}
function save(p,s){const b=Buffer.from(s);fs.writeFileSync(p,b);if(fs.existsSync(p+'.gz'))fs.writeFileSync(p+'.gz',gzipSync(b));if(fs.existsSync(p+'.br'))fs.writeFileSync(p+'.br',brotliCompressSync(b))}
const nav='dist/web/photobridge-r1126-desktop-navigation.js',html='dist/web/index.html';
const n=patchNav(fs.readFileSync(nav,'utf8'));new Function(n);save(nav,n);
const runtime='('+recovery.renderer.toString()+')("")';new Function(runtime);
save('dist/web/photobridge-r2332-portal-recovery.js',runtime);
const page=fs.readFileSync(html,'utf8').replace(/(photobridge-r1126-desktop-navigation\.js\?[^"'<> \t\r\n]+)/g,u=>u.includes('r2332=1')?u:u+'&r2332=1');
if(!page.includes('</body>'))throw Error('R2332 missing body');
save(html,page.replace('</body>','<script src="/photobridge-r2332-portal-recovery.js?v=2332"></script></body>'));
console.log('[R2332] Store chooser readiness and persistent project font');
