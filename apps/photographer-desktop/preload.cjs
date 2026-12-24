const {contextBridge,ipcRenderer}=require('electron')
if(window.top===window && location.origin==='https://photobridge.ir') {
  contextBridge.exposeInMainWorld('photoBridgeQueue',{
    ...(process.platform==='win32'?{pickPrintItems:token=>ipcRenderer.invoke('desktop:pick-print',token)}:{}),
    noticeCenter:true,
    nativeUiUpdater:true,
    nativeUiBundle:process.argv?.includes('--pb-native-ui-bundle')===true,
    onNoticeDetail:callback=>{
      const receive=(_,target)=>callback(target)
      ipcRenderer.on('notice:detail',receive)
      return ()=>ipcRenderer.removeListener('notice:detail',receive)
    },
    offlineKey:()=>ipcRenderer.invoke("desktop:offline-key"),
    desktopInfo:()=>ipcRenderer.invoke('desktop:info'),
    orderDeleted:job=>ipcRenderer.invoke('desktop:order-deleted',job),
    cancel:meta=>ipcRenderer.invoke('queue:cancel',meta),
    hasCommitted:meta=>ipcRenderer.invoke('queue:hasCommitted',meta),
    begin:meta=>ipcRenderer.invoke('queue:begin',meta),
    add:(batch,id,payload,bytes)=>ipcRenderer.invoke('queue:add',batch,id,payload,bytes),
    commit:batch=>ipcRenderer.invoke('queue:commit',batch)
  })
}

