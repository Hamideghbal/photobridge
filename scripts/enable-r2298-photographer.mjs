import fs from 'node:fs'
import {gzipSync,brotliCompressSync} from 'node:zlib'
const server='dist/api/server.js', web='dist/web/assets/index-UIRefine-v655-r84.js'
function one(s,a,b){
 if(s.split(a).length!==2)throw Error('R2298 anchor '+a.slice(0,100))
 return s.replace(a,()=>b)
}
function section(s,start,end,edit){
 const i=s.indexOf(start),j=s.indexOf(end,i+start.length)
 if(i<0||j<0)throw Error('R2298 section '+start)
 return s.slice(0,i)+edit(s.slice(i,j))+s.slice(j)
}
function save(file,s){
 fs.writeFileSync(file,s)
 for(const [suffix,compress] of [['.br',brotliCompressSync],['.gz',gzipSync]])
  if(fs.existsSync(file+suffix))fs.writeFileSync(file+suffix,compress(Buffer.from(s)))
}
let s=fs.readFileSync(server,'utf8'),w=fs.readFileSync(web,'utf8')
// The older /invite/:token links have a separate OTP handler and no rental variant.
s=one(s,'async function pb2267CompleteLegacyInvite(',"// R2343: Resolve a new photographer name from the validated lab invitation and mobile.\nasync function pb2343LabInviteName(db,inv,mobile,identity){\n const clean=v=>String(v||'').trim().slice(0,140);\n const match=!inv.target_mobile||normalizeMobile(String(inv.target_mobile))===mobile;\n const meta=inv.metadata&&typeof inv.metadata==='object'?inv.metadata:{};\n if(match&&inv.lab_id){\n  const direct=clean(inv.target_name)||clean(inv.accounting_external_name);\n  if(direct)return direct;\n }\n if(inv.target_mobile&&match){\n  const targeted=clean(meta.targetName)||clean(meta.studioName)||clean(meta.name);\n  if(targeted)return targeted;\n }\n const labId=inv.lab_id||inv.issuer_lab_id;\n if(labId){\n  const q=await db.query(\"SELECT target_name,accounting_external_name FROM invitations WHERE lab_id=$1 AND right(regexp_replace(coalesce(target_mobile,''),'[^0-9]','','g'),10)=right($2,10) AND (nullif(btrim(target_name),'') IS NOT NULL OR nullif(btrim(accounting_external_name),'') IS NOT NULL) ORDER BY (active=true AND uses=0) DESC,created_at DESC LIMIT 1\",[labId,mobile]);\n  const stored=clean(q.rows[0]?.target_name)||clean(q.rows[0]?.accounting_external_name);\n  if(stored)return stored;\n }\n const saved=clean(identity?.photographer_name)||clean(identity?.name);\n return saved&&saved!=='عکاس پیش‌ثبت‌نام'?saved:'عکاس';\n}\n"+'async function pb2267CompleteLegacyInvite(')
s=section(s,"if (req.method === 'POST' && registerInvite) {","const verifyInvite",part=>{
 part=section(part,"if (!/^(13|14)","if (!existingUser && password.length < 8)",()=> 'const quickLab=true;\n        ')
 part=one(part,"String(requestedName || inv.target_name || '').trim()","await pb2343LabInviteName(pool,inv,mobile,existingUser)")
 // R2343: confirmation field is not part of the quick form; the shared credential guard still checks password strength.
 part=part.replace(/(if \([^\n]*?)(password !== confirmPassword)(\))/g,'$1b.confirmPassword!=null && $2$3')
 return one(part,"{ token, name, province, city, birthJalali, locationLat: location.lat, locationLng: location.lng, locationAddress, existingAccount: false",
 "{ token, name, province, city, birthJalali, locationLat: location?.lat, locationLng: location?.lng, locationAddress, ...(quickLab?{quickLab:true,province:'',city:'',locationLat:null,locationLng:null,locationAddress:'',birthJalali:''}:{}), existingAccount: false")
})
s=section(s,'async function pb2267CompleteLegacyInvite','async function completePublicPhotographerSignupVerification',part=>{
 part=one(part,'if (!/^(13|14)','if (!p.quickLab && !/^(13|14)')
 part=one(part,'if (!name || !isValidIranLocation(province, city) || location === null || location.lat === null || location.lng === null)','if (!name || (!p.quickLab && (!isValidIranLocation(province, city) || location === null || location.lat === null || location.lng === null)))')
 part=one(part,'location_lat=$2,location_lng=$3,location_address=COALESCE','location_lat=COALESCE($2,location_lat),location_lng=COALESCE($3,location_lng),location_address=COALESCE')
 part=one(part,'await c.query(`UPDATE photographer_profiles SET birth_jalali=$2','if(birthJalali)await c.query(`UPDATE photographer_profiles SET birth_jalali=$2')
 part=one(part,'if (existingAccount && !manual) {','if (!manual) {')
 part=one(part,'loggedIn: Boolean(existingAccount)','loggedIn: true')
 return one(part,"redirect: existingAccount ? '/photographer' : undefined","redirect: '/photographer'")
})
w=section(w,'Me("/api/invitations/public/"+t)','function lw({token:t})',part=>{
 part=section(part,'if(!O){if(!r.name.trim())','S(!0);try{const fe=',()=> 'if(!O&&!window.pbSignupExisting?.(r.mobile)&&r.password.length<8)return I("رمز عبور باید حداقل ۸ کاراکتر باشد.");')
 part=one(part,'{...r,birthJalali:String(r.birthJalali','{...r,quickLab:true,confirmPassword:r.password,birthJalali:String(r.birthJalali')
 // The verified legacy response now includes a session for newly enrolled users too.
 part=part.replace('c(!0),s(K=>({...K,verifiedExisting:!!ie.reusedExistingCustomer}))','ie.loggedIn?location.replace("/photographer"):(c(!0),s(K=>({...K,verifiedExisting:!!ie.reusedExistingCustomer})))')
 part=section(part,'اطلاعات عکاسی را کامل کن.','e.jsxs("label",{children:["موبایل"',()=> 'شماره موبایل را تأیید کنید. بعد از ورود می‌توانید اطلاعات عکاسی را تکمیل کنید."}),e.jsxs("div",{className:"inviteIdentityGrid",children:[')
 part=section(part,'e.jsxs("label",{className:"pbR1557InviteBirthday"','e.jsxs("div",{className:"invitePasswordGrid"',()=> '')
 return section(part,',e.jsxs("label",{children:["تکرار رمز عبور"','y&&e.jsx("div",{className:"alert error"',()=>']}),')
})
const invite='dist/web/photobridge-v904r98-invite-stable.js'
save(invite,one(fs.readFileSync(invite,'utf8'),"birthDate:isExisting()&&!hasProfileValue('birthJalali')","birthDate:isRental()&&isExisting()&&!hasProfileValue('birthJalali')"))
const hint='dist/web/photobridge-signup-sms.js'
save(hint,one(fs.readFileSync(hint,'utf8'),"'شماره جدید است؛ رمز عبور و تکرار آن را وارد کنید.'","'شماره جدید است. رمز عبور را وارد کنید.'"))
const index='dist/web/index.html'
save(index,one(one(fs.readFileSync(index,'utf8'),'photobridge-signup-sms.js?v=r1623&invitePassword=r2244','photobridge-signup-sms.js?v=r1623&invitePassword=r2244&quick=r2298'),'invite-stable.js?v=r1417&rejoin=r1549&invitePassword=r2244','invite-stable.js?v=r1417&rejoin=r1549&invitePassword=r2244&labQuick=r2298'))
s=one(s,"const requestedLabId = String(url.searchParams.get('_lab')",`if(req.headers['x-photobridge-queue-owner'] && String(req.headers['x-photobridge-queue-owner'])!==String(a.userId))
            return sendJson(res,403,{error:'queue_owner_changed'});
        const requestedLabId = String(url.searchParams.get('_lab')`)
