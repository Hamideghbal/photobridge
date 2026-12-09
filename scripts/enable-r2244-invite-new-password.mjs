import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {gzipSync,brotliCompressSync,constants} from 'node:zlib';
const read=p=>fs.readFileSync(p,'utf8');
const one=(s,a,b)=>{if(s.split(a).length!==2)throw Error('R2244 anchor '+a.slice(0,140));return s.replace(a,()=>b)};
function write(p,s){fs.writeFileSync(p,s);if(fs.existsSync(p+'.gz'))fs.writeFileSync(p+'.gz',gzipSync(s));if(fs.existsSync(p+'.br'))fs.writeFileSync(p+'.br',brotliCompressSync(s,{params:{[constants.BROTLI_PARAM_QUALITY]:5}}))}
const shared='dist/api/shared-credentials.js';
let s=read(shared);
s=one(s,'credentialRows(db,mobile,lock=false){','credentialRows(db,mobile,lock=false,inviteState=false){');
const inviteFields=",\n u.mobile_verified_at,u.account_deleted_at,u.public_retouch_enabled,pp.user_id photographer_profile_user_id,\n EXISTS(SELECT 1 FROM lab_memberships lm WHERE lm.user_id=u.id AND lm.role<>'customer') AS signup_has_lab_role,\n EXISTS(SELECT 1 FROM equipment_rental_shop_memberships rm WHERE rm.user_id=u.id AND rm.role<>'photographer') AS signup_has_rental_role,\n EXISTS(SELECT 1 FROM photographer_invite_redemptions pir WHERE pir.user_id=u.id) AS signup_redeemed,\n EXISTS(SELECT 1 FROM signup_mobile_verifications sv WHERE sv.status='used' AND right(regexp_replace(coalesce(sv.mobile,''),'[^0-9]','','g'),10)=right($1,10)) AS signup_verified_history,\n (EXISTS(SELECT 1 FROM lab_memberships lm JOIN invitations i ON i.lab_id=lm.lab_id AND right(regexp_replace(coalesce(i.target_mobile,''),'[^0-9]','','g'),10)=right($1,10) WHERE lm.user_id=u.id AND lm.role='customer' AND lm.active=false AND i.active=true AND i.uses=0)\n OR EXISTS(SELECT 1 FROM equipment_rental_shop_memberships rm WHERE rm.user_id=u.id AND rm.role='photographer')) AS signup_pending_invite";
s=one(s,'pp.password_hash photographer_password_hash FROM users u LEFT JOIN photographer_profiles pp','pp.password_hash photographer_password_hash${inviteState?'+JSON.stringify(inviteFields)+':""} FROM users u LEFT JOIN photographer_profiles pp');
s=one(s,'export function signupSmsIdentity(rows,preferredId){',`// R2244: an invitation placeholder is not a login account. Fail closed
// unless there is actual pre-registration evidence and no established identity.
export function pendingInviteCredential(row){
 return Boolean(row&&row.active===true&&row.signup_pending_invite===true&&row.platform_role==='user'&&!row.account_deleted_at&&!row.mobile_verified_at&&!row.photographer_enabled&&!row.photographer_profile_user_id&&!row.photographer_password_hash&&!row.public_retouch_enabled&&!row.signup_has_lab_role&&!row.signup_has_rental_role&&!row.signup_redeemed&&!row.signup_verified_history);
}
export function invitePasswordRequired(rows){
 return !rows.length||rows.every(pendingInviteCredential);
}
export function signupSmsIdentity(rows,preferredId){`);
s=one(s," const rows=await credentialRows(db,mobile),user=signupSmsIdentity(rows,payload.existingUserId||payload.existingCredentialUserId);\n if(!user)",` const rows=await credentialRows(db,mobile,false,['photographer','invite'].includes(kind)),user=signupSmsIdentity(rows,payload.existingUserId||payload.existingCredentialUserId);
 const claimPending=['photographer','invite'].includes(kind)&&!!user&&rows.every(pendingInviteCredential);
 if(claimPending){
  if(String(password||'').length<8||payload.existingAccount===true)throw fail('password_too_short',400);
  return {...payload,sharedCredential:{mobile:sharedMobile(mobile),snapshot:snapshot(rows),userId:String(user.id),claimPending:true,revokeSessions:true}};
 }
 if(!user)`);
s=one(s,'const rows=await credentialRows(db,mobile,true);if(!proof.snapshot','const rows=await credentialRows(db,mobile,true,proof.claimPending===true);if(!proof.snapshot');
s=one(s,"if(proof.snapshot&&snapshot(rows)!==proof.snapshot)throw fail('existing_account_invalid');}","if(proof.snapshot&&snapshot(rows)!==proof.snapshot)throw fail('existing_account_invalid');if(proof.claimPending&&(!rows.length||!rows.every(pendingInviteCredential)||!rows.some(r=>String(r.id)===proof.userId)))throw fail('existing_account_invalid');}");
s=one(s,"if(!proof.linkOnly)return setSharedPassword(db,userId,String(challenge.password_hash),{proof:true,mobile:challenge.mobile,revokeSessions:proof.revokeSessions!==false});",`if(proof.claimPending&&(String(userId)!==proof.userId||sharedMobile(challenge.mobile)!==proof.mobile))throw fail('existing_account_invalid');
 if(!proof.linkOnly)return setSharedPassword(db,userId,String(challenge.password_hash),{proof:true,mobile:challenge.mobile,revokeSessions:proof.revokeSessions!==false});`);
