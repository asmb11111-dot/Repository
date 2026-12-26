const $=s=>document.querySelector(s);
let cf='todo', lf='no', S={items:[],log:[]}, tab='count', sel=null, last=null, map=new Map(), db, canSave=true;

// التخزين
const open=()=>new Promise((ok,no)=>{const r=indexedDB.open('jard',1);r.onupgradeneeded=()=>r.result.createObjectStore('s');r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});
const load=()=>new Promise((ok,no)=>{const r=db.transaction('s').objectStore('s').get('state');r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});
function save(){
  if(!canSave)return;
  const fail=()=>alert('تعذر الحفظ. صدّر البيانات إلى Excel الآن.');
  try{const t=db.transaction('s','readwrite');t.objectStore('s').put(S,'state');t.onerror=t.onabort=fail}catch(e){fail()}
}
const reindex=()=>{map=new Map();S.items.forEach(it=>it.bc.forEach(b=>map.set(b.b,{it,n:b.n})))};
const byCode=c=>S.items.find(i=>i.code===c);
const clean=s=>String(s??'').replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d)).trim();
const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));

// أصوات
let ac;
function beep(ok){
  try{ac=ac||new AudioContext();ac.resume();const o=ac.createOscillator(),g=ac.createGain();o.frequency.value=ok?1200:220;o.type=ok?'sine':'square';g.gain.value=.15;o.connect(g).connect(ac.destination);o.start();o.stop(ac.currentTime+(ok?.08:.45))}catch(e){}
  navigator.vibrate&&navigator.vibrate(ok?40:[200,80,200]);
}

// العرض
const coll=new Intl.Collator(['ar','en'],{numeric:true,sensitivity:'base'});
// الترتيب: الموقع ثم الشركة (أو الاسم إن لم توجد) ثم الكود
const byLoc=(a,b)=>(!a.loc-!b.loc)||coll.compare(a.loc||'',b.loc||'')||coll.compare(a.co||a.name,b.co||b.name)||coll.compare(a.code,b.code);
const shown=i=>!(S.hideZero&&i.sys===0&&!(i.qty>0));
const NONE='\u0001';
const inLoc=i=>!S.loc||(S.loc===NONE?!i.loc:i.loc===S.loc);
// تجاهل المسافات والشرطات وحالة الأحرف واختلاف الهمزات
const norm=s=>clean(s).toLowerCase().replace(/[\s\-_.\/\\]/g,'').replace(/[أإآ]/g,'ا').replace(/ة/g,'ه').replace(/ى/g,'ي');
const hay=i=>[i.code,i.name,i.co,i.loc,...i.bc.map(b=>b.b)].map(norm).join('|');
const find=(q,all)=>{q=norm(q);return S.items.filter(i=>(all||shown(i))&&(!q||hay(i).includes(q))).sort(byLoc)};
const info=i=>[i.loc?'الموقع: '+i.loc:'',i.co?'الشركة: '+i.co:'',i.name].filter(Boolean).map(esc).join('<br>');
// أصناف الموقع المختار، وإن لم يوجد المطلوب فيه نبحث في كل المواقع
function scoped(q){const all=find(q),a=all.filter(inLoc);return q&&!a.length?all:a}

