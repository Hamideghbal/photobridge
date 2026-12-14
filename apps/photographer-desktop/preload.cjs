const {contextBridge,ipcRenderer}=require('electron')
if(window.top===window && location.origin==='https://photobridge.ir') {
  contextBridge.exposeInMainWorld('photoBridgeQueue',{
    noticeCenter:true,
    begin:meta=>ipcRenderer.invoke('queue:begin',meta),
    add:(batch,id,payload,bytes)=>ipcRenderer.invoke('queue:add',batch,id,payload,bytes),
    commit:batch=>ipcRenderer.invoke('queue:commit',batch)
  })
}
