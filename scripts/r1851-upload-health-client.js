/* R1851 Upload Health, photographer browser: passive, privacy-limited observer.
   Never touches application upload promises, image bytes, order creation or cleanup. */
(function(){
  'use strict';
  if(window.PB1851||!/^\/(photographer|customer)(\/|$)/.test(location.pathname))return;
  var nativeFetch=window.fetch.bind(window);
  var nativeOpen=XMLHttpRequest.prototype.open,nativeSend=XMLHttpRequest.prototype.send;
  var eventKey='pb1851-events-v1',sessionKey='pb1851-session-v1',historyKey='pb1851-history-v1';
  var queue=[],history=[],flushing=false,scheduled=0,disabled=false,orderId=null,labContext=null;
  var byServerFile=new Map(),bySignedUrl=new Map(),byLogicalFile=new Map(),orderSessions=new Map(),active=null,card=null;
  var uuid=function(){return crypto.randomUUID();};
  function saved(k){try{return JSON.parse(sessionStorage.getItem(k)||'null');}catch(_){return null;}}
  function store(k,v){try{sessionStorage.setItem(k,JSON.stringify(v));}catch(_){}}
  var oldSession=saved(sessionKey),session=oldSession&&Date.now()-oldSession.at<21600000?oldSession:{id:uuid(),at:Date.now()};
  store(sessionKey,session);
  queue=Array.isArray(saved(eventKey))?saved(eventKey).slice(-1500):[];
  history=Array.isArray(saved(historyKey))?saved(historyKey).slice(-120):[];
  function online(){return navigator.onLine!==false;}
  var savedMeta=saved('pb1851-trace-v2');
  try{if(savedMeta&&Date.now()-savedMeta.at<86400000){orderSessions=new Map(savedMeta.orders);byLogicalFile=new Map(savedMeta.logical);byServerFile=new Map(savedMeta.files);}}catch(_){}
  function saveMeta(){store('pb1851-trace-v2',{at:Date.now(),orders:[...orderSessions].slice(-200),logical:[...byLogicalFile].slice(-500),files:[...byServerFile].slice(-500)});}
  function sessionFor(order){if(!order)return session.id;return order;}
  function emit(stage,state,extra){try{
    extra=extra||{};
    var ev={eventId:uuid(),sessionId:extra.sessionId||sessionFor(extra.orderId||null),stage:stage,state:state,client:innerWidth<700?'mobile':'web',
      observedAt:Date.now(),lastProgressAt:extra.lastProgressAt||null,endEvent:extra.endEvent||null,providerCode:extra.providerCode||null,providerRequestId:extra.providerRequestId||null,
      online:online(),orderId:extra.orderId||null,
      fileId:extra.fileId||null,attemptId:extra.attemptId||null,
      serverFileId:extra.serverFileId||null,
      sentBytes:Number.isSafeInteger(extra.sentBytes)?extra.sentBytes:null,
      totalBytes:Number.isSafeInteger(extra.totalBytes)?extra.totalBytes:null,
      durationMs:Number.isSafeInteger(extra.durationMs)?extra.durationMs:null,
      errorCode:extra.errorCode?String(extra.errorCode).replace(/[^A-Za-z0-9_.:-]/g,'_').slice(0,80):null,
      httpStatus:Number.isInteger(extra.httpStatus)?extra.httpStatus:null};
    queue.push(ev);queue=queue.slice(-1500);store(eventKey,queue);
    history.push(ev);history=history.slice(-120);store(historyKey,history);
    schedule();
  }catch(_){} }
  function schedule(){
    if(disabled||scheduled)return;
    scheduled=setTimeout(function(){scheduled=0;void flush();},1300);
  }
  async function flush(){
    if(disabled||flushing||!queue.length||!online())return;
    flushing=true;
    try{
      while(queue.length&&online()){
        var batch=queue.slice(0,16);
        var response=await nativeFetch('/api/customer/uploads/health-events'+(labContext?'?_lab='+encodeURIComponent(labContext):''),{
          method:'POST',credentials:'same-origin',
          headers:{'content-type':'application/json','x-photobridge-portal':'photographer'},
          body:JSON.stringify({events:batch}),signal:AbortSignal.timeout(8000)});
        if(response.status===404){disabled=true;break;} // 503 is temporary: preserve queued events and retry.
        if(response.status===400||response.status===403||response.status===409){
          // Stale reports (e.g. a deliberately deleted draft) cannot block uploads.
          queue.splice(0,batch.length);store(eventKey,queue);
          if(response.status===409){session={id:uuid(),at:Date.now()};store(sessionKey,session);}
          continue;
        }
        if(!response.ok)break;
        queue.splice(0,batch.length);store(eventKey,queue);
      }
    }catch(_){}finally{flushing=false;}
  }
  function fileMeta(serverId){return byServerFile.get(String(serverId||''))||null;}
  function ensureCard(){
    if(card||!document.body)return;
    card=document.createElement('aside');card.id='pb1851-upload-health';
    card.dir='rtl';card.setAttribute('role','status');card.setAttribute('aria-live','polite');
    card.style.cssText='position:fixed;bottom:78px;right:12px;z-index:2147483000;max-width:min(360px,calc(100vw - 24px));background:#eff5ff;color:#183253;border:1px solid #bacfeb;box-shadow:0 6px 22px #0002;border-radius:14px;padding:12px 14px;font:14px/1.8 Tahoma,sans-serif;display:none';
    var label=document.createElement('div');label.id='pb1851-upload-title';
    var bar=document.createElement('progress');bar.id='pb1851-upload-progress';bar.max=100;bar.value=0;bar.style.cssText='display:block;width:100%;margin:6px 0';
    var actions=document.createElement('div');actions.style.cssText='display:flex;gap:12px;flex-wrap:wrap;margin-top:5px';
    var exportButton=document.createElement('button');exportButton.type='button';exportButton.textContent='گزارش خطا';
    exportButton.style.cssText='border:0;border-radius:8px;padding:4px 10px;background:#d9e8ff;color:#163c67';
    exportButton.addEventListener('click',exportDiagnostics);
    var close=document.createElement('button');close.type='button';close.textContent='بستن';
    close.style.cssText='border:0;border-radius:8px;padding:4px 10px;background:#e5e9ee';
    close.addEventListener('click',function(){card.style.display='none';});
    actions.append(exportButton,close);card.append(label,bar,actions);document.body.append(card);
  }
  function show(message,progress,failed){
    if(window.__PB1854PrintActive)return;
    ensureCard();if(!card)return;
    card.style.display='block';
    card.style.background=failed?'#fff2eb':'#eff5ff';
    card.querySelector('#pb1851-upload-title').textContent=message;
    var bar=card.querySelector('#pb1851-upload-progress');
    bar.style.display=Number.isFinite(progress)?'block':'none';
    if(Number.isFinite(progress))bar.value=Math.max(0,Math.min(100,progress));
  }
  function failText(status,onlineValue){
    if(onlineValue===false)return 'مرورگر وضعیت آفلاین گزارش کرد؛ منشأ اختلال مشخص نیست. فایل را نگه دارید.';
    if(status===413)return 'حجم فایل از حد مجاز بیشتر است؛ اندازهٔ فایل را بررسی کنید.';
    if(status===401||status===403)return 'دسترسی یا لینک ارسال معتبر نیست؛ صفحه را بررسی کرده و دوباره تلاش کنید.';
    if(status===429)return 'درخواست‌های زیادی ارسال شده؛ کمی بعد دوباره تلاش کنید.';
    if(status===422)return 'دریافت فایل یا تبدیل فرمت به مشکل خورده؛ اصل عکس را نگه دارید.';
    return 'ارسال این فایل کامل نشد؛ فایل اصلی را نگه دارید و از داخل سفارش دوباره تلاش کنید.';
  }
  function exportDiagnostics(){
    var data={version:'r1851',sessionId:session.id,exportedAt:new Date().toISOString(),
      events:history.map(function(e){return {eventId:e.eventId,sessionId:e.sessionId,orderId:e.orderId,fileId:e.fileId,attemptId:e.attemptId,serverFileId:e.serverFileId,observedAt:e.observedAt,lastProgressAt:e.lastProgressAt,endEvent:e.endEvent,providerCode:e.providerCode,providerRequestId:e.providerRequestId,stage:e.stage,state:e.state,
        errorCode:e.errorCode,httpStatus:e.httpStatus,durationMs:e.durationMs,
        totalBytes:e.totalBytes,sentBytes:e.sentBytes,online:e.online};})};
    var blob=new Blob([JSON.stringify(data,null,2)],{type:'application/json'});
    var href=URL.createObjectURL(blob),a=document.createElement('a');
    a.href=href;a.download='photobridge-upload-health-'+session.id.slice(0,8)+'.json';
    a.click();setTimeout(function(){URL.revokeObjectURL(href);},1000);
  }
  function watchStage(path,method){
    if(method==='GET'&&/^\/api\/customer\/uploads\/status\/[0-9a-f-]+$/i.test(path))return 'complete';
    if(method!=='POST')return '';
    if(path==='/api/customer/orders'||path==='/api/customer/recovery-orders')return 'create';
    if(path==='/api/customer/uploads/presign'||path==='/api/customer/uploads/recovery-presign'||/^\/api\/customer\/uploads\/[0-9a-f-]+\/retry$/i.test(path))return 'presign';
    if(path==='/api/customer/uploads/complete')return 'complete';
    if(/^\/api\/customer\/orders\/[0-9a-f-]+\/submit$/i.test(path))return 'submit';
    return '';
  }
  function bodyObject(init){
    try{
      if(typeof init?.body==='string'&&init.body.length<32768)return JSON.parse(init.body);
    }catch(_){}
    return {};
  }
  function providerEvidence(status,body,header){
    var match=String(body||'').slice(0,4096).match(/<Code>\s*([A-Za-z][A-Za-z0-9]{1,60})\s*<\/Code>/);
    var code=status>=400&&match&&match[1],allowed=['ExpiredToken','RequestExpired','AccessDenied','SignatureDoesNotMatch','InvalidAccessKeyId','SlowDown','ServiceUnavailable','InternalError','RequestTimeout','NoSuchBucket','NoSuchKey','NotFound','InsufficientStorage','QuotaExceeded'];
    var id=typeof header==='string'&&/^[A-Za-z0-9_-]{1,120}$/.test(header)?header:null;
    return {providerCode:allowed.includes(code)?code:null,providerRequestId:id};
  }
  function transferAttempt(meta){
    if(meta.transferStarted){meta.attemptId=uuid();} // another actual PUT, same logical file
    meta.transferStarted=true;saveMeta();
    return {...meta};
  }
  function tracedInit(input,init,meta){
    try{
      var h=new Headers(init?.headers||input?.headers);
      for(var pair of [['session',meta.sessionId],['attempt',meta.attemptId],['file',meta.fileId],['server-file',meta.serverFileId],['order',meta.orderId]])if(pair[1])h.set('x-pb-upload-'+pair[0],pair[1]);
      return {...init,headers:h};
    }catch(_){return init;}
  }
  window.fetch=function(input,init){
    var raw=typeof input==='string'?input:input&&input.url||'';
    var url;try{url=new URL(raw,location.href);}catch(_){return nativeFetch(input,init);}
    var method=String(init?.method||input?.method||'GET').toUpperCase();
    var stage=url.origin===location.origin?watchStage(url.pathname,method):'';
    var signed=method==='PUT'&&(bySignedUrl.get(raw)||bySignedUrl.get(url.href));
    if(signed){
      signed=transferAttempt(signed);var putAttemptId=signed.attemptId,putStart=performance.now();
      show('در حال انتقال فایل به لابراتوار…',NaN,false);
      emit('transfer','started',{...signed,attemptId:putAttemptId,totalBytes:signed.bytes});
      return nativeFetch(input,url.origin===location.origin?tracedInit(input,init,signed):init).then(function(response){
        emit('transfer',response.ok?'ok':'failed',{...signed,attemptId:putAttemptId,
          httpStatus:response.status,durationMs:Math.round(performance.now()-putStart),
          totalBytes:signed.bytes,sentBytes:null,endEvent:'fetch_resolved',...providerEvidence(response.status,'',response.headers?.get('x-amz-request-id')),
          errorCode:response.ok?null:'http_'+response.status});
        if(!response.ok){try{var copy=response.clone();void copy.text().then(function(body){var evidence=providerEvidence(response.status,body,response.headers.get('x-amz-request-id'));if(evidence.providerCode||evidence.providerRequestId)emit('transfer','failed',{...signed,...evidence,attemptId:putAttemptId,httpStatus:response.status,endEvent:'fetch_resolved',errorCode:'http_'+response.status});}).catch(function(){});}catch(_){}show(failText(response.status,online()),NaN,true);}
        else show('فایل منتقل شد؛ در حال تأیید دریافت…',100,false);
        return response;
      },function(error){
        emit('transfer',error?.name==='AbortError'?'aborted':'failed',{...signed,
          attemptId:putAttemptId,httpStatus:0,endEvent:error?.name==='TimeoutError'?'timeout':error?.name==='AbortError'?'abort':'fetch_rejected',
          durationMs:Math.round(performance.now()-putStart),
          errorCode:error?.name==='AbortError'?'aborted':'network_error'});
        if(error?.name!=='AbortError')show(failText(0,online()),NaN,true);
        throw error;
      });
    }
    if(!stage)return nativeFetch(input,init);
    if(url.searchParams.has('_lab'))labContext=url.searchParams.get('_lab');
    var body=bodyObject(init),begin=performance.now();
    var retryFile=url.pathname.match(/\/uploads\/([0-9a-f-]+)\/retry$/i)?.[1]||null;
    var statusFile=method==='GET'?url.pathname.split('/').pop():null;
    var recovery=url.pathname==='/api/customer/uploads/recovery-presign';
    var existing=fileMeta(body.fileId||body.clientFileId||statusFile||retryFile);
    var order=body.orderId||existing?.orderId||(stage==='submit'?url.pathname.split('/')[4]:null)||(stage==='presign'?orderId:null);
    var explicit=body.pbTraceFileId||body.clientFileId||body.fileId;
    var logicalKey=order&&typeof explicit==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(explicit)?order+':'+explicit:null;
    var logicalFileId=existing?.fileId||(stage==='presign'?(recovery&&body.clientFileId||retryFile||logicalKey&&byLogicalFile.get(logicalKey)||uuid()):null);
    if(logicalKey&&logicalFileId){byLogicalFile.set(logicalKey,logicalFileId);saveMeta();}
    var suppliedAttempt=typeof body.pbTraceAttemptId==='string'&&/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(body.pbTraceAttemptId)?body.pbTraceAttemptId:null;
    var attemptId=suppliedAttempt||((stage==='complete'||retryFile)&&existing?.attemptId)||uuid();
    var trace={sessionId:existing?.sessionId||sessionFor(order),attemptId,fileId:logicalFileId,orderId:order,serverFileId:existing?.serverFileId||statusFile||retryFile||null};
    emit(stage,'started',trace);
    return nativeFetch(input,stage==='create'?init:tracedInit(input,init,trace)).then(async function(response){
      var data=null;
      if(response.ok&&(stage==='presign'||stage==='create'||stage==='complete')){
        try{data=await response.clone().json();}catch(_){}
      }
      if(stage==='create'&&response.ok&&data?.order?.id){orderId=data.order.id;order=orderId;trace.orderId=order;trace.sessionId=sessionFor(order);}
      if(stage==='presign'&&response.ok&&data?.fileId){
        var meta={fileId:logicalFileId,serverFileId:data.fileId,sessionId:trace.sessionId,attemptId:attemptId,transferStarted:false,
          orderId:order,bytes:Number.isSafeInteger(body.bytes)?body.bytes:existing?.bytes||null};
        byServerFile.set(data.fileId,meta);saveMeta();
        if(data.uploadUrl)bySignedUrl.set(data.uploadUrl,meta);
        if(bySignedUrl.size>250)bySignedUrl.delete(bySignedUrl.keys().next().value);
      }
      emit(stage,response.ok?(stage==='complete'&&(data?.processing||data?.ok!==true)?'unknown':'ok'):'failed',{...trace,attemptId,fileId:logicalFileId,orderId:order,endEvent:'fetch_resolved',
        serverFileId:existing?.serverFileId|| (stage==='presign'?data?.fileId:null),
        totalBytes:existing?.bytes||null,
        httpStatus:response.status,durationMs:Math.round(performance.now()-begin),
        errorCode:response.ok?null:'http_'+response.status});
      if(!response.ok&&stage!=='create')show(failText(response.status,online()),NaN,true);
      return response;
    },function(error){
      emit(stage,error?.name==='AbortError'?'aborted':'failed',{...trace,attemptId,fileId:logicalFileId,
        orderId:order,httpStatus:0,endEvent:error?.name==='TimeoutError'?'timeout':error?.name==='AbortError'?'abort':'fetch_rejected',durationMs:Math.round(performance.now()-begin),
        errorCode:error?.name==='AbortError'?'aborted':'network_error'});
      if(error?.name!=='AbortError')show(failText(0,online()),NaN,true);
      throw error;
    });
  };
  XMLHttpRequest.prototype.open=function(method,url){
    var value=String(url||''),meta=bySignedUrl.get(value);
    if(!meta){try{meta=bySignedUrl.get(new URL(value,location.href).href);}catch(_){}}
    this.__pb1851=String(method).toUpperCase()==='PUT'?meta||null:null;
    this.__pb1851Local=false;try{this.__pb1851Local=new URL(value,location.href).origin===location.origin;}catch(_){}
    return nativeOpen.apply(this,arguments);
  };
  XMLHttpRequest.prototype.send=function(){
    var meta=this.__pb1851;
    if(!meta)return nativeSend.apply(this,arguments);
    var xhr=this;meta=transferAttempt(meta);if(this.__pb1851Local){try{for(var pair of [['session',meta.sessionId],['attempt',meta.attemptId],['file',meta.fileId],['server-file',meta.serverFileId],['order',meta.orderId]])if(pair[1])xhr.setRequestHeader('x-pb-upload-'+pair[0],pair[1]);}catch(_){}}var attemptId=meta.attemptId,begin=performance.now(),lastQuarter=-1,finished=false,lastBytes=0,lastTotal=meta.bytes,lastProgress=begin,lastProgressAt=null,stallReported=false,terminalCode='';
    active=meta;
    show('در حال انتقال فایل به لابراتوار… ۰٪',0,false);
    emit('transfer','started',{...meta,attemptId,totalBytes:meta.bytes});
    xhr.upload.addEventListener('progress',function(event){
      if(!event.lengthComputable||!event.total)return;
      lastBytes=event.loaded;lastTotal=event.total;lastProgress=performance.now();lastProgressAt=Date.now();stallReported=false;
      var percent=Math.floor(100*event.loaded/event.total);
      if(active===meta)show('در حال انتقال فایل به لابراتوار… '+percent+'٪',percent,false);
      var quarter=Math.floor(percent/25);
      if(quarter>lastQuarter){lastQuarter=quarter;emit('transfer','progress',{...meta,attemptId,
        sentBytes:event.loaded,totalBytes:event.total,lastProgressAt:lastProgressAt});}
    });
    // Passive watchdog: diagnose a stall without aborting or duplicating an upload.
    var watchdog=setInterval(function(){
      if(finished||stallReported||performance.now()-lastProgress<45000)return;
      stallReported=true;
      emit('transfer','unknown',{...meta,attemptId,sentBytes:lastBytes,totalBytes:lastTotal,lastProgressAt:lastProgressAt,
        durationMs:Math.round(performance.now()-begin),errorCode:'no_progress_45s'});
    },5000);
    xhr.addEventListener('timeout',function(){terminalCode='timeout';});
    xhr.addEventListener('abort',function(){terminalCode='aborted';});
    xhr.addEventListener('error',function(){terminalCode='network_error';});
    xhr.addEventListener('loadend',function(){
      if(finished)return;finished=true;clearInterval(watchdog);
      var ok=xhr.status>=200&&xhr.status<300;
      var evidence={};try{evidence=providerEvidence(xhr.status,xhr.responseText,xhr.getResponseHeader('x-amz-request-id'));}catch(_){}
      emit('transfer',ok?'ok':terminalCode==='aborted'?'aborted':'failed',{...meta,...evidence,attemptId,httpStatus:xhr.status,lastProgressAt:lastProgressAt,endEvent:terminalCode==='network_error'?'error':terminalCode==='aborted'?'abort':terminalCode||'load',
        durationMs:Math.round(performance.now()-begin),totalBytes:lastTotal,
        sentBytes:lastBytes,errorCode:ok?null:(xhr.status?'http_'+xhr.status:terminalCode||'network_error')});
      if(ok){if(active===meta)show('فایل منتقل شد؛ در حال تأیید دریافت…',100,false);}
      else show(failText(xhr.status,online()),NaN,true);
    });
    try{return nativeSend.apply(this,arguments);}catch(error){finished=true;clearInterval(watchdog);emit('transfer','failed',{...meta,attemptId,errorCode:'send_exception',endEvent:'error',lastProgressAt:lastProgressAt,sentBytes:lastBytes});throw error;}
  };
  window.PB1851={sessionId:session.id,exportDiagnostics:exportDiagnostics};
  addEventListener('online',function(){void flush();});
  addEventListener('visibilitychange',function(){if(document.visibilityState==='hidden')void flush();});
  setInterval(function(){if(queue.length)void flush();},15000);
  if(queue.length)schedule();
})();
