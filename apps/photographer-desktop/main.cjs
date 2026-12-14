const {app,BrowserWindow,Tray,safeStorage,ipcMain,session}=require('electron')
const {Queue}=require('./queue.cjs')
const path=require('node:path')
const origin='https://photobridge.ir'
let win,tray,quitting=false
if(!app.requestSingleInstanceLock()) app.quit()
else app.whenReady().then(start)
app.on('second-instance',()=>win?.show())
app.on('before-quit',()=>{quitting=true})
function transport(job) {
  const headers={'x-photobridge-portal':'photographer','x-photobridge-queue-owner':job.owner}
  async function send(url,init,stage) {
    try {
      const response=await session.defaultSession.fetch(url,{redirect:'error',credentials:'include',...init})
      if(!response.ok) {
        const data=await response.json().catch(()=>null)
        const code=typeof data?.error==='string'&&/^[a-z0-9_-]{1,80}$/i.test(data.error)?data.error:'request_failed'
        throw Object.assign(Error(code),{status:response.status,code})
      }
      return await response.json()
    } catch(error) {
      throw Object.assign(Error(error.message||'request_failed'),{status:error.status,code:error.code,stage})
    }
  }
  return {
    api:(route,body,extra)=>send(origin+'/api/customer'+route+'?_lab='+job.lab,{
      method:'POST',headers:{...headers,...extra,'content-type':'application/json'},
      body:JSON.stringify(body),signal:AbortSignal.timeout(60000)
    },route==='/recovery-orders'?'create_order':route==='/uploads/recovery-presign'?'register_file':route.endsWith('/retry')?'probe_file':route==='/uploads/complete'?'verify_file':'submit_order'),
    async put(url,body,type,id) {
      const target=new URL(url,origin)
      const options={method:'PUT',body,signal:AbortSignal.timeout(600000),redirect:'error'}
      if(target.origin===origin) {
        if(target.pathname!=='/api/customer/uploads/local/'+id) throw Error('invalid_local_url')
        target.searchParams.set('_lab',job.lab)
        await send(target.href,{...options,headers:{...headers,'content-type':type}},'transfer_original')
      } else {
        if(target.protocol!=='https:' || !url.startsWith('https://')) throw Error('invalid_storage_url')
        try {
          const r=await fetch(target,{...options,headers:{'content-type':type}})
          if(!r.ok) throw Object.assign(Error('storage_failed'),{status:r.status})
        } catch(error) {
          throw Object.assign(Error(error.message||'storage_failed'),{status:error.status,stage:'transfer_original'})
        }
      }
    }
  }
}
function start() {
  app.setAppUserModelId('ir.photobridge.photographer')
  const icon=path.join(__dirname,'icon.png')
  const queue=new Queue(path.join(app.getPath('userData'),'originals'),safeStorage,transport,(done,total)=>{
    tray.setToolTip('PhotoBridge Photographer • تأیید شده '+done+' از '+total+' عکس')
    win.setProgressBar(done/total)
  })
  win=new BrowserWindow({width:1280,height:840,icon,show:!process.argv.includes('--tray'),
    webPreferences:{preload:path.join(__dirname,'preload.cjs'),sandbox:true,contextIsolation:true,nodeIntegration:false}})
  win.on('close',event=>{if(!quitting){event.preventDefault();win.hide()}})
  win.webContents.on('will-navigate',(e,url)=>{if(new URL(url).origin!==origin)e.preventDefault()})
  win.webContents.setWindowOpenHandler(({url})=>new URL(url).origin===origin?{action:'allow'}:{action:'deny'})
  for(const action of ['begin','add','commit']) ipcMain.handle('queue:'+action,async(e,...args)=>{
    if(e.senderFrame!==win.webContents.mainFrame || new URL(e.senderFrame.url).origin!==origin ||
       !safeStorage.isEncryptionAvailable()) throw Error('queue_unavailable')
    const result=await queue[action](...args)
    if(action==='commit'){await session.defaultSession.cookies.flushStore().catch(()=>{});void poll()}
    return result
  })
  tray=new Tray(icon)
  const uploadNotice=require('./desktop.cjs').install(win,tray)
  async function poll() {
    try {
      const state=await queue.tick()
      if(!state)return
      win.setProgressBar(-1)
      const issue=state.issues?.[0]
      const details=issue?' • '+[issue.stage,issue.status,issue.code].filter(Boolean).join(' / '):''
      tray.setToolTip(('فوتوبریج • در صف '+state.waiting+' • نیازمند بررسی '+state.errors+details).slice(0,127))
      for(const job of state.uploads)uploadNotice(job)
    } catch {tray.setToolTip('خطا در خواندن صف ارسال')}
  }
  void poll()
  setInterval(poll,4000)
  require('electron').powerMonitor.on('resume',poll)
  const open=()=>win.loadURL(origin+'/photographer').catch(()=>setTimeout(open,15000))
  if(process.argv.includes('--tray'))win.once('show',open)
  else open()
}
