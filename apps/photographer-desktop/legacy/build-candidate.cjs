'use strict';
const fs=require('node:fs'),path=require('node:path');
const ROOT=path.resolve(__dirname,'..');
const VERSION='22.3.27';
function exact(s,from,to){if(s.split(from).length!==2)throw Error('Legacy source changed: '+from.slice(0,100));return s.replace(from,to)}
function prepare(source,dir,arch){
 if(!['x64','ia32'].includes(arch))throw Error('invalid_arch');
 if(fs.existsSync(dir))throw Error('Refusing to overwrite an existing legacy staging directory');
 fs.mkdirSync(dir,{recursive:true});
 const original=JSON.parse(fs.readFileSync(path.join(source,'package.json'),'utf8'));
 if(original.devDependencies.electron!== '42.2.0')throw Error('Review legacy runtime compatibility for the new native release');
 for(const name of fs.readdirSync(source)){
  if((name.endsWith('.cjs')&&!['test.cjs','sign.cjs','ui-shell-build.cjs'].includes(name))||['icon.png','notice.html','native-dialog.html','tray-menu.html','notice-font.woff2','notice-font-OFL.txt'].includes(name)){
   const f=path.join(source,name);if(fs.statSync(f).isFile())fs.copyFileSync(f,path.join(dir,name));
  }
 }
 fs.copyFileSync(path.join(__dirname,'legacy-network.cjs'),path.join(dir,'legacy-network.cjs'));
 function patch(name,fn){const file=path.join(dir,name);fs.writeFileSync(file,fn(fs.readFileSync(file,'utf8').replace(/\r\n/g,'\n')))}
 patch('main.cjs',s=>{
  s=exact(s,"let win,tray,quitting=false","if(process.versions.electron!=='22.3.27')throw Error('Incorrect Legacy Electron runtime');\nconst legacyProfile=path.join(app.getPath('appData'),'PhotoBridge Photographer Legacy');require('node:fs').mkdirSync(legacyProfile,{recursive:true});app.setPath('userData',legacyProfile);\nlet win,tray,quitting=false");
  s=exact(s,"app.setAppUserModelId('ir.photobridge.photographer')","app.setAppUserModelId('ir.photobridge.photographer.legacy')\n  require('./legacy-network.cjs').install({net,session})");
  s=exact(s,'const localUi=shell.install()','const localUi=false // Legacy uses the existing service-worker cache; no unsupported HTTPS interception.');
  s=exact(s,"'PhotoBridge  |  V '","'PhotoBridge Legacy  |  V '");
  return s
 });
 patch('upload-network.cjs',s=>{
  s=exact(s,'fetchExternal=globalThis.fetch',"fetchExternal=require('./legacy-network.cjs').externalFetch");
  return exact(s,'AbortSignal.any([deadline,signal])',"require('./legacy-network.cjs').mergeSignals([deadline,signal])");
 });
 patch('desktop.cjs',s=>{
  s=exact(s,'async function check(clicked=false){',"async function check(clicked=false){\n    if(clicked)void info('نسخه آزمایشی ویندوز قدیمی؛ به‌روزرسانی اجرایی فقط با نصب‌کننده مستقل انجام می‌شود.');return;");
  s=exact(s,'if(app.isPackaged){\n    const {net,powerMonitor}',"if(false){ // Do not download the modern signed executable in this legacy candidate.\n    const {net,powerMonitor}");
  return s
 });
 const pkg={name:'photobridge-photographer-legacy',productName:'PhotoBridge Photographer Legacy',version:original.version,description:'PhotoBridge Photographer Legacy (unsupported Windows test candidate)',author:'PhotoBridge',private:true,main:'main.cjs'};
 fs.writeFileSync(path.join(dir,'package.json'),JSON.stringify(pkg,null,2)+'\n');
 return {pkg,config:{appId:'ir.photobridge.photographer.legacy',productName:pkg.productName,electronVersion:VERSION,asar:true,npmRebuild:false,directories:{output:path.resolve(dir,'..','dist')},files:['**/*'],win:{icon:'icon.png',artifactName:'PhotoBridge-Photographer-Legacy-Setup-'+pkg.version+'-'+arch+'.exe',target:'nsis'},nsis:{oneClick:false,perMachine:false,createDesktopShortcut:true,shortcutName:'PhotoBridge Photographer Legacy'},publish:null}};
}
async function run(){
 const arch=process.argv[2];if(process.platform!=='win32')throw Error('Build on Windows 10/11 or Windows Server runner');
 const dir=path.join(ROOT,'legacy-build',arch,'app'),{config}=prepare(ROOT,dir,arch);
 const {build,Platform,Arch}=require('electron-builder');
 await build({projectDir:dir,targets:Platform.WINDOWS.createTarget('nsis',Arch[arch]),config,publish:'never'});
}
if(require.main===module)run().catch(e=>{console.error(e);process.exitCode=1});
module.exports={prepare,exact,VERSION};