const bars=s=>'<div class="bars">'+[...String(s)].slice(0,30).map(c=>{const n=c.charCodeAt(0);return `<i style="width:${1+n%3}px;margin-right:${1+(n>>2)%3}px"></i><i style="width:${1+(n>>1)%2}px;margin-right:2px"></i>`}).join('')+'</div>';
function locBar(){
  const locs=[...new Set(S.items.map(i=>i.loc||''))].filter(Boolean).sort(coll.compare);
  if(S.loc&&S.loc!==NONE&&!locs.includes(S.loc))S.loc='';
  $('#loc').innerHTML='<option value="">كل المواقع</option>'+locs.map(l=>`<option value="${esc(l)}">${esc(l)}</option>`).join('')+(S.items.some(i=>!i.loc)&&locs.length?`<option value="${NONE}">بدون موقع</option>`:'');
  $('#loc').value=S.loc||'';
  const a=S.items.filter(i=>inLoc(i)&&shown(i)),k=a.filter(i=>tab==='link'?i.bc.length:i.counted).length;
  $('#prog').textContent=(tab==='link'?'تم ربط ':'تم جرد ')+k+' من '+a.length;
  $('#pgb i').style.width=(a.length?k*100/a.length:0)+'%';
}
const chip=(id,v,n={})=>document.querySelectorAll(id+' button').forEach(b=>{b.classList.toggle('on',b.dataset.f===v);b.querySelector('b').textContent=n[b.dataset.f]??''});
function render(){
  $('#showZero').checked=!S.hideZero;
  $('#locRow').hidden=$('#loc').hidden=$('#pgb').hidden=!(tab==='count'||tab==='link');
  $('#title').textContent={count:'جرد المخزون',link:'ربط الباركود',items:'الأصناف',data:'الملفات'}[tab];
  const here=S.items.filter(i=>inLoc(i)&&shown(i));
  locBar();
  if(tab==='count'){
    const t=$('#tag');t.className='tag'+(last&&last.unknown?' bad':'');
    if(!S.items.length)t.innerHTML='<div class="code" dir="rtl">ابدأ برفع ملف الأصناف</div><p>من تبويب «الملفات» بالأسفل.</p>';
    else if(!last)t.innerHTML='<div class="code" dir="rtl">امسح أي باركود</div><p>ستظهر هنا بيانات الصنف وكميته.</p>';
    else if(last.unknown)t.innerHTML=`<div>باركود غير معروف</div><div class="code">${esc(last.unknown)}</div><p><button class="alt" style="color:#fff;border-color:#fff" id="assign">اربطه بصنف</button></p>`;
    else{const i=last.it,d=i.sys!=null&&i.counted?+(i.qty-i.sys).toFixed(3):0;
      t.innerHTML=(inLoc(i)?'':`<div class="warn">تنبيه: هذا الصنف من موقع آخر (${esc(i.loc||'بدون موقع')})</div>`)+`<div class="ok">${i.counted?'✓ مجرود':'لم يُجرد'}</div><div class="code" dir="ltr">${esc(i.code)}</div><div class="mut">${info(i)}</div><div class="step"><button data-step="1" aria-label="زيادة">+</button><button class="n" id="editQty" aria-label="تعديل الكمية">${i.qty}</button><button data-step="-1" aria-label="إنقاص">−</button></div><div class="mut">${i.sys!=null?'رصيد النظام '+i.sys:''}</div>${d?`<div class="diff">${d>0?'زائد':'ناقص'} ${Math.abs(d)}</div>`:''}`}
    const dn=here.filter(i=>i.counted).length;chip('#cf',cf,{todo:here.length-dn,done:dn});
    list('#countList',scoped($('#countSearch').value).filter(i=>cf==='all'||(cf==='done')===!!i.counted));
  }
  if(tab==='link'){
    const i=sel&&byCode(sel);
    $('#linkTag').innerHTML=i?`<div class="code">${esc(i.code)}</div><div>${info(i)}</div><div class="scanbox">امسح الباركود الآن</div>${i.bc.map(b=>`<div class="bc"><span dir="ltr">${esc(b.b)} ×${b.n}</span><button data-un="${esc(b.b)}">فك الربط</button></div>`).join('')}`:'<div class="code" dir="rtl">اختر صنفاً من القائمة</div><p>ثم امسح الباركود الخاص به.</p>';
    const ln=here.filter(i=>i.bc.length).length;chip('#lf',lf,{yes:ln,no:here.length-ln});
    const pk=$('#pack').value,oth=!$('#packBox').hidden;document.querySelectorAll('[data-pack]').forEach(b=>b.classList.toggle('on',oth?b.dataset.pack==='other':b.dataset.pack===pk));
    list('#linkList',scoped($('#linkSearch').value).filter(x=>lf==='all'||(lf==='yes')===!!x.bc.length));
  }
  if(tab==='items'){
    const f=$('#filter').value;
    list('#itemList',find($('#itemSearch').value).filter(i=>f==='all'||(f==='done'&&i.counted)||(f==='todo'&&!i.counted)||(f==='linked'&&i.bc.length)||(f==='nobc'&&!i.bc.length)||(f==='diff'&&i.counted&&i.sys!=null&&i.qty!==i.sys)));
  }
  if(tab==='data')$('#stats').innerHTML=`<span>الأصناف: <b>${S.items.length}</b></span><span>مربوطة بباركود: <b>${S.items.filter(i=>i.bc.length).length}</b></span><span>تم جردها: <b>${S.items.filter(i=>i.counted).length}</b></span>`;
}
function list(el,a){
  let head=null;
  $(el).innerHTML=a.slice(0,200).map(i=>{
    const g=[S.loc?'':i.loc,i.co].filter(Boolean).join(' · ');
    const h=g!==head&&g?`<li class="grp">${esc(g)}</li>`:'';head=g;
    const st=el==='#linkList'?(i.code===sel?'sel':i.bc.length?'done':''):(!i.counted?'':i.sys!=null&&i.qty!==i.sys?'diffr':'done');
    return h+`<li data-code="${esc(i.code)}" class="${st}"><div><b><bdi>${esc(i.code)}</bdi></b><div class="mut">${esc(i.name)}</div></div><div>${el==='#linkList'?(i.bc.length?'✓ مربوط':''):`<bdi dir="ltr">${i.counted?i.qty:'—'}${i.sys!=null?' / '+i.sys:''}</bdi>`}</div></li>`}).join('')+(a.length>200?`<li class="mut">يظهر أول 200 من ${a.length}. استخدم البحث.</li>`:'');
}

