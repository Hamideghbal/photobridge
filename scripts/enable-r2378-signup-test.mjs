import fs from 'node:fs';
import zlib from 'node:zlib';
import {execFileSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';
function once(s,from,to){if(s.split(from).length!==2)throw Error('R2378 anchor: '+from.slice(0,120));return s.replace(from,()=>to)}
const helpers = String.raw`
const SIGNUP_TEST_PHONES_SETTING='photographer_signup_test_phones';
function cleanSignupTestPhones(input){
    if(!Array.isArray(input))throw Object.assign(new Error('invalid_test_phones'),{status:400});
    const numbers=input.map(v=>normalizeMobile(String(v||'')));
    if(numbers.some(v=>!/^09\d{9}$/.test(v)))throw Object.assign(new Error('invalid_test_phones'),{status:400});
    return [...new Set(numbers)];
}
async function signupTestPhones(db){
    const q=await db.query('SELECT value FROM platform_settings WHERE key=$1 LIMIT 1',[SIGNUP_TEST_PHONES_SETTING]);
    return cleanSignupTestPhones(Array.isArray(q.rows[0]?.value?.numbers)?q.rows[0].value.numbers:[]);
}
async function resetSignupTestState(db,userId,mobile){
    // Keep historical users, invoices, orders, financial mappings and referral redemptions.
    // Only invalidate current signup/invitation state for the explicitly configured test mobile.
    const normalized=normalizeMobile(mobile);
    if(!/^09\d{9}$/.test(normalized))throw Error('invalid_test_mobile');
    const tail=normalized.slice(-10);
    await db.query("UPDATE equipment_rental_shop_memberships SET active=false,updated_at=now() WHERE user_id=$1 AND role='photographer'",[userId]);
    await db.query("UPDATE signup_mobile_verifications SET status='expired' WHERE kind IN ('photographer','invite') AND status IN ('pending','verified') AND right(regexp_replace(coalesce(mobile,''),'[^0-9]','','g'),10)=$1",[tail]);
    await db.query("UPDATE photographer_invites SET active=false,updated_at=now() WHERE active=true AND right(regexp_replace(coalesce(target_mobile,''),'[^0-9]','','g'),10)=$1",[tail]);
    await db.query("UPDATE invitations SET active=false WHERE active=true AND right(regexp_replace(coalesce(target_mobile,''),'[^0-9]','','g'),10)=$1",[tail]);
    await db.query("UPDATE photographer_invite_sms_links SET active=false WHERE active=true AND right(regexp_replace(coalesce(mobile,''),'[^0-9]','','g'),10)=$1",[tail]);
}
`;
export function patchServer(s){
    if(s.includes('/* PB2378 signup test reset */'))return s;
    s=once(s,'async function photographerAdminRemovalRecord(db, identity) {',helpers+'\n/* PB2378 signup test reset */\nasync function photographerAdminRemovalRecord(db, identity) {');
    s=once(s,"SELECT NULLIF(btrim(data->>'name'),'') studio_name FROM audit_log","SELECT NULLIF(btrim(data->>'name'),'') studio_name,COALESCE(data->>'signupTestReset','false')='true' signup_test_reset FROM audit_log");
    s=once(s,"name:String(q.rows[0].studio_name||identity.name||'عکاسی').trim().slice(0,140)}","name:String(q.rows[0].studio_name||identity.name||'عکاسی').trim().slice(0,140),signupTestReset:q.rows[0].signup_test_reset===true}");
    s=once(s,"rejoiningAccount:adminDeletedPhotographer?{required:true,previousName:adminDeletedPhotographer.name,mobile}:null","rejoiningAccount:adminDeletedPhotographer?{required:true,previousName:adminDeletedPhotographer.signupTestReset?null:adminDeletedPhotographer.name,mobile}:null");
    const anchor="    const adminPhotographerAccount = url.pathname.match(/^\\/api\\/admin\\/photographers\\/([0-9a-f-]+)$/);";
    const route = `    if(url.pathname==='/api/admin/photographers/signup-test-numbers' && (req.method==='GET'||req.method==='PUT')){
        if(!requireRole(a,'platform_admin'))return sendJson(res,403,{error:'forbidden'});
        if(req.method==='GET')return sendJson(res,200,{numbers:await signupTestPhones(pool)});
        try{
            const b=await bodyJson(req),numbers=cleanSignupTestPhones(b.numbers);
            await pool.query('INSERT INTO platform_settings(key,value,updated_at) VALUES($1,$2::jsonb,now()) ON CONFLICT(key) DO UPDATE SET value=EXCLUDED.value,updated_at=now()',[SIGNUP_TEST_PHONES_SETTING,JSON.stringify({numbers})]);
            await audit(a.userId,undefined,'platform_admin.signup_test_numbers_update','platform_setting',SIGNUP_TEST_PHONES_SETTING,{count:numbers.length});
            return sendJson(res,200,{ok:true,numbers});
        }catch(e){return sendJson(res,e?.status||400,{error:e?.message||'test_numbers_save_failed'});}
    }
`;
    s=once(s,anchor,route+anchor);
    const start=s.indexOf("if (adminPhotographerAccount && req.method === 'DELETE')"),end=s.indexOf("if (req.method === 'GET' && url.pathname === '/api/admin/album-cover-presets')",start);
    if(start<0||end<=start)throw Error('R2378 deletion region');
    let block=s.slice(start,end);
    block=once(block,'            const labsQ = await c.query','            const signupTestReset=(await signupTestPhones(c)).includes(normalizeMobile(row.mobile||\'\'));\n            const labsQ = await c.query');
    block=once(block,'            // Atomic audit marker is authoritative for future re-enrollment.','            if(signupTestReset)await resetSignupTestState(c,photographerId,row.mobile);\n            // Atomic audit marker is authoritative for future re-enrollment.');
    block=once(block,'historyRetained:true,sharedIdentityPreserved:true,removedLabConnections:removedFromLabs.length','historyRetained:true,sharedIdentityPreserved:true,signupTestReset,removedLabConnections:removedFromLabs.length');
    block=once(block,'historyRetained: true, sharedIdentityPreserved: true, removedLabConnections: removedFromLabs.length','historyRetained: true, sharedIdentityPreserved: true, signupTestReset, removedLabConnections: removedFromLabs.length');
    return s.slice(0,start)+block+s.slice(end);
}
export function patchAdmin(s){
    if(s.includes('PB2378SignupTestNumbers'))return s;
    const target='I==="photographers"&&e.jsxs(e.Fragment,{children:[e.jsx("section",{className:"card tableCard adminPhotographersTable"';
    const button='e.jsx("div",{className:"panelHead PB2378SignupTestNumbers",children:e.jsx("button",{type:"button",className:"secondary",onClick:async()=>{try{const cfg=await Me("/api/admin/photographers/signup-test-numbers"),initial=(cfg.numbers||[]).join("، "),value=prompt("شماره‌های آزمایشی دعوت‌نامه را با ویرگول جدا کنید. پس از حذف عکاس، این شماره‌ها دوباره فرم ثبت‌نام تازه را می‌بینند. سفارش‌ها و سوابق مالی محفوظ می‌مانند.",initial);if(value===null)return;const numbers=value.split(/[،,;\\s]+/).filter(Boolean);await Me("/api/admin/photographers/signup-test-numbers",{method:"PUT",body:JSON.stringify({numbers})});alert("شماره‌های آزمایشی ذخیره شدند.")}catch{alert("ذخیره شماره‌های آزمایشی انجام نشد. شماره موبایل معتبر وارد کنید.")}},children:"شماره‌های تست دعوت‌نامه"})}),';
    return once(s,target,'I==="photographers"&&e.jsxs(e.Fragment,{children:['+button+'e.jsx("section",{className:"card tableCard adminPhotographersTable"');
}
function write(file,content){
    const bytes=Buffer.from(content);fs.writeFileSync(file,bytes);
    for(const [suffix,zip] of [['.gz',zlib.gzipSync],['.br',b=>zlib.brotliCompressSync(b,{params:{[zlib.constants.BROTLI_PARAM_QUALITY]:5}})]])
       if(fs.existsSync(file+suffix))fs.writeFileSync(file+suffix,zip(bytes));
}
export function apply(){
    const server='dist/api/server.js',bundle='dist/web/assets/index-UIRefine-v655-r84.js';
    write(server,patchServer(fs.readFileSync(server,'utf8')));
    write(bundle,patchAdmin(fs.readFileSync(bundle,'utf8')));
    for(const p of [server,bundle])execFileSync(process.execPath,['--check',p],{stdio:'inherit'});
    const file='dist/web/index.html';
    const html=fs.readFileSync(file,'utf8').replace(/index-UIRefine-v655-r84\.js\?[^"' <>\s]*/g,url=>url.includes('signupTest=r2378')?url:url+'&signupTest=r2378');
    write(file,html);
    console.log('[R2378] privately configured test numbers get fresh invite state on admin deletion');
}
if(import.meta.url===pathToFileURL(process.argv[1]||'').href)apply();
