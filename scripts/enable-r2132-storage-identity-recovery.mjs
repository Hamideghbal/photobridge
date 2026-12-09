import fs from 'node:fs';
import crypto from 'node:crypto';
import zlib from 'node:zlib';
import {execFileSync} from 'node:child_process';
const asset='assets/index-UIRefine-v655-r84.js',tag='folderRecovery=r2132',downloadTag='savedDownloadFolder=r2242';
const once=(s,a,b)=>{if(s.split(a).length!==2)throw Error('R2132 anchor '+a.slice(0,100));return s.replace(a,()=>b);};
function write(file,bytes){fs.writeFileSync(file,bytes);for(const [ext,compress] of [['.gz',zlib.gzipSync],['.br',zlib.brotliCompressSync]])if(fs.existsSync(file+ext))fs.writeFileSync(file+ext,compress(bytes));}
export function run(){
for(const root of ['dist/web','dist/web/lab-desktop-ui']){
 const file=root+'/'+asset,index=root+'/index.html';let source=fs.readFileSync(file,'utf8');
 if(!source.includes('/* PB2132 storage identity recovery */')){
  const readStart=source.indexOf('  read:async()=>{const current=await qs().catch(err=>{if(pb1395MissingMarker(err))return null;throw err})');
  const readEnd=source.indexOf('\n  choose:async()=>',readStart);
  if(readStart<0||readEnd<0)throw Error('R2132 storage panel read missing');
  source=source.slice(0,readStart)+'  read:pb2132ReadPanel,'+source.slice(readEnd);
  const stored='for(const name of [Iy+"_v2",Iy]){try{const root=await pb1143ReadRoot(name);if(root)return await pb1395GuardRoot(root)}catch{}}return null';
  source=once(source,stored,'try{const root=await pb2132ReadBrowserRoot();if(root)return await pb1395GuardRoot(root)}catch{}return null');
  // The existing browser root guard otherwise returns null before the panel can
  // see a missing primary marker. Only the verified-backup path can restore it.
  source=once(source,"return await pb1395FolderId(root)===target.folderId?root:null","return await pb2132GuardIdentity(root,target)");
  const a="const pairFolderId=await pb1395FolderId(root,true);Uc();";
  source=once(source,a,"Uc();const identity=await pb2132SelectIdentity(root,await pb2132LiveTarget());const pairFolderId=identity.id;");
  source=once(source,"{pairFolderId,name:root.displayPath||root.name,kind:window.pbNativeFolder?'native':'browser'}","{pairFolderId,name:root.displayPath||root.name,kind:window.pbNativeFolder?'native':'browser',expectedPairRevision:identity.expectedPairRevision,expectedPairFolderId:identity.expectedPairFolderId}");
  source=once(source,"await Oy(root);return {root,state};","await Oy(root);try{await pb2132BackupVerified(root,state)}catch{}return {root,state};");
  source+='\n/* PB2132 storage identity recovery */\n'+fs.readFileSync('scripts/r2132-storage-identity-recovery.js','utf8');
 }
 write(file,source);execFileSync(process.execPath,['--check',file],{stdio:'inherit'});
 let html=fs.readFileSync(index,'utf8');const re=/index-UIRefine-v655-r84\.js\?[^"'\s]+/g;
 if([...html.matchAll(re)].length!==1)throw Error('R2132 bundle reference');
 html=html.replace(re,v=>{if(!v.includes(tag))v+='&'+tag;if(!v.includes('privateStorageBackup=r2133'))v+='&privateStorageBackup=r2133';return v.includes(downloadTag)?v:v+'&'+downloadTag;});write(index,html);
 if(root.endsWith('lab-desktop-ui')){
  const file=root+'/manifest.json',manifest=JSON.parse(fs.readFileSync(file,'utf8')),hash=v=>crypto.createHash('sha256').update(v).digest('hex');
  for(const name of [asset,'index.html']){const entry=manifest.files.find(f=>f.name===name);if(!entry)throw Error('R2132 manifest '+name);entry.sha256=hash(fs.readFileSync(root+'/'+name));}
  manifest.build=hash(JSON.stringify(manifest.files));manifest.generatedAt=new Date().toISOString();write(file,JSON.stringify(manifest));
 }
}

}
if(process.argv[1]?.endsWith('enable-r2132-storage-identity-recovery.mjs'))run();
