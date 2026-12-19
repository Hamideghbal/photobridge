import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {makePhotographerUiRelease} from '../dist/api/photographer-ui-release.js';
import shell from '../apps/photographer-desktop/ui-shell.cjs';
const rev='2026-12-19-r2347-photographer-auto-ui';
function fixture(t){
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'pb2347-'));t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
 const files=[...shell.documents.entries(),['/assets/photobridge-handover-vazirmatn.woff2','/assets/photobridge-handover-vazirmatn.woff2'],['/vendor-jsqr-1.4.0.js','/vendor-jsqr-1.4.0.js']].map(([key,source])=>{
  const b=Buffer.from(source+rev),file=path.join(root,source.slice(1));fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,b);
  return {path:key,source,sha256:shell.hash(b),size:b.length};
 });
 const m={format:1,revision:rev,files};
 fs.writeFileSync(path.join(root,'pb-native-shell','manifest.json'),JSON.stringify(m));
 fs.writeFileSync(path.join(root,'pb-native-shell','revision.txt'),rev+'\n');
 const handle=makePhotographerUiRelease(root);
 const fetcher=async href=>{
  let status,headers,body;const res={writeHead:(s,h)=>{status=s;headers=h},end:b=>{body=b}};
  if(!handle({method:'GET'},res,new URL(href)))return new Response('unhandled',{status:404});
  return new Response(body,{status,headers});
 };
 return {root,m,fetcher,handle};
}
test('legacy 1.0.25 wire contract gets uncached marker/manifest and exact hash-addressed bytes',async t=>{
 const x=fixture(t);
 const marker=await x.fetcher('https://photobridge.ir/pb-native-shell/revision.txt?v=1');
 assert.match(marker.headers.get('cache-control'),/no-store/);assert.equal((await marker.text()).trim(),rev);
 const m=await shell.getManifest(x.fetcher);
 assert.deepEqual(m,x.m);
 const staged=await shell.stage(m,path.join(x.root,'cache'),shell.remoteReader(x.fetcher));
 assert.equal(staged.manifest.revision,rev);assert.equal(staged.files.size,m.files.length);
 const entry=m.files.at(-1),bad=await x.fetcher('https://photobridge.ir'+entry.source+'?pbShell='+'0'.repeat(64));
 assert.equal(bad.status,409);
 assert.equal((await x.fetcher('https://photobridge.ir/api/private?pbShell='+'0'.repeat(64))).status,404);
 fs.writeFileSync(path.join(x.root,entry.source.slice(1)),'corrupt');
 assert.equal((await x.fetcher('https://photobridge.ir'+entry.source+'?pbShell='+entry.sha256)).status,503);
});
test('final HTTP route executes before maintenance and generic tenant routing',()=>{
 const s=fs.readFileSync('dist/api/server.js','utf8');
 assert.match(s,/if \(servePhotographerUiRelease\(req,res,url\)\) return;\s*const isStaticAsset/);
});
