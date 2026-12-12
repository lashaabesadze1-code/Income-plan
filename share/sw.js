var V="finance-share-v1";
var CORE=["./","./index.html","./local-runtime.js","./manifest.webmanifest","./icon-192.png","./icon-512.png","./apple-touch-icon.png"];
self.addEventListener("install",function(e){ e.waitUntil(caches.open(V).then(function(c){return c.addAll(CORE)}).then(function(){return self.skipWaiting()})) });
self.addEventListener("activate",function(e){
  e.waitUntil(caches.keys().then(function(ks){return Promise.all(ks.filter(function(k){return k!==V}).map(function(k){return caches.delete(k)}))}).then(function(){return self.clients.claim()}));
});
self.addEventListener("fetch",function(e){
  var r=e.request; if(r.method!=="GET") return;
  var u=new URL(r.url);
  var ext=u.origin!==location.origin;
  if(ext&&!/(fonts\.googleapis\.com|fonts\.gstatic\.com|cdnjs\.cloudflare\.com)$/.test(u.hostname)) return;
  e.respondWith(caches.open(V).then(function(c){
    return c.match(r,{ignoreSearch:!ext}).then(function(hit){
      var net=fetch(r).then(function(res){ if(res&&(res.ok||res.type==="opaque")) c.put(r,res.clone()); return res }).catch(function(){ return null });
      if(hit){ e.waitUntil(net); return hit }
      return net.then(function(res){ return res||(r.mode==="navigate"?c.match("./index.html"):Response.error()) });
    });
  }));
});
