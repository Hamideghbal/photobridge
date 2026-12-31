const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs')
async function test(path){
let owner,updates=0,observe,draw,put=0,complete=0,reads=0
class El{
 dataset={};fields={};files=[];classList={add(){}};style={};isConnected=true
 set innerHTML(html){updates++;this.fields={}}
 querySelector(q){return this.fields[q]??=new El}
 insertAdjacentElement(_,box){owner=box}
 addEventListener(k,f){this[k]=f}
}
const panel=new El;panel.querySelector=q=>q==='.pbR72LabDesktop'?owner:new El
const document={querySelector:q=>q==='.adminGuidePanel'?panel:true,createElement:()=>new El}
const manifest={version:'1.0.190',size:114317605}
const ctx={document,location:{pathname:'/admin'},addEventListener(){},MutationObserver:class{constructor(fn){observe=fn}observe(){}},setTimeout(f,n){if(n===120)draw=f},clearTimeout(){},fetch:async(url,o)=>{
if(url.endsWith('complete')){complete++;assert.equal(JSON.parse(o.body).updateManifest.version,manifest.version)}
else if(url.endsWith('upload'))assert.equal(JSON.parse(o.body).contentType,'application/octet-stream')
else reads++
return {ok:true,json:async()=>({storageAvailable:true,release:{version:'1.0.186'},uploadUrl:'mock',uploadId:'1'})}
},XMLHttpRequest:class{upload={};open(){}setRequestHeader(){}send(){put++;this.status=200;this.upload.onprogress({lengthComputable:true,loaded:1,total:2});observe();draw();this.onload()}}}
vm.runInNewContext(fs.readFileSync(path,'utf8'),ctx)
await Promise.all([draw(),draw()])
const get=k=>owner.querySelector('[data-'+k+']')
const file=get('file');file.files=[{name:'PhotoBridge-Lab-Setup-1.0.190-x64.exe',size:manifest.size,type:'application/x-exe'}];file.change()
assert.equal(get('version').value,manifest.version)
const json=get('update-manifest');json.files=[{size:300,text:async()=>JSON.stringify(manifest)}];await json.onchange()
observe();await draw();assert.equal(file,get('file'));await get('upload').click()
assert.deepEqual([reads,updates,put,complete],[1,1,1,1]);console.log('PASS')
}
test(process.argv[2]||'dist/web/photobridge-admin-lab-desktop-release-v72.js').catch(e=>{console.error(e.message.slice(0,100));process.exitCode=1})
