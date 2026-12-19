import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {gzipSync,brotliCompressSync,constants} from 'node:zlib';
import {execFileSync} from 'node:child_process';
const marker='/* R2350 Lab settings and initial storage registration */';
function one(s,a,b){if(s.split(a).length!==2)throw Error('R2350 anchor '+a.slice(0,120));return s.replace(a,()=>b)}
function region(s,a,b,fn){const i=s.indexOf(a),j=s.indexOf(b,i+a.length);if(i<0||j<0)throw Error('R2350 region '+a);return s.slice(0,i)+fn(s.slice(i,j))+s.slice(j)}
export function patchUI(s){
 if(s.includes(marker))return s;
 s=one(s," const action=async(kind,targetId=activeId)=>{",' const [nameEdit,setNameEdit]=x.useState(null);\n const action=async(kind,targetId=activeId,entered)=>{');
 s=one(s,"  let name=\"\";\n  if(kind===\"create\"||kind===\"rename\"){\n   const entered=window.prompt(kind===\"create\"?\"نام مدل جدید صحافی:\":\"نام مدل صحافی:\",kind===\"rename\"?target.name:\"\");\n   if(entered===null)return;\n   name=String(entered).trim();\n   if(!name||name.length>70){setError(\"نام مدل باید بین ۱ تا ۷۰ نویسه باشد.\");return}\n   if(kind===\"rename\"&&name===target.name)return;\n","  let name=\"\";\n  if(kind===\"create\"||kind===\"rename\"){\n   if(entered===undefined){setNameEdit({kind,id:resolvedId,value:kind===\"rename\"?target.name:\"\"});setError(\"\");return;}\n   name=String(entered).normalize(\"NFC\").trim();\n   if(!name||name.length>70){setError(\"نام مدل باید بین ۱ تا ۷۰ نویسه باشد.\");return}\n   if(kind===\"rename\"&&name===target.name){setNameEdit(null);return;}\n");
 s=one(s,'if(result?.ok!==true)throw Error("ذخیره مدل تایید نشد.");','if(result?.ok!==true||result.queued||result.operationId)throw Error("ذخیره مدل تایید نشد.");\n   if(kind==="rename"&&!result.catalog?.types?.some(t=>String(t.id)===resolvedId&&t.name===name))throw Error("نام جدید مدل توسط سرور تأیید نشد.");\n   setNameEdit(null);');
 const scroll='  e.jsxs("div",{className:"pb1810AlbumModalScroll",children:[';
 s=region(s,'function PB1811AlbumBindingPriceModal(', 'className:"pb1816FooterActions"',p=>one(p,scroll,"  nameEdit&&e.jsxs(\"form\",{dir:\"rtl\",className:\"pb2350BindingName\",style:{display:\"flex\",flexWrap:\"wrap\",alignItems:\"center\",gap:\"8px\",padding:\"8px 14px\",flex:\"0 0 auto\"},onSubmit:event=>{event.preventDefault();void action(nameEdit.kind,nameEdit.id,nameEdit.value)},children:[\n   e.jsx(\"label\",{htmlFor:\"pb2350BindingName\",children:nameEdit.kind===\"rename\"?\"نام جدید صحافی\":\"نام مدل جدید صحافی\"}),\n   e.jsx(\"input\",{id:\"pb2350BindingName\",type:\"text\",autoFocus:true,maxLength:70,value:nameEdit.value,disabled:busy,onChange:event=>setNameEdit(old=>({...old,value:event.target.value})),style:{flex:\"1 1 160px\",minWidth:0}}),\n   e.jsx(\"button\",{type:\"submit\",className:\"primary\",disabled:busy||!nameEdit.value.trim(),children:\"ثبت نام\"}),\n   e.jsx(\"button\",{type:\"button\",className:\"pbActionButton secondary\",disabled:busy,onClick:()=>setNameEdit(null),children:\"انصراف\"})\n  ]}),"+'\n'+scroll));
 const heading='children:"عمومی و اعلان‌ها"';
 const idx=s.indexOf(heading),rows=s.indexOf('className:"settingRows",children:[',idx);
 if(idx<0||rows<0||rows-idx>1000)throw Error('R2350 general setting rows');
 const pos=rows+'className:"settingRows",children:['.length;
 s=s.slice(0,pos)+'e.jsx(PB2350AlbumServiceSetting,{enabled:t.lab?.album_enabled,onSaved:s}),'+s.slice(pos);
 s=one(s,'setSettings(old=>({...old,enabled:true,[key]:!active}))','setSettings(old=>({...old,[key]:!active}))');
 s=region(s,'async function pb2132SelectIdentity(', 'async function pb2132ReadPanel(',p=>{
  const a='await pb1395FolderId(root,true)';if(p.split(a).length!==3)throw Error('R2350 marker creation paths');
  return p.replaceAll(a,'await pb2350CreateFolderIdentity(root)');
 });
 s=region(s,'async function pb1451ChooseFolder(', 'function pb1451StorageController(',p=>{
  const a=p.indexOf('const saved = await window.pbNativeFolder.pb1451RawRoot();'),b=p.indexOf('\n    }',a);
  if(a<0||b<0)throw Error('R2350 native selection verification');
  return p.slice(0,a)+'const saved=await pb2350VerifySavedFolder(result,()=>window.pbNativeFolder.pb1451RawRoot());\n      result.root=saved;'+p.slice(b);
 });
 // Do not display lock for a mismatching/unverified folder, even if server knows this device.
 s=one(s,'window.pbNativeFolder&&state?.canManageLock&&e.jsx','window.pbNativeFolder&&state?.canManageLock&&(state.locked||state.isThisDevice)&&e.jsx');
 return s+'\n'+marker+'\n'+"function PB2350AlbumServiceSetting({enabled,onSaved}){\n const [active,setActive]=x.useState(typeof enabled===\"boolean\"?enabled:null),[busy,setBusy]=x.useState(false),[message,setMessage]=x.useState(\"\"),[failed,setFailed]=x.useState(false);\n x.useEffect(()=>{let live=true;Me(\"/api/lab/album-settings\",{cache:\"no-store\"}).then(result=>{if(live&&typeof result?.settings?.enabled===\"boolean\")setActive(result.settings.enabled)}).catch(()=>{if(live&&typeof enabled!==\"boolean\"){setFailed(true);setMessage(\"وضعیت صحافی دریافت نشد؛ صفحه را بازخوانی کنید.\")}});return()=>{live=false}},[]);\n const change=async event=>{const next=event.target.checked;if(busy||active===null)return;setBusy(true);setFailed(false);setMessage(\"در حال ثبت…\");try{\n const result=await Me(\"/api/lab/album-settings/enabled\",{method:\"PUT\",body:JSON.stringify({enabled:next})});\n if(result?.ok!==true||result.enabled!==next||result.queued||result.operationId)throw Error(\"ثبت وضعیت توسط سرور تأیید نشد.\");\n setActive(next);setMessage(\"ذخیره شد.\");try{await Promise.resolve(onSaved?.())}catch{}\n }catch(error){setFailed(true);setMessage(error?.data?.display||\"ذخیره وضعیت انجام نشد؛ دوباره تلاش کنید.\")}finally{setBusy(false)}};\n return e.jsxs(\"div\",{\"data-pb2350-album-general\":\"\",children:[e.jsxs(\"div\",{children:[e.jsx(\"b\",{children:\"سرویس صحافی آلبوم\"}),e.jsx(\"small\",{children:\"فعال یا غیرفعال کردن سفارش صحافی؛ تعرفه‌ها و سفارش‌های قبلی حفظ می‌شوند.\"}),message&&e.jsx(\"small\",{role:failed?\"alert\":\"status\",children:message})]}),e.jsxs(\"label\",{className:\"switch\",children:[e.jsx(\"input\",{type:\"checkbox\",\"aria-label\":\"فعال‌سازی سرویس صحافی آلبوم\",checked:active===true,disabled:busy||active===null,onChange:change}),e.jsx(\"span\",{})]})]});\n}\nasync function pb2350CreateFolderIdentity(root){\n const id=crypto.randomUUID();\n await pb2132Write(root,PB1395Marker,id);\n return id;\n}\nasync function pb2350VerifySavedFolder(result,read){\n let last;\n for(let i=0;i<4;i++){\n  try{const saved=await read();if(!saved||!await saved.isSameEntry(result.root))throw Error(\"مسیر جدید در برنامه ذخیره نشد.\");\n   if(await pb1395FolderId(saved)!==result.state.folderId)throw Error(\"شناسه مسیر ذخیره‌شده با سرور یکسان نیست.\");\n   if(await saved.queryPermission({mode:\"readwrite\"})!==\"granted\")throw Error(\"دسترسی مسیر جدید هنوز تأیید نشده است.\");\n   return saved;\n  }catch(error){last=error;if(i<3)await new Promise(resolve=>setTimeout(resolve,300*(i+1)))}\n }\n throw last;\n}"+'\n';
}
export function patchApi(s){
 if(s.includes(marker))return s;
 s=one(s,'UPDATE labs SET album_enabled=true,ui_preferences=','UPDATE labs SET ui_preferences=');
 // Catalogue edits must not override the dedicated global service switch, including stale drafts.
 const pattern=/UPDATE labs SET album_enabled=\$2,ui_preferences=([^\x60]+)\x60,\s*\[labId,\s*b\.enabled === true,\s*/g;
 const matches=[...s.matchAll(pattern)];if(matches.length!==1)throw Error('R2350 catalogue enabled persistence '+matches.length);
 s=s.replace(pattern,(_,sql)=>'UPDATE labs SET ui_preferences='+sql.replaceAll('$3','$2')+'`, [labId, ');
 return s+'\n'+marker+'\n';
}
const hash=b=>createHash('sha256').update(b).digest('hex');
const bundle='assets/index-UIRefine-v655-r84.js',web='dist/web',native=web+'/lab-desktop-ui';
function write(file,value){const data=Buffer.from(value);fs.writeFileSync(file,data);if(fs.existsSync(file+'.gz'))fs.writeFileSync(file+'.gz',gzipSync(data));if(fs.existsSync(file+'.br'))fs.writeFileSync(file+'.br',brotliCompressSync(data,{params:{[constants.BROTLI_PARAM_QUALITY]:5}}));}
export function run(){
 for(const root of [web,native]){
  const file=root+'/'+bundle;write(file,patchUI(fs.readFileSync(file,'utf8')));
  const html=root+'/index.html';write(html,fs.readFileSync(html,'utf8').replace(/index-UIRefine-v655-r84\.js\?[^"'\s>]*/g,url=>url.includes('labSettings=r2350')?url:url+'&labSettings=r2350'));
  execFileSync(process.execPath,['--check',file],{stdio:'inherit'});
 }
 const bytes=fs.readFileSync(web+'/'+bundle),fingerprint=bundle.replace(/\.js$/,'.lab-'+hash(bytes).slice(0,16)+'.js');
 for(const suffix of ['', '.gz','.br'])if(fs.existsSync(web+'/'+bundle+suffix))fs.copyFileSync(web+'/'+bundle+suffix,web+'/'+fingerprint+suffix);
 const server='dist/api/server.js',api=patchApi(fs.readFileSync(server,'utf8'));
 const refs=[...api.matchAll(/raw\.replaceAll\('\/assets\/index-UIRefine-v655-r84\.js\?', '\/(assets\/index-UIRefine-v655-r84\.lab-[0-9a-f]{16}\.js)\?'\)/g)];
 if(refs.length!==1)throw Error('R2350 Lab browser fingerprint');
 write(server,one(api,refs[0][0],refs[0][0].replace(refs[0][1],fingerprint)));
 execFileSync(process.execPath,['--check',server],{stdio:'inherit'});
 const mp=native+'/manifest.json',manifest=JSON.parse(fs.readFileSync(mp,'utf8'));
 for(const name of [bundle,'index.html'])for(const suffix of ['', '.gz','.br']){
 const entry=manifest.files.find(f=>f.name===name+suffix);
 if(entry)entry.sha256=hash(fs.readFileSync(native+'/'+name+suffix));else if(!suffix)throw Error('R2350 missing native manifest file '+name);
 }
 manifest.build=hash(JSON.stringify(manifest.files));manifest.generatedAt=new Date().toISOString();write(mp,JSON.stringify(manifest));
 console.log('[R2350] Binding name, general service and verified first folder selection published to both Lab bundles');
}
if(process.argv[1]?.endsWith('enable-r2350-lab-settings.mjs'))run();
