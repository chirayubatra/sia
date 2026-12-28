// Sia: only public app assets are cached, never children's drawings or answers.
const ROOT=new URL('./',self.location.href);
const PREFIX='sia-mvp-'+ROOT.pathname+'-';
const CACHE=PREFIX+'cloud-v1-20261226';
const ASSETS=["./","./index.html","./manifest.webmanifest","./styles.css","./app.js?v=cloud1","./demo.js","./fast-sketch.js","./learning-library.js","./learning-generation.js","./browser-tutor.js","./cloud-tutor.js","./cloud-topics.js","./browser-sketch.js","./browser-sketch-worker.js","./quickdraw-inference.js","./tflite-flatbuffer.js","./model-data/quickdraw_model_int8.tflite","./model-data/labels.txt","./model-data/NOTICE.txt","./model-data/LICENSE-APACHE-2.0.txt","./icon-192.png","./icon-512.png"];
const URLS=new Set(ASSETS.map(x=>new URL(x,ROOT).href));
self.addEventListener('install',event=>event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(ASSETS)).then(()=>self.skipWaiting())));
self.addEventListener('activate',event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith(PREFIX)&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',event=>{
 const request=event.request,url=new URL(request.url);
 if(request.method!=='GET'||url.origin!==ROOT.origin||!url.pathname.startsWith(ROOT.pathname))return;
 if(request.mode==='navigate'){
  event.respondWith(fetch(request).catch(async()=>await caches.match(new URL('./index.html',ROOT).href)||Response.error()));
 }else if(URLS.has(url.href)){
  event.respondWith(caches.match(request).then(cached=>cached||fetch(request)));
 }
});
