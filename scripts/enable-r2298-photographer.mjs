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
s=section(s,"if (req.method === 'POST' && registerInvite) {","const verifyInvite",part=>{
 part=one(part,"if (!/^(13|14)","const quickLab=b.quickLab===true;\n        if(!quickLab){\n        if (!/^(13|14)")
 part=one(part,'if (!existingUser && password.length < 8)','}\n        if (!existingUser && password.length < 8)')
 part=one(part,"String(requestedName || inv.target_name || '')","String(requestedName || inv.target_name || (quickLab?'عکاس':''))")
 return one(part,"{ token, name, province, city, birthJalali, locationLat: location.lat, locationLng: location.lng, locationAddress, existingAccount: false",
 "{ token, name, province, city, birthJalali, locationLat: location?.lat, locationLng: location?.lng, locationAddress, ...(quickLab?{quickLab:true,province:'',city:'',locationLat:null,locationLng:null,locationAddress:'',birthJalali:''}:{}), existingAccount: false")
})
s=section(s,'async function pb2267CompleteLegacyInvite','async function completePublicPhotographerSignupVerification',part=>{
 part=one(part,'if (!/^(13|14)','if (!p.quickLab && !/^(13|14)')
 part=one(part,'if (!name || !isValidIranLocation(province, city) || location === null || location.lat === null || location.lng === null)','if (!name || (!p.quickLab && (!isValidIranLocation(province, city) || location === null || location.lat === null || location.lng === null)))')
 part=one(part,'location_lat=$2,location_lng=$3,location_address=COALESCE','location_lat=COALESCE($2,location_lat),location_lng=COALESCE($3,location_lng),location_address=COALESCE')
 return one(part,'await c.query(`UPDATE photographer_profiles SET birth_jalali=$2','if(birthJalali)await c.query(`UPDATE photographer_profiles SET birth_jalali=$2')
})
w=section(w,'Me("/api/invitations/public/"+t)','function lw({token:t})',part=>{
 part=section(part,'if(!O){if(!r.name.trim())','S(!0);try{const fe=',()=> 'if(!O&&!window.pbSignupExisting?.(r.mobile)&&r.password.length<8)return I("رمز عبور باید حداقل ۸ کاراکتر باشد.");')
 part=one(part,'{...r,birthJalali:String(r.birthJalali','{...r,quickLab:true,confirmPassword:r.password,birthJalali:String(r.birthJalali')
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
 part=one(part,"if (!existingPhotographer) {\n            if (!name)",`const quickLab = inv.issuer_type==='lab' && !!inv.issuer_lab_id && !existingPhotographer && !adminDeletedPhotographer && !name;
        if(quickLab && !existing && password.length<8) return sendJson(res,400,{error:'password_too_short'});
        if (!existingPhotographer && !quickLab) {
            if (!name)`)
 return one(part,'{ inviteCode, name, province, city, locationLat: location.lat, locationLng: location.lng, locationAddress, ...profilePayload,',
 `{ inviteCode, name, province, city, locationLat: location?.lat, locationLng: location?.lng, locationAddress, ...profilePayload,
 ...(quickLab?{quickLab:true,name:'عکاس',province:'',city:'',locationLat:null,locationLng:null,locationAddress:'',birthJalali:''}:{}),`)
})
s=section(s,'async function completePublicPhotographerSignupVerification','const officePreregistration =',part=>{
 part=one(part,'const rawLat = Number(p.locationLat), rawLng = Number(p.locationLng)',`const quickLab = p.quickLab===true && inv.issuer_type==='lab' && !!inv.issuer_lab_id && !adminDeletedPhotographer && !existingPhotographer;
        const rawLat = p.locationLat==null?NaN:Number(p.locationLat), rawLng = p.locationLng==null?NaN:Number(p.locationLng)`)
 part=one(part,'else if (!name || !isValidIranLocation(province, city) || lat === null || lng === null)','else if (!name || (!quickLab && (!isValidIranLocation(province, city) || lat === null || lng === null)))')
 return one(part,'if(!existingPhotographer&&!/^(13|14)','if(!quickLab&&!existingPhotographer&&!/^(13|14)')
})
s=one(s,"    if (req.method === 'PUT' && url.pathname === '/api/photographer/profile/avatar')",String.raw`
    if (url.pathname === '/api/photographer/optional-profile' && ['GET','PUT'].includes(req.method)) {
        if(!a || requestPortal(req)!=='photographer' || !requireRole(a,'customer'))
            return sendJson(res,403,{error:'photographer_auth_required'});
        if(req.method==='GET'){
            const q=await pool.query('SELECT studio_name,province,city,birth_jalali FROM photographer_profiles WHERE user_id=$1',[a.userId]);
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
w=one(w,'J=(E==null?void 0:E.existingAccount)||null,me=',`quickLab=(T?.issuerType||E?.invite?.issuerType)==="lab"&&!E?.rejoiningAccount?.required,J=(E==null?void 0:E.existingAccount)||null,me=`)
w=one(w,'e.jsxs("label",{children:["کد دعوت",e.jsx("input",{value:l.inviteCode','!(quickLab&&o)&&e.jsxs("label",{children:["کد دعوت",e.jsx("input",{value:l.inviteCode')
w=one(w,'"دعوتنامه و اطلاعات عکاسی"','quickLab?"عضویت سریع در لابراتوار":"دعوتنامه و اطلاعات عکاسی"')
w=one(w,'inviteCode:l.inviteCode,name:J?"":l.name','inviteCode:l.inviteCode,name:J||quickLab?"":l.name')
w=one(w,'!J&&!window.pbSignupExisting?.(l.mobile)','!quickLab&&!J&&!window.pbSignupExisting?.(l.mobile)')
w=one(w,'"اطلاعات عکاسی را کامل کنید و شماره موبایل خود را تأیید کنید."','quickLab?"شماره موبایل را تأیید کنید. تکمیل اطلاعات عکاسی بعد از ورود اختیاری است.":"اطلاعات عکاسی را کامل کنید و شماره موبایل خود را تأیید کنید."')
w=section(w,'!w&&e.jsxs(e.Fragment,{children:[e.jsxs("label",{children:["نام عکاسی / آتلیه"','e.jsxs("label",{children:["شماره موبایل"',part=>part.replace('children:[','children:[...(quickLab?[]:[')+']),')
w=one(w,'e.jsxs("label",{children:["تکرار رمز",e.jsx(za,{value:l.confirmPassword','!quickLab&&e.jsxs("label",{children:["تکرار رمز",e.jsx(za,{value:l.confirmPassword')
w=one(w,'const PB1863progress=x.useRef',`const PB2303descriptor=(snapshot,owner,lab)=>({id:snapshot.id,owner:String(owner),lab,settings:snapshot.settings,files:snapshot.groups.flatMap(group=>group.files.map(file=>({id:file.serverId,checksum:file.checksum,payload:PB1854payload(group,file)})))});const PB1863progress=x.useRef`)
w=one(w,'manager.contextLab=lab;PB1854manager',`manager.contextOwner=String(owner);manager.contextLab=lab;
  const native=window.photoBridgeQueue,current=manager.snapshot();
  if(native?.hasCommitted&&current&&!current.orderId&&current.groups.some(g=>g.files.length)&&await native.hasCommitted(PB2303descriptor(current,owner,lab))){
   try{await manager.finishNative(current)}catch{await manager.restore();if(manager.snapshot()?.id===current.id){if(mounted)PB1854setInitError('این سفارش در صف ویندوز است. وضعیت آن را در اعلان‌ها بررسی کنید.');return}}
  }
  if(!mounted)return;PB1854manager`)
w=one(w,'const result=await manager.run(PB1854payload',`
  if(window.photoBridgeQueue && !manager.snapshot()?.orderId && !ids && !yg()){
    const queue=window.photoBridgeQueue;
    PB2306handoff.current=true;
    try{
    await manager.selection(E.current,{delivery:Z,priority:Se},{claim:true});
    const snapshot=manager.snapshot(), files=snapshot.groups.flatMap(group=>group.files.map(file=>({group,file})));
    const descriptor=PB2303descriptor(snapshot,manager.contextOwner,manager.contextLab);
    if(!queue.hasCommitted||!await queue.hasCommitted(descriptor)){
    const batch=await queue.begin({id:snapshot.id,owner:manager.contextOwner,lab:manager.contextLab,labName:String(t?.lab?.name||''),count:files.length,settings:snapshot.settings});
    const selected=new Map(E.current.flatMap(g=>g.files.map(f=>[f.id,f.file])));
    for(const {group,file} of files){
      const blob=selected.get(file.id);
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
w=one(w,"if(W){ce();return}const manager=PB1854manager.current;","if(W){const native=window.photoBridgeQueue,active=PB1854manager.current,snap=active?.snapshot();ce();if(native?.cancel&&snap)try{await native.cancel({id:snap.id,owner:active.contextOwner,lab:active.contextLab})}catch(error){Ze(window.PB1854PrintRecovery.failure(error).reason)}return}const manager=PB1854manager.current;")
w=one(w,"try{await manager.discard();if(PB1854manager.current!==manager)return;for(const group of E.current)","try{const snap=manager.snapshot();if(window.photoBridgeQueue?.cancel&&snap){const result=await window.photoBridgeQueue.cancel({id:snap.id,owner:manager.contextOwner,lab:manager.contextLab});if(result.alreadySubmitted){Ze('این سفارش قبلاً ثبت شده است؛ فهرست سفارش‌ها را بررسی کنید.');return}}await manager.discard();if(PB1854manager.current!==manager)return;for(const group of E.current)")
w=one(w,"session=session||{id:uuid(),state:'queued'","session=(session?.state==='empty'?null:session)||{id:uuid(),state:'queued'")
w=one(w,'function ej({d:t,onDone:a,','function ej({d:t,onDone:a,onNativeQueued,')
w=one(w,'onDone:()=>{ae(1),Ze("flow"),De(_e)}','onNativeQueued:()=>{ae(1);Ze("flow");Fe("orders");history.replaceState(null,"",Au("orders","flow")+(new URLSearchParams(location.search).get("workspace")==="print"?"?workspace=print":""));window.dispatchEvent(new PopStateEvent("popstate"))},onDone:()=>{ae(1),Ze("flow"),De(_e)}')
w=one(w,'id:"photographerRoleHeaderV710",ref:c,','id:"photographerRoleHeaderV710",ref:c,')
w=one(w,'children:[e.jsxs("div",{className:"workspaceIdentity photographerHeaderIdentity"','children:[window.photoBridgeQueue?.desktopInfo&&e.jsx(PB2306DesktopStatus,{}),e.jsxs("div",{className:"workspaceIdentity photographerHeaderIdentity"')
w+='\n;'+PB2306DesktopStatus.toString()+'\n'
function PB2306DesktopStatus(){
 const [info,setInfo]=x.useState(null)
 x.useEffect(()=>{let alive=true;const refresh=()=>window.photoBridgeQueue.desktopInfo().then(value=>{if(alive)setInfo(value)}).catch(()=>{});void refresh();const timer=setInterval(refresh,5000);return()=>{alive=false;clearInterval(timer)}},[])
 if(!info)return null
 return e.jsxs('div',{className:'pb2306DesktopStatus',style:{position:'absolute',top:2,left:'50%',transform:'translateX(-50%)',display:'flex',alignItems:'center',gap:7,fontFamily:'Vazirmatn, sans-serif',fontSize:10,fontWeight:600,color:'#536582',whiteSpace:'nowrap',pointerEvents:'none',zIndex:2},children:[e.jsx('span',{dir:'ltr',children:'V '+info.version}),e.jsx('span',{style:{color:info.online?'#16804a':'#b45309'},children:info.online?'● آنلاین':'● آفلاین'})]})
}
w+='\n;('+profile.toString()+')();\n'
function profile(){
 if(!location.pathname.startsWith('/photographer')||location.pathname.includes('/signup'))return
 const endpoint='/api/photographer/optional-profile'
 const style=document.createElement('style');style.textContent=`
 #pbOptionalProfile,#pbOptionalProfile *{box-sizing:border-box;font-family:Vazirmatn,Tahoma,sans-serif}
 #pbOptionalProfile{position:fixed;z-index:1200;direction:rtl;color:#1d3557;font-size:13px;line-height:1.9}
 #pbOptionalProfile.pbProfilePrompt{left:24px;bottom:70px;width:min(390px,calc(100vw - 40px));background:white;border:1px solid #dce6f5;border-radius:18px;box-shadow:0 12px 40px #173b6326;overflow:hidden}
 #pbOptionalProfile.pbProfileModal{inset:0;background:#16304a66;display:grid;place-items:center;padding:18px}
 #pbOptionalProfile .pbProfileSheet{width:min(620px,100%);max-height:90vh;overflow:auto;background:white;border:1px solid #dce6f5;border-radius:20px;box-shadow:0 20px 65px #173b6333}
 #pbOptionalProfile header{background:linear-gradient(120deg,#2454bb,#3779db);color:white;padding:15px 20px;display:flex;align-items:center;justify-content:space-between;gap:12px}
 #pbOptionalProfile h3{font-size:16px;margin:0;color:inherit}#pbOptionalProfile p{margin:0}
 #pbOptionalProfile .pbProfileContent{padding:20px}
 #pbOptionalProfile .pbProfileGrid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px;margin:16px 0}
 #pbOptionalProfile label{display:grid;gap:5px;font-weight:600;color:#233f65}
 #pbOptionalProfile input{width:100%;min-height:44px;border:1px solid #d5dfed;background:#f8faff;border-radius:11px;padding:8px 12px;color:#172b4d;outline:none}
 #pbOptionalProfile input:focus{border-color:#3275db;box-shadow:0 0 0 3px #3275db18}
 #pbOptionalProfile .pbProfileActions{display:flex;gap:10px;justify-content:flex-end;margin-top:16px}
 #pbOptionalProfile button{min-height:40px;border:0;border-radius:10px;padding:8px 14px;cursor:pointer;font-weight:700}
 #pbOptionalProfile .pbProfilePrimary{background:#285ed3;color:white}#pbOptionalProfile .pbProfileSecondary{background:#eef3fa;color:#284469}
 #pbOptionalProfile .pbProfileClose{background:#ffffff24;color:white;min-height:32px;padding:3px 12px}
 #pbOptionalProfile output{display:block;color:#a33b27;font-size:12px}
 @media(max-width:520px){#pbOptionalProfile .pbProfileGrid{grid-template-columns:1fr}#pbOptionalProfile.pbProfilePrompt{left:12px;bottom:86px;width:calc(100vw - 24px)}}
 `;document.head.append(style)
 async function show(){
  const data=await Me(endpoint)
  if(!data||document.getElementById('pbOptionalProfile'))return
  const editing=location.search.includes('completeProfile=1')
  if(!editing&&(data.studio_name!=='عکاس'||data.province&&data.city&&data.birth_jalali||sessionStorage.pbProfileLater))return
  const card=document.createElement('aside');card.id='pbOptionalProfile';card.dir='rtl'
  const close=()=>{sessionStorage.pbProfileLater='1';card.remove();if(location.search.includes('completeProfile=1')){const url=new URL(location.href);url.searchParams.delete('completeProfile');history.replaceState(history.state,'',url)}}
  function openForm(){
   card.className='pbProfileModal';card.setAttribute('role','dialog');card.setAttribute('aria-modal','true')
   card.innerHTML='<section class="pbProfileSheet"><header><h3>تکمیل اطلاعات عکاسی</h3><button type="button" class="pbProfileClose" aria-label="بستن">×</button></header><form class="pbProfileContent"><p>اطلاعات خود را به‌مرور تکمیل کنید. تکمیل نکردن موارد اختیاری مانع استفاده از برنامه نیست.</p><div class="pbProfileGrid"><label style="grid-column:1/-1">نام عکاسی / آتلیه<input required name="studio" maxlength="140" autocomplete="organization"></label><label>استان<input name="province" placeholder="استان محل فعالیت"></label><label>شهر<input name="city" placeholder="شهر محل فعالیت"></label><label style="grid-column:1/-1">تاریخ تولد شمسی (اختیاری)<input name="birth" placeholder="۱۳۷۰/۰۱/۰۱" dir="ltr"></label></div><output role="status"></output><div class="pbProfileActions"><button type="button" class="pbProfileSecondary">بعداً تکمیل می‌کنم</button><button class="pbProfilePrimary" type="submit">ذخیره اطلاعات</button></div></form></section>'
   const form=card.querySelector('form')
   for(const [key,value] of Object.entries({studio:data.studio_name,province:data.province,city:data.city,birth:data.birth_jalali}))form.elements[key].value=value||''
   card.querySelector('.pbProfileClose').onclick=close;card.querySelector('.pbProfileSecondary').onclick=close
   form.onsubmit=async event=>{
    event.preventDefault();const btn=form.querySelector('[type=submit]'),out=form.querySelector('output');btn.disabled=true;btn.textContent='در حال ذخیره…';out.textContent=''
    const {studio,province,city,birth}=Object.fromEntries(new FormData(form))
    try{await Me(endpoint,{method:'PUT',body:JSON.stringify({name:studio,province,city,birth})});close()}
    catch{out.textContent='ذخیره انجام نشد؛ استان و شهر، تاریخ تولد یا ارتباط اینترنت را بررسی کنید.';btn.disabled=false;btn.textContent='ذخیره اطلاعات'}
   }
  }
  if(editing)openForm()
  else{card.className='pbProfilePrompt';card.innerHTML='<header><h3>اطلاعات حساب عکاسی</h3><button class="pbProfileClose" aria-label="بستن">×</button></header><div class="pbProfileContent"><p>برای تکمیل حساب عکاسی، اطلاعات خود را در فرصت مناسب وارد کنید.</p><div class="pbProfileActions"><button class="pbProfileSecondary">بعداً</button><button class="pbProfilePrimary">تکمیل اطلاعات</button></div></div>';card.querySelector('.pbProfileClose').onclick=close;card.querySelector('.pbProfileSecondary').onclick=close;card.querySelector('.pbProfilePrimary').onclick=openForm}
  document.body.append(card)
 }
 show().catch(()=>{})
}
save(server,s)
save(web,w)
