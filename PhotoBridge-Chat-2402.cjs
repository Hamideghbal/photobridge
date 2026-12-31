'use strict'
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),hash=b=>require('node:crypto').createHash('sha256').update(b).digest('hex')
function patch(input,out){
 const b=fs.readFileSync(input),sha=hash(b),photo=sha==='8ae2ebe777a7744885c02421282e5760dd66d5b6a9aa0e4bb009102b89d62572'
 assert(photo||['e8ddd44588d4d71125d94cee99fcd8a12e4c7412fa2c26fd372a610bced56900','5da7919f0de5269f7324693e5fd8a7a865433efb2e0ed92cb13aaa0ae854c0c2'].includes(sha),'Expected Lab 184/185 or Photographer Legacy 38')
 const root=JSON.parse(b.subarray(16,16+b.readUInt32LE(12))),base=8+b.readUInt32LE(4),map={}
 function read(name){const e=root.files[name];return map[name]??b.subarray(base+Number(e.offset),base+Number(e.offset)+e.size).toString()}
 function edit(name,a,c){const s=read(name);assert.equal(s.split(a).length,2,name+' '+a);map[name]=s.replace(a,()=>c)}
 const pkg=JSON.parse(read('package.json'));pkg.version=photo?'1.0.39':'1.0.186';map['package.json']=JSON.stringify(pkg,null,2)
 if(photo){
  edit('alerts.cjs','if(!uuid(lab))return',`if(!uuid(lab))return
 if(event==='lab_chat_message'&&uuid(meta.chatId))return {lab,chatId:meta.chatId}`)
  edit('notice-preload.cjs',"button.textContent=item.target.invoice?", "button.textContent=item.target.chatId?'مشاهده گفتگو':item.target.invoice?")
  edit('notice-preload.cjs','card.append(button)',`if(item.target.chatId){card.style.cursor='pointer';card.onclick=e=>{if(!button.contains(e.target))button.click()}}
      card.append(button)`)
  edit('desktop.cjs','setInterval(()=>void poll(true),15000)','setInterval(()=>void poll(true),8000)')
  edit('desktop.cjs','pendingDetail=null\n    if(item?.target)',`if(item?.target?.chatId){
      const id=pendingDetail
      const attempt=async()=>{
        if(pendingDetail!==id||win.isDestroyed()||!remote.some(row=>row.eventId===id))return
        if(await win.webContents.executeJavaScript("typeof window.pb2402ShowChat==='function'").catch(()=>false)){
         if(pendingDetail===id){pendingDetail=null;win.webContents.send('notice:detail',{...item.target,notice:id})}
        }else if(++count<30)setTimeout(attempt,400)
        else if(pendingDetail===id){pendingDetail=null;void projectDialog({message:'برای نمایش گفتگو، ظاهر برنامه را به‌روز کنید.'})}
      }
      let count=0;void attempt();return
    }
    pendingDetail=null
    if(item?.target)`)
 }else{
  const n='native-alerts.cjs'
  edit(n,'healthyBackgroundInterval=60000','healthyBackgroundInterval=10000')
  edit(n,'if(this.foreground())void this.flushReceipts','void this.flushReceipts')
  edit(n,'if(!this.foreground()||this.chatBusy)return','if(this.chatBusy)return')
  edit(n,'if(this.foreground()&&this.getUserId())','if(this.getUserId())')
  edit('chat-alerts.cjs',"json('/api/lab/platform-chat'),","json('/api/lab/platform-chat').catch(()=>({messages:[]})),")
  edit('chat-alerts.cjs','const since=store.get(key);','const since=Math.max(0,Number(store.get(key)||0)-30000);')
  edit('alert-renderer.js','row.append(title,body);',`row.append(title,body);
   if(n.chatThread&&n.chatThread!=='platform'){
    const btn=document.createElement('button');btn.type='button';btn.textContent='مشاهده گفتگو';
    btn.onclick=async()=>{if(btn.disabled)return;btn.disabled=true;try{if(!await window.labAlert.open([n.id]))throw Error();await refresh()}catch{status('گفتگو باز نشد. اتصال و به‌روزرسانی ظاهر را بررسی کنید.')}finally{btn.disabled=false}};
    title.onclick=body.onclick=()=>btn.click();title.style.cursor=body.style.cursor='pointer';row.append(btn)
   }`)
  edit('alert-window.cjs','if(open)await this.open();',`if(open){
    const chosen=this.items.filter(item=>Array.isArray(ids)&&ids.includes(item.id));
    if(!chosen.length)return false;
    const target=chosen.find(item=>item.replyTo?.customerId&&item.chatThread);
    if(target){
      if(!await this.open(target,account))return false;
      ids=[target.id]
    }else await this.open()
  }`)
  edit('main.cjs',"open:()=>show()});const {NativeAlerts}",`open:async(item,lab)=>{
   await show();if(!item)return;
   const target={role:'lab',lab,thread:item.replyTo.customerId,id:item.id.slice(5)};
   if(![lab,target.thread,target.id].every(s=>/^[a-f0-9-]{36}$/i.test(s)))return false;
   for(let i=0;i<35;i++){
    if(!alive(win)||!store.get('auth')||store.get('labId')!==lab)return false;
    if(win.webContents.getURL().startsWith(origin+'/')){
     const result=await win.webContents.executeJavaScript("window.pb2402ShowChat?.("+JSON.stringify(target)+")").catch(()=>undefined);
     if(typeof result==='boolean')return result
    }
    await new Promise(resolve=>setTimeout(resolve,350))
   }
   return false
  }});const {NativeAlerts}`)
  const lock=JSON.parse(read('protected-source-lock.json'))
  for(const name in map)if(name!=='package.json'){
   lock.sourceFiles[name]=hash(map[name]);if(!lock.packagedFiles.includes(name))lock.packagedFiles.push(name)
  }
  map['protected-source-lock.json']=JSON.stringify(lock,null,2)
 }
 const chunks=[];let off=0
 function walk(files,p=''){
  for(const [name,e] of Object.entries(files)){
   const k=p+name;if(e.files){walk(e.files,k+'/');continue}
   if(e.unpacked)continue
   const start=base+Number(e.offset);let bytes=b.subarray(start,start+e.size)
   if(k in map){bytes=Buffer.from(map[k]);e.size=bytes.length;if(e.integrity){e.integrity.hash=hash(bytes);e.integrity.blocks=[hash(bytes)]}}
   e.offset=String(off);off+=bytes.length;chunks.push(bytes)
  }
 }
 walk(root.files)
 const json=Buffer.from(JSON.stringify(root)),pad=Buffer.alloc((4-json.length%4)%4),head=Buffer.alloc(16)
 ;[4,8+json.length+pad.length,4+json.length+pad.length,json.length].forEach((n,i)=>head.writeUInt32LE(n,i*4))
 fs.writeFileSync(out,Buffer.concat([head,json,pad,...chunks]),{flag:'wx'})
 return {photo,pkg,map}
}


