import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { gzipSync, brotliCompressSync } from 'node:zlib';

export function patchPortal(html, guard) {
    if (html.includes('id="pb2208StoreWriteGuard"')) return html;
    if (/<\/script/i.test(guard) || !/<head(?:\s[^>]*)?>/i.test(html)) throw Error('Store guard cannot be embedded');
    new Function(guard);
    return html.replace(/<head(?:\s[^>]*)?>/i, head =>
        head + '<script id="pb2208StoreWriteGuard">' + guard + '</script>');
}

export function run() {
    const file = 'dist/api/equipment-rental-portal.html';
    const bytes = Buffer.from(patchPortal(fs.readFileSync(file, 'utf8'),
        fs.readFileSync('apps/store-desktop/subscription-guard.cjs', 'utf8')));
    fs.writeFileSync(file, bytes);
    if (fs.existsSync(file + '.gz')) fs.writeFileSync(file + '.gz', gzipSync(bytes));
    if (fs.existsSync(file + '.br')) fs.writeFileSync(file + '.br', brotliCompressSync(bytes));
    execFileSync(process.execPath, ['scripts/prepare-store-desktop-ui.mjs'], { stdio: 'inherit' });
}
