const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http'),sharp=require('sharp'),{chromium}=require('playwright'),{PGlite}=require(process.env.PB_PGLITE_PATH||'@electric-sql/pglite');
const lab={id:'10000000-0000-4000-8000-000000000001',name:'لابراتوار روشن',slug:'roshan',province:'البرز',city:'کرج',walkin_enabled:true,walkin_show_prices:true},other='10000000-0000-4000-8000-000000000002',user='20000000-0000-4000-8000-000000000001';
async function fixture(){const db=new PGlite();await db.exec(`CREATE TABLE labs(id uuid PRIMARY KEY,name text,slug text,province text,city text,walkin_enabled boolean,walkin_show_prices boolean,active boolean DEFAULT true,suspended boolean DEFAULT false,service_only boolean DEFAULT false,active_from timestamptz,active_until timestamptz);CREATE TABLE lab_delivery_settings(lab_id uuid PRIMARY KEY,pickup_address text,pickup_lat double precision,pickup_lng double precision,public_landlines text[] NOT NULL DEFAULT '{}');CREATE TABLE users(id uuid PRIMARY KEY);CREATE TABLE equipment_store_domains(hostname text PRIMARY KEY,lab_id uuid,active boolean,released_at timestamptz,created_at timestamptz DEFAULT now());`);await db.query('INSERT INTO labs(id,name,slug,province,city,walkin_enabled,walkin_show_prices) VALUES($1,$2,$3,$4,$5,true,true),($6,\'دیگر\',\'other\',\'تهران\',\'تهران\',true,true)',[lab.id,lab.name,lab.slug,lab.province,lab.city,other]);await db.query('INSERT INTO users VALUES($1)',[user]);await db.exec(`CREATE TABLE platform_settings(key text PRIMARY KEY,value jsonb,updated_at timestamptz DEFAULT now());CREATE TABLE subscription_renewals(id uuid PRIMARY KEY,lab_id uuid,status text,amount bigint,new_active_until timestamptz);CREATE TABLE platform_payments(renewal_id uuid,status text,amount bigint);UPDATE labs SET active_until=now()+interval '30 days';INSERT INTO subscription_renewals SELECT id,id,'approved',1000,active_until FROM labs;INSERT INTO platform_payments SELECT id,'paid',1000 FROM labs;INSERT INTO platform_settings SELECT 'lab_optional_features:'||id,jsonb_build_object('siteEnabled',true),now() FROM labs;`);for(let i=0;i<2;i++)await db.exec(fs.readFileSync('migrations/185_lab_public_site_content.sql','utf8'));return db;}
async function manage(db,method,body,actor={userId:user,labId:lab.id,labRole:'lab_admin'},origin='https://photobridge.ir'){const {handleLabSiteManagement}=await import('../dist/api/lab-site-management.js');const res={};await handleLabSiteManagement({method,headers:{origin},body},res,new URL('/api/lab/site','https://photobridge.ir'),actor,{pool:db,sharp,publicOrigin:'https://photobridge.ir',bodyJson:async req=>req.body,sendJson:(r,status,body)=>{r.status=status;r.body=body;},audit:async()=>{}});return res;}
test('site editor saves only its authenticated lab and rejects CSRF, other roles and stale revisions',async()=>{const db=await fixture();try{const first=await manage(db,'GET');assert.equal(first.status,200);assert.equal(first.body.revision,0);assert.equal(first.body.config.displayName,lab.name);const config={...first.body.config,heroTitle:'عنوان تازهٔ لابراتوار',primary:'#4455aa'};assert.equal((await manage(db,'PUT',{revision:0,config},{labRole:'customer',labId:lab.id})).status,403);assert.equal((await manage(db,'PUT',{revision:0,config},undefined,'https://evil.example')).status,403);assert.equal((await manage(db,'PUT',{revision:9,config})).status,409);let saved=await manage(db,'PUT',{revision:0,config,labId:other});assert.equal(saved.status,200);assert.equal(saved.body.revision,1);assert.equal((await manage(db,'PUT',{revision:0,config:{...config,heroTitle:'stale'}})).status,409);const own=(await manage(db,'GET')).body;assert.equal(own.config.heroTitle,config.heroTitle);const foreign=(await manage(db,'GET',null,{userId:user,labId:other,labRole:'lab_admin'})).body;assert.equal(foreign.revision,0);assert.notEqual(foreign.config.heroTitle,config.heroTitle);assert.equal((await db.query('SELECT lab_id FROM lab_public_site_content')).rows[0].lab_id,lab.id);assert.equal((await manage(db,'PUT',{revision:1,config:{...config,primary:'red;}</style><script>alert(1)</script>'}})).status,400);assert.equal((await manage(db,'PUT',{revision:1,config:{...config,font:'evil'}})).status,400);saved=await manage(db,'PUT',{revision:1,config:{...config,heroTitle:'<script>alert(1)</script>'}});assert.equal(saved.status,200);const {renderLabPage}=await import('../dist/api/lab-site-content.js'),html=renderLabPage(lab,saved.body.config,'https://photobridge.ir',{hostname:'lab.example.com'}).html;assert(html.includes('&lt;script&gt;alert(1)&lt;/script&gt;'));assert(!html.includes('<script>alert(1)</script>'));}finally{await db.close();}});
test('uploaded photos are decoded, bounded and normalized; external URLs and SVG are rejected',async()=>{const {normalizeLabSite}=await import('../dist/api/lab-site-management.js'),buffer=await sharp({create:{width:2000,height:1000,channels:3,background:'#4499cc'}}).png().toBuffer();const result=await normalizeLabSite({images:{hero:'data:image/png;base64,'+buffer.toString('base64')}},sharp);assert(result.images.hero.startsWith('data:image/webp;base64,'));const meta=await sharp(Buffer.from(result.images.hero.split(',')[1],'base64')).metadata();assert(meta.width<=1400);assert(meta.height<=1400);assert.equal(meta.format,'webp');for(const value of ['https://evil.example/a.jpg','data:image/svg+xml;base64,PHN2Zz4=','data:image/png;base64,AAAA'])await assert.rejects(normalizeLabSite({images:{hero:value}},sharp),/invalid_site_image/);await assert.rejects(normalizeLabSite({images:{hero:'data:image/png;base64,'+'A'.repeat(600001)}},sharp));});
test('SSR pages have unique metadata, correct canonicals, valid JSON-LD and one real city page',async()=>{const {renderLabPage,labSitePages,labSitemap,cityPagePath}=await import('../dist/api/lab-site-content.js'),titles=new Set();for(const [pathname]of labSitePages(lab)){const out=renderLabPage(lab,{},'https://photobridge.ir',{pathname,hostname:'lab.example.com',nonce:'test'});assert.equal(out.status,200,pathname);assert.equal((out.html.match(/<h1[ >]/g)||[]).length,1,pathname);const title=out.html.match(/<title>(.*?)<\/title>/s)[1];assert(!titles.has(title),'unique title '+pathname);titles.add(title);assert(out.html.includes('href="https://lab.example.com'+(pathname===cityPagePath(lab)?'/photo-printing':pathname)+'"'));assert(out.html.includes('<meta name="description"'));for(const json of [...out.html.matchAll(/<script type="application\/ld\+json"[^>]*>(.*?)<\/script>/gs)])JSON.parse(json[1]);assert(!out.html.includes('index-UIRefine'),'public pages are server rendered without SPA dependency');}const sitemap=labSitemap(lab,'lab.example.com');assert(sitemap.includes('/photo-printing</loc>'));assert(!sitemap.includes('/photo-printing/karaj'));assert(!sitemap.includes('/walkin/'));assert(!sitemap.includes('/api/'));assert(!labSitemap({...lab,city:'تهران'},'another.example.com').includes('/karaj'));assert.equal(renderLabPage({...lab,city:'تهران'},{},'',{pathname:'/photo-printing/karaj'}).status,404);assert(renderLabPage(lab,{},'',{preview:true}).html.includes('noindex,nofollow'));const publicPrice=renderLabPage(lab,{},'',{pathname:'/prices',prices:[{label:'۱۳×۱۸',luster:12000,silk:null,metallic:15000}]}).html;assert(publicPrice.includes('۱۲٬۰۰۰'));const hiddenPrice=renderLabPage({...lab,walkin_show_prices:false},{},'',{pathname:'/prices',prices:[{label:'secret-price',luster:999999}]}).html;assert(!hiddenPrice.includes('secret-price'));});
async function harness(db,scopeTest=null){const {handleLabSiteManagement,getLabSiteState}=await import('../dist/api/lab-site-management.js'),{renderLabPage}=await import('../dist/api/lab-site-content.js');const server=http.createServer(async(req,res)=>{try{const url=new URL(req.url,'http://'+req.headers.host);let currentLab=lab.id;
 if(scopeTest){
  currentLab=other; // simulated pre-existing ordinary cookie for a different lab
  const {readLabSiteScopedForm,attachLabSiteScope}=await import('../dist/api/lab-site-editor-scope.js');
  if(req.method==='POST'&&['/lab/site-editor','/lab/site-preview'].includes(url.pathname)){
   const scope=await readLabSiteScopedForm(req,url.origin);
   if(!scope){res.writeHead(403);res.end('invalid scope');return;}
   attachLabSiteScope(req,scope);
  }
  if(req.headers['x-photobridge-impersonation']==='1'){
   if(req.headers.authorization!=='Bearer '+scopeTest.token||req.headers['x-photobridge-impersonation-lab-id']!==lab.id){res.writeHead(403);res.end('invalid session');return;}
   currentLab=lab.id;
  }
  if(url.pathname==='/lab'){res.writeHead(200,{'content-type':'text/html; charset=utf-8'});res.end('<!doctype html><html lang="fa"><head><meta charset="utf-8"></head><body><a href="/lab/site-editor">ویرایش سایت</a><script src="/photobridge-r2143-lab-site-scope.js"></script></body></html>');return;}
 }
 if(url.pathname==='/api/lab/site'){let chunks=[];for await(const chunk of req)chunks.push(chunk);req.body=chunks.length?JSON.parse(Buffer.concat(chunks)):null;await handleLabSiteManagement(req,res,url,{userId:user,labId:currentLab,labRole:'lab_admin'},{pool:db,sharp,publicOrigin:url.origin,bodyJson:async req=>req.body,sendJson:(r,status,body)=>{r.writeHead(status,{'content-type':'application/json'});r.end(JSON.stringify(body));},audit:async()=>{}});return;}if(url.pathname==='/lab/site-preview'||url.pathname==='/'||url.pathname.startsWith('/guides')||url.pathname==='/photo-printing'||url.pathname==='/photo-printing/karaj'){const state=await getLabSiteState(db,currentLab),out=renderLabPage(state.lab,state.config,url.origin,{preview:url.pathname==='/lab/site-preview',pathname:url.pathname==='/lab/site-preview'?'/':url.pathname,hostname:'lab.example.com'});res.writeHead(out.status,{'content-type':'text/html; charset=utf-8'});res.end(out.html);return;}const filename=path.resolve('dist/web',url.pathname==='/lab/site-editor'?'lab-site-editor.html':url.pathname.slice(1));if(!filename.startsWith(path.resolve('dist/web')+path.sep)||!fs.existsSync(filename)||!fs.statSync(filename).isFile()){res.writeHead(404);res.end();return;}res.setHeader('content-type',filename.endsWith('.js')?'application/javascript':filename.endsWith('.css')?'text/css':filename.endsWith('.webp')?'image/webp':filename.endsWith('.woff2')?'font/woff2':'text/html');res.end(fs.readFileSync(filename));}catch(e){res.writeHead(500);res.end(String(e.stack));}});await new Promise(r=>server.listen(0,'127.0.0.1',r));return {origin:'http://127.0.0.1:'+server.address().port,close:()=>new Promise(r=>server.close(r))};}
