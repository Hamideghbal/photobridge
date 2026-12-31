import fs from 'node:fs';
const file='dist/web/assets/index-UIRefine-v655-r84.js',api='dist/api/server.js';
function edit(src,anchor,code){
 if(src.split(anchor).length!==2)throw Error('R2402 unexpected anchor '+anchor.slice(0,65));
 return src.replace(anchor,()=>code)
}
function positionBanner(){
 let queued=false,observer,prior;
 const sync=()=>{
  queued=false;
  const banner=document.querySelector('.photographerCollaborationAlert');
  if(!banner){if(prior)observer?.disconnect();prior=null;return}
  if(banner!==prior){observer?.disconnect();prior=banner}
  const headers=document.querySelectorAll('.photographerWorkspaceBar,.photographerThirdHeaderHost,.photographerSingleHeader,.r1955ThirdHeader,.photographerPrintModeUtilityCluster,.photographerThirdHeaderHost > *');
  let bottom=0;
  for(const h of headers){
   const r=h.getBoundingClientRect();
   if(r.height>0&&r.bottom>0&&r.top<innerHeight*.45&&r.height<innerHeight*.55&&getComputedStyle(h).visibility!=='hidden'){
    bottom=Math.max(bottom,r.bottom);if(observer)observer.observe(h)
   }
  }
  if(!bottom)return;
  const style=banner.style;
  for(const [key,val] of Object.entries({position:'fixed',top:Math.ceil(bottom+8)+'px',left:'18px',right:'18px',width:'auto',margin:'0',transform:'none','z-index':'9990'})){
   if(style.getPropertyValue(key)!==val)style.setProperty(key,val,'important')
  }
 };
 const update=()=>{if(!queued){queued=true;requestAnimationFrame(sync)}};
 if(window.ResizeObserver)observer=new ResizeObserver(update);
 new MutationObserver(update).observe(document.documentElement,{childList:true,subtree:true});
 window.addEventListener('resize',update);window.addEventListener('scroll',update,true);update()
}
async function openChat(d){
 const uuid=/^[a-f0-9-]{36}$/i;
 if(!uuid.test(d.id)||!uuid.test(d.lab))return false;
 const seq=window.pb2402seq=(window.pb2402seq||0)+1;
 for(let i=0;i<60&&seq===window.pb2402seq;i++){
  if(i%12===0)window.dispatchEvent(new CustomEvent('pb2402-open-chat',{detail:d}));
  await new Promise(resolve=>setTimeout(resolve,200));
  const bubble=document.querySelector('.chatDock:not(.collapsed) [data-pb-chat-id="'+d.id+'"]');
  if(bubble&&seq===window.pb2402seq){
   bubble.scrollIntoView({block:'center'});
   bubble.animate?.([{outline:'3px solid #4285ff'},{outline:'3px solid transparent'}],{duration:3500});
   return true
  }
 }
 return false
}
function hook(){
 x.useEffect(()=>{
  let active=true;
  if(t==='customer')try{
   const item=JSON.parse(sessionStorage.getItem('pb2402pending'));
   if(item&&item.owner===a.user.userId&&Date.now()-item.at<60000&&item.lab===String(a.lab?.id||a.user.labId)){
    sessionStorage.removeItem('pb2402pending');setTimeout(()=>window.pb2402ShowChat(item),150)
   }
  }catch{}
  async function open(event){
   const d=event.detail;
   if(!d||d.role!==t)return;
   if(String(d.lab)!==String(a.lab?.id||a.user.labId)){
    if(t==='customer'&&!d.switching&&pb2272ValidId(d.lab)){
      d.switching=true;
      try{
       const home=await Me('/api/customer/labs');
       if(!active||!home.memberships?.some(row=>row.id===d.lab&&row.active))return;
       await Me('/api/customer/labs/'+d.lab+'/select',{method:'POST',body:'{}'});
       if(!active)return;
       sessionStorage.setItem('pb2402pending',JSON.stringify({...d,owner:a.user.userId,at:Date.now()}));
       location.reload()
      }catch{}
    }
    return
   }
   try{
    if(t==='lab'){
     const contact=(await ae()).find(row=>String(row.id)===d.thread);
     if(!active||!contact)return;
     p(false);m(contact);if(c?.id!==contact.id)y('')
    }
    if(!active)return;
    r(false);
   }catch{}
  }
  window.addEventListener('pb2402-open-chat',open);
  return ()=>{active=false;window.removeEventListener('pb2402-open-chat',open)}
 },[pbAccount,t,c?.id]);
}
let s=fs.readFileSync(file,'utf8'),b=fs.readFileSync(api,'utf8');
if(!s.includes('/* PB2402 */')){
 const anchor='pbLive.current.scope=pbScope;pbLive.current.account=pbAccount;';
 s=edit(s,anchor,anchor+hook.toString().slice(hook.toString().indexOf('{')+1,-1));
 const bubble='className:"chatMessages",children:f.length?f.map(ie=>e.jsxs("div",{className:"bubble "';
 s=edit(s,bubble,bubble.replace('{className:"bubble "', '{"data-pb-chat-id":ie.id,className:"bubble "'));
 const cb='if(!pb2272ValidId(next?.lab))return;';
 s=edit(s,cb,cb+`
  if(pb2272ValidId(next.chatId)){
    void window.pb2402ShowChat({role:'customer',lab:next.lab,id:next.chatId}).then(ok=>{
     if(!ok)setError('باز کردن این گفتگو انجام نشد. لابراتوار را بررسی کنید.')
    });return
  }`);
 s+='\n;window.pb2402ShowChat='+openChat.toString()+';\n';
 s+='\n;/* PB2402 */('+positionBanner.toString()+')();\n';
 fs.writeFileSync(file,s)
}
if(!b.includes('function pb2402ChatNotice(')){
 const post='[labId, a.userId, labChat[1], message]);';
 b=edit(b,post,post+'\n            await pb2402ChatNotice(labId,labChat[1],q.rows[0]);');
 const incoming='[labId, a.userId, message]);\n            notifyLabManagerSms';
 b=edit(b,incoming,incoming.replace('notifyLabManagerSms','await pb2405CustomerChatNotice(labId,a.userId,q.rows[0]);\n            notifyLabManagerSms'));
 const voice='store:pb1402StoreVoice,remove:pb1402RemoveVoice});return sendJson(res,201,{message})';
 b=edit(b,voice,voice.replace('return sendJson','if(req.url.split("?")[0]==="/api/customer/chat/voice")await pb2405CustomerChatNotice(labId,customerId,message);else await pb2402ChatNotice(labId,customerId,message);return sendJson'));
 const query='WHERE cm.lab_id=$1 AND cm.customer_id=$2 ORDER BY cm.created_at ASC LIMIT 500`' + ', [labId, a.userId]);';
 if(b.includes(query)){
   const start=b.indexOf(query),end=b.indexOf('\n        }',start);
   const block=b.slice(start,end);
   b=edit(b,block,block.replace('ASC LIMIT','DESC LIMIT').replace('voiceRows(q.rows,','voiceRows(q.rows.reverse(),'));
 }
 b+=`
async function pb2405CustomerChatNotice(labId,customerId,row){
 if(!row?.id||!customerId||row.sender_id!==customerId)return;
 try{
  await pool.query("INSERT INTO system_notifications(recipient_lab_id,event_key,title,message,metadata) SELECT $1,'customer_chat_message','پیام از '||COALESCE(u.name,'عکاس'),$2,$3::jsonb FROM users u WHERE u.id=$4",
  [labId,String(row.message||'پیام صوتی').slice(0,4000),JSON.stringify({labId,customerId,chatId:row.id,chat:true}),customerId]);
 }catch(e){console.error('Customer chat notice storage failed',e.code)}
}
async function pb2402ChatNotice(labId,customerId,row){
 if(!row?.id||!customerId)return;
 try{
  await pool.query("INSERT INTO system_notifications(recipient_user_id,event_key,title,message,metadata) SELECT $1,'lab_chat_message','پیام از '||COALESCE(l.name,'لابراتوار'),$2,$3::jsonb FROM labs l WHERE l.id=$4",
  [customerId,String(row.message||'پیام صوتی').slice(0,4000),JSON.stringify({labId,chatId:row.id,chat:true}),labId]);
 }catch(e){console.error('Chat notice storage failed',e.code)}
}
`;
 fs.writeFileSync(api,b)
}

