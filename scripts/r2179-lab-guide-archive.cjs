'use strict';
function once(s,a,b){if(s.split(a).length!==2)throw Error('R2179 anchor '+a.slice(0,120));return s.replace(a,()=>b)}
const titles={'lab-cooperation':'عکاسان و همکاری','lab-tariffs':'مالی و تعرفه‌ها','lab-album-settings':'تنظیمات آلبوم',"lab-automation":"دانلود و چاپ خودکار","lab-general":"عمومی و اعلان‌ها","lab-hours":"ساعت کاری","lab-site":"سایت اختصاصی","lab-sms":"پیامک مشتریان","lab-alert":"هشدار ویندوز","lab-send":"اسنپ و ارسال","lab-backup":"پشتیبان اطلاعات برنامه","lab-invites":"دعوت‌نامه عکاس‌ها","lab-lab-invites":"دعوت‌نامه لابراتوارها","lab-requests":"درخواست همکاری","lab-walkin":"مشتری آزاد","lab-walkin-prices":"تعرفه مشتری آزاد","lab-bank":"اطلاعات بانکی","lab-wallet":"کیف پول خدمات","lab-plan":"اشتراک PhotoBridge"};
function safeGuideUrl(value){try{const u=new URL(String(value||'').trim());return u.protocol==='https:'&&!u.username&&!u.password&&u.href.length<=2048?u.href:null}catch{return null}}
function patchServer(s){
 if(s.includes('/* PB2179 video links */'))return s;
 s=once(s,'function cleanVideoGuide(x) {',safeGuideUrl.toString()+'\n/* PB2179 video links */\nfunction cleanVideoGuide(x) {');
 s=once(s,'legacySrc: String(x?.legacySrc', 'externalUrl: safeGuideUrl(x?.externalUrl), legacySrc: String(x?.legacySrc');
 s=once(s,'src: video, poster: poster || null','src: x.externalUrl || video, externalUrl: x.externalUrl, poster: poster || null');
 const a=s.indexOf("if (adminGuideItem && req.method === 'PATCH')"),b=s.indexOf("if (adminGuideItem && req.method === 'DELETE')",a);
 if(a<0||b<=a)throw Error('R2179 admin guide patch boundary');
 let p=s.slice(a,b);
 p=once(p,'const old = cfg.guides[idx], guide = cleanVideoGuide({ ...old,','if (Object.hasOwn(b,"externalUrl") && b.externalUrl && !safeGuideUrl(b.externalUrl)) return sendJson(res,400,{error:"invalid_video_url"});\n        const old = cfg.guides[idx], guide = cleanVideoGuide({ ...old, ...(Object.hasOwn(b,"externalUrl")?{externalUrl:safeGuideUrl(b.externalUrl)}:{}),');
 s=s.slice(0,a)+p+s.slice(b);
 s=once(s,'videoKey: item.key, videoName: item.name, videoContentType: item.contentType, legacySrc: null,','videoKey: item.key, videoName: item.name, videoContentType: item.contentType, legacySrc: null, externalUrl: null,');
 return s;
}
function patchGuide(s,runtime){
 if(s.includes('/* PB2179 lab guides */'))return s;
 s=once(s,'source.src=guide.src;','source.src=pb2391Media(guide.src);');
 s=once(s,'video.poster=guide.poster;','video.poster=pb2391Media(guide.poster);');
 s=once(s,'link.href=guide.src;','link.href=pb2391Media(guide.src);');
 s=once(s,"video.addEventListener('error',showVideoError);","source.addEventListener('error',showVideoError);video.addEventListener('error',showVideoError);");
 s=once(s,"const d=await request('/api/public/video-guides?raw=1',{signal:controller.signal});",`const native=globalThis.window?.pb2392LabGuides;
        let d;
        if(native&&location.pathname.startsWith('/lab/')){
          try{d=await native(controller.signal)}catch{}
        }
        if(!Array.isArray(d?.guides)||d.queued||d.operationId)d=await request('/api/public/video-guides?raw=1',{signal:controller.signal});`);
 s=once(s,"clearTimeout(timeout);publicPending=null;syncGuideAvailability();queueSync();","clearTimeout(timeout);publicPending=null;syncGuideAvailability();if(globalThis.window?.pb2392LabGuides&&location.pathname.startsWith('/lab/'))pb2179MountLabGuides();queueSync();");
 s=once(s,'for(const s of slots){const g=(data.guides||[])','pb95Admin(head,grid,data,refresh);for(const s of slots){const g=(data.guides||[])');
 const slots=Object.entries(titles).map(([kind,title],i)=>'    {key:'+JSON.stringify(kind+'-desktop')+',kind:'+JSON.stringify(kind)+',device:"desktop",title:'+JSON.stringify('آموزش لابراتوار · '+title)+',category:'+JSON.stringify('راهنمای لابراتوار · '+title)+',description:'+JSON.stringify('آموزش '+title+' در پنل لابراتوار')+',sortOrder:'+(1010+i*10)+'}');
 const end=s.indexOf('\n  ];',s.indexOf('const slots=['));if(end<0)throw Error('R2179 slots');
 s=s.slice(0,end)+',\n'+slots.join(',\n')+s.slice(end);
 s=once(s,'function slotFor(kind){return slots.find(s=>s.kind===kind&&s.device===(isMobile()?\'mobile\':\'desktop\'))}', 'function slotFor(kind){return slots.find(s=>s.kind===kind&&s.device===(isMobile()?\'mobile\':\'desktop\'))||slots.find(s=>kind.startsWith("lab-")&&s.kind===kind)}');
 s=once(s,'else if(guide?.src){',"else if(guide?.externalUrl){const link=document.createElement('a');link.href=guide.externalUrl;link.target='_blank';link.rel='noopener noreferrer';link.className='pb2179VideoLink';link.textContent='مشاهده ویدیوی آموزشی';dialog.append(link);}else if(guide?.src){");
 s=once(s,"if(guide.videoKey||guide.videoUrl||guide.legacySrc)return","if(guide.externalUrl)return 'لینک ویدیو ثبت شده است';if(guide.videoKey||guide.videoUrl||guide.legacySrc)return");
 s=once(s,')[slot.kind];const small=',')[slot.kind]||slot.title;const small=');
 s=once(s,"small.textContent=slot.device==='mobile'?'ویدیوی مخصوص موبایل':'ویدیوی مخصوص ویندوز / دسکتاپ';","small.textContent=slot.kind.startsWith('lab-')?'مشترک سایت و برنامه ویندوز':slot.device==='mobile'?'ویدیوی مخصوص موبایل':'ویدیوی مخصوص ویندوز / دسکتاپ';");
 s=once(s,'actions.append(label);card.append(top,status,actions,progress);return card;',"actions.append(label);if(slot.kind.startsWith('lab-'))pb2179LinkEditor(slot,guide,status,actions,refresh);card.append(top,status,actions,progress);return card;");
 s=once(s,"function sync(){if(location.pathname==='/guide')return;","function sync(){if(location.pathname==='/guide')return;pb2179MountLabGuides();");
 const anchor="  window.addEventListener('click',onDelegatedVideoGuideClick,true);";
 return once(s,anchor,anchor+'\n'+runtime+'\n/* PB2179 lab guides */');
}
function patchThird(s){
 if(s.includes('/* PB2179 guide-safe header */'))return s;
 return once(s,"[...row.querySelectorAll('button')].forEach((button,i)=>","/* PB2179 guide-safe header */[...row.querySelectorAll('button[data-index]')].forEach((button,i)=>");
}
function patchUi(s){
 if(s.includes('/* PB2179 compact archive card */'))return s;
 const a=s.indexOf('function pb2153MountArchivePhotos('),b=s.indexOf('function PB2153InlineArchive(',a);if(a<0||b<=a)throw Error('R2179 archive picker boundary');
 let p=s.slice(a,b);
 p=once(p,"function field(label,el){const n=make('label');n.append(make('span',label),el);return n}","function field(label,el){const n=make('label');n.className='pb2179Field';if(label==='تعداد')n.classList.add('pb2179Copies');if(label==='شاسی'||label==='قاب')n.classList.add('pb2179Addon');if(label==='رنگ قاب')n.classList.add('pb2179FrameColor');n.append(make('span',label),el);el.setAttribute('aria-label',label);return n}");
 p=once(p,"const card=make('article',null,'pb2091PhotoCard')","const card=make('article',null,'pb2091PhotoCard pb2179CompactCard')");
 return s.slice(0,a)+p+s.slice(b)+'\n/* PB2179 compact archive card */\n';
}
module.exports={patchServer,patchGuide,patchThird,patchUi,safeGuideUrl};
