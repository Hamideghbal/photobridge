import fs from 'node:fs';
function patch(file, edits){
 let s=fs.readFileSync(file,'utf8');
 if(s.includes('PB2401Guide'))return;
 for(const [from,to] of edits){
  if(s.split(from).length!==2)throw Error('Unexpected guide source: '+from);
  s=s.replace(from,()=>to);
 }
 fs.writeFileSync(file,s+'\n// PB2401Guide\n');
}
patch('dist/api/server.js',[
 ['storagePresign(action, key) {','storagePresign(action, key, ttlSeconds = 900) {'],
 ['getSignedUrl(client, command, { expiresIn: 900 })','getSignedUrl(client, command, { expiresIn: ttlSeconds })'],
 ["expires = Date.now() + 20 * 60 * 1000;\n        guidePendingUploads.set",`expires = Date.now() + 75 * 60 * 1000;
        for(const [id,entry] of guidePendingUploads) if(entry.expires < Date.now()) guidePendingUploads.delete(id);
        guidePendingUploads.set`],
 ["storagePresign('upload', key);\n        return sendJson(res, 201, { uploadId, uploadUrl, storageMode: 'object', expiresIn: 1200 });","storagePresign('upload', key, 3600);\n        return sendJson(res, 201, { uploadId, uploadUrl, storageMode: 'object', expiresIn: 3600 });"],
 ['const st = await storageStat(item.key);\n            actual = Number(st?.ContentLength || 0);',`for(const delay of [0,600,1800]){
                if(delay) await new Promise(resolve=>setTimeout(resolve,delay));
                try { actual=Number((await storageStat(item.key))?.ContentLength || 0); }
                catch { actual=0; }
                if(actual>0 && actual===item.bytes) break;
            }
            if(!actual) return sendJson(res,503,{error:'guide_storage_unverified'});`]
]);
patch('dist/web/assets/index-UIRefine-v655-r84.js',[
 ['l(`upload:${w}`),m(M=>({...M,[w]:1}));try{const M=await Me(`/api/admin/video-guides/', 'l(`upload:${w}`),m(M=>({...M,[w]:1}));let guidePhase="دریافت لینک";try{const M=await Me(`/api/admin/video-guides/'],
 ['await rs(M.uploadUrl,C,B=>m(L=>({...L,[w]:B}))),await Me(`/api/admin/video-guides/', 'guidePhase="ارسال فایل";try{await rs(M.uploadUrl,C,B=>m(L=>({...L,[w]:Math.min(98,B)})))}catch(err){if(![0,408,500,502,503,504].includes(Number(err?.status??0)))throw err;guidePhase="بررسی فایل پس از قطع ارتباط"}if(guidePhase==="ارسال فایل")guidePhase="ثبت نهایی";m(L=>({...L,[w]:99}));await Me(`/api/admin/video-guides/'],
 ['m(B=>({...B,[w]:100})),await g()}catch(M){const B=', 'm(B=>({...B,[w]:100})),guidePhase="refresh",await g()}catch(M){const B='],
 ['E==="video"?"آپلود ویدیو انجام نشد.":"آپلود تصویر کاور انجام نشد."', 'guidePhase==="refresh"?"فایل ثبت شد. فهرست را دوباره باز کنید.":guidePhase+" — "+({upload_expired:"مهلت یا نشست آپلود پایان یافت.",size_mismatch:"حجم فایل دریافتی با فایل انتخابی برابر نیست.",guide_storage_unverified:"ذخیره شدن فایل تأیید نشد.",guide_not_found:"آموزش پیدا نشد."}[B]||"آپلود انجام نشد.")+" ("+(M?.status||"ارتباط")+")"']
]);