for(const width of [390,1440])test('public design and visual editor save text, theme, images and section order at '+width,async()=>{const db=await fixture(),site=await harness(db),browser=await chromium.launch({executablePath:process.env.PB_BROWSER_EXECUTABLE||'/usr/bin/chromium',args:['--no-sandbox']});try{const page=await browser.newPage({viewport:{width,height:1000}}),errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto(site.origin);const publicHeadingBase=await page.locator('h1').evaluate(el=>parseFloat(getComputedStyle(el).fontSize));await page.waitForFunction(()=>document.fonts.status==='loaded');assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await page.locator('[data-site-image=hero]').waitFor();await page.screenshot({path:'work/r1267-default-'+width+'.png',fullPage:true});assert(await page.locator('[data-site-image=hero]').evaluate(el=>el.complete&&el.naturalWidth>0));for(const pathname of ['/photo-printing','/guides/photo-sizes','/photo-printing/karaj']){await page.goto(site.origin+pathname);assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),pathname);}await page.goto(site.origin+'/lab/site-editor');await page.waitForFunction(()=>document.querySelector('#saveState').textContent.includes('روی متن'));const preview=page.frameLocator('#preview');await preview.locator('[data-site-field=heroTitle]').fill('خاطره‌های من، چاپ من');assert(await page.locator('#siteSettings').isHidden());assert.equal(await page.locator('#preview').evaluate(el=>el.clientWidth),width);await page.locator('#toggleSiteSettings').click();await page.selectOption('#font','Tahoma');await page.selectOption('#fontSize','14');const small=await preview.locator('.hero').evaluate(el=>['h1','.hero-copy>p','.primary'].map(selector=>parseFloat(getComputedStyle(el.querySelector(selector)).fontSize)));await page.selectOption('#fontSize','20');const large=await preview.locator('.hero').evaluate(el=>['h1','.hero-copy>p','.primary'].map(selector=>parseFloat(getComputedStyle(el.querySelector(selector)).fontSize)));for(let i=0;i<small.length;i++)assert(Math.abs(large[i]/small[i]-20/14)<.02,'font-size control scales heading, paragraph and button');await page.selectOption('#fontSize','16');await page.locator('#toggleSiteSettings').click();await preview.locator('[data-site-field=heroText]').click();await page.selectOption('#selectedFont','Arial');await page.locator('#selectedFontSize').fill('19');await page.locator('#selectedTextColor').evaluate(el=>{el.value='#b42318';el.dispatchEvent(new Event('input',{bubbles:true}));});const localStyle=await preview.locator('[data-site-field=heroText]').evaluate(el=>({size:parseFloat(getComputedStyle(el).fontSize),color:getComputedStyle(el).color,font:getComputedStyle(el).fontFamily}));assert.equal(localStyle.size,19);assert.equal(localStyle.color,'rgb(180, 35, 24)');assert(localStyle.font.includes('Arial'));assert.notEqual(await preview.locator('h1').evaluate(el=>getComputedStyle(el).color),localStyle.color,'text styling does not recolor adjacent text');await page.locator('#toggleSiteSettings').click();await page.getByLabel('تصویر و ایده',{exact:true}).uncheck();await page.locator('#primaryColor').evaluate(el=>{el.value='#7a4a98';el.dispatchEvent(new Event('input',{bubbles:true}));});await page.locator('#toggleSiteSettings').click();const chooserPromise=page.waitForEvent('filechooser');await preview.locator('[data-site-image=hero]').click();const chooser=await chooserPromise,buffer=await sharp({create:{width:600,height:400,channels:3,background:'#7a4a98'}}).png().toBuffer();await chooser.setFiles({name:'sample.png',mimeType:'image/png',buffer});await page.waitForFunction(()=>document.querySelector('#notice').textContent.includes('تصویر در پیش‌نمایش'));const logoChooser=page.waitForEvent('filechooser');await preview.locator('[data-site-image=logo]').click();await (await logoChooser).setFiles({name:'logo.png',mimeType:'image/png',buffer});await preview.locator('.brand-logo[src]').waitFor();await page.locator('#toggleSiteSettings').click();await page.getByRole('button',{name:'بالا بردن مراحل سفارش',exact:true}).click();await page.locator('#save').click();await page.waitForFunction(()=>document.querySelector('#saveState').textContent.includes('ذخیره شد'));const saved=(await manage(db,'GET')).body;assert.equal(saved.config.heroTitle,'خاطره‌های من، چاپ من');assert.equal(saved.config.primary,'#7a4a98');assert.equal(saved.config.font,'Tahoma');assert.equal(saved.config.fontSize,16);assert(saved.config.hidden.includes('gallery'));assert.equal(saved.config.sections[0],'steps');assert(saved.config.images.logo.startsWith('data:image/webp;base64,'));assert(saved.config.images.hero.startsWith('data:image/webp;base64,'));await page.goto(site.origin);assert(await page.locator('.brand-logo[src]').isVisible());assert.equal(await page.locator('h1').textContent(),'خاطره‌های من، چاپ من');assert(Math.abs((await page.locator('h1').evaluate(el=>parseFloat(getComputedStyle(el).fontSize)))/publicHeadingBase-16/15)<.02,'saved font size is rendered on the public site');assert.equal(await page.locator('[data-site-field=heroText]').evaluate(el=>parseFloat(getComputedStyle(el).fontSize)),19);assert.equal(await page.locator('[data-site-field=heroText]').evaluate(el=>getComputedStyle(el).color),'rgb(180, 35, 24)');assert((await page.locator('[data-site-image=hero]').getAttribute('src')).startsWith('data:image/webp;base64,'));assert.equal(await page.locator('body').evaluate(el=>getComputedStyle(el).getPropertyValue('--primary').trim()),'#7a4a98');assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));assert.equal(await page.locator('[data-site-section=gallery]').count(),0);assert.equal(errors.length,0,errors.join('\n'));if(width===1440)await page.screenshot({path:'work/r1267-home-desktop.png',fullPage:true});if(width===390)await page.screenshot({path:'work/r1267-home-mobile.png',fullPage:true});}finally{await browser.close();await site.close();await db.close();}});
test('actual public handler serves crawlable pages, current public tariffs, sitemap and a branded 404',async()=>{const db=await fixture();try{await db.exec(`CREATE TABLE print_sizes(id uuid PRIMARY KEY,label text,active boolean,owner_lab_id uuid,width_cm int,height_cm int);CREATE TABLE walkin_prices(lab_id uuid,size_id uuid,luster int,silk int,metallic int);CREATE TABLE lab_hidden_print_sizes(lab_id uuid,size_id uuid);`);await db.query("INSERT INTO print_sizes VALUES($1,'۱۳×۱۸',true,NULL,13,18)",[user]);await db.query('INSERT INTO walkin_prices VALUES($1,$2,13000,15000,NULL),($3,$2,999999,999999,NULL)',[lab.id,user,other]);const {handleLabDomain}=await import('../dist/api/lab-storefront.js');async function get(pathname){const res={headers:{},setHeader(k,v){this.headers[k]=v;},writeHead(s,h){this.status=s;Object.assign(this.headers,h);},end(body){this.body=body;}};await handleLabDomain({method:'GET',headers:{}},res,new URL(pathname,'https://lab.example.com'),{lab_id:lab.id,hostname:'lab.example.com'},{pool:db,publicOrigin:'https://photobridge.ir',webRoot:path.resolve('dist/web'),sendJson:(r,s,b)=>{r.status=s;r.body=b;}});return res;}const prices=await get('/prices');assert.equal(prices.status,200);assert(prices.body.includes('۱۳٬۰۰۰'));assert(!prices.body.includes('۹۹۹٬۹۹۹'));assert(prices.headers['content-security-policy'].includes('nonce-'));const sitemap=await get('/sitemap.xml');assert(sitemap.body.includes('https://lab.example.com/photo-printing</loc>'));assert(!sitemap.body.includes('/photo-printing/karaj'));const legacy=await get('/photo-printing/karaj');assert.equal(legacy.status,308);assert.equal(legacy.headers.location,'/photo-printing');assert(!sitemap.body.includes('/photographer'));const robots=await get('/robots.txt');assert(robots.body.includes('Disallow: /api/'));assert(robots.body.includes('Sitemap: https://lab.example.com/sitemap.xml'));assert.equal((await get('/photo-printing/')).status,308);const unknown=await get('/no-such-page');assert.equal(unknown.status,404);assert(unknown.body.includes('این صفحه پیدا نشد'));assert(unknown.body.includes('noindex,nofollow'));await db.query('UPDATE labs SET walkin_show_prices=false WHERE id=$1',[lab.id]);assert(!(await get('/prices')).body.includes('۱۳٬۰۰۰'));}finally{await db.close();}});
test('the real lab Settings panel exposes the visual-editor entry on mobile and desktop',async()=>{const browser=await chromium.launch({executablePath:process.env.PB_BROWSER_EXECUTABLE||'/usr/bin/chromium',args:['--no-sandbox']});try{for(const width of [390,1440]){const page=await browser.newPage({viewport:{width,height:1000},serviceWorkers:'block'});await page.route('**/*',async route=>{const url=new URL(route.request().url());if(url.pathname==='/lab/site-editor')return route.fulfill({contentType:'text/html',body:'<meta charset="utf-8"><h1>ویرایش سایت اختصاصی</h1>'});if(url.pathname.startsWith('/api/')){let body={};if(url.pathname==='/api/auth/me')body={user:{userId:user,labId:lab.id,labRole:'lab_admin',platformRole:'user',name:'مدیر'},lab};if(url.pathname==='/api/lab/dashboard')body={lab,customers:[],temporaryCustomers:[],invitations:[],prices:[],hours:[],status:{open:true},ordersOpen:0,recentOrders:[],walletBalance:0,orderStats:{},collaborationPending:{count:0}};if(url.pathname==='/api/lab/site')body={lab,domains:[{hostname:'lab.example.com',active:true}]};if(url.pathname==='/api/lab/optional-features')body={features:{siteAvailable:true,siteEnabled:true,paidSubscription:true}};if(url.pathname==='/api/lab/domain-requests')body={requests:[]};if(url.pathname==='/api/lab/write-access')body={allowed:true,activeUntil:new Date(Date.now()+30*86400000).toISOString(),serverNow:new Date().toISOString()};if(url.pathname==='/api/lab/orders')body={orders:[]};if(url.pathname==='/api/lab/notifications')body={notifications:[],unread:0};return route.fulfill({json:body});}const file=path.resolve('dist/web',path.extname(url.pathname)?url.pathname.slice(1):'index.html');return fs.existsSync(file)&&fs.statSync(file).isFile()?route.fulfill({path:file}):route.fulfill({status:404});});const pageErrors=[];page.on('pageerror',e=>pageErrors.push(e.message));page.on('console',message=>{if(message.type()==='error')console.error('R1267 browser error:',message.text());});await page.goto('https://panel.test/lab/settings/site');const entry=page.getByRole('link',{name:'ویرایش سایت',exact:true});try{await entry.waitFor({timeout:12000})}catch(e){const details=await page.evaluate(()=>({url:location.href,text:document.body?.innerText?.slice(0,1800),root:document.querySelector('#root')?.innerHTML?.slice(0,550),links:[...document.querySelectorAll('a')].slice(0,15).map(x=>({text:x.textContent,href:x.getAttribute('href')}))}));throw new Error('R1267 missing site edit link: '+JSON.stringify({width,pageErrors,details,cause:e.message}))}assert(await entry.isVisible());await entry.click();await page.waitForURL('**/lab/site-editor');assert.equal(await page.locator('h1').textContent(),'ویرایش سایت اختصاصی');await page.close();}}finally{await browser.close();}});



