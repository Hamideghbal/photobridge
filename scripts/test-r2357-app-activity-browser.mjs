import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const {chromium}=require('playwright');
const source=fs.readFileSync('dist/web/photobridge-r2357-app-activity.js','utf8');
const css=fs.readFileSync('dist/web/photobridge-r2357-app-activity.css','utf8');
test('admin report shows statuses, unknown history, counts and filters on mobile and desktop',async t=>{
 const browser=await chromium.launch({executablePath:process.env.PB_BROWSER_EXECUTABLE||undefined,headless:true,args:['--no-sandbox']});
 t.after(()=>browser.close());
 const timestamp='2026-12-20T06:00:00Z';
 for(const width of [390,1280]){
  const page=await browser.newPage({viewport:{width,height:800}});
  const people=[
   {id:'a',name:'آتلیه الف',mobile:'09120000000',active:true,android:{first_used_at:timestamp,last_used_at:timestamp},windows:{}},
   {id:'b',name:'آتلیه ب',mobile:'09120000001',active:true,android:{download_requested_at:timestamp},windows:{first_used_at:timestamp,last_used_at:timestamp,last_version:'1.0.28'}},
   {id:'c',name:'آتلیه ج',mobile:'09120000002',active:false,android:{},windows:{}}
  ];
  await page.route('https://photobridge.ir/**',async route=>{
   if(route.request().url().endsWith('/api/admin/photographer-app-activity')){
    assert.equal(route.request().headers()['x-photobridge-portal'],'admin');
    await route.fulfill({json:{photographers:people}});return;
   }
   await route.fulfill({contentType:'text/html',body:`<!doctype html><meta charset="utf-8"><style>${css}</style><main><div class="adminPhotographersTable"><table><tbody><tr><td>Existing photographer list</td></tr></tbody></table></div></main><script>${source}</script>`});
  });
  await page.goto('https://photobridge.ir/admin/photographers');
  await page.getByRole('button',{name:'وضعیت اپلیکیشن‌ها'}).click();
  const panel=page.locator('#pb2357AdminAppActivity');
  await panel.getByText('آتلیه الف',{exact:true}).waitFor();
  assert.equal(await panel.locator('tbody tr').count(),3);
  assert.equal(await panel.locator('tbody .used').count(),2);
  assert.equal(await panel.locator('tbody .requested').count(),1);
  assert.equal(await panel.locator('tbody .unknown').count(),3);
  await panel.locator('select').nth(0).selectOption('requested');
  assert.equal(await panel.locator('tbody tr').count(),1);
  assert.ok((await panel.locator('tbody').textContent()).includes('آتلیه ب'));
  await panel.locator('select').nth(0).selectOption('');
  await panel.locator('input').fill('۰۹۱۲۰۰۰۰۰۰۲');
  assert.ok((await panel.locator('tbody').textContent()).includes('آتلیه ج'));
  assert.equal(await panel.locator('tbody .unknown').count(),2);
  await page.locator('.adminPhotographersTable').evaluate(el=>el.remove());
  await panel.waitFor({state:'detached'});
  await page.close();
 }
});
