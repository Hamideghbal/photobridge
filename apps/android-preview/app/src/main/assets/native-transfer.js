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
  function base64(bytes){let s='';for(let i=0;i<bytes.length;i+=8192)s+=String.fromCharCode(...bytes.subarray(i,i+8192));return btoa(s);}
  const delay=ms=>new Promise(r=>setTimeout(r,ms));
  const uuid=()=>crypto.randomUUID();
  let exported;
  function patch(lib){
    if(!lib||typeof lib.createManager!=='function'||lib.__pbAndroidOrderQueue)return lib;
    lib.__pbAndroidOrderQueue=true;
    const create=lib.createManager;
    lib.createManager=function(options){
      const manager=create(options),originalRun=manager.run.bind(manager),originalBusy=manager.isBusy.bind(manager),originalIdle=manager.whenIdle.bind(manager),originalPause=manager.pause.bind(manager);
      let flight=null,controller=null,activeOrder=null;
      manager.isBusy=()=>!!flight||originalBusy();
      manager.whenIdle=()=>flight?.catch(()=>{})||originalIdle();
      manager.pause=async()=>{if(controller)controller.abort();if(activeOrder)await call('order-cancel',{id:activeOrder}).catch(()=>{});if(flight)await flight.catch(()=>{});return originalPause()};
      async function waitForOrder(id,signal,onProgress,files){
        for(;;){
          if(signal?.aborted)throw Object.assign(Error('upload_paused'),{name:'AbortError'});
          const status=await call('order-status',{id});
          if(status.state==='SUCCEEDED')return true;
          if(['FAILED','CANCELLED','MISSING'].includes(status.state))throw Error(status.error||'native_order_incomplete');
          // Keep the existing web indicator synchronized with total native progress.
          for(const f of files)onProgress?.(f.id,Math.min(94,Number(status.percent)||0));
          await delay(1000);
        }
      }
      manager.run=function(makePayload,args={}){
        if(flight)return flight;
        if(!ready||args.fileIds||!manager.snapshot()&&!args.prepare)return originalRun(makePayload,args);
        controller=new AbortController();const signal=controller.signal;
        const forward=()=>controller?.abort();
        if(args.signal?.aborted)forward();else args.signal?.addEventListener('abort',forward,{once:true});
        const run=async()=>{
          if(args.prepare)await args.prepare();
          if(signal.aborted)throw Error('upload_paused');
          let snap=manager.snapshot();
          if(!snap?.groups?.length)return originalRun(makePayload,{...args,prepare:undefined});
          if(snap.state==='submitted')return snap.result;
          const authResponse=await fetch('/api/auth/me',{credentials:'include',cache:'no-store',headers:{'x-photobridge-portal':'photographer'}});
          const auth=await authResponse.json(),owner=auth?.user?.userId||auth?.user?.id,lab=manager.contextLab;
          if(!owner||!lab||sessionStorage.getItem('photobridge_admin_impersonation'))return originalRun(makePayload,{...args,prepare:undefined});
          if(snap.orderId){
            activeOrder=snap.orderId;const status=await call('order-status',{id:activeOrder});
            if(['ENQUEUED','RUNNING','BLOCKED','SUCCEEDED'].includes(status.state)){
              if(status.state!=='SUCCEEDED')await waitForOrder(activeOrder,signal,args.onProgress,snap.groups.flatMap(g=>g.files));
              return originalRun(makePayload,{...args,prepare:undefined,fileIds:undefined,signal});
            }
          }
          // Allocate and persist the same server ID before handing control to Android.
          // The existing server recovery endpoints and final submit are idempotent.
          snap.orderId=snap.orderId||uuid();activeOrder=snap.orderId;
          snap.autoResume=true;snap.state='uploading';snap.version=(snap.version||0)+1;snap.updatedAt=Math.max(Date.now(),(snap.updatedAt||0)+1);
          const specs=[];
          for(const g of snap.groups)for(const f of g.files){
            if(!f.checksum)throw Error('file_read_failed');
            f.payload=f.payload||makePayload(g,f);
            specs.push({id:f.serverId,local:f.id,size:f.size,type:f.type||'',checksum:f.checksum,payload:f.payload,done:f.state==='done'});
          }
          await options.store.save(snap);await manager.restore();
          const stage=await call('order-begin',{id:activeOrder,manifest:{id:activeOrder,owner,lab,settings:snap.settings,files:specs}});
          if(stage.state==='STAGING'){
            for(const f of specs){
              if(f.done)continue;
              const blob=await manager.getOriginal(f.local);
              for(let offset=0;offset<blob.size;offset+=256*1024){
                if(signal.aborted)throw Error('upload_paused');
                const bytes=new Uint8Array(await blob.slice(offset,offset+256*1024).arrayBuffer());
                await call('order-chunk',{id:activeOrder,file:f.id,offset,bytes:base64(bytes)});
              }
            }
            if(signal.aborted)throw Error('upload_paused');
            await call('order-commit',{id:activeOrder});
          }
          if(stage.state!=='SUCCEEDED')await waitForOrder(activeOrder,signal,args.onProgress,snap.groups.flatMap(g=>g.files));
          return originalRun(makePayload,{...args,prepare:undefined,fileIds:undefined,signal});
        };
        flight=Promise.resolve().then(run).catch(async error=>{
          if(signal.aborted&&activeOrder)await call('order-cancel',{id:activeOrder}).catch(()=>{});
          throw error;
        }).finally(()=>{args.signal?.removeEventListener('abort',forward);flight=null;controller=null;activeOrder=null});
        return flight;
      };
      return manager;
    };
    return lib;
  }
  Object.defineProperty(window,'PB1854PrintRecovery',{configurable:true,get:()=>exported,set:value=>{exported=patch(value)}});
})();
