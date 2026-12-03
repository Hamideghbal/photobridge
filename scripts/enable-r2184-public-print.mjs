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
write(index, read(index).replace(/index-UIRefine-v655-r84\.js(?:\?[^"']*)?/g,
    url => url.includes('walkinOrder=r2184') ? url : url + (url.includes('?') ? '&' : '?') + 'walkinOrder=r2184'));
for (const file of [server,bundle]) execFileSync(process.execPath,['--check',file],{stdio:'inherit'});
console.log('[R2184] Branded walk-in steps, custom photo sizes and printing controls');