const base=path.join(process.env.LOCALAPPDATA,'Programs')
const products=['PhotoBridge Lab','PhotoBridge Photographer Legacy']
const dirs=process.argv.length>2?process.argv.slice(2):[...new Set([...products.map(n=>path.join(base,n)),...fs.readdirSync(base).filter(n=>/photobridge/i.test(n)).map(n=>path.join(base,n))])].filter(d=>fs.existsSync(path.join(d,'resources','app.asar')))
if(!dirs.length)throw Error('Drag the PhotoBridge installation folder onto BUILD.cmd')
let count=0
for(let src of dirs){
 if(fs.statSync(src).isFile())src=path.dirname(src)
 const exe=products.map(n=>n+'.exe').find(n=>fs.existsSync(path.join(src,n)))
 if(!exe)continue
 const stage=fs.mkdtempSync(path.resolve('LabChat-'))
 const target=path.join(stage,'resources');fs.mkdirSync(target)
 const result=patch(path.join(src,'resources','app.asar'),path.join(target,'app.asar'))
 const {pkg,photo}=result
 assert.equal(exe,photo?'PhotoBridge Photographer Legacy.exe':'PhotoBridge Lab.exe')
 const copy=rel=>fs.cpSync(path.join(src,rel),path.join(stage,rel),{recursive:true,filter:f=>{if(fs.lstatSync(f).isSymbolicLink())throw Error('Link not supported');return true}})
 copy(exe);copy('locales')
 for(const file of fs.readdirSync(src))if(/^(chrome_(100|200)_percent\.pak|d3dcompiler_47\.dll|ffmpeg\.dll|icudtl\.dat|libEGL\.dll|libGLESv2\.dll|LICENSE(\.electron\.txt|S\.chromium\.html)?|resources\.pak|snapshot_blob\.bin|v8_context_snapshot\.bin|vk_swiftshader\.dll|vk_swiftshader_icd\.json|vulkan-1\.dll|dxcompiler\.dll|dxil\.dll)$/i.test(file))copy(file)
 for(const dir of ['app.asar.unpacked','runtime','access-runtime'])if(fs.existsSync(path.join(src,'resources',dir)))copy(path.join('resources',dir))
 if(!photo)for(const n of ['runtime','access-runtime/bin/java.exe','app.asar.unpacked/node_modules/better-sqlite3/build/Release/better_sqlite3.node'])assert(fs.existsSync(path.join(target,n)),n)
 const out=path.resolve((photo?'Photographer':'Lab')+'-'+pkg.version+'-TEST-'+path.basename(stage).slice(-6))
 fs.renameSync(stage,out)
 console.log('TEST ONLY: '+out);count++
}
assert(count,'Select PhotoBridge Lab or PhotoBridge Photographer Legacy installation directory')
