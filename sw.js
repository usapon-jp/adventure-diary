const cacheName='adventure-diary-v4'
const files=['./','index.html','book.svg','icon.png','app.webmanifest','reader.js','style.css','cloud.js','editor.js','client.js','vendor.js','mac.css','mac.js','mac.html'].map(s=>new URL(s,self.registration.scope).href)
self.oninstall=e=>e.waitUntil(caches.open(cacheName).then(c=>c.addAll(files)).then(()=>self.skipWaiting()))
self.onactivate=e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('adventure-diary-v')&&k!==cacheName).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))
self.onfetch=e=>{
 const url=new URL(e.request.url);url.hash=''
 if(e.request.method==='GET'&&files.includes(url.href))e.respondWith(caches.open(cacheName).then(async c=>(await c.match(url.href))||fetch(e.request)))
}
// Wake an existing launcher tab once when upgrading from the old link-only build.
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 for(const tab of await self.clients.matchAll({type:'window',includeUncontrolled:true})){
  const u=new URL(tab.url)
  if(u.href.startsWith(self.registration.scope)&&!u.search&&u.hash.startsWith('#mac='))await tab.navigate(tab.url)
 }
})()))
