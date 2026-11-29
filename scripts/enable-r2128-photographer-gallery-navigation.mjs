import fs from 'node:fs';
import zlib from 'node:zlib';

function replaceOnce(source, before, after) {
    if (source.split(before).length !== 2) throw Error('R2128 missing or repeated anchor ' + before.slice(0, 100));
    return source.replace(before, () => after);
}

function createGalleryReader(request, showGallery, showError) {
    let pending;
    const cancel = () => {
        const previous = pending;
        pending = undefined;
        previous?.controller.abort();
    };
    const refresh = (afterWrite = false) => {
        if (pending && !afterWrite) return pending.promise;
        cancel();
        const controller = new AbortController();
        const read = { controller };
        pending = read;
        const timer = setTimeout(() => controller.abort(), 12000);
        read.promise = (async () => {
            try {
                const data = await request('/api/customer/client-galleries', { signal: controller.signal });
                if (controller.signal.aborted || !Array.isArray(data?.galleries)) {
                    throw Error('gallery_list_unavailable');
                }
                if (pending === read) showGallery(data);
            } catch {
                if (pending === read) showError();
            } finally {
                clearTimeout(timer);
                if (pending === read) pending = undefined;
            }
        })();
        return read.promise;
    };
    return { refresh, cancel };
}

export function patchGallery(source) {
    if (source.includes('/* PB2128 single Gallery list read */')) return source;
    source = replaceOnce(source, 'async function Me(t,a={}){', createGalleryReader.toString() + '\nasync function Me(t,a={}){');
    source = replaceOnce(source,
        ',[h,S]=x.useState(f),y=async()=>a(await Me("/api/customer/client-galleries")),I=',
        `,[h,S]=x.useState(f);
        /* PB2128 single Gallery list read */
        const galleryReader=x.useRef(null);
        galleryReader.current??=createGalleryReader(Me,a,()=>a(previous=>previous&&!previous.error?previous:{error:true}));
        const y=galleryReader.current.refresh,I=`);
    source = replaceOnce(source,
        'y().catch(()=>a({error:!0,galleries:[],printSizes:[],billing:{enabled:!1,fee:0,maxPhotos:0,balance:0,lifetimeDays:30,postCompletionDays:7}}))',
        'y()');
    source = replaceOnce(source,
        'r(""),l(null)})},[]);x.useEffect(()=>{let active=true;const pb1336GalleryRefresh=()=>{if(active&&document.visibilityState!=="hidden")y().catch(()=>{})}',
        `r(""),l(null)})},[]);x.useEffect(()=>{
        const pb1336GalleryRefresh=()=>{
            if(document.hidden||document.documentElement.dataset.pb2099Panel||window.frameElement?.closest('[hidden]'))return;
            void y();
        }`);
    source = replaceOnce(source,
        'return()=>{active=false;window.clearInterval(timer);window.removeEventListener("focus",pb1336GalleryRefresh)',
        'return()=>{galleryReader.current.cancel();window.clearInterval(timer);window.removeEventListener("focus",pb1336GalleryRefresh)');
    // A completed write needs a fresh read even when a pre-write refresh is still running.
    for (const before of ['PB1112done.current=0,await y()', '"draft":"published"})});await y()', '{method:"DELETE"});await y();window.pb1113GalleryNotice("گالری حذف شد.")']) {
        source = replaceOnce(source, before, before.replace('await y()', 'await y(true)'));
    }
    source = replaceOnce(source,
        'if(!t)return e.jsx("section",{className:"card panel",children:"در حال دریافت گالری‌های مشتریان…"});if(s&&o)',
        `if(!t)return e.jsx("section",{className:"card panel",role:"status",children:"در حال دریافت گالری‌های مشتریان…"});
        if(t.error)return e.jsxs("section",{className:"card panel",role:"status",children:[
            e.jsx("p",{children:"دریافت گالری‌ها طول کشید یا ارتباط قطع شد."}),
            e.jsx("button",{type:"button",className:"secondary",onClick:()=>{a(null);void y()},children:"تلاش دوباره"})
        ]});
        if(s&&o)`);
    // The mobile logout handler has already sent the top-level page to login.
    // Avoid replacing its destination with the legacy account landing route.
    return replaceOnce(source, 'if(ty(),w){try{window.close()}catch{}',
        'ty();if(window.pb2112LogoutNavigating)return;if(w){try{window.close()}catch{}');
}

