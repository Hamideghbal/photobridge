// R2140: dedicated editorial identity for the Mosbat One laboratory only.
// Runtime identity is the registered active domain linked to the lab ID, not the public display name.
// Name fallback is retained only for isolated render callers without a database projection.
export const MOSBAT_DOMAIN_SQL="EXISTS (SELECT 1 FROM equipment_store_domains sd WHERE sd.lab_id=labs.id AND sd.active=true AND sd.released_at IS NULL AND lower(sd.hostname) IN ('onepluslab.ir','www.onepluslab.ir')) AS mosbat_one_domain";
export const isMosbatOneLab=lab=>{
 if(typeof lab?.mosbat_one_domain==='boolean')return lab.mosbat_one_domain;
 const name=String(lab?.name||'').normalize('NFKC').replace(/[يى]/g,'ی').replace(/ك/g,'ک').replace(/[۱١]/g,'1').replace(/[⁨⁩‎‏]/g,'').replace(/[\u200c\u200e\u200f\s]+/g,' ').trim();
 return /^(?:(?:آتلیه(?: عکاسی)?|عکاسی|لابراتوار(?: عکس| چاپ عکس)?) )?مثبت ?(?:یک|1)(?: *(?:[–-] *امیر موسوی|امیر موسوی|\( *امیر موسوی *\)))?$/.test(name);
};
export const MOSBAT_ONE_REV='mosbat-one-r2140';
export const MOSBAT_IMAGES={
  "hero": "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c5/Artisan_de_reliure_02.jpg/960px-Artisan_de_reliure_02.jpg",
  "print": "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a6/Album_Photos-%281%29.jpg/960px-Album_Photos-%281%29.jpg",
  "paper": "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c6/Bookbinding_1.jpg/960px-Bookbinding_1.jpg",
  "gallery": "https://thumb.wikimedia.org/wikipedia/commons/thumb/2/2f/Apprentice_in_bookbinding_02.jpg/960px-Apprentice_in_bookbinding_02.jpg"
};
export const MOSBAT_FIELDS={
 displayName:'مثبت یک',tagline:'آتلیه، لابراتوار و کارگاه صحافی',
 heroTitle:'خاطره را می‌سازیم؛\nنه فقط چاپ می‌کنیم.',
 heroText:'مثبت یک، با بیش از سه دهه تجربه در عکاسی و چاپ، صحافی آلبوم را نیز در کارگاه اختصاصی خود انجام می‌دهد. از نخستین تصویر تا آخرین صفحه، با نگاهی دقیق به جزئیاتی که خاطره‌ها را ماندگار می‌کنند.',
 heroNote:'امیر موسوی | بیش از ۳۰ سال تجربه',stampText:'۳۰+ سال تجربه',
 ribbon1:'آتلیه عکاسی',ribbon2:'لابراتوار چاپ عکس',ribbon3:'صحافی در کارگاه خودمان',
 servicesTitle:'سه تخصص، یک مجموعه',servicesText:'از ثبت تصویر تا چاپ عکس و ساخت آلبوم؛ برای انتخاب جزئیات سفارش و هماهنگی خدمات کنار شما هستیم.',
 printTitle:'چاپ عکس، با نگاه عکاس',printText:'چاپ عکس‌های خانوادگی، پرتره و آثار عکاسان؛ انتخاب ابعاد و جنس کاغذ متناسب با تصویر و کاربرد آن.',
 paperTitle:'صحافی و ساخت آلبوم',paperText:'صحافی در کارگاه مثبت یک انجام می‌شود. از آماده‌سازی صفحات و انتخاب جلد تا مونتاژ و بررسی نهایی، جزئیات ساخت آلبوم اهمیت دارد.',
 paperButton:'آشنایی با کارگاه صحافی',
 proTitle:'همراه عکاسان و آتلیه‌ها',proText:'برای سفارش‌های حرفه‌ای چاپ و آلبوم، عکاسان همکار از پنل اختصاصی فوتوبریج استفاده می‌کنند.',
 galleryTitle:'هنر صحافی، در کارگاه خودمان',galleryText:'آلبوم فقط مجموعه‌ای از عکس‌ها نیست؛ نحوه قرار گرفتن صفحات، ساختار جلد، تمیزی لبه‌ها و کیفیت اتصال بر تجربه ورق زدن آن اثر می‌گذارد. انجام صحافی در خود مجموعه، امکان هماهنگی مستقیم‌تر میان چاپ و ساخت آلبوم را فراهم می‌کند.',
 galleryCaption:'از انتخاب جلد و آماده‌سازی صفحات تا مونتاژ و بررسی نهایی.',galleryButton:'هماهنگی سفارش آلبوم',
 aboutTitle:'سه دهه تجربه، یک نگاه به جزئیات',aboutText:'مثبت یک به مدیریت امیر موسوی، مجموعه‌ای با بیش از ۳۰ سال سابقه در حوزه عکاسی است. آتلیه، لابراتوار چاپ عکس و کارگاه صحافی در کنار هم قرار گرفته‌اند تا عکس‌ها تنها به صورت فایل باقی نمانند. برای انتخاب نوع چاپ، اندازه آلبوم، جنس جلد و هماهنگی سفارش با مجموعه در ارتباط باشید.',
 contactTitle:'درباره سفارش بعدی‌تان گفتگو کنیم',contactText:'برای سفارش چاپ عکس، ساخت و صحافی آلبوم یا هماهنگی عکاسی با مثبت یک تماس بگیرید. مشخصات آلبوم، نوع جلد و زمان تحویل پیش از ثبت نهایی هماهنگ می‌شود.',
 faq1Q:'آیا صحافی آلبوم در خود مثبت یک انجام می‌شود؟',faq1A:'بله؛ صحافی در کارگاه اختصاصی مجموعه انجام می‌شود. برای اطلاع از اندازه‌ها، مدل جلد و جزئیات قابل سفارش با مثبت یک هماهنگ کنید.',
 faq2Q:'چطور برای ساخت آلبوم سفارش بدهم؟',faq2A:'برای هماهنگی نوع آلبوم، اندازه، تعداد صفحات و جلد با مجموعه تماس بگیرید. عکاسان همکار نیز می‌توانند از حساب فوتوبریج خود استفاده کنند.',
 faq3Q:'آیا مشتری عمومی می‌تواند چاپ عکس سفارش دهد؟',faq3A:'در صورت فعال بودن پذیرش آنلاین، مشتری عمومی می‌تواند از مسیر چاپ آزاد سفارش ثبت کند. نیازی به حساب عکاسی نیست.',
 footerText:'مثبت یک | عکاسی، چاپ و صحافی؛ در امتداد خاطره‌ها.',
 metaTitle:'مثبت یک | آتلیه، لابراتوار چاپ عکس و کارگاه صحافی',metaDescription:'مثبت یک به مدیریت امیر موسوی؛ بیش از ۳۰ سال تجربه عکاسی، چاپ عکس و صحافی آلبوم در کارگاه اختصاصی مجموعه.',
 primary:'#aa7946',background:'#f4f0e9',ink:'#28251f',
 sections:['gallery','services','about','steps','guides','faq','contact'],hidden:[]
};
export const MOSBAT_STYLE=String.raw`
body[data-lab-theme="mosbat-one"]{--muted:#6d665c;--line:#d8cfc0}
body[data-lab-theme="mosbat-one"] .site-header{background:#24221e;color:#f4efe5;border:0}
body[data-lab-theme="mosbat-one"] .header-inner{min-height:76px}
body[data-lab-theme="mosbat-one"] .brand-mark{background:#b88a55;color:#24221e;border-radius:2px}
body[data-lab-theme="mosbat-one"] .header-login{border-color:#a88b65;border-radius:2px;color:#f4efe5}
body[data-lab-theme="mosbat-one"] .desktop-nav a:hover{color:#d8af7c}
body[data-lab-theme="mosbat-one"] .mobile-menu nav{color:#28251f}
body[data-lab-theme="mosbat-one"] .site-main{max-width:1440px}
body[data-lab-theme="mosbat-one"] .hero{grid-template-columns:minmax(0,.82fr) minmax(0,1.18fr);min-height:570px;gap:46px;padding:48px 0}
body[data-lab-theme="mosbat-one"] .hero-copy{padding:16px 0 16px 20px}
body[data-lab-theme="mosbat-one"] .hero h1{font-size:clamp(34px,4.4vw,64px);line-height:1.55;font-weight:850}
body[data-lab-theme="mosbat-one"] .hero-visual{padding:0;min-width:0;background:#d1c5b4}
body[data-lab-theme="mosbat-one"] .hero-visual img{height:510px;object-fit:cover;border-radius:0;box-shadow:none}
body[data-lab-theme="mosbat-one"] .visual-stamp{right:0;bottom:0;background:#24221e;color:#e8c99e;border:0;transform:none;font-size:23px;padding:20px 30px;max-width:none;box-shadow:none}
body[data-lab-theme="mosbat-one"] .primary{background:#24221e;color:#fff4e6;border-radius:2px;box-shadow:none}
body[data-lab-theme="mosbat-one"] .secondary{border-radius:2px;border-color:#a58d70}
body[data-lab-theme="mosbat-one"] .hero-note{border-top:1px solid var(--line);padding-top:18px}
body[data-lab-theme="mosbat-one"] .service-ribbon{background:#24221e;color:#f6e5ca;gap:12px;padding:24px 12px;border:0}
body[data-lab-theme="mosbat-one"] .service-ribbon i{background:#c9a270}
body[data-lab-theme="mosbat-one"] .local-intro{padding:32px 0}
body[data-lab-theme="mosbat-one"] .gallery-section{grid-template-columns:minmax(0,1fr) minmax(0,.9fr);background:#e8ded0;margin:40px 0;padding:40px;gap:44px;border:0}
body[data-lab-theme="mosbat-one"] .gallery-section>img{grid-column:1;grid-row:1;height:420px;border-radius:0}
body[data-lab-theme="mosbat-one"] .gallery-section>div{grid-column:2;grid-row:1}
body[data-lab-theme="mosbat-one"] .section-heading h2{font-size:clamp(25px,3vw,42px)}
body[data-lab-theme="mosbat-one"] .service-card{border:0;border-bottom:1px solid #ac977a;border-radius:0;background:#fff9}
body[data-lab-theme="mosbat-one"] .service-card>img{aspect-ratio:1.4}
body[data-lab-theme="mosbat-one"] .pro-illustration{aspect-ratio:1.4;background:#302a22;color:#e8c99e}
body[data-lab-theme="mosbat-one"] .pro-illustration>span{background:#c19864;color:#24221e;box-shadow:none;transform:none;border-radius:0}
body[data-lab-theme="mosbat-one"] .pro-illustration i{border-color:#725a3c}
body[data-lab-theme="mosbat-one"] .about-section{max-width:none;text-align:right;padding:56px 8%;background:#24221e;color:#f4efe5;border:0}
body[data-lab-theme="mosbat-one"] .about-section p,body[data-lab-theme="mosbat-one"] .about-section a{color:#e0d1bb}
body[data-lab-theme="mosbat-one"] .guide-card{border-radius:0}
body[data-lab-theme="mosbat-one"] .site-footer{background:#24221e;color:#f4efe5}
body[data-lab-theme="mosbat-one"] .site-footer p,body[data-lab-theme="mosbat-one"] .site-footer span{color:#dbccb7}
body[data-lab-theme="mosbat-one"] .photo-credits{font-size:11px;color:#dbccb7;line-height:1.9;margin:0;padding:0 0 20px}
body[data-lab-theme="mosbat-one"] .photo-credits a{text-decoration:underline}
@media(max-width:850px){
 body[data-lab-theme="mosbat-one"] .hero{grid-template-columns:1fr;gap:20px;padding:25px 0}
 body[data-lab-theme="mosbat-one"] .hero-copy{padding:0}
 body[data-lab-theme="mosbat-one"] .hero-visual img{height:320px}
 body[data-lab-theme="mosbat-one"] .visual-stamp{font-size:17px;padding:12px 18px}
 body[data-lab-theme="mosbat-one"] .gallery-section{grid-template-columns:1fr;padding:20px;gap:20px}
 body[data-lab-theme="mosbat-one"] .gallery-section>img,body[data-lab-theme="mosbat-one"] .gallery-section>div{grid-column:auto;grid-row:auto}
 body[data-lab-theme="mosbat-one"] .gallery-section>img{height:260px}
 body[data-lab-theme="mosbat-one"] .service-ribbon{flex-wrap:wrap;font-size:11px}
 body[data-lab-theme="mosbat-one"] .about-section{padding:30px 20px}
}
`;

export const MOSBAT_CREDITS='<div class="photo-credits">تصاویر این صفحه برای معرفی عمومی مراحل صحافی و آلبوم هستند و عکس واقعی کارگاه مثبت یک نیستند. منابع: <a href="https://commons.wikimedia.org/wiki/File:Artisan_de_reliure_02.jpg" rel="noreferrer">Oumaima kh</a>، <a href="https://commons.wikimedia.org/wiki/File:Apprentice_in_bookbinding_02.jpg" rel="noreferrer">Bengt Oberger</a>، <a href="https://commons.wikimedia.org/wiki/File:Album_Photos-(1).jpg" rel="noreferrer">Bertrand Labévue</a> (<a href="https://creativecommons.org/licenses/by-sa/4.0/" rel="noreferrer">CC BY-SA 4.0</a>) و <a href="https://commons.wikimedia.org/wiki/File:Bookbinding_1.jpg" rel="noreferrer">Michal Maňas</a> (<a href="https://creativecommons.org/licenses/by/2.5/" rel="noreferrer">CC BY 2.5</a>). برش تصاویر در چیدمان سایت انجام می‌شود.</div>';