// الجرد والربط
function add(it,d,bc){
  it.qty=+(it.qty+d).toFixed(3);it.counted=true;it.at=new Date().toISOString();
  S.log.push({code:it.code,bc:bc||'',d,t:it.at});last={it,bc};save();render();
}
function link(code,bc,n){
  const hit=map.get(bc);
  if(hit&&hit.it.code!==code){beep(false);alert(`هذا الباركود مربوط بالصنف ${hit.it.code}. احذفه منه أولاً.`);return false}
  const it=byCode(code);
  if(hit)it.bc.find(b=>b.b===bc).n=n;else it.bc.push({b:bc,n});
  reindex();save();beep(true);return true;
}
function scan(raw){
  const bc=clean(raw);if(!bc)return;
  if($('#dlg').open||$('#menu').open){beep(false);return}
  if(!S.items.length){beep(false);return}
  if(tab==='link'){
    if(!sel){beep(false);alert('اختر الصنف أولاً ثم امسح الباركود.');return}
    const n=Math.max(1,parseInt($('#pack').value)||1);
    if(link(sel,bc,n)){
      $('#pack').value=1;$('#packBox').hidden=true;
      if($('#auto').checked){
        const all=S.items.filter(i=>inLoc(i)||i.code===sel).sort(byLoc),k=all.findIndex(i=>i.code===sel);
        const next=[...all.slice(k+1),...all.slice(0,k)].find(i=>!i.bc.length&&shown(i));
        if(next)sel=next.code;
      }
      render();
    }
    return;
  }
  if(tab!=='count')go('count');
  const hit=map.get(bc);
  if(!hit){last={unknown:bc};beep(false);render();return}
  beep(true);add(hit.it,hit.n,bc);
  if(!inLoc(hit.it))setTimeout(()=>beep(false),150);
}

