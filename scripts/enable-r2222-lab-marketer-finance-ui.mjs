import fs from 'node:fs';
import {brotliCompressSync,gzipSync} from 'node:zlib';
// The workspace imports versioned assets; keep compressed copies identical.
for(const file of ['dist/api/lab-marketers.html','dist/api/lab-marketer-portal.html','dist/api/lab-marketers.js','dist/web/index.html','dist/web/lab-marketers-nav-r2221.js','dist/web/lab-marketers-r2221.js','dist/web/lab-marketers-r2220.css','dist/web/lab-marketers-workspace-r2221.css']){
 const bytes=fs.readFileSync(file);
 for(const [suffix,compress] of [['.br',brotliCompressSync],['.gz',gzipSync]])if(fs.existsSync(file+suffix))fs.writeFileSync(file+suffix,compress(bytes));
}
console.log('[R2222] marketer management and finance toolbar assets synchronized');
