const {app,BrowserWindow,Tray,safeStorage,ipcMain,session,net,powerMonitor}=require('electron')
const {request}=require('./upload-network.cjs')
const {Queue}=require('./queue.cjs')
const path=require('node:path')
const origin='https://photobridge.ir'
let win,tray,quitting=false
if(!app.requestSingleInstanceLock()) app.quit()
else app.whenReady().then(start)
app.on('second-instance',(_event,argv)=>{if(!argv.includes('--tray'))win?.show()})
app.on('before-quit',()=>{quitting=true})
function transport(job) {
  const headers={'x-photobridge-portal':'photographer','x-photobridge-queue-owner':job.owner}
  const send=(url,options)=>request(net,session.defaultSession,url,{authenticated:true,...options})
  return {
    labName:async signal=>{const data=await send(origin+'/api/customer/labs?_lab='+job.lab,{headers,signal});return data?.memberships?.find(x=>x.id===job.lab)?.name||''},
    cancelDraft:async()=>{
      const base=origin+'/api/customer/orders/'+job.id,scope='?_lab='+job.lab;
      try{return await send(base+'/recovery-cancel'+scope,{method:'POST',headers:{...headers,'content-type':'application/json'},body:Buffer.from('{}')})}
      catch(error){
        if(![404,405].includes(error.status))throw error;
        // Compatibility with the previous deployed API. Never report confirmed cancellation on a failed request.
        const current=await send(base+scope,{headers});
        if(current?.order?.status==='cancelled')return {cancelled:true};
        if(current?.order?.status&&current.order.status!=='uploading')return {alreadySubmitted:true,orderNumber:current.order.number};
        if(current?.order?.status!=='uploading')throw error;
        const result=await send(base+'/draft'+scope,{method:'DELETE',headers});
        if(result?.ok!==true)throw error;
        return {cancelled:true};
      }
    },
    api:async(route,body,extra,signal)=>{
      const stage=route==='/recovery-orders'?'create_order':route==='/uploads/recovery-presign'?'register_file':route.endsWith('/retry')?'probe_file':route==='/uploads/complete'?'verify_file':'submit_order'
      try{return await send(origin+'/api/customer'+route+'?_lab='+job.lab,{method:'POST',headers:{...headers,...extra,'content-type':'application/json'},body:Buffer.from(JSON.stringify(body)),signal})}
      catch(error){error.stage=stage;throw error}
    },
    async put(url,body,type,id,onProgress,signal) {
      const target=new URL(url,origin)
      const options={method:'PUT',body,timeout:600000,onProgress,signal,headers:{'content-type':type||'application/octet-stream'}}
      try{
        if(target.origin===origin) {
          if(target.pathname!=='/api/customer/uploads/local/'+id)throw Error('invalid_local_url')
          target.searchParams.set('_lab',job.lab)
          await send(target.href,{...options,headers:{...headers,...options.headers}})
        }else{
          if(target.protocol!=='https:'||!url.startsWith('https://'))throw Error('invalid_storage_url')
          await request(net,session.defaultSession,target.href,options)
        }
      }catch(error){error.stage='transfer_original';throw error}
    }
  }
}
async function start() {
  app.setAppUserModelId('ir.photobridge.photographer')
  const icon=path.join(__dirname,'icon.png')
  const shell=require('./ui-shell.cjs').createShell({ses:session.defaultSession,root:path.join(app.getPath('userData'),'ui-shell'),bundled:path.join(__dirname,'ui-bundle')})
  const localUi=shell.install()
  // Old network-first UI workers must not override the installed snapshot.
  // Keep the encrypted CacheStorage data, originals and session cookies intact.
  if(localUi)await session.defaultSession.clearStorageData({origin,storages:['serviceworkers']}).catch(()=>{})
  let notices=null
  const display=(method,...args)=>{try{notices?.[method]?.(...args)}catch{}}
  const queue=new Queue(path.join(app.getPath('userData'),'originals'),safeStorage,transport,(done,total,partial,phase,job)=>{
    display('progress',done,total,partial,phase,job)
    try{tray.setToolTip('فوتوبریج • تأیید شده '+done+' از '+total+' عکس');win.setProgressBar(Math.min(.99,(done+partial)/Math.max(1,total)))}catch{}
  })
  win=new BrowserWindow({width:1280,height:840,icon,show:false,backgroundColor:'#f8fbff',
    webPreferences:{preload:path.join(__dirname,'preload.cjs'),sandbox:true,contextIsolation:true,nodeIntegration:false,additionalArguments:localUi?['--pb-native-ui-bundle']:[]}})
  if(!process.argv.includes('--tray')){
    const reveal=()=>{if(!win.isDestroyed())win.show()}
    win.once('ready-to-show',reveal)
    setTimeout(()=>{if(!win.isDestroyed()&&!win.isVisible())reveal()},5000).unref()
  }
  win.webContents.setUserAgent(win.webContents.getUserAgent()+' PhotoBridgePhotographerDesktop/'+app.getVersion())
  require('./portal-recovery.cjs').install(win)
  // Display the actual loaded document revision, not the latest advertised server revision.
  let loadedUi='',titleProbe=0
  function title(){if(!win.isDestroyed())win.setTitle('PhotoBridge  |  V '+app.getVersion()+'  |  UI '+(loadedUi||'—')+'  |  '+(net.isOnline()?'● آنلاین':'○ آفلاین'))}
  async function probeTitle(){
    const token=++titleProbe
    try{
      const wc=win.webContents,u=new URL(wc.getURL())
      if(u.origin!==origin||!(/^\/photographer(?:\/|$)/.test(u.pathname)||u.pathname==='/equipment-rental/book'||(u.pathname==='/customer-crm.html'&&u.searchParams.get('portal')==='photographer'))||wc.isLoadingMainFrame())return
      const value=await wc.executeJavaScript("document.querySelector('meta[name=\\\"pb-photo-ui-revision\\\"]')?.content||''")
      if(token!==titleProbe||win.isDestroyed()||wc.getURL()!==u.href||wc.isLoadingMainFrame())return
      loadedUi=/^20\d{2}-\d{2}-\d{2}-r\d+[-\w]*$/.test(value)?value.match(/r\d+/)[0].toUpperCase():''
      title()
    }catch{}
  }
  win.on('page-title-updated',event=>{event.preventDefault();title()})
  win.webContents.on('did-start-navigation',(_e,_url,inPlace,mainFrame)=>{if(mainFrame&&!inPlace){++titleProbe;loadedUi='';title()}})
  win.webContents.on('did-finish-load',()=>void probeTitle())
  title();setInterval(()=>{title();void probeTitle()},4000)
  win.on('close',event=>{if(!quitting){event.preventDefault();win.hide()}})
  win.webContents.on('will-navigate',(e,url)=>{if(new URL(url).origin!==origin)e.preventDefault()})
  win.webContents.setWindowOpenHandler(({url})=>new URL(url).origin===origin?{action:'allow'}:{action:'deny'})
  for(const action of ['begin','add','commit','hasCommitted','cancel']) ipcMain.handle('queue:'+action,async(e,...args)=>{
    if(e.senderFrame!==win.webContents.mainFrame || new URL(e.senderFrame.url).origin!==origin ||
       !safeStorage.isEncryptionAvailable()) throw Error('queue_unavailable')
    const result=await queue[action](...args)
    if(action==='commit'){newlyQueued.set(result.id,result);await session.defaultSession.cookies.flushStore().catch(()=>{});display('queued',result);void poll(true)}
    if(action==='cancel'){void poll(true)}
    return result
  })
  ipcMain.handle('desktop:offline-key',async e=>{
    if(e.senderFrame!==win.webContents.mainFrame||new URL(e.senderFrame.url).origin!==origin)return null
    const [cookie]=await session.defaultSession.cookies.get({url:origin,name:'photobridge_photographer_session'})
    if(!cookie?.value)return null
    return require('node:crypto').createHmac('sha256',cookie.value).update('pb-photo-offline-v1').digest('base64')
  })
  if(process.platform==='win32')require('./print-picker.cjs').install(win,origin)
  ipcMain.handle('desktop:info',e=>{if(e.senderFrame!==win.webContents.mainFrame||new URL(e.senderFrame.url).origin!==origin)throw Error('invalid_origin');return {version:app.getVersion(),online:net.isOnline()}})
  ipcMain.handle('desktop:order-deleted',(e,job)=>{if(e.senderFrame!==win.webContents.mainFrame||new URL(e.senderFrame.url).origin!==origin)throw Error('invalid_origin');if(!job||typeof job.id!=='string'||! /^[0-9a-f-]{36}$/i.test(job.id))return false;display('deleted',{id:job.id,labName:String(job.labName||'').slice(0,160),orderNumber:String(job.orderNumber||'').slice(0,40),time:Date.now()});return true})
  tray=new Tray(icon)
  // Register background worker independently of notification UI.
  try{notices=require('./desktop.cjs').install(win,tray,async meta=>{const result=await queue.cancel(meta);void poll(true);return result},async meta=>{const result=await queue.setPaused(meta);void poll(true);return result},()=>{queue.interrupt();void poll(true)},localUi?shell:null)}catch{
    tray.on('click',()=>win.show())
    if(app.isPackaged&&!win.__pbAutoUiScheduler){
      const fallback=require('./ui-update.cjs').createUiUpdater({win,ses:session.defaultSession,shell:localUi?shell:null,online:()=>net.isOnline()})
      const check=()=>{if(!win.isDestroyed()&&net.isOnline())void fallback.run(false)}
      setInterval(check,12000);win.on('show',check);win.on('focus',check);win.webContents.on('did-finish-load',check);powerMonitor.on('resume',check)
    }
  }
  // Keep the installed menu's accelerators, without showing an extra menu bar.
  win.setAutoHideMenuBar(true);win.setMenuBarVisibility(false)
  const newlyQueued=new Map()
  let firstScan=true,wakePending=true,running=false,lastOnline=null,observedOnline=net.isOnline()
  async function poll(wake=false) {
    if(wake)wakePending=true
    if(running)return
    running=true
    try {
      const online=net.isOnline()
      if(online&&lastOnline!==true)wakePending=true
      lastOnline=online
      const force=online&&wakePending
      if(online)wakePending=false
      // Show all restored cards before a large first transfer blocks the queue loop.
      if(firstScan&&online){
        const initial=await queue.tick({wake:false,online:false})
        if(initial?.pending.length)display('summary',{...initial,online:true})
      }
      firstScan=false
      const state=await queue.tick({wake:force,online})
      if(!state)return
      // A commit can arrive after this scan enumerated its files.
      for(const row of [...state.pending,...state.recent,...state.uploads,...state.cancelResults])newlyQueued.delete(row.id)
      for(const row of newlyQueued.values()){
        state.pending.push(row);state.waiting++;state.total+=row.count
      }
      newlyQueued.clear()
      display('summary',state)
      for(const job of state.uploads)display('completed',job)
      try{
        win.setProgressBar(state.waiting?Math.min(.99,state.verified/Math.max(1,state.total)):-1)
        tray.setToolTip('فوتوبریج • در صف '+state.waiting+' • نیازمند بررسی '+state.errors)
      }catch{}
    } catch {try{tray.setToolTip('خطا در خواندن صف ارسال')}catch{}}
    finally{running=false;if(wakePending&&net.isOnline())queueMicrotask(()=>void poll())}
  }
  // Startup, network return and cookie availability wake the worker without navigating the UI.
  let cookieTimer
  session.defaultSession.cookies.on('changed',(_,cookie,cause,removed)=>{
    if(cookie.name!=='photobridge_photographer_session'||removed)return
    clearTimeout(cookieTimer)
    cookieTimer=setTimeout(async()=>{await session.defaultSession.cookies.flushStore().catch(()=>{});void poll(true)},700)
  })
  void poll(true)
  setInterval(()=>{const online=net.isOnline();if(online!==observedOnline){observedOnline=online;queue.interrupt();void poll(true)}else void poll()},4000)
  powerMonitor.on('resume',()=>{queue.interrupt();void poll(true)})
  const open=()=>win.loadURL(origin+'/photographer').catch(()=>setTimeout(open,15000))
  if(process.argv.includes('--tray'))win.once('show',open)
  else open()
}