// قارئ الباركود يعمل كلوحة مفاتيح. نقرأ المفتاح الفعلي حتى لا تؤثر لغة لوحة المفاتيح.
let buf='',lastKey=0,timer,fast=0;
document.addEventListener('keydown',e=>{
  const el=e.target;
  if(el.matches('input:not([type=checkbox]),select,textarea')){
    if(e.key==='Enter'){
      if(el.id==='manual'){e.preventDefault();manual()}
      else if(/Search$/.test(el.id)){e.preventDefault();if(map.has(clean(el.value))){const v=el.value;el.value='';el.blur();scan(v)}else el.blur()}
    }
    return;
  }
  if(e.ctrlKey||e.altKey||e.metaKey)return;
  const now=Date.now();
  if(now-lastKey>300){buf='';fast=0}else if(now-lastKey<60)fast++;
  lastKey=now;clearTimeout(timer);
  if(e.key==='Enter'||e.key==='Tab'){
    if(buf){e.preventDefault();const v=buf;buf='';scan(v)}
    return;
  }
  let c=null,m;
  if(m=/^(?:Digit|Numpad)(\d)$/.exec(e.code))c=e.shiftKey?e.key:m[1];
  else if(m=/^Key([A-Z])$/.exec(e.code))c=(e.shiftKey!==e.getModifierState('CapsLock'))?m[1]:m[1].toLowerCase();
  else if(e.key.length===1)c=e.key;
  if(c===null)return;
  e.preventDefault();buf+=c;
  // للقارئات التي لا ترسل Enter
  timer=setTimeout(()=>{if(buf.length>=4&&fast>=buf.length-2){const v=buf;buf='';scan(v)}},250);
},true);

function manual(){const v=$('#manual').value;$('#manual').value='';$('#menu').close();scan(v)}
function dialog(html){const d=$('#dlg');d.innerHTML=html+'<div class="row"><button class="alt" id="close">إغلاق</button></div>';d.showModal()}
function qtyDialog(it){
  dialog(`<h3>${esc(it.code)}</h3><p>${esc(it.name)}</p><label>الكمية المجرودة<input id="q" type="number" step="any" min="0" inputmode="decimal" value="${it.qty}"></label><button id="okQ">احفظ الكمية</button>${it.counted?'<button class="danger" id="uncount">إلغاء جرد الصنف</button>':''}`);
  if(it.counted)$('#uncount').onclick=()=>{if(!confirm('إعادة الصنف إلى «لم يُجرد»؟ يبقى الباركود مربوطاً.'))return;
    it.qty=0;it.counted=false;it.at='';S.log=S.log.filter(l=>l.code!==it.code);if(last?.it===it)last=null;$('#dlg').close();save();render()};
  const ok=()=>{const s=clean($('#q').value),v=Number(s);
    if(s===''||!(v>=0)||s.length>7){beep(false);alert('اكتب كمية صحيحة.');return}
    $('#dlg').close();add(it,+(v-it.qty).toFixed(3))};
  $('#okQ').onclick=ok;$('#q').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();ok()}};
}
function assignDialog(bc){
  dialog(`<h3 dir="ltr">${esc(bc)}</h3><input id="as" placeholder="ابحث بكود الصنف أو الاسم"><ul id="asList"></ul>`);
  const draw=()=>list('#asList',find($('#as').value,true));
  $('#as').oninput=draw;draw();
  $('#asList').onclick=e=>{const li=e.target.closest('li[data-code]');if(!li)return;const code=li.dataset.code;
    if(confirm(`ربط الباركود بالصنف ${code} وإضافة 1 للكمية؟`)&&link(code,bc,1)){$('#dlg').close();add(byCode(code),1,bc)}};
}
function report(){
  const a=S.items.filter(i=>inLoc(i)&&shown(i)).sort(byLoc),todo=a.filter(i=>!i.counted),diff=a.filter(i=>i.counted&&i.sys!=null&&i.qty!==i.sys);
  const rows=(x,f)=>x.length?'<ul>'+x.slice(0,200).map(i=>`<li><div><b>${esc(i.code)}</b><div class="mut">${esc(i.name)}</div></div><span>${f(i)}</span></li>`).join('')+'</ul>':'<p class="mut">لا يوجد.</p>';
  dialog(`<h3>ملخص ${esc(!S.loc?'كل المواقع':S.loc===NONE?'بدون موقع':S.loc)}</h3><h4>لم يُجرد: ${todo.length}</h4>${rows(todo,i=>i.sys!=null?'رصيده '+i.sys:'')}<h4>فيه فرق: ${diff.length}</h4>${rows(diff,i=>`<bdi dir="ltr">${i.qty-i.sys>0?'+':''}${+(i.qty-i.sys).toFixed(3)}</bdi>`)}`);
}
function pickItem(c){if(tab==='link'){sel=c;render();scrollTo(0,0)}else qtyDialog(byCode(c))}

