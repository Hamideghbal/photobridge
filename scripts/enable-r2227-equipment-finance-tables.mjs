// R2227 is intentionally the final Store appearance writer, after R2216.
import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
import {gzipSync,brotliCompressSync} from 'node:zlib';
const file='dist/api/equipment-rental-portal.html';
const css=fs.readFileSync('scripts/r2227-equipment-finance-tables.css','utf8');
const runtime=fs.readFileSync('scripts/r2227-equipment-finance-tables.js','utf8');
new Function(runtime);
let html=fs.readFileSync(file,'utf8');
if(!html.includes('id="pb2216FinanceTheme"'))throw Error('R2227 earlier finance theme missing');
html=html.replace(/<style id="pb2227FinanceTables">[\s\S]*?<\/style>/g,'').replace(/<script id="pb2227FinanceTablesRuntime">[\s\S]*?<\/script>/g,'');
const end=html.lastIndexOf('</body>');if(end<0)throw Error('R2227 portal body missing');
html=html.slice(0,end)+'<style id="pb2227FinanceTables">'+css+'</style><script id="pb2227FinanceTablesRuntime">'+runtime+'</script>'+html.slice(end);
const bytes=Buffer.from(html);fs.writeFileSync(file,bytes);
for(const [suffix,compress] of [['.br',brotliCompressSync],['.gz',gzipSync]])if(fs.existsSync(file+suffix))fs.writeFileSync(file+suffix,compress(bytes));
// Exact same final HTML, included in the hash-pinned Windows hot-update manifest.
execFileSync(process.execPath,['scripts/prepare-store-desktop-ui.mjs'],{stdio:'inherit'});
console.log('[R2227] Equipment finance dashboard, invoices, receipts and ledger — common blue table design and sticky column headers');