test('local search content uses the actual city, public name and order availability', async()=>{
 const {renderLabPage,cityPagePath}=await import('../dist/api/lab-site-content.js');
 const saved={displayName:'چاپ روشن',heroTitle:'عنوان سفارشی',metaTitle:'عنوان گوگل'};
 const page=renderLabPage(lab,saved,'').html;
 assert(page.includes('<title>عنوان گوگل</title>'));
 assert(page.includes('چاپ آنلاین عکس در کرج با '));
 assert(page.includes('چاپ روشن'));
 assert(page.includes('عنوان سفارشی'));
 assert(page.includes('"alternateName":"لابراتوار روشن"'));
 const closed={...lab,city:' شیراز ',walkin_enabled:false};
 const city=renderLabPage(closed,{},'',{pathname:cityPagePath(closed)}).html;
 assert(city.includes('چاپ عکس در شیراز'));
 assert(!city.includes('/walkin/roshan'));
 assert(!city.includes('بدون مراجعه برای ارسال فایل'));
 assert.equal(cityPagePath({...lab,city:' '}),null);
});

test('public lab pages remove decorative diagonal action arrows and keep working links',async()=>{
 const {renderLabPage,labSitePages}=await import('../dist/api/lab-site-content.js');
 for(const preview of [false,true]){
  for(const [pathname] of [...labSitePages(lab),['/not-found-arrow-test']]){
   const {html}=renderLabPage(lab,{},'https://photobridge.ir',{hostname:'lab.example.com',pathname,preview});
   assert.doesNotMatch(html,/class="link-arrow"|↗/);
   assert.match(html,/href="https:\/\/photobridge\.ir\/photographer"/);
   if(pathname==='/'){
    assert.match(html,/href="\/walkin\/roshan\?returnTo=%2F"/);
    assert.match(html,/href="\/prices"/);
   }
  }
 }
});

