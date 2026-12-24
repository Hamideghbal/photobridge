const {ipcRenderer}=require('electron')
window.addEventListener('DOMContentLoaded',()=>{
 const add=(parent,tag,text='')=>{const el=document.createElement(tag);el.textContent=text;parent.append(el);return el}
 const body=document.body,top=add(body,'header'),area=add(body,'main'),side=add(area,'aside'),list=add(area,'select'),bottom=add(body,'footer'),status=add(bottom,'span')
 add(document.head,'style',`
 body{margin:0;height:100vh;display:flex;flex-direction:column;font:14px "Segoe UI",Tahoma;color:#23354a}
 header,footer{display:flex;align-items:center;gap:8px;padding:12px;background:#f4f7fb}
 main{display:flex;flex:1;min-height:0}aside{width:125px;padding:10px;display:grid;align-content:start;gap:8px}
 button,input,select{font:inherit;border:1px solid #d6deea;border-radius:6px;padding:8px;background:white}
 button{cursor:pointer}button:hover{background:#edf4ff}select,input,span{flex:1;min-width:0}select{border-radius:0}
 option{padding:6px}footer button:last-child{background:#2257c6;color:white;min-width:96px}button:disabled{opacity:.5}
 span{direction:rtl;text-align:right}`)
 const btn=(p,label,fn)=>{const b=add(p,'button',label);b.onclick=fn;return b}
 btn(top,'↑',()=>go('up'))
 const address=add(top,'input');address.setAttribute('aria-label','مسیر')
 address.onkeydown=e=>{if(e.key==='Enter')go('path',address.value)}
 btn(top,'برو',()=>go('path',address.value))
 for(const [key,label] of Object.entries({home:'خانه',desktop:'دسکتاپ',pictures:'تصاویر',documents:'اسناد',downloads:'دانلودها'}))btn(side,label,()=>go(key))
 list.multiple=true;list.size=12;list.setAttribute('aria-label','عکس‌ها و پوشه‌ها')
 let rev=0,loading=false
 const selection=()=>Array.from(list.selectedOptions,o=>o.value)
 function refresh(){const n=selection().length;submit.disabled=!n||loading;status.textContent=n?n.toLocaleString('fa-IR')+' مورد انتخاب شد':'با Ctrl یا Shift چند مورد را انتخاب کنید. دابل‌کلیک پوشه را باز می‌کند.'}
 async function go(action,value){
  if(loading)return
  loading=true;list.disabled=true;submit.disabled=true
  try{
   const result=await ipcRenderer.invoke('pb2369:browse',action,value,rev)
   if(action==='accept')return
   rev=result.revision;address.value=result.dir;list.replaceChildren()
   for(const row of result.rows){
    const option=add(list,'option',(row.folder?'📁  ':'🖼  ')+row.name)
    option.value=row.name;option.dataset.folder=row.folder?'1':'0'
   }
   list.scrollTop=0;loading=false;list.disabled=false;refresh();list.focus()
  }catch{loading=false;list.disabled=false;refresh();status.textContent='مسیر در دسترس نیست. مسیر دیگری را انتخاب کنید.'}
 }
 function open(){const o=list.selectedOptions[0];if(!o)return;if(o.dataset.folder==='1'&&selection().length===1)go('open',o.value);else go('accept',selection())}
 list.ondblclick=open;list.onchange=refresh
 list.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();open()}if(e.key==='Backspace')go('up')}
 window.onkeydown=e=>{if(e.key==='Escape')window.close()}
 btn(bottom,'انصراف',()=>window.close())
 const submit=btn(bottom,'آپلود',()=>go('accept',selection()))
 go('start')
})
