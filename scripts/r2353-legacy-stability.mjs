const once=(s,a,b)=>{if(s.split(a).length!==2)throw Error('R2353 anchor: '+a.slice(0,120));return s.replace(a,()=>b)};

// Account permissions are meaningful only after the server resolved the session.
// A public 200 with global tab switches must never become an admin's snapshot.
export function verifiedTabs(data){
 return data?.accountVerified===true&&typeof data.adminBypass==='boolean'&&typeof data.connectedLab==='boolean'&&['ai','album','instagram','customers','calendar'].every(key=>typeof data.tabs?.[key]==='boolean');
}
const native='/PhotoBridgePhotographerDesktop\\//.test(navigator.userAgent)';
export function patchTabs(s){
 if(s.includes('/* R2353 verified native tabs */'))return s;
 s=once(s,'let settings=null,scheduled=false,', '/* R2353 verified native tabs */\n'+verifiedTabs.toString()+'\nconst pb2353Native='+native+';let pb2353Retry=0,pb2353Timer;\nlet settings=null,scheduled=false,');
 s=once(s,"settings=next;","if(pb2353Native&&!verifiedTabs(next))throw Error('unverified_navigation');settings=next;pb2353Retry=0;clearTimeout(pb2353Timer);");
 s=once(s,"if(matchMedia('(min-width:821px)').matches)window.dispatchEvent(new CustomEvent('photobridge-navigation-tabs'","if(pb2353Native||matchMedia('(min-width:821px)').matches)window.dispatchEvent(new CustomEvent('photobridge-navigation-tabs'");
 if(s.includes("if(document.documentElement.classList.contains('pb2087AccountPending')){loadedPath=null;return}"))s=once(s,"if(document.documentElement.classList.contains('pb2087AccountPending')){loadedPath=null;return}","if(document.documentElement.classList.contains('pb2087AccountPending')){loadedPath=null;if(pb2353Native)throw Error('account_pending');return}");
 s=once(s,"}catch{}finally{if(epoch===sessionEpoch){inFlight=false;","}catch{if(pb2353Native&&epoch===sessionEpoch&&pb2353Retry<4){clearTimeout(pb2353Timer);pb2353Timer=setTimeout(()=>{if(epoch===sessionEpoch)void load()},[500,1200,2500,5000][pb2353Retry++])}}finally{if(epoch===sessionEpoch){inFlight=false;");
 s=once(s,"sessionEpoch++;settings=null;loadedPath=null;","sessionEpoch++;clearTimeout(pb2353Timer);pb2353Retry=0;settings=null;loadedPath=null;");
 s=once(s,"window.addEventListener('focus',()=>void load());","window.addEventListener('focus',()=>{pb2353Retry=0;void load()});window.addEventListener('online',()=>{if(pb2353Native){pb2353Retry=0;void load()}});");
 return s;
}

export function patchNativeNav(s){
 if(s.includes('/* R2353 native account state */'))return s;
 s=once(s,"try{const saved=JSON.parse(sessionStorage.getItem('pb1126-desktop-tabs'));", "/* R2353 native account state */\n"+verifiedTabs.toString()+"\n try{const saved=JSON.parse(pb2344Native?'null':sessionStorage.getItem('pb1126-desktop-tabs'));");
 // Both existing consumers must reject the anonymous public response.
 const anchor="if(e.detail?.tabs){";
 if(s.split(anchor).length!==3)throw Error('R2353 expected two tab consumers');
 s=s.split(anchor).join("if(e.detail?.tabs&&(!pb2344Native||verifiedTabs(e.detail))){");
 s=once(s,"sessionStorage.setItem('pb1126-desktop-tabs',JSON.stringify(settings));","if(!pb2344Native)sessionStorage.setItem('pb1126-desktop-tabs',JSON.stringify(settings));");
 s=once(s,"crmVisibilityVerified=true;schedule();","crmVisibilityVerified=true;if(pb2344Native)document.documentElement.dataset.pb2353TabsVerified='1';schedule();");
 s=once(s,"window.addEventListener('photobridge-auth-session-changed',()=>{crmVisibilityVerified=false;schedule();});","window.addEventListener('photobridge-auth-session-changed',event=>{if(!pb2344Native||event.detail?.labRole!=='customer'){crmVisibilityVerified=false;delete document.documentElement.dataset.pb2353TabsVerified;}schedule();});");
 // Do not race hidden print/store applications for the legacy renderer/session.
 s=once(s,"function queueWarmPanels(){","function queueWarmPanels(){if(pb2344Native&&/\\bChrome\\/108\\./.test(navigator.userAgent))return;");
 s=once(s,"authenticated=true;settings=e.detail;queueWarmPanels();","authenticated=true;settings=e.detail;if(pb2344Native){pb2344AuthDenied=false;resumePanelDocuments()}else queueWarmPanels();");
 return s;
}

