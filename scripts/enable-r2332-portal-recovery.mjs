import fs from 'node:fs';
import {gzipSync,brotliCompressSync} from 'node:zlib';
import {pathToFileURL} from 'node:url';
import recovery from '../apps/photographer-desktop/portal-recovery.cjs';

// R2333: previous build writers combine the Store branch with other tabs.
// Hook only the stable navigate function entry, preserving the existing body.
export function patchNav(s){
 if(s.includes('/* R2333 chooser entry */'))return s;
 const anchor=/function\s+navigate\s*\(\s*key\s*\)\s*\{/g;
 if([...s.matchAll(anchor)].length!==1)throw Error('R2333 expected one desktop navigate entry');
 return s.replace(anchor,m=>m+`
  /* R2333 chooser entry */
  if(key==='store'){
   open('store');
   const panel=panels.get('store'),frame=panel?.querySelector('iframe');
   if(!frame)return;
   const until=Date.now()+15000;
   const attempt=(panel.pb2333ChooserAttempt||0)+1;panel.pb2333ChooserAttempt=attempt;
   function showChooser(){
    if(selected!=='store'||!frame.isConnected||panel.pb2333ChooserAttempt!==attempt)return;
    try{
     const d=frame.contentDocument;
     if(d?.location.pathname==='/equipment-rental/book'&&d.readyState==='complete'){
      const auth=d.getElementById('authNeeded');
      if(auth?.getClientRects().length)return;
      if(d.body?.classList.contains('pbR96ChoosingStore')){schedule();return}
      const w=d.defaultView,back=w?.pb2330ReturnStoreChooser||w?.pb2329ReturnStoreChooser||w?.pb2326ReturnStoreChooser;
      if(typeof back==='function'){
       if(back()===false)return;
       schedule();
       if(d.body?.classList.contains('pbR96ChoosingStore'))return;
      }else if(openStoreChooser(d)){schedule();if(d.body?.classList.contains('pbR96ChoosingStore'))return}
     }
    }catch{}
    if(Date.now()<until)setTimeout(showChooser,250);
   }
   showChooser();
   return;
  }
`);
}
function save(p,s){const b=Buffer.from(s);fs.writeFileSync(p,b);if(fs.existsSync(p+'.gz'))fs.writeFileSync(p+'.gz',gzipSync(b));if(fs.existsSync(p+'.br'))fs.writeFileSync(p+'.br',brotliCompressSync(b))}
export function run(){
const nav='dist/web/photobridge-r1126-desktop-navigation.js',html='dist/web/index.html';
const n=patchNav(fs.readFileSync(nav,'utf8'));new Function(n);save(nav,n);
const runtime='('+recovery.renderer.toString()+')("")';new Function(runtime);
save('dist/web/photobridge-r2332-portal-recovery.js',runtime);
const page=fs.readFileSync(html,'utf8').replace(/(photobridge-r1126-desktop-navigation\.js\?[^"'<> \t\r\n]+)/g,u=>u.includes('r2333=1')?u:u+'&r2333=1');
if(!page.includes('</body>'))throw Error('R2332 missing body');
const end=page.lastIndexOf('</body>');save(html,page.slice(0,end)+'<script src="/photobridge-r2332-portal-recovery.js?v=2333"></script>'+page.slice(end));
console.log('[R2332] Store chooser readiness and persistent project font');

}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)run();
