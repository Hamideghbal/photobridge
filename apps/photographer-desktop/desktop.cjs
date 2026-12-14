const fs=require('node:fs')
const path=require('node:path')
const {monitor}=require('./alerts.cjs')
function startup(app,platform=process.platform) {
  const args=['--tray'], marker=path.join(app.getPath('userData'),'startup-tray-v2')
  const set=openAtLogin=>app.setLoginItemSettings({openAtLogin,args,...(app.isPackaged&&platform==='win32'&&process.versions.electron?{path:process.execPath}:{})})
  if(app.isPackaged&&platform==='win32'&&!fs.existsSync(marker)){
    try{set(true);if(app.getLoginItemSettings({args}).openAtLogin)fs.writeFileSync(marker,'1')}catch{}
  }
  return {label:'اجرا هنگام ورود به ویندوز',type:'checkbox',checked:app.getLoginItemSettings({args}).openAtLogin,
    click:item=>{set(item.checked);fs.writeFileSync(marker,'1')}}
}
function placement(bounds,area,compact=false,contentHeight){
  const width=Math.min(390,area.width-20),height=Math.min(Math.max(100,Number.isFinite(contentHeight)?Math.ceil(contentHeight):(compact?265:430)),area.height-20)
  const left=bounds.width&&bounds.x<area.x+area.width/2
  const top=bounds.height&&bounds.y<area.y+area.height/2
  return {width,height,x:area.x+(left?10:area.width-width-10),y:area.y+(top?10:area.height-height-10)}
}
function install(win,tray,cancelJob,pauseJob){
  const {app,Menu,session,screen,safeStorage,BrowserWindow,dialog,ipcMain}=require('electron')
  const ses=session.defaultSession
  let panel,items=[],remote=[],local=[],ready,checking=false,panelReady=false,wanted=null,quitting=false
  const seenCompleted=new Set()
  const rebuild=()=>{items=[...local,...remote].sort((a,b)=>b.time-a.time).slice(0,100)}
  let status={mode:'starting',verified:0,total:0,waiting:0,errors:0,partial:0},pending=[]
  let quietStartup=process.argv.includes('--tray'),compact=false,closedForJob=null,terminal=null
  const openedJobs=new Set(),sessionJobs=new Set()
  let contentHeight
  const labLabel=job=>job.labName||(job.lab?'لابراتوار '+job.lab.slice(0,8):'')
  function upsert(job){if(!job?.id)return;const i=pending.findIndex(x=>x.id===job.id);if(i<0)pending.push(job);else pending[i]={...pending[i],...job}}
  app.on('before-quit',()=>{quitting=true})
  function resize(){if(!panel||panel.isDestroyed())return;const bounds=tray.getBounds(),display=bounds.width?screen.getDisplayMatching(bounds):screen.getPrimaryDisplay();panel.setBounds(placement(bounds,display.workArea,compact,contentHeight))}
  function paint(){
    if(panelReady&&panel&&!panel.isDestroyed()){
      try{panel.webContents.send('notice:data',{items:(compact?local.filter(item=>sessionJobs.has(item.id)||Date.now()-item.time<120000):items).filter(item=>item.id!==status.jobId||!['completed','cancelled'].includes(status.mode)),status,compact,pending:pending.map(({id,lab,labName,count,verified,cancelling,paused,cancelIssue,orderNumber})=>({id,lab,labName:labLabel({lab,labName}),count,verified,cancelling,paused,cancelIssue,orderNumber}))})}catch{}
    }
  }
  function openMain(){
    if(win.isMinimized())win.restore()
    win.show();win.focus()
  }
  function hide(){if(compact)closedForJob=status.jobId;wanted=null;if(panel&&!panel.isDestroyed())panel.hide()}
  function reveal(){
    if(!panelReady||!wanted||!panel||panel.isDestroyed())return
    if(wanted==='manual'){panel.show();panel.focus()}
    else if(!panel.isVisible())panel.showInactive()
  }
  function show(auto=false,upload=false){
    if(auto&&!upload&&(quietStartup||compact||panel?.isVisible()))return
    if(upload&&auto&&closedForJob===status.jobId)return
    if(compact!==upload)contentHeight=undefined;compact=upload;resize();paint()
    if(!auto)quietStartup=false
    wanted=auto?'auto':'manual'
    const bounds=tray.getBounds()
    const display=bounds.width?screen.getDisplayMatching(bounds):screen.getPrimaryDisplay()
    const rect=placement(bounds,display.workArea,compact,contentHeight)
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
  ipcMain.on('notice:action',async(event,action,id)=>{
    if(!panel||panel.isDestroyed()||event.sender!==panel.webContents||event.senderFrame!==panel.webContents.mainFrame)return
    if(action==='close')hide()
    if(action==='open'){quietStartup=false;hide();openMain()}
    if(action==='size'){if(Number.isFinite(id)&&id>=100&&id<=100000&&contentHeight!==Math.ceil(id)){contentHeight=Math.ceil(id);resize()}return}
    if(action==='history'){compact=!compact;contentHeight=undefined;resize();paint();return}
    if(action==='pause'||action==='resume'){
      const job=pending.find(x=>x.id===id&&!x.cancelling);if(!job)return
      try{const result=await pauseJob({id:job.id,owner:job.owner,lab:job.lab,paused:action==='pause'});if(result.changed){upsert({...job,paused:result.paused});if(status.jobId===id)status={...status,mode:result.paused?'paused':'queued',partial:0};paint()}}catch{void dialog.showMessageBox(panel,{message:'تغییر وضعیت انجام نشد. دوباره تلاش کنید.'})}
    }
    if(action==='cancel'){
      const job=pending.find(x=>x.id===id&&!x.cancelling)
      if(!job)return
      try{const result=await cancelJob({id:job.id,owner:job.owner,lab:job.lab});if(result.cancelled){upsert({...job,cancelling:true});status={...status,mode:'cancelling',jobId:job.id,labName:labLabel(job),partial:0};paint()}else if(result.alreadySubmitted)void dialog.showMessageBox(panel,{message:'سفارش قبلاً ثبت شده است؛ وضعیت را در سفارش‌ها بررسی کنید.'})}catch{void dialog.showMessageBox(panel,{message:'لغو تأیید نشد. دوباره تلاش کنید.'})}
    }
  })
  const notify=()=>show(true)
  ses.cookies.on('changed',(_,cookie)=>{
    if(cookie.name==='photobridge_photographer_session'){remote=[];rebuild();paint()}
  })
  tray.on('click',()=>{if(panel?.isVisible()||wanted)hide();else show(false,!!status.jobId&&status.mode!=='idle')})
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
    return {id:job.id,mode:'completed',labName:labLabel(job),title:'ارسال با موفقیت انجام شد',body:'همهٔ '+job.count.toLocaleString('fa-IR')+' عکس تأیید و سفارش در سرور ثبت شد.'+(job.orderNumber?' شماره سفارش: '+job.orderNumber:''),time:job.time||Date.now()}
  }
  function cancellation(job){return {id:job.id,mode:'cancelled',labName:labLabel(job),title:'سفارش حذف شد',body:'حذف سفارش تأیید شد.'+(job.orderNumber?' شماره سفارش: '+job.orderNumber:''),time:job.time||0}}
  return {
    queued(job){if(job?.id)sessionJobs.add(job.id);terminal=null;closedForJob=null;upsert(job);status={mode:'queued',verified:0,total:job?.count||0,waiting:Math.max(1,pending.length),errors:0,partial:0,labName:labLabel(job||{}),jobId:job?.id};paint();show(true,true)},
    progress(verified,total,partial,phase,job){if(job?.id)sessionJobs.add(job.id);upsert(job);if(pending.find(x=>x.id===job?.id)?.cancelling||pending.find(x=>x.id===job?.id)?.paused)return;status={...status,mode:phase||'sending',verified,total,partial:partial||0,labName:labLabel(job||{}),jobId:job?.id};paint();if(job?.id&&!openedJobs.has(job.id)){openedJobs.add(job.id);terminal=null;show(true,true)}},
    summary(state){
      pending=state.pending||[]
      for(const job of pending)sessionJobs.add(job.id)
      const cancelled=(state.cancelResults||[]).find(job=>job.id===status.jobId&&status.mode!=='cancelled')
      if(cancelled)terminal={mode:'cancelled',jobId:cancelled.id,labName:labLabel(cancelled),orderNumber:cancelled.orderNumber,total:cancelled.count,verified:0}
      const finished=(state.uploads||[]).at(-1)
      if(finished&&(!cancelled||(finished.time||0)>(cancelled.time||0)))terminal={mode:'completed',jobId:finished.id,labName:labLabel(finished),orderNumber:finished.orderNumber,total:finished.count,verified:finished.count}
      const issue=state.issues?.[0]
      const mode=!state.online&&state.waiting?'offline':state.waiting&&(issue?.status===401||issue?.code==='queue_owner_changed')?'auth':state.errors?'retry':state.waiting?'queued':'idle'
      const focus=pending.find(x=>!x.paused&&!x.cancelling)||pending[0]
      status={mode:focus?.cancelling?'cancelling':focus?.paused?'paused':mode,verified:focus?.verified||0,total:focus?.count||0,waiting:pending.length,errors:state.errors,partial:0,issue:issue?.code,labName:focus?labLabel(focus):'',jobId:focus?.id,orderNumber:focus?.orderNumber}
      if(!focus&&terminal)status=terminal
      if(focus){status.cancelIssue=focus.cancelIssue;if(!openedJobs.has(focus.id)&&!focus.paused&&!focus.cancelling){openedJobs.add(focus.id);show(true,true)}}
      // Restore successful local sends from the encrypted durable queue on every launch.
      const deleted=(state.cancelResults||[]).map(cancellation),deletedIds=new Set(deleted.map(item=>item.id))
      local=[...(state.recent||[]).filter(job=>!deletedIds.has(job.id)).map(completion),...deleted].sort((a,b)=>b.time-a.time).slice(0,100)
      rebuild();paint()
      for(const job of state.recent||[]){
        if(seenCompleted.has(job.id))continue
        seenCompleted.add(job.id)
        // A completion immediately before a crash should still be visible after login.
        if(Date.now()-job.time<120000&&!pending.length&&!terminal){terminal={mode:'completed',jobId:job.id,labName:labLabel(job),orderNumber:job.orderNumber,total:job.count,verified:job.count};status=terminal;show(true,true)}
      }
    },
    completed(job){
      if(job?.id)sessionJobs.add(job.id);
      if(!seenCompleted.has(job.id)){seenCompleted.add(job.id);local.unshift(completion(job));rebuild();paint()}
      if(!pending.length){status=terminal||{mode:'completed',jobId:job.id,labName:labLabel(job),orderNumber:job.orderNumber,total:job.count,verified:job.count};paint();show(true,true)}
    }
  }
}
module.exports={install,startup,placement}