export function patchOfflineState(s){
 if(s.includes('/* R2353 verified navigation cache */'))return s;
 s=once(s,"const network=window.fetch.bind(window)","/* R2353 verified navigation cache */\n "+verifiedTabs.toString()+"\n const pb2353Native="+native+"\n const network=window.fetch.bind(window)");
 s=once(s,"const base=u.origin+u.pathname\n  let response","const base=u.origin+u.pathname\n  const nativeNav=pb2353Native&&u.pathname==='/api/photographer/navigation-tabs'\n  const navKey=u.href+'#verified-navigation-r2353'\n  let response");
 s=once(s,"const limited=AbortSignal.timeout(coldCatalog?12000:4500)","const limited=AbortSignal.timeout(storeSelect?8500:coldCatalog?12000:4500)");
 // A server-confirmed anonymous response is returned to its caller for retry,
 // not treated as an offline condition and never written over a verified cache.
 s=once(s,"const data=await response.clone().json()\n     // The real auth", "const data=await response.clone().json()\n     if(nativeNav&&secret!==await bridge.offlineKey())throw new TypeError('navigation_session_changed')\n     if(nativeNav&&!verifiedTabs(data))return response\n     // The real auth");
 s=once(s,"}else response=await network(input,init)\n  }catch(error){","}else{response=await network(input,init);if(nativeNav&&secret!==await bridge.offlineKey())throw new TypeError('navigation_session_changed')}\n  }catch(error){");
 s=once(s,"let key=u.href\n   if(id", "let key=nativeNav?navKey:u.href\n   if(id");
 s=once(s,"if(!saved||secret!==await bridge.offlineKey()||signal?.aborted)throw error", "if(!saved||secret!==await bridge.offlineKey()||signal?.aborted)throw error\n   if(nativeNav&&!verifiedTabs(await saved.clone().json()))throw error");
 s=once(s,"await store(u.href,secret,null)\n    if(select)","await store(nativeNav?navKey:u.href,secret,null)\n    if(select)");
 s=once(s,"const keys=new Set([u.href])", "if(nativeNav&&!verifiedTabs(await response.clone().json()))return response\n   const keys=new Set([nativeNav?navKey:u.href])");
 return s;
}

// Selection is view-only and idempotent. Never retry a reservation/payment,
// a 401/403/404 or a superseded selection. Keep the first attempt alive longer.
export async function selectWithRetry(request,current,pause,online){
 for(let i=0;i<2;i++){
  if(!current())return false;
  try{const result=await request();if(result===null||result?.error||result?.ok===false)throw {status:0,error:'invalid_selection_response'};return current()}catch(error){
   const status=Number(error?.status||0);
   if(i||!current()||!online()||!(status===0||status>=500||[408,425,429].includes(status)))throw error;
   await pause(500);
  }
 }
 return false;
}
export function patchStore(s){
 if(s.includes('/* R2353 stable store selection */'))return s;
 const start='let shopLoadToken=0,shopSelectionEpoch=0;async function selectShop(id,openEquipment=false){';
 s=once(s,start,'/* R2353 stable store selection */\n'+selectWithRetry.toString()+"\nlet pb2353Selecting=false;const pb2353NativeSelect="+native+"&&new URLSearchParams(location.search).get('pbDesktopFrameStore')==='1';\n"+start+"if(pb2353NativeSelect&&pb2353Selecting)return;");
 const call="await api('/api/customer/equipment-rental/shops/'+encodeURIComponent(id)+'/select',{method:'POST',body:'{}'})";
 s=once(s,call,"if(pb2353NativeSelect){pb2353Selecting=true;try{msg('در حال ورود به فروشگاه…',true);if(!await selectWithRetry(()=>api('/api/customer/equipment-rental/shops/'+encodeURIComponent(id)+'/select',{method:'POST',body:'{}'}),()=>selectionEpoch===shopSelectionEpoch,ms=>new Promise(r=>setTimeout(r,ms)),()=>navigator.onLine))return;}finally{pb2353Selecting=false}}else "+call);
 s=once(s,"catch(e){if(e?.status===403)return msg('دسترسی این فروشگاه برای حساب شما فعال نیست.');","catch(e){if(selectionEpoch!==shopSelectionEpoch)return;if(e?.status===403)return msg('دسترسی این فروشگاه برای حساب شما فعال نیست.');");
 return s;
}
