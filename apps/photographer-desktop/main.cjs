const {app,BrowserWindow,Tray,Menu,safeStorage,ipcMain,session,Notification}=require('electron')
const {autoUpdater}=require('electron-updater')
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
  async function send(url,init) {
    const response=await session.defaultSession.fetch(url,{redirect:'error',credentials:'include',...init})
    if(!response.ok) throw Object.assign(Error('request_failed'),{status:response.status})
    return response.json()
  }
  return {
    api:(route,body,extra)=>send(origin+'/api/customer'+route+'?_lab='+job.lab,{
      method:'POST',headers:{...headers,...extra,'content-type':'application/json'},
      body:JSON.stringify(body),signal:AbortSignal.timeout(60000)
    }),
    async put(url,body,type,id) {
      const target=new URL(url,origin)
      const options={method:'PUT',body,signal:AbortSignal.timeout(600000),redirect:'error'}
      if(target.origin===origin) {
        if(target.pathname!=='/api/customer/uploads/local/'+id) throw Error('invalid_local_url')
        target.searchParams.set('_lab',job.lab)
        await send(target.href,{...options,headers:{...headers,'content-type':type}})
      } else {
        if(target.protocol!=='https:' || !url.startsWith('https://')) throw Error('invalid_storage_url')
        const r=await fetch(target,{...options,headers:{'content-type':type}})
        if(!r.ok) throw Error('storage_failed')
      }
    }
  }
}
function start() {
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
    if(action==='commit') void poll()
    return result
  })
  tray=new Tray(icon)
  tray.on('click',()=>win.show())
  tray.setContextMenu(Menu.buildFromTemplate([
    {label:'نمایش پنل عکاس',click:()=>win.show()},
    {label:'اجرا هنگام ورود به ویندوز',type:'checkbox',checked:app.getLoginItemSettings({args:['--tray']}).openAtLogin,
      click:item=>app.setLoginItemSettings({openAtLogin:item.checked,args:['--tray']})},
    {label:'خروج و توقف موقت ارسال',click:()=>app.quit()}
  ]))
  let completed
  async function poll() {
    try {
      const state=await queue.tick()
      if(!state)return
      win.setProgressBar(-1)
      tray.setToolTip('PhotoBridge Photographer • در صف '+state.waiting+' • نیازمند بررسی یا تلاش مجدد '+state.errors)
      if(state.done>completed)new Notification({title:'PhotoBridge Photographer',body:'سفارش ثبت شد. وضعیت پرداخت را در سفارش‌ها بررسی کنید.'}).show()
      completed=state.done
    } catch {tray.setToolTip('خطا در خواندن صف ارسال')}
  }
  void poll()
  setInterval(poll,4000)
  const open=()=>win.loadURL(origin+'/photographer').catch(()=>setTimeout(open,15000))
  open()
  if(app.isPackaged) {
    const update=()=>autoUpdater.checkForUpdatesAndNotify().catch(()=>{})
    update()
    setInterval(update,6*3600000)
  }
}