export function patchMobileDock(source) {
    if (source.includes('/* PB2128 native Gallery tab */')) return source;
    source = replaceOnce(source, 'function close(){', 'function close(keepRoute=false){');
    source = replaceOnce(source, "if(u.searchParams.has('pbStorePanel')){u.searchParams.delete('pbStorePanel');",
        "if(!keepRoute&&u.searchParams.has('pbStorePanel')){u.searchParams.delete('pbStorePanel');");
    source = replaceOnce(source,
        'function open(kind,push=true,choose=false){',
        `function rememberGalleryChoice(){
 try{sessionStorage.setItem('pb1976PrintLanding','1')}catch{}
}
function open(kind,push=true,choose=false){
 // Older history entries may still ask for the mobile Gallery frame.
 if(kind==='gallery'&&!push&&document.querySelector('#root .photographerBottomNavIcon.gallery')){
  rememberGalleryChoice();
  if(selected)close(true);
  const url=new URL(location.href);
  url.pathname=galleryRoute('gallery');
  for(const key of ['pbStorePanel','pbStoreQuery','pbLabChooser','workspace','pbEntryDone'])url.searchParams.delete(key);
  history.replaceState(history.state,'',url);
  window.dispatchEvent(new PopStateEvent('popstate',{state:history.state}));
  return;
 }`);
    return replaceOnce(source,
        'const kind=feature(el);if(kind){window.pbCrmClose?.(true);e.preventDefault();',
        `const kind=feature(el);
 /* PB2128 native Gallery tab */
 if(kind==='gallery'&&el.closest('#root')&&(el.closest('.photographerHomeModeNav')||el.querySelector('.photographerBottomNavIcon.gallery'))){
  // An explicit Gallery choice satisfies the first-entry landing decision.
  rememberGalleryChoice();
  window.pbCrmClose?.(true);
  if(selected)close(true);
  return;
 }
 if(kind){window.pbCrmClose?.(true);e.preventDefault();`);
}

function write(path, source) {
    const bytes = Buffer.from(source);
    fs.writeFileSync(path, bytes);
    for (const [suffix, compress] of [['.br', zlib.brotliCompressSync], ['.gz', zlib.gzipSync]]) {
        if (fs.existsSync(path + suffix)) fs.writeFileSync(path + suffix, compress(bytes));
    }
}

export function run() {
    const gallery = 'assets/index-UIRefine-v655-r84.js';
    const panel = 'photobridge-r1106-mobile-store-panel.js';
    for (const [asset, patch] of [[gallery, patchGallery], [panel, patchMobileDock]]) {
        const path = 'dist/web/' + asset;
        write(path, patch(fs.readFileSync(path, 'utf8')));
    }
    for (const path of ['dist/web/index.html', 'dist/api/equipment-rental-book.html']) {
        const html = fs.readFileSync(path, 'utf8').replace(
            /(?:index-UIRefine-v655-r84\.js|photobridge-r1106-mobile-store-panel\.js)(?:\?[^"'<>\s]*)?/g,
            url => url.includes('galleryNavigation=r2128') ? url : url + (url.includes('?') ? '&' : '?') + 'galleryNavigation=r2128'
        );
        write(path, html);
    }
    console.log('[R2128] native mobile Gallery navigation and bounded Gallery list refresh');
}

if (process.argv[1]?.endsWith('enable-r2128-photographer-gallery-navigation.mjs')) run();
