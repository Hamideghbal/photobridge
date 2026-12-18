import {publicBusinessContact,publicTelephoneHref} from './business-site-contact.js';
import {siteFaviconUrl} from './site-favicon.js';
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const realCity=business=>String(business?.city||'').trim();
export const localSearchName=(service,business)=>realCity(business)?service+' در '+realCity(business):service;
export const filmingRentalPath='/rental-equipment/filmmaking';
export const equipmentRootTitle=shop=>localSearchName(shop.rental_enabled===true?(shop.sale_enabled===false?'اجاره تجهیزات فیلمبرداری و عکاسی':'اجاره و فروش تجهیزات فیلمبرداری و عکاسی'):'فروشگاه تجهیزات عکاسی و فیلم‌برداری',shop);
export function canonicalPublicPath(pages,pathname){
 // Only redirect to an actual public route; never decode an unknown or private URL.
 if(typeof pathname!=='string'||!pathname.startsWith('/')||pathname.startsWith('//'))return null;
 const decode=p=>{try{return decodeURI(p)}catch{return null}};
 const normalized=decode(pathname.replace(/\/+$/,'')||'/');
 if(normalized===null)return null;
 return pages.find(([p])=>decode(p)===normalized)?.[0]||null;
}
export function equipmentSeoGraph(shop,c,site,path,title,description,missing){
 const city=realCity(shop),address=String(c.address||shop.address||shop.location_address||'').trim(),contact=publicBusinessContact(shop,c.phone),telephone=publicTelephoneHref(c.phone)||(contact.landlines.length?'tel:+98'+contact.landlines[0].slice(1):'');
 const id=site+'/#organization',website=site+'/#website';
 const business={'@context':'https://schema.org','@type':address&&city?'LocalBusiness':'Organization','@id':id,name:c.displayName,url:site+'/',...(siteFaviconUrl(c,site)?{logo:siteFaviconUrl(c,site)}:{}),...(telephone?{telephone:telephone.slice(4)}:{}),...(shop.name&&shop.name!==c.displayName?{alternateName:shop.name}:{}),...(city?{address:{'@type':'PostalAddress',addressLocality:city,addressRegion:shop.province||undefined,addressCountry:'IR',...(address?{streetAddress:address}:{})}}:{}),...(contact.mapUrl&&address&&city?{geo:{'@type':'GeoCoordinates',latitude:Number(shop.location_lat),longitude:Number(shop.location_lng)},hasMap:contact.mapUrl}:{})};
 const graph=[{'@context':'https://schema.org','@type':'WebSite','@id':website,name:c.displayName,url:site+'/',inLanguage:'fa-IR'},business];
 if(!missing){
  const canonical=site+path;
  graph.push({'@context':'https://schema.org','@type':'WebPage','@id':canonical+'#webpage',url:canonical,name:title,description,inLanguage:'fa-IR',isPartOf:{'@id':website},about:{'@id':id}});
  if(path!=='/')graph.push({'@context':'https://schema.org','@type':'BreadcrumbList',itemListElement:[{'@type':'ListItem',position:1,name:'خانه',item:site+'/'},{'@type':'ListItem',position:2,name:title,item:canonical}]});
  if(shop.rental_enabled===true&&['/rental-equipment',filmingRentalPath].includes(path))graph.push({'@context':'https://schema.org','@type':'Service','@id':canonical+'#service',name:localSearchName(path===filmingRentalPath?'اجاره تجهیزات فیلمبرداری':'اجاره تجهیزات',shop),provider:{'@id':id},url:canonical,...(city?{areaServed:{'@type':'City',name:city}}:{})});
 }
 return JSON.stringify(graph).replace(/</g,'\\u003c').replace(/>/g,'\\u003e').replace(/&/g,'\\u0026');
}
// The owner must explicitly publish model names. Never select private prices,
// stock counts, serials, internal titles, notes, images or customer information.
export async function publishedRentalModels(pool,shop,config){
 if(shop.rental_enabled!==true||config?.publicRentalModels!==true)return [];
 const q=await pool.query(`SELECT DISTINCT TRIM(i.brand) AS brand,TRIM(i.model) AS model
 FROM equipment_rental_items i
 WHERE i.shop_id=$1 AND i.active=true AND i.deleted_at IS NULL
 AND (i.sku IS NULL OR i.sku NOT ILIKE 'SOFIA-DEMO-%')
 AND NULLIF(TRIM(i.model),'') IS NOT NULL AND NULLIF(TRIM(i.brand),'') IS NOT NULL
 ORDER BY brand,model LIMIT 150`,[shop.id]);
 return q.rows.map(row=>({brand:String(row.brand||'').slice(0,100),model:String(row.model||'').slice(0,150)}));
}
export function rentalModelMarkup(models){
 const names=[...new Set((Array.isArray(models)?models:[]).slice(0,150).map(x=>[x.brand,x.model].filter(Boolean).join(' ').trim()).filter(Boolean))];
 if(!names.length)return '';
 return '<h2>مدل‌های تجهیزات معرفی‌شده توسط فروشگاه</h2><p>برای موجودی تاریخ موردنظر، متعلقات و هزینه اجاره، درخواست آفیش ثبت کنید. این فهرست به معنی تضمین موجودی نیست.</p><ul class="pb-public-models">'+names.map(x=>'<li dir="auto">'+esc(x)+'</li>').join('')+'</ul>';
}
export function equipmentSitemap(shop,hostname,pages){
 return '<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+pages.filter(([p])=>p!=='/products'||shop.sale_enabled!==false).map(([p])=>'<url><loc>'+esc('https://'+hostname+p)+'</loc></url>').join('')+'</urlset>';
}