// البحث بالصوت
let rec;
function voice(id,btn){
  const R=window.SpeechRecognition||window.webkitSpeechRecognition;
  if(!R){alert('البحث بالصوت غير مدعوم في هذا المتصفح. استخدم Chrome.');return}
  if(rec){rec.abort();return}
  rec=new R();rec.lang='ar-SA';btn.classList.add('live');
  rec.onresult=e=>{const el=$('#'+id);el.value=clean(e.results[0][0].transcript).replace(/[.؟?]+$/,'');render()};
  rec.onerror=e=>{if(e.error!=='aborted')alert(e.error==='not-allowed'?'اسمح للتطبيق باستخدام الميكروفون.':e.error==='network'?'البحث بالصوت يحتاج إلى إنترنت.':'لم أسمع شيئاً، حاول مرة أخرى.')};
  rec.onend=()=>{rec=null;btn.classList.remove('live')};
  rec.start();
}

// قراءة رقم الصنف بالكاميرا (تعمل دون إنترنت)
let worker;
async function getWorker(){
  if(worker)return worker;
  if(!window.Tesseract)await new Promise((ok,no)=>{const s=document.createElement('script');s.src='ocr/tesseract.min.js';s.onload=ok;s.onerror=no;document.head.append(s)});
  const base=new URL('ocr/',location.href).href;
  const w=await Tesseract.createWorker('eng',1,{workerPath:base+'worker.min.js',corePath:base.slice(0,-1),langPath:base.slice(0,-1),workerBlobURL:false});
  await w.setParameters({tessedit_char_whitelist:'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-./ ',tessedit_pageseg_mode:'6'});
  return worker=w;
}
// الأحرف المتشابهة في القراءة تعامل كأنها واحدة
const loose=s=>norm(s).replace(/[oqd]/g,'0').replace(/[il|]/g,'1').replace(/s/g,'5').replace(/b/g,'8').replace(/z/g,'2');
function near(a,b){ // أقل فرق بين الكود وأي جزء من النص المقروء
  let p=Array(b.length+1).fill(0);
  for(let i=1;i<=a.length;i++){const c=[i];for(let j=1;j<=b.length;j++)c[j]=Math.min(p[j]+1,c[j-1]+1,p[j-1]+(a[i-1]===b[j-1]?0:1));p=c}
  return Math.min(...p);
}
function matches(text){
  const lines=text.split('\n').map(loose).filter(x=>x.length>=3);
  return S.items.map(i=>{const c=loose(i.code);if(c.length<3)return null;const d=Math.min(99,...lines.map(l=>near(c,l)));return{i,d,s:1-d/c.length,n:c.length}})
    .filter(x=>x&&x.s>=.7).sort((a,b)=>b.s-a.s||b.n-a.n).slice(0,6).map(x=>x.i);
}
function prep(src,sx,sy,sw,sh){
  const k=Math.min(3,1400/sw),c=document.createElement('canvas');c.width=sw*k+40;c.height=sh*k+40;
  const g=c.getContext('2d',{willReadFrequently:true});g.drawImage(src,sx,sy,sw,sh,20,20,sw*k,sh*k);
  const d=g.getImageData(20,20,sw*k,sh*k),p=d.data;let sum=0;
  for(let j=0;j<p.length;j+=4){p[j]=p[j+1]=p[j+2]=.3*p[j]+.59*p[j+1]+.11*p[j+2];sum+=p[j]}
  if(sum/(p.length/4)<110)for(let j=0;j<p.length;j+=4)p[j]=p[j+1]=p[j+2]=255-p[j];
  g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height);g.putImageData(d,20,20);return c;
}
async function read(canvas){
  const out=$('#ocrOut');if(!out)return;out.innerHTML='<p>جارٍ قراءة الرقم…</p>';
  try{
    const {data}=await (await getWorker()).recognize(canvas);
    if(!$('#ocrOut'))return;
    const text=data.text.trim(),a=matches(text);
    $('#ocrOut').innerHTML=`<p class="mut">المقروء: <bdi dir="ltr">${esc(text||'لا شيء')}</bdi></p>`+(a.length?'<p>اختر الصنف الصحيح:</p><ul id="ocrList"></ul>':'<p>لا يوجد صنف مطابق. قرّب الرقم داخل الإطار وأعد المحاولة.</p>');
    if(a.length){list('#ocrList',a);$('#ocrList').onclick=e=>{const li=e.target.closest('li[data-code]');if(!li)return;$('#dlg').close();pickItem(li.dataset.code)}}
    $('#snap')&&($('#snap').disabled=false);
  }catch(err){if($('#ocrOut'))$('#ocrOut').innerHTML='<p>تعذرت القراءة. افتح التطبيق مرة والإنترنت متصل ثم أعد المحاولة.</p>';$('#snap')&&($('#snap').disabled=false)}
}
async function camera(){
  if(!S.items.length){alert('ارفع ملف الأصناف أولاً.');return}
  dialog('<h3>تصوير رقم الصنف</h3><div class="cam"><video id="vid" playsinline muted></video><div class="frame"></div></div><p class="mut">ضع الرقم فقط داخل الإطار.</p><button id="snap" disabled>التقط</button> <label class="btn">من صورة<input type="file" id="shot" accept="image/*"></label><div id="ocrOut"></div>');
  const v=$('#vid');let stream;
  $('#dlg').addEventListener('close',()=>stream?.getTracks().forEach(t=>t.stop()),{once:true});
  $('#shot').onchange=async e=>{const f=e.target.files[0];if(!f)return;const b=await createImageBitmap(f);read(prep(b,0,0,b.width,b.height))};
  $('#snap').onclick=()=>{
    if(!v.videoWidth)return;$('#snap').disabled=true;
    // الفيديو معروض بقص (cover)، فنحسب موضع الإطار في الصورة الأصلية
    const r=v.getBoundingClientRect(),f=$('.frame').getBoundingClientRect(),k=Math.max(r.width/v.videoWidth,r.height/v.videoHeight);
    const ox=(v.videoWidth*k-r.width)/2,oy=(v.videoHeight*k-r.height)/2;
    read(prep(v,(f.left-r.left+ox)/k,(f.top-r.top+oy)/k,f.width/k,f.height/k));
  };
  getWorker().catch(()=>{});
  try{
    const s=await navigator.mediaDevices.getUserMedia({video:{facingMode:'environment',width:{ideal:1920}}});
    if(!$('#dlg').open||!v.isConnected){s.getTracks().forEach(t=>t.stop());return}
    stream=s;v.srcObject=s;await v.play();$('#snap').disabled=false;
  }catch(e){if(v.isConnected)$('.cam').outerHTML='<p>تعذر فتح الكاميرا. اسمح بالإذن أو استخدم «من صورة».</p>'}
}

