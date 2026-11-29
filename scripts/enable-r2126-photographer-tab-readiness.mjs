import fs from 'node:fs';
import crypto from 'node:crypto';
import zlib from 'node:zlib';
import { galleryReady } from './enable-r2119-mobile-gallery-dock.mjs';

function once(source, before, after) {
    if (source.split(before).length !== 2) throw Error('R2126 anchor ' + before.slice(0, 100));
    return source.replace(before, () => after);
}

// Start the fallback at navigation, even when iframe load never arrives.
export function panelLoadWatch(frame, loading, beforeNavigate = () => {}) {
    const initial = loading.textContent;
    let timer;
    const finish = () => clearTimeout(timer);
    const start = url => {
        beforeNavigate();
        finish();
        loading.textContent = initial;
        loading.hidden = false;
        timer = setTimeout(() => {
            if (!frame.isConnected || loading.hidden) return;
            loading.textContent = 'دریافت این بخش طول کشید.';
            const retry = frame.ownerDocument.createElement('button');
            retry.type = 'button';
            retry.textContent = 'تلاش دوباره';
            retry.onclick = () => start(url);
            loading.append(retry);
        }, 10000);
        frame.src = url;
    };
    return { start, finish };
}

export function watchGalleryContent(frame, loading, isCurrent, onReady) {
    let observer;
    const stop = () => observer?.disconnect();
    const inspect = () => {
        if (!isCurrent()) { stop(); return true; }
        try {
            if (galleryReady(frame.contentDocument)) {
                loading.hidden = true;
                onReady();
                stop();
                return true;
            }
        } catch {}
        return false;
    };
    if (!inspect()) {
        try {
            observer = new MutationObserver(inspect);
            observer.observe(frame.contentDocument.documentElement, { subtree: true, childList: true });
        } catch {}
    }
    return stop;
}

export function patchMobile(source) {
    if (source.includes('function panelLoadWatch(')) return source;
    const start = source.indexOf('function waitGallery(');
    const end = source.indexOf('function feature(', start);
    if (start < 0 || end <= start) throw Error('R2126 mobile Gallery watcher missing');
    source = source.slice(0, start) + panelLoadWatch.toString() + '\n' +
        watchGalleryContent.toString().replace('function watchGalleryContent(', 'function waitGallery(') + '\n' +
        source.slice(end);
    source = once(source, 'let frameEpoch=0;frame.addEventListener',
        'let cancelGallery,frameEpoch=0;const watchdog=panelLoadWatch(frame,loading,()=>{frameEpoch++;cancelGallery?.()});frame.addEventListener');
    source = once(source, 'const epoch=++frameEpoch;let url;', 'const epoch=++frameEpoch;cancelGallery?.();let url;');
    source = once(source, 'waitGallery(frame,loading,()=>epoch===frameEpoch&&panel.isConnected);return}loading.hidden=true;return}',
        'cancelGallery=waitGallery(frame,loading,()=>epoch===frameEpoch&&panel.isConnected,watchdog.finish);return}watchdog.finish();loading.hidden=true;return}');
    source = once(source, "catch{}if(panel.hidden||selected!==kind)return;loading.hidden=false;",
        "catch{}if(panel.hidden||selected!==kind)return;watchdog.finish();loading.hidden=false;");
    source = once(source, "retry.onclick=()=>{loading.textContent='در حال دریافت…';frame.src=frame.dataset.pb2099Entry};",
        'retry.onclick=()=>watchdog.start(frame.dataset.pb2099Entry);');
    return once(source, 'frame.src=frame.dataset.pb2099Entry;\n }', 'watchdog.start(frame.dataset.pb2099Entry);\n }');
}

export function patchDesktop(source) {
    if (source.includes('function panelLoadWatch(')) return source;
    source = once(source, ' function preparePanel(key){',
        ' ' + panelLoadWatch.toString() + '\n function preparePanel(key){');
    source = once(source, "frame.title=key==='crm'?'دفتر مشتریان':key==='store'?'فروشگاه':'چاپ';",
        "frame.title=key==='crm'?'دفتر مشتریان':key==='store'?'فروشگاه':'چاپ';\n   const watchdog=panelLoadWatch(frame,loading);");
    source = once(source, 'location.assign(u.href);return;}loading.hidden=true;schedule();',
        'if(!panel.hidden)location.assign(u.href);return;}watchdog.finish();loading.hidden=true;if(!panel.hidden)schedule();');
    source = once(source, 'new MutationObserver(schedule).observe(frame.contentDocument.body,',
        'new MutationObserver(()=>{if(!panel.hidden)schedule()}).observe(frame.contentDocument.body,');
    source = once(source, "if(key==='crm')frame.src='/customer-crm.html?portal=photographer&pbDesktopContent=1';else{",
        "if(key==='crm')watchdog.start('/customer-crm.html?portal=photographer&pbDesktopContent=1');else{");
    return once(source, "frame.src=restoredPrint||(key==='store'?'/equipment-rental/book':'/photographer/orders/flow')+'?'+q;",
        "watchdog.start(restoredPrint||(key==='store'?'/equipment-rental/book':'/photographer/orders/flow')+'?'+q);");
}

