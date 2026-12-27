import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const s=fs.readFileSync('dist/api/server.js','utf8');
const w=fs.readFileSync('dist/web/assets/index-UIRefine-v655-r84.js','utf8');
const slice=(source,a,b)=>{
 const i=source.indexOf(a),j=source.indexOf(b,i+a.length);
 assert.ok(i>=0&&j>i,'Missing anchors: '+a+' / '+b);
 return source.slice(i,j);
};
const legacy=slice(s,"if (req.method === 'POST' && registerInvite) {","const verifyInvite");
const code=slice(s,"if (req.method === 'POST' && url.pathname === '/api/public/photographer-signup')","if (req.method === 'POST' && url.pathname === '/api/public/photographer-signup/verify')");
const helper=slice(s,'async function pb2343LabInviteName','async function pb2267CompleteLegacyInvite');
const normalizeMobile=value=>String(value||'').replace(/\D/g,'');
const nameFor=new Function('normalizeMobile',helper+';return pb2343LabInviteName')(normalizeMobile);
const AsyncFunction=Object.getPrototypeOf(async function(){}).constructor;
const number='09123456789',labId='lab-test',pass='new-password-123';
const named={target_name:'آتلیه آزمایشی'};
const def={id:'invite-id',lab_id:labId,issuer_lab_id:labId,issuer_type:'lab',code:'PB-TEST01',target_mobile:number,active:true,lab_active:true};
async function submit(kind,{body={},invite={},identity=null,stored=named,bindingOK=true,missing=false}={}){
 let challenge=null; const req={method:'POST'},res={};
 const inv={...def,...invite};
 const pool={query:async(sql,params)=>{
  if(sql.includes('JOIN labs l ON l.id=i.lab_id'))return {rowCount:missing?0:1,rows:missing?[]:[inv]};
  if(sql.includes('SELECT target_name,accounting_external_name')){
   assert.deepEqual(params,[labId,number]);
   return {rowCount:stored?1:0,rows:stored?[stored]:[]};
  }
  if(sql.includes('FROM lab_memberships'))return {rowCount:0,rows:[]};
  throw Error('Unexpected query '+sql);
 }};
 const deps={req,res,pool,
  credentialRows:async(db,m,lock,invite)=>{assert.equal(m,number);assert.equal(invite,true);return identity?[identity]:[]},
  invitePasswordRequired:rows=>!rows.some(r=>r.mobile_verified_at),
  signupSmsIdentity:(rows,id)=>{assert.equal(id,identity.id);return identity},registerInvite:['','token-1'],url:{pathname:'/api/public/photographer-signup'},
  bodyJson:async()=>({inviteCode:def.code,mobile:number,password:pass,...body}),
  sendJson:(_res,status,data)=>({status,...data}),normalizeMobile,normalizeDigits:String,
  normalizePhotographerInviteCode:String,photographerInviteByCode:async()=>missing?null:inv,
  photographerInviteUsable:x=>x.active,photographerInviteMobileBindingValid:()=>bindingOK,
  photographerIdentityByMobile:async()=>identity,labInviteExistingAccount:x=>Boolean(x?.existingPhotographer),
  optionalLatLng:()=>({lat:null,lng:null}),isValidIranLocation:()=>false,pb2343LabInviteName:nameFor,
  createSignupMobileChallenge:async(type,mobile,payload,password)=>{challenge={type,mobile,payload,password};return {challengeId:'otp-pending'};}
 };
 const reply=await new AsyncFunction(...Object.keys(deps),kind==='legacy'?legacy:code)(...Object.values(deps));
 return {reply,challenge};
}
test('legacy direct link accepts only password, takes lab name, creates OTP challenge',async()=>{
 const x=await submit('legacy',{invite:{target_name:'استودیو لابراتوار'},body:{name:'نام ارسالی مرورگر',mobile:''}});
 assert.equal(x.reply.status,202);assert.equal(x.reply.verificationRequired,true);
 assert.equal(x.challenge.payload.name,'استودیو لابراتوار');assert.equal(x.challenge.password,pass);
 for(const key of ['province','city','birthJalali','locationAddress'])assert.equal(x.challenge.payload[key],'');
 assert.equal(x.challenge.payload.locationLat,null);assert.equal(x.challenge.payload.locationLng,null);
});
test('code and SMS link accept minimal fields, never overwrite lab name with client data',async()=>{
 for(const body of [{},{mobileBinding:'sms-binding',name:'نام اشتباه'}]){
  const x=await submit('code',{body});assert.equal(x.reply.status,202);assert.equal(x.reply.verificationRequired,true);
  assert.equal(x.challenge.payload.name,named.target_name);assert.equal(x.challenge.payload.quickLab,true);
  assert.equal(x.challenge.payload.birthJalali,'');assert.equal(x.challenge.payload.locationLat,null);
  assert.equal(x.challenge.password,pass);
 }
});
test('targeted metadata and placeholder fallback remain scoped; missing name is nonblocking',async()=>{
 const x=await submit('code',{stored:null,invite:{target_mobile:number,metadata:{targetName:'نام دعوت'}}});
 assert.equal(x.challenge.payload.name,'نام دعوت');
 const y=await submit('code',{stored:null,invite:{target_mobile:null,metadata:{targetName:'نام شخص دیگر'}}});
 assert.equal(y.challenge.payload.name,'عکاس');
 const z=await nameFor({query:async()=>({rows:[]})},{issuer_lab_id:labId},number,{name:'آتلیه ثبت‌شده'});
 assert.equal(z,'آتلیه ثبت‌شده');
});
test('invalid invite, wrong mobile, invalid SMS binding and short password never start OTP',async()=>{
 for(const kind of ['legacy','code']){
  for(const opts of [{missing:true},{invite:{active:false}},{body:{mobile:'09111111111'}},{body:{password:'short'}}]){
   const x=await submit(kind,opts);assert.equal(x.reply.status,400);assert.equal(x.challenge,null);
  }
 }
 const x=await submit('code',{body:{mobileBinding:'invalid'},bindingOK:false});
 assert.equal(x.reply.error,'invite_mobile_binding_invalid');assert.equal(x.challenge,null);
});
test('existing account uses its existing identity and no replacement password',async()=>{
 const identity={id:'existing-account',existingPhotographer:true,active:true};
 for(const kind of ['legacy','code']){
  const x=await submit(kind,{identity,body:{password:'do-not-replace'}});
  assert.equal(x.reply.status,202);assert.equal(x.challenge.payload.existingAccount,true);
  assert.equal(x.challenge.payload.existingUserId,identity.id);assert.notEqual(x.challenge.password,'do-not-replace');
 }
});
test('invalid OTP aborts legacy and code verification before any account or session write',async()=>{
 const legacyVerify=slice(s,'async function pb2267CompleteLegacyInvite','async function completePublicPhotographerSignupVerification');
 const i=s.indexOf('async function completePublicPhotographerSignupVerification');
 const j=s.indexOf('\nasync function ',i+20);
 assert.ok(j>i);
 const codeVerify=s.slice(i,j);
 for(const [text,fn,args] of [[legacyVerify,'pb2267CompleteLegacyInvite',['token-1','id','000000',{}]],[codeVerify,'completePublicPhotographerSignupVerification',['id','000000',0]]]){
  const calls=[];
  const pool={connect:async()=>({query:async(q)=>{calls.push(q);assert.ok(q==='BEGIN'||q==='ROLLBACK',q);return {}},release(){}})};
  const verify=new Function('pool','lockAndVerifySignupChallenge','sendJson',text+';return '+fn)(pool,async()=>{throw Object.assign(Error('invalid_otp'),{status:400})},(_res,status,data)=>({status,...data}));
  if(fn==='pb2267CompleteLegacyInvite')assert.equal((await verify(...args)).error,'invalid_otp');
  else await assert.rejects(verify(...args),/invalid_otp/);
  assert.deepEqual(calls,['BEGIN','ROLLBACK']);
 }
});
test('new lab UI has only password/mobile fields; deferred profile is available after login',()=>{
 const direct=slice(w,'Me("/api/invitations/public/"+t)','function lw({token:t})');
 assert.ok(direct.includes('className:"inviteIdentityGrid",children:[e.jsxs("label",{children:["موبایل"'));
 for(const old of ['نام عکاس",e.jsx("input"','pbR1557InviteBirthday','انتخاب استان','تکرار رمز عبور",e.jsx(za'])assert.ok(!direct.includes(old),old);
 assert.ok(w.includes('quickLab||!(T||E?.invite)?[]:['));
 assert.ok(w.includes('name:J||quickLab?"":l.name'));
 assert.ok(!w.includes('if(quickLab&&!J&&!l.name.trim())'));
 assert.ok(w.includes('PB2308ProfilePage'));
 assert.ok(w.includes('تکمیل اطلاعات عکاسی'));
 const html=fs.readFileSync('dist/web/index.html','utf8');
 assert.equal((html.match(/labInvite=r2343/g)||[]).length,3);
});

