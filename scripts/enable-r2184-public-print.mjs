import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
import {brotliCompressSync, constants, gzipSync} from 'node:zlib';
import {patchPublicPrintServer,patchPublicPrintUi} from './r2184-public-print.cjs';

const read = file => fs.readFileSync(file, 'utf8');
const server = 'dist/api/server.js';
const bundle = 'dist/web/assets/index-UIRefine-v655-r84.js';
const index = 'dist/web/index.html';

function write(file, value) {
    const bytes = Buffer.from(value);
    fs.writeFileSync(file, bytes);
    if (fs.existsSync(file + '.gz')) fs.writeFileSync(file + '.gz', gzipSync(bytes));
    if (fs.existsSync(file + '.br')) {
        fs.writeFileSync(file + '.br', brotliCompressSync(bytes, {params: {[constants.BROTLI_PARAM_QUALITY]: 5}}));
    }
}

write(server, patchPublicPrintServer(read(server)));
write(bundle, patchPublicPrintUi(read(bundle), read('scripts/r2184-public-print-ui.js.txt')));
const styleFile = 'dist/web/assets/index-UIRefine-v586.css';
const style = read(styleFile);
const layout = "/* R2184 public print layout */\n.walkinPublicPage .walkinPublicCard{width:min(980px,100%);box-sizing:border-box;min-width:0}\n.walkinPublicPage .walkinPublicCard .pb2184WalkinHead{display:grid!important;grid-template-columns:64px minmax(0,1fr) 44px;align-items:center;gap:14px;direction:rtl;border-bottom:1px solid #e6ebf3!important;margin-bottom:16px;padding:0 0 16px!important;text-align:start}\n.walkinPublicPage .pb2184WalkinLogo,.walkinPublicPage .pb2184WalkinInitial{width:64px;height:64px;object-fit:contain;display:grid;place-items:center;box-sizing:border-box;border-radius:10px}\n.walkinPublicPage .pb2184WalkinInitial{font-weight:700;background:#eef2f8;font-size:26px}\n.walkinPublicPage .pb2184WalkinHeading{min-width:0;text-align:start;overflow-wrap:anywhere}\n.walkinPublicPage .pb2184WalkinHeading h1{margin:0 0 5px;line-height:1.45;font-size:22px}\n.walkinPublicPage .pb2184WalkinHeading small{font-size:12px;line-height:1.6}\n.walkinPublicPage .pb2184WalkinClose{position:static!important;display:grid;place-items:center;width:44px;height:44px;box-sizing:border-box;border:1px solid #d5deed;border-radius:11px;background:#f8faff;color:#36506f;font-size:24px;line-height:1;text-decoration:none;justify-self:end;align-self:center}\n.walkinPublicPage .pb2184WalkinClose:focus-visible,.walkinPublicPage .pb2184WalkinEdit:focus-visible{outline:2px solid #4455ee;outline-offset:3px}\n.walkinPublicPage .pb2184WalkinActions{display:flex;flex-direction:row-reverse;justify-content:flex-end;align-items:center;gap:10px;flex-wrap:wrap;margin:0 0 16px;direction:rtl}\n.walkinPublicPage .pb2184WalkinActions .walkinPickButton,.walkinPublicPage .pb2184WalkinActions .pb2184WalkinEdit{min-height:44px;margin:0!important;padding:10px 16px;box-sizing:border-box;font:inherit;font-weight:600;line-height:1.5;border-radius:11px;cursor:pointer;white-space:normal}\n.walkinPublicPage .pb2184WalkinActions .pb2184WalkinEdit{appearance:none;background:#f7f9fd;color:#243651;border:1px solid #cdd7e8}\n.walkinPublicPage .pb2184WalkinActions .pb2184WalkinEdit:disabled{opacity:.55;cursor:not-allowed}\n.walkinPublicPage .walkinFileRow img{width:72px;height:72px;object-fit:contain;background:#f5f7fb}\n.walkinPublicPage .walkinFileInfo b{font-size:12px}.walkinPublicPage .walkinFileInfo small{font-size:10px}\n@media(min-width:761px){.walkinPublicPage .walkinFileRow{grid-template-columns:72px minmax(0,1fr) minmax(105px,125px) minmax(110px,135px) auto auto;gap:10px;padding:12px}}\n@media(max-width:760px){.walkinPublicPage .walkinPublicCard .pb2184WalkinHead{grid-template-columns:52px minmax(0,1fr) 44px;gap:10px}.walkinPublicPage .pb2184WalkinHeading h1{font-size:19px}.walkinPublicPage .pb2184WalkinLogo,.walkinPublicPage .pb2184WalkinInitial{width:52px;height:52px}.walkinPublicPage .pb2184WalkinActions{justify-content:stretch;flex-direction:row-reverse}.walkinPublicPage .pb2184WalkinActions>button{flex:1 1 125px;min-width:0}.walkinPublicPage .walkinFileRow{grid-template-columns:64px minmax(0,1fr) auto}.walkinPublicPage .walkinFileRow img{width:64px;height:64px}}\n";
if (!style.includes('/* R2184 public print layout */')) write(styleFile, style + '\n' + layout);

