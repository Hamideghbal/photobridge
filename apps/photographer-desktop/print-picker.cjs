const fs=require('node:fs/promises'),path=require('node:path')
const photo=name=>/\.(jpe?g|jfif|png|webp|gif|bmp|tiff?|psd|heic|heif|avif)$/i.test(name)
async function expand(base,names){
 const out=[]
 async function visit(file){
  const stat=await fs.lstat(file)
  if(stat.isSymbolicLink())return
  if(stat.isDirectory()){
   for(const entry of await fs.readdir(file,{withFileTypes:true}))
    if(entry.isDirectory()||entry.isFile()&&photo(entry.name))await visit(path.join(file,entry.name))
  }else if(stat.isFile()&&stat.size&&photo(file))out.push({file,relative:path.relative(base,file).split(path.sep).join('/')})
 }
 for(const name of new Set(names)){
  if(!name||name==='.'||name==='..'||/[\\/:]/.test(name))throw Error('invalid entry')
  await visit(path.join(base,name))
 }
 return out
}
function install(win,origin){
 const {BrowserWindow,ipcMain,app}=require('electron')
 let busy=false,last=app.getPath('pictures')
 ipcMain.handle('desktop:pick-print',async(event,token)=>{
  const wc=win.webContents,frame=event.senderFrame
  const valid=()=>!wc.isDestroyed()&&event.sender===wc&&frame===wc.mainFrame&&new URL(frame.url).origin===origin
  if(busy||!valid()||typeof token!=='string'||!/^[a-f0-9-]{36}$/.test(token))return null
  busy=true
  let child
  try{
   const chosen=await new Promise((resolve,reject)=>{
    child=new BrowserWindow({parent:win,modal:true,width:830,height:590,minWidth:490,minHeight:350,autoHideMenuBar:true,title:'انتخاب عکس و پوشه',webPreferences:{sandbox:true,contextIsolation:true,nodeIntegration:false,preload:path.join(__dirname,'print-picker-preload.cjs')}})
    const page=child.webContents
    page.setWindowOpenHandler(()=>({action:'deny'}))
    page.on('will-navigate',e=>e.preventDefault())
    let dir=last,allowed=new Set(),revision=0
    ipcMain.handle('pb2369:browse',async(e,action,value,rev)=>{
     if(child.isDestroyed()||e.sender!==page||e.senderFrame!==page.mainFrame||!valid())throw Error('closed')
     if(action==='accept'){
      if(rev!==revision||!Array.isArray(value)||!value.length||!value.every(n=>allowed.has(n)))throw Error('invalid selection')
      last=dir;resolve({dir,names:value});return
     }
     let target=dir
     if(action==='up')target=path.dirname(dir)
     if(action==='open'&&allowed.has(value))target=path.join(dir,value)
     if(action==='path'&&typeof value==='string'&&/^[a-z]:[\\/]/i.test(value))target=path.resolve(value)
     if(['desktop','pictures','documents','downloads','home'].includes(action))target=app.getPath(action)
     const rows=(await fs.readdir(target,{withFileTypes:true})).filter(d=>d.isDirectory()||d.isFile()&&photo(d.name)).map(d=>({name:d.name,folder:d.isDirectory()}))
     rows.sort((a,b)=>Number(b.folder)-Number(a.folder)||a.name.localeCompare(b.name,undefined,{numeric:true}))
     dir=target;allowed=new Set(rows.map(r=>r.name));return {rows,dir,revision:++revision}
    })
    child.once('closed',()=>resolve(null))
    child.loadURL('data:text/html;charset=utf-8,'+encodeURIComponent('<!doctype html><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src '+ "'none'"+'; style-src '+ "'unsafe-inline'"+'"><title>انتخاب عکس و پوشه</title><body></body>')).catch(reject)
   })
   if(child&&!child.isDestroyed())child.destroy()
   if(!chosen||!valid())return null
   const rows=await expand(chosen.dir,chosen.names)
   if(!rows.length)return []
   if(!valid()||wc.debugger.isAttached())throw Error('unavailable')
   // Supply only locally confirmed paths to the exact pending print input.
   wc.debugger.attach('1.3')
   try{
    const {root}=await wc.debugger.sendCommand('DOM.getDocument')
    const {nodeId}=await wc.debugger.sendCommand('DOM.querySelector',{nodeId:root.nodeId,selector:'input[type=file][data-pb-print-target="'+token+'"]'})
    if(!nodeId||!valid())throw Error('expired')
    await wc.debugger.sendCommand('DOM.setFileInputFiles',{nodeId,files:rows.map(r=>r.file)})
    return rows.map(r=>r.relative)
   }finally{if(!wc.isDestroyed()&&wc.debugger.isAttached())wc.debugger.detach()}
  }finally{ipcMain.removeHandler('pb2369:browse');if(child&&!child.isDestroyed())child.destroy();busy=false}
 })
}
module.exports={install,expand}
