const {ipcRenderer}=require('electron')
let lastItems=null,latest=null
const fa=n=>Number(n||0).toLocaleString('fa-IR')
function render(data){
  latest=data
  if(document.readyState==='loading')return
  const s=data.status||{},list=data.items||[],get=id=>document.getElementById(id)
  get('upload').hidden=s.mode==='idle'
  get('state').textContent=s.mode==='sending'?'در حال ارسال عکس‌ها':s.mode==='retry'?'ارسال در انتظار تلاش مجدد':'در صف ارسال خودکار'
  const total=Number(s.total)||0,verified=Number(s.verified)||0,bar=get('bar')
  if(total){bar.value=Math.max(0,Math.min(99,100*verified/total))}
  else bar.removeAttribute('value')
  get('detail').textContent=(total?fa(verified)+' از '+fa(total)+' عکس تأیید شده • ':'')+(s.mode==='retry'?'پس از برقراری شرایط ارسال ادامه دارد.':s.mode==='sending'&&verified===total&&total?'در حال ثبت نهایی سفارش':s.mode==='sending'?'در حال انتقال و تأیید فایل‌ها':fa(s.waiting)+' سفارش در انتظار ارسال')
  const key=JSON.stringify(list)
  if(key===lastItems)return
  lastItems=key
  const frag=document.createDocumentFragment()
  for(const item of list){
    const card=document.createElement('article'),time=document.createElement('small'),title=document.createElement('strong'),body=document.createElement('p')
    const date=new Date(item.time);time.textContent=Number.isNaN(date.getTime())?'':date.toLocaleString('fa-IR')
    title.textContent=String(item.title||'اعلان');body.textContent=String(item.body||'');card.append(time,title,body);frag.append(card)
  }
  if(!list.length){const p=document.createElement('p');p.textContent='هنوز اعلانی برای نمایش نیست.';frag.append(p)}
  get('items').replaceChildren(frag)
}
ipcRenderer.on('notice:data',(_,data)=>render(data))
window.addEventListener('DOMContentLoaded',()=>{
  for(const id of ['close','dismiss'])document.getElementById(id).addEventListener('click',()=>ipcRenderer.send('notice:action','close'))
  document.getElementById('open').addEventListener('click',()=>ipcRenderer.send('notice:action','open'))
  if(latest)render(latest)
})