s=section(s,"url.pathname === '/api/public/photographer-signup')","let challenge = null, lastChallengeError",part=>{
 part=one(part,"if (!existingPhotographer) {\n            if (!name)",`const quickLab = inv.issuer_type==='lab' && !!inv.issuer_lab_id && !existingPhotographer;
        if(quickLab && password.length<8 && (!existing || adminDeletedPhotographer)){
            const credentials=await credentialRows(pool,mobile,false,true);
            if(invitePasswordRequired(credentials))return sendJson(res,400,{error:'password_too_short'});
            signupSmsIdentity(credentials,existing?.id);
        }
        if (!existingPhotographer && !quickLab) {
            if (!name)`)
 return one(part,'{ inviteCode, name, province, city, locationLat: location.lat, locationLng: location.lng, locationAddress, ...profilePayload,',
 `{ inviteCode, name, province, city, locationLat: location?.lat, locationLng: location?.lng, locationAddress, ...profilePayload,
 ...(quickLab?{quickLab:true,name:await pb2343LabInviteName(pool,inv,mobile,existing),province:'',city:'',locationLat:null,locationLng:null,locationAddress:'',birthJalali:''}:{}),`)
})
s=section(s,'async function completePublicPhotographerSignupVerification','const officePreregistration =',part=>{
 part=one(part,'const rawLat = Number(p.locationLat), rawLng = Number(p.locationLng)',`const quickLab = p.quickLab===true && inv.issuer_type==='lab' && !!inv.issuer_lab_id && !existingPhotographer;
        const rawLat = p.locationLat==null?NaN:Number(p.locationLat), rawLng = p.locationLng==null?NaN:Number(p.locationLng)`)
 part=one(part,'else if (!name || !isValidIranLocation(province, city) || lat === null || lng === null)','else if (!name || (!quickLab && (!isValidIranLocation(province, city) || lat === null || lng === null)))')
 return one(part,'if(!existingPhotographer&&!/^(13|14)','if(!quickLab&&!existingPhotographer&&!/^(13|14)')
})
s=one(s,"    if (req.method === 'PUT' && url.pathname === '/api/photographer/profile/avatar')",String.raw`
    if (url.pathname === '/api/photographer/optional-profile' && ['GET','PUT'].includes(req.method)) {
        if(!a || requestPortal(req)!=='photographer' || !requireRole(a,'customer'))
            return sendJson(res,403,{error:'photographer_auth_required'});
        if(req.method==='GET'){
            const q=await pool.query('SELECT user_id,studio_name,province,city,birth_jalali FROM photographer_profiles WHERE user_id=$1',[a.userId]);
            return sendJson(res,200,q.rows[0]||null);
        }
        const b=await bodyJson(req),name=String(b.name||'').trim(),province=String(b.province||'').trim(),city=String(b.city||'').trim(),birth=normalizeDigits(String(b.birth||'').trim());
        if(!name||name.length>140||((province||city)&&!isValidIranLocation(province,city))||
           (birth&&!/^(13|14)\d{2}\/(0[1-9]|1[0-2])\/(0[1-9]|[12]\d|3[01])$/.test(birth)))
            return sendJson(res,400,{error:'invalid_fields'});
        const q=await pool.query("UPDATE photographer_profiles SET studio_name=$2,province=$3,city=$4,birth_jalali=COALESCE(NULLIF($5,''),birth_jalali),updated_at=now() WHERE user_id=$1",[a.userId,name,province,city,birth]);
        return sendJson(res,q.rowCount?200:404,{ok:!!q.rowCount});
    }
    if (req.method === 'PUT' && url.pathname === '/api/photographer/profile/avatar')`)
