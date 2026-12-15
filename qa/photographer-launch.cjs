const {chromium}=require('playwright'),fs=require('fs'),assert=require('node:assert/strict')
;(async()=>{
 const browser=await chromium.launch({executablePath:process.env.PB_BROWSER_EXECUTABLE||'/usr/bin/chromium',args:['--no-sandbox']})
 try{
  for(const [agent,available,expect] of [['Windows NT 10.0',true,true],['Android Mobile',true,false],['Windows NT 10.0',false,false]]){
   const page=await browser.newPage({userAgent:'Mozilla/5.0 ('+agent+')',serviceWorkers:'block',viewport:{width:1366,height:768}})
   await page.route('**/*',route=>{
    const u=new URL(route.request().url()),path='dist/web'+u.pathname
    if(u.pathname==='/api/public/photographer-desktop-release')return route.fulfill({status:available?200:404,json:{version:'1.0.16',channel:'photographer',signature:'fixture'}})
    if(u.pathname.startsWith('/api/'))return route.fulfill({json:{}})
    if(u.pathname==='/')return route.fulfill({path:'dist/web/index.html'})
    return fs.existsSync(path)&&fs.statSync(path).isFile()?route.fulfill({path}):route.abort()
   })
   await page.goto('https://panel.test/',{waitUntil:'domcontentloaded'})
   await page.locator('#pbCanonicalHeaderV624').waitFor({state:'attached',timeout:8500})
   await page.waitForTimeout(900)
   assert.equal(await page.locator('#pbWinPoster').isVisible(),expect)
   if(expect){
    await page.locator('#pbWinPoster footer button').click()
    await page.reload({waitUntil:'domcontentloaded'})
    await page.locator('.pbWinDownload').first().waitFor({timeout:8000})
    assert.equal(await page.locator('#pbWinPoster').count(),0)
    assert.equal(await page.locator('.pbWinDownload').first().getAttribute('href'),'/api/public/photographer-desktop-release/download')
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
   }
   await page.close()
  }
  console.log('PASS Windows once, mobile excluded, unavailable releases hidden')
 }finally{await browser.close()}
})()
