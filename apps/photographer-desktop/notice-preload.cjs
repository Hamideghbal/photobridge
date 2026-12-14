const {ipcRenderer}=require('electron')
let lastItems=null,latest=null
const fa=n=>Number(n||0).toLocaleString('fa-IR')
function render(data){
  latest=data
  if(document.readyState==='loading')return
  const s=data.status||{},list=data.items||[],get=id=>document.getElementById(id)
  get('upload').hidden=false
  const titles={starting:'در حال بررسی صف ارسال',idle:'صف ارسال خالی است',connecting:'در حال اتصال به لابراتوار',sending:'در حال ارسال عکس‌ها',finalizing:'در حال تأیید و ثبت نهایی',retry:'در انتظار تلاش مجدد',offline:'منتظر اتصال اینترنت',auth:'برای ادامه ارسال وارد حساب شوید',queued:'در صف ارسال خودکار',paused:'ارسال موقتاً متوقف است',cancelling:'در انتظار تأیید لغو'}
  get('state').textContent=titles[s.mode]||titles.starting
  get('lab').textContent=s.labName||'';get('lab').hidden=!s.labName
  const total=Number(s.total)||0,verified=Number(s.verified)||0,bar=get('bar')
  const partial=Math.max(0,Math.min(.99,Number(s.partial)||0))
  const active=['connecting','sending','finalizing'].includes(s.mode)
  bar.hidden=s.mode==='idle'
  if(total){bar.value=Math.max(0,Math.min(99,100*(verified+partial)/total))}
  else if(active||s.mode==='starting')bar.removeAttribute('value');else bar.value=0
  const details={idle:'پس از انتخاب عکس و ثبت سفارش، پیشرفت اینجا نمایش داده می‌شود.',starting:'در حال خواندن سفارش‌های ذخیره‌شده',offline:'به محض اتصال، ارسال خودکار ادامه پیدا می‌کند.',auth:'فایل‌ها محفوظ‌اند. ورود به همان حساب لازم است.',retry:'فایل‌ها محفوظ‌اند؛ تلاش مجدد خودکار انجام می‌شود.',finalizing:'در انتظار تأیید ثبت سفارش در سرور',connecting:'در حال بررسی وضعیت سفارش در سرور',sending:'در حال انتقال و تأیید عکس‌ها',queued:fa(s.waiting)+' سفارش در انتظار ارسال',paused:'با دکمه ادامه، ارسال همین سفارش از سر گرفته می‌شود.',cancelling:'ارسال متوقف شده؛ منتظر تأیید سرور است.'}
  get('detail').textContent=(total?fa(verified)+' از '+fa(total)+' عکس تأیید شده • '+fa(Math.min(99,Math.floor(100*(verified+partial)/total)))+'٪ • ':'')+(details[s.mode]||'')+(s.mode==='retry'&&s.issue?' ('+s.issue+')':'')
  const selected=(data.pending||[]).find(job=>job.id===s.jobId)
  const controls=get('uploadControls');controls.hidden=!selected||!!selected.cancelling
  get('pause').textContent=selected?.paused?'▶ ادامه':'Ⅱ توقف موقت';get('pause').onclick=()=>selected&&ipcRenderer.send('notice:action',selected.paused?'resume':'pause',selected.id)
  get('cancel').onclick=()=>selected&&ipcRenderer.send('notice:action','cancel',selected.id)
  const key=JSON.stringify([list,data.pending,s.jobId])
  if(key===lastItems)return
  lastItems=key
  const frag=document.createDocumentFragment()
  for(const job of (data.pending||[]).filter(job=>job.id!==s.jobId)){
    const card=document.createElement('article'),name=document.createElement('strong'),body=document.createElement('p'),button=document.createElement('button')
    name.className='labName';name.textContent=job.labName||'لابراتوار';body.textContent=job.cancelling?'ارسال متوقف شد؛ در انتظار تأیید لغو از سرور':(job.paused?'متوقف • ':'')+fa(job.verified)+' از '+fa(job.count)+' عکس تأیید شده'
    button.textContent='لغو ارسال';button.hidden=!!job.cancelling;button.className='cancel';button.addEventListener('click',()=>ipcRenderer.send('notice:action','cancel',job.id));const pause=document.createElement('button');pause.className='pause';pause.textContent=job.paused?'▶ ادامه':'Ⅱ توقف موقت';pause.hidden=!!job.cancelling;pause.onclick=()=>ipcRenderer.send('notice:action',job.paused?'resume':'pause',job.id);const bar=document.createElement('progress');bar.max=100;bar.value=Math.min(99,100*job.verified/Math.max(1,job.count));card.append(name,body,bar,pause,button);frag.append(card)
  }
  for(const item of list){
    const card=document.createElement('article'),time=document.createElement('small'),title=document.createElement('strong'),body=document.createElement('p')
    const date=new Date(item.time);time.textContent=Number.isNaN(date.getTime())?'':date.toLocaleString('fa-IR')
    title.textContent=String(item.title||'اعلان');body.textContent=String(item.body||'');const lab=document.createElement('strong');lab.className='labName';lab.textContent=item.labName||'';if(item.labName)card.append(lab);card.append(time,title,body);frag.append(card)
  }
  if(!list.length&&!data.pending?.length){const p=document.createElement('p');p.textContent='هنوز اعلانی برای نمایش نیست.';frag.append(p)}
  get('items').replaceChildren(frag)
}
ipcRenderer.on('notice:data',(_,data)=>render(data))
window.addEventListener('DOMContentLoaded',()=>{
  for(const id of ['close','dismiss'])document.getElementById(id).addEventListener('click',()=>ipcRenderer.send('notice:action','close'))
  document.getElementById('open').addEventListener('click',()=>ipcRenderer.send('notice:action','open'))
  if(latest)render(latest)
})