test('R2142: registered domain selects the same editable Mosbat One theme on public and manager routes, even if account name differs',async()=>{
 const db=await fixture();
 try{
  const {getLabSiteState}=await import('../dist/api/lab-site-management.js');
  const {renderLabPage}=await import('../dist/api/lab-site-content.js');
  const {handleLabDomain}=await import('../dist/api/lab-storefront.js');
  await db.query("INSERT INTO equipment_store_domains(hostname,lab_id,active) VALUES('onepluslab.ir',$1,true)",[lab.id]);
  await db.query("UPDATE labs SET name='مثبت ۱ (امیر موسوی)' WHERE id=$1",[other]);
  let own=await manage(db,'GET');assert.equal(own.status,200);assert.equal(own.body.config.themeRevision,'mosbat-one-r2140');
  const foreign=await manage(db,'GET',null,{userId:user,labId:other,labRole:'lab_admin'});assert.equal(foreign.status,200);assert.equal(foreign.body.config.themeRevision,undefined);
  let state=await getLabSiteState(db,lab.id);
  let preview=renderLabPage(state.lab,state.config,'https://photobridge.ir',{preview:true}).html;
  assert.match(preview,/data-lab-theme="mosbat-one"/);
  const response={setHeader(){},writeHead(status,headers){this.status=status;this.headers=headers},end(html){this.html=html}};
  await handleLabDomain({method:'GET'},response,new URL('https://onepluslab.ir/'),{lab_id:lab.id,hostname:'onepluslab.ir'},{pool:db,publicOrigin:'https://photobridge.ir',sendJson:(res,status,body)=>{res.status=status;res.body=body}});
  assert.equal(response.status,200);assert.match(response.html,/data-lab-theme="mosbat-one"/);
  assert.match(response.headers['content-security-policy'],/https:\/\/thumb.wikimedia.org/);
  const edited={...own.body.config,heroTitle:'عنوان جدید مثبت یک'};
  const saved=await manage(db,'PUT',{revision:own.body.revision,config:edited});assert.equal(saved.status,200);assert.equal(saved.body.config.heroTitle,edited.heroTitle);
  state=await getLabSiteState(db,lab.id);assert.equal(state.config.heroTitle,edited.heroTitle);
  assert.match(renderLabPage(state.lab,state.config,'https://photobridge.ir',{preview:true}).html,/عنوان جدید مثبت یک/);
  await db.query("UPDATE equipment_store_domains SET active=false WHERE hostname='onepluslab.ir'");
  assert.equal((await getLabSiteState(db,lab.id)).config.themeRevision,undefined);
 }finally{await db.close();}
});