w=one(w,'J=(E==null?void 0:E.existingAccount)||null,me=',`quickLab=(T?.issuerType||E?.invite?.issuerType)==="lab",J=(E==null?void 0:E.existingAccount)||null,me=`)
w=one(w,'e.jsxs("label",{children:["کد دعوت",e.jsx("input",{value:l.inviteCode','!(quickLab&&o)&&e.jsxs("label",{children:["کد دعوت",e.jsx("input",{value:l.inviteCode')
w=one(w,'"دعوتنامه و اطلاعات عکاسی"','quickLab||!(T||E?.invite)?"عضویت سریع عکاس":"دعوتنامه و اطلاعات عکاسی"')
w=one(w,'inviteCode:l.inviteCode,name:J?"":l.name','inviteCode:l.inviteCode,name:J||quickLab?"":l.name')
w=one(w,'!J&&!window.pbSignupExisting?.(l.mobile)','(T||E?.invite)&&!quickLab&&!J&&!window.pbSignupExisting?.(l.mobile)')
w=one(w,'"اطلاعات عکاسی را کامل کنید و شماره موبایل خود را تأیید کنید."','quickLab||!(T||E?.invite)?"رمز عبور خود را بسازید و شماره موبایل را تأیید کنید. تکمیل اطلاعات عکاسی بعد از ورود اختیاری است.":"اطلاعات عکاسی را کامل کنید و شماره موبایل خود را تأیید کنید."')
w=section(w,'!w&&e.jsxs(e.Fragment,{children:[e.jsxs("label",{children:["نام عکاسی / آتلیه"','e.jsxs("label",{children:["شماره موبایل"',part=>part.replace('children:[','children:[...(quickLab||!(T||E?.invite)?[]:[')+']),')
w=one(w,'e.jsxs("label",{children:["تکرار رمز",e.jsx(za,{value:l.confirmPassword','!quickLab&&(T||E?.invite)&&e.jsxs("label",{children:["تکرار رمز",e.jsx(za,{value:l.confirmPassword')
w=one(w,'const PB1863progress=x.useRef',`const PB2303descriptor=(snapshot,owner,lab)=>({id:snapshot.id,owner:String(owner),lab,settings:snapshot.settings,files:snapshot.groups.flatMap(group=>group.files.map(file=>({id:file.serverId,checksum:file.checksum,payload:PB1854payload(group,file)})))});const PB1863progress=x.useRef`)
w=one(w,'manager.contextLab=lab;PB1854manager',`manager.contextOwner=String(owner);manager.contextLab=lab;
  const native=PB2309NativeBridge(),current=manager.snapshot();
  if(native?.hasCommitted&&current&&!current.orderId&&current.groups.some(g=>g.files.length)&&await native.hasCommitted(PB2303descriptor(current,owner,lab))){
   try{await manager.finishNative(current)}catch{await manager.restore();if(manager.snapshot()?.id===current.id){if(mounted)PB1854setInitError('این سفارش در صف ویندوز است. وضعیت آن را در اعلان‌ها بررسی کنید.');return}}
  }
  if(!mounted)return;PB1854manager`)
