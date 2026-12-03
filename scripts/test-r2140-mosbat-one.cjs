const test=require('node:test'),assert=require('node:assert/strict');
const target={id:'11111111-1111-4111-8111-111111111111',name:'مثبت ۱ (امیر موسوی)',slug:'mosbat-test',city:'',walkin_enabled:true,walkin_show_prices:true};
const other={...target,id:'22222222-2222-4222-8222-222222222222',name:'لابراتوار دیگر'};
test('R2140: authoritative lab name scopes editorial design and preserves contact details and routing',async()=>{
 const {renderLabPage,mergeLabSite}=await import('../dist/api/lab-site-content.js');
 const {isMosbatOneLab,MOSBAT_ONE_REV,MOSBAT_IMAGES}=await import('../dist/api/lab-site-mosbat-one.js');
 for(const name of ['مثبت ۱ (امیر موسوی)','مثبت 1 (امیر موسوی)','مثبت۱(امیر موسوی)','مثبت یک','مثبت ۱','لابراتوار عکس مثبت یک','عکاسی مثبت ۱','مثبت یک امیر موسوی'])assert(isMosbatOneLab({name}),name);
 for(const name of ['مثبت ۱ (نام دیگر)','مثبت ۱۰ (امیر موسوی)','مثبت دو','مثبت ۱۰','مثبت یک دیگر','لابراتوار روشن'])assert(!isMosbatOneLab({name}),name);
 const saved={displayName:'old title',heroTitle:'old headline',phone:'02112345678',address:'نشانی آزمایشی',hours:'۹ تا ۱۸',images:{logo:''}};
 const c=mergeLabSite(target,saved);assert.equal(c.themeRevision,MOSBAT_ONE_REV);assert.equal(c.phone,saved.phone);assert.equal(c.address,saved.address);assert.equal(c.hours,saved.hours);
 assert.equal(c.sections[0],'gallery');assert.equal(c.images.hero,MOSBAT_IMAGES.hero);
 assert.equal(mergeLabSite(target,{...c,heroTitle:'عنوان ویرایش شده'}).heroTitle,'عنوان ویرایش شده');
 const html=renderLabPage(target,saved,'https://photobridge.ir',{hostname:'target.example',preview:true}).html;
 assert.match(html,/data-lab-theme="mosbat-one"/);assert.match(html,/صحافی در کارگاه خودمان/);assert.match(html,/۳۰/);
 assert.doesNotMatch(html,/<span class="sample-label"[^>]*>تصویر نمایشی<\/span>/);
 assert.match(html,/href="\/walkin\/mosbat-test\?returnTo=%2F"/);assert.match(html,/href="https:\/\/photobridge.ir\/photographer"/);
 assert.match(html,/عکس واقعی کارگاه مثبت یک نیستند/);assert.equal((html.match(/<h1[ >]/g)||[]).length,1);
 const article=renderLabPage(target,saved,'https://photobridge.ir',{pathname:'/about'}).html;assert.match(article,/id="binding"/);
 const generic=renderLabPage(other,{displayName:'مثبت یک'},'https://photobridge.ir').html;
 assert(!generic.includes('data-lab-theme="mosbat-one"'));assert.match(generic,/<span class="sample-label"[^>]*>تصویر نمایشی<\/span>/);assert(!generic.includes('thumb.wikimedia.org'));
});
test('R2140: only explicit target image allowlist is accepted by management',async()=>{
 const {normalizeLabSite}=await import('../dist/api/lab-site-management.js');
 const {MOSBAT_IMAGES}=await import('../dist/api/lab-site-mosbat-one.js');
 const {SITE_IMAGES}=await import('../dist/api/lab-site-content.js');
 const input={images:{hero:MOSBAT_IMAGES.hero}};
 assert.equal((await normalizeLabSite(input,null,{...SITE_IMAGES,...MOSBAT_IMAGES})).images.hero,MOSBAT_IMAGES.hero);
 await assert.rejects(normalizeLabSite(input,null),/invalid_site_image/);
 await assert.rejects(normalizeLabSite({images:{hero:'https://example.com/image.jpg'}},null,{...SITE_IMAGES,...MOSBAT_IMAGES}),/invalid_site_image/);
});

test('R2142: server-projected domain ownership overrides unreliable account display names',async()=>{
 const {renderLabPage,mergeLabSite}=await import('../dist/api/lab-site-content.js');
 const {isMosbatOneLab}=await import('../dist/api/lab-site-mosbat-one.js');
 const actual={...target,name:'نام حساب متفاوت',mosbat_one_domain:true};
 const notOwner={...target,mosbat_one_domain:false};
 assert.equal(isMosbatOneLab(actual),true);assert.equal(isMosbatOneLab(notOwner),false);
 assert.match(renderLabPage(actual,{},'https://photobridge.ir',{preview:true}).html,/data-lab-theme="mosbat-one"/);
 assert.doesNotMatch(renderLabPage(notOwner,{},'https://photobridge.ir').html,/data-lab-theme="mosbat-one"/);
 assert.equal(mergeLabSite(actual,{}).themeRevision,'mosbat-one-r2140');
});
