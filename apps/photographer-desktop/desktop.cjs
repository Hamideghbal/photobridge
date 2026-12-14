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
function install(win,tray,autoUpdater){
  const {app,Menu,session,Notification,safeStorage,BrowserWindow,dialog}=require('electron')
  const ses=session.defaultSession
  let panel,items=[],local=[],ready=false,checking=false
  function paint(){
    if(!panel||panel.isDestroyed())return
    const escape=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
    const rows=items.map(x=>'<article><small>'+new Date(x.time).toLocaleString('fa-IR')+'</small><b>'+escape(x.title)+'</b><p>'+escape(x.body)+'</p></article>').join('')
    const html=`<!doctype html><html lang="fa" dir="rtl"><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none';style-src 'unsafe-inline'"><title>اعلان‌های عکاس</title>
    <style>body{background:#f3f6fb;color:#192849;font:14px/2 Tahoma;padding:16px}article{background:white;padding:16px;border-radius:14px;margin:10px 0;overflow-wrap:anywhere}small{display:block;color:#566985}p{margin:0}</style><h2>اعلان‌های سفارش‌ها</h2>${rows||'هنوز اعلانی برای نمایش نیست. برای دریافت اعلان‌ها وارد حساب عکاس شوید.'}</html>`
    panel.loadURL('data:text/html;charset=utf-8,'+encodeURIComponent(html)).catch(()=>{})
  }
  function show(){
    if(!panel||panel.isDestroyed()){
      panel=new BrowserWindow({width:470,height:650,autoHideMenuBar:true,webPreferences:{sandbox:true,contextIsolation:true,nodeIntegration:false}})
      panel.removeMenu()
      paint()
    }
    panel.show()
    void poll()
  }
  function notify(body){
    if(!Notification.isSupported())return
    const toast=new Notification({title:'PhotoBridge Photographer',body})
    toast.on('click',show)
    toast.show()
  }
  const poll=monitor({session:ses,origin:'https://photobridge.ir',vault:safeStorage,root:app.getPath('userData'),notify,
    render:rows=>{items=[...local,...rows].sort((a,b)=>b.time-a.time);paint()}})
  void poll()
  setInterval(poll,120000)
  ses.on('will-download',(_,item,contents)=>{
    if(contents===win.webContents)item.once('done',(_,state)=>{
      if(state==='completed'){
        local.unshift({title:'دانلود در ویندوز',body:'دانلود فایل کامل شد',time:Date.now()})
        local.length=Math.min(20,local.length)
        items.unshift(local[0])
        paint()
        notify('دانلود فایل کامل شد')
      }
    })
  })
  const info=message=>dialog.showMessageBox({type:'info',title:'PhotoBridge Photographer',message})
  async function upgrade(){
    if((await dialog.showMessageBox({message:'نسخه جدید آماده است. ارسال‌ها پس از اجرای مجدد ادامه می‌یابند.',buttons:['نصب و اجرای دوباره','بعداً'],cancelId:1})).response===0)
      autoUpdater.quitAndInstall(false,true)
  }
  autoUpdater.on('update-downloaded',()=>{ready=true;void upgrade()})
  autoUpdater.on('error',()=>{})
  async function check(clicked=false){
    if(ready)return clicked&&upgrade()
    if(checking)return clicked&&info('بررسی یا دانلود نسخه جدید در حال انجام است.')
    if(!app.isPackaged)return clicked&&info('به‌روزرسانی در نسخه نصب‌شده فعال است.')
    checking=true
    try{
      const result=await autoUpdater.checkForUpdates()
      if(!result)throw Error('no_feed')
      if(clicked)void info(result.isUpdateAvailable?'دانلود نسخه جدید آغاز شد.':'برنامه به‌روز است. نسخه '+app.getVersion())
      await result.downloadPromise
    }catch{if(clicked)void info('دریافت به‌روزرسانی ممکن نشد. دوباره تلاش کنید.')}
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
    {label:'اعلان‌های سفارش‌ها',accelerator:'Ctrl+Shift+N',click:show},
    {label:'به‌روزرسانی ظاهر',accelerator:'Ctrl+Shift+R',click:refresh},
    {label:'به‌روزرسانی برنامه ('+app.getVersion()+')',accelerator:'Ctrl+Shift+U',click:()=>check(true)}]
  win.setMenu(Menu.buildFromTemplate([...controls(),{role:'editMenu',label:'ویرایش'}]))
  tray.setContextMenu(Menu.buildFromTemplate([{label:'نمایش پنل عکاس',click:()=>win.show()},...controls(),startup(app),
    {label:'خروج و توقف موقت ارسال',click:()=>app.quit()}]))
}
module.exports={install,startup}