test('R2142: real visual editor opens dedicated target layout and saves the edited headline',async()=>{
 const db=await fixture();
 await db.query("INSERT INTO equipment_store_domains(hostname,lab_id,active) VALUES('onepluslab.ir',$1,true)",[lab.id]);
 const site=await harness(db),browser=await chromium.launch({executablePath:process.env.PB_BROWSER_EXECUTABLE||'/usr/bin/chromium',args:['--no-sandbox']});
 try{
  const page=await browser.newPage({viewport:{width:1440,height:1000}});
  await page.route('https://thumb.wikimedia.org/**',route=>route.abort());
  await page.goto(site.origin+'/lab/site-editor');
  const preview=page.frameLocator('#preview');
  await preview.locator('body[data-lab-theme="mosbat-one"]').waitFor();
  const title=preview.locator('[data-site-field="heroTitle"]');
  await page.waitForFunction(()=>document.querySelector('#preview').contentDocument.querySelector('[data-site-field="heroTitle"]')?.isContentEditable===true);
  assert.match(await title.textContent(),/خاطره را می‌سازیم/);
  assert.match(await preview.locator('[data-site-image="hero"]').getAttribute('src'),/Artisan_de_reliure_02/);
  await title.fill('عنوان ویرایشگر مثبت یک');
  await page.locator('#save').click();
  await page.waitForFunction(()=>document.querySelector('#saveState').textContent.includes('ذخیره شد'));
  await page.reload();
  await preview.locator('body[data-lab-theme="mosbat-one"]').waitFor();
  assert.equal(await title.textContent(),'عنوان ویرایشگر مثبت یک');
 }finally{await browser.close();await site.close();await db.close();}
});