write(shared,s);
const api='dist/api/server.js';s=read(api);
s=one(s,'credentialRows,signupSmsIdentity,signupCredentialPasswordHash,','credentialRows,invitePasswordRequired,signupSmsIdentity,signupCredentialPasswordHash,');
s=one(s,"const rows=await credentialRows(pool,mobile);\n      res.setHeader('Cache-Control','no-store');","const rows=await credentialRows(pool,mobile,false,body.purpose==='invite');\n      res.setHeader('Cache-Control','no-store');");
s=one(s,'return sendJson(res,200,{existingAccount:rows.length>0,canVerify:rows.some(row=>row.active===true)});',`const newInvite=body.purpose==='invite'&&invitePasswordRequired(rows);
      return sendJson(res,200,{existingAccount:!newInvite&&rows.length>0,canVerify:rows.some(row=>row.active===true)});`);
write(api,s);
const signupUi='scripts/signup-sms-ui.js';
let signup=read(signupUi);
signup=one(signup,'body:JSON.stringify({mobile:number})','body:JSON.stringify({mobile:number,purpose:/^\\/(invite\\/|photographer\\/signup)/.test(location.pathname)?"invite":"signup"})');
const stable='photobridge-v904r98-invite-stable.js';
for(const root of ['dist/web','dist/web/lab-desktop-ui']){
 const ui=root+'/photobridge-signup-sms.js';write(ui,signup);
 const file=root+'/'+stable;
 if(fs.existsSync(file)){
 let js=read(file);
 js=one(js,"next.existingAccount=(x.rejoiningAccount?.required||old.rejoiningAccount?.required)?null:(Object.keys(mergedAccount).length?mergedAccount:null);",`// Only authoritative account context may clear a previous account.
    next.existingAccount=(x.rejoiningAccount?.required||old.rejoiningAccount?.required||Object.prototype.hasOwnProperty.call(x,'existingAccount')&&(!x.existingAccount||x.existingAccount.exists===false))?null:(Object.keys(mergedAccount).length?mergedAccount:null);`);
 js=one(js,"Boolean(state.ctx?.existingAccount?.exists||state.ctx?.existingAccount)","state.ctx?.existingAccount?.exists===true");
 js=one(js,"function hideLabel(label){label.classList.add('pbR94BaseHidden');label.querySelectorAll('input,select,button').forEach(el=>{if('required' in el)el.required=false;el.tabIndex=-1})}",`const pb2244Hidden=new WeakMap();
  function hideLabel(label){label.classList.add('pbR94BaseHidden');label.querySelectorAll('input,select,button').forEach(el=>{if(!pb2244Hidden.has(el))pb2244Hidden.set(el,{required:el.required,tabIndex:el.getAttribute('tabindex')});if('required' in el)el.required=false;el.tabIndex=-1})}
  function pb2244RestoreLabel(label){label.classList.remove('pbR94BaseHidden');label.querySelectorAll('input,select,button').forEach(el=>{const saved=pb2244Hidden.get(el);if(!saved)return;if('required' in el)el.required=saved.required;if(saved.tabIndex===null)el.removeAttribute('tabindex');else el.setAttribute('tabindex',saved.tabIndex);pb2244Hidden.delete(el)})}`);
 js=one(js,"if(t.includes('شماره مجوز عکاسی')) hideLabel(label);","if(t.includes('شماره مجوز عکاسی')) hideLabel(label);else pb2244RestoreLabel(label);");
 js=one(js,"}else form.classList.remove('pbR94ExistingActive');","}else{form.classList.remove('pbR94ExistingActive');form.querySelectorAll('.iranLocationFields,.photographerSignupLocationPicker').forEach(el=>el.classList.remove('pbR94BaseHidden'))}");
 write(file,js);execFileSync(process.execPath,['--check',file]);
 }
 const html=root+'/index.html';
 const htmlSource=read(html);
 let signupRefs=0;
 const versionedHtml=htmlSource.replace(/(<script\b[^>]*?\s+src\s*=\s*)(["'])([^"']+)\2/gi,(all,prefix,quote,src)=>{
  const fragmentAt=src.indexOf('#'),fragment=fragmentAt<0?'':src.slice(fragmentAt),url=fragmentAt<0?src:src.slice(0,fragmentAt);
  const queryAt=url.indexOf('?'),pathname=queryAt<0?url:url.slice(0,queryAt),query=queryAt<0?'':url.slice(queryAt+1);
  const name=pathname.split('/').pop();
  if(name!=='photobridge-signup-sms.js'&&name!==stable)return all;
  if(name==='photobridge-signup-sms.js')signupRefs++;
  const params=query.split('&').filter(p=>p&&p.split('=')[0]!=='invitePassword');
  params.push('invitePassword=r2244');
  return prefix+quote+pathname+'?'+params.join('&')+fragment+quote;
 });
 if(!signupRefs)throw Error('R2244 missing signup script reference in '+html);
 write(html,versionedHtml);
}
for(const p of [shared,api,'dist/web/photobridge-signup-sms.js','dist/web/lab-desktop-ui/photobridge-signup-sms.js'])execFileSync(process.execPath,['--check',p]);
const native='dist/web/lab-desktop-ui',mp=native+'/manifest.json',m=JSON.parse(read(mp)),hash=b=>createHash('sha256').update(b).digest('hex');
for(const name of ['index.html','photobridge-signup-sms.js',stable]){
 if(!fs.existsSync(native+'/'+name))continue;
 const row=m.files.find(f=>f.name===name);
 if(row)row.sha256=hash(fs.readFileSync(native+'/'+name));else m.files.push({name,url:'/lab-desktop-ui/'+name,sha256:hash(fs.readFileSync(native+'/'+name))});
}
m.files.sort((a,b)=>a.name.localeCompare(b.name,'en'));m.build=hash(JSON.stringify(m.files));m.generatedAt=new Date().toISOString();write(mp,JSON.stringify(m));
console.log('[R2244] invitation placeholders create their own password only after verified OTP; existing shared passwords remain unchanged');