function go(t){tab=t;document.querySelectorAll('section').forEach(s=>s.classList.toggle('on',s.id===t));document.querySelectorAll('nav button').forEach(b=>b.classList.toggle('on',b.dataset.t===t));render()}

// استيراد Excel
function cell(ws,r,c){
  const x=ws[XLSX.utils.encode_cell({r,c})];if(!x)return'';
  if(x.t==='n')return /^0{2,}$/.test(x.z||'')?x.w:String(x.v);
  return clean(x.v);
}
$('#file').onchange=async e=>{
  const f=e.target.files[0];e.target.value='';if(!f)return;
  try{
    const data=await f.arrayBuffer();
    const wb=/\.csv$/i.test(f.name)?XLSX.read(new TextDecoder().decode(data),{type:'string',raw:true}):XLSX.read(data,{cellNF:true});
    const ws=wb.Sheets[wb.SheetNames[0]];if(!ws['!ref'])throw 0;
    const R=XLSX.utils.decode_range(ws['!ref']),cols=[];
    for(let c=R.s.c;c<=R.e.c;c++)cols.push([c,cell(ws,R.s.r,c)||'عمود '+XLSX.utils.encode_col(c)]);
    const pick=(id,title,re,req)=>{const g=cols.find(x=>re.test(x[1]));const d=g?g[0]:(req?cols[0][0]:-1);
      return `<label>${title}<select id="${id}">${req?'':'<option value="-1">لا يوجد</option>'}${cols.map(([c,h])=>`<option value="${c}" ${c===d?'selected':''}>${esc(h)}</option>`).join('')}</select></label>`};
    dialog('<h3>حدد الأعمدة</h3>'+pick('cCode','كود الصنف',/^(كود|رقم) ?(ال)?صنف|code|^الكود/i,true)+pick('cLoc','الموقع',/موقع|location|رف/i)+pick('cCo','الشركة (للترتيب)',/شركة|ماركة|brand|company|make/i)+pick('cName','اسم الصنف',/اسم|وصف|البيان|name|desc/i)+pick('cBc','الباركود',/باركود|barcode/i)+pick('cSys','رصيد النظام',/رصيد|كمية النظام|stock/i)+pick('cQty','الكمية المجرودة (للاستعادة)',/المجرود/)+'<button id="imp">استورد الأصناف</button>');
    $('#imp').onclick=()=>{
      const v=id=>+$('#'+id).value,C=v('cCode'),N=v('cName'),B=v('cBc'),Y=v('cSys'),Q=v('cQty'),L=v('cLoc'),O=v('cCo');
      const idx=new Map(S.items.map(i=>[i.code,i]));let n=0,clash=0;reindex();
      for(let r=R.s.r+1;r<=R.e.r;r++){
        const code=cell(ws,r,C);if(!code)continue;
        let it=idx.get(code);
        if(!it){it={code,name:'',bc:[],qty:0,sys:null,counted:false,at:''};S.items.push(it);idx.set(code,it)}
        if(N>=0)it.name=cell(ws,r,N);
        if(L>=0)it.loc=cell(ws,r,L);
        if(O>=0)it.co=cell(ws,r,O);
        if(Y>=0){const s=cell(ws,r,Y);it.sys=s!==''&&isFinite(s)?+s:null}
        if(Q>=0){const s=cell(ws,r,Q);if(s!==''&&isFinite(s)){it.qty=+s;it.counted=true}}
        if(B>=0)cell(ws,r,B).split('|').forEach(p=>{const[b,k]=p.split('*').map(clean);if(!b)return;const h=map.get(b);
          if(h){if(h.it!==it)clash++;return}const o={b,n:+k||1};it.bc.push(o);map.set(b,{it,n:o.n})});
        n++;
      }
      reindex();save();$('#dlg').close();go('count');
      alert(`تم استيراد ${n} سطراً. عدد الأصناف الآن ${S.items.length}.`+(clash?`\nتم تجاهل ${clash} باركود مكرر بين أصناف مختلفة.`:''));
    };
  }catch(err){alert('تعذرت قراءة الملف. تأكد أنه Excel أو CSV وفيه صف عناوين.')}
};