export function patchLayout(source) {
    if (source.includes('--pb2126-gallery-header-bottom')) return source;
    source = once(source, "  root.classList.toggle('pb1310GalleryHome',gallery);",
        "  root.classList.toggle('pb1310GalleryHome',gallery);\n" +
        "  if(gallery){const header=bounds(qs('#pb1126DesktopHeader'));if(header)set(root,'--pb2126-gallery-header-bottom',header.bottom+'px');}");
    return once(source, "const next=[...document.querySelectorAll('#pbF37PhotographerHeader,",
        "const next=[...document.querySelectorAll('#pb1126DesktopHeader,#pbF37PhotographerHeader,");
}

const retryCss = `
@media(min-width:821px){
 .pb1126Loading:not([hidden]) button,.pb1106ContentLoading:not([hidden]) button{
  padding:8px 14px;border:1px solid #ccd9ed;border-radius:9px;background:#fff;color:#315efb;font:inherit;cursor:pointer
 }
 .pb1126Loading:not([hidden]):has(button),.pb1106ContentLoading:not([hidden]):has(button){display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px}
}
@media(max-width:820px){
 .pb1106ContentLoading:not([hidden]):has(button){display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px}
 .pb1106ContentLoading button{padding:8px 14px;border:1px solid #ccd9ed;border-radius:9px;background:#fff;color:#315efb;font:inherit;cursor:pointer}
}
`;
function patchCss(source) {
    if (source.includes('--pb2126-gallery-header-bottom')) return source;
    const target = '.photographerRolePageScrollArea{position:fixed!important;top:72px!important;';
    return once(source, target, target.replace('72px', 'var(--pb2126-gallery-header-bottom,72px)'));
}

function write(path, source) {
    const bytes = Buffer.from(source);
    fs.writeFileSync(path, bytes);
    for (const [suffix, encode] of [['.br', zlib.brotliCompressSync], ['.gz', zlib.gzipSync]]) {
        if (fs.existsSync(path + suffix)) fs.writeFileSync(path + suffix, encode(bytes));
    }
}

export function run() {
    const layouts = {
        'photobridge-r1310-layout.js': patchLayout,
        'photobridge-r1310-layout.css': patchCss
    };
    const mobile = {
        'photobridge-r1106-mobile-store-panel.js': patchMobile,
        'photobridge-r1099-photographer-tabs.js': null,
        'photobridge-r1761-crm-nav.js': null
    };
    for (const root of ['dist/web', 'dist/web/lab-desktop-ui']) {
        const native = root.endsWith('/lab-desktop-ui');
        const patches = native ? { ...layouts, 'photobridge-r1126-desktop-navigation.js': patchDesktop } : { ...layouts, ...mobile };
        for (const [name, patch] of Object.entries(patches)) {
            if (!patch) continue;
            const file = root + '/' + name;
            const source = patch(fs.readFileSync(file, 'utf8'));
            if (name.endsWith('.js')) new Function(source);
            write(file, source);
        }
        for (const file of native ? [root + '/index.html'] : [root + '/index.html', 'dist/api/equipment-rental-book.html', 'dist/api/equipment-rental-portal.html']) {
            let html = fs.readFileSync(file, 'utf8');
            for (const name of Object.keys(patches)) {
                const asset = new RegExp(name.replaceAll('.', '[.]') + '(?:\\?[^"\x27<>\\s]+)?', 'g');
                html = html.replace(asset, url => url.includes('tabReady=r2126') ? url : url + (url.includes('?') ? '&' : '?') + 'tabReady=r2126');
            }
            if (!html.includes('id="pb2126TabRetry"')) {
                const head = /<head(?:\s[^>]*)?>/i;
                if (!head.test(html)) throw Error('R2126 HTML head missing ' + file);
                html = html.replace(head, opening => opening + '\n<style id="pb2126TabRetry">' + retryCss + '</style>');
            }
            write(file, html);
        }
        if (native) {
            const path = root + '/manifest.json';
            const manifest = JSON.parse(fs.readFileSync(path, 'utf8'));
            for (const name of ['index.html', ...Object.keys(patches)]) {
                const entry = manifest.files.find(file => file.name === name);
                if (!entry) throw Error('R2126 native manifest missing ' + name);
                const bytes = fs.readFileSync(root + '/' + name);
                entry.sha256 = crypto.createHash('sha256').update(bytes).digest('hex');
                for (const suffix of ['.br', '.gz']) {
                    const compressed = manifest.files.find(file => file.name === name + suffix);
                    if (compressed) compressed.sha256 = crypto.createHash('sha256')
                        .update(fs.readFileSync(root + '/' + name + suffix)).digest('hex');
                }
            }
            manifest.build = crypto.createHash('sha256').update(JSON.stringify(manifest.files)).digest('hex');
            manifest.generatedAt = new Date().toISOString();
            fs.writeFileSync(path, JSON.stringify(manifest, null, 2) + '\n');
        }
    }
    console.log('[R2126] bounded tab readiness and Gallery spacing tied to the desktop header');
}
if (process.argv[1]?.endsWith('enable-r2126-photographer-tab-readiness.mjs')) run();