test('R2143: opening the visual editor from an admin-selected lab never falls back to another lab cookie',async()=>{
 const db=await fixture();
 await db.query("INSERT INTO equipment_store_domains(hostname,lab_id,active) VALUES('onepluslab.ir',$1,true)",[lab.id]);
 await db.query("UPDATE labs SET name='مثبت' WHERE id=$1",[other]);
 const token='B'.repeat(43),site=await harness(db,{token}),browser=await chromium.launch({executablePath:process.env.PB_BROWSER_EXECUTABLE||'/usr/bin/chromium',args:['--no-sandbox']});
 try{
  const page=await browser.newPage({viewport:{width:1440,height:1000}});
  await page.route('https://thumb.wikimedia.org/**',route=>route.abort());
  await page.addInitScript(({token,labId})=>{try{sessionStorage.setItem('lablink_test_session',token);sessionStorage.setItem('photobridge_admin_impersonation',JSON.stringify({role:'lab',labId}));}catch{}},{token,labId:lab.id});
  const requests=[];page.on('request',req=>{if(req.url().includes('/lab/site-editor')||req.url().includes('/lab/site-preview')||req.url().includes('/api/lab/site'))requests.push({method:req.method(),url:req.url(),headers:req.headers()})});
  await page.goto(site.origin+'/lab');
  await page.getByRole('link',{name:'ویرایش سایت'}).click();
  await page.waitForURL(site.origin+'/lab/site-editor');
  await page.waitForFunction(()=>document.querySelector('#saveState').textContent.includes('روی متن'));
  const preview=page.frameLocator('#preview'),title=preview.locator('[data-site-field="heroTitle"]');
  assert.equal(await preview.locator('body').getAttribute('data-site-lab-id'),lab.id);
  assert.equal(await preview.locator('body').getAttribute('data-lab-theme'),'mosbat-one');
  assert.match(await page.locator('#labName').textContent(),/onepluslab\.ir/);
  assert(requests.some(r=>r.method==='POST'&&r.url.endsWith('/lab/site-editor')));
  assert(requests.some(r=>r.method==='POST'&&r.url.endsWith('/lab/site-preview')));
  assert(requests.some(r=>r.url.endsWith('/api/lab/site')&&r.headers['x-photobridge-impersonation-lab-id']===lab.id));
  assert(requests.every(r=>!r.url.includes(token)));
  await title.fill('ویرایش فقط برای مثبت یک');
  await page.locator('#save').click();
  await page.waitForFunction(()=>document.querySelector('#saveState').textContent.includes('ذخیره شد'));
  const {getLabSiteState}=await import('../dist/api/lab-site-management.js');
  assert.equal((await getLabSiteState(db,lab.id)).config.heroTitle,'ویرایش فقط برای مثبت یک');
  assert.notEqual((await getLabSiteState(db,other)).config.heroTitle,'ویرایش فقط برای مثبت یک');
  assert.equal((await getLabSiteState(db,other)).revision,0);
 }finally{await browser.close();await site.close();await db.close();}
});


