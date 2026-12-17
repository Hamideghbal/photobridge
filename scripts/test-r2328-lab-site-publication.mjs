import test from 'node:test';
import assert from 'node:assert/strict';
import {labSitePublication,labSiteDomainStatus} from '../dist/api/lab-site-management.js';
import {handleLabDomain} from '../dist/api/lab-storefront.js';
const live={active:true,suspended:false,service_only:false,site_started:true};
test('publication state distinguishes each account blocker and does not change subscription or account status',()=>{
 assert.deepEqual(labSitePublication(live),{available:true,reason:null});
 for(const [patch,reason] of [[{active:false},'lab_inactive'],[{suspended:true},'lab_suspended'],[{service_only:true},'lab_service_only'],[{site_started:false},'lab_not_started']])assert.deepEqual(labSitePublication({...live,...patch}),{available:false,reason});
 assert.equal(labSitePublication(null).reason,'lab_not_found');
 const domain={hostname:'example.ir',active:true,verified_at:'2026-12-17',routed_at:'2026-12-17'};
 assert.equal(labSiteDomainStatus(domain,labSitePublication(live)).siteAvailable,true);
 const blocked=labSiteDomainStatus(domain,labSitePublication({...live,active:false}));
 assert.equal(blocked.connected,true);assert.equal(blocked.siteAvailable,false);assert.equal(blocked.siteReason,'lab_inactive');
 assert.equal(labSiteDomainStatus({...domain,routed_at:null},labSitePublication(live)).siteReason,'domain_pending');
});
test('unavailable public page returns HTML to visitor, not a raw JSON error; APIs remain closed',async()=>{
 const pool={query:async(sql)=>({rows:sql.includes('paid_subscription')?[{id:'a',paid_subscription:false}]:sql.includes('platform_settings')?[{value:{siteEnabled:true}}]:[]})};
 for(const pathname of ['/','/api/public/walkin/example']){
  const res={writeHead(status,headers){this.status=status;this.headers=headers},end(body){this.body=body}};
  await handleLabDomain({method:'GET',headers:{}},res,new URL(pathname,'https://example.ir'),{lab_id:'a',hostname:'example.ir'},{pool,sendJson:(r,status,body)=>{r.status=status;r.body=body}});
  assert.equal(res.status,404);
  if(pathname==='/'){assert.match(res.headers['content-type'],/text\/html/);assert.match(res.body,/وب‌سایت موقتاً در دسترس نیست/);assert.equal(res.headers['x-robots-tag'],'noindex, nofollow');}
  else assert.deepEqual(res.body,{error:'lab_unavailable'});
 }
});