w=one(w,'const result=await manager.run(PB1854payload',`
  const nativeMode=!!PB2309NativeBridge()||/PhotoBridgePhotographerDesktop/i.test(navigator.userAgent);
  const oldOrder=nativeMode&&manager.snapshot()?.orderId;
  if(oldOrder&&!await PB2309ConfirmOrder('بازیابی سفارش قبلی','این سفارش پیش از انتقال به صف ویندوز در سرور ایجاد شده است. برای جلوگیری از سفارش تکراری، فقط همین سفارش را در صفحه بازیابی ادامه دهید.','ادامه سفارش قبلی'))return;
  if(nativeMode&&!oldOrder){
    const queue=PB2309NativeBridge();
    if(!queue){Ze('ارتباط با صف ویندوز برقرار نشد. عکس‌ها محفوظ‌اند؛ دوباره تلاش کنید.');return}
    PB2306handoff.current=true;
    try{
    await manager.selection(E.current,{delivery:Z,priority:Se},{claim:true});
    const snapshot=manager.snapshot(), files=snapshot.groups.flatMap(group=>group.files.map(file=>({group,file})));
    const descriptor=PB2303descriptor(snapshot,manager.contextOwner,manager.contextLab);
    if(!queue.hasCommitted||!await queue.hasCommitted(descriptor)){
    const batch=await queue.begin({id:snapshot.id,owner:manager.contextOwner,lab:manager.contextLab,labName:String(t?.lab?.name||''),count:files.length,settings:snapshot.settings});
    const selected=new Map(E.current.flatMap(g=>g.files.map(f=>[f.id,f.file])));
    for(const {group,file} of files){
      const blob=selected.get(file.id) instanceof Blob?selected.get(file.id):await manager.getOriginal(file.id);
      if(controller.signal.aborted||PB1854manager.current!==manager||!blob)throw Error('upload_paused');
      await queue.add(batch,file.serverId,PB1854payload(group,file),new Uint8Array(await blob.arrayBuffer()));
    }
    if(controller.signal.aborted||PB1854manager.current!==manager)throw Error('upload_paused');
    try{await queue.commit(batch)}catch(error){
      if(!queue.hasCommitted||!await queue.hasCommitted(descriptor))throw error;
    }
    }
    // Only acknowledge a durable handoff; clear the matching browser draft, not an unrelated selection.
    try{await manager.finishNative(snapshot)}catch(error){
      if(!queue.hasCommitted||!await queue.hasCommitted(descriptor))throw error;
      window.__PB1854Managers?.delete(String(manager.contextOwner)+':'+manager.contextLab);
    }
    if(PB1854manager.current===manager){
     for(const group of E.current)for(const file of group.files)zs(file);
     E.current=[];k([]);PB1854setSnapshot(null);Ge(null);be(0);Ze('');ft(false);
     onNativeQueued?.();
    }
    return;
    }finally{PB2306handoff.current=false}
  }
  const result=await manager.run(PB1854payload`)
