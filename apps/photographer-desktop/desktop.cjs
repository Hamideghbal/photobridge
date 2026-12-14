const fs=require('node:fs')
const path=require('node:path')
const {monitor}=require('./alerts.cjs')
function startup(app,platform=process.platform) {
  const args=['--tray'], marker=path.join(app.getPath('userData'),'startup-configured')
  const set=openAtLogin=>app.setLoginItemSettings({openAtLogin,args})
  if(app.isPackaged&&platform==='win32'&&!fs.existsSync(marker)){
    try{set(true);if(app.getLoginItemSettings({args}).openAtLogin)fs.writeFileSync(marker,'1')}catch{}
  }
  return {label:'اجرا هنگام ورود به ویندوز',type:'checkbox',checked:app.getLoginItemSettings({args}).openAtLogin,
    click:item=>{set(item.checked);fs.writeFileSync(marker,'1')}}
}
function placement(bounds,area){
  const width=Math.min(390,area.width-20),height=Math.min(430,area.height-20)
  const left=bounds.width&&bounds.x<area.x+area.width/2
  const top=bounds.height&&bounds.y<area.y+area.height/2
  return {width,height,x:area.x+(left?10:area.width-width-10),y:area.y+(top?10:area.height-height-10)}
}
function install(win,tray){
  const {app,Menu,session,screen,safeStorage,BrowserWindow,dialog,ipcMain}=require('electron')
  const ses=session.defaultSession
  let panel,items=[],remote=[],local=[],ready,checking=false,panelReady=false,wanted=null,quitting=false
  const seenCompleted=new Set()
  const rebuild=()=>{items=[...local,...remote].sort((a,b)=>b.time-a.time).slice(0,100)}
  let status={mode:'starting',verified:0,total:0,waiting:0,errors:0,partial:0}
  app.on('before-quit',()=>{quitting=true})
  function paint(){
    if(panelReady&&panel&&!panel.isDestroyed()){
      try{panel.webContents.send('notice:data',{items,status})}catch{}
    }
  }
  function openMain(){
    if(win.isMinimized())win.restore()
    win.show();win.focus()
  }
  function hide(){wanted=null;if(panel&&!panel.isDestroyed())panel.hide()}
  function reveal(){
    if(!panelReady||!wanted||!panel||panel.isDestroyed())return
    if(wanted==='manual'){panel.show();panel.focus()}
    else if(!panel.isVisible())panel.showInactive()
  }
  function show(auto=false){
    if(auto&&panel?.isVisible())return
    wanted=auto?'auto':'manual'
    const bounds=tray.getBounds()
    const display=bounds.width?screen.getDisplayMatching(bounds):screen.getPrimaryDisplay()
    const rect=placement(bounds,display.workArea)
    if(!panel||panel.isDestroyed()){
      panelReady=false
      const instance=new BrowserWindow({...rect,show:false,frame:false,alwaysOnTop:true,skipTaskbar:true,resizable:false,
        backgroundColor:'#f3f6fb',webPreferences:{preload:path.join(__dirname,'notice-preload.cjs'),sandbox:true,contextIsolation:true,nodeIntegration:false,backgroundThrottling:false}})
      panel=instance
      panel.webContents.on('will-navigate',event=>event.preventDefault())
      panel.webContents.setWindowOpenHandler(()=>({action:'deny'}))
      panel.on('close',event=>{if(!quitting){event.preventDefault();hide()}})
      panel.on('closed',()=>{if(panel===instance){panel=null;panelReady=false;wanted=null}})
      panel.loadFile(path.join(__dirname,'notice.html')).then(()=>{
        if(panel!==instance||instance.isDestroyed())return
        panelReady=true;paint();reveal()
      }).catch(()=>{if(panel===instance&&!instance.isDestroyed())instance.destroy()})
    }
    panel.setBounds(rect);reveal()
    if(!auto)void poll()
  }
  ipcMain.on('notice:action',(event,action)=>{
    if(!panel||panel.isDestroyed()||event.sender!==panel.webContents||event.senderFrame!==panel.webContents.mainFrame)return
    if(action==='close')hide()
    if(action==='open'){hide();openMain()}
  })
  const notify=()=>show(true)
  ses.cookies.on('changed',(_,cookie)=>{
    if(cookie.name==='photobridge_photographer_session'){remote=[];rebuild();paint()}
  })
  tray.on('click',()=>{if(panel?.isVisible()||wanted)hide();else show()})
  tray.on('double-click',()=>{hide();openMain()})
  const poll=monitor({session:ses,origin:'https://photobridge.ir',vault:safeStorage,root:app.getPath('userData'),notify,
    render:rows=>{remote=rows;rebuild();paint()}})
  void poll()
  setInterval(poll,120000)
  const info=message=>dialog.showMessageBox({type:'info',title:'PhotoBridge Photographer',message})
  async function upgrade(){
    const {file,manifest}=ready
    const answer=await dialog.showMessageBox({message:'نسخه '+manifest.version+' آماده است. پس از نصب، برنامه را اجرا کنید تا ارسال‌ها ادامه پیدا کنند.',buttons:['نصب','بعداً'],cancelId:1})
    if(answer.response!==0)return
    const hash=require('node:crypto').createHash('sha256')
    for await(const chunk of fs.createReadStream(file))hash.update(chunk)
    if(hash.digest('hex')!==manifest.sha256){ready=null;throw Error('invalid_hash')}
    const error=await require('electron').shell.openPath(file)
    if(error)throw Error('installer_failed')
    app.quit()
  }
  async function check(clicked=false){
    if(checking)return clicked&&info('بررسی یا دانلود نسخه جدید در حال انجام است.')
    if(!app.isPackaged)return clicked&&info('به‌روزرسانی در نسخه نصب‌شده فعال است.')
    checking=true
    try{
      if(!ready)ready=await require('./signed.cjs').download(app.getPath('temp'),app.getVersion())
      if(ready){
        if(clicked||win.isVisible())await upgrade()
        else win.once('show',()=>void check(true))
      }else if(clicked)void info('برنامه به‌روز است. نسخه '+app.getVersion())
    }catch{if(clicked)void info('دریافت یا تأیید امضای نسخه جدید انجام نشد.')}
    finally{checking=false}
  }
  void check()
  setInterval(()=>void check(),6*3600000)
  async function refresh(){
    const answer=await dialog.showMessageBox({message:'صفحه دوباره بارگذاری می‌شود. ابتدا منتظر تأیید ذخیره عکس‌ها در صف بمانید.',buttons:['به‌روزرسانی ظاهر','انصراف'],cancelId:1})
    if(answer.response!==0)return
    try{
      const res=await ses.fetch('https://photobridge.ir/photographer',{cache:'no-store',signal:AbortSignal.timeout(15000)})
      if(!res.ok)throw Error('offline')
      await res.body?.cancel()
      await ses.clearCache()
      win.show()
      if(!win.webContents.isLoading())win.webContents.reloadIgnoringCache()
    }catch{void info('ارتباط با سرور برقرار نشد. ظاهر برنامه تغییر نکرد.')}
  }
  const controls=()=>[
    {label:'اعلان‌های سفارش‌ها',accelerator:'Ctrl+Shift+N',click:()=>show()},
    {label:'به‌روزرسانی ظاهر',accelerator:'Ctrl+Shift+R',click:refresh},
    {label:'به‌روزرسانی برنامه ('+app.getVersion()+')',accelerator:'Ctrl+Shift+U',click:()=>check(true)}]
  win.setMenu(Menu.buildFromTemplate([...controls(),{role:'editMenu',label:'ویرایش'}]))
  tray.setContextMenu(Menu.buildFromTemplate([{label:'نمایش پنل عکاس',click:()=>win.show()},...controls(),startup(app),
    {label:'خروج و توقف موقت ارسال',click:()=>app.quit()}]))
  function completion(job){
    return {title:'ارسال با موفقیت انجام شد',body:'همهٔ '+job.count.toLocaleString('fa-IR')+' عکس تأیید و سفارش در سرور ثبت شد.',time:job.time||Date.now()}
  }
  return {
    queued(){status={mode:'queued',verified:0,total:0,waiting:Math.max(1,status.waiting),errors:0,partial:0};paint();show(true)},
    progress(verified,total,partial,phase){status={...status,mode:phase||'sending',verified,total,partial:partial||0};paint()},
    summary(state){
      const issue=state.issues?.[0]
      const mode=!state.online&&state.waiting?'offline':state.waiting&&(issue?.status===401||issue?.code==='queue_owner_changed')?'auth':state.errors?'retry':state.waiting?'queued':'idle'
      status={mode,verified:state.verified,total:state.total,waiting:state.waiting,errors:state.errors,partial:0,issue:issue?.code}
      // Restore successful local sends from the encrypted durable queue on every launch.
      local=(state.recent||[]).map(completion)
      rebuild();paint()
      for(const job of state.recent||[]){
        if(seenCompleted.has(job.id))continue
        seenCompleted.add(job.id)
        // A completion immediately before a crash should still be visible after login.
        if(Date.now()-job.time<120000)show(true)
      }
    },
    completed(job){
      if(!seenCompleted.has(job.id)){seenCompleted.add(job.id);local.unshift(completion(job));rebuild();paint()}
      show(true)
    }
  }
}
module.exports={install,startup,placement}
