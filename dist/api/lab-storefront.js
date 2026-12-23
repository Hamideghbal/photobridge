import {isMosbatOneLab,MOSBAT_DOMAIN_SQL} from './lab-site-mosbat-one.js';
import {requireLabSiteAccess} from './lab-optional-features.js';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {renderLabPage,labSitePages,labSitemap,cityPagePath,mergeLabSite} from './lab-site-content.js';
import {labSiteContactColumns,labSiteContactJoin} from './business-site-contact.js';
import {canonicalPublicPath} from './local-search-public.js';
import {isSiteFaviconPath,sendSiteFavicon} from './site-favicon.js';
export function labHomepage(lab,origin,saved={},options={}){return renderLabPage(lab,saved,origin,options).html;}
// Do not return an API JSON screen to visitors when an assigned site cannot publish.
function unavailableSite(req,res,url,d,reply,status,error){
 if(req.method!=='GET'||url.pathname.startsWith('/api/'))return reply(status,{error});
 const message='این وب‌سایت در حال حاضر در دسترس نیست. لطفاً بعداً دوباره مراجعه کنید.';
 res.writeHead(status,{'content-type':'text/html; charset=utf-8','cache-control':'no-store','x-robots-tag':'noindex, nofollow','x-content-type-options':'nosniff','content-security-policy':"default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; frame-ancestors 'none'"});
 res.end('<!doctype html><html lang="fa" dir="rtl"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>وب‌سایت موقتاً در دسترس نیست</title><style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#f4f8fc;color:#243b5c;font:16px/1.9 Tahoma,sans-serif}main{max-width:480px;padding:32px;text-align:center}h1{font-size:22px}</style><main><h1>وب‌سایت موقتاً در دسترس نیست</h1><p>'+message+'</p></main></html>');return true;
}
export async function handleLabDomain(req,res,url,domain,d){
 const reply=(status,body)=>{d.sendJson(res,status,body);return true;};
 try{await requireLabSiteAccess(d.pool,domain.lab_id)}catch(e){if(e.status)return unavailableSite(req,res,url,d,reply,e.status,e.message);throw e;}
 const lab=(await d.pool.query(`SELECT id,name,slug,province,city,walkin_enabled,walkin_show_prices,COALESCE((to_jsonb(labs)->>'album_enabled')::boolean,false) AS album_enabled,${MOSBAT_DOMAIN_SQL},${labSiteContactColumns}
  FROM labs ${labSiteContactJoin} WHERE id=$1 AND active=true AND COALESCE(suspended,false)=false AND COALESCE(service_only,false)=false AND (active_from IS NULL OR active_from<=now())`,[domain.lab_id])).rows[0];
 if(!lab)return unavailableSite(req,res,url,d,reply,404,'lab_unavailable');
 res.setHeader('Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff');
 if(['GET','HEAD'].includes(req.method)&&isSiteFaviconPath(url.pathname)){const saved=(await d.pool.query('SELECT config FROM lab_public_site_content WHERE lab_id=$1',[lab.id])).rows[0]?.config||{};return sendSiteFavicon(req,res,mergeLabSite(lab,saved),d.webRoot);}
 if(domain.hostname==='ghasraks.ir' && url.pathname==='/30810987.txt' && ['GET','HEAD'].includes(req.method)){
  res.writeHead(200,{'content-type':'text/plain; charset=utf-8','content-length':'0','cache-control':'no-store'});
  res.end();
  return true;
 }
 if(req.method==='GET'&&url.pathname==='/robots.txt'){res.writeHead(200,{'content-type':'text/plain; charset=utf-8'});res.end('User-agent: *\nAllow: /\nDisallow: /api/\nDisallow: /walkin/\nSitemap: https://'+domain.hostname+'/sitemap.xml\n');return true;}
 if(req.method==='GET'&&url.pathname==='/sitemap.xml'){res.writeHead(200,{'content-type':'application/xml; charset=utf-8'});res.end(labSitemap(lab,domain.hostname));return true;}
 if(req.method==='GET'&&url.pathname==='/lab-storefront.css'){res.writeHead(200,{'content-type':'text/css; charset=utf-8','cache-control':'public,max-age=86400'});res.end(fs.readFileSync(path.join(d.webRoot,'lab-storefront.css')));return true;}
 const siteAssets={'/lab-site/print-studio.webp':'print-studio.webp','/lab-site/print-detail.webp':'print-detail.webp','/lab-site/print-wall.webp':'print-wall.webp'};
 if(req.method==='GET'&&Object.hasOwn(siteAssets,url.pathname)){res.writeHead(200,{'content-type':'image/webp','cache-control':'public,max-age=86400'});res.end(fs.readFileSync(path.join(d.webRoot,'lab-site',siteAssets[url.pathname])));return true;}
 const canonicalPath=req.method==='GET'?canonicalPublicPath(labSitePages(lab),url.pathname):null;
 if(canonicalPath&&canonicalPath===cityPagePath(lab)){res.writeHead(308,{location:'/photo-printing'+url.search});res.end();return true;}
 if(canonicalPath&&canonicalPath!==url.pathname){res.writeHead(308,{location:canonicalPath+url.search});res.end();return true;}
 if(req.method==='GET'&&labSitePages(lab).some(([p])=>p===url.pathname)){
  const saved=(await d.pool.query('SELECT config FROM lab_public_site_content WHERE lab_id=$1',[lab.id])).rows[0]?.config||{};
  const prices=(['/','/prices','/photo-printing','/online-photo-printing'].includes(url.pathname)||url.pathname===cityPagePath(lab))&&lab.walkin_enabled&&lab.walkin_show_prices!==false?(await d.pool.query(`SELECT s.label,w.luster,w.silk,w.metallic FROM print_sizes s JOIN walkin_prices w ON w.lab_id=$1 AND w.size_id=s.id WHERE s.active=true AND (s.owner_lab_id IS NULL OR s.owner_lab_id=$1) AND NOT EXISTS(SELECT 1 FROM lab_hidden_print_sizes h WHERE h.lab_id=$1 AND h.size_id=s.id) AND (w.luster IS NOT NULL OR w.silk IS NOT NULL OR w.metallic IS NOT NULL) ORDER BY s.width_cm,s.height_cm,s.label`,[lab.id])).rows:[];
  const nonce=crypto.randomBytes(16).toString('base64'),page=renderLabPage(lab,saved,d.publicOrigin,{pathname:url.pathname,hostname:domain.hostname,prices,nonce});
  res.writeHead(page.status,{'content-type':'text/html; charset=utf-8','content-security-policy':"default-src 'self'; script-src 'self' 'nonce-"+nonce+"'; img-src 'self' data:"+(isMosbatOneLab(lab)?" https://thumb.wikimedia.org":"")+"; style-src 'self' 'unsafe-inline'; font-src 'self'; base-uri 'none'; frame-ancestors 'none'"});res.end(page.html);return true;
 }
 // Reuse the complete, existing public print UI and its upload/crop workflow.
 // A custom host never grants a photographer session or exposes other labs.
 if(req.method==='GET'&&url.pathname==='/walkin/'+encodeURIComponent(lab.slug))return false;
 if(url.pathname.startsWith('/api/public/walkin/')){
  if(!lab.walkin_enabled)return reply(403,{error:'walkin_unavailable'});
  if(req.method!=='GET'&&req.headers.origin!=='https://'+domain.hostname)return reply(403,{error:'invalid_origin'});
  const prefix='/api/public/walkin/',rest=url.pathname.slice(prefix.length);
  const slugRoute=rest===encodeURIComponent(lab.slug)||rest===encodeURIComponent(lab.slug)+'/orders';
  const tokenRoute=/^orders\/[0-9a-f-]+\/(?:uploads\/presign|submit)$/.test(rest)||/^uploads\/local\/[0-9a-f-]+$/.test(rest)||rest==='uploads/complete';
  if(!slugRoute&&!tokenRoute)return reply(404,{error:'not_found'});
  if(req.method==='POST'&&rest===encodeURIComponent(lab.slug)+'/orders'&&!d.rateAllowed(req,domain.hostname))return reply(429,{error:'try_again_later'});
  req.labDomainId=lab.id;return false;
 }
 if(req.method==='GET'&&['/api/me','/api/auth/me'].includes(url.pathname))return reply(401,{error:'unauthorized'});
 if(req.method==='GET'&&url.pathname==='/api/network/country')return false;
 // Only static browser resources pass through, never arbitrary application pages.
 if(req.method==='GET'&&/^\/(?:assets\/|photobridge-)[a-zA-Z0-9_./-]+\.(?:js|css|woff2?|png|jpg|svg|ico)$/.test(url.pathname))return false;
 if(req.method==='GET'&&!url.pathname.startsWith('/api/')){const saved=(await d.pool.query('SELECT config FROM lab_public_site_content WHERE lab_id=$1',[lab.id])).rows[0]?.config||{};const page=renderLabPage(lab,saved,d.publicOrigin,{pathname:url.pathname,hostname:domain.hostname});res.writeHead(404,{'content-type':'text/html; charset=utf-8','x-robots-tag':'noindex, nofollow'});res.end(page.html);return true;}
 return reply(404,{error:'not_found'});
}

