import fs from 'node:fs';
const file='dist/api/server.js';
let s=fs.readFileSync(file,'utf8');
if(!s.includes('const servePhotographerUiRelease = makePhotographerUiRelease(WEB_DIR);')){
 const root="const WEB_DIR = path.join(DIST_ROOT, 'web');";
 const request="const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);\n        const isStaticAsset = maintenanceStaticAssetPath(url.pathname);";
 if(s.split(root).length!==2||s.split(request).length!==2)throw Error('R2347 release route anchors missing');
 s="import {makePhotographerUiRelease} from './photographer-ui-release.js';\n"+s.replace(root,root+'\nconst servePhotographerUiRelease = makePhotographerUiRelease(WEB_DIR);').replace(request,request.replace('\n        const isStaticAsset','\n        if (servePhotographerUiRelease(req,res,url)) return;\n        const isStaticAsset'));
 fs.writeFileSync(file,s);
}
console.log('R2347 native UI release endpoints installed before generic cache/tenant routing');
