import fs from 'node:fs';
import {gzipSync,brotliCompressSync,constants} from 'node:zlib';
// Run after all shared web asset writers. A cached R2301 entry must not revive the old signup.
const file='dist/web/index.html';
const original=fs.readFileSync(file,'utf8');
const found=new Set();
const next=original.replace(/(<script\b[^>]*\bsrc=["'])([^"']*\/(index-UIRefine-v655-r84\.js|photobridge-signup-sms\.js|photobridge-v904r98-invite-stable\.js))(?:\?([^"']*))?(["'])/g,(all,start,path,name,query,end)=>{
 found.add(name);
 const params=(query||'').split('&').filter(v=>v&&!v.startsWith('labInvite='));
 params.push('labInvite=r2343');
 return start+path+'?'+params.join('&')+end;
});
if(found.size!==3)throw Error('R2343 signup assets missing: '+[...found].join(', '));
fs.writeFileSync(file,next);
for(const [suffix,zip] of [['.gz',gzipSync],['.br',b=>brotliCompressSync(b,{params:{[constants.BROTLI_PARAM_QUALITY]:5}})]])
 if(fs.existsSync(file+suffix))fs.writeFileSync(file+suffix,zip(Buffer.from(next)));
console.log('[R2343] fresh signup entry: SMS, direct links and invite codes');
