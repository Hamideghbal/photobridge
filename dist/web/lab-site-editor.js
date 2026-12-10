(()=>{'use strict';
const equipment=document.body.dataset.siteKind==='equipment';
const $=s=>document.querySelector(s),frame=$('#preview'),sections={services:'خدمات',steps:'مراحل سفارش',gallery:'تصویر و ایده',guides:'راهنماها',faq:'پرسش‌های متداول',about:'دربارهٔ لابراتوار',contact:'ارتباط'},imageNames={hero:'تصویر اصلی',print:'تصویر کارت چاپ',paper:'تصویر کارت کاغذ',gallery:'تصویر بخش ایده‌ها'};
let defaultImages={hero:'/lab-site/print-studio.webp',print:'/lab-site/print-detail.webp',paper:'/lab-site/print-studio.webp',gallery:'/lab-site/print-wall.webp',logo:''};
const errors={forbidden:'دسترسی مدیر لابراتوار لازم است. از پنل لابراتوار وارد شوید.',invalid_origin:'نشانی صفحه معتبر نیست.',site_revision_conflict:'نسخهٔ سایت در پنجرهٔ دیگری تغییر کرده است. تغییرات شما نگه داشته شد؛ پیش از ذخیره، نسخهٔ تازه را بازخوانی و مقایسه کنید.',invalid_site_collection:'اطلاعات کارت‌ها یا پرسش‌ها معتبر نیست؛ هر کارت حداکثر ۵ تصویر دارد.',invalid_site_social_links:'لینک‌های فوتر معتبر نیستند؛ عنوان و آدرس کامل https:// را بررسی کنید.',invalid_site_layout:'جای انتخاب‌شده معتبر نیست؛ صفحه را بازخوانی کنید.',invalid_site_text_style:'فونت، رنگ یا اندازهٔ متن انتخاب‌شده معتبر نیست.',site_images_too_large:'مجموع تصاویر کارت‌ها زیاد است؛ عکس‌ها را کوچک‌تر کنید.',invalid_site_text:'یکی از نوشته‌ها بیش از اندازه طولانی یا نامعتبر است.',site_title_required:'نام سایت و عنوان اصلی نمی‌توانند خالی باشند.',invalid_site_phone:'شمارهٔ تماس معتبر وارد کنید.',invalid_site_image:'عکس معتبر JPEG، PNG یا WebP انتخاب کنید.',site_image_too_large:'حجم تصویر زیاد است؛ تصویر کوچک‌تری انتخاب کنید.'};
if(!equipment){
 document.body.classList.add('lab-visual-editor');
 imageNames.logo='لوگوی لابراتوار';
 const settings=$('#siteSettings'),toggle=$('#toggleSiteSettings');
 toggle.hidden=false;
 settings.hidden=true;
 $('#stage').prepend(settings);
 toggle.onclick=()=>{
  settings.hidden=!settings.hidden;
  toggle.setAttribute('aria-expanded',String(!settings.hidden));
  window.PBSiteTextEditor?.dismiss();
 };
 document.addEventListener('keydown',event=>{
  if(event.key==='Escape'&&!settings.hidden){toggle.click();toggle.focus();}
 });
}
if(equipment)errors.forbidden='دسترسی مدیر فروشگاه لازم است. از پنل فروشگاه وارد شوید.';
let state,config,snapshot,changes=0,dirty=false,saving=false,imageKey='',previewReady=false;
const labScope=equipment?null:window.PBLabSiteScope?.read();
const clone=x=>JSON.parse(JSON.stringify(x));
const notice=s=>{$('#notice').textContent=s;};
async function api(options){
 if(!equipment&&!window.PBLabSiteScope)throw Error('اطلاعات حساب ویرایشگر بارگذاری نشد؛ صفحه را دوباره باز کنید.');
 const scopeHeaders=equipment?{}:window.PBLabSiteScope.headers(labScope);
 const expected=equipment?null:labScope?.labId||state?.lab?.id;
 const res=await fetch(equipment?'/api/rental/site':'/api/lab/site',{credentials:'same-origin',cache:'no-store',...options,headers:{'content-type':'application/json',...scopeHeaders,...(expected?{'x-photobridge-site-lab-id':expected}:{})}}),body=await res.json();
 if(!res.ok)throw new Error(body.error==='site_lab_scope_changed'?'حساب لابراتوار عوض شده است؛ برای جلوگیری از ویرایش حساب دیگر، دوباره از پنل درست وارد شوید.':errors[body.error]||'دریافت یا ذخیرهٔ سایت انجام نشد. دوباره تلاش کنید.');
 if(!equipment&&expected&&body.lab&&String(body.lab.id)!==String(expected))throw Error('شناسهٔ لابراتوار با حساب انتخاب‌شده مطابقت ندارد.');
 return body;
}
function loadSitePreview(){
 previewReady=false;frame.hidden=true;
 if(equipment){frame.src=frame.dataset.previewSrc||'/rental/site-preview';return}
 if(labScope){window.PBLabSiteScope.post('/lab/site-preview',labScope,frame.name);return}
 frame.src='/lab/site-preview?v=r2143&revision='+encodeURIComponent(state.revision);
}
function renderLabSeoHealth(){
 if(equipment||!state?.lab||!config)return;
 const list=$('#labSeoHealth'),links=$('#labSeoLinks');if(!list||!links)return;
 const lab=state.lab,domains=(state.domains||[]).filter(d=>d.active);
 const customImage=Object.values(config.images||{}).some(src=>typeof src==='string'&&src.startsWith('data:image/'));
 const checks=[
 ['دامنهٔ فعال',domains.length>0],
 ['نام و شهر لابراتوار',Boolean(config.displayName?.trim()&&lab.city?.trim())],
 ['نشانی عمومی',Boolean(config.address?.trim()||lab.location_address?.trim())],
 ['شماره تماس عمومی',Boolean(config.phone?.trim()||lab.public_landlines?.length)],
 ['ساعت پاسخ‌گویی',Boolean(config.hours?.trim())],
 ['توضیح اختصاصی صفحه اصلی',Boolean(config.metaDescription?.trim())],
 ['تصویر بارگذاری‌شده توسط لابراتوار',customImage],
 ['کد HTML تأیید مالکیت (نه تأیید نهایی گوگل)',/^[A-Za-z0-9_-]{1,160}$/.test(config.googleSiteVerification||'')]
 ];
 list.replaceChildren();const summary=document.createElement('p');summary.textContent=checks.filter(x=>x[1]).length+' از '+checks.length+' مورد تکمیل شده';list.append(summary);
 for(const [label,ok] of checks){const item=document.createElement('p');item.textContent=(ok?'✓ تکمیل: ':'○ نیاز به تکمیل: ')+label;list.append(item);}
 links.replaceChildren();
 for(const d of domains){const host=String(d.hostname||'');if(!/^[a-z0-9.-]+$/i.test(host))continue;const base='https://'+host;
 const heading=document.createElement('p');heading.textContent=host;links.append(heading);
 for(const [label,url] of [['نقشه سایت',base+'/sitemap.xml'],['robots.txt',base+'/robots.txt'],['بررسی سرعت با PageSpeed Insights','https://pagespeed.web.dev/analysis?url='+encodeURIComponent(base+'/')],['گزارش عملکرد گوگل','https://search.google.com/search-console']]){const a=document.createElement('a');a.textContent=label;a.href=url;a.target='_blank';a.rel='noopener noreferrer';const row=document.createElement('p');row.append(a);links.append(row);}
 }
}
function mark(){renderLabSeoHealth();if(!previewReady)return;changes++;dirty=true;$('#saveState').textContent='تغییرات ذخیره‌نشده';$('#save').disabled=saving;$('#undo').disabled=saving;}
function theme(){const doc=frame.contentDocument;if(!doc)return;const root=doc.documentElement;for(const key of ['primary','background','ink'])root.style.setProperty(key==='background'?'--page-bg':'--'+key,config[key]);root.style.setProperty('--site-font',config.font);root.style.setProperty('--site-size',config.fontSize+'px');root.style.setProperty('--site-scale',String(config.fontSize/15));}
function renderEquipmentSocialPreview(){
 if(!equipment||!config||!frame.contentDocument)return;
 const doc=frame.contentDocument,holder=doc.getElementById('equipmentSocialLinks');if(!holder)return;
 holder.replaceChildren();const items=(config.socialLinks||[]).filter(x=>x.enabled&&/^https?:\/\//i.test(x.url||''));
 if(!items.length)return;const nav=doc.createElement('nav');nav.className='equipment-social-links';nav.setAttribute('aria-label','شبکه‌های اجتماعی و پیوندهای فروشگاه');
 for(const link of items){const a=doc.createElement('a');a.href=link.url;a.target='_blank';a.rel='noopener noreferrer';a.setAttribute('aria-label',link.label);const name=link.label.toLowerCase(),icon=doc.createElement('span');icon.setAttribute('aria-hidden','true');icon.textContent=/whatsapp|واتساپ/.test(name)?'✆':/instagram|اینستاگرام/.test(name)?'◎':/telegram|تلگرام/.test(name)?'➤':'↗';a.append(icon,doc.createTextNode(link.label));nav.append(a);}holder.append(nav);
}
function renderEquipmentSocialControls(){
 if(!equipment||!config)return;
 if(!Array.isArray(config.socialLinks))config.socialLinks=[];
 let panel=document.getElementById('equipmentSocialPanel');
 if(!panel){panel=document.createElement('details');panel.id='equipmentSocialPanel';panel.innerHTML='<summary>لینک‌های فوتر و شبکه‌های اجتماعی</summary><p>برای هر لینک، عنوان و نشانی اینترنتی را وارد کنید. فقط لینک‌های فعال در فوتر دیده می‌شوند.</p><div id="equipmentSocialRows"></div><button type="button" id="equipmentAddSocial">+ افزودن لینک</button>';const contact=document.querySelector('.editor-panel [data-config="phone"]')?.closest('details');if(contact)contact.before(panel);else document.querySelector('.editor-panel')?.append(panel);
 panel.querySelector('#equipmentAddSocial').onclick=()=>{if(config.socialLinks.length>=8){notice('حداکثر ۸ لینک قابل ثبت است.');return;}const used=new Set(config.socialLinks.map(x=>x.label));const label=['واتساپ','اینستاگرام','تلگرام','وب‌سایت'].find(x=>!used.has(x))||'لینک جدید';config.socialLinks.push({id:crypto.randomUUID(),label,url:'',enabled:false});renderEquipmentSocialControls();mark();};}
 const host=panel.querySelector('#equipmentSocialRows');host.replaceChildren();
 for(const [index,link] of config.socialLinks.entries()){
  const row=document.createElement('div');row.style.cssText='display:grid;gap:7px;padding:10px 0;border-bottom:1px solid #e4e7ee';
  const toggle=document.createElement('label'),check=document.createElement('input');check.type='checkbox';check.checked=link.enabled;toggle.append(check,document.createTextNode(' نمایش در فوتر'));check.onchange=()=>{link.enabled=check.checked;renderEquipmentSocialPreview();mark();};
  const title=document.createElement('input');title.placeholder='عنوان (مثل واتساپ یا آپارات)';title.maxLength=45;title.value=link.label;title.setAttribute('aria-label','عنوان لینک '+(index+1));title.oninput=()=>{link.label=title.value;renderEquipmentSocialPreview();mark();};
  const url=document.createElement('input');url.type='url';url.dir='ltr';url.placeholder='https://...';url.maxLength=1500;url.value=link.url;url.setAttribute('aria-label','نشانی لینک '+(index+1));url.oninput=()=>{link.url=url.value;renderEquipmentSocialPreview();mark();};
  const del=document.createElement('button');del.type='button';del.textContent='حذف لینک';del.onclick=()=>{config.socialLinks.splice(index,1);renderEquipmentSocialControls();renderEquipmentSocialPreview();mark();};
  row.append(toggle,title,url,del);host.append(row);
 }
 panel.querySelector('#equipmentAddSocial').disabled=config.socialLinks.length>=8;
}
function syncLocalName(doc){
 const name=doc.querySelector('[data-local-name]');
 if(name)name.textContent=config.displayName;
}
function apply(){if(!config||!previewReady)return;const doc=frame.contentDocument;if(equipment)window.PBEquipmentCollections?.render(doc,config,{mark,chooseImage});for(const el of doc.querySelectorAll('[data-site-field]')){const key=el.dataset.siteField;if(doc.activeElement!==el&&typeof config[key]==='string')el.textContent=config[key];}for(const el of doc.querySelectorAll('[data-site-image]')){const src=config.images[el.dataset.siteImage];const image=el.matches('img')?el:el.querySelector('img');if(src&&image?.getAttribute('src')!==src)image?.setAttribute('src',src);else if(!equipment&&el.dataset.siteImage==='logo'&&!src)image?.removeAttribute('src');}for(const key of equipment?[]:config.sections){const el=doc.querySelector('[data-site-section="'+key+'"]');if(el){el.hidden=config.hidden.includes(key);doc.querySelector('main').append(el);}}syncLocalName(doc);theme();renderEquipmentSocialPreview();window.PBSiteTextEditor?.install(doc,config,mark);window.PBSiteLayoutEditor?.install(doc,config,mark);}
function renderSections(){const root=$('#sections');root.replaceChildren();if(equipment){for(const [path,label]of [['/','خانه'],['/equipment','خدمات تجهیزات'],['/guides','راهنمای تجهیزات'],['/order-guide','راهنمای سفارش'],['/faq','پرسش‌های متداول'],['/reviews','نظر کاربران'],['/about','دربارهٔ فروشگاه'],['/contact','ارتباط']]){const button=document.createElement('button');button.type='button';button.className='jump';button.textContent=label;button.onclick=()=>{previewReady=false;frame.src='/rental/site-preview?page='+encodeURIComponent(path);};root.append(button);}return;}config.sections.forEach((key,index)=>{const row=document.createElement('div');row.className='section-control';const top=document.createElement('div'),label=document.createElement('label'),check=document.createElement('input');check.type='checkbox';check.checked=!config.hidden.includes(key);check.onchange=()=>{config.hidden=config.hidden.filter(k=>k!==key);if(!check.checked)config.hidden.push(key);apply();mark();};label.append(check,document.createTextNode(sections[key]));top.append(label);for(const [text,offset]of [['↑',-1],['↓',1]]){const button=document.createElement('button');button.textContent=text;button.setAttribute('aria-label',(offset<0?'بالا بردن ':'پایین بردن ')+sections[key]);button.disabled=index+offset<0||index+offset>=config.sections.length;button.onclick=()=>{[config.sections[index],config.sections[index+offset]]=[config.sections[index+offset],config.sections[index]];renderSections();apply();mark();};top.append(button);}const jump=document.createElement('button');jump.className='jump';jump.textContent='رفتن به بخش';jump.onclick=()=>{if(config.hidden.includes(key))notice('این بخش پنهان است؛ برای ویرایش ابتدا آن را فعال کنید.');else frame.contentDocument.querySelector('[data-site-section="'+key+'"]')?.scrollIntoView({behavior:'smooth',block:'start'});};row.append(top,jump);root.append(row);});}
function syncControls(){for(const [id,key]of [['primaryColor','primary'],['backgroundColor','background'],['inkColor','ink'],['font','font'],['fontSize','fontSize']])$('#'+id).value=config[key];document.querySelectorAll('[data-config]').forEach(el=>el.value=config[el.dataset.config]||'');renderSections();renderEquipmentSocialControls();renderLabSeoHealth();}
function makeEditable(){if(!config||!frame.contentDocument)return;const doc=frame.contentDocument;if(doc.URL==='about:blank')return;if(!equipment&&doc.body?.dataset.siteLabId!==String(state.lab.id)){previewReady=false;frame.hidden=true;$('#save').disabled=true;$('#saveState').textContent='پیش‌نمایش حساب نادرست است';notice('شناسهٔ پیش‌نمایش با حساب انتخاب‌شده یکسان نیست؛ ویرایش متوقف شد.');return;}previewReady=true;frame.hidden=false;if($('#saveState').textContent==='در حال دریافت پیش‌نمایش…')$('#saveState').textContent='روی متن یا عکس کلیک کنید';let style=doc.getElementById('site-edit-outlines');if(!style){style=doc.createElement('style');style.id='site-edit-outlines';style.textContent='[data-site-field]{cursor:text;outline:1px dashed transparent;outline-offset:4px;min-width:12px}[data-site-field]:hover,[data-site-field]:focus{outline-color:#315efb;background:#315efb08;border-radius:3px}[data-site-image]{cursor:pointer;outline:2px dashed transparent;outline-offset:-5px}[data-site-image]:hover,[data-site-image]:focus{outline-color:#315efb}.contact-details>div:has(.empty-field:empty){display:block}.empty-field:empty{display:block!important;min-height:25px}.empty-field:empty:before{content:attr(data-placeholder);color:#97a2b5;font-size:12px}[hidden]{display:none!important}';doc.head.append(style);}for(const el of doc.querySelectorAll('[data-site-field]')){el.contentEditable='plaintext-only';el.spellcheck=false;el.title='کلیک کنید و متن را تغییر دهید';el.oninput=()=>{config[el.dataset.siteField]=el.textContent;for(const other of doc.querySelectorAll('[data-site-field="'+el.dataset.siteField+'"]'))if(other!==el)other.textContent=el.textContent;const input=document.querySelector('[data-config="'+el.dataset.siteField+'"]');if(input)input.value=el.textContent;if(el.dataset.siteField==='displayName')syncLocalName(doc);mark();};el.onpaste=e=>{e.preventDefault();doc.execCommand('insertText',false,e.clipboardData.getData('text/plain'));};}for(const el of doc.querySelectorAll('[data-site-image]')){el.tabIndex=0;el.setAttribute('role','button');el.setAttribute('aria-label','تغییر '+imageNames[el.dataset.siteImage]);el.onclick=()=>chooseImage(el.dataset.siteImage);el.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();chooseImage(el.dataset.siteImage);}};}doc.addEventListener('click',e=>{const link=e.target.closest('a');if(link)e.preventDefault();});apply();}
function chooseImage(key){imageKey=key;$('#imageInput').multiple=typeof key==='object'&&key.index===undefined;$('#imageInput').click();}
$('#imageInput').onchange=async e=>{const files=[...e.target.files],target=imageKey;e.target.value='';if(!files.length)return;const card=typeof target==='object'?config.serviceCards.find(x=>x.id===target.cardId):null;if(typeof target==='object'&&!card)return;if(card&&target.index===undefined&&card.images.length+files.length>5){notice('هر کارت حداکثر ۵ تصویر می‌تواند داشته باشد.');return;}try{const images=[];for(const file of files){if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>12000000)throw Error('یک تصویر JPEG، PNG یا WebP با حجم کمتر از ۱۲ مگابایت انتخاب کنید.');const url=URL.createObjectURL(file);try{const image=new Image();image.src=url;await image.decode();const scale=Math.min(1,1400/Math.max(image.naturalWidth,image.naturalHeight)),canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(image.naturalWidth*scale));canvas.height=Math.max(1,Math.round(image.naturalHeight*scale));canvas.getContext('2d').drawImage(image,0,0,canvas.width,canvas.height);let data=canvas.toDataURL('image/webp',.8);if(data.length>500000)data=canvas.toDataURL('image/webp',.6);if(data.length>580000)throw Error('تصویر جزئیات زیادی دارد؛ تصویر کوچک‌تری انتخاب کنید.');images.push(data);}finally{URL.revokeObjectURL(url);}}if(card){if(target.index===undefined)card.images.push(...images);else card.images[target.index]=images[0];}else config.images[target]=images[0];apply();mark();notice('تصویر در پیش‌نمایش تغییر کرد؛ برای نمایش عمومی، ذخیره و انتشار را بزنید.');}catch(e){notice(e.message||'تصویر باز نشد. عکس دیگری انتخاب کنید.');}};
for(const [id,key]of [['primaryColor','primary'],['backgroundColor','background'],['inkColor','ink'],['font','font'],['fontSize','fontSize']])$('#'+id).oninput=e=>{if(!config)return;config[key]=key==='fontSize'?Number(e.target.value):e.target.value;theme();mark();};
document.querySelectorAll('[data-config]').forEach(el=>el.oninput=()=>{config[el.dataset.config]=el.value;apply();mark();});
$('#save').onclick=async()=>{if(!dirty||saving||!previewReady)return;saving=true;$('#save').disabled=true;$('#undo').disabled=true;$('#save').textContent='در حال ذخیره…';notice('');const submitted=changes;try{const result=await api({method:'PUT',body:JSON.stringify({config,revision:state.revision})});state.revision=result.revision;snapshot=clone(result.config);if(changes!==submitted){notice('نسخهٔ ارسالی منتشر شد. تغییرات تازه هنوز ذخیره نشده‌اند.');return;}config=result.config;dirty=false;$('#saveState').textContent='ذخیره شد و روی سایت اعمال شد';syncControls();apply();notice('تغییرات صفحهٔ اصلی ذخیره شد. سایت عمومی در بازدید بعدی نسخهٔ تازه را نمایش می‌دهد.');}catch(e){notice(e.message);}finally{saving=false;$('#save').disabled=!dirty;$('#undo').disabled=!dirty;$('#save').textContent='ذخیره و انتشار';}};
$('#undo').onclick=()=>{if(dirty&&!confirm('تغییرات ذخیره‌نشده کنار گذاشته شوند؟'))return;config=clone(snapshot);dirty=false;syncControls();apply();$('#save').disabled=true;$('#undo').disabled=true;$('#saveState').textContent='نسخهٔ ذخیره‌شده';notice('');};
function viewport(mobile){const stage=$('#stage');frame.style.width=equipment?(mobile?390:Math.max(760,stage.clientWidth-40))+'px':mobile?'min(390px, 100%)':'100%';window.PBSiteTextEditor?.dismiss();$('#mobile').classList.toggle('active',mobile);$('#desktop').classList.toggle('active',!mobile);$('#mobile').setAttribute('aria-pressed',String(mobile));$('#desktop').setAttribute('aria-pressed',String(!mobile));}
$('#mobile').onclick=()=>viewport(true);$('#desktop').onclick=()=>viewport(false);addEventListener('resize',()=>viewport($('#mobile').classList.contains('active')));
frame.addEventListener('load',makeEditable);addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue='';}});
(async()=>{try{state=await api();if(state.defaultImages)defaultImages=state.defaultImages;if(equipment){imageNames.logo='لوگوی فروشگاه';const sectionDetails=$('#sections').closest('details');sectionDetails.querySelector('summary').textContent='صفحات سایت';sectionDetails.querySelector('p').textContent='هر صفحه را جداگانه باز کنید و نوشته‌ها و عکس‌های همان صفحه را تغییر دهید.';sections.about='دربارهٔ فروشگاه';imageNames.print='تصویر تجهیزات';imageNames.paper='تصویر کیت پروژه';errors.forbidden='دسترسی مدیر فروشگاه لازم است.';}config=state.config;snapshot=clone(config);$('#labName').textContent=(state.shop||state.lab).name;if(!equipment){const active=state.domains.filter(d=>d.active).map(d=>d.hostname);$('#labName').textContent+=' · '+(active.length?active.join('، '):'بدون دامنهٔ فعال');}const domains=$('#domains');if(!state.domains.length)domains.textContent='دامنه‌ای متصل نیست. طراحی و ذخیرهٔ سایت قبل از اتصال دامنه هم ممکن است.';for(const d of state.domains){const link=document.createElement('a');link.href='https://'+d.hostname;link.target='_blank';link.rel='noopener noreferrer';link.textContent=d.hostname+(d.active?' · مشاهدهٔ سایت':' · اتصال تکمیل نشده');domains.append(link);}for(const [key,label]of Object.entries(imageNames)){const row=document.createElement('div');row.className='image-control';const name=document.createElement('span');name.textContent=label;const button=document.createElement('button');button.textContent='تغییر عکس';button.onclick=()=>chooseImage(key);const reset=document.createElement('button');reset.textContent=key==='logo'&&!equipment?'لوگوی پیش‌فرض':'عکس اولیه';reset.onclick=()=>{config.images[key]=defaultImages[key];apply();mark();};row.append(name,button,reset);$('#imageControls').append(row);}syncControls();$('#saveState').textContent='در حال دریافت پیش‌نمایش…';loadSitePreview();viewport(innerWidth<760);}catch(e){notice(e.message);$('#saveState').textContent='دریافت انجام نشد';}})();
})();
