import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
import {gzipSync,brotliCompressSync,constants} from 'node:zlib';
const api='dist/api/server.js',html='dist/web/index.html';
let s=fs.readFileSync(api,'utf8');
function one(source,a,b){if(source.split(a).length!==2)throw Error('R2267 anchor '+a.slice(0,100));return source.replace(a,()=>b)}
// Manual approval is not an OTP and cannot be supplied by a public caller.
const guard=fs.readFileSync('scripts/r2267-manual-signup-approval.js.txt','utf8');
s=one(s,'async function lockAndVerifySignupChallenge(c, kind, id, code) {',guard+'\nasync function lockAndVerifySignupChallenge(c, kind, id, code, manual=null) {\n    if(manual!==null)return pb2267LockManualApproval(c,kind,id,manual);');
s=one(s,'async function completePublicPhotographerSignupVerification(challengeId, code, welcomeCredit) {','async function completePublicPhotographerSignupVerification(challengeId, code, welcomeCredit, manual=null) {');
s=one(s,"lockAndVerifySignupChallenge(c, 'photographer', challengeId, code)","lockAndVerifySignupChallenge(c, 'photographer', challengeId, code, manual)");
// Persist valid signup payloads even when the provider is unavailable.
const start=s.indexOf('async function createSignupMobileChallenge('),end=s.indexOf('async function lockAndVerifySignupChallenge(',start);
if(start<0||end<=start)throw Error('R2267 challenge range');
let challenge=s.slice(start,end);
challenge=one(challenge,'if (!cfg.configured)','if (!cfg.configured && ![\'photographer\',\'invite\'].includes(kind))');
challenge=one(challenge,'cfg.provider, otpCodeHash(id, code)','cfg.provider || \'unknown\', otpCodeHash(id, code)');
challenge=one(challenge,'    try {\n        const rentalShopName','    try {\n        if(!cfg.configured)throw new Error("sms_not_configured");\n        const rentalShopName');
challenge=one(challenge,"throw Object.assign(new Error(e?.message === 'sms_not_configured' ? 'sms_not_configured' : 'sms_send_failed'), { status: 502 });","if(['photographer','invite'].includes(kind))return {challengeId:id,expiresIn:300,mobile,smsDeliveryFailed:true,manualApprovalAvailable:true};\n        throw Object.assign(new Error(e?.message === 'sms_not_configured' ? 'sms_not_configured' : 'sms_send_failed'), { status: 502 });");
s=s.slice(0,start)+challenge+s.slice(end);
// Record who approved, why and which challenge inside the same transaction.
const pa=s.indexOf('async function completePublicPhotographerSignupVerification('),pe=s.indexOf('\nasync function ',pa+15);
let photo=s.slice(pa,pe);
photo=one(photo,"        await c.query('COMMIT');","        if(manual)await pb2267RecordApproval(c,manual,challengeId,userId,mobile,'photographer');\n        await c.query('COMMIT');");
s=s.slice(0,pa)+photo+s.slice(pe);
// Reuse the full existing legacy invitation transaction, including membership
// accounting and shared-credential guards; do not create a photographer
// session on the administrator's response.
const ia=s.indexOf("    if (req.method === 'POST' && verifyInvite) {"),ie=s.indexOf('\n    // v904R7',ia);
if(ia<0||ie<=ia)throw Error('R2267 legacy verify range');
const legacy=s.slice(ia,ie);
const tx=legacy.indexOf('        const c = await pool.connect();');
if(tx<0||!legacy.trimEnd().endsWith('}'))throw Error('R2267 legacy transaction');
let legacyBody=legacy.slice(tx,legacy.lastIndexOf('    }'));
legacyBody=one(legacyBody,"lockAndVerifySignupChallenge(c, 'invite', challengeId, code)","lockAndVerifySignupChallenge(c, 'invite', challengeId, code, manual)");
legacyBody=one(legacyBody,"            await c.query('COMMIT');","            if(manual)await pb2267RecordApproval(c,manual,challengeId,userId,mobile,'invite');\n            await c.query('COMMIT');");
legacyBody=one(legacyBody,"            if (existingAccount) {\n                try { await createSession(userId,res,'photographer'); }","            if (existingAccount && !manual) {\n                try { await createSession(userId,res,'photographer'); }");
legacyBody=one(legacyBody,"            return sendJson(res, 201, { ok: true, verified: true, accounting,","            if(manual){const notice=await pb2268SendApprovalSms({userId,mobile,challengeId,actorId:manual.actorId});return sendJson(res,201,{ok:true,verified:true,userId,...notice});}\n            return sendJson(res, 201, { ok: true, verified: true, accounting,");
const legacyFn='async function pb2267CompleteLegacyInvite(token,challengeId,code,res,manual=null){\n'+legacyBody+'\n}\n';
s=s.slice(0,ia)+legacy.slice(0,tx)+"        return pb2267CompleteLegacyInvite(token,challengeId,code,res);\n    }"+s.slice(ie);
s=one(s,'async function completePublicPhotographerSignupVerification(',legacyFn+'async function completePublicPhotographerSignupVerification(');
const anchor="    if (req.method === 'GET' && url.pathname === '/api/admin/photographers') {";
s=one(s,anchor,fs.readFileSync('scripts/r2267-admin-signup-routes.js.txt','utf8')+'\n'+anchor);
fs.writeFileSync(api,s);execFileSync(process.execPath,['--check',api]);
const asset='photobridge-r2267-admin-signup.js';
fs.copyFileSync('scripts/r2267-admin-signup.js','dist/web/'+asset);
let entry=fs.readFileSync(html,'utf8');
entry=one(entry,'</head>','<script defer src="/'+asset+'?v=r2268"></script></head>');
fs.writeFileSync(html,entry);
for(const file of [html,'dist/web/'+asset]){const data=fs.readFileSync(file);fs.writeFileSync(file+'.gz',gzipSync(data));fs.writeFileSync(file+'.br',brotliCompressSync(data,{params:{[constants.BROTLI_PARAM_QUALITY]:5}}))}
execFileSync(process.execPath,['--check','dist/web/'+asset]);
