import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {brotliCompressSync, constants, gzipSync} from 'node:zlib';
import {patchServer, patchLabUi, patchPortal} from './r2183-business-contact.cjs';

const read = file => fs.readFileSync(file, 'utf8');
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const bundle = 'assets/index-UIRefine-v655-r84.js';
const labFields = read('scripts/r2183-lab-contact-ui.js.txt');
const server = 'dist/api/server.js';
const portal = 'dist/api/equipment-rental-portal.html';

function write(file, value) {
    const bytes = Buffer.from(value);
    fs.writeFileSync(file, bytes);
    const written = [file];
    for (const [extension, compress] of [
        ['.gz', gzipSync], ['.br', data => brotliCompressSync(data, {params: {[constants.BROTLI_PARAM_QUALITY]: 5}})]
    ]) {
        const compressed = file + extension;
        if (!fs.existsSync(compressed)) continue;
        fs.writeFileSync(compressed, compress(bytes));
        written.push(compressed);
    }
    return written;
}

write(server, patchServer(read(server)));
execFileSync(process.execPath, ['--check', server]);
write(portal, patchPortal(read(portal), read('scripts/r2183-shop-contact-ui.html'), read('scripts/r2183-shop-contact-ui.js.txt')));

for (const root of ['dist/web', 'dist/web/lab-desktop-ui']) {
    const files = write(root + '/' + bundle, patchLabUi(read(root + '/' + bundle), labFields));
    const html = read(root + '/index.html').replace(/index-UIRefine-v655-r84\.js(?:\?[^"']*)?/g,
        url => url.includes('siteContact=r2183') ? url : url + (url.includes('?') ? '&' : '?') + 'siteContact=r2183');
    files.push(...write(root + '/index.html', html));
    execFileSync(process.execPath, ['--check', root + '/' + bundle]);
    if (root.endsWith('/lab-desktop-ui')) {
        const path = root + '/manifest.json', manifest = JSON.parse(read(path));
        for (const file of files) {
            const name = file.slice(root.length + 1);
            const row = manifest.files.find(asset => asset.name === name);
            if (row) row.sha256 = sha(fs.readFileSync(file));
        }
        manifest.build = sha(JSON.stringify(manifest.files));
        manifest.generatedAt = new Date().toISOString();
        fs.writeFileSync(path, JSON.stringify(manifest));
    }
}

const publicPage = 'dist/web/storefront.html';
write(publicPage, read(publicPage).replace(/(\/storefront\.(?:css|js)\?v=)[^"']+/g, '$1r2183'));
for (const asset of ['lab-storefront.css', 'storefront.css', 'storefront.js']) {
    const file = 'dist/web/' + asset;
    write(file, read(file));
}
execFileSync(process.execPath, ['scripts/prepare-store-desktop-ui.mjs'], {stdio:'inherit'});
console.log('[R2183] Public landlines and directions for lab and shop sites');
