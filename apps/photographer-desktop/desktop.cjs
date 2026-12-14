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
  const {app,Menu,session,screen,safeStorage,BrowserWindow,dialog}=require('electron')
  const ses=session.defaultSession
  let panel,items=[],local=[],ready,checking=false,hideTimer,manual=false,lastPaint=null
  function paint(){
    if(!panel||panel.isDestroyed())return
    const escape=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
    const rows=items.map(x=>'<article><small>'+new Date(x.time).toLocaleString('fa-IR')+'</small><b>'+escape(x.title)+'</b><p>'+escape(x.body)+'</p></article>').join('')
    const html=`<!doctype html><html lang="fa" dir="rtl"><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none';style-src 'unsafe-inline'"><title>اعلان‌های عکاس</title>
    <style>body{margin:0;background:#f3f6fb;color:#192849;font:13px/1.8 Tahoma;padding:0 12px}h2{position:sticky;top:0;background:#183662;color:white;padding:12px;margin:0 -12px;font-size:15px}button{float:left;color:white;background:none;border:0;cursor:pointer;font-size:20px}article{background:white;padding:16px;border-radius:14px;margin:10px 0;overflow-wrap:anywhere}small{display:block;color:#566985}p{margin:0}</style><h2><a href="about:blank" style="float:left;color:white;text-decoration:none" aria-label="بستن">✕</a>فوتوبریج • اعلان‌های عکاس</h2><a href="about:blank#open" style="display:block;margin:12px 0;padding:9px;border-radius:10px;text-align:center;text-decoration:none;background:#315efb;color:white;font-weight:bold">باز کردن برنامه عکاس</a>${rows||'هنوز اعلانی برای نمایش نیست. برای دریافت اعلان‌ها وارد حساب عکاس شوید.'}</html>`
    if(html===lastPaint)return
    lastPaint=html
    panel.loadURL('data:text/html;charset=utf-8,'+encodeURIComponent(html)).catch(()=>{if(lastPaint===html)lastPaint=null})
  }
  function show(auto=false){
    const bounds=tray.getBounds()
    const display=bounds.width?screen.getDisplayMatching(bounds):screen.getPrimaryDisplay()
    const rect=placement(bounds,display.workArea)
    if(!panel||panel.isDestroyed()){
      lastPaint=null
      panel=new BrowserWindow({...rect,show:false,frame:false,alwaysOnTop:true,skipTaskbar:true,resizable:false,
        webPreferences:{sandbox:true,contextIsolation:true,nodeIntegration:false}})
      panel.webContents.on('will-navigate',(event,url)=>{event.preventDefault();panel.hide();if(url==='about:blank#open'){if(win.isMinimized())win.restore();win.show();win.focus()}})
      panel.on('blur',()=>panel.hide())
      panel.on('hide',()=>{manual=false;clearTimeout(hideTimer)})
      panel.on('focus',()=>{manual=true;clearTimeout(hideTimer)})
      paint()
    }
    panel.setBounds(rect)
    if(!auto){manual=true;panel.show();panel.focus();void poll();return}
    if(manual)return
    panel.showInactive()
    clearTimeout(hideTimer)
    hideTimer=setTimeout(()=>{if(!manual&&!panel.isDestroyed())panel.hide()},12000)
  }
  const notify=()=>show(true)
  ses.cookies.on('changed',(_,cookie,cause,removed)=>{
    if(cookie.name==='photobridge_photographer_session'&&removed&&cause!=='overwrite'){local=[];items=[];paint()}
  })
  tray.on('click',()=>show())
  tray.on('double-click',()=>win.show())
  const poll=monitor({session:ses,origin:'https://photobridge.ir',vault:safeStorage,root:app.getPath('userData'),notify,
    render:rows=>{items=[...local,...rows].sort((a,b)=>b.time-a.time);paint()}})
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
  return job=>{
    const item={title:'ارسال عکس‌ها تکمیل شد',body:'آپلود '+job.count+' عکس برای سفارش '+job.id.slice(0,8)+' با موفقیت انجام شد.',time:Date.now()}
    local.unshift(item)
    local.length=Math.min(20,local.length)
    items=[item,...items].slice(0,100)
    paint()
    show(true)
  }
}
module.exports={install,startup,placement}
