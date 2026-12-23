import {test} from 'node:test';
import assert from 'node:assert/strict';
import {renderLabPage,labSitemap,cityPagePath} from '../dist/api/lab-site-content.js';
import {renderEquipmentPage,equipmentPages,mergeEquipmentSite} from '../dist/api/equipment-site-content.js';
import {handleEquipmentSite} from '../dist/api/equipment-site.js';
import {equipmentSitemap,canonicalPublicPath,publishedRentalModels,filmingRentalPath} from '../dist/api/local-search-public.js';
import {patchNav} from './enable-r2337-photographer-store-parity.mjs';
const origin='https://photobridge.ir',host='print.example.com';
const lab={id:'one',slug:'test-lab',name:'چاپخانه نمونه',city:'شیراز',province:'فارس',walkin_enabled:true,walkin_show_prices:true,location_address:'خیابان نمونه',public_landlines:['07112345678']};
const shop={id:'shop-one',name:'فروشگاه نمونه',city:'تبریز',province:'آذربایجان شرقی',location_address:'خیابان نمونه',public_landlines:['04112345678'],rental_enabled:true,sale_enabled:false};
const meta=html=>JSON.parse(html.match(/<script[^>]*type="application\/ld\+json"[^>]*>(.*?)<\/script>/s)[1]);
test('two actual indexable lab service pages match priority phrases, link to online intake and public tariffs',()=>{
 const prices=[{label:'13×18',luster:125000,silk:null,metallic:null}],titles=[];
 for(const [path,phrase] of [['/photo-printing','چاپ عکس در شیراز'],['/online-photo-printing','چاپ آنلاین عکس در شیراز']]){
  const page=renderLabPage(lab,{aboutText:'معرفی اختصاصی همین مرکز'},origin,{hostname:host,pathname:path,prices});
  assert.equal(page.status,200);assert.ok(page.html.includes('<title>'+phrase));assert.ok(page.html.match(/<h1[^>]*>(.*?)<\/h1>/s)?.[1]?.includes(phrase));assert.ok(page.html.includes('index,follow,max-image-preview:large'));assert.ok(page.html.includes('https://'+host+path));
  assert.ok(page.html.includes('/walkin/test-lab?returnTo='));assert.ok(page.html.includes('۱۲۵٬۰۰۰'));assert.ok(page.html.includes('معرفی اختصاصی همین مرکز'));assert.ok(meta(page.html).some(x=>x['@type']==='Service'));
  titles.push(page.html.match(/<title>(.*?)<\/title>/s)[1]);assert.ok(labSitemap(lab,host).includes(host+path));
  const privatePage=renderLabPage({...lab,walkin_show_prices:false},{},origin,{hostname:host,pathname:path,prices});assert.ok(!privatePage.html.includes('۱۲۵٬۰۰۰'));
 }
 assert.notEqual(titles[0],titles[1]);const home=renderLabPage(lab,{},origin,{hostname:host}).html;assert.ok(home.includes('href="/photo-printing"'));assert.ok(home.includes('href="/online-photo-printing"'));
 const disabled={...lab,walkin_enabled:false};assert.ok(!labSitemap(disabled,host).includes('/online-photo-printing'));assert.ok(renderLabPage(disabled,{},origin,{pathname:'/online-photo-printing'}).html.includes('noindex,nofollow'));
 assert.equal(renderLabPage({...lab,city:'قم'},{},origin,{pathname:cityPagePath(lab)}).status,404);
});
test('rental and filmmaking pages contain public local service content, real contact and Service JSON-LD',()=>{
 const cfg={googleSiteVerification:'test-token',aboutText:'معرفی واقعی فروشگاه نمونه'};
 const general=renderEquipmentPage(shop,cfg,origin,{hostname:host,pathname:'/rental-equipment'});
 const film=renderEquipmentPage(shop,cfg,origin,{hostname:host,pathname:filmingRentalPath});
 for(const [page,phrase] of [[general,'اجاره تجهیزات در تبریز'],[film,'اجاره تجهیزات فیلمبرداری در تبریز']]){
  assert.equal(page.status,200);assert.ok(page.html.includes('<title>'+phrase));assert.ok(page.html.includes('معرفی واقعی فروشگاه نمونه'));assert.ok(page.html.includes('خیابان نمونه'));assert.ok(page.html.includes('index,follow,max-image-preview:large'));
  const graph=meta(page.html),business=graph.find(x=>x['@type']==='LocalBusiness'),service=graph.find(x=>x['@type']==='Service');assert.equal(business.address.addressLocality,'تبریز');assert.equal(business.telephone,'+984112345678');assert.equal(service.areaServed.name,'تبریز');assert.ok(!JSON.stringify(graph).includes('aggregateRating'));
 }
 assert.ok(general.html.includes('تاریخ و موجودی'));assert.ok(general.html.includes('id="equipmentOfficePageLogin"'));assert.ok(film.html.includes('برای پروژه فیلمبرداری چه تجهیزاتی لازم است؟'));assert.ok(!film.html.includes('id="equipmentOfficePageLogin"'));
 const home=renderEquipmentPage(shop,cfg,origin,{hostname:host}).html;
 assert.ok(home.includes('href="/rental-equipment"'));assert.ok(home.includes('href="'+filmingRentalPath+'"'));assert.ok(home.includes('name="google-site-verification" content="test-token"'));assert.ok(!renderEquipmentPage(shop,cfg,origin,{preview:true}).html.includes('name="google-site-verification"'));
 assert.ok(!renderEquipmentPage(shop,{googleSiteVerification:'"><script>bad</script>'},origin).html.includes('name="google-site-verification"'));
 const map=equipmentSitemap(shop,host,equipmentPages(shop));assert.ok(map.includes(host+'/rental-equipment</loc>'));assert.ok(map.includes(host+filmingRentalPath));assert.ok(!map.includes(host+'/products</loc>'));
 const sale={...shop,rental_enabled:false,sale_enabled:true};assert.equal(renderEquipmentPage(sale,{},origin,{pathname:filmingRentalPath}).status,404);assert.ok(!equipmentSitemap(sale,host,equipmentPages(sale)).includes(filmingRentalPath));
 assert.ok(!renderEquipmentPage({...shop,city:''},{},origin,{pathname:'/rental-equipment'}).html.includes('در تبریز'));
});
test('public model publication is explicit, tenant-scoped and does not include prices or inventory',async()=>{
 const calls=[];const pool={query:async(sql,params)=>{calls.push({sql,params});return {rows:[{brand:'Sony',model:'FX3',daily_price:999999,stock_total:10,serial:'secret'}]}}};
 assert.deepEqual(await publishedRentalModels(pool,shop,{}),[]);assert.equal(calls.length,0);
 assert.equal(mergeEquipmentSite(shop,{}).publicRentalModels,false);
 const models=await publishedRentalModels(pool,shop,{publicRentalModels:true});assert.deepEqual(models,[{brand:'Sony',model:'FX3'}]);
 assert.deepEqual(calls[0].params,[shop.id]);assert.match(calls[0].sql,/i\.shop_id=\$1/);assert.match(calls[0].sql,/i\.active=true/);assert.doesNotMatch(calls[0].sql,/daily_price|stock_total|serial/);
 const enabled=renderEquipmentPage(shop,{publicRentalModels:true},origin,{pathname:'/rental-equipment',rentalModels:models}).html;
 assert.ok(enabled.includes('Sony FX3'));assert.ok(!enabled.includes('999999'));assert.ok(!enabled.includes('secret'));
 assert.ok(!renderEquipmentPage(shop,{},origin,{pathname:'/rental-equipment',rentalModels:models}).html.includes('Sony FX3'));
});
test('HTTP handler serves sitemap, crawlable rental HTML, and redirects to one URL',async()=>{
 const asks=[];const pool={query:async(sql,p)=>{asks.push([sql,p]);return {rows:sql.includes('equipment_public_site_content')?[{config:{publicRentalModels:true}}]:[{brand:'Nikon',model:'Z6'}]}}};
 const d={pool,publicOrigin:origin},domain={hostname:host};
 const request=async pathname=>{const out={};const res={writeHead(status,headers){out.status=status;out.headers=headers},end(html=''){out.html=String(html)}};out.handled=await handleEquipmentSite({method:'GET'},res,new URL('https://'+host+pathname),domain,shop,d);return out};
 const robots=await request('/robots.txt');assert.equal(robots.status,200);assert.ok(robots.html.includes('Sitemap: https://'+host+'/sitemap.xml'));
 const map=await request('/sitemap.xml');assert.equal(map.status,200);assert.ok(map.html.includes(filmingRentalPath));
 const page=await request('/rental-equipment');assert.equal(page.status,200);assert.ok(page.html.includes('Nikon Z6'));assert.equal(asks.length,2);
 const redirect=await request(filmingRentalPath+'/');assert.equal(redirect.status,308);assert.equal(redirect.headers.location,filmingRentalPath);
 assert.equal(canonicalPublicPath(equipmentPages(shop),'/api/admin'),null);assert.equal(canonicalPublicPath(equipmentPages(shop),'//evil.invalid'),null);
});
test('R2337 late patch preserves the actual R1635 finance order rather than failing the deployment',()=>{
 const fixture="const controls=pb1631Finance?['فاکتورها','حساب معین','دریافت‌ها'].map(label=>[...doc.querySelectorAll('.financeSectionTabs>button')].find(button=>button.textContent.trim()===label)).filter(Boolean):[];\nconst next=controls.map(button=>button.textContent.trim()).join('|');\ncurrentDocument()?.querySelectorAll('.financeSectionTabs>button')";
 for(const [input,label] of [[fixture,'دریافت‌ها'],[fixture.replace('دریافت‌ها','پرداخت‌ها'),'پرداخت‌ها']]){
  const result=patchNav(input);assert.ok(result.includes("pb2337StoreFinance?"));assert.ok(result.includes("['فاکتورها','حساب معین','"+label+"']"));new Function(result);
 }
});
test('Lab domain actually serves both targeted public HTML pages and queries only its own public tariffs',async()=>{
 const {handleLabDomain}=await import('../dist/api/lab-storefront.js');
 const asks=[];
 const pool={query:async(sql,params)=>{asks.push([sql,params]);if(sql.includes('FROM platform_settings'))return {rows:[{value:{siteEnabled:true}}]};if(sql.includes('AS paid_subscription'))return {rows:[{id:lab.id,paid_subscription:true}]};if(sql.includes('FROM labs'))return {rows:[lab]};if(sql.includes('lab_public_site_content'))return {rows:[{config:{}}]};if(sql.includes('walkin_prices'))return {rows:[{label:'13×18',luster:144000}]};throw Error('Unexpected query '+sql)}};
 for(const path of ['/photo-printing','/online-photo-printing']){
  const out={};const res={setHeader(){},writeHead(s,h){out.status=s;out.headers=h},end(body){out.body=String(body)}};
  assert.equal(await handleLabDomain({method:'GET',headers:{}},res,new URL('https://'+host+path),{lab_id:lab.id,hostname:host},{pool,publicOrigin:origin,sendJson(){throw Error('unexpected API reply')}}),true);
  assert.equal(out.status,200);assert.ok(out.body.includes('۱۴۴٬۰۰۰'));assert.ok(out.body.includes('https://'+host+path));assert.ok(out.headers['content-security-policy'].includes('nonce-'));
 }
 const queries=asks.filter(([sql])=>sql.includes('walkin_prices'));assert.equal(queries.length,2);for(const [sql,params] of queries){assert.deepEqual(params,[lab.id]);assert.match(sql,/w\.lab_id=\$1/);assert.match(sql,/lab_hidden_print_sizes/)}
});

import './test-r2363-lab-catalogue.mjs';
