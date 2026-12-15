const {ipcRenderer}=require('electron')
let previousSound=''
function chime(){
 if(document.getElementById('sound').value!=='gentle')return
 const ctx=new AudioContext(),osc=ctx.createOscillator(),gain=ctx.createGain()
 osc.connect(gain);gain.connect(ctx.destination)
 osc.frequency.value=740;gain.gain.setValueAtTime(.055,ctx.currentTime)
 gain.gain.exponentialRampToValueAtTime(.0001,ctx.currentTime+.4)
 osc.onended=()=>ctx.close();osc.start();osc.stop(ctx.currentTime+.42)
}
let lastItems=null,latest=null,latestEvent=null
const fa=n=>Number(n||0).toLocaleString('fa-IR')
function render(data){
  latest=data
  if(document.readyState==='loading')return
  const s=data.status||{},list=data.items||[],get=id=>document.getElementById(id)
  document.body.classList.toggle('compact',!!data.compact)
  get('noticeVersion').textContent=data.version?'V '+data.version:'';
  get('lab').dir='auto';
  get('upload').hidden=s.mode==='idle'||s.mode==='starting'
  const priority=data.priority||[]
  const count=(data.pending||[]).length
  const terminal=['completed','cancelled'].includes(s.mode)
  const totalNotices=priority.length+(terminal?1:0)
  get('caption').textContent=count?fa(count)+' سفارش در صف ارسال':data.compact&&totalNotices?fa(totalNotices)+' اعلان جدید':'اعلان‌های عکاسی'
  get('hint').textContent=count?'با بستن این پنجره، ارسال سفارش‌ها ادامه دارد.':'با «همه را دیدم»، تمام اعلان‌های این پنجره تأیید می‌شوند.'
  get('dismiss').textContent=count?'بستن':'همه را دیدم'
  const event=priority[0]?.eventId||(terminal?s.jobId+s.mode:list[0]?.eventId)
  if(event&&event!==previousSound){previousSound=event;chime()}
  get('items').hidden=!!data.compact&&!(data.pending||[]).some(job=>job.id!==s.jobId);get('history').hidden=!data.compact
  get('retryNow').hidden=!['retry','offline','connecting','sending','queued','finalizing'].includes(s.mode)
  get('order').textContent=s.orderNumber?'شماره سفارش: '+s.orderNumber:'';get('order').hidden=!s.orderNumber
  const titles={starting:'در حال بررسی صف ارسال',idle:'صف ارسال خالی است',connecting:'در حال اتصال به لابراتوار',sending:'در حال ارسال عکس‌ها',finalizing:'در حال تأیید و ثبت نهایی',retry:'در انتظار تلاش مجدد',offline:'منتظر اتصال اینترنت',auth:'برای ادامه ارسال وارد حساب شوید',queued:'در صف ارسال خودکار',paused:'ارسال موقتاً متوقف است',cancelling:'ارسال متوقف شد',completed:'ارسال با موفقیت انجام شد',cancelled:'سفارش حذف شد'}
  get('state').textContent=titles[s.mode]||titles.starting
  get('lab').textContent=s.labName||'';get('lab').title=s.labName||'';get('lab').hidden=!s.labName
  const total=Number(s.total)||0,verified=Number(s.verified)||0,bar=get('bar')
  const partial=Math.max(0,Math.min(.99,Number(s.partial)||0))
  const active=['connecting','sending','finalizing'].includes(s.mode)
  bar.hidden=['idle','cancelled'].includes(s.mode)
  if(s.mode==='completed')bar.value=100
  else if(total){bar.value=Math.max(0,Math.min(99,100*(verified+partial)/total))}
  else if(active||s.mode==='starting')bar.removeAttribute('value');else bar.value=0
  const details={idle:'پس از انتخاب عکس و ثبت سفارش، پیشرفت اینجا نمایش داده می‌شود.',starting:'در حال خواندن سفارش‌های ذخیره‌شده',offline:'به محض اتصال، ارسال خودکار ادامه پیدا می‌کند.',auth:'فایل‌ها محفوظ‌اند. ورود به همان حساب لازم است.',retry:'فایل‌ها محفوظ‌اند؛ تلاش مجدد خودکار انجام می‌شود.',finalizing:'در انتظار تأیید ثبت سفارش در سرور',connecting:'در حال بررسی وضعیت سفارش در سرور',sending:'در حال انتقال و تأیید عکس‌ها',queued:fa(s.waiting)+' سفارش در انتظار ارسال',paused:'با دکمه ادامه، ارسال همین سفارش از سر گرفته می‌شود.',cancelling:s.cancelIssue==='server_version'?'ارسال محلی لغو شده؛ نسخه سرور هنوز لغو را تأیید نمی‌کند.':s.cancelIssue==='auth'?'ارسال محلی لغو شده؛ برای تأیید سرور وارد حساب شوید.':s.cancelIssue==='offline'?'ارسال محلی لغو شده؛ تأیید سرور بعد از اتصال.':'ارسال محلی متوقف شده؛ تلاش برای ثبت لغو در سرور.',completed:'همه عکس‌ها تأیید و سفارش ثبت شد.',cancelled:'سفارش با موفقیت لغو شد و از صف ارسال خارج شد.'}
  get('detail').textContent=(total&&!['completed','cancelled','cancelling'].includes(s.mode)?fa(verified)+' از '+fa(total)+' عکس تأیید شده • '+fa(Math.min(99,Math.floor(100*(verified+partial)/total)))+'٪ • ':'')+(details[s.mode]||'')+(s.mode==='retry'&&s.issue?' ('+s.issue+')':'')
  const selected=(data.pending||[]).find(job=>job.id===s.jobId)
  const controls=get('uploadControls');controls.hidden=!selected||!!selected.cancelling||!!confirmId
  get('pause').textContent=selected?.paused?'ادامه':'توقف';get('pause').onclick=()=>selected&&ipcRenderer.send('notice:action',selected.paused?'resume':'pause',selected.id)
  get('cancel').onclick=()=>selected&&confirmCancel(selected.id)
  if(confirmId&&!(data.pending||[]).some(job=>job.id===confirmId&&!job.cancelling))clearConfirm()
  const key=JSON.stringify([priority,list,data.pending,s.jobId,data.compact])
  if(key===lastItems)return
  lastItems=key
  const frag=document.createDocumentFragment()
  const other=(data.pending||[]).filter(job=>job.id!==s.jobId)
  for(const job of other){
    const card=document.createElement('article'),name=document.createElement('strong'),body=document.createElement('p'),button=document.createElement('button')
    name.className='labName';name.dir='auto';name.textContent=job.labName||'لابراتوار';body.textContent=job.cancelling?'ارسال متوقف شد؛ در انتظار تأیید لغو از سرور':(job.paused?'متوقف • ':'در صف • ')+fa(job.verified||0)+' از '+fa(job.count)+' عکس تأیید شده'
    button.textContent='لغو ارسال';button.hidden=!!job.cancelling;button.className='cancel';button.addEventListener('click',()=>confirmCancel(job.id));const pause=document.createElement('button');pause.className='pause';pause.textContent=job.paused?'ادامه':'توقف';pause.hidden=!!job.cancelling;pause.onclick=()=>ipcRenderer.send('notice:action',job.paused?'resume':'pause',job.id);const bar=document.createElement('progress');bar.max=100;bar.value=Math.min(99,100*(job.verified||0)/Math.max(1,job.count));const head=document.createElement('div'),actions=document.createElement('div');head.className='jobHead';actions.className='jobActions';actions.append(pause,button);head.append(name,actions);card.append(head,body,bar);frag.append(card)
  }
  const alerts=document.createDocumentFragment()
  for(const item of [...priority,...list]){
    const card=document.createElement('article'),time=document.createElement('small'),title=document.createElement('strong'),body=document.createElement('p')
    const date=new Date(item.time);time.textContent=Number.isNaN(date.getTime())?'':date.toLocaleString('fa-IR')
    time.dir='ltr';title.dir='auto';body.dir='auto';
    title.textContent=String(item.title||'اعلان');body.textContent=String(item.body||'');const lab=document.createElement('strong');lab.className='labName';lab.dir='auto';lab.textContent=item.labName||'';if(item.labName)card.append(lab);card.append(time,title,body)
    if(item.target){
      const button=document.createElement('button')
      button.type='button'
      button.style.cssText='font:inherit;font-weight:700;color:#194dc5;background:#fff;border:1px solid #c8dafe;padding:6px 12px;border-radius:9px;margin-top:8px;cursor:pointer'
      button.textContent=item.target.invoice?'مشاهده فاکتور':item.target.tariff?'مشاهده تعرفه‌های جدید':'مشاهده سفارش'
      button.onclick=()=>ipcRenderer.send('notice:action','detail',item.eventId)
      card.append(button)
    }
    if(item.cancelled)card.className='cancelled'
    if(priority.includes(item))alerts.append(card);else frag.append(card)
  }
  if(priority.length&&priority[0].eventId!==latestEvent)document.querySelector('main').scrollTop=0
  latestEvent=priority[0]?.eventId
  get('priority').replaceChildren(alerts)
  get('priority').hidden=!priority.length
  if(!data.compact&&!list.length&&!data.pending?.length){const p=document.createElement('p');p.textContent='هنوز اعلانی برای نمایش نیست.';frag.append(p)}
  get('items').hidden=!!data.compact&&!other.length;get('items').replaceChildren(frag)
}
let confirmId=null
function clearConfirm(){confirmId=null;document.getElementById('confirmCancel').hidden=true;const selected=latest?.pending?.find(job=>job.id===latest?.status?.jobId);document.getElementById('uploadControls').hidden=!selected||!!selected.cancelling}
function confirmCancel(id){confirmId=id;const job=latest?.pending?.find(x=>x.id===id);document.getElementById('confirmText').textContent='ارسال به '+(job?.labName||'لابراتوار')+' لغو شود؟';document.getElementById('uploadControls').hidden=true;document.getElementById('confirmCancel').hidden=false}
ipcRenderer.on('notice:data',(_,data)=>render(data))
window.addEventListener('DOMContentLoaded',()=>{
  const sound=document.getElementById('sound')
  try{sound.value=localStorage.pbNoticeTone==='gentle'?'gentle':'silent'}catch{}
  sound.onchange=()=>{try{localStorage.pbNoticeTone=sound.value}catch{}chime()}
  document.getElementById('dismiss').addEventListener('click',()=>ipcRenderer.send('notice:action','close'))
  document.getElementById('open').addEventListener('click',()=>ipcRenderer.send('notice:action','open'))
  const fit=()=>{if(latest)ipcRenderer.send('notice:action','height',Math.ceil(['heading','cards','actions'].reduce((sum,id)=>sum+document.getElementById(id).getBoundingClientRect().height,0)))}
  const observer=new ResizeObserver(fit)
  for(const id of ['heading','cards','actions'])observer.observe(document.getElementById(id))
  window.addEventListener('resize',fit)
  document.getElementById('retryNow').onclick=()=>ipcRenderer.send('notice:action','retry')
  document.getElementById('history').onclick=()=>ipcRenderer.send('notice:action','history')
  document.getElementById('keep').onclick=clearConfirm
  document.getElementById('yesCancel').onclick=()=>{const id=confirmId;clearConfirm();if(id)ipcRenderer.send('notice:action','cancel',id)}
  if(latest)render(latest);fit()
})
