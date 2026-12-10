import fs from 'node:fs';
import {brotliCompressSync, constants, gzipSync} from 'node:zlib';

function once(source, before, after) {
    if (source.split(before).length !== 2) throw Error('R2248 anchor ' + before.slice(0, 100));
    return source.replace(before, () => after);
}

export function patchBundle(source) {
    const start = source.indexOf('function Hf({me:t,onLogout:a,testMode:s}){');
    const pending = source.indexOf('/* PB2130 authenticated mobile shell */', start);
    const end = source.indexOf(';const H=!!', pending);
    if (start < 0 || pending < start || end < pending) throw Error('R2248 photographer shell');
    let shell = source.slice(start, pending);
    shell = once(shell, 'const PB1856orders=x.useRef(null);', 'const PB1856orders=x.useRef(null);const [pb2248HomeError,pb2248SetHomeError]=x.useState(false),pb2248Mobile=window.matchMedia("(max-width:820px)").matches&&!window.pbNativeStorage;');
    shell = once(shell, 'De=(P="")=>', 'De=(P="",signal)=>');
    shell = once(shell, 'Me(`/api/customer/home${oe}`).then', 'Me(`/api/customer/home${oe}`,signal?{signal}:undefined).then');
    shell = once(shell, 'if(x.useEffect(()=>{const lab=String(t?.lab?.id||\'\');',
        'const pb2248LoadHome=()=>{pb2248SetHomeError(false);void De("",AbortSignal.timeout(12000)).then(()=>{if(new URLSearchParams(location.search).get("pbLabChooser")!=="1")void pt()},()=>pb2248SetHomeError(true))};\nif(x.useEffect(()=>{const lab=String(t?.lab?.id||\'\');');
    shell = once(shell, ';De(),pt()},[])', ';if(pb2248Mobile)pb2248LoadHome();else{De();pt()}},[])');
    return source.slice(0, start) + shell +
        '/* PB2248 single photographer loader */pb2248Mobile?(pb2248HomeError?e.jsxs("main",{className:"pageMain pb2248HomeError",children:[e.jsx("p",{role:"alert",children:"اطلاعات حساب عکاس دریافت نشد."}),e.jsx("button",{type:"button",className:"secondary",onClick:pb2248LoadHome,children:"دریافت دوبارهٔ حساب"})]}):e.jsx("main",{className:"pb2248HomePending","aria-busy":"true"})):e.jsx("main",{className:"pageMain",children:"در حال بارگذاری…"})' + source.slice(end);
}

export function navigateLab(w, destination) {
    if (w === w.top && w.matchMedia('(max-width:820px)').matches && !w.pbNativeStorage &&
        typeof w.pb2092AccountNavigate === 'function') {
        if (!w.pb2092AccountNavigate(destination)) throw Error('photographer_handoff_unavailable');
        return;
    }
    w.location.replace(destination);
}

function pb2253LabFeedback(button,active){
 if(!active){
  document.getElementById('pb2253LabFeedback')?.remove();
  if(button.dataset.pb2253Label){button.textContent=button.dataset.pb2253Label;delete button.dataset.pb2253Label}
  button.removeAttribute('aria-busy');return;
 }
 button.dataset.pb2253Label=button.textContent;button.textContent='در حال ورود…';button.setAttribute('aria-busy','true');
 // A persistent Print iframe has its own content surface; keep the parent account header and dock.
 if(window!==window.top){
  const cover=document.createElement('div');cover.id='pb2253LabFeedback';cover.setAttribute('role','status');cover.setAttribute('aria-live','polite');
  cover.innerHTML='<i aria-hidden="true"></i><span>در حال ورود به لابراتوار…</span>';
  document.body.append(cover);
 }
}
export function patchChooser(source) {
    source = once(source, '  async function handleClick(e){',
        '  const mobileEntry=()=>matchMedia("(max-width:820px)").matches&&!window.pbNativeStorage;\n' +
        navigateLab.toString() + '\n' + pb2253LabFeedback.toString() + '\n  async function handleClick(e){\n    if(mobileEntry()&&e.target.closest(\".pbR99LabInfo\")){const button=e.target.closest(\".pbR99LabCard\")?.querySelector(\"[data-select]\");if(button){e.preventDefault();if(!button.disabled)button.click();return}}');
    source = once(source, "sel.disabled=true;try{try{sessionStorage.setItem('photobridge:r100f37:lab-enter-pending'",
        "sel.disabled=true;if(mobileEntry()){document.documentElement.classList.add('pb2248LabSubmitting');pb2253LabFeedback(sel,true)}try{try{sessionStorage.setItem('photobridge:r100f37:lab-enter-pending'");
    source = once(source, "u.searchParams.set('pbEntryDone','lab');location.replace(u.pathname+'?'+u.searchParams.toString())",
        "u.searchParams.set('pbEntryDone','lab');navigateLab(window,u.pathname+'?'+u.searchParams.toString())");
    source = once(source, "classList.remove('pbR100F37LabEnterBoot');pb2035Selecting=false",
        "classList.remove('pbR100F37LabEnterBoot','pb2248LabSubmitting');pb2253LabFeedback(sel,false);pb2035Selecting=false");
    source = once(source, '    if(force&&!refresh){\n      ensureRoot();\n      try{const c=',
        '    if(force&&!refresh){\n      if(mobileEntry()&&!currentData)document.documentElement.classList.add("pb2248LabLoading");\n      ensureRoot();\n      if(!mobileEntry())try{const c=');
    source = once(source, '    const board=root.querySelector(\'.pbR99LabBoard\');\n    const connectedMarkup=',
        '    root.setAttribute("data-pb2248-ready", "");\n    const board=root.querySelector(\'.pbR99LabBoard\');\n    const connectedMarkup=');
    source = once(source, 'function paintError(text){const root=ensureRoot();',
        'function paintError(text){const root=ensureRoot();root.setAttribute("data-pb2248-ready", "");');
    return once(source, '}finally{running=false;if(refreshQueued)',
        '}finally{document.documentElement.classList.remove("pb2248LabLoading");running=false;if(refreshQueued)');
}