function exportX(){
  if(!S.items.length){alert('لا توجد أصناف للتصدير.');return}
  const when=t=>t?new Date(t).toLocaleString('en-GB'):'';
  const rows=[...S.items].sort(byLoc).map(i=>({'الموقع':i.loc||'','كود الصنف':i.code,'الشركة':i.co||'','اسم الصنف':i.name,'الباركود':i.bc.map(b=>b.n>1?b.b+'*'+b.n:b.b).join(' | '),'الكمية المجرودة':i.counted?i.qty:'','رصيد النظام':i.sys??'','الفرق':i.counted&&i.sys!=null?+(i.qty-i.sys).toFixed(3):'','تاريخ الجرد':when(i.at)}));
  const log=S.log.map(l=>({'كود الصنف':l.code,'الباركود':l.bc,'الإضافة':l.d,'الوقت':when(l.t)}));
  const wb=XLSX.utils.book_new();wb.Workbook={Views:[{RTL:true}]};
  const sheet=(a,n)=>{const ws=XLSX.utils.json_to_sheet(a);ws['!cols']=Array(9).fill({wch:20});XLSX.utils.book_append_sheet(wb,ws,n)};
  sheet(rows,'الجرد');if(log.length)sheet(log,'سجل المسح');
  const d=new Date(),p=n=>String(n).padStart(2,'0');
  XLSX.writeFile(wb,`jard_${d.getFullYear()}-${p(d.getMonth()+1)}-${p(d.getDate())}_${p(d.getHours())}${p(d.getMinutes())}.xlsx`);
}

