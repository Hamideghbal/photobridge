// Run against the built SPA, with no external network or real credentials.
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const fs=require('node:fs')
;(async()=>{
 const browser=await chromium.launch({executablePath:process.env.PB_BROWSER_EXECUTABLE||'/usr/bin/chromium',args:['--no-sandbox']})
 try{
  for(const desktop of [true,false]){
   const page=await browser.newPage({serviceWorkers:'block'})
   if(desktop)await page.addInitScript(()=>{window.photoBridgeQueue={noticeCenter:true}})
   await page.route('**/*',route=>{
    const url=new URL(route.request().url()),path='dist/web'+url.pathname
    if(url.origin!=='https://panel.test')return route.abort()
    if(url.pathname.startsWith('/api/'))return route.fulfill({status:url.pathname==='/api/auth/me'?401:200,json:{tabs:{}}})
    return route.fulfill({path:fs.existsSync(path)&&fs.statSync(path).isFile()?path:'dist/web/index.html'})
   })
   await page.goto('https://panel.test/photographer',{waitUntil:'domcontentloaded'})
   const form=page.locator('form.memberLogin')
   await form.locator('button.primary').waitFor({timeout:8000})
   await form.locator('.pbInviteOnlyLoginNote').waitFor({timeout:8000})
   for(const href of ['/lab','/rental','/']){
    assert.equal(await form.locator('a[href="'+href+'"]').count(),desktop?0:(href==='/'?2:1))
   }
   await page.close()
  }
  console.log('PASS photographer Windows login and web portal access')
 }finally{await browser.close()}
})()
