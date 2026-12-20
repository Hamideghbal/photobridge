import fs from 'node:fs';
import {gzipSync,brotliCompressSync} from 'node:zlib';
import {pathToFileURL} from 'node:url';
const one=(source,anchor,replacement)=>{
 if(source.split(anchor).length!==2)throw Error('R2357 anchor missing or ambiguous: '+anchor);
 return source.replace(anchor,()=>replacement);
};
export function patchServer(source){
 if(source.includes('/* R2357 app activity */'))return source;
 const anchor='    // Independent owner-scoped CRM endpoints; legacy lab/photographer flows unchanged.';
 const imported="import {handlePhotographerAppActivity} from './photographer-app-activity.js';\n";
 const route="    /* R2357 app activity */\n    if(await handlePhotographerAppActivity({req,res,url,a,pool,bodyJson,sendJson,portal:requestPortal(req),impersonating:isAdminImpersonationRequest(req),requireRole}))return;\n";
 return imported+one(source,anchor,route+anchor);
}
export function patchIndex(source){
 if(source.includes('id="pb2357AppActivity"'))return source;
 return one(source,'</head>','<link rel="stylesheet" href="/photobridge-r2357-app-activity.css">\n<script defer id="pb2357AppActivity" src="/photobridge-r2357-app-activity.js"></script>\n</head>');
}
function write(file,source){
 const bytes=Buffer.from(source);fs.writeFileSync(file,bytes);
 if(fs.existsSync(file+'.gz'))fs.writeFileSync(file+'.gz',gzipSync(bytes));
 if(fs.existsSync(file+'.br'))fs.writeFileSync(file+'.br',brotliCompressSync(bytes));
}
export function run(){
 const server='dist/api/server.js', index='dist/web/index.html';
 write(server,patchServer(fs.readFileSync(server,'utf8')));
 write(index,patchIndex(fs.readFileSync(index,'utf8')));
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)run();
