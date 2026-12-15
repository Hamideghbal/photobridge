const {ipcRenderer}=require('electron')
let latest=null
function render(data){
 latest=data
 if(document.readyState==='loading')return
 const get=id=>document.getElementById(id)
 get('version').textContent='V '+data.version
 get('startup').checked=!!data.startup
 get('menu').hidden=data.mode==='refresh'
 get('refresh').hidden=data.mode!=='refresh'
 get('confirm').disabled=!!data.busy
 get('status').textContent=data.status||''
 get('status').dataset.error=String(!!data.error)
 get('status').dataset.success=String(!!data.success)
}
ipcRenderer.on('tray:data',(_,data)=>render(data))
window.addEventListener('DOMContentLoaded',()=>{
 for(const button of document.querySelectorAll('button[data-action]'))button.onclick=()=>ipcRenderer.send('tray:action',button.dataset.action)
 document.getElementById('startup').onchange=e=>ipcRenderer.send('tray:action','startup',e.target.checked)
 if(latest)render(latest)
})
