'use strict';
// Electron 22 only. Keep TLS verification, same-origin authenticated requests,
// opt-in session cookies, redirect rejection, and isolated upload cookies.
const MAX_BODY=16*1024*1024;
const ORIGIN='https://photobridge.ir';
function mergeSignals(signals){
 const controller=new AbortController();
 const listeners=[];
 function finish(signal){for(const [s,fn] of listeners)s.removeEventListener('abort',fn);controller.abort(signal.reason)}
 for(const s of signals){if(s.aborted){finish(s);break}const fn=()=>finish(s);listeners.push([s,fn]);s.addEventListener('abort',fn,{once:true})}
 return controller.signal
}
function createFetch(net,ses,authenticated){
 return async function legacyFetch(url,options={}){
  const u=new URL(url),method=String(options.method||'GET').toUpperCase();
  if(u.protocol!=='https:'||u.username||u.password||authenticated&&u.origin!==ORIGIN||!authenticated&&method!=='PUT')throw Error('invalid_request_origin');
  if(!['GET','HEAD','POST','PUT','DELETE','PATCH'].includes(method))throw Error('invalid_request_method');
  const headers=Object.entries(options.headers||{}).filter(([name])=>authenticated? !/^(?:cookie|host|proxy-authorization|authorization)$/i.test(name):name.toLowerCase()==='content-type');
  if(options.signal?.aborted)throw options.signal.reason||Error('request_aborted');
  return new Promise((resolve,reject)=>{
   let req,settled=false;
   const signal=options.signal;
   function done(error,result){if(settled)return;settled=true;signal?.removeEventListener('abort',abort);if(error)reject(error);else resolve(result)}
   function abort(){done(signal?.reason||Error('request_aborted'));try{req?.abort()}catch{}}
   try{
    req=net.request({url:u.href,method,session:ses,useSessionCookies:authenticated&&options.credentials!=='omit',redirect:'error'});
    req.on('error',error=>done(error));req.on('abort',()=>done(Error('request_aborted')));
    req.on('redirect',()=>{done(Error('redirect_rejected'));req.abort()});
    req.on('response',res=>{
     const status=res.statusCode, chunks=[];let size=0;
     if(status>=300&&status<400){done(Error('redirect_rejected'));req.abort();return}
     res.on('error',error=>done(error));res.on('aborted',()=>done(Error('response_aborted')));
     res.on('data',chunk=>{
      size+=chunk.length;
      if(size>MAX_BODY){done(Error('response_too_large'));req.abort();return}
      chunks.push(Buffer.from(chunk))
     });
     res.on('end',()=>{
      if(settled)return;
      const buffer=Buffer.concat(chunks),headerMap=new Map(Object.entries(res.headers||{}).map(([k,v])=>[k.toLowerCase(),Array.isArray(v)?v.join(', '):String(v)]));
      done(null,{ok:status>=200&&status<300,status,headers:{get:k=>headerMap.get(String(k).toLowerCase())??null},text:async()=>buffer.toString('utf8'),json:async()=>JSON.parse(buffer.toString('utf8')),arrayBuffer:async()=>Uint8Array.from(buffer).buffer,body:{cancel:async()=>{}}});
     })
    });
    for(const [k,v] of headers)req.setHeader(k,String(v));
    if(options.cache==='no-store')req.setHeader('Cache-Control','no-cache, no-store');
    signal?.addEventListener('abort',abort,{once:true});
    if(signal?.aborted){abort();return}
    if(options.body!=null)req.write(options.body);
    req.end();
   }catch(error){done(error);try{req?.abort()}catch{}}
  });
 }
}
let external;
function install({net,session}){
 const ses=session.defaultSession;
 // A transient, independent partition never receives photographer cookies.
 const store=session.fromPartition('pb-photographer-legacy-storage');
 if(typeof ses.fetch!=='function')Object.defineProperty(ses,'fetch',{value:createFetch(net,ses,true),configurable:false});
 external=createFetch(net,store,false);
}
function externalFetch(...args){if(!external)throw Error('legacy_network_uninitialized');return external(...args)}
module.exports={createFetch,mergeSignals,install,externalFetch};
