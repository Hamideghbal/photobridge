/* Dedicated marketer PWA scope; never caches account or order data. */
self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()));
self.addEventListener('fetch',()=>{});
self.addEventListener('notificationclick',event=>{
 event.notification.close();
 event.waitUntil((async()=>{
  const target='/lab/marketer?app=marketer#requests';
  const windows=await self.clients.matchAll({type:'window',includeUncontrolled:true});
  for(const client of windows){
   const url=new URL(client.url);
   if(url.origin===self.location.origin&&url.pathname==='/lab/marketer'){
    try{await client.focus();await client.navigate(target);return}catch{}
   }
  }
  await self.clients.openWindow(target);
 })());
});