test('shared local SEO uses each lab city, public contact facts and scoped Search Console verification',async()=>{
 const {renderLabPage,labSitemap,cityPagePath}=await import('../dist/api/lab-site-content.js');
 const {normalizeLabSite}=await import('../dist/api/lab-site-management.js');
 const configured={...lab,location_address:'نشانی عمومی',location_lat:35.8,location_lng:50.9,public_landlines:['02634567890']};
 const config={googleSiteVerification:'Test_token-123',aboutText:'معرفی اختصاصی همین لابراتوار'};
 const opts={hostname:'first.example.com',prices:[{label:'۱۳×۱۸',luster:12000}]};
 const html=(p,l=configured,c=config,o=opts)=>renderLabPage(l,c,'https://photobridge.ir',{...o,pathname:p}).html;
 const home=html('/');
 assert(home.includes('name="google-site-verification" content="Test_token-123"'));
 assert(!html('/prices').includes('name="google-site-verification"'));
 assert(!html('/',configured,config,{...opts,preview:true}).includes('name="google-site-verification"'));
 assert(!html('/',configured,{googleSiteVerification:'"><script>bad</script>'}).includes('name="google-site-verification"'));
 const normalized=await normalizeLabSite(config,sharp);
 assert.equal(normalized.googleSiteVerification,'Test_token-123');
 await assert.rejects(normalizeLabSite({googleSiteVerification:'<script>'},sharp),/invalid_site_text/);
 const schema=JSON.parse(home.match(/<script type="application\/ld\+json"[^>]*>(.*?)<\/script>/s)[1]);
 const business=schema.find(x=>x['@type']==='LocalBusiness');
 assert.equal(business.address.streetAddress,'نشانی عمومی');
 assert.equal(business.telephone,'+982634567890');
 assert.equal(business.geo.latitude,35.8);
 assert.equal(business.geo.longitude,50.9);
 const local=html(cityPagePath(configured));
 assert(local.includes('معرفی اختصاصی همین لابراتوار'));assert(local.includes('۱۲٬۰۰۰'));
 assert(!html(cityPagePath(configured),{...configured,walkin_show_prices:false}).includes('۱۲٬۰۰۰'));
 assert(html('/online-photo-printing').includes('<title>چاپ آنلاین عکس در کرج'));
 assert(html('/prices').includes('<title>قیمت چاپ عکس در کرج'));
 const second={...lab,city:'شیراز',province:'فارس',name:'لابراتوار دوم'};
 const secondHtml=html('/online-photo-printing',second,{}, {...opts,hostname:'second.example.com'});
 assert(secondHtml.includes('<title>چاپ آنلاین عکس در شیراز'));
 assert(!secondHtml.includes('Test_token-123'));
 assert(!labSitemap(second,'second.example.com').includes('/karaj'));
 assert.equal(renderLabPage(second,{},'',{pathname:'/photo-printing/karaj'}).status,404);
 assert(!html('/online-photo-printing',{...configured,walkin_enabled:false}).includes('<title>چاپ آنلاین عکس در کرج'));
});