export function patchPicker(source) {
    source = once(source, "const dismiss=()=>{if(chooser){chooser.remove();chooser=null}};",
        "const pb2248PhotoEntry=currentPortal()==='photographer'||normalize(location.pathname)==='/';\n if(pb2248PhotoEntry)document.documentElement.dataset.pb2248PhotoEntry='';\n const dismiss=()=>{if(chooser){chooser.remove();chooser=null}};");
    source = once(source, 'const pending=Boolean(probes?.pending),failed=probes?.uncertain||uncertain;',
        'const pending=Boolean(probes?.pending),failed=probes?.uncertain||uncertain;dialog.toggleAttribute("data-pb2248-wait",pb2248PhotoEntry&&pending&&!accounts.length);');
    source = once(source, "notice.textContent=pending?'در حال بررسی حساب‌های فعال…':message||",
        "notice.textContent=pending?(pb2248PhotoEntry?'':'در حال بررسی حساب‌های فعال…'):message||");
    return once(source, 'const valid=selectedAccount(accounts,selected);/* PB2111 selected account probe:',
        "if(selected==='photographer'){document.documentElement.dataset.pb2248PhotoEntry='';chooser?.setAttribute('data-pb2248-wait','');}\n       const valid=selectedAccount(accounts,selected);/* PB2111 selected account probe:");
}

const active = 'html:not(:has(#pb2253LabFeedback)):not([data-pb2099-panel]):not(:has(#pb2087AccountPicker[open]:not([data-pb2248-wait]))):is(.pb1721MobileEntryPending,.pb2248LabLoading,.pb2248LabSubmitting,.pbR100F14LabChooserBoot,:has(#root .pb2248HomePending):not(:has(#pbR99LabChooser[data-pb2248-ready])),.pbR100F37LabEnterBoot:has(#root:empty,#root > .center:only-child),.pb2087AccountPending[data-pb2248-photo-entry])';
const css = `@media(max-width:820px){
${active} body::after{content:none!important}
${active} body > :not(#pbR1361MobileSplash){opacity:0!important;visibility:hidden!important;pointer-events:none!important}
${active} #pbR1361MobileSplash{display:flex!important;visibility:visible!important;opacity:1!important;transition:none!important;pointer-events:auto!important;z-index:2147483647}
html #pb2087AccountPicker[open][data-pb2248-wait]{display:none!important}
.pb2248HomeError{padding:32px 16px;text-align:center}
.pbR99LabCard:has([data-select]) .pbR99LabInfo{cursor:pointer}
html body>#pb2253LabFeedback{position:fixed!important;inset:90px 0 0!important;z-index:2147483646!important;display:flex!important;visibility:visible!important;opacity:1!important;pointer-events:auto!important;align-items:center;justify-content:center;flex-direction:column;gap:14px;background:#fff;color:#24416b;font:700 14px Vazirmatn,Tahoma,sans-serif}
#pb2253LabFeedback>i{width:30px;height:30px;border:3px solid #dce6fb;border-top-color:#315efb;border-radius:50%;animation:pb2253LabSpin .7s linear infinite}
@keyframes pb2253LabSpin{to{transform:rotate(360deg)}}
@media(prefers-reduced-motion:reduce){#pb2253LabFeedback>i{animation:none}}
}`;

function write(file, source) {
    const data = Buffer.from(source);
    fs.writeFileSync(file, data);
    if (fs.existsSync(file + '.br')) fs.writeFileSync(file + '.br', brotliCompressSync(data, {params:{[constants.BROTLI_PARAM_QUALITY]:5}}));
    if (fs.existsSync(file + '.gz')) fs.writeFileSync(file + '.gz', gzipSync(data));
}

const root = 'dist/web/';
const bundle = 'assets/index-UIRefine-v655-r84.js';
const chooser = 'photobridge-v904r99-lab-chooser.js';
const entry = 'photobridge-r100f5-entry-routing.js';
const boundEntryRead = source => once(source,
    "fetch('/api/customer/entry-context',{credentials:'include',cache:'no-store',headers:{'x-photobridge-portal':'photographer'}})",
    "fetch('/api/customer/entry-context',{credentials:'include',cache:'no-store',headers:{'x-photobridge-portal':'photographer'},signal:AbortSignal.timeout(10000)})");
for (const [file, patch] of [[bundle, patchBundle], [chooser, patchChooser], [entry, boundEntryRead]]) {
    write(root + file, patch(fs.readFileSync(root + file, 'utf8')));
}
const index = root + 'index.html';
let html = fs.readFileSync(index, 'utf8');
const picker = /(<script id="pb1493MobileSessionResume">)([\s\S]*?)(<\/script>)/g;
if ([...html.matchAll(picker)].length !== 1) throw Error('R2248 mobile account picker');
html = html.replace(picker, (_, start, script, end) => start + patchPicker(script) + end);
html = html.replace(/(<script id="pb1836StartupPrefetch">)([\s\S]*?)(<\/script>)/, (_, start, script, end) => start + boundEntryRead(script) + end);
html = html.replace('</head>', '<style id="pb2248PhotographerLaunch">' + css + '</style></head>');
html = html.replace(/(?:index-UIRefine-v655-r84|photobridge-v904r99-lab-chooser|photobridge-r100f5-entry-routing)\.js\?[^"'<>\s]+/g, url => url + '&photographerEntry=r2248');
write(index, html);
