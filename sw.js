self.addEventListener('install',event=>{self.skipWaiting();});
self.addEventListener('activate',event=>{event.waitUntil(self.clients.claim());});
self.addEventListener('push',event=>{
  let data={title:'TAZKIRA',body:'A new story is waiting for you.',url:'/'};
  try{if(event.data)data={...data,...event.data.json()};}catch(e){}
  event.waitUntil(self.registration.showNotification(data.title||'TAZKIRA',{
    body:data.body||'A new story is waiting for you.',
    icon:'/favicon.ico',
    badge:'/favicon.ico',
    data:{url:data.url||'/'}
  }));
});
self.addEventListener('notificationclick',event=>{
  event.notification.close();
  const target=new URL(event.notification.data?.url||'/',self.location.origin).href;
  event.waitUntil((async()=>{
    const windows=await self.clients.matchAll({type:'window',includeUncontrolled:true});
    for(const client of windows){if(new URL(client.url).origin===self.location.origin){await client.navigate(target);return client.focus();}}
    return self.clients.openWindow(target);
  })());
});