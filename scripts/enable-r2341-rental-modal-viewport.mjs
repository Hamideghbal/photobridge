import fs from 'node:fs';
import {gzipSync,brotliCompressSync} from 'node:zlib';
import {pathToFileURL} from 'node:url';
export function patchBook(html,source){
 if(html.includes('id="pb2341RentalViewportScript"'))return html;
 if(!html.includes('id="rentalRequestModalV809"')||!html.includes('id="rentalDateConfirmModalV811"'))throw Error('R2341 rental modal anchors missing');
 new Function(source);
 const end=html.lastIndexOf('</body>');if(end<0)throw Error('R2341 closing body missing');
 return html.slice(0,end)+'<script id="pb2341RentalViewportScript">'+source+'</script>'+html.slice(end);
}
export function run(){
 const file='dist/api/equipment-rental-book.html',source=fs.readFileSync('scripts/r2341-rental-modal-viewport.js','utf8');
 const html=patchBook(fs.readFileSync(file,'utf8'),source),bytes=Buffer.from(html);
 fs.writeFileSync(file,bytes);if(fs.existsSync(file+'.gz'))fs.writeFileSync(file+'.gz',gzipSync(bytes));if(fs.existsSync(file+'.br'))fs.writeFileSync(file+'.br',brotliCompressSync(bytes));
 console.log('[R2341] mobile rental confirmation bounded by actual header, dock and visual viewport; no changes to booking handlers');
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)run();
