// R2273: use the already-existing owner OTP flow for ordinary business-account
// recovery. Do not change admin recovery, OTP limits, session rules or passwords.
import fs from 'node:fs';
import zlib from 'node:zlib';
import {execFileSync} from 'node:child_process';
const read=p=>fs.readFileSync(p,'utf8');
const one=(s,a,b)=>{if(s.split(a).length!==2)throw Error('R2273 anchor '+a.slice(0,100));return s.replace(a,()=>b)};
function write(p,s){const bytes=Buffer.from(s);fs.writeFileSync(p,bytes);if(fs.existsSync(p+'.gz'))fs.writeFileSync(p+'.gz',zlib.gzipSync(bytes));if(fs.existsSync(p+'.br'))fs.writeFileSync(p+'.br',zlib.brotliCompressSync(bytes,{params:{[zlib.constants.BROTLI_PARAM_QUALITY]:5}}));}
const path='dist/web/assets/index-UIRefine-v655-r84.js';
let s=read(path);
if(!s.includes('/* PB2273 public owner recovery */')){
 // A photographer with no active lab or several historical role rows cannot
 // necessarily pass the old role-specific resolver; the shared OTP flow is
 // already the canonical owner-based password recovery path.
 s=one(s,'F=t==="photographer"?"photographer":t,M=async','F=t==="admin"?"admin":"account",M=async');
 s=one(s,'p(v.challengeId),r("code")','(typeof v.challengeId!=="string"||!v.challengeId)?w("پاسخ معتبر بازیابی از سرور دریافت نشد؛ دوباره تلاش کنید."): (p(v.challengeId),r("code"))');
 s=one(s,'h(v.resetToken),r("password")','(typeof v.resetToken!=="string"||!v.resetToken)?w("تأیید کد از سرور دریافت نشد؛ دوباره تلاش کنید."): (h(v.resetToken),r("password"))');
 s=one(s,'$==="mobile_not_found"?"برای این شماره در این پنل حساب فعالی پیدا نشد."','$==="invalid_mobile"?"شماره موبایل را به‌صورت صحیح وارد کنید.":$==="sms_send_failed"?"سامانه پیامک نتوانست کد را ارسال کند. چند دقیقه دیگر دوباره تلاش کنید.":$==="mobile_not_found"?"برای این شماره حساب فعالی پیدا نشد."');
 s+='\n/* PB2273 public owner recovery */\n';
 write(path,s);
}
const html='dist/web/index.html';let h=read(html);
if(!h.includes('passwordRecovery=r2273')){
 const re=/index-UIRefine-v655-r84\.js\?[^"'\s>]+/g, hits=[...h.matchAll(re)];if(hits.length!==1)throw Error('R2273 web bundle URL count '+hits.length);
 const url=hits[0][0];
 const revised=url.includes('&notificationLab=r2272')?url.replace('&notificationLab=r2272','&notificationLab=r2272&passwordRecovery=r2273'):url+'&passwordRecovery=r2273';
 h=h.replace(url,revised);write(html,h);
}
execFileSync(process.execPath,['--check',path],{stdio:'inherit'});
console.log('[R2273] shared owner OTP path; no authentication policy changes');
