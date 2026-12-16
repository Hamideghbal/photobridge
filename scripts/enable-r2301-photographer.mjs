import fs from 'node:fs'
import {brotliCompressSync,gzipSync} from 'node:zlib'
const read=f=>fs.readFileSync(f,'utf8')
function save(f,s){
 fs.writeFileSync(f,s)
 for(const [suffix,zip] of [['.gz',gzipSync],['.br',brotliCompressSync]])if(fs.existsSync(f+suffix))fs.writeFileSync(f+suffix,zip(s))
}
function one(s,a,b){
 if(s.split(a).length!==2)throw Error('R2301 anchor '+a)
 return s.replace(a,()=>b)
}
const root='dist/web/',bundle='assets/index-UIRefine-v655-r84.js'
for(const f of [root+bundle,root+'lab-desktop-ui/'+bundle]){
 let w=read(f)
 const anchor="e.jsx('p',{className:'pb1438InviteIntro',children:'"
 w=one(w,anchor,"e.jsxs('p',{className:'pb1438InviteIntro',children:[invite?.code&&e.jsxs('span',{style:{display:'inline-flex',alignItems:'center',gap:8,marginLeft:12},children:['کد دعوت',e.jsx('bdi',{dir:'ltr',style:{userSelect:'all',fontSize:15},children:invite.code}),e.jsx('button',{type:'button',onClick:async ev=>{const btn=ev.currentTarget;btn.textContent=await PB1376CopyInvite(invite.code)?'کپی شد':'کد را انتخاب کنید';setTimeout(()=>btn.textContent='کپی کد دعوت',1800)},children:'کپی کد دعوت'})]}),'کد را برای ثبت‌نام سریع بدهید یا ")
 w=one(w,"'}),e.jsxs('div',{className:'pb1436InviteLink'","']}),e.jsxs('div',{className:'pb1436InviteLink'")
 if(f===root+bundle){
  w=one(w,'quickLab?[]:[e.jsxs("label"','quickLab?[e.jsxs("label",{children:["نام عکاس",e.jsx("input",{value:l.name,required:true,maxLength:140,autoComplete:"name",onChange:ev=>c({...l,name:ev.target.value})})]})]:[e.jsxs("label"')
  w=one(w,'if(!quickLab&&!J&&!window.pbSignupExisting','if(quickLab&&!J&&!l.name.trim()){f("نام عکاس را وارد کنید.");return}if(!quickLab&&!J&&!window.pbSignupExisting')
  w=one(w,'name:J||quickLab?"":l.name','name:J?"":l.name.trim()')
  w=one(w,'!(quickLab&&o)&&e.jsxs','!(quickLab&&new URLSearchParams(location.search).has("invite"))&&e.jsxs')
  w=one(w,'className:"inviteIdentityGrid",children:[e.jsxs("label",{children:["موبایل"','className:"inviteIdentityGrid",children:[e.jsxs("label",{children:["نام عکاس",e.jsx("input",{value:r.name,required:true,maxLength:140,onChange:ev=>o({...r,name:ev.target.value})})]}),e.jsxs("label",{children:["موبایل"')
 }
 save(f,w)
}
const nav=root+'photobridge-public-nav-v625.js'
let n=read(nav).replace(/note.textContent='عضویت عکاس فقط[^']+';/,`
 note.innerHTML='<details><summary style="cursor:pointer;font-size:13px;font-weight:bold">ثبت‌نام سریع عکاس با کد دعوت</summary><label>کد دعوت لابراتوار<input dir="ltr" maxlength="80" placeholder="PB-XXXXXXXXXX" autocomplete="off"></label><button type="button">ادامه ثبت‌نام</button><small role="alert"></small></details>';
 const field=note.querySelector('input'),go=note.querySelector('button'),msg=note.querySelector('small');
 note.querySelector('details').open=true;
 note.style.fontFamily='inherit';
 field.style.cssText='box-sizing:border-box;width:100%;margin:6px 0 10px;padding:10px 12px;border:1px solid #cddbf1;border-radius:11px;background:white;color:#17375f;font:inherit;text-align:center';
 go.style.cssText='display:block;width:100%;min-height:44px;padding:10px 16px;border:0;border-radius:12px;background:linear-gradient(110deg,#2265eb,#5046df);color:white;font:inherit;font-weight:700;font-size:15px;cursor:pointer;box-shadow:0 4px 12px #2456cf26';
 msg.style.cssText='display:block;color:#a42b24;font:inherit;font-size:13px;margin-top:6px';
 field.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();go.click()}};
 go.onclick=async()=>{
  const code=field.value.trim().toUpperCase().replace(/[۰-۹]/g,x=>'۰۱۲۳۴۵۶۷۸۹'.indexOf(x));
  if(!/^[A-Z0-9_-]{3,80}$/.test(code)){msg.textContent='کد دعوت را وارد کنید';return}
  go.disabled=true;
  try{
   const res=await fetch('/api/public/photographer-invites/'+encodeURIComponent(code),{cache:'no-store'});
   const data=await res.json();
   if(!res.ok||data.valid===false||!(data.invite||data).issuerType){msg.textContent='کد دعوت معتبر نیست یا منقضی شده است.';return}
   location.assign('/photographer/signup?invite='+encodeURIComponent(code))
  }catch{msg.textContent='بررسی کد انجام نشد. دوباره تلاش کنید.'}
  finally{go.disabled=false}
 };
 fetch('/api/public/photographer-desktop-release').then(r=>r.ok?r.json():null).then(data=>{
  if(!data?.version)return;
  const a=document.createElement('a');a.href='/api/public/photographer-desktop-release/download';a.textContent='دانلود برنامه ویندوز عکاس '+data.version;note.append(a)
 }).catch(()=>{});
