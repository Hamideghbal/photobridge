// Main-process network transport. No renderer/page is needed for authentication or PUT progress.
function request(net,ses,url,{method='GET',headers={},body,timeout=60000,authenticated=false,onProgress}={}){
 return new Promise((resolve,reject)=>{
  let req,timer,progressTimer,settled=false
  const finish=(error,result)=>{
   if(settled)return
   settled=true;clearTimeout(timer);clearInterval(progressTimer)
   if(error)reject(error);else resolve(result)
  }
  const progress=()=>{
   try{const p=req.getUploadProgress();if(p.active&&p.started&&p.total>0)onProgress?.(Math.max(0,Math.min(1,p.current/p.total)))}catch{}
  }
  try{
   const target=new URL(url)
   if(target.protocol!=='https:'||authenticated&&target.origin!=='https://photobridge.ir')throw Error('invalid_request_origin')
   req=net.request({url:target.href,method,headers,session:ses,credentials:authenticated?'include':'omit',origin:authenticated?target.origin:undefined,redirect:'error',cache:'no-store'})
   req.on('error',error=>finish(error))
   req.on('abort',()=>finish(Error('request_aborted')))
   req.on('close',()=>{if(!settled)finish(Error('request_closed'))})
   req.on('response',res=>{
    let size=0;const chunks=[]
    res.on('data',chunk=>{size+=chunk.length;if(size>2*1024*1024){finish(Error('response_too_large'));req.abort()}else chunks.push(chunk)})
    res.on('error',error=>finish(error))
    res.on('aborted',()=>finish(Error('response_aborted')))
    res.on('end',()=>{
     let data=null
     try{data=JSON.parse(Buffer.concat(chunks).toString('utf8'))}catch{}
     const status=res.statusCode
     if(status<200||status>=300){
      const code=typeof data?.error==='string'&&/^[a-z0-9_-]{1,80}$/i.test(data.error)?data.error:'request_failed'
      finish(Object.assign(Error(code),{status,code}));return
     }
     if(onProgress)try{onProgress(1)}catch{}
     finish(null,data)
    })
   })
   timer=setTimeout(()=>{finish(Error('request_timeout'));req.abort()},timeout)
   if(onProgress)progressTimer=setInterval(progress,250)
   if(body!==undefined)req.end(body);else req.end()
  }catch(error){finish(error)}
 })
}
module.exports={request}
