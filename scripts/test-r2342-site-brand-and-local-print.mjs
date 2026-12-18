import test from 'node:test';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import {renderLabPage,labSitemap,cityPagePath} from '../dist/api/lab-site-content.js';
import {handleLabDomain} from '../dist/api/lab-storefront.js';
import {renderEquipmentPage} from '../dist/api/equipment-site-content.js';
import {handleEquipmentSite} from '../dist/api/equipment-site.js';
import {siteFaviconLinks,sendSiteFavicon} from '../dist/api/site-favicon.js';

const origin='https://photobridge.ir';
const lab={id:'lab-local-1',slug:'test-print',name:'لابراتوار محلی نمونه',city:'فردیس',province:'البرز',album_enabled:true,walkin_enabled:true,walkin_show_prices:true,location_address:'خیابان نمونه',public_landlines:['02612345678']};
const shop={id:'shop-local-1',name:'فروشگاه آزمایشی',city:'شیراز',province:'فارس',rental_enabled:true,sale_enabled:true,location_address:'نشانی فروشگاه'};
const prices=[{label:'13×18',luster:144000,silk:null,metallic:null}];
const makeLogo=async color=>'data:image/webp;base64,'+(await sharp({create:{width:120,height:60,channels:4,background:color}}).webp({lossless:true}).toBuffer()).toString('base64');
const labLogo=await makeLogo('#e00000'),shopLogo=await makeLogo('#0040e0');
const labSave={images:{logo:labLogo},aboutText:'معرفی اختصاصی همین لابراتوار',hours:'۹ تا ۱۸'};
const shopSave={images:{logo:shopLogo}};
const graph=html=>JSON.parse(html.match(/<script[^>]*type="application\/ld\+json"[^>]*>(.*?)<\/script>/s)[1]);
const response=()=>({setHeader(){},writeHead(s,h){this.status=s;this.headers=h;},end(body){this.body=body;}});
function labPool(config=labSave,instance=lab){return{query:async(sql,params)=>{
 if(sql.includes('FROM platform_settings'))return {rows:[{value:{siteEnabled:true}}]};
 if(sql.includes('AS paid_subscription')){assert.equal(params[0],instance.id);return {rows:[{id:instance.id,paid_subscription:true}]};}
 if(sql.includes('FROM labs')){assert.equal(params[0],instance.id);return {rows:[instance]};}
 if(sql.includes('lab_public_site_content')){assert.equal(params[0],instance.id);return {rows:[{config}]};}
 if(sql.includes('walkin_prices'))return {rows:prices};
 throw Error('Unexpected query '+sql);
}}}
async function requestLab(pathname,{config=labSave,instance=lab,method='GET',headers={}}={}){
 const res=response(),host='lab.example.com';
 const ok=await handleLabDomain({method,headers},res,new URL('https://'+host+pathname),{lab_id:instance.id,hostname:host},{pool:labPool(config,instance),publicOrigin:origin,sendJson(){throw Error('unexpected API reply')}});
 assert.equal(ok,true);return res;
}
async function requestShop(pathname,{method='GET',headers={}}={}){
 const res=response(),host='shop.example.com';
 const pool={query:async(sql,params)=>{assert.match(sql,/equipment_public_site_content/);assert.equal(params[0],shop.id);return {rows:[{config:shopSave}]};}};
 assert.equal(await handleEquipmentSite({method,headers},res,new URL('https://'+host+pathname),{hostname:host},shop,{pool,publicOrigin:origin}),true);
 return res;
}
test('each public lab and equipment home and service page declares a stable same-domain favicon and business logo',()=>{
 for(const [html,host] of [[renderLabPage(lab,labSave,origin,{hostname:'lab.example.com'}).html,'lab.example.com'],[renderLabPage(lab,labSave,origin,{hostname:'lab.example.com',pathname:'/photo-printing'}).html,'lab.example.com'],[renderEquipmentPage(shop,shopSave,origin,{hostname:'shop.example.com'}).html,'shop.example.com']]){
  assert.match(html,/<link rel="icon" type="image\/png" sizes="192x192" href="\/favicon.png">/);
  assert.match(html,/<link rel="apple-touch-icon" sizes="192x192" href="\/apple-touch-icon.png">/);
  const business=graph(html).find(x=>x['@id']==='https://'+host+'/#organization');assert.equal(business.logo,'https://'+host+'/favicon.png');
 }
 assert.equal(siteFaviconLinks({images:{logo:''}}),'');
 assert.equal(siteFaviconLinks({images:{logo:'https://remote.invalid/logo.png'}}),'');
});
test('favicon endpoints return actual distinct square PNGs for lab and shop with correct cache semantics',async()=>{
 const a=await requestLab('/favicon.png'),b=await requestShop('/favicon.ico');
 for(const icon of [a,b]){
  assert.equal(icon.status,200);assert.equal(icon.headers['content-type'],'image/png');assert.match(icon.headers['cache-control'],/max-age=3600/);
  const meta=await sharp(icon.body).metadata();assert.equal(meta.format,'png');assert.equal(meta.width,192);assert.equal(meta.height,192);
  const {data,info}=await sharp(icon.body).raw().toBuffer({resolveWithObject:true});assert.equal(info.channels,4);assert.equal(data[3],0,'transparent padding rather than cropping a landscape logo');
 }
 assert.notDeepEqual(a.body,b.body);assert.notEqual(a.headers.etag,b.headers.etag);
 const changed=await requestLab('/favicon.png',{config:{images:{logo:shopLogo}}});assert.equal(changed.headers.etag,b.headers.etag);assert.notEqual(changed.headers.etag,a.headers.etag);
 const cached=await requestLab('/favicon.png',{headers:{'if-none-match':a.headers.etag}});assert.equal(cached.status,304);assert.equal(cached.body,undefined);
 const head=await requestLab('/apple-touch-icon.png',{method:'HEAD'});assert.equal(head.status,200);assert.equal(head.body,undefined);assert.equal(head.headers['content-length'],String(a.body.length));
 const shopHead=await requestShop('/favicon.png',{method:'HEAD'});assert.equal(shopHead.status,200);assert.equal(shopHead.body,undefined);
 const robots=await requestLab('/robots.txt');assert.ok(robots.body.includes('Allow: /'));assert.ok(!robots.body.includes('Disallow: /favicon'));
});
test('missing, corrupt or unapproved image never serves another tenant logo or an arbitrary path',async()=>{
 for(const source of ['', 'https://other.invalid/private', '/etc/passwd','data:image/webp;base64,AAAA']){
  const res=response();await sendSiteFavicon({method:'GET',headers:{}},res,{images:{logo:source}},'/unavailable');
  assert.equal(res.status,404);assert.equal(res.headers['cache-control'],'no-store');
 }
 const missing=await requestLab('/favicon.png',{config:{}});assert.equal(missing.status,404);
});
test('local print has one canonical URL, real service data first and old city routes redirect without changing online route',async()=>{
 const primary=await requestLab('/photo-printing'),online=await requestLab('/online-photo-printing');
 assert.equal(primary.status,200);assert.equal(online.status,200);
 assert.match(primary.body,/<title>چاپ عکس در فردیس/);assert.match(online.body,/<title>چاپ آنلاین عکس در فردیس/);
 assert.match(primary.body,/<link rel="canonical" href="https:\/\/lab\.example\.com\/photo-printing">/);
 assert.match(online.body,/<link rel="canonical" href="https:\/\/lab\.example\.com\/online-photo-printing">/);
 assert.ok(primary.body.indexOf('id="local-visit"')<primary.body.indexOf('چه عکس‌هایی برای چاپ مناسب‌اند؟'));assert.ok(primary.body.includes('خیابان نمونه'));assert.ok(primary.body.includes('معرفی اختصاصی همین لابراتوار'));assert.ok(primary.body.includes('۱۴۴٬۰۰۰'));
 const old=cityPagePath(lab);const redirect=await requestLab(old+'/?from=search');assert.equal(redirect.status,308);assert.equal(redirect.headers.location,'/photo-printing?from=search');
 const karaj={...lab,city:'کرج'};const kr=await requestLab(cityPagePath(karaj),{instance:karaj});assert.equal(kr.status,308);assert.equal(kr.headers.location,'/photo-printing');
 const map=await requestLab('/sitemap.xml');assert.ok(map.body.includes('/photo-printing</loc>'));assert.ok(map.body.includes('/online-photo-printing</loc>'));assert.ok(!map.body.includes(old));
 assert.ok(!labSitemap(lab,'lab.example.com').includes(old));assert.ok(map.body.includes('/album-printing</loc>'));assert.ok(map.body.includes('/online-album-printing</loc>'));
 const home=await requestLab('/');assert.match(home.body,/<a[^>]*href="\/photo-printing"[^>]*>چاپ عکس در فردیس<\/a>/);assert.ok(!home.body.includes('href="'+old+'"'));
 const closed={...lab,walkin_enabled:false,walkin_show_prices:false};const closedPrimary=await requestLab('/photo-printing',{instance:closed}),closedOnline=await requestLab('/online-photo-printing',{instance:closed});
 assert.ok(closedPrimary.body.includes('index,follow,max-image-preview:large'));assert.ok(!closedPrimary.body.includes('۱۴۴٬۰۰۰'));assert.ok(closedOnline.body.includes('noindex,nofollow'));
});
