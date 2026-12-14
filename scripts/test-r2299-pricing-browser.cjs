const {test}=require('node:test')
const assert=require('node:assert/strict')
const {chromium}=require('playwright')
const fs=require('node:fs')
test('admin pricing persists both owner types and edits the shop discount alone',async t=>{
 const browser=await chromium.launch({executablePath:process.env.PB_BROWSER_EXECUTABLE||'/usr/bin/chromium'})
 t.after(()=>browser.close())
 const page=await browser.newPage()
 page.setDefaultTimeout(6000)
 const alerts=[],errors=[],writes=[]
 page.on('dialog',async d=>{alerts.push(d.message());await d.dismiss()})
 page.on('pageerror',e=>errors.push(e.message))
 let rates={labSetup:0,labMonthly:0,shopSetup:0,shopMonthly:0}
 const shop={id:'11111111-1111-4111-8111-111111111111',name:'نمونه',active:true,manager_name:'مدیر',manager_mobile:'09120000000',subscription_discount_percent:10}
 await page.route('**/*',route=>{
  const r=route.request(),url=new URL(r.url()),p=url.pathname
  if(r.isNavigationRequest())return route.fulfill({contentType:'text/html; charset=utf-8',body:'<!doctype html><html dir="rtl"><body><div id="root"><nav class="adminTabs"><button class="active">اشتراک</button></nav><section class="subscriptionPlansPanel"></section></div></body></html>'})
  if(p.endsWith('site-rates')){
   if(r.method()==='PUT'){const body=r.postDataJSON();assert.deepEqual(body.previous,rates);rates=body.rates}
   return route.fulfill({json:{rates}})
  }
  if(p.endsWith('subscription-plans'))return route.fulfill({json:{plans:[]}})
  if(p.endsWith('overview'))return route.fulfill({json:{shops:[shop],summary:{}}})
  if(p.endsWith(shop.id)&&r.method()==='PATCH'){
   const patch=r.postDataJSON();writes.push(patch)
   shop.subscription_discount_percent=patch.subscriptionDiscountPercent
   return route.fulfill({json:shop})
  }
  return route.fulfill({status:404,json:{}})
 })
 const script=name=>page.addScriptTag({content:fs.readFileSync('dist/web/'+name+'.js','utf8')})
 await page.goto('https://panel.test/admin/subscriptions')
 await script('photobridge-r100f8-admin-store-subscriptions')
 await page.evaluate(()=>window.dispatchEvent(new Event('DOMContentLoaded')))
 const expected={labSetup:500000,labMonthly:25000,shopSetup:450000,shopMonthly:30000}
 for(const [key,value] of Object.entries(expected))await page.locator('.pbSiteRates [name='+key+']').fill(value.toLocaleString('fa-IR'))
 await page.locator('.pbSiteRates button').click()
 await page.waitForFunction(()=>document.querySelector('.pbSiteRates output').textContent.includes('ذخیره شد'))
 assert.deepEqual(rates,expected)
 await page.goto('https://panel.test/admin?pbtab=stores')
 await script('photobridge-v904r19-admin-stores')
 await page.locator('[data-edit]').first().click()
 await page.locator('[name=subscriptionDiscountPercent]').fill('۳۷٫۲۵')
 await page.locator('#pb904r19StoreSave').click()
 await page.waitForFunction(()=>!document.querySelector('#pb904r19StoreModal.open'))
 assert.deepEqual(writes,[{subscriptionDiscountPercent:37.25}])
 assert.deepEqual(alerts,[])
 assert.deepEqual(errors,[])
})
