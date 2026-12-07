import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { brotliCompressSync, constants, gzipSync } from 'node:zlib';
import { execFileSync } from 'node:child_process';

const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const web = 'dist/web';
const native = web + '/lab-desktop-ui';
const bundle = 'assets/index-UIRefine-v655-r84.js';
const css = 'photobridge-r2231-cover-controls.css';

const bytes = fs.readFileSync(web + '/' + bundle);
const fingerprinted = bundle.replace(/\.js$/, '.lab-' + hash(bytes).slice(0, 16) + '.js');
for (const suffix of ['', '.br', '.gz']) {
    const source = web + '/' + bundle + suffix;
    if (fs.existsSync(source)) fs.copyFileSync(source, web + '/' + fingerprinted + suffix);
}

fs.copyFileSync(web + '/' + css, native + '/' + css);
for (const root of [web, native]) {
    const file = root + '/' + css, data = fs.readFileSync(file);
    if (fs.existsSync(file + '.br')) fs.writeFileSync(file + '.br', brotliCompressSync(data, { params: { [constants.BROTLI_PARAM_QUALITY]: 5 } }));
    if (fs.existsSync(file + '.gz')) fs.writeFileSync(file + '.gz', gzipSync(data));
}

for (const root of [web, native]) {
    const entry = root + '/index.html';
    let html = fs.readFileSync(entry, 'utf8');
    if (!html.includes('/' + css)) {
        if (!html.includes('</head>')) throw Error('R2231 missing document head');
        html = html.replace('</head>', '<link rel="stylesheet" href="/' + css + '?v=r2240">\n</head>');
    }
    html = html.replaceAll('coverCategories=r2230', 'coverCategories=r2240');
    fs.writeFileSync(entry, html);
    for (const [suffix, compress] of [
        ['.gz', gzipSync],
        ['.br', value => brotliCompressSync(value, { params: { [constants.BROTLI_PARAM_QUALITY]: 5 } })]
    ]) {
        if (fs.existsSync(entry + suffix)) fs.writeFileSync(entry + suffix, compress(html));
    }
}

// Lab browser navigation loads a content-addressed URL even through caches that
// ignore query-string changes. Other browser routes and the native snapshot use
// their regular entry points.
const server = 'dist/api/server.js';
let api = fs.readFileSync(server, 'utf8');
const anchor = "        const html = isLabDesktopUiAsset ? raw : seoInjectHtml(raw, pathname);";
if (!api.includes('/* R2231 fresh Lab shell */')) {
    if (api.split(anchor).length !== 2) throw Error('R2231 missing web shell anchor');
    api = api.replace(anchor, `        /* R2231 fresh Lab shell */
        const labBrowserShell = !isLabDesktopUiAsset && /^\\/lab(?:\\/|$)/.test(pathname);
        const shell = labBrowserShell ? raw.replaceAll('/${bundle}?', '/${fingerprinted}?') : raw;
        if (labBrowserShell) {
            common['cache-control'] = 'private, no-store, max-age=0, must-revalidate';
            common['surrogate-control'] = 'no-store';
        }
        const html = isLabDesktopUiAsset ? raw : seoInjectHtml(shell, pathname);`);
    fs.writeFileSync(server, api);
}
execFileSync(process.execPath, ['--check', server]);

const manifestPath = native + '/manifest.json';
const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
for (const name of [css, 'index.html']) {
    const sha256 = hash(fs.readFileSync(native + '/' + name));
    const entry = manifest.files.find(file => file.name === name);
    if (entry) entry.sha256 = sha256;
    else manifest.files.push({ name, url: '/lab-desktop-ui/' + name, sha256 });
}
manifest.files.sort((a, b) => a.name.localeCompare(b.name, 'en'));
manifest.build = hash(JSON.stringify(manifest.files));
manifest.generatedAt = new Date().toISOString();
fs.writeFileSync(manifestPath, JSON.stringify(manifest));
