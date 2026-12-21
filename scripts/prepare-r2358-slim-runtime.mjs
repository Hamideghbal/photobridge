import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {pathToFileURL} from 'node:url';

const installerDir='dist/web/downloads/store-desktop';
const sourceDir='dist/installer-source/store-r1089';
const installerName='PhotoBridge-Store-R1089-Setup-1.0.3-x64.exe';
const names=[installerName,installerName.replace(/\.exe$/,'.zip')];
async function sha(file){
 const h=crypto.createHash('sha256');
 for await(const chunk of fs.createReadStream(file))h.update(chunk);
 return h.digest('hex');
}
function sums(text){
 const result=new Map();
 for(const line of text.trim().split(/\r?\n/)){
  const m=/^([a-f0-9]{64})  ([^/\\]+)$/.exec(line);
  if(!m||result.has(m[2])||!names.includes(m[2]))throw Error('Invalid stable installer checksums');
  result.set(m[2],m[1]);
 }
 if(result.size!==names.length)throw Error('Incomplete stable installer checksums');
 return result;
}
function bytes(dir){
 let total=0;
 for(const entry of fs.readdirSync(dir,{withFileTypes:true})){
  const full=path.join(dir,entry.name);
  if(entry.isDirectory())total+=bytes(full);
  else if(entry.isFile())total+=fs.statSync(full).size;
 }
 return total;
}
// Copy all existing production paths. Filter only known immutable installer
// assets (provided by the stable layer) and build-only source chunks.
export async function prepareRuntime(root,output,stableSums){
 root=path.resolve(root);output=path.resolve(output);
 if(root===output||root.startsWith(output+path.sep)||output.startsWith(root+path.sep)||fs.existsSync(output))
  throw Error('Runtime output must be a new independent directory');
 const stable=sums(fs.readFileSync(stableSums,'utf8'));
 const actual=sums(fs.readFileSync(path.join(root,installerDir,'SHA256SUMS.txt'),'utf8'));
 const manifest=JSON.parse(fs.readFileSync(path.join(root,sourceDir,'manifest.json'),'utf8'));
 if(manifest.name!==installerName||stable.get(installerName)!==manifest.sha256)throw Error('Unexpected fallback installer manifest');
 for(const name of names){
  if(actual.get(name)!==stable.get(name)||await sha(path.join(root,installerDir,name))!==stable.get(name))
   throw Error('Build and stable installer differ: '+name);
 }
 const required=['dist','migrations','features','apps/web','apps/photographer-desktop','scripts/migrate.mjs','scripts/ensure-sofia-demo.sql','package.json','DEPLOY_REVISION.txt'];
 for(const rel of required)if(!fs.existsSync(path.join(root,rel)))throw Error('Missing runtime path '+rel);
 const filtered=new Set([...names.map(name=>installerDir+'/'+name),installerDir+'/SHA256SUMS.txt',...manifest.parts.map(name=>sourceDir+'/'+name)]);
 const copy=(rel)=>{
  const src=path.join(root,rel),dst=path.join(output,rel);
  fs.mkdirSync(path.dirname(dst),{recursive:true});
  fs.cpSync(src,dst,{recursive:true,dereference:false,verbatimSymlinks:true,filter:file=>!filtered.has(path.relative(root,file).split(path.sep).join('/'))});
 };
 fs.mkdirSync(output,{recursive:false});
 for(const rel of [...required,'Dockerfile','.dockerignore'])if(fs.existsSync(path.join(root,rel)))copy(rel);
 const omitted=[...filtered].reduce((n,rel)=>n+(fs.existsSync(path.join(root,rel))?fs.statSync(path.join(root,rel)).size:0),0);
 console.log('[R2358] changing runtime payload: '+(bytes(output)/1048576).toFixed(1)+' MiB; installer/source bytes excluded from this layer: '+(omitted/1048576).toFixed(1)+' MiB');
 return {omitted,payload:bytes(output)};
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 if(process.argv.length!==5)throw Error('Usage: prepare-r2358-slim-runtime.mjs BUILD_ROOT RUNTIME_DIR STABLE_CHECKSUMS');
 await prepareRuntime(...process.argv.slice(2));
}
