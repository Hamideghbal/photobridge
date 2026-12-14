// Retain 1.0.6 fetch transport; add only optional cancellation signal.
async function request(net,ses,url,{method='GET',headers={},body,timeout=60000,authenticated=false,onProgress,signal,fetchExternal=globalThis.fetch}={}){
 const target=new URL(url)
 if(target.protocol!=='https:'||target.username||target.password||authenticated&&target.origin!=='https://photobridge.ir')throw Error('invalid_request_origin')
 const safeHeaders=authenticated?headers:Object.fromEntries(Object.entries(headers).filter(([name])=>name.toLowerCase()==='content-type'))
 const deadline=AbortSignal.timeout(timeout)
 const options={method,headers:safeHeaders,body,signal:signal?AbortSignal.any([deadline,signal]):deadline,redirect:'error',credentials:authenticated?'include':'omit'}
 // Even if a fetch implementation fails to settle on abort, release the worker at the deadline.
 const active=options.signal;let onAbort
 const aborted=new Promise((_,reject)=>{onAbort=()=>reject(Object.assign(Error(active.reason?.name==='TimeoutError'?'request_timeout':'network_interrupted'),{code:active.reason?.name==='TimeoutError'?'request_timeout':'network_interrupted'}));if(active.aborted)onAbort();else active.addEventListener('abort',onAbort,{once:true})})
 const perform=async()=>{
 const response=authenticated?await ses.fetch(target.href,options):await fetchExternal(target.href,options)
 if(!response.ok){const data=await response.json().catch(()=>null);const code=typeof data?.error==='string'&&/^[a-z0-9_-]{1,80}$/i.test(data.error)?data.error:'request_failed';throw Object.assign(Error(code),{status:response.status,code})}
 let data=null
 if(authenticated)data=await response.json();else await response.body?.cancel()
 if(onProgress)try{onProgress(1)}catch{}
 return data
 }
 try{return await Promise.race([perform(),aborted])}finally{active.removeEventListener('abort',onAbort)}
}
module.exports={request}
