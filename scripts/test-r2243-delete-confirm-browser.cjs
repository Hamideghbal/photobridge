'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {chromium}=require('playwright');
test('confirmation remains visible above manual intake dialog; cancel keeps all photos, confirm allows removal',async()=>{
 const browser=await chromium.launch({executablePath:process.env.PB_BROWSER_EXECUTABLE||'/usr/bin/chromium',args:['--no-sandbox']});
 try{
  for(const width of [360,1280]){
   const page=await browser.newPage({viewport:{width,height:720}});
   try{
    await page.setContent('<dialog id="intake"><button id="remove">حذف گروه</button></dialog>');
    await page.addStyleTag({content:fs.readFileSync('dist/web/photobridge-r2231-cover-controls.css','utf8')});
    await page.addScriptTag({content:fs.readFileSync('scripts/r2243-confirm-delete.js.txt','utf8')});
    await page.evaluate(()=>{window.photos=[1,2,3];const intake=document.querySelector('#intake');intake.showModal();document.querySelector('#remove').onclick=async()=>{if(await PB2243ConfirmDelete(window.photos.length))window.photos=[]}});
    await page.locator('#remove').click();
    const modal=page.locator('.pb2243DeleteConfirm');
    await modal.waitFor({state:'visible'});
    assert.match(await modal.innerText(),/۳ عکس/);
    assert.deepEqual(await page.evaluate(()=>window.photos),[1,2,3]);
    assert.equal(await page.evaluate(()=>document.activeElement.textContent),'انصراف');
    await modal.getByRole('button',{name:'انصراف',exact:true}).click();
    assert.deepEqual(await page.evaluate(()=>window.photos),[1,2,3]);
    await page.locator('#remove').click();
    await modal.waitFor({state:'visible'});
    await page.keyboard.press('Escape');
    await modal.waitFor({state:'detached'});
    assert.deepEqual(await page.evaluate(()=>window.photos),[1,2,3]);
    await page.locator('#remove').click();
    await modal.getByRole('button',{name:'بله، حذف شود',exact:true}).click();
    await page.waitForFunction(()=>window.photos.length===0);
    assert.equal(await page.locator('#intake').evaluate(el=>el.open),true);
    await page.evaluate(()=>{window.photos=[1,2,3];document.querySelector('#remove').onclick=async()=>{if(await PB2243ConfirmDelete(1,false,'single'))window.photos=window.photos.filter(x=>x!==2)}});
    await page.locator('#remove').click();await modal.waitFor({state:'visible'});
    assert.match(await modal.innerText(),/این عکس از سفارش فعلی/);
    await modal.getByRole('button',{name:'انصراف',exact:true}).click();
    assert.deepEqual(await page.evaluate(()=>window.photos),[1,2,3]);
    await page.locator('#remove').click();await modal.getByRole('button',{name:'بله، حذف شود',exact:true}).click();
    await page.waitForFunction(()=>window.photos.length===2);
    assert.deepEqual(await page.evaluate(()=>window.photos),[1,3]);
   }finally{await page.close()}
  }
 }finally{await browser.close()}
});