/* Deliver the layout after the boot CSS aggregation; the original stylesheet is no longer linked. */
const finalCss = 'dist/web/photobridge-public-print-r2185.css';
const finalLayout = layout + `
.walkinPublicPage .walkinPublicCard .pb2184WalkinHeading{text-align:center!important;display:flex;flex-direction:column;align-items:center;justify-content:center;min-width:0}
.walkinPublicPage .walkinPublicCard .pb2184WalkinHeading h1,.walkinPublicPage .walkinPublicCard .pb2184WalkinHeading small{width:100%;text-align:center!important}
.walkinPublicPage .walkinPublicCard .pb2184WalkinActions{display:flex!important;gap:12px;align-items:stretch}
.walkinPublicPage .walkinPublicCard .pb2184WalkinActions button.pb2184WalkinEdit{appearance:none!important;display:inline-flex!important;align-items:center;justify-content:center;gap:8px;min-height:44px;padding:10px 18px!important;border:1px solid #b9c9ee!important;border-radius:11px!important;background:#eef3ff!important;color:#294a9e!important;font-family:inherit!important;font-size:14px!important;font-weight:600!important;line-height:1.5!important;box-shadow:none!important;text-decoration:none}
.walkinPublicPage .walkinPublicCard .pb2184WalkinActions button.pb2184WalkinEdit:not(:disabled):hover{background:#e0e9ff!important;border-color:#7893d7!important}
`;
write(finalCss, finalLayout);
let finalHtml=read(index);
if(!finalHtml.includes('/photobridge-public-print-r2185.css')){
    if(!/<\/head>/i.test(finalHtml))throw new Error('R2185 missing HTML head');
    finalHtml=finalHtml.replace(/<\/head>/i,'<link rel="stylesheet" href="/photobridge-public-print-r2185.css?v=r2185">\n</head>');
    write(index,finalHtml);
}
write(index, read(index).replace(/index-UIRefine-v655-r84\.js(?:\?[^"']*)?/g,
    url => url.includes('walkinOrder=r2184') ? url : url + (url.includes('?') ? '&' : '?') + 'walkinOrder=r2184'));
write(index, read(index).replace(/index-UIRefine-v586\.css(?:\?[^"']*)?/g, url => url.includes('walkinLayout=r2185') ? url : url + (url.includes('?') ? '&' : '?') + 'walkinLayout=r2185').replace(/index-UIRefine-v655-r84\.js(?:\?[^"']*)?/g, url => url.includes('walkinLayout=r2185') ? url : url + (url.includes('?') ? '&' : '?') + 'walkinLayout=r2185'));
for (const file of [server,bundle]) execFileSync(process.execPath,['--check',file],{stdio:'inherit'});
console.log('[R2184] Branded walk-in steps, custom photo sizes and printing controls');