`)
if(!n.includes('ثبت‌نام سریع عکاس با کد دعوت'))throw Error('login')
n=n.replace(/var copy='عضویت عکاس در PhotoBridge فقط[^']+';/,"var copy='با کد یا لینک دعوت لابراتوار و تأیید موبایل عضو شوید.';")
n=one(n,"var heroActions=root.querySelector('.publicHeroCopy .publicActions');",`var heroActions=root.querySelector('.publicHeroCopy .publicActions');
 if(heroActions&&!heroActions.querySelector('[data-quick-invite]')){
 const link=document.createElement('a');link.dataset.quickInvite='1';link.href='/photographer#signup';link.textContent='ثبت‌نام سریع عکاس';heroActions.append(link)}`)
n=one(n,"if(normalize(location.pathname)!=='/photographer')return;", "if(!/^[/]photographer([/]|$)/.test(location.pathname)||location.pathname==='/photographer/signup')return;")
n=one(n,"path!=='/'&&path!=='/photographer'||typeof MutationObserver","path!=='/'&&!/^[/]photographer([/]|$)/.test(path)||typeof MutationObserver")
save(nav,n)
const api='dist/api/server.js'
let s=read(api)
s=one(s,"!existingPhotographer && !adminDeletedPhotographer && !name;","!existingPhotographer && !adminDeletedPhotographer;\n        if(quickLab&&!name)return sendJson(res,400,{error:'name_required'});")
s=one(s,"quickLab:true,name:'عکاس',province:","quickLab:true,name,province:")
s=one(s,"requestedName || inv.target_name || (quickLab?'عکاس':'')","requestedName || inv.target_name || ''")
// Use the same signed installer contract as Store with isolated channel, setting, pending uploads and public download.
const convert=t=>t.replaceAll('STORE_DESKTOP','PHOTOGRAPHER_DESKTOP').replaceAll('storeDesktopRelease','photographerDesktopRelease').replaceAll(/Store(?!dKey)/g,'Photographer').replaceAll('store-desktop','photographer-desktop').replaceAll('store_desktop','photographer_desktop').replaceAll('store_installer','photographer_installer').replaceAll('store_update','photographer_update').replaceAll('desktopReleasePendingUploads','photoPending')
function between(a,b){
 const i=s.indexOf(a),j=s.indexOf(b,i+1)
 if(i<0||j<i)throw Error(a)
 return s.slice(i,j)
}
const start="    if (req.method === 'GET' && url.pathname === '/api/admin/store-desktop-release')"
const routes=convert(between(start,"    if (req.method === 'GET' && url.pathname === '/api/admin/lab-desktop-release')")).replace('photoPending.set(uploadId', 'for(const [token,pending] of photoPending)if(pending.expires<Date.now())photoPending.delete(token);photoPending.set(uploadId')
const helpers=convert(between('function cleanStoreDesktopRelease(x)','function cleanLabDesktopRelease(x)'))
const signature=read('dist/api/store-update-trust.cjs').replaceAll("'store'","'photographer'")
save('dist/api/photographer-update-trust.cjs',signature)
save('dist/api/photographer-native-update.js',convert(read('dist/api/store-native-update.js')).replaceAll('store-update-trust','photographer-update-trust').replaceAll("'store'","'photographer'"))
s=one(s,start,`
    if(req.method==='GET' && ['/api/public/photographer-desktop-release','/api/public/photographer-desktop-release/download'].includes(url.pathname)){
      const release=await photographerDesktopReleaseSetting()
      if(!release?.verifiedManifest || !release.objectKey)return sendJson(res,404,{error:'release_not_found'})
      res.setHeader('Cache-Control','no-store')
      if(!url.pathname.endsWith('/download'))return sendJson(res,200,release.verifiedManifest)
      res.setHeader('Content-Disposition','attachment; filename="PhotoBridge-Photographer-Setup-'+release.version+'-x64.exe"')
      if(await sendPhotographerUpdateFile(res,{...release,autoUpdate:release.verifiedManifest},key=>s3Download.send(new GetObjectCommand({Bucket:S3_BUCKET,Key:key}))))return
      return sendJson(res,404,{error:'release_not_found'})
    }