// الأزرار
document.addEventListener('click',e=>{
  const t=e.target,li=t.closest('li[data-code]'),btn=t.closest('button');
  if(btn?.dataset.t){go(btn.dataset.t);btn.blur();return}
  if(t.dataset.un){if(confirm('حذف هذا الباركود من الصنف؟')){const i=byCode(sel);i.bc=i.bc.filter(b=>b.b!==t.dataset.un);reindex();save();render()}return}
  if(li&&li.closest('#menu')){$('#menu').close();qtyDialog(byCode(li.dataset.code));return}
  if(li&&!li.closest('dialog')){pickItem(li.dataset.code);return}
  if(!btn)return;
  btn.blur();
  if(btn.id==='menuBtn'){$('#recent').innerHTML=S.log.slice(-15).reverse().map(l=>`<li data-code="${esc(l.code)}"><div><bdi>${esc(l.code)}</bdi><div class="mut">${esc(byCode(l.code)?.name)}</div></div><b dir="ltr">${l.d>0?'+':''}${l.d}</b></li>`).join('');$('#menu').showModal();return}
  if(btn.id==='menuClose'){$('#menu').close();return}
  if(btn.dataset.step){const i=last.it,d=+btn.dataset.step;if(i.qty+d>=0)add(i,d);return}
  if(btn.dataset.pack){const o=btn.dataset.pack==='other';$('#packBox').hidden=!o;if(!o)$('#pack').value=btn.dataset.pack;else $('#pack').focus();render();return}
  if(btn.dataset.f){if(btn.closest('#cf'))cf=btn.dataset.f;else lf=btn.dataset.f;render();return}
  if(btn.dataset.mic){voice(btn.dataset.mic,btn);return}
  if(btn.dataset.cam){camera(btn.dataset.cam);return}
  if(btn.id==='report')report();
  if(btn.id==='close')$('#dlg').close();
  if(btn.id==='assign')assignDialog(last.unknown);
  if(btn.id==='manualBtn')manual();
  if(btn.id==='editQty')qtyDialog(last.it);
  if(btn.id==='undo'){const l=S.log.pop();if(!l){alert('لا يوجد ما يمكن التراجع عنه.');return}
    const i=byCode(l.code);i.qty=+(i.qty-l.d).toFixed(3);i.counted=S.log.some(x=>x.code===l.code);if(!i.counted)i.at='';last={it:i};save();$('#menu').close();go('count')}
  if(btn.id==='export')exportX();
  if(btn.id==='zero'&&confirm('تصفير كل الكميات المجرودة؟ تبقى الأصناف والباركودات. صدّر نسخة أولاً.')){S.items.forEach(i=>{i.qty=0;i.counted=false;i.at=''});S.log=[];last=null;save();render()}
  if(btn.id==='wipe'&&confirm('حذف الأصناف والباركودات والكميات نهائياً؟')){S={items:[],log:[]};sel=last=null;reindex();save();render()}
});
$('#loc').onchange=e=>{S.loc=e.target.value;sel=null;e.target.blur();save();render()};
['#countSearch','#linkSearch','#itemSearch'].forEach(s=>$(s).oninput=render);
$('#showZero').onchange=e=>{S.hideZero=!e.target.checked;const i=sel&&byCode(sel);if(i&&!shown(i))sel=null;e.target.blur();save();render()};
['#filter'].forEach(s=>$(s).onchange=e=>{e.target.blur();render()});

(async()=>{
  try{db=await open();S=(await load())||S}catch(e){canSave=false;alert('تعذر فتح التخزين. أعد تشغيل التطبيق ولا تبدأ الجرد قبل ظهور بياناتك.')}
  reindex();render();
  navigator.storage?.persist?.();
  if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js');
})();
