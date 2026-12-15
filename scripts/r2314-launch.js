;(()=>{
 if(window.top!==window||window.photoBridgeQueue||!/Windows NT/i.test(navigator.userAgent)||/Mobile|Android|Windows Phone|Electron/i.test(navigator.userAgent)||navigator.userAgentData?.mobile)return
 const path='/api/public/photographer-desktop-release'
 let ready=false,busy=false
 async function mount(){
  const header=document.querySelector('#pbCanonicalHeaderV624 .pbCanonicalAccounts')
  if(!header||busy||header.querySelector('.pbWinDownload'))return
  busy=true
  try{
   if(!ready){
    const r=await fetch(path,{cache:'no-store'})
    if(!r.ok)return
    const release=await r.json()
    if(release.channel!=='photographer'||!release.signature||!/^\d+\.\d+\.\d+$/.test(release.version))return
    ready=release
   }
   if(!header.isConnected)return
   const link=document.createElement('a')
   link.className='pbWinDownload';link.href=path+'/download';link.textContent='↓ دانلود نسخه ویندوز';link.setAttribute('download','')
   header.prepend(link)
   const key='pb:photographer:windows-intro'
   if(localStorage.getItem(key)||document.getElementById('pbWinPoster'))return
   const poster=document.createElement('dialog')
   poster.dir='rtl';poster.id='pbWinPoster';poster.setAttribute('aria-labelledby','pbWinTitle')
   poster.innerHTML=`<section><button aria-label="بستن">×</button><b dir="ltr">PhotoBridge • Windows</b><img src="/photobridge-favicon-v0140.png" alt=""><h2 id="pbWinTitle">فوتوبریج روی میز کار عکاس</h2><p>عکس‌ها را انتخاب کنید و سفارش چاپ را حتی در زمان قطعی اینترنت آماده کنید.</p></section><ul><li>ارسال خودکار سفارش‌های در صف پس از اتصال</li><li>دسترسی آفلاین به اطلاعات ذخیره‌شدهٔ لابراتوار</li><li>اعلان تغییر تعرفه، وضعیت سفارش و صدور فاکتور</li></ul><footer><button>فعلاً نه</button></footer>`
   const download=link.cloneNode(true)
   download.textContent='دانلود برای ویندوز ۶۴ بیتی · '+ready.version
   poster.querySelector('footer').prepend(download)
   poster.querySelectorAll('button,a').forEach(el=>el.onclick=()=>poster.close())
   poster.onclose=()=>poster.remove()
   document.body.append(poster);poster.showModal();localStorage.setItem(key,'1')
  }catch{}finally{busy=false}
 }
 let seen
 const update=()=>{
  const header=document.querySelector('#pbCanonicalHeaderV624 .pbCanonicalAccounts')
  if(header&&header!==seen){seen=header;void mount()}
 }
 new MutationObserver(update).observe(document.documentElement,{childList:true,subtree:true})
 update()
 window.addEventListener('online',mount)
})()
