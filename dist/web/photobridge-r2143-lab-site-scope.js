(()=>{'use strict';
 const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
 function read(){
  try{
   const raw=sessionStorage.getItem('photobridge_admin_impersonation'),token=sessionStorage.getItem('lablink_test_session');
   if(!raw&&!token)return null;
   const meta=JSON.parse(raw||'null');
   if(meta?.role!=='lab'||!uuid.test(meta.labId||'')||!/^[A-Za-z0-9_-]{43}$/.test(token||''))return {invalid:true};
   return {token,labId:String(meta.labId).toLowerCase()};
  }catch{return {invalid:true}}
 }
 function headers(scope){if(!scope)return {};if(scope.invalid)throw Error('حساب موقت معتبر نیست؛ از پنل ادمین دوباره وارد همین لابراتوار شوید.');
  return {authorization:'Bearer '+scope.token,'x-photobridge-portal':'lab','x-photobridge-impersonation':'1','x-photobridge-impersonation-lab-id':scope.labId};
 }
 function post(path,scope,target='_self'){
  if(!['/lab/site-editor','/lab/site-preview'].includes(path)||!scope||scope.invalid)throw Error('مسیر ویرایش یا حساب موقت معتبر نیست.');
  const form=document.createElement('form');form.method='POST';form.action=path;form.target=target;form.hidden=true;
  for(const [name,value] of Object.entries({token:scope.token,labId:scope.labId})){const input=document.createElement('input');input.type='hidden';input.name=name;input.value=value;form.append(input)}
  document.body.append(form);try{form.submit()}catch(error){form.remove();throw error}setTimeout(()=>form.remove(),1000);
 }
 window.PBLabSiteScope={read,headers,post};
 if(location.pathname.startsWith('/lab')&&location.pathname!=='/lab/site-editor'){
  document.addEventListener('click',event=>{
   const link=event.target.closest?.('a[href]');if(!link)return;
   const url=new URL(link.href,location.href);if(url.origin!==location.origin||url.pathname!=='/lab/site-editor')return;
   const scope=read();if(!scope)return;
   event.preventDefault();event.stopImmediatePropagation();
   if(scope.invalid){alert('حساب موقت معتبر نیست؛ از پنل ادمین دوباره وارد همین لابراتوار شوید.');return}
   post('/lab/site-editor',scope);
  },true);
 }
})();