w=one(w,"if(W){ce();return}const manager=PB1854manager.current;","if(W){const native=PB2309NativeBridge(),active=PB1854manager.current,snap=active?.snapshot();ce();if(native?.cancel&&snap)try{await native.cancel({id:snap.id,owner:active.contextOwner,lab:active.contextLab})}catch(error){Ze(window.PB1854PrintRecovery.failure(error).reason)}return}const manager=PB1854manager.current;")
w=one(w,"try{await manager.discard();if(PB1854manager.current!==manager)return;for(const group of E.current)","try{const snap=manager.snapshot();if(PB2309NativeBridge()?.cancel&&snap){const result=await PB2309NativeBridge().cancel({id:snap.id,owner:manager.contextOwner,lab:manager.contextLab});if(result.alreadySubmitted){Ze('این سفارش قبلاً ثبت شده است؛ فهرست سفارش‌ها را بررسی کنید.');return}}await manager.discard();if(PB1854manager.current!==manager)return;for(const group of E.current)")
w=one(w,'&&manager.canResumeAutomatically()){','&&manager.canResumeAutomatically()&&!(PB2309NativeBridge()&&manager.snapshot()?.orderId)){')
w=one(w,'if(confirm(`سفارش #${V(De.number)} هنوز توسط لابراتوار دانلود نشده است. با حذف سفارش، فایل‌های ارسال‌شده پاک و سفارش از صف لابراتوار خارج می‌شود. مطمئنی؟`))','if(await PB2309ConfirmOrder("حذف سفارش "+V(De.number),"این سفارش هنوز دانلود نشده است. با تأیید، فایل‌های ارسال‌شده حذف و سفارش از صف لابراتوار خارج می‌شود.","حذف سفارش"))')
w=one(w,'await Me(`/api/customer/orders/${De.id}`,{method:"DELETE"}),J.current=','await Me(`/api/customer/orders/${De.id}`,{method:"DELETE"}).then(result=>{if(result?.ok===true)PB2309NativeBridge()?.orderDeleted?.({id:String(De.id),orderNumber:String(result.order?.number??De.number??""),labName:String(De.lab_name||De.labName||document.querySelector(".simplePrintPilotLabStatic")?.textContent||"")}).catch(()=>{})}),J.current=')
w+='\n;'+PB2309NativeBridge.toString()+'\n;'+PB2309ConfirmOrder.toString()+'\n'
function PB2309NativeBridge(){
 try{return window.photoBridgeQueue||(window.parent!==window&&window.parent.location.origin===location.origin?window.parent.photoBridgeQueue:null)}catch{return null}
}
function PB2309ConfirmOrder(title,message,action){
 return new Promise(resolve=>{
  const dialog=document.createElement('dialog'),panel=document.createElement('div'),heading=document.createElement('strong'),body=document.createElement('p'),buttons=document.createElement('div'),cancel=document.createElement('button'),yes=document.createElement('button')
  dialog.dir='rtl';dialog.setAttribute('aria-label',title);dialog.style.cssText='border:1px solid #dde6f3;border-radius:18px;padding:0;width:min(420px,calc(100vw - 32px));max-width:100%;background:white;color:#243b5c;box-shadow:0 18px 60px #132c6040;font:14px/1.8 Vazirmatn,Tahoma,sans-serif;z-index:99999'
  const style=document.createElement('style');style.textContent='dialog.pb2309Confirm::backdrop{background:#142b4a66}'
  dialog.style.fontFamily=getComputedStyle(document.body).fontFamily;dialog.style.textAlign='right';dialog.className='pb2309Confirm';dialog.append(style,panel);panel.style.padding='20px'
  heading.textContent=title;heading.style.cssText='display:block;font-size:16px;font-weight:800;color:#245bd0'
  body.textContent=message;body.style.margin='12px 0 18px'
  buttons.style.cssText='display:flex;gap:8px;justify-content:flex-end'
  cancel.type=yes.type='button';cancel.textContent='انصراف';yes.textContent=action
  for(const button of [cancel,yes])button.style.cssText='font:inherit;font-weight:700;border:0;border-radius:10px;padding:9px 16px;cursor:pointer'
  cancel.style.background='#eaf0fa';cancel.style.color='#284469';yes.style.background='#b42318';yes.style.color='white'
  buttons.append(cancel,yes);panel.append(heading,body,buttons);document.body.append(dialog)
  let done=false;const finish=value=>{if(done)return;done=true;dialog.close();dialog.remove();resolve(value)}
  cancel.onclick=()=>finish(false);yes.onclick=()=>finish(true);dialog.addEventListener('cancel',ev=>{ev.preventDefault();finish(false)});dialog.addEventListener('close',()=>finish(false))
  try{dialog.showModal();cancel.focus()}catch{dialog.remove();resolve(false)}
 })
}
w=one(w,"session=session||{id:uuid(),state:'queued'","session=(session?.state==='empty'?null:session)||{id:uuid(),state:'queued'")
w=one(w,'function ej({d:t,onDone:a,','function ej({d:t,onDone:a,onNativeQueued,')
w=one(w,'onDone:()=>{ae(1),Ze("flow"),De(_e)}','onNativeQueued:()=>{ae(1);Ze("flow");Fe("orders");history.replaceState(null,"",Au("orders","flow")+(new URLSearchParams(location.search).get("workspace")==="print"?"?workspace=print":""));window.dispatchEvent(new PopStateEvent("popstate"))},onDone:()=>{ae(1),Ze("flow"),De(_e)}')
// R2308: use only the existing settings route. No extra dialog, iframe, or document reload.
w=section(w,'function Hf(','function Vf(',part=>{
 const anchor='e.jsxs("footer",{className:"productFooter",children:["Powered by ",e.jsx("b",{children:"PhotoBridge"})]})'
 return one(part,anchor,anchor+',e.jsx(PB2308ProfileReminder,{route:Se,profile:p.profile,labId:_e})')
})
w=section(w,'function ew(','function tw(',part=>{
 // The two existing location branches (standalone and lab) keep their layout and use the same details form.
 const anchor='e.jsx(og,{profile:t.profile})'
 if(part.split(anchor).length!==3)throw Error('R2308 settings location anchors')
 part=part.replaceAll(anchor,'e.jsx(PB2308ProfilePage,{profile:t.profile,labId:String(t.lab?.id||"")})')
 return one(part,'Dn(`/photographer/settings/${B}`)','(window.photoBridgeQueue?PB2308NavigateSettings(B):Dn(`/photographer/settings/${B}`))')
})
w+='\n;'+fs.readFileSync('scripts/r2314-profile.js.txt','utf8')+'\n;'+PB2308NavigateSettings.toString()+'\n;'+PB2308ProfileReminder.toString()+'\n;'+PB2308ProfilePage.toString()+'\n'
function PB2308NavigateSettings(tab='location'){
 const path='/photographer/settings/'+tab
 if(location.pathname===path)return
 const u=new URL(location.href)
 if(!u.pathname.startsWith('/photographer/settings')){
  try{sessionStorage.setItem('pb2308SettingsReturn',u.pathname+u.search+u.hash)}catch{}
 }
 u.pathname=path
 for(const key of ['pbDesktopPanel','pbLabChooser','pbEntryDone','workspace','completeProfile','pbCrmTab','pbStorePanel'])u.searchParams.delete(key)
 history.pushState(history.state,'',u.pathname+u.search);window.dispatchEvent(new PopStateEvent('popstate'))
}
function PB2308ProfileReminder({route,profile,labId}){
 const [data,setData]=x.useState(null),[later,setLater]=x.useState(false)
 const eligible=['orders','labs','gallery'].includes(route)&&window.top===window
 x.useEffect(()=>{if(!eligible)return;let alive=true;Me('/api/photographer/optional-profile').then(v=>{if(alive&&v){setData(v);setLater(sessionStorage.getItem('pbProfileLater:'+v.user_id)==='1')}}).catch(()=>{});return()=>{alive=false}},[eligible,labId])
 if(!eligible||!data||later)return null
 const valid=profile?.location_lat!=null&&profile?.location_lng!=null&&Ra(profile.location_lat,profile.location_lng)
 if(data.studio_name&&data.province&&data.city&&data.birth_jalali&&valid)return null
 const close=()=>{setLater(true);try{sessionStorage.setItem('pbProfileLater:'+data.user_id,'1')}catch{}}
 const open=()=>{close();if(window.photoBridgeQueue&&window.pb2311Profile)window.pb2311Profile();else PB2308NavigateSettings('location')}
 const button=(label,fn,primary)=>e.jsx('button',{type:'button',onClick:fn,className:primary?'primary':'secondary',style:{fontFamily:'inherit',fontSize:13,lineHeight:1.5,fontWeight:700,borderRadius:10,padding:'9px 15px',minHeight:40,border:primary?'1px solid #285ed3':'1px solid #dce5f3',background:primary?'#285ed3':'#f2f6fc',color:primary?'#fff':'#294467',cursor:'pointer'},children:label})
 return e.jsxs('aside',{className:'card pb2308ProfileReminder',dir:'rtl',style:{position:'fixed',bottom:window.photoBridgeQueue?18:'calc(90px + env(safe-area-inset-bottom))',left:18,zIndex:1000,width:'min(380px,calc(100vw - 36px))',padding:16,background:'#fff',border:'1px solid #dce6f5',borderRadius:18,boxShadow:'0 10px 32px #173b6326',fontFamily:'inherit',fontSize:14,color:'#1d3557',lineHeight:1.8},children:[e.jsx('h3',{style:{font:'inherit',fontSize:15,fontWeight:800,margin:0,color:'#245bd0'},children:'تکمیل اطلاعات عکاسی'}),e.jsx('p',{style:{margin:'6px 0 12px',fontSize:14},children:'مشخصات و موقعیت عکاسی را در صفحه تنظیمات تکمیل کنید.'}),e.jsxs('div',{style:{display:'flex',gap:8,justifyContent:'flex-end'},children:[button('بعداً',close,false),button('تکمیل اطلاعات',open,true)]})]})
}
function PB2308ProfilePage({profile,labId}){
 const [data,setData]=x.useState(null),[busy,setBusy]=x.useState(false),[message,setMessage]=x.useState(''),[saved,setSaved]=x.useState(false)
 const endpoint='/api/photographer/optional-profile'
 x.useEffect(()=>{let alive=true;Me(endpoint).then(v=>{if(alive)setData(v||{studio_name:profile?.studio_name||'',province:'',city:'',birth_jalali:''})}).catch(()=>{if(alive)setMessage('دریافت اطلاعات انجام نشد. اتصال را بررسی کنید.')});return()=>{alive=false}},[labId])
 const back=()=>{if(window.parent!==window&&window.parent.pb1635CloseInlineSettings){window.parent.pb1635CloseInlineSettings();return}let path;try{path=sessionStorage.getItem('pb2308SettingsReturn');sessionStorage.removeItem('pb2308SettingsReturn')}catch{}if(!path||!/^[/]photographer(?:[/]|[?]|$)/.test(path)||path.startsWith('/photographer/settings'))path='/photographer/gallery';history.pushState(history.state,'',path);window.dispatchEvent(new PopStateEvent('popstate'))}
 const field=(label,name,placeholder)=>{
  const change=v=>{setSaved(false);setData(old=>({...old,[name]:v,...(name==='province'&&old.province!==v?{city:''}:{})}))}
  const value=data?.[name]||'',props={name,value,onChange:ev=>change(ev.target.value),'aria-label':label}
  const choices=name==='province'?Object.keys(Zx):name==='city'?ey(data?.province):null
  const control=choices?e.jsxs('select',{...props,disabled:name==='city'&&!data?.province,children:[e.jsx('option',{value:'',children:placeholder}),[...new Set([...choices,value].filter(Boolean))].map(item=>e.jsx('option',{value:item,children:item},item))]}):name==='birth_jalali'?e.jsx(PB2314Birthday,{value,onChange:change}):e.jsx('input',{...props,placeholder})
  return e.jsxs('div',{className:'pb2314Field',children:[e.jsx('span',{children:label}),control]})
 }
 const saveProfile=async ev=>{ev.preventDefault();if(!data||busy)return;setBusy(true);setMessage('');setSaved(false);try{await Me(endpoint,{method:'PUT',body:JSON.stringify({name:data.studio_name,province:data.province||'',city:data.city||'',birth:data.birth_jalali||''})});setSaved(true);try{sessionStorage.setItem('pbProfileLater:'+data.user_id,'1')}catch{}}catch{setMessage('ذخیره انجام نشد؛ نام، استان و شهر یا تاریخ تولد را بررسی کنید.')}finally{setBusy(false)}}
 return e.jsxs('div',{className:'pb2308ProfilePage',style:{display:'grid',gap:14,direction:'rtl',fontFamily:'inherit',fontSize:14,minWidth:0},children:[e.jsxs('section',{className:'card panel compactPanel',style:{padding:18},children:[e.jsxs('div',{className:'panelHead',children:[e.jsxs('div',{children:[e.jsx('h2',{children:'مشخصات عکاسی'}),e.jsx('p',{children:'اطلاعات حساب خود را تکمیل و ذخیره کنید.'})]}),e.jsx('button',{type:'button',className:'secondary',onClick:back,children:'بازگشت'})]}),data?e.jsxs('form',{onSubmit:saveProfile,children:[e.jsxs('div',{style:{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(min(220px,100%),1fr))',gap:14,margin:'12px 0'},children:[field('نام عکاسی / آتلیه','studio_name','نام عکاسی'),field('تاریخ تولد شمسی (اختیاری)','birth_jalali','۱۳۷۰/۰۱/۰۱'),field('استان','province','استان محل فعالیت'),field('شهر','city','شهر محل فعالیت')]}),e.jsx('button',{type:'submit',className:'primary',disabled:busy,children:busy?'در حال ذخیره…':saved?'ذخیره شد ✓':'ذخیره مشخصات'})]}):e.jsx('p',{children:message?'':'در حال دریافت مشخصات…'}),message&&e.jsx('p',{role:'alert',style:{color:'#b42318'},children:message})]}),e.jsx(og,{profile})]})
}
// Keep a direct in-document settings route in the native desktop, rather than nesting a utility iframe.
const navFile='dist/web/photobridge-r1126-desktop-navigation.js'
let nav=fs.readFileSync(navFile,'utf8')
nav=one(nav,"  const page=utilityPages[kind];if(!page)return false;","  const page=utilityPages[kind];if(!page)return false;\n  if(kind==='settings'&&window.photoBridgeQueue){if(window.pb2311Profile){window.pb2311Profile();return true}const u=new URL(location.href);if(!u.pathname.startsWith('/photographer/settings')){try{sessionStorage.setItem('pb2308SettingsReturn',u.pathname+u.search+u.hash)}catch{}u.pathname='/photographer/settings/location';for(const key of ['pbDesktopPanel','pbLabChooser','pbEntryDone','workspace','completeProfile','pbCrmTab','pbStorePanel'])u.searchParams.delete(key);history.pushState(history.state,'',u.pathname+u.search);window.dispatchEvent(new PopStateEvent('popstate'));}return true;}")
// Keep the native queue in the top document. Cover the route change before hiding the current panel.
const crmNavigation="  if(key==='crm'||key==='calendar'){open(key);return;}"
nav=one(nav,crmNavigation,`  if(key==='print'&&window.photoBridgeQueue){
   if(document.getElementById('pb2313PrintLoad'))return;
   const overlay=document.createElement('div');
   overlay.id='pb2313PrintLoad';
   overlay.setAttribute('role','status');
   overlay.setAttribute('aria-label','در حال آماده‌سازی چاپ');
   overlay.style.cssText='position:fixed;inset:0;z-index:2147483646;background:#eff4ff';
   const position=()=>overlay.style.top=Math.ceil(chrome?.getBoundingClientRect().bottom||90)+'px';
   position();
   window.pb2287Brand?.(overlay.attachShadow({mode:'open'}),0);
   document.body.append(overlay);
   closePanels();
   const target='/photographer/orders/flow?workspace=print&pbLabChooser=1';
   if(location.pathname+location.search!==target){
    history.pushState(null,'',target);
    window.dispatchEvent(new PopStateEvent('popstate'));
   }
   schedule();
   const start=performance.now();
   function check(){
    position();
    const chooser=document.querySelector('#pbR99LabChooser[data-pb2248-ready]');
    if(selected||!chrome?.isConnected||location.pathname!=='/photographer/orders/flow'||performance.now()-start>12000||
      (chooser?.offsetWidth&&performance.now()-start>550)){
     overlay.remove();return;
    }
    requestAnimationFrame(check);
   }
   requestAnimationFrame(check);
   return;
  }
`+crmNavigation)
save(navFile,nav)
const settingsPath='dist/web/photobridge-r1635-photographer-inline-settings.js'
let settings=fs.readFileSync(settingsPath,'utf8')
settings=one(settings,' function sync(){',`
 window.pb2311Profile=()=>open('location')
 function sync(){`)
settings=one(settings,'  if(!row)return;',`  if(!row)return;
  const actions=header.querySelector('.pb1124PrimaryActions')
  if(actions&&!actions.querySelector('.pb2311Gear')){
   const gear=document.createElement('button')
   gear.type='button';gear.className='pb2311Gear';gear.title='تنظیمات عکاسی'
   gear.setAttribute('aria-label',gear.title)
   gear.style.cssText='display:grid;place-items:center;flex:none;width:38px;height:38px;border:1px solid #d5e0f3;border-radius:12px;background:white;color:#365582;cursor:pointer;padding:7px'
   gear.innerHTML='<svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="M10 2h4l.6 2.7 2 .9 2.4-1.3 2.2 3.6-2 2v3.9l2 2-2.2 3.7-2.4-1.2-2 .9L14 22h-4l-.6-2.8-2-.9L5 19.5l-2.2-3.7 2-2V10l-2-2L5 4.3l2.4 1.3 2-.9Z"/><circle cx="12" cy="12" r="3.3"/></svg>'
   gear.onclick=window.pb2311Profile;actions.prepend(gear)
  }`)
settings=one(settings,"if(header.querySelector('.pb1126MainNav>button.active')", "if(selected!=='location'&&header.querySelector('.pb1126MainNav>button.active')")
settings=one(settings,'  if(nav.children.length!==options.length||options.some','  const visible=options.filter(item=>item.key!=="location");if(nav.children.length!==visible.length||visible.some')
settings=one(settings,'for(const item of options){','for(const item of visible){')
settings=one(settings,"doc.querySelector('.photographerLocationSettings')","doc.querySelector('.pb2308ProfilePage,.photographerLocationSettings')")
save(settingsPath,settings)
// Preserve legacy URL prefix assertions and append release token.
save(index,fs.readFileSync(index,'utf8').replace(/(photobridge-(?:r1635-photographer-inline-settings|public-nav-v625)\.js\?[^"]+)/g,'$1&r2311=1&r2314=1').replace('<head>','<head><script src="/pb-photo-offline.js?v=2325"></script>').replace(/(photobridge-r1126-desktop-navigation\.js\?[^"]+)/g,'$1&r2309=1&r2311=1&r2312=1&r2313=1&r2314=1').replace(/(index-UIRefine-v655-r84\.js\?[^"]+)/g,'$1&r2309=1&r2311=1&r2312=1&r2313=1&r2314=1'))

const crmPage='dist/web/customer-crm.html'
save(crmPage,one(fs.readFileSync(crmPage,'utf8'),'<head>','<head><script src="/pb-photo-offline.js?v=2325"></script>'))
save(server,s)
// The Windows photographer application has its own entry point. Keep web portal links intact.
w=one(w,'e.jsxs("a",{className:"unifiedLoginBrand",href:"/"','e.jsxs("a",{className:"unifiedLoginBrand",href:k||E||!window.photoBridgeQueue?"/":undefined')
const footer='e.jsxs("div",{className:"authFooterLinks",children:[!k&&!E&&e.jsx("a",{href:"/photographer/signup"'
w=one(w,footer,'(k||E||!window.photoBridgeQueue)&&'+footer)
save(web,w)