test('local album service remains discoverable offline; online ordering requires both settings',async()=>{
 const {renderLabPage,labSitePages,labSitemap}=await import('../dist/api/lab-site-content.js');
 const album={...lab,album_enabled:true},hostname='album.example.com';
 const options={hostname,pathname:'/album-printing'};
 const page=renderLabPage(album,{},'https://photobridge.ir',options);
 assert.equal(page.status,200);
 assert(page.html.includes('<title>چاپ آلبوم در کرج'));
 assert(page.html.includes('href="https://album.example.com/album-printing"'));
 assert(page.html.includes('/walkin/roshan?returnTo=%2Falbum-printing'));
 assert(labSitePages(album).some(([p])=>p==='/album-printing'));
 assert(labSitemap(album,hostname).includes('/album-printing'));
 assert(renderLabPage(album,{},'',{hostname}).html.includes('href="/album-printing"'));
 const offline={...album,walkin_enabled:false};assert.equal(renderLabPage(offline,{},'',options).status,200);assert(labSitemap(offline,hostname).includes('/album-printing'));assert(!labSitemap(offline,hostname).includes('/online-album-printing'));assert(!renderLabPage(offline,{},'',options).html.includes('/walkin/roshan?'));assert(renderLabPage(offline,{},'',{hostname,pathname:'/online-album-printing'}).html.includes('noindex,nofollow'));
 for(const disabled of [{...album,album_enabled:false}]){
  assert.equal(renderLabPage(disabled,{},'',options).status,404);
  assert(!labSitemap(disabled,hostname).includes('/album-printing'));
  assert(!renderLabPage(disabled,{},'',{hostname}).html.includes('href="/album-printing"'));
 }
});
