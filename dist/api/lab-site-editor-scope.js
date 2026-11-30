// R2143: preserve the existing explicit, short-lived lab impersonation session
// for browser form navigations (which cannot set Authorization headers).
// No token in a URL/cookie, no new session and no fallback to another account.
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export async function readLabSiteScopedForm(req,publicOrigin){
 if(req.method!=='POST'||req.headers.origin!==publicOrigin||
 !/^application\/x-www-form-urlencoded(?:;|$)/i.test(String(req.headers['content-type']||'')))return null;
 let size=0;const chunks=[];
 for await(const chunk of req){size+=chunk.length;if(size>512)return null;chunks.push(chunk);}
 const fields=new URLSearchParams(Buffer.concat(chunks).toString('utf8'));
 if(fields.size!==2||fields.getAll('token').length!==1||fields.getAll('labId').length!==1)return null;
 const token=fields.get('token'),labId=fields.get('labId');
 if(!/^[A-Za-z0-9_-]{43}$/.test(token)||!uuid.test(labId))return null;
 return {token,labId:labId.toLowerCase()};
}
export function attachLabSiteScope(req,scope){
 req.headers.authorization='Bearer '+scope.token;
 req.headers['x-photobridge-portal']='lab';
 req.headers['x-photobridge-impersonation']='1';
 req.headers['x-photobridge-impersonation-lab-id']=scope.labId;
}
export function labSiteScopeMatches(actor,scope){
 return actor?.labRole==='lab_admin'&&Boolean(actor.labId)&&(!scope||String(actor.labId).toLowerCase()===scope.labId);
}
