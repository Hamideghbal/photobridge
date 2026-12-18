// Executed before electron-builder. The installer cannot silently omit the local UI.
const fs=require('node:fs'),path=require('node:path')
const {getManifest,remoteReader,validate,snapshot,stage}=require('./ui-shell.cjs')
async function run(){
 const supplied=process.env.PB_PHOTO_UI_SOURCE
 const web=path.resolve(supplied||path.join(__dirname,'../../dist/web'))
 const manifestFile=path.join(web,'pb-native-shell','manifest.json')
 const local=fs.existsSync(manifestFile),out=path.join(__dirname,'ui-bundle')
 if(supplied&&!local)throw Error('PB_PHOTO_UI_SOURCE needs the final Liara build manifest')
 const desired=process.env.PB_PHOTO_UI_EXPECTED_REVISION||(()=>{try{return fs.readFileSync(path.join(__dirname,'../../DEPLOY_REVISION.txt'),'utf8').trim()}catch{return ''}})()
 const m=local?validate(JSON.parse(fs.readFileSync(manifestFile,'utf8'))):await getManifest(fetch)
 if(desired&&m.revision!==desired)throw Error('The local UI revision is not the expected release: '+m.revision)
 let previous;try{previous=snapshot(out)}catch{}
 if(previous?.manifest.revision===m.revision&&JSON.stringify(previous.manifest)===JSON.stringify(m)){console.log('Verified existing UI bundle '+m.revision);return}
 const reader=local?async f=>fs.readFileSync(path.join(web,f.source.slice(1))):remoteReader(fetch)
 const ready=await stage(m,__dirname,reader,previous)
 fs.rmSync(out,{recursive:true,force:true});fs.renameSync(ready.dir,out)
 console.log('Packaged '+m.files.length+' local UI assets · '+m.revision)
}
run().catch(e=>{console.error(e);process.exitCode=1})