test('deleted photographer uses quick lab flow for code and SMS while keeping rejoin binding',async()=>{
 const identity={id:'returning',active:true,existingPhotographer:false,adminDeletedPhotographer:{userId:'returning',name:'previous'}}
 assert.equal((await submit('code',{identity,body:{password:'short'}})).reply.error,'password_too_short')
 for(const body of [{},{mobileBinding:'sms-binding'}]){
  const x=await submit('code',{identity,body})
  assert.equal(x.reply.status,202)
  assert.equal(x.challenge.payload.quickLab,true)
  assert.equal(x.challenge.payload.rejoinUserId,identity.id)
  assert.equal(x.challenge.payload.rejoinAfterAdminDeletion,true)
 }
 assert.ok(!w.includes('==="lab"&&!E?.rejoiningAccount?.required'))
})

test('verified shared identity can request OTP with empty password after photographer removal',async()=>{
 const identity={id:'shared',active:true,mobile_verified_at:'2026-01-01',existingPhotographer:false,adminDeletedPhotographer:{userId:'shared',name:'previous'}}
 for(const body of [{password:''},{password:'',mobileBinding:'sms-binding'}]){
  const x=await submit('code',{identity,body})
  assert.equal(x.reply.status,202)
  assert.equal(x.reply.verificationRequired,true)
  assert.equal(x.challenge.payload.rejoinUserId,'shared')
  assert.equal(x.challenge.password,'')
 }
})
