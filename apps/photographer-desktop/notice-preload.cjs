const {ipcRenderer}=require('electron')
let lastItems=null,latest=null
const fa=n=>Number(n||0).toLocaleString('fa-IR')
function render(data){
  latest=data
  if(document.readyState==='loading')return
  const s=data.status||{},list=data.items||[],get=id=>document.getElementById(id)
  get('upload').hidden=s.mode==='idle'&&!data.compact
  get('history').textContent=data.compact?'همه اعلان‌ها':'صف ارسال';get('count').textContent=fa((data.pending||[]).length)+' سفارش در صف';get('count').hidden=!(data.pending||[]).length
  get('upload').classList.toggle('deleted',s.mode==='cancelled')
  get('order').textContent=s.orderNumber?'شماره سفارش: '+s.orderNumber:'';get('order').hidden=!s.orderNumber
  const titles={starting:'در حال بررسی صف ارسال',idle:'صف ارسال خالی است',connecting:'در حال اتصال به لابراتوار',sending:'در حال ارسال عکس‌ها',finalizing:'در حال تأیید و ثبت نهایی',retry:'در انتظار تلاش مجدد',offline:'منتظر اتصال اینترنت',auth:'برای ادامه ارسال وارد حساب شوید',queued:'در صف ارسال خودکار',paused:'ارسال موقتاً متوقف است',cancelling:'ارسال متوقف شد',completed:'ارسال با موفقیت انجام شد',cancelled:'سفارش حذف شد'}
  get('state').textContent=titles[s.mode]||titles.starting
  get('lab').textContent=s.labName||'';get('lab').hidden=!s.labName
  const total=Number(s.total)||0,verified=Number(s.verified)||0,bar=get('bar')
  const partial=Math.max(0,Math.min(.99,Number(s.partial)||0))
  const active=['connecting','sending','finalizing'].includes(s.mode)
  bar.hidden=['idle','cancelled'].includes(s.mode)
  if(s.mode==='completed')bar.value=100
  else if(total){bar.value=Math.max(0,Math.min(99,100*(verified+partial)/total))}
  else if(active||s.mode==='starting')bar.removeAttribute('value');else bar.value=0
  const details={idle:'پس از انتخاب عکس و ثبت سفارش، پیشرفت اینجا نمایش داده می‌شود.',starting:'در حال خواندن سفارش‌های ذخیره‌شده',offline:'به محض اتصال، ارسال خودکار ادامه پیدا می‌کند.',auth:'فایل‌ها محفوظ‌اند. ورود به همان حساب لازم است.',retry:'فایل‌ها محفوظ‌اند؛ تلاش مجدد خودکار انجام می‌شود.',finalizing:'در انتظار تأیید ثبت سفارش در سرور',connecting:'در حال بررسی وضعیت سفارش در سرور',sending:'در حال انتقال و تأیید عکس‌ها',queued:fa(s.waiting)+' سفارش در انتظار ارسال',paused:'با دکمه ادامه، ارسال همین سفارش از سر گرفته می‌شود.',cancelling:s.cancelIssue==='server_version'?'ارسال محلی لغو شده؛ نسخه سرور هنوز لغو را تأیید نمی‌کند.':s.cancelIssue==='auth'?'ارسال محلی لغو شده؛ برای تأیید سرور وارد حساب شوید.':s.cancelIssue==='offline'?'ارسال محلی لغو شده؛ تأیید سرور بعد از اتصال.':'ارسال محلی متوقف شده؛ تلاش برای ثبت لغو در سرور.',completed:'همه عکس‌ها تأیید و سفارش ثبت شد.',cancelled:'ارسال متوقف شد و حذف سفارش تأیید شد.'}
  get('detail').textContent=(total&&!['completed','cancelled','cancelling'].includes(s.mode)?fa(verified)+' از '+fa(total)+' عکس تأیید شده • '+fa(Math.min(99,Math.floor(100*(verified+partial)/total)))+'٪ • ':'')+(details[s.mode]||'')+(s.mode==='retry'&&s.issue?' ('+s.issue+')':'')
  const selected=(data.pending||[]).find(job=>job.id===s.jobId)
  const controls=get('uploadControls');controls.hidden=!selected||!!selected.cancelling
  get('pause').textContent=selected?.paused?'ادامه':'توقف موقت';get('pause').onclick=()=>selected&&ipcRenderer.send('notice:action',selected.paused?'resume':'pause',selected.id)
  get('cancel').onclick=()=>selected&&confirmCancel(selected.id)
  if(confirmId&&!(data.pending||[]).some(job=>job.id===confirmId&&!job.cancelling))clearConfirm()
  const key=JSON.stringify([list,data.pending,s.jobId,data.compact])
  if(key===lastItems)return
  lastItems=key
  const frag=document.createDocumentFragment()
  for(const job of (data.pending||[]).filter(job=>job.id!==s.jobId)){
    const card=document.createElement('article'),name=document.createElement('strong'),body=document.createElement('p'),button=document.createElement('button')
    name.className='labName';name.textContent=job.labName||'لابراتوار';body.textContent=job.cancelling?'ارسال متوقف شد؛ در انتظار تأیید لغو از سرور':(job.paused?'متوقف • ':'')+fa(job.verified)+' از '+fa(job.count)+' عکس تأیید شده'
    button.textContent='حذف سفارش';button.hidden=!!job.cancelling;button.className='cancel';button.addEventListener('click',()=>confirmCancel(job.id));const pause=document.createElement('button');pause.className='pause';pause.textContent=job.paused?'ادامه':'توقف موقت';pause.hidden=!!job.cancelling;pause.onclick=()=>ipcRenderer.send('notice:action',job.paused?'resume':'pause',job.id);const bar=document.createElement('progress');bar.max=100;bar.value=Math.min(99,100*job.verified/Math.max(1,job.count));const actions=document.createElement('div');actions.className='rowActions';actions.append(pause,button);card.append(name,actions,body,bar);frag.append(card)
  }
  for(const item of list){
    const card=document.createElement('article'),time=document.createElement('small'),title=document.createElement('strong'),body=document.createElement('p')
    const date=new Date(item.time);time.textContent=Number.isNaN(date.getTime())?'':date.toLocaleString('fa-IR')
    if(item.mode==='cancelled')card.classList.add('deleted');title.textContent=String(item.title||'اعلان');body.textContent=String(item.body||'');const lab=document.createElement('strong');lab.className='labName';lab.textContent=item.labName||'';if(item.labName)card.append(lab);card.append(time,title,body);frag.append(card)
  }
  if(!list.length&&!data.pending?.length&&get('upload').hidden){const p=document.createElement('p');p.textContent='هنوز اعلانی برای نمایش نیست.';frag.append(p)}
  get('items').replaceChildren(frag);get('items').hidden=!get('items').children.length;measure()
}
let confirmId=null
function clearConfirm(){confirmId=null;document.getElementById('confirmCancel').hidden=true;measure()}
function confirmCancel(id){const job=(latest?.pending||[]).find(x=>x.id===id&&!x.cancelling);if(!job)return;confirmId=id;document.getElementById('confirmLab').textContent=job.labName||'این سفارش';document.getElementById('confirmCancel').hidden=false;measure();document.getElementById('keep').focus()}
let lastHeight=0
function measure(){const modal=document.querySelector('#confirmCancel .modal');const height=Math.max(100,confirmId?Math.ceil(modal.getBoundingClientRect().height+26):0,Math.ceil(document.getElementById('content').getBoundingClientRect().height+document.querySelector('header').getBoundingClientRect().height));if(height!==lastHeight){lastHeight=height;ipcRenderer.send('notice:action','size',height)}}
ipcRenderer.on('notice:data',(_,data)=>render(data))
window.addEventListener('DOMContentLoaded',()=>{
  for(const id of ['close'])document.getElementById(id).addEventListener('click',()=>ipcRenderer.send('notice:action','close'))
  document.getElementById('open').addEventListener('click',()=>ipcRenderer.send('notice:action','open'))
  document.getElementById('history').onclick=()=>ipcRenderer.send('notice:action','history')
  document.getElementById('keep').onclick=clearConfirm
  document.getElementById('yesCancel').onclick=()=>{const id=confirmId;clearConfirm();if(id)ipcRenderer.send('notice:action','cancel',id)}
  if(latest)render(latest)
  const observer=new ResizeObserver(measure);observer.observe(document.getElementById('content'));observer.observe(document.querySelector('header'));measure();document.fonts?.ready.then(measure)
  document.addEventListener('keydown',event=>{if(event.key==='Escape'&&confirmId)clearConfirm()})
})
