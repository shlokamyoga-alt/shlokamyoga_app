// Never cache authenticated HTML, API responses or Zoom links.
self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()));
self.addEventListener('fetch',event=>{
 if(event.request.mode==='navigate'&&new URL(event.request.url).pathname==='/learn')event.respondWith(fetch(event.request).catch(()=>new Response('<!doctype html><html lang="en"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="theme-color" content="#164b38"><title>Shlokam Yoga</title><body style="margin:0;background:#f7f5ef;color:#164b38;font:17px/1.7 system-ui;display:grid;min-height:100vh;place-items:center"><main style="max-width:360px;padding:28px;text-align:center"><p style="letter-spacing:3px;font-size:12px">SHLOKAM YOGA</p><h1>Let’s reconnect.</h1><p>Connect to the internet to sign in and join your live yoga class.</p><button onclick="location.reload()" style="background:#164b38;color:white;border:0;border-radius:10px;padding:14px 26px;font:inherit">Try again</button></main></body></html>',{status:503,headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'}})));
});
