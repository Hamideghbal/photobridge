import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import {prepareRuntime} from './prepare-r2358-slim-runtime.mjs';
const rootName='PhotoBridge-Store-R1089-Setup-1.0.3-x64';
const installer='dist/web/downloads/store-desktop';
const source='dist/installer-source/store-r1089';
const hash=s=>crypto.createHash('sha256').update(s).digest('hex');
function setup(t){
 const temp=fs.mkdtempSync(path.join(os.tmpdir(),'pb-r2358-'));t.after(()=>fs.rmSync(temp,{recursive:true,force:true}));
 const root=path.join(temp,'build'),out=path.join(temp,'runtime'),stable=path.join(temp,'SHA256SUMS.txt');
 const put=(rel,body='payload')=>{const f=path.join(root,rel);fs.mkdirSync(path.dirname(f),{recursive:true});fs.writeFileSync(f,body)};
 const exe=rootName+'.exe',zip=rootName+'.zip',parts=[exe+'.part01',exe+'.part02'];
 const sums=hash('exe')+'  '+exe+'\n'+hash('zip')+'  '+zip+'\n';
 for(const [rel,contents] of [[installer+'/'+exe,'exe'],[installer+'/'+zip,'zip'],[installer+'/SHA256SUMS.txt',sums],[source+'/manifest.json',JSON.stringify({name:exe,parts,sha256:hash('exe')})],...parts.map(p=>[source+'/'+p,'chunk']),[installer+'/unrelated.txt','keep']])put(rel,contents);
 for(const rel of ['dist/api/server.js','dist/web/index.html','dist/web/pb-native-shell/manifest.json','dist/web/desktop-ui/manifest.json','dist/web/lab-desktop-ui/manifest.json','migrations/test.sql','features/customer-crm/service-invoice.mjs','apps/web/public/a.js','apps/photographer-desktop/ui-shell.cjs','apps/lab-desktop/test.js','scripts/migrate.mjs','scripts/ensure-sofia-demo.sql','scripts/build-test.mjs','package.json','DEPLOY_REVISION.txt'])put(rel);
 fs.writeFileSync(stable,sums);return {root,out,stable,exe,zip,parts,put};
}
test('only immutable installers and source chunks are removed from changing layer; runtime paths preserved',async t=>{
 const f=setup(t);const result=await prepareRuntime(f.root,f.out,f.stable);
 for(const rel of [installer+'/'+f.exe,installer+'/'+f.zip,installer+'/SHA256SUMS.txt',...f.parts.map(p=>source+'/'+p),'scripts/build-test.mjs','apps/lab-desktop/test.js'])assert(!fs.existsSync(path.join(f.out,rel)),rel);
 for(const rel of [source+'/manifest.json',installer+'/unrelated.txt','dist/api/server.js','dist/web/index.html','dist/web/pb-native-shell/manifest.json','dist/web/desktop-ui/manifest.json','dist/web/lab-desktop-ui/manifest.json','migrations/test.sql','features/customer-crm/service-invoice.mjs','apps/web/public/a.js','apps/photographer-desktop/ui-shell.cjs','scripts/migrate.mjs','scripts/ensure-sofia-demo.sql','package.json','DEPLOY_REVISION.txt'])assert(fs.existsSync(path.join(f.out,rel)),rel);
 assert(fs.existsSync(path.join(f.root,installer+'/'+f.exe)));assert(result.omitted>0);
});
test('checksum mismatch stops packaging without altering build input',async t=>{
 const f=setup(t);f.put(installer+'/'+f.zip,'corrupt');
 await assert.rejects(prepareRuntime(f.root,f.out,f.stable),/differ/);
 assert(!fs.existsSync(f.out));assert.equal(fs.readFileSync(path.join(f.root,installer+'/'+f.zip),'utf8'),'corrupt');
});
test('missing runtime file fails closed',async t=>{
 const f=setup(t);fs.unlinkSync(path.join(f.root,'scripts/migrate.mjs'));
 await assert.rejects(prepareRuntime(f.root,f.out,f.stable),/Missing runtime path/);assert(!fs.existsSync(f.out));
});
test('final image does not inherit build-only layers; stable installer is before revision-dependent copy',()=>{
 const docker=fs.readFileSync('Dockerfile','utf8');
 const runtime=docker.slice(docker.indexOf('FROM deps AS runtime'));
 assert.match(runtime,/^FROM deps AS runtime/);
 assert.ok(runtime.indexOf('COPY --from=store-installer')<runtime.indexOf('COPY --from=build /runtime/'));
 assert(!runtime.includes('COPY . ./'));assert(!runtime.includes('liara-build-supervisor'));
 const stable=docker.slice(docker.indexOf('AS store-installer'),docker.indexOf('FROM deps AS build'));
 assert(!stable.includes('DEPLOY_REVISION.txt'));assert(!stable.split('\n').includes('COPY . ./'));
 assert(docker.includes('node scripts/liara-build-supervisor.cjs'));
});

test('Docker context includes required build-only poster regression tests',()=>{
 const lines=fs.readFileSync('.dockerignore','utf8').split(/\r?\n/);
 for(const entry of ['!test/','!test/r1969-walkin-poster.test.cjs','!test/r1973-walkin-poster-site.test.cjs'])assert(lines.includes(entry),entry);
});
