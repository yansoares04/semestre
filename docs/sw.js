// Os dados e as requisições de conta nunca são armazenados no cache.
self.addEventListener('install',()=>self.skipWaiting())
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()))
self.addEventListener('fetch',event=>{
 if(event.request.mode==='navigate') event.respondWith(fetch(event.request).catch(()=>new Response('<html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Semestre</title><h2>Sem conexão</h2><p>Conecte-se à internet para acessar o Semestre.</p><a href="./">Tentar novamente</a></html>',{headers:{'Content-Type':'text/html;charset=utf-8'}})))
})
