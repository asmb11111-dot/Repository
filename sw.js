const V='jard-v4',F=['./','index.html','app.js','xlsx.full.min.js','manifest.json','icon-192.png','icon-512.png','ocr/tesseract.min.js','ocr/worker.min.js','ocr/tesseract-core-lstm.wasm.js','ocr/tesseract-core-simd-lstm.wasm.js','ocr/eng.traineddata.gz'];
self.addEventListener('install',e=>e.waitUntil(caches.open(V).then(c=>c.addAll(F.map(u=>new Request(u,{cache:'reload'})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('jard-')&&x!==V).map(x=>caches.delete(x)))).then(()=>clients.claim())));
self.addEventListener('fetch',e=>{if(e.request.method==='GET')e.respondWith(caches.match(e.request,{ignoreSearch:true}).then(r=>r||fetch(e.request)))});
