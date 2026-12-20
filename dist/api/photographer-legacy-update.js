import crypto from 'node:crypto';
import {pipeline} from 'node:stream/promises';
import trust from './store-update-trust.cjs';
export const payload=m=>JSON.stringify({protocol:1,channel:'photographer-legacy',version:m.version,arch:m.arch,size:m.size,sha256:m.sha256});
export function cleanLegacyUpdate(m,release,arch,key=trust.PUBLIC_KEY){
 try{
  if(!['ia32','x64'].includes(arch)||m?.protocol!==1||m.channel!=='photographer-legacy'||m.arch!==arch||!/^\d{1,5}\.\d{1,5}\.\d{1,5}$/.test(m.version)||m.version!==release.version||m.size!==release.bytes||!Number.isSafeInteger(m.size)||m.size<=0||m.size>2*1024**3||! /^[a-f0-9]{64}$/.test(m.sha256)||typeof m.signature!=='string'||m.signature.length>256||release.name!=='PhotoBridge-Photographer-Legacy-Setup-'+m.version+'-'+arch+'.exe'||!crypto.verify(null,Buffer.from(payload(m)),key,Buffer.from(m.signature,'base64')))return null;
  return {protocol:1,channel:m.channel,version:m.version,arch,size:m.size,sha256:m.sha256,signature:m.signature};
 }catch{return null}
}
export async function validateLegacyUpdate(m,release,arch,getObject,key){
 const update=cleanLegacyUpdate(m,release,arch,key);if(!update)throw Error('invalid_update_manifest');
 const object=await getObject(release.objectKey);let size=0;const hash=crypto.createHash('sha256');
 for await(const chunk of object.Body){size+=chunk.length;if(size>update.size)throw Error('update_size_mismatch');hash.update(chunk)}
 if(size!==update.size||hash.digest('hex')!==update.sha256)throw Error('update_hash_mismatch');
 return update;
}
export async function sendLegacyUpdateFile(res,release,arch,getObject){
 const m=cleanLegacyUpdate(release?.verifiedManifest,release||{},arch);if(!m||!release.objectKey)return false;
 const object=await getObject(release.objectKey);if(Number(object.ContentLength)!==m.size)throw Error('update_size_mismatch');
 res.writeHead(200,{'Content-Type':'application/octet-stream','Content-Length':m.size,'Content-Disposition':'attachment; filename="'+release.name+'"','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'});
 try{await pipeline(object.Body,res)}catch{res.destroy()}return true;
}

// Copy only an architecture/signature-valid manifest to a unique destination
// that has never been exposed through an upload URL. Hash the copied bytes.
export async function sealLegacyObject({manifest,release,arch,finalKey,copy,get,key}){
 if(!finalKey||finalKey===release?.objectKey||!cleanLegacyUpdate(manifest,release,arch,key))throw Error('invalid_update_manifest');
 await copy(release.objectKey,finalKey);
 return validateLegacyUpdate(manifest,{...release,objectKey:finalKey},arch,get,key);
}
