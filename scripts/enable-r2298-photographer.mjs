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
            const q=await pool.query('SELECT studio_name,province,city,birth_jalali,location_lat,location_lng,location_address FROM photographer_profiles WHERE user_id=$1',[a.userId]);
            return sendJson(res,200,q.rows[0]||null);
        }
        const b=await bodyJson(req),name=String(b.name||'').trim(),province=String(b.province||'').trim(),city=String(b.city||'').trim(),birth=normalizeDigits(String(b.birth||'').trim());
        if(!name||name.length>140||((province||city)&&!isValidIranLocation(province,city))||
           (birth&&!/^(13|14)\d{2}\/(0[1-9]|1[0-2])\/(0[1-9]|[12]\d|3[01])$/.test(birth)))
            return sendJson(res,400,{error:'invalid_fields'});
        // Global, role-scoped studio location. An omitted location preserves the existing coordinates.
        const hasPoint=b.locationLat!=null||b.locationLng!=null;
        const lat=hasPoint?Number(b.locationLat):null,lng=hasPoint?Number(b.locationLng):null;
        const address=b.locationAddress==null?null:String(b.locationAddress).trim();
        if((hasPoint&&(b.locationLat==null||b.locationLng==null||b.locationLat===''||b.locationLng===''||!Number.isFinite(lat)||!Number.isFinite(lng)||lat < -90||lat > 90||lng < -180||lng > 180))||(address!==null&&address.length>1000))
            return sendJson(res,400,{error:'invalid_location'});
        const q=await pool.query("UPDATE photographer_profiles SET studio_name=$2,province=$3,city=$4,birth_jalali=COALESCE(NULLIF($5,''),birth_jalali),location_lat=COALESCE($6,location_lat),location_lng=COALESCE($7,location_lng),location_address=COALESCE($8,location_address),updated_at=now() WHERE user_id=$1",[a.userId,name,province,city,birth,lat,lng,address]);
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
w=one(w,'children:[e.jsxs("div",{className:"workspaceIdentity photographerHeaderIdentity"','children:[e.jsx(PB2307Profile,{route:Se,profile:p.profile,labId:_e}),e.jsxs("div",{className:"workspaceIdentity photographerHeaderIdentity"')
w+='\n;'+PB2307Profile.toString()+'\n'
function PB2307Profile({route,profile,labId}){
 const [data,setData]=x.useState(null),[open,setOpen]=x.useState(false),[later,setLater]=x.useState(false),[busy,setBusy]=x.useState(false),[message,setMessage]=x.useState(''),[point,setPoint]=x.useState(null),[address,setAddress]=x.useState('')
 const eligible=['orders','labs'].includes(route),endpoint='/api/photographer/optional-profile'
 x.useEffect(()=>{if(!eligible)return;let alive=true;Me(endpoint).then(v=>{if(alive&&v){setData(v);setLater(sessionStorage.pbProfileLater==='1')}}).catch(()=>{});return()=>{alive=false}},[eligible])
 x.useEffect(()=>{if(!eligible)setOpen(false)},[eligible])
 x.useEffect(()=>{if(!open)return;const key=ev=>{if(ev.key==='Escape'&&!busy)setOpen(false)};window.addEventListener('keydown',key);return()=>window.removeEventListener('keydown',key)},[open,busy])
 if(!eligible||!data)return null
 const valid=data?.location_lat!=null&&data?.location_lng!=null&&Ra(data.location_lat,data.location_lng)
 const missing=!data.studio_name||!data.province||!data.city||!data.birth_jalali||!valid
 const start=()=>{setPoint(valid?{lat:Number(data.location_lat),lng:Number(data.location_lng)}:null);setAddress(data.location_address||'');setMessage('');setOpen(true)}
 const close=()=>{if(!busy){setOpen(false);setLater(true);sessionStorage.pbProfileLater='1'}}
 const btn=(label,fn,primary=false)=>e.jsx('button',{type:'button',disabled:busy,onClick:fn,style:{font:'inherit',fontWeight:700,border:0,borderRadius:10,padding:'8px 14px',minHeight:38,background:primary?'#285ed3':'#eaf1fa',color:primary?'white':'#284469',cursor:'pointer'},children:label})
 const field=(label,name,placeholder)=>e.jsxs('label',{style:{display:'grid',gap:5,fontWeight:600},children:[label,e.jsx('input',{name,placeholder,value:data[name]||'',onChange:ev=>setData(old=>({...old,[name]:ev.target.value})),style:{font:'inherit',width:'100%',minHeight:42,border:'1px solid #d5dfed',background:'#f8faff',borderRadius:10,padding:'8px 10px'}})]})
 const submit=async ev=>{ev.preventDefault();if(busy)return;setBusy(true);setMessage('');try{
 const location=point?.lat!=null&&point?.lng!=null&&Ra(point.lat,point.lng)?{locationLat:point.lat,locationLng:point.lng,locationAddress:address}:{};
 await Me(endpoint,{method:'PUT',body:JSON.stringify({name:data.studio_name,province:data.province||'',city:data.city||'',birth:data.birth_jalali||'',...location})});
 setData(old=>({...old,...(location.locationLat!=null?{location_lat:location.locationLat,location_lng:location.locationLng,location_address:location.locationAddress}:{})}))
 setOpen(false);setLater(true);sessionStorage.pbProfileLater='1'
 }catch{setMessage('ذخیره کامل نشد؛ اطلاعات و اتصال را بررسی کنید.')}finally{setBusy(false)}}
 const actions={display:'flex',gap:8,justifyContent:'flex-end',marginTop:12}
 const prompt=!later&&missing&&!open?e.jsxs('div',{style:{position:'fixed',bottom:18,left:18,zIndex:1000,width:'min(350px,calc(100vw - 36px))',padding:14,background:'#fff',border:'1px solid #dce6f5',borderRadius:16,boxShadow:'0 10px 32px #173b6326',fontFamily:'Vazirmatn,sans-serif',direction:'rtl',color:'#1d3557'},children:[e.jsx('b',{children:'تکمیل اطلاعات عکاسی'}),e.jsx('p',{style:{margin:'6px 0',fontSize:12},children:'اطلاعات و موقعیت عکاسی را در یک پنجره تکمیل کنید.'}),e.jsxs('div',{style:actions,children:[btn('بعداً',close),btn('تکمیل اطلاعات',start,true)]})]}):null
 const modal=open?e.jsx('div',{role:'dialog','aria-modal':true,'aria-label':'اطلاعات و موقعیت عکاسی',style:{position:'fixed',inset:0,zIndex:20000,display:'grid',placeItems:'center',padding:16,background:'#172b4d66',direction:'rtl',fontFamily:'Vazirmatn,sans-serif'},children:e.jsxs('section',{style:{background:'#fff',borderRadius:18,width:'min(740px,100%)',maxHeight:'90vh',overflow:'auto',boxShadow:'0 20px 65px #173b6340',color:'#1d3557'},children:[e.jsxs('header',{style:{display:'flex',alignItems:'center',justifyContent:'space-between',padding:'12px 18px',background:'linear-gradient(120deg,#2454bb,#3779db)',color:'#fff'},children:[e.jsx('strong',{children:'اطلاعات و موقعیت عکاسی'}),btn('×',close)]}),e.jsxs('form',{onSubmit:submit,style:{padding:18},children:[e.jsx('p',{children:'تکمیل موارد اختیاری مانع استفاده از برنامه نیست.'}),e.jsxs('div',{style:{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(210px,1fr))',gap:12,marginBottom:16},children:[field('نام عکاسی / آتلیه','studio_name','نام عکاسی'),field('تاریخ تولد شمسی','birth_jalali','۱۳۷۰/۰۱/۰۱'),field('استان','province','استان'),field('شهر','city','شهر')]}),e.jsx(Nr,{compact:true,lat:point?.lat??undefined,lng:point?.lng??undefined,onChange:setPoint,onAddressChange:setAddress,province:data.province||'',city:data.city||'',title:'موقعیت عکاسی (اختیاری)'}),message&&e.jsx('p',{role:'alert',style:{color:'#b42318'},children:message}),e.jsxs('div',{style:actions,children:[btn('بعداً تکمیل می‌کنم',close),e.jsx('button',{type:'submit',disabled:busy,className:'primary',style:{font:'inherit',fontWeight:700,border:0,borderRadius:10,padding:'10px 16px',background:'#285ed3',color:'white'},children:busy?'در حال ذخیره…':'ذخیره اطلاعات'})]})]})]})}):null
 return e.jsxs(e.Fragment,{children:[btn('⚙ تنظیمات پروفایل',start),prompt,modal]})
}

save(server,s)
save(web,w)
