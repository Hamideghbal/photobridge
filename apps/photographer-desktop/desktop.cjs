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
function placement(bounds,area,compact=false,cards=1){
  const width=Math.min(420,area.width-20),height=Math.min(compact?225+112*Math.max(0,cards-1):430,area.height-20)
  const left=bounds.width&&bounds.x<area.x+area.width/2
  const top=bounds.height&&bounds.y<area.y+area.height/2
  return {width,height,x:area.x+(left?10:area.width-width-10),y:area.y+(top?10:area.height-height-10)}
}
function install(win,tray,cancelJob,pauseJob,retryJobs=()=>{},shell=null){
  const {app,Menu,session,screen,safeStorage,BrowserWindow,ipcMain}=require('electron')
  const ses=session.defaultSession
  const projectDialog=(options,parent=win)=>require('./native-dialog.cjs').showProjectDialog({BrowserWindow,ipcMain,parent,...options})
  let panel,items=[],remote=[],local=[],ready,promptedVersion='',checking=false,panelReady=false,wanted=null,quitting=false
  const seenCompleted=new Set(),shownCompletions=new Set(),shownCancelled=new Set(),deletedNotices=new Map()
  const rebuild=()=>{items=[...local,...remote].sort((a,b)=>b.time-a.time).slice(0,100)}
  let status={mode:'starting',verified:0,total:0,waiting:0,errors:0,partial:0},pending=[]
  let priority=[],measured=0
  let quietStartup=process.argv.includes('--tray'),compact=false,closedForJob=null,terminal=null
  const openedJobs=new Set()
  const labLabel=job=>job.labName||(job.lab?'لابراتوار '+job.lab.slice(0,8):'')
  function upsert(job){if(!job?.id)return;const i=pending.findIndex(x=>x.id===job.id);if(i<0)pending.push(job);else pending[i]={...pending[i],...job}}
  app.on('before-quit',()=>{quitting=true})
  const cardCount=()=>Math.max(1,pending.length+(status.jobId&&!pending.some(job=>job.id===status.jobId)?1:0))
  function resize(){
    if(!panel||panel.isDestroyed())return
    const bounds=tray.getBounds(),display=bounds.width?screen.getDisplayMatching(bounds):screen.getPrimaryDisplay()
    const rect=placement(bounds,display.workArea,compact,cardCount())
    if(measured&&panel.setContentSize){
      const area=display.workArea
      panel.setContentSize(Math.min(420,area.width-40),Math.max(220,Math.min(640,area.height-80,measured)))
      const {width,height}=panel.getBounds()
      panel.setPosition(Math.max(area.x+8,area.x+area.width-width-20),Math.max(area.y+8,area.y+area.height-height-20))
      return
    }
    if(compact&&measured){
      const height=Math.min(display.workArea.height-20,measured)
      if(!bounds.height||bounds.y>=display.workArea.y+display.workArea.height/2)rect.y+=rect.height-height
      rect.height=height
    }
    panel.setBounds(rect)
  }
  function paint(){
    if(panelReady&&panel&&!panel.isDestroyed()){
      try{panel.webContents.send('notice:data',{version:app.getVersion(),priority:compact?priority:[],items:compact?[]:items,status,compact,pending:pending.map(({id,lab,labName,count,verified,cancelling,paused,cancelIssue})=>({id,lab,labName:labLabel({lab,labName}),count,verified,cancelling,paused,cancelIssue}))})}catch{}
    }
  }
  function openMain(){
    if(win.isMinimized())win.restore()
    win.show();win.focus()
  }
  function hide(){priority=[];if(compact)closedForJob=status.jobId;wanted=null;if(panel&&!panel.isDestroyed())panel.hide()}
  function reveal(){
    if(!panelReady||!wanted||!panel||panel.isDestroyed())return
    if(wanted==='manual'){panel.show();panel.focus()}
    else if(!panel.isVisible())panel.showInactive()
  }
  function show(auto=false,upload=false){
    if(auto&&!upload&&(quietStartup||compact||panel?.isVisible()))return
    if(upload&&auto&&closedForJob===status.jobId&&!['completed','cancelled'].includes(status.mode))return
    compact=upload;resize();paint()
    if(!auto)quietStartup=false
    wanted=auto?'auto':'manual'
    const bounds=tray.getBounds()
    const display=bounds.width?screen.getDisplayMatching(bounds):screen.getPrimaryDisplay()
    const rect=placement(bounds,display.workArea,compact,cardCount())
    if(!panel||panel.isDestroyed()){
      panelReady=false
      const instance=new BrowserWindow({...rect,show:false,frame:true,useContentSize:true,maximizable:false,autoHideMenuBar:true,title:"اعلان‌ها · فوتوبریج",icon:path.join(__dirname,"icon.png"),alwaysOnTop:true,skipTaskbar:true,resizable:false,
        backgroundColor:'#ffffff',webPreferences:{preload:path.join(__dirname,'notice-preload.cjs'),sandbox:true,contextIsolation:true,nodeIntegration:false,backgroundThrottling:false,autoplayPolicy:'no-user-gesture-required'}})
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
    resize();reveal()
    if(!auto)void poll()
  }
  let pendingDetail=null
  function deliverDetail(){
    if(!pendingDetail||win.isDestroyed()||win.webContents.isLoading())return
    const url=new URL(win.webContents.getURL()||'about:blank')
    if(url.origin!=='https://photobridge.ir'||!url.pathname.startsWith('/photographer'))return
    const item=remote.find(i=>i.eventId===pendingDetail)
    pendingDetail=null
    if(item?.target)win.webContents.send('notice:detail',{...item.target,notice:item.eventId})
  }
  win.webContents?.on?.('did-finish-load',deliverDetail)
  ipcMain.on('notice:action',async(event,action,id)=>{
    if(!panel||panel.isDestroyed()||event.sender!==panel.webContents||event.senderFrame!==panel.webContents.mainFrame)return
    if(action==='height'&&Number.isInteger(id)&&id>=100&&id!==measured){measured=id;resize();return}
    if(action==='close')hide()
    if(action==='open'){quietStartup=false;hide();openMain()}
    if(action==='detail'&&typeof id==='string'&&remote.some(i=>i.eventId===id&&i.target)){
      pendingDetail=id;quietStartup=false;hide();openMain();deliverDetail();return
    }
    if(action==='retry'){retryJobs();return}
    if(action==='history'){compact=false;resize();paint();return}
    if(action==='pause'||action==='resume'){
      const job=pending.find(x=>x.id===id&&!x.cancelling);if(!job)return
      try{const result=await pauseJob({id:job.id,owner:job.owner,lab:job.lab,paused:action==='pause'});if(result.changed){upsert({...job,paused:result.paused});if(status.jobId===id)status={...status,mode:result.paused?'paused':'queued',partial:0};paint()}}catch{void projectDialog({message:'تغییر وضعیت انجام نشد. دوباره تلاش کنید.'},panel)}
    }
    if(action==='cancel'){
      const job=pending.find(x=>x.id===id&&!x.cancelling)
      if(!job)return
      try{const result=await cancelJob({id:job.id,owner:job.owner,lab:job.lab});if(result.cancelled){upsert({...job,cancelling:true});status={...status,mode:'cancelling',jobId:job.id,labName:labLabel(job),partial:0};paint()}else if(result.alreadySubmitted)void projectDialog({message:'سفارش قبلاً ثبت شده است؛ وضعیت را در سفارش‌ها بررسی کنید.'},panel)}catch{void projectDialog({message:'لغو تأیید نشد. دوباره تلاش کنید.'},panel)}
    }
  })
  const notify=(_message,newNotices=[])=>{
    if(!newNotices.length)return show(true)
    quietStartup=false;closedForJob=null
    priority=[...newNotices,...priority].slice(0,80)
    show(true,true)
  }
  ses.cookies.on('changed',(_,cookie)=>{
    if(cookie.name==='photobridge_photographer_session'){priority=[];remote=[];rebuild();paint()}
  })
  tray.on('click',()=>{if(panel?.isVisible()||wanted)hide();else show(false,!!status.jobId&&status.mode!=='idle')})
  tray.on('double-click',()=>{hide();openMain()})
  const poll=monitor({session:ses,origin:'https://photobridge.ir',vault:safeStorage,root:app.getPath('userData'),notify,
    render:rows=>{remote=rows;rebuild();paint()}})
  void poll()
  setInterval(()=>void poll(true),15000)
  setInterval(poll,120000)
  const info=message=>projectDialog({message})
  async function upgrade(){
    const {file,manifest}=ready
    const answer=await projectDialog({message:'نسخه '+manifest.version+' آماده است. پس از نصب، برنامه را اجرا کنید تا ارسال‌ها ادامه پیدا کنند.',buttons:['نصب','بعداً'],cancelId:1})
    if(answer.response!==0)return
    if(pending.length){void info('ابتدا ارسال سفارش‌های در صف را کامل کنید؛ نسخه جدید آماده نصب می‌ماند.');return}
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
        if(clicked||(win.isVisible()&&promptedVersion!==ready.manifest.version)){promptedVersion=ready.manifest.version;await upgrade()}
        else if(!win.isVisible()&&promptedVersion!==ready.manifest.version)win.once('show',()=>void check())
      }else if(clicked)void info('برنامه به‌روز است. نسخه '+app.getVersion())
    }catch(error){if(clicked){const messages={manifest_unavailable:'فهرست نسخه‌های سایت در دسترس نیست.',invalid_signature:'امضای نسخه جدید معتبر نیست.',invalid_size:'اندازه فایل نصب با اطلاعات نسخه مطابقت ندارد.',invalid_hash:'هش فایل نصب معتبر نیست.',installer_failed:'اجرای فایل نصب انجام نشد.'};void info(messages[error?.message]||'ارتباط با سرویس به‌روزرسانی برقرار نشد. دوباره تلاش کنید.')}}
    finally{checking=false}
  }
  // Native updater is only active in installed builds. In development, the
  // manual menu still explains why installation checks are unavailable.
  if(app.isPackaged){
    const {net,powerMonitor}=require('electron')
    let lastCheck=0;
    const autoCheck=()=>{if(!net.isOnline()||checking||Date.now()-lastCheck<60000)return;lastCheck=Date.now();void check()};
    autoCheck();
    setInterval(autoCheck,15*60000);
    win.on('show',autoCheck);win.on('focus',autoCheck);
    powerMonitor.on('resume',()=>{lastCheck=0;autoCheck()});
    let previousOnline=net.isOnline();
    setInterval(()=>{const online=net.isOnline();if(online&&!previousOnline){lastCheck=0;autoCheck()}previousOnline=online},15000)
  }
  // A local, sandboxed menu is used instead of the OS context menu on Windows.
  // This permits true RTL labels and LTR version/shortcut fields.
  const startupItem=startup(app)
  let trayMenu=null,trayMode='menu',trayStatus='',trayBusy=false,trayError=false,traySuccess=false
  const uiStatePath=path.join(app.getPath('userData'),'ui-revision-status.json')
  let uiState={};try{uiState=JSON.parse(fs.readFileSync(uiStatePath,'utf8'))||{}}catch{}
  const noteUiCheck=entry=>{
    uiState={...uiState,lastCheck:entry.time,checkOk:entry.ok,serverRevision:entry.revision||uiState.serverRevision,phase:entry.status||'',reason:entry.reason||''}
    if(entry.applied){uiState.lastApplied=entry.time;uiState.appliedRevision=entry.revision}
    try{fs.writeFileSync(uiStatePath,JSON.stringify(uiState))}catch{}
    sendTray()
  }
  const uiUpdater=app.isPackaged?require('./ui-update.cjs').createUiUpdater({win,ses,shell,online:()=>require('electron').net.isOnline(),onCheck:noteUiCheck,onApplied:revision=>{if(!win.isVisible()){try{const {Notification}=require('electron');if(Notification.isSupported())new Notification({title:'PhotoBridge',body:'ظاهر برنامه با موفقیت به‌روز شد · '+(revision.match(/r\d+/)?.[0].toUpperCase()||revision)}).show()}catch{}}}}):null
  const sendTray=()=>{if(trayMenu&&!trayMenu.isDestroyed())trayMenu.webContents.send('tray:data',{version:app.getVersion(),startup:startupItem.checked,mode:trayMode,status:trayStatus,busy:trayBusy,error:trayError,success:traySuccess,uiState})}
  function showTrayMenu(mode='menu'){
    trayMode=mode;trayStatus='';trayError=false;traySuccess=false
    const bounds=tray.getBounds(),display=bounds.width?screen.getDisplayMatching(bounds):screen.getPrimaryDisplay()
    const area=display.workArea,width=Math.min(355,area.width-20),height=Math.min(mode==='refresh'?270:355,area.height-20)
    const position={width,height,x:Math.max(area.x+10,Math.min(bounds.x+bounds.width-width,area.x+area.width-width-10)),y:Math.max(area.y+10,Math.min(bounds.y-height-6,area.y+area.height-height-10))}
    if(trayMenu&&!trayMenu.isDestroyed()){trayMenu.setBounds(position);sendTray();trayMenu.show();trayMenu.focus();return}
    const instance=new BrowserWindow({...position,show:false,frame:false,resizable:false,skipTaskbar:true,alwaysOnTop:true,backgroundColor:'#ffffff',webPreferences:{preload:path.join(__dirname,'tray-menu-preload.cjs'),sandbox:true,contextIsolation:true,nodeIntegration:false}})
    trayMenu=instance
    instance.webContents.on('will-navigate',event=>event.preventDefault())
    instance.webContents.setWindowOpenHandler(()=>({action:'deny'}))
    instance.on('blur',()=>{if(!trayBusy&&!instance.isDestroyed())instance.hide()})
    instance.on('closed',()=>{if(trayMenu===instance)trayMenu=null})
    instance.loadFile(path.join(__dirname,'tray-menu.html')).then(()=>{if(trayMenu===instance&&!instance.isDestroyed()){sendTray();instance.show();instance.focus()}}).catch(()=>{if(!instance.isDestroyed())instance.destroy()})
  }
  function hideTrayMenu(){if(trayMenu&&!trayMenu.isDestroyed())trayMenu.hide()}
  async function performRefresh(){
    if(trayBusy)return
    trayBusy=true;trayError=false;traySuccess=false;trayStatus='در حال بررسی نسخه سرور…';sendTray()
    try{
      if(!uiUpdater)throw Error('not_packaged')
      win.show()
      const result=await uiUpdater.run(true,()=>{trayStatus='در حال بارگذاری و تأیید ظاهر جدید…';sendTray()})
      if(result.status==='applied'){
        traySuccess=true
        trayStatus='ظاهر برنامه با موفقیت به‌روز شد · '+(result.revision.match(/r\d+/)?.[0].toUpperCase()||result.revision)
        sendTray()
        setTimeout(()=>{if(traySuccess&&trayMode==='refresh'&&!trayBusy)hideTrayMenu()},6000)
      }else{
        trayError=true
        trayStatus=result.status==='busy'||result.status==='deferred'?'صفحه در حال بارگذاری است؛ دوباره تلاش کنید.':result.status==='not_confirmed'?'بارگذاری انجام شد، اما نسخه جدید هنوز تأیید نشده است. دوباره تلاش کنید.':'ارتباط با سرور یا دریافت نسخه جدید تأیید نشد.'
      }
    }catch{trayError=true;trayStatus='به‌روزرسانی ظاهر تأیید نشد. دوباره تلاش کنید.'}
    finally{trayBusy=false;sendTray()}
  }
  if(uiUpdater){
    win.__pbAutoUiScheduler=true
    const {net,powerMonitor}=require('electron')
    const checkUi=()=>{if(!win.isDestroyed()&&net.isOnline()&&!trayBusy)void uiUpdater.run(false)}
    setInterval(checkUi,12000);win.on('focus',checkUi);win.on('show',checkUi);win.webContents.on('did-finish-load',checkUi);setTimeout(checkUi,7000)
    powerMonitor.on('resume',checkUi)
    let lastOnline=net.isOnline()
    setInterval(()=>{const online=net.isOnline();if(online&&!lastOnline)checkUi();lastOnline=online},5000)
  }
  function refresh(){showTrayMenu('refresh')}
  ipcMain.on('tray:measure',(event,height)=>{
    if(!trayMenu||trayMenu.isDestroyed()||event.sender!==trayMenu.webContents||event.senderFrame!==trayMenu.webContents.mainFrame||!Number.isInteger(height)||height<100||height>1200)return
    const bounds=tray.getBounds(),display=bounds.width?screen.getDisplayMatching(bounds):screen.getPrimaryDisplay()
    const area=display.workArea,rect=trayMenu.getBounds(),h=Math.min(height,area.height-20)
    if(rect.height!==h)trayMenu.setBounds({...rect,height:h,y:Math.max(area.y+10,Math.min(bounds.y-h-6,area.y+area.height-h-10))})
  })
  ipcMain.on('tray:action',(event,action,value)=>{
    if(!trayMenu||trayMenu.isDestroyed()||event.sender!==trayMenu.webContents||event.senderFrame!==trayMenu.webContents.mainFrame||trayBusy)return
    if(action==='startup'&&typeof value==='boolean'){startupItem.checked=value;try{startupItem.click(startupItem)}catch{startupItem.checked=!value}sendTray();return}
    if(action==='refresh'){showTrayMenu('refresh');return}
    if(action==='back'){hideTrayMenu();return}
    if(action==='confirm-refresh'&&trayMode==='refresh'){void performRefresh();return}
    if(trayMode!=='menu')return
    hideTrayMenu()
    if(action==='open')openMain()
    if(action==='notices')show()
    if(action==='update')void check(true)
    if(action==='retry')retryJobs()
    if(action==='quit')app.quit()
  })
  const controls=()=>[
    {label:'اعلان‌های سفارش‌ها',accelerator:'Ctrl+Shift+N',click:()=>show()},
    {label:'به‌روزرسانی ظاهر',accelerator:'Ctrl+Shift+R',click:refresh},
    {label:'بررسی به‌روزرسانی برنامه (V '+app.getVersion()+')',accelerator:'Ctrl+Shift+U',click:()=>check(true)}]
  win.setMenu(Menu.buildFromTemplate([...controls(),{role:'editMenu',label:'ویرایش'}]))
  if(app.isPackaged&&process.platform==='win32')tray.on('right-click',()=>showTrayMenu())
  else tray.setContextMenu(Menu.buildFromTemplate([{label:'نمایش پنل عکاس',click:()=>win.show()},...controls(),startupItem,
    {label:'تلاش مجدد ارسال‌ها',click:()=>retryJobs()}, {label:'خروج و توقف موقت ارسال',click:()=>app.quit()}]))
  function completion(job){
    return {labName:labLabel(job),title:'ارسال با موفقیت انجام شد',body:'همهٔ '+job.count.toLocaleString('fa-IR')+' عکس تأیید و سفارش در سرور ثبت شد.'+(job.orderNumber?' شماره سفارش: '+job.orderNumber:''),time:job.time||Date.now()}
  }
  function announceDeleted(job){
    if(shownCancelled.has(job.id))return
    shownCancelled.add(job.id);closedForJob=null
    terminal={mode:'cancelled',jobId:job.id,labName:labLabel(job),orderNumber:job.orderNumber,total:job.count||0,verified:0};status=terminal
    deletedNotices.set(job.id,{labName:labLabel(job),title:'سفارش حذف شد',body:(job.orderNumber?'شماره سفارش: '+job.orderNumber+' • ':'')+'لغو سفارش در سرور تأیید شد.',time:job.time||Date.now()});local=[...local,...deletedNotices.values()];rebuild();paint();show(true,true)
  }
  function announceCompletion(job){
    if(shownCompletions.has(job.id))return
    shownCompletions.add(job.id);closedForJob=null
    terminal={mode:'completed',jobId:job.id,labName:labLabel(job),orderNumber:job.orderNumber,total:job.count,verified:job.count};status=terminal
    paint();show(true,true)
  }
  return {
    deleted(job){announceDeleted(job)},
    queued(job){terminal=null;closedForJob=null;upsert(job);status={mode:'queued',verified:0,total:job?.count||0,waiting:Math.max(1,pending.length),errors:0,partial:0,labName:labLabel(job||{}),jobId:job?.id};paint();show(true,true)},
    progress(verified,total,partial,phase,job){upsert(job);if(pending.find(x=>x.id===job?.id)?.cancelling||pending.find(x=>x.id===job?.id)?.paused)return;status={...status,mode:phase||'sending',verified,total,partial:partial||0,labName:labLabel(job||{}),jobId:job?.id};paint();if(job?.id&&!openedJobs.has(job.id)){openedJobs.add(job.id);terminal=null;show(true,true)}},
    summary(state){
      pending=state.pending||[]
      const cancelled=(state.cancelResults||[]).filter(job=>job.time&&Date.now()-job.time<120000&&!shownCancelled.has(job.id))
      const finished=(state.uploads||[]).at(-1)
      if(finished)terminal={mode:'completed',jobId:finished.id,labName:labLabel(finished),orderNumber:finished.orderNumber,total:finished.count,verified:finished.count}
      const issue=state.issues?.[0]
      const mode=!state.online&&state.waiting?'offline':state.waiting&&(issue?.status===401||issue?.code==='queue_owner_changed')?'auth':state.errors?'retry':state.waiting?'queued':'idle'
      const focus=pending.find(x=>!x.paused&&!x.cancelling)||pending[0]
      status={mode:focus?.cancelling?'cancelling':focus?.paused?'paused':mode,verified:focus?.verified||0,total:focus?.count||0,waiting:state.waiting,errors:state.errors,partial:0,issue:issue?.code,labName:focus?labLabel(focus):'',jobId:focus?.id}
      if(terminal&&['cancelled','completed'].includes(terminal.mode)&&!focus)status=terminal
      if(focus){status.cancelIssue=focus.cancelIssue;if(!openedJobs.has(focus.id)&&!focus.paused&&!focus.cancelling){openedJobs.add(focus.id);show(true,true)}}
      // Restore successful local sends from the encrypted durable queue on every launch.
      local=[...(state.recent||[]).map(completion),...deletedNotices.values()]
      rebuild();paint()
      for(const job of cancelled)announceDeleted(job)
      for(const job of state.recent||[]){
        if(seenCompleted.has(job.id))continue
        seenCompleted.add(job.id)
        // A completion immediately before a crash should still be visible after login.
        if(Date.now()-job.time<120000&&!pending.length)announceCompletion(job)
      }
    },
    completed(job){
      if(!seenCompleted.has(job.id)){seenCompleted.add(job.id);local.unshift(completion(job));rebuild();paint()}
      announceCompletion(job)
    }
  }
}
module.exports={install,startup,placement}


