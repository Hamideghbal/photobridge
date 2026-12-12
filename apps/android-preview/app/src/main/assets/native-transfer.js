/* PhotoBridge Android preview: opt-in native transport for existing signed PUT.
 * The current server recovery/verification/submit protocol stays in the web UI.
 */
(()=>{
  'use strict';
  if(window.top!==window||location.origin!=='https://photobridge.ir'||!window.PBAndroidTransfer)return;
  const bridge=window.PBAndroidTransfer, pending=new Map(), NativeXHR=window.XMLHttpRequest;
  let ready=false;
  bridge.onmessage=e=>{try{const m=JSON.parse(e.data),p=pending.get(m.request);if(!p)return;pending.delete(m.request);clearTimeout(p.timer);m.ok?p.resolve(m):p.reject(Error(m.error||'native_transfer_failed'));}catch{}};
  function call(op,data={}){
    return new Promise((resolve,reject)=>{
      const request=crypto.randomUUID(),timer=setTimeout(()=>{pending.delete(request);reject(Error('native_bridge_timeout'));},20000);
      pending.set(request,{resolve,reject,timer});try{bridge.postMessage(JSON.stringify({op,request,...data}));}catch(e){clearTimeout(timer);pending.delete(request);reject(e);}
    });
  }
  call('hello').then(r=>{ready=r.available===true;document.documentElement?.setAttribute('data-pb-native-upload',ready?'1':'0')}).catch(()=>{});
  function allowed(url){
    try{const u=new URL(url,location.href);return u.protocol==='https:'&&u.hostname==='files.photobridge.ir'&&!u.username&&!u.password&&!u.hash&&(!u.port||u.port==='443')&&u.searchParams.get('X-Amz-Algorithm')==='AWS4-HMAC-SHA256'&&!!u.searchParams.get('X-Amz-Signature');}catch{return false;}
  }
  function base64(bytes){let s='';for(let i=0;i<bytes.length;i+=8192)s+=String.fromCharCode(...bytes.subarray(i,i+8192));return btoa(s);}
  const delay=ms=>new Promise(r=>setTimeout(r,ms));
  function wrapped(){
    const xhr=new NativeXHR(),open=xhr.open.bind(xhr),send=xhr.send.bind(xhr),abort=xhr.abort.bind(xhr),header=xhr.setRequestHeader.bind(xhr);
    let method='',url='',async=true,headers=[],job=null,finished=false,cancelled=false;
    const event=(type,loaded=0,total=0,target=xhr)=>{try{target.dispatchEvent(new ProgressEvent(type,{lengthComputable:total>0,loaded,total}));}catch{}};
    function finish(type,status=0){
      if(finished)return;finished=true;
      for(const [k,v] of [['status',status],['responseText',''],['readyState',4]])try{Object.defineProperty(xhr,k,{configurable:true,value:v});}catch{}
      event(type);event('loadend');
    }
    xhr.open=function(m,u,a=true,...rest){method=String(m).toUpperCase();url=String(u);async=a!==false;headers=[];return open(m,u,a,...rest);};
    xhr.setRequestHeader=function(k,v){headers.push([String(k).toLowerCase(),String(v)]);return header(k,v);};
    xhr.abort=function(){if(!job)return abort();cancelled=true;void call('cancel',{id:job}).catch(()=>{});finish('abort');};
    xhr.send=function(body){
      // Restrict to asynchronous signed storage PUT with a Blob and no custom
      // authentication headers. Everything else uses the original browser API.
      if(!ready||method!=='PUT'||!async||!(body instanceof Blob)||body.size<=0||body.size>512*1024*1024||!allowed(url)||headers.some(([k])=>k!=='content-type'))return send(body);
      job=crypto.randomUUID();
      void(async()=>{
        try{
          await call('begin',{id:job,url:new URL(url,location.href).href,type:headers.find(([k])=>k==='content-type')?.[1]||'',size:body.size});
          for(let offset=0;offset<body.size;offset+=256*1024){
            if(cancelled)return;
            const bytes=new Uint8Array(await body.slice(offset,offset+256*1024).arrayBuffer());
            if(cancelled)return;
            await call('chunk',{id:job,offset,bytes:base64(bytes)});
          }
          if(cancelled)return;
          await call('commit',{id:job});
          while(!cancelled&&!finished){
            const r=await call('status',{id:job});
            if(r.state==='SUCCEEDED'){event('progress',body.size,body.size,xhr.upload);finish('load',r.http||200);return;}
            if(r.state==='FAILED'){finish(r.http?'load':'error',r.http||0);return;}
            if(r.state==='CANCELLED'){finish('abort');return;}
            event('progress',Math.min(Number(r.done)||0,body.size),body.size,xhr.upload);
            await delay(800);
          }
        }catch{
          void call('cancel',{id:job}).catch(()=>{});
          if(!cancelled)finish('error');
        }
      })();
    };
    return xhr;
  }
  wrapped.prototype=NativeXHR.prototype;
  for(const k of ['UNSENT','OPENED','HEADERS_RECEIVED','LOADING','DONE'])Object.defineProperty(wrapped,k,{value:NativeXHR[k]});
  window.XMLHttpRequest=wrapped;
})();
