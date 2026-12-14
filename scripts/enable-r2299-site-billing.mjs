import fs from 'node:fs'
import {execFileSync} from 'node:child_process'
import {brotliCompressSync,gzipSync} from 'node:zlib'
import {pathToFileURL} from 'node:url'
const read=file=>fs.readFileSync(file,'utf8')
function change(source,anchor,replacement,count=1){
 const parts=source.split(anchor)
 if(parts.length!==count+1)throw Error('R2299 expected '+count+' found '+(parts.length-1)+' '+anchor.slice(0,85))
 return parts.join(replacement)
}
function save(file,value){
 fs.writeFileSync(file,value)
 for(const [suffix,compress] of [['.br',brotliCompressSync],['.gz',gzipSync]])
  if(fs.existsSync(file+suffix))fs.writeFileSync(file+suffix,compress(value))
 if(file.endsWith('.js'))execFileSync(process.execPath,['--check',file],{stdio:'inherit'})
}
// Add the quote to the original INSERT, including the wallet transaction.
// No second update that could leave an unitemized charge after a crash.
function itemize(s,table,amount,lastParam,count){
 const pattern=new RegExp('INSERT INTO '+table+'\\(id,[^)]*?,amount,[^)]*?\\)\\s*VALUES\\([^\x60]*?\\)\x60,\\s*\\[[^;]*?\\]\\);','g')
 const hits=[...s.matchAll(pattern)].filter(([sql])=>!sql.includes('site_setup_amount')&&sql.includes(amount)&&sql.includes('$'+lastParam)&&!sql.includes('$'+(lastParam+1)))
 if(hits.length!==count)throw Error('R2299 renewal insert '+table+' '+lastParam+' '+hits.length)
 for(const [sql] of hits){
  const quote=table==='subscription_renewals'?'priced':'quote'
  const updated=sql.replace(/\)\s*VALUES\(/,',site_setup_amount,site_maintenance_amount) VALUES(')
   .replace(')`',()=>',$'+(lastParam+1)+',$'+(lastParam+2)+')`')
   .replace(/\]\);$/,','+quote+'.site_setup_amount,'+quote+'.site_maintenance_amount]);')
  s=change(s,sql,updated)
 }
 return s
}
export function serverPatch(s){
 s="import {manageSiteRates,siteRates,siteQuote,checkoutSite} from './site-billing.js';\n"+s
 const access='    if(await handleStorefrontManagement(req,res,url,a,storefrontDependencies()))return;'
 s=change(s,access,`    if(url.pathname==='/api/admin/subscriptions/site-rates')return manageSiteRates(req,res,a,{pool,sendJson,bodyJson,audit,publicOrigin:new URL(PUBLIC_APP_URL).origin});
`+access)
 s=change(s,'const percent = entityDiscountPercent(b.subscriptionDiscountPercent);',`const rawPercent=normalizeDigits(String(b.subscriptionDiscountPercent)).trim().replace('٫','.');
            const percent=/^[0-9]{1,3}(?:\\.[0-9]{1,2})?$/.test(rawPercent)?entityDiscountPercent(rawPercent):null;`)
 const shopReturn='return { shop:isProductionShop(shop)?{...shop,rental_enabled:false}:shop, items, assets, externalSupplyHolders:'
 s=change(s,shopReturn,"const webFees=await siteRates(pool,'shop',shopId);\n    "+shopReturn)
 s=change(s,'base_price: Number(p.price || 0), price: d.amount, special_discount_percent:', 'base_price: Number(p.price || 0), ...siteQuote(webFees,p.months,d.amount), special_discount_percent:')
 s=change(s,'amount = applySpecialDiscount(plan.price, true, shop.subscription_discount_amount, shop.subscription_discount_percent).amount;',`quote=await checkoutSite(pool,'shop',shop.id,plan,applySpecialDiscount(plan.price,true,shop.subscription_discount_amount,shop.subscription_discount_percent).amount,b.expectedAmount), amount=quote.price;`,2)
 s=itemize(s,'equipment_rental_subscription_renewals','shop.id',9,1)
 s=itemize(s,'equipment_rental_subscription_renewals','shop.id',7,1)
 const list='const pricedPlans = plans.rows.map((p) =>'
 s=change(s,list,"const webFees=await siteRates(pool,'lab',labId);\n            "+list)
 s=change(s,'plan_price: planAmount, price: special.amount, plan_discount_percent:', 'plan_price: planAmount, ...siteQuote(webFees,p.months,special.amount), plan_discount_percent:')
 s=change(s,'return{listAmount:publicCalc.grossAmount,planAmount,discountPercent:clampDiscount(plan.discount_percent),specialDiscountAmount:special.specialDiscountAmount,amount:special.amount}',`const quote=await checkoutSite(db,'lab',owner,plan,special.amount,b.expectedAmount);return{listAmount:publicCalc.grossAmount,planAmount,discountPercent:clampDiscount(plan.discount_percent),specialDiscountAmount:special.specialDiscountAmount,...quote,amount:quote.price}`)
 const priced='const priced = { listAmount: publicCalc.grossAmount, planAmount, specialDiscountAmount: special.specialDiscountAmount, discountPercent: clampDiscount(plan.discount_percent), amount: special.amount };'
 s=change(s,priced,`const quote=await checkoutSite(pool,'lab',labId,plan,special.amount,b.expectedAmount);
            `+priced.replace('amount: special.amount','...quote, amount: quote.price'),2)
 s=itemize(s,'subscription_renewals','priced.amount',12,1)
 s=itemize(s,'subscription_renewals','priced.amount',14,1)
 const fail="req.PB1850errorCode=String(e?.code||'internal_error');"
 s=change(s,fail,`if(e?.status===409 && ['site_setup_pending','subscription_price_changed'].includes(e.message))return sendJson(res,409,{error:e.message});
        if(e?.code==='23505' && ['lab_site_setup_once','shop_site_setup_once'].includes(e.constraint))return sendJson(res,409,{error:'site_setup_pending'});
        `+fail)
 s=change(s,"return sendJson(res,error.status||500,{error:error.message||'wallet_subscription_failed'})","if(error.constraint==='lab_site_setup_once')return sendJson(res,409,{error:'site_setup_pending'});return sendJson(res,error.status||500,{error:error.message||'wallet_subscription_failed'})")
 return s
}
export function referralPatch(s){
 s=change(s,'SELECT r.id,r.lab_id,r.amount,f.inviter_lab_id','SELECT r.id,r.lab_id,(r.amount-r.site_setup_amount-r.site_maintenance_amount) AS amount,f.inviter_lab_id')
 return itemize(s,'subscription_renewals','wallet',12,1)
}
export function labUI(s){
 s=change(s,'planId:C.id','planId:C.id,expectedAmount:Number(C.price)',2)
 const history=key=>`(${key}.site_setup_amount>0||${key}.site_maintenance_amount>0)?(" · برنامه "+V(Number(${key}.amount)-Number(${key}.site_setup_amount)-Number(${key}.site_maintenance_amount))+" · راه‌اندازی سایت "+V(${key}.site_setup_amount)+" · نگهداری سایت "+V(${key}.site_maintenance_amount)):""`
 const paid='V(O.amount)]}),e.jsxs("small",{children:[O.payment_method==='
 s=change(s,paid,paid.replace('V(O.amount)','V(O.amount),'+history('O')))
 const admin='V(q.amount),Number(q.discount_percent)>0?'
 s=change(s,admin,'V(q.amount),'+history('q')+',Number(q.discount_percent)>0?')
 const error='alert(fe==="zibal_not_configured"?"کد مرچنت زیبال روی سرور تنظیم نشده است."'
 s=change(s,error,'alert(fe==="subscription_price_changed"?"تعرفه تغییر کرده است. صفحه را تازه کنید.":fe==="site_setup_pending"?"پرداخت راه‌اندازی سایت در انتظار تأیید است.":'+error.slice(6))
 const pay='e.jsxs("div",{className:"zibalPayBox"'
 return change(s,pay,`C&&(C.site_setup_amount>0||C.site_maintenance_amount>0)&&e.jsxs("section",{dir:"rtl",className:"card pbSiteBreakdown",style:{padding:14,lineHeight:2},children:[
 e.jsxs("div",{children:["اشتراک برنامه پس از تخفیف", " · ",V(C.application_price)," تومان"]}),
 C.site_setup_amount>0&&e.jsxs("div",{children:["راه‌اندازی یک‌باره سایت · ",V(C.site_setup_amount)," تومان"]}),
 C.site_maintenance_amount>0&&e.jsxs("div",{children:["نگهداری سایت برای ",V(C.months)," ماه · ",V(C.site_maintenance_amount)," تومان"]}),
 e.jsxs("b",{children:["مبلغ قابل پرداخت · ",V(C.price)," تومان"]})]}),`+pay)
}
export function shopUI(s){
 const original=s.match(/function pbR1038SubscriptionPrice\(p\)\{[^\n]+/g)
 if(original?.length!==1)throw Error('R2299 shop price component')
 s=change(s,original[0],`function pbR1038SubscriptionPrice(p){
 const base=Number(p.base_price??p.plan_price??p.price),app=Number(p.application_price??p.price),pct=Number(p.special_discount_percent||0);
 const discount=pct>0&&base>app?'<span class="pbR1038DiscountBadge">'+fa(pct)+'٪ تخفیف اشتراک</span><del>'+money(base)+'</del>':'';
 if(!(p.site_setup_amount>0||p.site_maintenance_amount>0))return discount+'<strong>'+money(app)+'</strong>';
 return discount+'<div style="line-height:1.9;font-size:13px">اشتراک برنامه · '+money(app)+
 (p.site_setup_amount>0?'<br>راه‌اندازی یک‌باره سایت · '+money(p.site_setup_amount):'')+
 (p.site_maintenance_amount>0?'<br>نگهداری سایت برای '+fa(p.months)+' ماه · '+money(p.site_maintenance_amount):'')+
 '</div><strong>جمع · '+money(p.price)+'</strong>';
}`)
 const history='${money(r.amount)} · ${esc(({pending:'
 s=change(s,history,'${money(r.amount)}${r.site_setup_amount>0||r.site_maintenance_amount>0?" · برنامه "+money(Number(r.amount)-Number(r.site_setup_amount)-Number(r.site_maintenance_amount))+" · راه‌اندازی سایت "+money(r.site_setup_amount)+" · نگهداری سایت "+money(r.site_maintenance_amount):""} · ${esc(({pending:',2)
 for(const endpoint of ['renewals','zibal/request']){
  const before="api('/api/rental/subscription/"+endpoint+"',{method:'POST',body:JSON.stringify({planId})})"
  s=change(s,before,before.replace('{planId}',"{planId,expectedAmount:Number(data.subscription.plans.find(p=>String(p.id)===String(planId))?.price)}"))
 }
 return change(s,"const map={zibal_not_configured:'درگاه پرداخت زیبال روی سرور تنظیم نشده است.'","const map={site_setup_pending:'پرداخت راه‌اندازی سایت در انتظار تأیید است.',subscription_price_changed:'تعرفه تغییر کرده است. صفحه را تازه کنید.',zibal_not_configured:'درگاه پرداخت زیبال روی سرور تنظیم نشده است.'")
}
export function storeEditor(s){
 s=change(s,'type="number" name="subscriptionDiscountPercent" min="0" max="100" step="0.5"','type="text" inputmode="decimal" name="subscriptionDiscountPercent" placeholder="۰ تا ۱۰۰"')
 s=change(s,'const discount=Number(b.subscriptionDiscountPercent),pctBefore=',`const raw=String(b.subscriptionDiscountPercent??'').trim().replace(/[۰-۹٠-٩]/g,d=>String(d.charCodeAt(0)&15)).replace('٫','.');
const discount=/^[0-9]{1,3}(?:\\.[0-9]{1,2})?$/.test(raw)?Number(raw):NaN,pctBefore=`)
 return change(s,'درصد تخفیف اشتراک باید بین صفر تا ۱۰۰ باشد.','درصد تخفیف اشتراک را از صفر تا ۱۰۰ با حداکثر دو رقم اعشار وارد کنید.')
}
export function run(){
 const web='dist/web/',api='dist/api/',admin='photobridge-r100f8-admin-store-subscriptions.js',editor='photobridge-v904r19-admin-stores.js'
 const bundle='assets/index-UIRefine-v655-r84.js'
 for(const [file,fn] of [[api+'server.js',serverPatch],[api+'lab-referrals.js',referralPatch],[api+'equipment-rental-portal.html',shopUI],[web+bundle,labUI],[web+'lab-desktop-ui/'+bundle,labUI],[web+editor,storeEditor]])
  save(file,fn(read(file)))
 let controls=change(read(web+admin),'function mount(){',read('scripts/r2299-site-rates.js.txt')+'\n  function mount(){')
 controls=change(controls,'onclick=()=>load(panel);load(panel)}','onclick=()=>load(panel);load(panel);mountSitePricing(panel,api)}')
 save(web+admin,controls)
 let html=read(web+'index.html')
 for(const [file,version] of [[admin,'100f10'],[editor,'r2198']]) html=change(html,file+'?v='+version,file+'?v='+version+'&rates=r2299')
 save(web+'index.html',html)
 execFileSync(process.execPath,['scripts/prepare-store-desktop-ui.mjs'],{stdio:'inherit'})
 console.log('[R2299] app discount and website pricing prepared')
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)run()
