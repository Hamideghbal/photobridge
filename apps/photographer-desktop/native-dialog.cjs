const path=require('node:path')
function showProjectDialog({BrowserWindow,ipcMain,parent,message,buttons=['تأیید'],cancelId=0}){
 return new Promise(resolve=>{
  let win,settled=false
  const finish=response=>{
   if(settled)return
   settled=true;ipcMain.removeListener('pb:project-dialog-answer',answer)
   try{if(win&&!win.isDestroyed())win.destroy()}catch{}
   resolve({response})
  }
  const answer=(event,value)=>{
   if(!win||win.isDestroyed()||event.sender!==win.webContents||event.senderFrame!==win.webContents.mainFrame)return
   if(Number.isInteger(value)&&value>=0&&value<buttons.length)finish(value)
  }
  try{
   const owner=parent&&!parent.isDestroyed()&&parent.isVisible()?parent:undefined
   win=new BrowserWindow({width:440,height:225,show:false,parent:owner,modal:!!owner,frame:false,resizable:false,skipTaskbar:true,alwaysOnTop:true,backgroundColor:'#ffffff',webPreferences:{preload:path.join(__dirname,'native-dialog-preload.cjs'),sandbox:true,contextIsolation:true,nodeIntegration:false}})
   win.webContents.on('will-navigate',e=>e.preventDefault())
   win.webContents.setWindowOpenHandler(()=>({action:'deny'}))
   win.on('closed',()=>finish(cancelId))
   ipcMain.on('pb:project-dialog-answer',answer)
   win.loadFile(path.join(__dirname,'native-dialog.html')).then(()=>{
    if(settled||win.isDestroyed())return
    win.webContents.send('pb:project-dialog-data',{message:String(message),buttons:buttons.map(String),cancelId})
    win.show();win.focus()
   }).catch(()=>finish(cancelId))
  }catch{finish(cancelId)}
 })
}
module.exports={showProjectDialog}
