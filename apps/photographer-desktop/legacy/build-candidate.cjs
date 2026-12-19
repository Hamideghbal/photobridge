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
 for(const name of ['legacy-network.cjs','legacy-renderer.cjs'])fs.copyFileSync(path.join(__dirname,name),path.join(dir,name));
 function patch(name,fn){const file=path.join(dir,name);fs.writeFileSync(file,fn(fs.readFileSync(file,'utf8').replace(/\r\n/g,'\n')))}
 patch('main.cjs',s=>{
  s=exact(s,"let win,tray,quitting=false","if(process.versions.electron!=='22.3.27')throw Error('Incorrect Legacy Electron runtime');\nconst legacyProfile=path.join(app.getPath('appData'),'PhotoBridge Photographer Legacy');require('node:fs').mkdirSync(legacyProfile,{recursive:true});app.setPath('userData',legacyProfile);\nlet win,tray,quitting=false");
  s=exact(s,"app.setAppUserModelId('ir.photobridge.photographer')","app.setAppUserModelId('ir.photobridge.photographer.legacy')\n  require('./legacy-network.cjs').install({net,session})");
  s=exact(s,'const localUi=shell.install()','const localUi=false // Legacy uses the existing service-worker cache; no unsupported HTTPS interception.');
  s=exact(s,"win.once('ready-to-show',reveal)","win.on('ready-to-show',()=>{if(win.webContents.getURL().startsWith(origin+'/'))reveal()})\n    win.webContents.on('did-finish-load',()=>{if(win.webContents.getURL().startsWith(origin+'/')&&!win.isVisible())reveal()})");
  s=exact(s,"if(!win.isDestroyed()&&!win.isVisible())reveal()","if(!win.isDestroyed()&&!win.isVisible()&&win.webContents.getURL().startsWith(origin+'/'))reveal()");
  s=exact(s,"const open=()=>win.loadURL(origin+'/photographer').catch(()=>setTimeout(open,15000))","try{await require('./legacy-renderer.cjs').install(win)}catch(error){require('electron').dialog.showErrorBox('PhotoBridge Legacy','Unable to initialize browser compatibility: '+String(error.message||error));app.quit();return}\n  const open=()=>win.loadURL(origin+'/photographer').catch(()=>setTimeout(open,15000))");
  s=exact(s,"'PhotoBridge  |  V '","'PhotoBridge Legacy  |  V '");
  return s
 });
 patch('portal-recovery.cjs',s=>{
  s=exact(s,"||d.documentElement?.classList?.contains('pb2344Native')&&d.getElementById('pb2344NativePrepaint')",'');
  return s.replaceAll('PB2332 Project','PB Legacy Project');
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
 patch('ui-update.cjs',s=>{
  s=exact(s,'let running=false,lastAttempt=0','let running=false,lastAttempt=0,lastTarget=\'\'');
  s=exact(s,"if(!manual&&target===page?.revision&&(!shell?.active||shell.active.manifest.revision===target))return report('current')","if(!manual&&target===page?.revision&&(!shell?.active||shell.active.manifest.revision===target))return report('current')\n   if(!manual&&lastTarget===target&&now()-lastAttempt<120000)return report('deferred',{reason:'legacy_revision_retry_cooldown'})");
  return exact(s,'lastAttempt=now()','lastAttempt=now();lastTarget=target');
 });
 const pkg={name:'photobridge-photographer-legacy',productName:'PhotoBridge Photographer Legacy',version:'1.0.27',description:'PhotoBridge Photographer Legacy (unsupported Windows test candidate)',author:'PhotoBridge',private:true,main:'main.cjs'};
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
