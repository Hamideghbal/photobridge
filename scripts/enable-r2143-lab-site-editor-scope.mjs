// R2143: preserve the existing explicit lab impersonation session through
// top-level and iframe navigation. Do not alter auth(), cookies or membership rules.
import fs from 'node:fs';
const path='dist/api/server.js';
let s=fs.readFileSync(path,'utf8');
const marker='/* R2143 scoped Lab site editor navigation */';
function once(source,a,b){if(source.split(a).length!==2)throw Error('R2143 anchor: '+a.slice(0,120));return source.replace(a,()=>b)}
if(!s.includes(marker)){
 const imp="import {renderLabPage} from './lab-site-content.js';";
 s=once(s,imp,imp+"\nimport {readLabSiteScopedForm,attachLabSiteScope,labSiteScopeMatches} from './lab-site-editor-scope.js';");
 const old="if(req.method==='GET'&&['/lab/site-editor','/lab/site-preview'].includes(url.pathname)){\n            const actor=await auth(req);if(actor?.labRole!=='lab_admin'||!actor.labId)return sendJson(res,403,{error:'forbidden'});";
 const replacement=marker+"\n        if(['GET','POST'].includes(req.method)&&['/lab/site-editor','/lab/site-preview'].includes(url.pathname)){\n            let scope=null;\n            if(req.method==='POST'){\n                scope=await readLabSiteScopedForm(req,new URL(PUBLIC_APP_URL).origin);\n                if(!scope)return sendJson(res,403,{error:'invalid_site_scope'});\n                attachLabSiteScope(req,scope);\n            }\n            const actor=await auth(req);if(!labSiteScopeMatches(actor,scope))return sendJson(res,403,{error:'forbidden'});";
 s=once(s,old,replacement);
 const start=s.indexOf(marker),end=s.indexOf('// v857:',start);
 if(start<0||end<=start)throw Error('R2143 route bounds');
 let part=s.slice(start,end);
 part=once(part,"connect-src 'self'; base-uri 'none'; frame-ancestors 'self'","connect-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'self'");
 s=s.slice(0,start)+part+s.slice(end);
 fs.writeFileSync(path,s);
}
const web='dist/web/index.html',tag='<script defer src="/photobridge-r2143-lab-site-scope.js?v=r2143"></script>';
let html=fs.readFileSync(web,'utf8');
if(!html.includes(tag))fs.writeFileSync(web,once(html,'</body>',tag+'\n</body>'));
console.log('[R2143] scoped Lab site editor launch and preview; existing membership auth unchanged');
