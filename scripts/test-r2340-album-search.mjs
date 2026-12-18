import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {renderLabPage,labSitePages,labSitemap} from '../dist/api/lab-site-content.js';
import {handleLabDomain} from '../dist/api/lab-storefront.js';
const host='album.example.com',origin='https://photobridge.ir';
const lab={id:'album-lab',slug:'test-album',name:'لابراتوار نمونه',city:'فردیس',province:'البرز',album_enabled:true,walkin_enabled:true,walkin_show_prices:true,location_address:'خیابان نمونه',public_landlines:['02612345678']};
const paths=['/album-printing','/online-album-printing'],phrases=['چاپ آلبوم در فردیس','چاپ آنلاین آلبوم در فردیس'];
const page=(l,path,extra={})=>renderLabPage(l,{aboutText:'معرفی اختصاصی همین لابراتوار'},origin,{hostname:host,pathname:path,...extra});
const graph=html=>JSON.parse(html.match(/<script[^>]*type="application\/ld\+json"[^>]*>(.*?)<\/script>/s)[1]);
test('both album pages have independent city-targeted HTML, canonical and useful service content',()=>{
 const titles=[];
 for(let i=0;i<paths.length;i++){
  const result=page(lab,paths[i]),html=result.html;
  assert.equal(result.status,200);assert.ok(html.includes('<title>'+phrases[i]));assert.ok(html.match(/<h1[^>]*>(.*?)<\/h1>/s)[1].includes(phrases[i]));
  assert.ok(html.includes('index,follow,max-image-preview:large'));assert.ok(html.includes('rel="canonical" href="https://'+host+paths[i]+'"'));
  assert.ok(html.includes('/walkin/test-album?returnTo='+encodeURIComponent(paths[i])));assert.ok(html.includes('معرفی اختصاصی همین لابراتوار'));
  const services=graph(html).filter(x=>x['@type']==='Service');assert.equal(services.length,1);assert.equal(services[0].areaServed.name,'فردیس');assert.equal(services[0].url,'https://'+host+paths[i]);
  assert.ok(html.includes('صحافی'));assert.ok(html.includes('خیابان نمونه'));assert.ok(html.includes('href="'+paths[1-i]+'"'));
  titles.push(html.match(/<title>(.*?)<\/title>/s)[1]);
 }
 assert.notEqual(titles[0],titles[1]);assert.ok(page(lab,paths[1]).html.includes('چطور آلبوم را آنلاین سفارش بدهیم؟'));
 assert.ok(!page(lab,paths[0],{prices:[{label:'13×18',luster:900000}]}).html.includes('۹۰۰٬۰۰۰'));
 const home=page(lab,'/').html;for(const p of paths)assert.ok(home.includes('href="'+p+'"'));
 for(const p of [...paths,'/photo-printing','/online-photo-printing'])assert.ok(labSitemap(lab,host).includes('https://'+host+p+'</loc>'));
 assert.ok(page({...lab,city:''},paths[0]).html.includes('<title>چاپ آلبوم؛'));assert.ok(!page({...lab,city:'قم'},paths[1]).html.includes('چاپ آنلاین آلبوم در فردیس'));
});
test('album publication honors actual services and preview, without hiding offline album services',()=>{
 const closed={...lab,walkin_enabled:false};
 const service=page(closed,paths[0]);assert.equal(service.status,200);assert.ok(service.html.includes('index,follow,max-image-preview:large'));assert.ok(service.html.includes('تماس برای سفارش چاپ آلبوم'));assert.ok(!service.html.includes('/walkin/test-album?'));
 const online=page(closed,paths[1]);assert.equal(online.status,200);assert.ok(online.html.includes('noindex,nofollow'));assert.ok(!graph(online.html).some(x=>x['@type']==='Service'));assert.ok(!online.html.includes('/walkin/test-album?'));
 assert.ok(labSitemap(closed,host).includes(paths[0]+'</loc>'));assert.ok(!labSitemap(closed,host).includes(paths[1]+'</loc>'));
 assert.ok(!page(closed,'/').html.includes('href="'+paths[1]+'"'));
 const disabled={...lab,album_enabled:false};
 for(const p of paths){assert.equal(page(disabled,p).status,404);assert.ok(!labSitemap(disabled,host).includes(p+'</loc>'));assert.ok(!labSitePages(disabled).some(([x])=>x===p));}
 assert.ok(page(lab,paths[0],{preview:true}).html.includes('noindex,nofollow'));assert.ok(page(lab,paths[1],{preview:true}).html.includes('noindex,nofollow'));
});
test('custom lab domain serves both album HTML routes, sitemap and canonical redirects without querying photo tariffs',async()=>{
 const requests=[];
 const pool={query:async(sql,params)=>{requests.push([sql,params]);if(sql.includes('FROM platform_settings'))return {rows:[{value:{siteEnabled:true}}]};if(sql.includes('AS paid_subscription'))return {rows:[{id:lab.id,paid_subscription:true}]};if(sql.includes('FROM labs'))return {rows:[lab]};if(sql.includes('lab_public_site_content'))return {rows:[{config:{aboutText:'معرفی اختصاصی'}}]};throw Error('Unexpected query '+sql)}};
 const req=async path=>{const out={};const res={setHeader(){},writeHead(s,h){out.status=s;out.headers=h},end(body=''){out.body=String(body)}};assert.equal(await handleLabDomain({method:'GET',headers:{}},res,new URL('https://'+host+path),{lab_id:lab.id,hostname:host},{pool,publicOrigin:origin,sendJson(){throw Error('unexpected API reply')}}),true);return out};
 for(let i=0;i<paths.length;i++){const out=await req(paths[i]);assert.equal(out.status,200);assert.ok(out.body.includes(phrases[i]));assert.match(out.headers['content-security-policy'],/nonce-/);}
 const map=await req('/sitemap.xml');assert.equal(map.status,200);assert.match(map.headers['content-type'],/application\/xml/);for(const p of paths)assert.ok(map.body.includes('https://'+host+p+'</loc>'));
 const redirect=await req('/online-album-printing/');assert.equal(redirect.status,308);assert.equal(redirect.headers.location,paths[1]);
 assert.ok(!requests.some(([sql])=>sql.includes('walkin_prices')));
});
test('editor lists both actual album service SEO URLs and bumped script asset',()=>{
 const source=fs.readFileSync(new URL('../dist/web/lab-site-editor.js',import.meta.url),'utf8'),html=fs.readFileSync(new URL('../dist/web/lab-site-editor.html',import.meta.url),'utf8');
 assert.ok(source.includes("['چاپ آلبوم','/album-printing']"));assert.ok(source.includes("['چاپ آنلاین آلبوم','/online-album-printing']"));assert.ok(source.includes('lab.album_enabled===true&&lab.walkin_enabled===true'));assert.match(html,/lab-site-editor\.js\?[^"]*r2340=1/);
});
