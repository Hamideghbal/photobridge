const {ipcRenderer}=require('electron')
let latest=null,lastHeight=0
function measure(){
 if(!latest||document.readyState==='loading')return
 const section=document.getElementById(latest.mode==='refresh'?'refresh':'menu')
 const height=Math.ceil(section.getBoundingClientRect().bottom+10)
 if(height>0&&height!==lastHeight){lastHeight=height;ipcRenderer.send('tray:measure',height)}
}
function render(data){
 latest=data
 if(document.readyState==='loading')return
 const get=id=>document.getElementById(id)
 get('version').textContent='V '+data.version
 const ui=data.uiState||{},format=t=>Number.isFinite(t)?new Intl.DateTimeFormat('fa-IR',{dateStyle:'short',timeStyle:'short'}).format(new Date(t)):'—',short=r=>String(r||'').match(/r\d+/i)?.[0]?.toUpperCase()||'—'
 get('uiRevisionStatus').textContent='آخرین بررسی: '+format(ui.lastCheck)+(ui.lastCheck&&!ui.checkOk?' (ناموفق)':'')+' · آخرین آپدیت تأییدشده: '+short(ui.appliedRevision)+'، '+format(ui.lastApplied)
 const phase={checking:'در حال بررسی',downloading:'در حال دریافت خودکار',deferred:'دریافت یا اعمال در اولین فرصت امن',current:'ظاهر به‌روز است',applied:'خودکار به‌روز شد',error:'دریافت ناموفق؛ تلاش مجدد خودکار',not_confirmed:'در انتظار تأیید بارگذاری'}[ui.phase]||''
 if(phase)get('uiRevisionStatus').textContent+=' · نسخه سرور: '+short(ui.serverRevision)+' · '+phase
 get('startup').checked=!!data.startup
 get('menu').hidden=data.mode==='refresh'
 get('refresh').hidden=data.mode!=='refresh'
 get('confirm').disabled=!!data.busy
 get('status').textContent=data.status||''
 get('status').dataset.error=String(!!data.error)
 get('status').dataset.success=String(!!data.success)
 requestAnimationFrame(measure)
}
ipcRenderer.on('tray:data',(_,data)=>render(data))
window.addEventListener('DOMContentLoaded',()=>{
 for(const button of document.querySelectorAll('button[data-action]'))button.onclick=()=>ipcRenderer.send('tray:action',button.dataset.action)
 document.getElementById('startup').onchange=e=>ipcRenderer.send('tray:action','startup',e.target.checked)
 const observer=new ResizeObserver(measure)
 for(const el of document.querySelectorAll('header,#menu,#refresh'))observer.observe(el)
 if(latest)render(latest);document.fonts?.ready.then(measure)
})