`+routes+start)
s=one(s,"const STORE_DESKTOP_RELEASE_SETTING_KEY = 'store_desktop_release';",`import {cleanPhotographerUpdate,validatePhotographerUpdate,sendPhotographerUpdateFile} from './photographer-native-update.js';
const PHOTOGRAPHER_DESKTOP_RELEASE_SETTING_KEY='photographer_desktop_release',photoPending=new Map();
`+helpers+"const STORE_DESKTOP_RELEASE_SETTING_KEY = 'store_desktop_release';")
save(api,s)
const admin=root+'photobridge-admin-desktop-release-v62.js'
const original=read(admin)
save(admin,original+'\n;'+convert(original).replaceAll('pbR62','pbR2301').replaceAll("'store'","'photographer'").replaceAll('فروشگاه تجهیزات','عکاسان').replaceAll('فروشگاه','عکاس').replace(/<p>نسخه نصب‌شونده[^<]+<[/]p>/,'<p>فایل EXE و امضای JSON را از خروجی Build-Signed.cmd انتخاب کنید. پس از تأیید، دانلود در صفحه ورود عکاس و به‌روزرسانی برنامه فعال می‌شود.</p>'))
save(root+'index.html',read(root+'index.html').replaceAll('authDock=r1963','authDock=r1963&quick=r2301').replace('desktop-release-v62.js?v=r2198','desktop-release-v62.js?v=r2198&photo=r2301').replaceAll('quick=r2298','quick=r2298&signup=r2301'))

// R2314 desktop profile, tariff review and verified public download.
const prices=root+'photobridge-r1178-photographer-prices.js'
let tariff=read(prices)
tariff=one(tariff,' const wrap=elt("div","pb1178TariffScroll")',`
 const changes=Array.isArray(data?.noticeChanges)?data.noticeChanges:[]
 if(changes.length){
  const summary=elt('section','pb2314Changes')
  summary.append(elt('strong',null,'تغییرات این اعلان · مبلغ‌ها به تومان'))
  for(const item of changes){
   const label=[item.categoryLabel,item.sizeLabel,item.fieldLabel||item.label].filter(Boolean).join(' · ')
   summary.append(elt('div',null,label+' — از '+format(item.oldValue)+' به '+format(item.newValue)))
  }
  modal.append(summary)
 }
 const wrap=elt("div","pb1178TariffScroll")`)
tariff=one(tariff,'line.append(cell)',"if(changes.some(c=>c.field===key&&(c.sizeId?(c.sizeId===row.id||c.sizeId===row.size_id):c.sizeLabel&&c.sizeLabel===row.label)))cell.classList.add('pb2314Price');line.append(cell)")
save(prices,tariff)
// R2319: make the changed tariff runtime URL distinct for existing desktop caches.
save(admin,one(read(admin),"box.className='pbR2301DesktopRelease';",`box.className='pbR2301DesktopRelease';
    box.id='photographer-windows-upload';
    const head=panel.querySelector('.adminGuideHead');
    if(head&&!head.querySelector('[data-photo-upload]')){
      const jump=document.createElement('button');jump.type='button';jump.dataset.photoUpload='1';jump.className='primary';
      jump.textContent='بارگذاری نسخه ویندوز عکاسان';
      jump.onclick=()=>panel.querySelector('#photographer-windows-upload')?.scrollIntoView({block:'center',behavior:'smooth'});
      head.append(jump)
    }`).replace('فایل EXE و امضای JSON را از خروجی Build-Signed.cmd انتخاب کنید.', 'فایل نصب EXE و امضای JSON همان نسخه را انتخاب کنید. امضا را با Sign-Installer.cmd روی رایانهٔ خود بسازید. کلید خصوصی را بارگذاری نکنید.'))
save(root+'index.html',one(read(root+'index.html'),'</head>', '<meta name="pb-photo-ui-revision" content="'+read('DEPLOY_REVISION.txt').trim()+'"><style id="pb2314Style">'+read('scripts/r2314-ui.css')+'</style><script>'+read('scripts/r2314-launch.js')+'</script></head>').replace('photoSizes=r2077','photoSizes=r2077&notice=r2314&photoUi=r2325').replace('photo=r2301','photo=r2301&release=r2314&photoUi=r2325').replace(/(index-UIRefine-v655-r84\.js\?[^\"]+)/,m=>m.includes('photoUi=r2325')?m:m+'&photoUi=r2325').replace(/(photobridge-(?:r1126-desktop-navigation|r1635-photographer-inline-settings)\.js\?[^\"]+)/g,m=>m+'&photoShell=r2325').replace('photobridge-r1178-photographer-prices.js?v=r1178','photobridge-r1178-photographer-prices.js?v=r1178&photoUi=r2325'))
