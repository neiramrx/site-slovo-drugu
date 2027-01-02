/* ============ СЛОВО ДРУГУ — общая версия на Supabase ============ */
const $=s=>document.querySelector(s);
const $$=s=>[...document.querySelectorAll(s)];

/* ===== ВСТАВЬТЕ СВОИ ДАННЫЕ (Project Settings → API) ===== */
const SB_URL='https://fb4b8b460a576b871335653c3011530a.supa.tatnet.cloud';
const SB_KEY='sb_publishable_utu0GyUKCSBBCbAFfWLixPI3aFwx';

const PALETTE=['#8b5cf6','#3b82f6','#22c55e','#f59e0b','#ec4899','#06b6d4'];
let sb=null, cloudOK=false;
let users=[],posts=[],comms=[],chats=[],session=null;
let liked=[],bookmarked=[],reposted=[],friends=[],requests=[],sent=[],joined=[],notifSeen=false,readMap={},chatKeys=[];
let bmUnread=[],viewUserId=null;const openComments=new Set();let gMusic=[];
const me=()=>users.find(u=>u.id===session)||null;
const userById=id=>users.find(u=>u.id===id);
function initials(n){return (n||'').trim().split(/\s+/).map(w=>w[0]).join('').slice(0,2).toUpperCase()}
function ago(t){
  if(!t)return '';
  const d=new Date(t),now=new Date();
  const sameDay=(a,b)=>a.getFullYear()===b.getFullYear()&&a.getMonth()===b.getMonth()&&a.getDate()===b.getDate();
  const tm=d.toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit'});
  const yest=new Date(now);yest.setDate(yest.getDate()-1);
  if(sameDay(d,now))return 'сегодня в '+tm;
  if(sameDay(d,yest))return 'вчера в '+tm;
  const md=d.toLocaleDateString('ru-RU',{day:'numeric',month:'short'});
  if(d.getFullYear()===now.getFullYear())return md+' в '+tm;
  return d.toLocaleDateString('ru-RU',{day:'numeric',month:'short',year:'numeric'})+' в '+tm;
}
function escapeHTML(s){return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')}
function linkify(s){
  if(!s)return '';
  let out=escapeHTML(s);
  return out.replace(/(https?:\/\/|www\.)[^\s<]+/gi,m=>{
    let url=m.replace(/[)\]}'".,;:!?\u2026]+$/,'');
    let href=/^https?:\/\//i.test(url)?url:'https://'+url;
    let show=url.length>60?url.slice(0,60)+'…':url;
    return '<a class="post-link" href="'+href+'" target="_blank" rel="noopener noreferrer">'+show+'</a>';
  });
}
function firstUrl(s){
  if(!s)return null;
  const m=String(s).match(/(https?:\/\/|www\.)[^\s<]+/i);
  if(!m)return null;
  let url=m[0].replace(/[)\]}'".,;:!?\u2026]+$/,'');
  return /^https?:\/\//i.test(url)?url:'https://'+url;
}
function linkCardHTML(raw){
  const url=raw&&String(raw).trim();
  if(!url)return '';
  let host='',path='';
  try{const u=new URL(url);host=u.hostname.replace(/^www\./,'');path=decodeURIComponent(u.pathname||'')}catch(e){return ''}
  if(!host)return '';
  if(/\.(jpe?g|png|gif|webp|avif|svg|bmp)(\?|$)/i.test(url)) return '<img class="post-attach" src="'+url+'" alt="" loading="lazy">';
  let seg=(path.split('#')[0].split('?')[0].split('/').filter(Boolean).pop()||'').replace(/[-_]+/g,' ').trim();
  let title=seg?capWords(seg):host;
  return '<a class="link-card" href="'+url+'" target="_blank" rel="noopener noreferrer">'
    +'<span class="link-ico">'+escapeHTML((host[0]||'?').toUpperCase())+'</span>'
    +'<span class="link-info"><span class="link-title">'+escapeHTML(title)+'</span>'
    +'<span class="link-host">'+escapeHTML(host)+'</span></span></a>';
}
function embedHTML(raw){
  const url=raw&&String(raw).trim();
  if(!url)return '';
  let u=null;try{u=new URL(url)}catch(e){return ''}
  const esc=escapeHTML(url);
  const h=u.hostname.replace(/^www\./,'').toLowerCase();
  /* прямая видеозапись файлом */
  if(/\.(mp4|webm|ogg|ogv|mov|m4v)(\?|#|$)/i.test(url))
    return '<video class="post-embed post-embed-video" src="'+esc+'" controls preload="metadata" playsinline></video>';
  /* ВКонтакте */
  if(/(^|\.)vk\.(com|ru)$/.test(h)||h==='vkvideo.ru'){
    const m=url.match(/(?:video|clip)(-?\d+)_(\d+)/i);
    const oid=m?m[1]:u.searchParams.get('oid');
    const vid=m?m[2]:u.searchParams.get('id');
    if(oid&&vid)
      return '<iframe class="post-embed" src="https://vk.com/video_ext.php?oid='+encodeURIComponent(oid)+'&id='+encodeURIComponent(vid)+'&hd=2&autoplay=0" allow="autoplay; encrypted-media; fullscreen; picture-in-picture" allowfullscreen frameborder="0" loading="lazy"></iframe>';
  }
  /* YouTube */
  let yt=null;
  if(h==='youtu.be')yt=u.pathname.slice(1);
  else if(h.endsWith('youtube.com')||h.endsWith('youtube-nocookie.com')){
    yt=u.searchParams.get('v');
    if(!yt){const m2=u.pathname.match(/\/(?:shorts|embed)\/([\w-]{6,})/);if(m2)yt=m2[1]}
  }
  if(yt)return '<iframe class="post-embed" src="https://www.youtube-nocookie.com/embed/'+encodeURIComponent(yt)+'" allow="autoplay; encrypted-media; fullscreen; picture-in-picture" allowfullscreen frameborder="0" loading="lazy"></iframe>';
  /* RuTube */
  const rt=url.match(/rutube\.ru\/(?:video|shorts)\/([0-9a-f]{32})/i);
  if(rt)return '<iframe class="post-embed" src="https://rutube.ru/play/embed/'+rt[1]+'" allow="autoplay; fullscreen; picture-in-picture" allowfullscreen frameborder="0" loading="lazy"></iframe>';
  return '';
}
/* ---------- ПРЕВЬЮ ССЫЛОК: og:image и og:title через публичные прокси ---------- */
let linkPrevCache={};
try{linkPrevCache=JSON.parse(localStorage.getItem('sf_linkprev')||'{}')}catch(e){}
function saveLinkPrev(){try{localStorage.setItem('sf_linkprev',JSON.stringify(linkPrevCache))}catch(e){}}
async function fetchLinkMeta(url){
  const c=linkPrevCache[url];
  if(c){
    if(c.img)return c;
    if(Date.now()-(c.t||0)<24*60*60*1000)return null;
  }
  const proxies=[
    u=>'https://api.allorigins.win/raw?url='+encodeURIComponent(u),
    u=>'https://corsproxy.io/?url='+encodeURIComponent(u),
    u=>'https://api.codetabs.com/v1/proxy?quest='+encodeURIComponent(u)
  ];
  for(const px of proxies){
    try{
      const ctrl=new AbortController();const to=setTimeout(()=>ctrl.abort(),7000);
      const r=await fetch(px(url),{signal:ctrl.signal});clearTimeout(to);
      if(!r.ok)continue;
      const html=await r.text();
      if(!html||html.length>2097152)continue;
      const meta=n=>{const m=html.match(new RegExp('<meta[^>]*(?:property|name)=[\'"]'+n+'[\'"][^>]*>','i'));if(!m)return '';const c2=m[0].match(/content=["']([^"']*)["']/i);return c2?c2[1].trim():''};
      let img=meta('og:image:secure_url')||meta('og:image')||meta('twitter:image')||meta('twitter:image:src');
      if(!img)continue;
      try{img=new URL(img,url).href}catch(e){}
      const res={img:img,title:meta('og:title')||'',desc:meta('og:description')||'',t:Date.now()};
      linkPrevCache[url]=res;saveLinkPrev();
      return res;
    }catch(e){}
  }
  linkPrevCache[url]={img:'',title:'',desc:'',t:Date.now()};saveLinkPrev();
  return null;
}
function enhanceLinkCards(root){
  if(!root||!root.querySelectorAll)return;
  const list=(root.matches&&root.matches('.link-card'))?[root]:[...root.querySelectorAll('.link-card')];
  list.forEach(card=>{
    if(card.dataset.enh)return;card.dataset.enh='1';
    const href=card.getAttribute('href');if(!href)return;
    fetchLinkMeta(href).then(m=>{
      if(!m||!m.img)return;
      const ico=card.querySelector('.link-ico');
      const img=new Image();img.className='link-thumb';img.alt='';img.loading='lazy';
      img.onload=()=>card.classList.add('has-thumb');
      img.onerror=()=>img.remove();
      img.src=m.img;
      if(ico)ico.parentNode.insertBefore(img,ico);
      if(m.title){const t=card.querySelector('.link-title');if(t)t.textContent=m.title}
      if(m.desc){const info=card.querySelector('.link-info');if(info&&!info.querySelector('.link-desc'))info.insertAdjacentHTML('beforeend','<span class="link-desc">'+escapeHTML(m.desc.slice(0,140))+'</span>')}
    });
  });
}
function capWords(s){s=(s||'').trim().replace(/\s+/g,' ');return s?s.split(' ').map(w=>w.charAt(0).toUpperCase()+w.slice(1)).join(' '):''}
function capFirst(s){s=(s||'').trim();return s?s.charAt(0).toUpperCase()+s.slice(1):''}
function fmtDate(s){if(!s)return '';const d=new Date(s);return isNaN(d)?s:d.toLocaleDateString('ru-RU',{day:'numeric',month:'long',year:'numeric'})}
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);

/* ---------- ЛИЧНЫЙ ID ПОЛЬЗОВАТЕЛЯ (SD-XXXX) ----------
   Выдаётся один раз при регистрации (или при первом входе, если ID ещё нет),
   хранится в учётке в базе и остаётся постоянным при смене ника или почты. */
const UID_CHARS='ABCDEFGHJKMNPQRSTUVWXYZ23456789';
function makeUserId(){
  for(let a=0;a<50;a++){
    let s='SD-';
    for(let i=0;i<4;i++)s+=UID_CHARS[Math.floor(Math.random()*UID_CHARS.length)];
    if(!users.find(u=>u.uidCode===s))return s;
  }
  return 'SD-'+Date.now().toString(36).toUpperCase().slice(-4);
}
const pairKey=(a,b)=>[a,b].sort((x,y)=>x-y).join('_');
const peerOf=k=>+k.split('_').find(x=>+x!==session);
const local={get(k,d){try{const v=JSON.parse(localStorage.getItem(k));return (v===null||v===undefined)?d:v}catch(e){return d}},set(k,v){localStorage.setItem(k,JSON.stringify(v))}};

/* ---------- МГНОВЕННОЕ ВОССТАНОВЛЕНИЕ СЕССИИ (ещё до обращения к базе) ---------- */
try{
  const bs=local.get('sf_session',null), bself=local.get('sf_self',null);
  if(bs&&bself&&bself.id===bs){ session=bs; if(!users.find(u=>u.id===bs))users.push(bself); }
}catch(e){}

/* ---------- ТОСТ И ПЛАШКА ОШИБКИ ---------- */
let toastTimer=null;
function toast(msg,ms){const t=$('#toast');t.textContent=msg;t.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>t.classList.remove('show'),ms||2400)}
let cloudWarned=false;
function cloudError(msg){
  if(cloudWarned)return; cloudWarned=true;
  const b=document.createElement('div');
  b.className='cloud-banner'; b.textContent=msg;
  document.body.appendChild(b);
}

/* ---------- ОБЛАКО ---------- */
async function initCloud(){
  if(!SB_URL||!SB_KEY){ cloudError('Не подключена база: вставьте SB_URL и SB_KEY в начале script.js (Project Settings → API)'); return false; }
  try{
    const mod=await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm');
    sb=mod.createClient(SB_URL,SB_KEY);
    cloudOK=true; return true;
  }catch(e){}
  try{
    const mod=await import('https://esm.sh/@supabase/supabase-js@2');
    sb=mod.createClient(SB_URL,SB_KEY);
    cloudOK=true; return true;
  }catch(e){}
  cloudError('Не удалось загрузить модуль базы — проверьте интернет и обновите страницу');
  return false;
}
/* ---------- ОЧЕРЕДЬ ЗАПРОСОВ К БАЗЕ + ПОВТОР ПРИ ПЕРЕГРУЗКЕ ----------
   Supabase на бесплатном тарифе ограничивает число одновременных соединений.
   Все запросы выстраиваются в одну очередь (не больше 1 одновременно),
   а при ошибке "Too many connections" операция повторяется с паузой. */
let dbQueue=Promise.resolve();
function dbChain(job){ dbQueue=dbQueue.then(job,job); return dbQueue; }
function isConnErr(m){return /Too many connections|too many clients/i.test(String(m))}
async function withRetry(op){
  let err=null;
  for(let i=0;i<4;i++){
    try{ return await op(); }
    catch(e){
      err=e;
      if(isConnErr((e&&e.message)||e)){ await sleep(3000*(i+1)); continue; }
      throw e;
    }
  }
  throw err;
}
async function kvGet(key){return dbChain(()=>withRetry(async()=>{
  const {data,error}=await sb.from('kv').select('value').eq('key',key).maybeSingle();
  if(error)throw error;
  return data?data.value:null;
}))}
async function kvSet(key,value){return dbChain(()=>withRetry(async()=>{
  const {error}=await sb.from('kv').upsert({key,value,updated_at:new Date().toISOString()});
  if(error)throw error;
}))}
async function kvMutate(key,fn){const cur=(await kvGet(key))||{};const nv=fn(cur);await kvSet(key,nv);return nv}
let pushQueue=Promise.resolve();
let lastLocalSave=0;
let pushPending=0; /* сколько операций записи сейчас в полёте — пока они не завершатся, синхронизация не перетирает локальные данные */
function pushSite(){lastLocalSave=Date.now();pushPending++;const v={users,posts,comms,gmusic:gMusic};pushQueue=pushQueue.then(()=>kvSet('site',v)).catch(()=>cloudError('Нет связи с базой — изменения не сохранились')).finally(()=>{pushPending--})}
function pushMy(){if(!session)return;const _u=users.find(x=>x.id===session);if(_u){try{local.set('sf_self',_u)}catch(e){}}
const v={friends,requests,sent,joined,liked,bookmarked,reposted,notifSeen,readMap,chatKeys,bmUnread};pushPending++;pushQueue=pushQueue.then(()=>kvSet('user:'+session,v)).catch(()=>cloudError('Нет связи с базой — изменения не сохранились')).finally(()=>{pushPending--})}
function saveAll(){pushSite();pushMy()}
async function siteMutate(fn){const cur=(await kvGet('site'))||{users,posts,comms,gmusic:gMusic};const nv=fn(cur);await kvSet('site',nv);users=nv.users;posts=nv.posts;comms=nv.comms||[];gMusic=nv.gmusic||gMusic;users.forEach(u=>{if(!u.media)u.media={photos:[],videos:[],audio:[],thoughts:[]}})}
async function userMutate(id,fn){const cur=(await kvGet('user:'+id))||{};return await kvMutate('user:'+id,fn)}
async function chatMutate(key,fn){return await kvMutate('chat:'+key,fn)}

async function uploadSafe(file,ext){
  try{
    await Promise.race([dbQueue.catch(()=>{}),new Promise(r=>setTimeout(r,6000))]); /* очередь базы, но не дольше 6 секунд */
    let lastMsg='';
    for(let attempt=0;attempt<3;attempt++){
      try{
        const path='m/'+Date.now()+'_'+Math.random().toString(36).slice(2,8)+ext;
        const up=sb.storage.from('media').upload(path,file,{cacheControl:'31536000'});
        const guard=new Promise((_,rej)=>setTimeout(()=>rej(new Error('загрузка не отвечает дольше 60 секунд')),60000));
        const {error}=await Promise.race([up,guard]);
        guard.catch(()=>{});
        if(error)throw error;
        const {data}=sb.storage.from('media').getPublicUrl(path);
        return data.publicUrl;
      }catch(e){
        lastMsg=(e&&e.message)?e.message:String(e);
        if(/Too many connections|too many clients/i.test(lastMsg)&&attempt<2){ await sleep(4000*(attempt+1)); continue; }
        throw e;
      }
    }
    throw new Error(lastMsg||'ошибка загрузки');
  }catch(e){
    const m=(e&&e.message)?e.message:'ошибка связи';
    let human=m;
    if(/Too many connections/i.test(m))human='база сейчас перегружена запросами — подождите полминуты и попробуйте ещё раз';
    else if(/Bucket not found/i.test(m))human='хранилище media не создано в Supabase — выполните SQL из инструкции (создание бакета)';
    else if(/security policy|permission denied|42501/i.test(m))human='база запрещает запись — нужно выполнить SQL с политикой media_public';
    else if(/Invalid API key|JWT|401/i.test(m))human='ключ проекта не подходит — скопируйте заново из Settings → API Keys';
    else if(/Failed to fetch|NetworkError|network/i.test(m))human='нет связи с базой — проверьте интернет';
    toast('Не удалось загрузить файл: '+human,8000);
    return null;
  }
}
/* ---------- ПОЛНОЕ УДАЛЕНИЕ КОНТЕНТА: из всех мест сразу ---------- */
function purgeMedia(cat,id){
  const u=(adminActive()&&viewUserId&&viewUserId!==session)?userById(viewUserId):me();if(!u)return;
  let f=null;
  if(cat==='thoughts'){
    const idx=+id;
    if(!u.media.thoughts[idx])return;
    u.media.thoughts.splice(idx,1);
  }else{
    f=u.media[cat].find(x=>x.id===id);
    if(!f)return;
    u.media[cat]=u.media[cat].filter(x=>x.id!==id);
  }
  if(f&&f.src){
    if(cat==='audio'&&gMusic.some(g=>sameUrl(g.src,f.src))){
      toast('Трек удалён из вашего плейлиста — в общем списке он остался');
      saveAll();renderMedia();
      if($('#view-profile').classList.contains('active'))renderProfile();
      return;
    }
    if(u.photo===f.src){u.photo=null;updateHeader()}
    posts.forEach(p=>{
      if(p.attach&&p.attach.items){
        p.attach.items=p.attach.items.filter(it=>!sameUrl(it.src,f.src));
        if(!p.attach.items.length){if(p.text&&p.text.trim())delete p.attach;else p._dead=1}
      }else if(p.attach&&p.attach.src===f.src){
        if(p.text&&p.text.trim())delete p.attach;else p._dead=1;
      }
    });
    posts=posts.filter(p=>!p._dead);
    try{delStorage(f.src)}catch(e){}
  }
  saveAll();
  renderMedia();
  if(cat==='photos'||$('#view-photos').classList.contains('active'))renderPhotos();
  if($('#view-profile').classList.contains('active'))renderProfile();
  toast('Удалено навсегда');
}
function delStorage(url){
  const i=url.indexOf('/object/public/media/');
  if(i<0)return;
  const path=url.slice(i+21);
  sb.storage.from('media').remove([path]).catch(()=>{});
}
/* ---------- ОБЩАЯ МУЗЫКА: отдельный список сайта, не плейлист профиля ---------- */
function sameUrl(a,b){if(!a||!b)return false;try{return new URL(a,location.href).href===new URL(b,location.href).href}catch(e){return a===b}}
function trackInfoOf(src,name){
  const s=src||'';
  let f=gMusic.find(g=>sameUrl(g.src,s));
  if(!f)for(const u of users){const a=(u.media&&u.media.audio||[]).find(x=>sameUrl(x.src,s));if(a){f=a;break}}
  return {src:s,name:name||(f&&f.name)||'Трек',artist:(f&&f.artist)||'',cover:(f&&f.cover)||''};
}
function coverHTML(cover){
  return cover?'<img class="track-cover" src="'+escapeHTML(cover)+'" alt="" loading="lazy">'
              :'<span class="track-cover track-cover-ph">🎵</span>';
}
function bindAddToPlaylist(row,tr){
  const btn=row.querySelector('.track-add');if(!btn)return;
  btn.addEventListener('click',()=>{
    if(!session){openAuth();return}
    const m=me();if(!m)return;
    if(m.media.audio.some(x=>sameUrl(x.src,tr.src))){toast('Этот трек уже в вашем плейлисте');return}
    m.media.audio.push({id:'a'+uid(),name:tr.name||'Трек',artist:tr.artist||'',cover:tr.cover||'',src:tr.src,when:Date.now()});
    saveAll();
    btn.textContent='✓ В плейлисте';btn.classList.add('in-list');btn.title='Уже в вашем плейлисте';
    if(mediaCat==='music')renderMedia();
    toast('Трек добавлен в ваш плейлист');
  });
}
function migrateGTracks(){
  let changed=false;
  users.forEach(u=>{
    if(!u.media||!u.media.audio)return;
    u.media.audio=u.media.audio.filter(a=>{
      if(a.g&&a.src){
        if(!gMusic.some(g=>sameUrl(g.src,a.src)))gMusic.push({id:'g'+uid(),name:a.name,artist:a.artist||'',cover:a.cover||'',src:a.src,owner:u.id,ownerName:u.name});
        changed=true;return false;
      }
      return true;
    });
  });
  return changed;
}
function purgeGTrack(tr){
  if(!tr)return;
  gMusic=gMusic.filter(g=>g!==tr);
  users.forEach(u=>{
    if(!u.media||!u.media.audio)return;
    u.media.audio=u.media.audio.filter(a=>!sameUrl(a.src,tr.src));
  });
  posts.forEach(p=>{
    if(p.attach&&p.attach.items){
      p.attach.items=p.attach.items.filter(it=>!sameUrl(it.src,tr.src));
      if(!p.attach.items.length){if(p.text&&p.text.trim())delete p.attach;else p._dead=1}
    }else if(p.attach&&sameUrl(p.attach.src,tr.src)){
      if(p.text&&p.text.trim())delete p.attach;else p._dead=1;
    }
  });
  posts=posts.filter(p=>!p._dead);
  try{delStorage(tr.src)}catch(e){}
  if(playAudio&&sameUrl(playAudio.src,tr.src)){playAudio.pause();playAudio.removeAttribute('src');playAudio.load();playRow=null}
  saveAll();
  renderMusic();
  if(mediaCat==='music')renderMedia();
  if($('#view-feed').classList.contains('active'))renderFeed();
  if($('#view-profile').classList.contains('active'))renderProfile();
  toast('Трек удалён отовсюду');
}
function shrinkToBlob(src,size){return new Promise(res=>{const img=new Image();img.onload=()=>{const c=document.createElement('canvas');const s=Math.min(size/img.width,size/img.height,1);c.width=Math.max(1,Math.round(img.width*s));c.height=Math.max(1,Math.round(img.height*s));c.getContext('2d').drawImage(img,0,0,c.width,c.height);c.toBlob(b=>res(b),'image/jpeg',0.85)};img.onerror=()=>res(null);img.src=src})}
function readAsDataURL(f){return new Promise(res=>{const r=new FileReader();r.onload=()=>res(r.result);r.onerror=()=>res(null);r.readAsDataURL(f)})}
const extOf=f=>{const m=(f.name||'').match(/\.[a-z0-9]+$/i);return m?m[0].toLowerCase():'.bin'};

/* ---------- СТАРТОВОЕ НАПОЛНЕНИЕ (только в пустой базе) ---------- */
function seedData(){
  const t=Date.now();
  return {
    users:[
      {id:1,name:'Анна Соколова',email:'anna@mail.ru',pass:'1234',color:'#8b5cf6',city:'Тверь',bio:'Люблю музыку и закаты',media:{photos:[],videos:[],audio:[],thoughts:[]}},
      {id:2,name:'Борис Крылов',email:'boris@mail.ru',pass:'1234',color:'#3b82f6',city:'Москва',bio:'Фотограф-самоучка',media:{photos:[],videos:[],audio:[],thoughts:[]}},
      {id:3,name:'Вера Лебедева',email:'vera@mail.ru',pass:'1234',color:'#22c55e',city:'СПб',bio:'Рисую и путешествую',media:{photos:[],videos:[],audio:[],thoughts:[]}}
    ],
    posts:[
      {id:1,authorId:1,text:'Сегодня отличный день: записала новый трек и прогулялась по набережной. Живите ярко!',time:t-1000*60*35,likes:14,reposts:2,comments:[{uid:2,name:'Борис Крылов',text:'Красота! Скинешь послушать?',time:t-1000*60*20}]},
      {id:2,authorId:2,text:'Смог поймать рассвет над Волгой. Фотографии скоро выложу в альбом.',time:t-1000*60*120,likes:23,reposts:5,comments:[]},
      {id:3,authorId:3,text:'Закончила скетч города. Кто хочет увидеть — пишите, пришлю в личку.',time:t-1000*60*300,likes:9,reposts:1,comments:[{uid:1,name:'Анна Соколова',text:'Хочу увидеть!',time:t-1000*60*200}]},
      {id:4,authorId:1,text:'Совет дня: начните день с того, что отложили на потом. Ощущение — как скидка 50% на время.',time:t-1000*60*60*20,likes:31,reposts:8,comments:[]}
    ],
    comms:[]
  };
}
async function loadCloud(){
  let site=await kvGet('site');
  if(!site||!site.users){ site=seedData(); await kvSet('site',site); }
  users=site.users; posts=site.posts||[]; comms=site.comms||[];
  gMusic=site.gmusic||[];
  users.forEach(u=>{if(!u.media)u.media={photos:[],videos:[],audio:[],thoughts:[]}});
  let uidAssigned=false;
  users.forEach(u=>{if(!u.uidCode){u.uidCode=makeUserId();uidAssigned=true}});
  if(migrateGTracks()||cleanAudioNames()||uidAssigned)await kvSet('site',{users,posts,comms,gmusic:gMusic});
  session=local.get('sf_session',null);
  if(session && !users.find(u=>u.id===session)) session=null;
  if(session){
    await loadMy();
    const su=users.find(u=>u.id===session);
    if(su){ try{local.set('sf_self',su)}catch(e){} }
  }
  await loadChats();
}
async function loadMy(){
  const my=(await kvGet('user:'+session))||{};
  friends=my.friends||[]; requests=my.requests||[]; sent=my.sent||[];
  joined=my.joined||[]; liked=my.liked||[]; bookmarked=my.bookmarked||[];
  reposted=my.reposted||[]; notifSeen=!!my.notifSeen; readMap=my.readMap||{}; chatKeys=my.chatKeys||[]; bmUnread=my.bmUnread||[];
}
async function loadChats(){
  const rows=await Promise.all(chatKeys.map(k=>kvGet('chat:'+k)));
  chats=chatKeys.map((k,i)=>{
    const peer=isSuppKey(k)?suppPeerOf(k):peerOf(k);
    return {key:k,peer:peer,msgs:(rows[i]&&rows[i].msgs)||[],supp:(rows[i]&&rows[i].supp)||null};
  }).filter(c=>c.peer&&userById(c.peer)&&c.peer!==session);
}
function mergeMsgs(ch,remote){
  const map={};
  (ch.msgs||[]).forEach(m=>map[m.id]=m);
  (remote||[]).forEach(m=>{ map[m.id]=m; });
  ch.msgs=Object.values(map).sort((a,b)=>a.time-b.time);
}
async function ensureChat(peer){
  const k=pairKey(session,peer);
  if(!chatKeys.includes(k)){ chatKeys.push(k); pushMy(); }
  if(!chats.find(c=>c.key===k)) chats.push({key:k,peer,msgs:[]});
  await userMutate(peer,r=>{const ks=r.chatKeys||[];if(!ks.includes(k))r.chatKeys=ks.concat(k);return r});
  return k;
}

/* ---------- УМНАЯ ПЕРЕРИСОВКА: обновляем экран только при реальных изменениях ---------- */
let lastSig='';
function stateSig(){
  try{
    return JSON.stringify([
      users.map(u=>[u.id,u.name,u.city,u.bio,u.color,(u.media?u.media.photos.length:0)]),
      posts.map(p=>[p.id,p.authorId,p.text,p.likes,p.reposts,(p.comments||[]).length,p.attach&&p.attach.src,p.place]),
      comms.map(c=>[c.id,(c.members||[]).length]),
      friends,requests,sent,liked,bookmarked,reposted,chatKeys,readMap
    ]);
  }catch(e){return 'err'}
}
function userBusy(){
  const wc=$('#wallComposer'); if(wc&&!wc.hidden)return true;
  const mp=$('#mediaPopup'); if(mp&&!mp.hidden)return true;
  if($('#lightbox').classList.contains('open'))return true;
  if($('#notifPanel').classList.contains('open'))return true;
  if($('#profileEdit')&&!$('#profileEdit').hidden)return true;
  const ae=document.activeElement;
  if(ae&&(ae.tagName==='INPUT'||ae.tagName==='TEXTAREA'))return true;
  return false;
}
function rerenderIfChanged(){
  updateBadges();
  const sig=stateSig();
  if(userBusy())return;               /* не трогаем экран, пока пользователь занят — догоним на следующем тике */
  if(sig!==lastSig){ lastSig=sig; rerenderActive(); }
}

/* ---------- ФОНОВАЯ СИНХРОНИЗАЦИЯ ---------- */
function rerenderActive(){
  const v=$('.view.active'); const name=v?v.id.replace('view-',''):null;
  updateBadges();
  if(name==='feed')renderFeed();
  else if(name==='messages')renderMessenger();
  else if(name==='friends')renderFriends();
  else if(name==='communities')renderCommunities();
  else if(name==='photos')renderPhotos();
  else if(name==='music')renderMusic();
  else if(name==='bookmarks'){renderBookmarks();markBookmarksRead()}
  else if(name==='profile')renderProfile();
  else if(name==='search'){ /* поиск не трогаем */ }
}
let syncRunning=false;
async function syncTick(){
  if(!sb||syncRunning)return;
  syncRunning=true;
  try{
    const site=await kvGet('site');
    if(site&&!pushPending&&Date.now()-lastLocalSave>4000){ users=site.users; posts=site.posts||[]; comms=site.comms||[]; gMusic=site.gmusic||gMusic; users.forEach(u=>{if(!u.media)u.media={photos:[],videos:[],audio:[],thoughts:[]}}); if(migrateGTracks())pushSite(); }
    if(session){
      const my=await kvGet('user:'+session);
      if(my&&!pushPending){ friends=my.friends||[];requests=my.requests||[];sent=my.sent||[];joined=my.joined||[];
        liked=my.liked||[];bookmarked=my.bookmarked||[];reposted=my.reposted||[];
        readMap=my.readMap||{}; bmUnread=my.bmUnread||[]; const newKeys=my.chatKeys||chatKeys;
        const grew=newKeys.length>chatKeys.length; chatKeys=newKeys;
        for(const k of chatKeys){ const row=await kvGet('chat:'+k); if(!row)continue;
          let ch=chats.find(c=>c.key===k);
          if(!ch){ const pr=isSuppKey(k)?suppPeerOf(k):peerOf(k); ch={key:k,peer:pr,msgs:[]}; if(pr&&userById(pr)) chats.push(ch); }
          if(ch){ ch.supp=row.supp||ch.supp||null; const before=ch.msgs.length; mergeMsgs(ch,row.msgs);
            if(ch.msgs.length>before){ currentChat=k; if($('#view-messages').classList.contains('active'))renderMessenger(); bumpNotif(); } }
        }
        if(grew){ if($('#view-messages').classList.contains('active'))renderMessenger(); }
      }
    }
    if(!cloudBooted){
      cloudBooted=true;
      buildTicker();renderPossible();updateHeader();updateBadges();renderProfile();
    }
    rerenderIfChanged();
  }catch(e){ /* тихо: сеть могла мигнуть */ }finally{ syncRunning=false }
}

/* ---------- СТАТУС ОНЛАЙН (по активности на устройстве) ---------- */
let awayTimer=null;
function setOnline(on){document.body.classList.toggle('is-online',on);const st=$('#profileStatus');if(st)st.textContent=on?'онлайн':'оффлайн'}
function userActive(){setOnline(true);clearTimeout(awayTimer);awayTimer=setTimeout(()=>setOnline(false),60000)}
['click','keydown'].forEach(ev=>document.addEventListener(ev,userActive,true));

/* ---------- НАВИГАЦИЯ ---------- */
function showView(name){
  $$('.view').forEach(v=>v.classList.remove('active'));
  const v=$('#view-'+name); if(v)v.classList.add('active');
  $$('.nav-item').forEach(a=>a.classList.toggle('active',a.dataset.nav===name));
  window.scrollTo({top:0,behavior:'smooth'});
  if(name==='feed')renderFeed();
  if(name==='messages')renderMessenger();
  if(name==='friends')renderFriends();
  if(name==='communities')renderCommunities();
  if(name==='photos')renderPhotos();
  if(name==='music')renderMusic();
  if(name==='bookmarks'){renderBookmarks();markBookmarksRead()}
  if(name==='profile')renderProfile();
  if(name==='settings')renderSettings();
  if(name!=='profile')closeMedia();
  local.set('sf_view',name);
  local.set('sf_view_user',name==='profile'?(viewUserId||null):null);
}

/* ---------- АВАТАРЫ И ШАПКА ---------- */
function fillAvatar(el,user){
  el.innerHTML='';
  if(el)el.dataset.uid=user?String(user.id):'';
  if(user&&user.photo){const img=document.createElement('img');img.src=user.photo;img.alt='';img.className='ph-img';el.style.background=user.color;el.appendChild(img)}
  else if(user){el.style.background=user.color;el.textContent=initials(user.name)}
  else{el.textContent='?';el.style.background='var(--panel2)'}
}
function avStr(user,cls){
  const du=user?' data-uid="'+user.id+'"':'';
  if(user&&user.photo)return '<span class="avatar-ph '+cls+'"'+du+'><img class="ph-img" src="'+user.photo+'" alt=""></span>';
  if(user)return '<span class="avatar-ph '+cls+'"'+du+' style="background:'+user.color+'">'+initials(user.name)+'</span>';
  return '<span class="avatar-ph '+cls+'">?</span>';
}
function phEl(user,cls){const d=document.createElement('span');d.className='avatar-ph '+cls;fillAvatar(d,user);return d}
function updateHeader(){applyAdminMode();const u=me();fillAvatar($('#headerPh'),u);fillAvatar($('#composerPh'),u)}

/* ---------- КЛИК ПО АВАТАРУ → ПРОФИЛЬ ПОЛЬЗОВАТЕЛЯ ---------- */
function openUserProfile(id){
  if(!session){openAuth();return}
  const u=userById(id);if(!u)return;
  viewUserId=(id===session)?null:id;
  showView('profile');
  if(viewUserId)toast('Страница: '+u.name);
}
document.addEventListener('click',e=>{
  const av=e.target.closest&&e.target.closest('.avatar-ph[data-uid]');
  if(!av)return;
  if(av.closest('#profileShell')||av.closest('#repostDrawer')||av.closest('#headerUser'))return;
  e.preventDefault();e.stopPropagation();
  openUserProfile(+av.dataset.uid);
},true);
function markBookmarksRead(){if(bmUnread.length){bmUnread=[];pushMy();updateBadges()}}

/* ---------- КАРТОЧКА ЗАПИСИ ---------- */
function postCard(p){
  const el=document.createElement('div'); el.className='card post'; el.dataset.pid=p.id;
  const author=userById(p.authorId)||{name:'Неизвестный',color:'#666'};
  const isLiked=liked.includes(p.id),isBm=bookmarked.includes(p.id),isRep=reposted.includes(p.id);
  let attHtml='';
  if(p.attach){
    if(p.attach.type==='photo'&&p.attach.src) attHtml='<img class="post-attach" src="'+p.attach.src+'" alt="" title="Нажмите, чтобы открыть">';
    else if(p.attach.type==='video'&&p.attach.src) attHtml='<div class="video-wrap"><video controls class="post-attach-file" src="'+p.attach.src+'"></video><button type="button" class="video-expand" title="Открыть в просмотрщике">⛶</button></div>';
    else if(p.attach.type==='music'&&p.attach.src){const mt=trackInfoOf(p.attach.src,p.attach.name);if(p.attach.artist)mt.artist=p.attach.artist;if(p.attach.cover)mt.cover=p.attach.cover;attHtml='<div class="track post-audio-row" data-src="'+p.attach.src+'">'+coverHTML(mt.cover)+'<button class="play-btn">▶</button><div class="track-mid"><div class="track-title">'+escapeHTML(mt.name||'Трек')+'</div>'+(mt.artist?'<div class="track-artist">'+escapeHTML(mt.artist)+'</div>':'')+'<div class="t-bar"><div class="t-fill"></div></div><div class="t-time"><span class="t-cur">0:00</span> / <span class="t-dur">--:--</span></div></div>'+VOL_INPUT+(session?'<button class="track-add" title="Добавить в свой плейлист">+ Добавить</button>':'')+'</div>';}
    else if(p.attach.type==='music-list'&&p.attach.items){
      attHtml=p.attach.items.map(it=>{
        if(!it||!it.src)return '';
        const mt=trackInfoOf(it.src,it.name);if(it.artist)mt.artist=it.artist;if(it.cover)mt.cover=it.cover;
        return '<div class="track post-audio-row" data-src="'+it.src+'">'+coverHTML(mt.cover)+'<button class="play-btn">▶</button><div class="track-mid"><div class="track-title">'+escapeHTML(mt.name||'Трек')+'</div>'+(mt.artist?'<div class="track-artist">'+escapeHTML(mt.artist)+'</div>':'')+'<div class="t-bar"><div class="t-fill"></div></div><div class="t-time"><span class="t-cur">0:00</span> / <span class="t-dur">--:--</span></div></div>'+VOL_INPUT+(session?'<button class="track-add" title="Добавить в свой плейлист">+ Добавить</button>':'')+'</div>';
      }).join('');
    }
  }
  const mine=session&&p.authorId===session;
  el.innerHTML=
    '<div class="post-head">'+avStr(author,'post')+
      '<div><div class="post-name">'+escapeHTML(author.name)+adminBadgeHTML(author)+'</div><div class="post-time">'+ago(p.time)+(p.edited?' · изменено':'')+'</div></div>'+
    '</div>'+
    (p.text?'<div class="post-text">'+linkify(p.text)+'</div>':'')+
    (p.attach?'':embedHTML(firstUrl(p.text))+linkCardHTML(firstUrl(p.text)))+
    attHtml+
    '<div class="post-actions">'+
      '<button class="act like'+(isLiked?' liked':'')+'" data-a="like">❤ <span>'+p.likes+'</span></button>'+
      '<button class="act" data-a="comment">💬 <span>'+(p.comments?p.comments.length:0)+'</span></button>'+
      '<button class="act'+(isRep?' liked':'')+'" data-a="repost">↪ <span>'+p.reposts+'</span></button>'+
      '<button class="act bm'+(isBm?' bm':'')+'" data-a="bm">🔖</button>'+
      (mine?'<button class="act" data-a="edit" title="Редактировать запись">✏️</button>':'')+(mine||adminActive()?'<button class="act del" data-a="del" title="Удалить запись">🗑</button>':'')+
    '</div>'+
    '<div class="comment-block"'+(openComments.has(p.id)?'':' hidden')+'>'+
      (p.comments||[]).map(c=>{
        const own=session&&c.uid===session;
        return '<div class="comment" data-ctime="'+c.time+'">'+avStr(userById(c.uid),'cmt')+
          '<div class="comment-main"><div class="comment-name">'+escapeHTML(c.name)+adminBadgeHTML(userById(c.uid))+'</div><div class="comment-text">'+linkify(c.text)+'</div><div class="post-time">'+ago(c.time)+(c.edited?' · изменено':'')+'</div></div>'+
          (own?'<span class="comment-tools"><button class="c-edit" title="Редактировать комментарий">✏️</button></span>':(own||adminActive())?'<span class="comment-tools"><button class="c-del" title="Удалить комментарий">🗑</button></span>':'')+
        '</div>';
      }).join('')+
      '<div class="comment-input"><input type="text" placeholder="Ваш комментарий..."><button class="btn-primary" style="padding:7px 14px;font-size:13px">OK</button></div>'+
    '</div>';
  const pa=el.querySelector('.post-attach');
  if(pa)pa.addEventListener('click',()=>openGallery([pa.src],0,{post:p}));
  const pv=el.querySelector('.video-expand');
  if(pv)pv.addEventListener('click',()=>openVideo(p.attach.src,{post:p}));
  if(p.attach.type==='music-list'&&p.attach.items){
    el.querySelectorAll('.post-audio-row').forEach((par,i)=>{
      const it=p.attach.items[i];if(!par||!it)return;
      bindPlayer(par,it.src,it.name||'Трек');
      const mt2=trackInfoOf(it.src,it.name);
      if(it.artist)mt2.artist=it.artist;
      if(it.cover)mt2.cover=it.cover;
      bindAddToPlaylist(par,mt2);
    });
  }else{
    const par=el.querySelector('.post-audio-row');
    if(par&&p.attach.src){
      bindPlayer(par,p.attach.src,p.attach.name||'Трек');
      const mt2=trackInfoOf(p.attach.src,p.attach.name);
      if(p.attach.artist)mt2.artist=p.attach.artist;
      if(p.attach.cover)mt2.cover=p.attach.cover;
      bindAddToPlaylist(par,mt2);
    }
  }
  el.querySelector('[data-a=like]').addEventListener('click',()=>{
    if(!session){openAuth();return}
    const i=liked.indexOf(p.id);
    if(i<0){liked.push(p.id);siteMutate(s=>{const q=s.posts.find(x=>x.id===p.id);if(q)q.likes=(q.likes||0)+1;return s})}
    else{liked.splice(i,1);siteMutate(s=>{const q=s.posts.find(x=>x.id===p.id);if(q)q.likes=Math.max(0,(q.likes||0)-1);return s})}
    pushMy(); renderFeed(); renderBookmarks();
  });
  el.querySelector('[data-a=comment]').addEventListener('click',()=>{
    const cb=el.querySelector('.comment-block');
    if(cb.hidden){openComments.add(p.id);cb.hidden=false;cb.querySelector('input').focus()}
    else{openComments.delete(p.id);cb.hidden=true}
  });
  el.querySelector('[data-a=repost]').addEventListener('click',()=>openRepostModal(p));
  el.querySelector('[data-a=bm]').addEventListener('click',()=>{
    if(!session){openAuth();return}
    const i=bookmarked.indexOf(p.id);
    if(i<0){bookmarked.push(p.id);if(!bmUnread.includes(p.id))bmUnread.push(p.id);toast('Добавлено в закладки')}
    else{bookmarked.splice(i,1);bmUnread=bmUnread.filter(x=>x!==p.id);toast('Убрано из закладок')}
    pushMy();updateBadges(); renderFeed();
  });
  const editBtn=el.querySelector('[data-a=edit]');
  if(editBtn)editBtn.addEventListener('click',()=>startPostEdit(el,p));
  const delBtn=el.querySelector('[data-a=del]');
  if(delBtn)delBtn.addEventListener('click',()=>{
    askConfirm('Вы действительно хотите удалить эту запись?','Удалить',async()=>{
      await siteMutate(s=>{s.posts=s.posts.filter(x=>x.id!==p.id);return s});try{if(p.attach&&p.attach.src)delStorage(p.attach.src)}catch(e){}
      liked=liked.filter(id=>id!==p.id);bookmarked=bookmarked.filter(id=>id!==p.id);reposted=reposted.filter(id=>id!==p.id);
      pushMy(); refreshAll(); updateBadges(); toast('Запись удалена');
    });
  });
  const ci=el.querySelector('.comment-input');
  const send=()=>{
    const inp=ci.querySelector('input');const text=inp.value.trim();
    if(!text)return;
    if(!session){openAuth();toast('Войдите, чтобы комментировать');return}
    const c={uid:session,name:me().name,text,time:Date.now()};
    openComments.add(p.id);
    mutatePost(p.id,q=>{(q.comments=q.comments||[]).push(c)});
    inp.value='';
  };
  ci.querySelector('button').addEventListener('click',send);
  ci.querySelector('input').addEventListener('keydown',e=>{if(e.key==='Enter')send()});
  attachEmoji(ci.querySelector('input'),ci,ci.querySelector('button'));
  el.querySelectorAll('.c-del').forEach(btn=>btn.addEventListener('click',()=>{
    const wrap=btn.closest('.comment');const tm=+wrap.dataset.ctime;
    askConfirm('Удалить ваш комментарий?','Удалить',async()=>{
      const ok=await mutatePost(p.id,q=>{if(q.comments)q.comments=q.comments.filter(c=>c.time!==tm)});
      if(ok)toast('Комментарий удалён');
    });
  }));
  el.querySelectorAll('.c-edit').forEach(btn=>btn.addEventListener('click',()=>{
    const wrap=btn.closest('.comment');const tm=+wrap.dataset.ctime;
    const c=(p.comments||[]).find(x=>x.uid===session&&x.time===tm);if(!c)return;
    startCommentEdit(wrap,p,c);
  }));
  enhanceLinkCards(el);
  return el;
}

/* ---------- ЗАПИСЬ В БАЗУ С ПОВТОРОМ И ПЕРЕРИСОВКОЙ ---------- */
async function mutatePost(postId,fn){
  try{
    await siteMutate(s=>{const q=s.posts.find(x=>x.id===postId);if(q)fn(q);return s});
    refreshAll();updateBadges();
    return true;
  }catch(e){toast('Нет связи с базой — изменения не сохранились');return false}
}

/* ---------- РЕДАКТИРОВАНИЕ СВОЕГО КОММЕНТАРИЯ ---------- */
function startCommentEdit(wrap,p,c){
  if(wrap.querySelector('.comment-edit-area'))return;
  const area=document.createElement('div');area.className='comment-edit-area';
  const ta=document.createElement('textarea');ta.className='post-edit-ta';ta.value=c.text;ta.rows=2;
  const row=document.createElement('div');row.className='post-edit-row';
  row.innerHTML='<button class="btn-primary">Сохранить</button><button class="btn-ghost">Отмена</button>';
  area.appendChild(ta);area.appendChild(row);
  wrap.querySelector('.comment-text').replaceWith(area);
  attachEmoji(ta,row,row.firstChild);
  row.querySelector('.btn-primary').addEventListener('click',async()=>{
    const t=ta.value.trim();
    if(!t){toast('Комментарий не может быть пустым');return}
    const ok=await mutatePost(p.id,q=>{const cc=(q.comments||[]).find(x=>x.uid===c.uid&&x.time===c.time);if(cc){cc.text=t;cc.edited=true}});
    if(ok)toast('Комментарий обновлён');
  });
  row.querySelector('.btn-ghost').addEventListener('click',()=>refreshAll());
  ta.focus();
}
function startPostEdit(el,p){
  let area=el.querySelector('.post-edit-area');
  if(area){area.querySelector('.post-edit-ta').focus();return}
  area=document.createElement('div');area.className='post-edit-area';
  const ta=document.createElement('textarea');ta.className='post-edit-ta';ta.value=p.text||'';ta.rows=3;
  const row=document.createElement('div');row.className='post-edit-row';
  row.innerHTML='<button class="btn-primary">Сохранить</button><button class="btn-ghost">Отмена</button>';
  area.appendChild(ta);area.appendChild(row);
  el.querySelector('.post-text').replaceWith(area);
  attachEmoji(ta,row,row.firstChild);
  row.querySelector('.btn-primary').addEventListener('click',async()=>{
    const t=ta.value.trim();
    if(!t&&!p.attach){toast('Запись не может быть пустой');return}
    await siteMutate(s=>{const q=s.posts.find(x=>x.id===p.id);if(q){q.text=t;q.edited=true}return s});
    refreshAll();toast('Запись обновлена');
  });
  row.querySelector('.btn-ghost').addEventListener('click',refreshAll);
  ta.focus();
}
function refreshAll(){renderFeed();renderBookmarks();if($('#view-profile').classList.contains('active'))renderProfile()}

function renderFeed(){
  const c=$('#feedPosts');c.innerHTML='';
  const joinedOwners=new Set(comms.filter(cm=>(joined||[]).includes(cm.id)).map(cm=>cm.ownerId));
  const list=[...posts].filter(p=>(!p.place||p.place==='feed')&&(p.authorId===session||(!friends.includes(p.authorId)&&!joinedOwners.has(p.authorId)))).sort((a,b)=>b.time-a.time);
  if(!list.length){c.innerHTML='<div class="card empty">Глобальная лента: здесь новости от людей и сообществ, на которые вы не подписаны — можно читать, переходить к записи и подписываться. Новости ваших друзей и ваших сообществ — в бегущей строке сверху. Напишите свою новость — композер ждёт чуть ниже!</div>';updateBadges();return}
  list.forEach(p=>{
    const card=postCard(p);
    decorateFeedCard(card,p);
    c.appendChild(card);
  });
  updateBadges();
}
/* Кнопки подписки в глобальной ленте: заявка в друзья и вступление в сообщество автора */
function decorateFeedCard(card,p){
  if(!session||p.authorId===session)return;
  const u=userById(p.authorId);if(!u)return;
  const actions=card.querySelector('.post-actions');if(!actions)return;
  if(!friends.includes(p.authorId)&&!sent.includes(p.authorId)&&!requests.includes(p.authorId)){
    const b=document.createElement('button');
    b.className='act sub-btn';b.title='Отправить заявку в друзья';
    b.textContent='➕ Подписаться';
    b.addEventListener('click',async()=>{
      if(!session){openAuth();return}
      if(sent.includes(u.id))return;
      sent.push(u.id);pushMy();
      await userMutate(u.id,r=>{r.requests=(r.requests||[]).filter(x=>x!==session);r.requests.push(session);return r});
      b.textContent='✓ Заявка отправлена';b.disabled=true;
      toast('Заявка отправлена: '+u.name);updateBadges();
    });
    actions.appendChild(b);
  } else if(sent.includes(p.authorId)||requests.includes(p.authorId)){
    const b=document.createElement('button');
    b.className='act sub-btn';b.disabled=true;
    b.textContent=sent.includes(p.authorId)?'⏳ Заявка отправлена':'✉️ Вас ждёт заявка';
    actions.appendChild(b);
  }
  const ownComms=comms.filter(cm=>cm.ownerId===p.authorId&&!(joined||[]).includes(cm.id)).slice(0,2);
  ownComms.forEach(cm=>{
    const b=document.createElement('button');
    b.className='act sub-btn';b.title='Вступить в сообщество автора';
    b.textContent='🏰 Вступить: '+cm.name;
    b.addEventListener('click',async()=>{
      if(!session){openAuth();return}
      if((joined||[]).includes(cm.id))return;
      joined.push(cm.id);
      await siteMutate(s=>{const q=s.comms.find(x=>x.id===cm.id);if(q){q.members=q.members||[];if(!q.members.includes(session))q.members.push(session)}return s});
      b.textContent='✓ Вы участник';b.disabled=true;
      toast('Вы вступили в «'+cm.name+'»');pushMy();updateBadges();
    });
    actions.appendChild(b);
  });
}
/* ---------- КОМПОЗЕР ---------- */
$('#publishBtn').addEventListener('click',()=>{
  if(!session){openAuth();toast('Войдите, чтобы публиковать');return}
  const ta=$('#postText');const text=ta.value.trim();
  if(!text&&!feedAttach){toast('Напишите что-нибудь или прикрепите музыку');return}
  const p={id:uid(),authorId:session,text,time:Date.now(),likes:0,reposts:0,comments:[],place:'feed',
    attach:feedAttach?{...feedAttach}:null};
  posts.push(p); saveAll(); ta.value='';
  feedAttach=null; showFeedAttach();
  toast('Опубликовано!'); showView('feed');
});
$$('.composer .chip').forEach(b=>b.addEventListener('click',()=>{
  if(!session){openAuth();return}
  if(b.dataset.act==='photo'){mediaFilePick('photos');toast('Выберите фото — оно попадёт в раздел «Фотографии»')}
  else if(b.dataset.act==='music'){openMusicPicker()}
  else if(b.dataset.act==='poll')toast('Опросы скоро появятся');
}));

/* ---------- ВЫБОР МУЗЫКИ ДЛЯ ЗАПИСИ (Новости) ---------- */
let feedAttach=null, mpOverlay=null;
function showFeedAttach(){
  let box=document.getElementById('feedAttachInfo');
  if(!box){
    const cmp=document.querySelector('.composer');
    if(!cmp)return;
    box=document.createElement('div');box.id='feedAttachInfo';box.hidden=true;
    cmp.insertBefore(box,cmp.querySelector('.composer-actions'));
  }
  if(!feedAttach){box.hidden=true;box.innerHTML='';return}
  box.hidden=false;
  box.innerHTML='<span class="attach-chip">🎵 Музыка · '+escapeHTML(feedAttach.name||'трек')+'<button type="button" class="attach-x" title="Убрать трек">✕</button></span>';
  box.querySelector('.attach-x').addEventListener('click',()=>{feedAttach=null;showFeedAttach()});
}
function mpRow(tr,mine){
  const row=document.createElement('div');row.className='track mp-track';
  row.innerHTML=coverHTML(tr.cover)+'<button class="play-btn">▶</button>'+
    '<div class="track-mid"><div class="track-title">'+escapeHTML(tr.name||'Трек')+'</div>'+
    '<div class="track-artist">'+escapeHTML(mine?'Ваш плейлист':(tr.artist||tr.ownerName||''))+'</div>'+
    '<div class="t-bar"><div class="t-fill"></div></div>'+
    '<div class="t-time"><span class="t-cur">0:00</span> / <span class="t-dur">--:--</span></div></div>'+
    '<button class="mp-attach btn-primary" title="Прикрепить к записи">Прикрепить</button>';
  bindPlayer(row,tr.src,tr.name||'Трек');
  row.querySelector('.mp-attach').addEventListener('click',()=>{
    if(!session){openAuth();return}
    feedAttach={type:'music',src:tr.src,name:tr.name||'Трек'};
    showFeedAttach();closeMusicPicker();
    toast('Трек прикреплён к записи');
  });
  return row;
}
function mpRenderList(){
  const tab=mpOverlay.dataset.tab||'global';
  const list=mpOverlay.querySelector('.mp-list');
  const q=(mpOverlay.querySelector('.mp-search input').value||'').toLowerCase();
  list.innerHTML='';
  let src;
  if(tab==='mine'){
    const m=me();src=(m&&m.media&&m.media.audio)||[];
  }else src=gMusic;
  const rows=src.filter(t=>((t.name||'')+' '+(t.artist||'')+' '+(t.ownerName||'')).toLowerCase().includes(q));
  if(!rows.length){
    const e=document.createElement('div');e.className='card empty';
    e.textContent=tab==='mine'?'В вашем плейлисте пока нет треков':'В общем списке пока нет треков';
    list.appendChild(e);return;
  }
  rows.forEach(tr=>list.appendChild(mpRow(tr,tab==='mine')));
}
function openMusicPicker(){
  if(!session){openAuth();toast('Войдите, чтобы прикреплять музыку');return}
  if(!mpOverlay){
    mpOverlay=document.createElement('div');mpOverlay.className='modal-overlay mp-overlay';
    mpOverlay.innerHTML=
      '<div class="modal card mp-modal">'+
        '<button class="modal-close mp-close" title="Закрыть">✕</button>'+
        '<div class="mp-title">Прикрепить музыку</div>'+
        '<div class="modal-tabs mp-tabs">'+
          '<button class="tab-btn active" data-mp="global">Общая музыка</button>'+
          '<button class="tab-btn" data-mp="mine">Моя музыка</button>'+
          '<button class="tab-btn" data-mp="device">С устройства</button>'+
        '</div>'+
        '<div class="mp-search"><input type="text" placeholder="Поиск по названию..."></div>'+
        '<div class="mp-list"></div>'+
        '<div class="mp-device" hidden>'+
          '<div class="mp-device-hint">Выберите аудиофайл (MP3, WAV, OGG, M4A) до 48 МБ — он прикрепится к записи.</div>'+
          '<button class="mp-choose btn-primary">Выбрать файл</button>'+
          '<input type="file" accept="audio/*" hidden>'+
        '</div>'+
      '</div>';
    document.body.appendChild(mpOverlay);
    mpOverlay.addEventListener('click',e=>{if(e.target===mpOverlay)closeMusicPicker()});
    mpOverlay.querySelector('.mp-close').addEventListener('click',closeMusicPicker);
    mpOverlay.querySelectorAll('.tab-btn').forEach(b=>b.addEventListener('click',()=>{
      mpOverlay.dataset.tab=b.dataset.mp;
      mpOverlay.querySelectorAll('.tab-btn').forEach(x=>x.classList.toggle('active',x===b));
      const dev=mpOverlay.querySelector('.mp-device'),search=mpOverlay.querySelector('.mp-search'),list=mpOverlay.querySelector('.mp-list');
      if(b.dataset.mp==='device'){dev.hidden=false;search.hidden=true;list.innerHTML=''}
      else{dev.hidden=true;search.hidden=false;mpRenderList()}
    }));
    mpOverlay.querySelector('.mp-search input').addEventListener('input',mpRenderList);
    const fileInp=mpOverlay.querySelector('input[type=file]');
    mpOverlay.querySelector('.mp-choose').addEventListener('click',()=>fileInp.click());
    fileInp.addEventListener('change',async()=>{
      const f=fileInp.files[0];fileInp.value='';
      if(!f)return;
      if(f.size>48*1024*1024){toast('Файл больше 48 МБ — выберите поменьше');return}
      if(!/audio\//.test(f.type||'')&&!/\.(mp3|wav|ogg|oga|m4a|aac|flac|opus|webm)$/i.test(f.name)){toast('Выберите аудиофайл');return}
      toast('Загружаю трек...');
      const url=await uploadSafe(f,extOf(f));
      if(!url)return;
      feedAttach={type:'music',src:url,name:stripExt(f.name)};
      showFeedAttach();closeMusicPicker();
      toast('Трек прикреплён к записи');
    });
  }
  mpOverlay.dataset.tab='global';
  mpOverlay.querySelectorAll('.tab-btn').forEach(x=>x.classList.toggle('active',x.dataset.mp==='global'));
  mpOverlay.querySelector('.mp-search').hidden=false;
  mpOverlay.querySelector('.mp-search input').value='';
  mpOverlay.querySelector('.mp-device').hidden=true;
  mpRenderList();
  mpOverlay.classList.add('open');
}
function closeMusicPicker(){if(mpOverlay)mpOverlay.classList.remove('open')}

/* ---------- БЕГУЩАЯ СТРОКА: друзья и сообщества ---------- */
function genderVerb(u,act){const g=((u&&u.gender)||'').toLowerCase();return act+(g.indexOf('жен')===0?'а':'')}
function newsKind(p){const t=p.attach&&p.attach.type;
  if(t==='photo')return {label:'фотографию',ico:'📷'};
  if(t==='video')return {label:'видео',ico:'🎬'};
  if(t==='music')return {label:'музыку',ico:'🎵'};
  return {label:'мыслью',ico:'💭',thought:true};}
function catKind(cat){return {photos:{label:'фотографию',ico:'📷'},videos:{label:'видео',ico:'🎬'},music:{label:'музыку',ico:'🎵'},thoughts:{label:'мыслью',ico:'💭'}}[cat]||null}
function tickerList(){
  const items=[];const seen={};
  if(!session)return items;
  const fresh=Date.now()-3*24*60*60*1000; /* свежесть: трое суток */
  const commById={};comms.forEach(c=>commById[c.id]=c);
  /* 1. Друзья: записи только со стены */
  posts.filter(p=>p.time>=fresh&&p.authorId!==session&&friends.includes(p.authorId)&&p.place==='wall')
    .forEach(p=>{
      if(seen[p.id])return;
      if(!((p.text||'').trim()||p.attach))return;
      seen[p.id]=1;
      items.push({time:p.time,pid:p.id,owner:p.authorId,type:'friend',name:(userById(p.authorId)||{}).name,kind:'wall',post:p});
    });
  /* 2. Друзья: контент из разделов профиля (фото/видео/музыка с датой загрузки, мысли) */
  friends.forEach(fid=>{
    const u=userById(fid);if(!u||!u.media)return;
    ['photos','videos','music'].forEach(cat=>{
      (u.media[cat]||[]).forEach(f=>{
        const t=f.when||0;
        if(t>=fresh&&!seen[cat+f.id]){seen[cat+f.id]=1;items.push({time:t,go:'profile',owner:fid,type:'friend',name:u.name,kind:cat})}
      });
    });
    (u.media.thoughts||[]).forEach(t=>{
      const k='th'+t.time+t.text;
      if(t.time>=fresh&&!seen[k]){seen[k]=1;items.push({time:t.time,go:'profile',owner:fid,type:'friend',name:u.name,kind:'thoughts'})}
    });
  });
  /* 3. Сообщества, в которых вы участник: свежее от их администраторов */
  (joined||[]).forEach(cid=>{
    const cm=commById[cid];if(!cm)return;
    posts.filter(p=>p.authorId===cm.ownerId&&p.time>=fresh&&p.authorId!==session&&p.place==='wall')
      .forEach(p=>{
        if(seen[p.id])return;
        if(!((p.text||'').trim()||p.attach))return;
        seen[p.id]=1;
        items.push({time:p.time,pid:p.id,owner:cm.ownerId,type:'comm',name:cm.name,kind:'wall',post:p});
      });
    const au=userById(cm.ownerId);
    if(au&&au.media){
      ['photos','videos','music'].forEach(cat=>{
        (au.media[cat]||[]).forEach(f=>{
          const t=f.when||0;
          if(t>=fresh&&!seen['c'+cat+f.id]){seen['c'+cat+f.id]=1;items.push({time:t,go:'profile',owner:cm.ownerId,type:'comm',name:cm.name,kind:cat})}
        });
      });
      (au.media.thoughts||[]).forEach(t=>{
        const k='ct'+t.time+t.text;
        if(t.time>=fresh&&!seen[k]){seen[k]=1;items.push({time:t.time,go:'profile',owner:cm.ownerId,type:'comm',name:cm.name,kind:'thoughts'})}
      });
    }
  });
  items.sort((a,b)=>b.time-a.time);
  return items.slice(0,12);
}
function tickerRender(){
  const t=$('#tickerTrack');if(!t)return;
  let items=tickerList();
  if(!items.length){
    items=[session
      ?{ico:'🔔',txt:'Подпишитесь на друзей и вступите в сообщества — их новости появятся в этой ленте'}
      :{ico:'🔔',txt:'Войдите на сайт — здесь будут новости ваших друзей и сообществ'}];
  }
  const part=items.map(i=>{
    if(!i.pid&&!i.go)return '<span class="ticker-item">'+i.ico+' <b>Новость:</b> '+escapeHTML(i.txt)+'</span><span class="ticker-item ticker-sep">•</span>';
    const isFriend=i.type==='friend';
    const author=isFriend?userById(i.owner):null;
    const dateHtml=' <span class="ticker-date">('+ago(i.time)+')</span>';
    if(i.kind==='wall'){
      const k=newsKind(i.post);
      const vb=k.thought?genderVerb(author,'поделился'):genderVerb(author,'выложил');
      const cv=k.thought?'поделилось':'выложило';
      const who=isFriend
        ?'Ваш друг <b>'+escapeHTML(i.name||'')+'</b> '+vb+' '
        :'Сообщество «'+escapeHTML(i.name||'')+'» '+cv+' ';
      return '<span class="ticker-item">'+k.ico+' '+who+'<span class="ticker-link" data-pid="'+i.pid+'" data-owner="'+(i.owner||'')+'" title="Открыть новость">'+k.label+'</span>'+dateHtml+'</span><span class="ticker-item ticker-sep">•</span>';
    }
    const k=catKind(i.kind);if(!k)return '';
    const isTh=i.kind==='thoughts';
    const vb=isTh?genderVerb(author,'поделился'):genderVerb(author,'выложил');
    const cv=isTh?'поделилось в своём профиле ':'выложило в своём профиле ';
    const who=isFriend
      ?'Ваш друг <b>'+escapeHTML(i.name||'')+'</b> '+vb+' в своём профиле '
      :'Сообщество «'+escapeHTML(i.name||'')+'» '+cv;
    return '<span class="ticker-item">'+k.ico+' '+who+'<span class="ticker-link" data-go="profile" data-owner="'+(i.owner||'')+'" title="Открыть профиль">'+k.label+'</span>'+dateHtml+'</span><span class="ticker-item ticker-sep">•</span>';
  }).join('');
  t.innerHTML=part+part;
}
const tickerTrackEl=$('#tickerTrack');
if(tickerTrackEl){
  tickerTrackEl.addEventListener('click',e=>{
    const ln=e.target.closest&&e.target.closest('.ticker-link');
    if(!ln)return;
    if(ln.dataset.go==='profile'&&ln.dataset.owner){if(session)openUserProfile(+ln.dataset.owner);else openAuth();return}
    if(!ln.dataset.pid)return;
    openTickerNews(ln.dataset.pid,ln.dataset.owner);
  });
}
function openTickerNews(pid,owner){
  if(!session){openAuth();toast('Войдите, чтобы открывать новости');return}
  const p=posts.find(x=>String(x.id)===String(pid));
  if(!p){toast('Эта запись уже удалена или недоступна');return}
  if(String(p.place)==='wall'&&owner)openUserProfile(+owner);
  else showView('feed');
  setTimeout(()=>{
    let el=document.querySelector('.post[data-pid="'+pid+'"]');
    if(!el){
      const cont=String(p.place)==='wall'?$('#profilePosts'):$('#feedPosts');
      if(cont){el=postCard(p);cont.insertBefore(el,cont.firstChild)}
    }
    if(el){
      el.scrollIntoView({behavior:'smooth',block:'center'});
      el.classList.remove('post-flash');void el.offsetWidth;el.classList.add('post-flash');
      setTimeout(()=>el.classList.remove('post-flash'),2400);
    }
  },150);
}
let tickerSig='';
function tickerSigCalc(){
  return (session||'')+'|'+(friends||[]).join(',')+'|'+(joined||[]).join(',')+'|'+tickerList().map(i=>(i.pid||i.go+'-'+i.owner+'-'+i.kind)+'@'+i.time).join('¦');
}
function buildTicker(){tickerSig=tickerSigCalc();tickerRender()}
function tickerCheck(){const s=tickerSigCalc();if(s!==tickerSig){tickerSig=s;tickerRender()}}

/* ---------- НЕПРОЧИТАННОЕ И УВЕДОМЛЕНИЯ ---------- */
function unreadIn(ch){
  const from=readMap[ch.key]||0;
  return ch.msgs.filter((m,i)=>m.from===ch.peer&&i>=from).length;
}
function unreadChatsCount(){return chats.filter(c=>unreadIn(c)>0).length}
function markChatRead(ch){if(!ch)return;readMap[ch.key]=ch.msgs.length;pushMy();updateBadges()}
function notifItems(){
  const items=[];
  requests.forEach(id=>{const u=userById(id);if(!u)return;items.push({ico:'👥',text:u.name+' хочет добавить вас в друзья',time:'недавно',go:'friends'})});
  chats.forEach(ch=>{
    const n=unreadIn(ch);if(!n)return;
    const masked=isSuppKey(ch.key)&&!adminActive();
    const u=masked?null:userById(ch.peer);if(!u&&!masked)return;
    const last=ch.msgs[ch.msgs.length-1];
    items.push({ico:masked?SUPP_ICO:'✉️',text:(n>1?n+' новых сообщений от ':'Новое сообщение от ')+(masked?suppTitle():u.name),time:last?ago(last.time):'',go:'chat',chat:ch.key});
  });
  items.push({ico:'🎵',text:'Загрузите свой трек — он появится в разделе «Музыка» у всех участников',time:'сегодня'});
  items.push({ico:'🎂',text:'Сегодня день рождения у Анны Соколовой',time:'сегодня'});
  items.push({ico:'⚡',text:'Открылся набор в волонтёрский клуб «Тёплые ладони»',time:'вчера'});
  return items;
}
function notifCount(){return notifItems().length}
function bumpNotif(){notifSeen=false;pushMy();updateBadges()}

/* ---------- МЕССЕНДЖЕР ---------- */
let currentChat=null;
function renderMessenger(){
  const dl=$('#dialogList');dl.innerHTML='';
  chats.forEach(ch=>{
    const masked=isSuppKey(ch.key)&&!adminActive();
    const u=userById(ch.peer);if(!u)return;
    const last=ch.msgs[ch.msgs.length-1];
    const d=document.createElement('div');
    d.className='dialog'+(currentChat===ch.key?' sel':'');
    const un=unreadIn(ch);
    const tag=(!masked&&isSuppKey(ch.key)&&ch.supp)?'<span class="dialog-supptag">'+escapeHTML(suppTagText(ch.supp))+'</span>':'';
    d.innerHTML=(masked?suppAvaHTML('msg'):avStr(u,'msg'))+
      '<div><div class="dialog-name">'+(masked?suppTitle():escapeHTML(u.name))+'</div>'+tag+'<div class="dialog-last">'+(last?escapeHTML(last.text):'Нет сообщений')+'</div>'+(last&&last.time?'<span class="dialog-time">'+ago(last.time)+'</span>':'')+'</div>'+
      (un?'<span class="dialog-unread">'+un+'</span>':'');
    d.addEventListener('click',()=>{currentChat=ch.key;renderMessenger()});
    dl.appendChild(d);
  });
  const head=$('#chatHead'),box=$('#chatMsgs');
  const ch=chats.find(c=>c.key===currentChat);
  if(!ch){head.textContent='Выберите диалог';box.innerHTML='<div class="empty">Выберите собеседника слева</div>';return}
  markChatRead(ch);
  const masked=isSuppKey(ch.key)&&!adminActive();
  const u=userById(ch.peer);
  head.textContent=masked?suppTitle():(u?u.name:'Диалог');
  if(!masked&&isSuppKey(ch.key)&&ch.supp){const tg=document.createElement('span');tg.className='dialog-supptag head-tag';tg.textContent=suppTagText(ch.supp);head.appendChild(tg)}
  box.innerHTML='';
  ch.msgs.forEach((m,i)=>{
    const mine=m.from===session;
    const b=document.createElement('div');
    b.className='bubble '+(mine?'me':'them');
    b.innerHTML='<div class="msg-text">'+linkify(m.text)+'</div>'
      +(m.att?'<a class="msg-att" href="'+escapeHTML(m.att.url||'')+'" target="_blank" rel="noopener">📄 '+escapeHTML(m.att.name||'файл')+'</a>':'')
      +(m.time?'<span class="msg-time">'+ago(m.time)+'</span>':'')+(m.edited?'<span class="msg-edited">изменено</span>':'');
    if(mine){
      const acts=document.createElement('div');acts.className='msg-actions';
      acts.innerHTML='<button class="m-act" title="Редактировать">✏️</button><button class="m-act" title="Удалить">🗑</button>';
      acts.children[0].addEventListener('click',()=>startMsgEdit(ch,i,b));
      acts.children[1].addEventListener('click',()=>{
        askConfirm('Удалить это сообщение?','Удалить',async()=>{
          await chatMutate(ch.key,r=>{r.msgs=(r.msgs||[]).filter(x=>x.id!==m.id);return r});
          renderMessenger();toast('Сообщение удалено');
        });
      });
      b.appendChild(acts);
    }
    box.appendChild(b);
  });
  box.scrollTop=box.scrollHeight;
}
function startMsgEdit(ch,i,bubble){
  const m=ch.msgs[i];
  bubble.classList.add('editing');bubble.innerHTML='';
  const ta=document.createElement('textarea');ta.className='msg-edit-ta';ta.value=m.text;
  ta.rows=Math.min(6,Math.max(1,Math.ceil(m.text.length/40)));
  const row=document.createElement('div');row.className='post-edit-row';
  row.innerHTML='<button class="btn-primary">Сохранить</button><button class="btn-ghost">Отмена</button>';
  bubble.appendChild(ta);bubble.appendChild(row);
  attachEmoji(ta,row,row.firstChild);
  row.querySelector('.btn-primary').addEventListener('click',async()=>{
    const t=ta.value.trim();
    if(!t){toast('Сообщение не может быть пустым');return}
    await chatMutate(ch.key,r=>{const q=(r.msgs||[]).find(x=>x.id===m.id);if(q){q.text=t;q.edited=true}return r});
    renderMessenger();toast('Сообщение обновлено');
  });
  row.querySelector('.btn-ghost').addEventListener('click',renderMessenger);
  ta.focus();
}
async function sendMsg(){
  const inp=$('#msgInput');const text=inp.value.trim();
  const ch=chats.find(c=>c.key===currentChat);
  if(!text||!ch)return;
  const msg={id:'m'+uid(),from:session,text,time:Date.now()};
  ch.msgs.push(msg);inp.value='';renderMessenger();
  await chatMutate(ch.key,r=>{r.msgs=(r.msgs||[]).concat([msg]);return r});
}
$('#sendBtn').addEventListener('click',sendMsg);
$('#msgInput').addEventListener('keydown',e=>{if(e.key==='Enter')sendMsg()});

/* ---------- ОБРАЩЕНИЯ К АДМИНИСТРАЦИИ (этап 2: живая доставка) ---------- */
const ADMIN_IDS=['SD-Q84E']; /* ← список ID админов: впишите свои ID (SD-XXXX), через запятую можно несколько */
const ADMIN_ID=ADMIN_IDS[0]||'';
const SUPP_ICO='🛡';
const isSuppKey=k=>String(k).slice(0,5)==='supp_';
function isAdminMe(){const m=me();return !!(m&&ADMIN_IDS.includes(m.uidCode))}
function isAdminId(id){return !!id&&ADMIN_IDS.includes(id)}
/* ---------- РЕЖИМ АДМИНИСТРАТОРА (плашка вкл/выкл) ---------- */
let adminMode=local.get('adminModeOn',false)===true;
function adminActive(){return adminMode&&isAdminMe()}
function applyAdminMode(){document.body.classList.toggle('is-admin',adminActive());const t=document.getElementById('adminModeToggle');if(t)t.checked=adminMode;}
function setAdminMode(v){
  adminMode=!!v;local.set('adminModeOn',adminMode);applyAdminMode();
  renderFeed();renderBookmarks();
  if(viewUserId===null)renderProfile();
  if($('#view-settings').classList.contains('active'))renderSettings();
  toast(adminMode?'Режим администратора включён':'Режим администратора выключен — вы как обычный пользователь');
}
function adminBadgeHTML(u){return (adminActive()&&u&&isAdminId(u.id))?' <span class="badge-admin" title="Администратор сайта">🛡 Админ</span>':''}
function renderAdminToggle(){
  if(!isAdminMe())return;
  const card=document.querySelector('#view-settings .card');
  if(!card||document.getElementById('adminModeRow'))return;
  const row=document.createElement('div');row.className='admin-mode-row';row.id='adminModeRow';
  row.innerHTML='<label class="admin-switch"><input type="checkbox" id="adminModeToggle"'+(adminMode?' checked':'')+'><span class="admin-slider"></span></label>'
    +'<div class="admin-mode-text"><b>🛡 Режим администратора</b><div class="admin-mode-sub">Включено — у вас видна плашка «Админ», доступны удаление любого контента и скрытые данные (почта, ID) в любом профиле. Выключено — вы обычный пользователь, ничего лишнего не видно.</div></div>';
  const sr=card.querySelector('.settings-row');
  card.insertBefore(row,sr);
  row.querySelector('#adminModeToggle').addEventListener('change',e=>setAdminMode(e.target.checked));
}
function suppAdminUser(){return (ADMIN_ID&&ADMIN_ID!=='SD-____')?(users.find(u=>u.uidCode===ADMIN_ID)||null):null}
function suppAuthorOf(k){return +String(k).slice(5)}
function suppPeerOf(k){return isAdminMe()?suppAuthorOf(k):(suppAdminUser()?suppAdminUser().id:null)}
function suppTitle(){return 'Администрация'}
function suppAvaHTML(cls){return '<span class="avatar-ph '+cls+' supp-ava" title="'+suppTitle()+'">'+SUPP_ICO+'</span>'}
function suppTagText(sc){
  const U={'Срочный вопрос':'🚨','Средне':'⏳','Не срочно':'🌿'};
  const R={'Вопрос':'❓','Жалоба':'⚠️'};
  return (((U[sc.urgency]||'')+' '+(sc.urgency||'')+' · '+(R[sc.reason]||'')+' '+(sc.reason||''))).trim();
}
async function sendSupportAppeal(reason,urgency,text,file){
  if(!session){toast('Войдите на сайт, чтобы отправить обращение',4000);return false}
  const admin=suppAdminUser();
  if(!admin){toast('Канал связи с администрацией ещё не настроен',4500);return false}
  if(admin.id===session){toast('Вы и есть администрация 🙂',3000);return false}
  const k='supp_'+session;
  if(!chatKeys.includes(k)){chatKeys.push(k);pushMy()}
  if(!chats.find(c=>c.key===k))chats.push({key:k,peer:admin.id,msgs:[],supp:null});
  const body='Причина: '+(reason||'—')+'\nСрочность: '+(urgency||'—')+(text?'\n\n'+text:'');
  const msg={id:'m'+uid(),from:session,text:body,time:Date.now(),att:file||null};
  await userMutate(admin.id,r=>{const ks=r.chatKeys||[];if(!ks.includes(k))r.chatKeys=ks.concat(k);return r});
  await userMutate(session,r=>{const ks=r.chatKeys||[];if(!ks.includes(k))r.chatKeys=ks.concat(k);return r});
  await chatMutate(k,r=>{r.msgs=(r.msgs||[]).concat([msg]);if(!r.supp)r.supp={reason:reason||'',urgency:urgency||''};return r});
  const ch=chats.find(c=>c.key===k);
  if(ch){mergeMsgs(ch,[msg]);ch.supp={reason:reason||'',urgency:urgency||''};currentChat=k}
  pushMy();updateBadges();
  return true;
}

/* ---------- ДРУЗЬЯ ---------- */
function renderFriends(){
  const rq=$('#friendRequests');rq.innerHTML='';
  if(requests.length){
    const card=document.createElement('div');card.className='card';
    card.innerHTML='<h4 style="margin-bottom:10px">Заявки в друзья</h4>';
    requests.forEach(id=>{
      const u=userById(id);if(!u)return;
      const row=document.createElement('div');row.className='person';row.style.marginBottom='8px';
      row.innerHTML=avStr(u,'grid')+
        '<div style="flex:1"><div class="person-name">'+escapeHTML(u.name)+'</div><div class="person-sub">'+(u.city||'')+'</div></div>'+
        '<button class="btn-primary">Принять</button><button class="btn-ghost">Отклонить</button>';
      row.querySelector('.btn-primary').addEventListener('click',async()=>{
        requests=requests.filter(r=>r!==id);
        if(!friends.includes(id))friends.push(id);
        pushMy();
        await userMutate(id,r=>{r.friends=(r.friends||[]).filter(x=>x!==session);if(!r.friends.includes(session))r.friends.push(session);r.sent=(r.sent||[]).filter(x=>x!==session);return r});
        toast(u.name+' теперь у вас в друзьях');renderFriends();updateBadges();
      });
      row.querySelector('.btn-ghost').addEventListener('click',async()=>{
        requests=requests.filter(r=>r!==id);pushMy();
        await userMutate(id,r=>{r.sent=(r.sent||[]).filter(x=>x!==session);return r});
        renderFriends();updateBadges();
      });
      card.appendChild(row);
    });
    rq.appendChild(card);
  }
  const grid=$('#friendGrid');grid.innerHTML='';
  if(!friends.length){grid.innerHTML='<div class="card empty">Друзей пока нет — отправьте заявку в правой колонке или найдите человека через поиск.</div>';return}
  friends.forEach(id=>{
    const u=userById(id);if(!u)return;
    const c=document.createElement('div');c.className='card person';
    c.innerHTML=avStr(u,'grid')+
      '<div style="flex:1"><div class="person-name">'+escapeHTML(u.name)+'</div><div class="person-sub">'+(u.city||'')+'</div></div>'+
      '<button class="btn-ghost" style="font-size:12px;padding:6px 10px">Написать</button>';
    c.querySelector('.btn-ghost').addEventListener('click',async()=>{
      currentChat=await ensureChat(id);
      showView('messages');renderMessenger();
    });
    grid.appendChild(c);
  });
}
function renderPossible(){
  const c=$('#possibleFriends');c.innerHTML='';
  users.forEach(u=>{
    if(!session||u.id===session)return;
    if(friends.includes(u.id)||sent.includes(u.id)||requests.includes(u.id))return;
    const row=document.createElement('div');row.className='pf-row';
    row.innerHTML=avStr(u,'grid')+
      '<span style="font-size:13px;flex:1">'+escapeHTML(u.name)+'</span><button class="btn-ghost pf-add">+</button>';
    row.querySelector('.pf-add').addEventListener('click',async()=>{
      if(!session){openAuth();return}
      sent.push(u.id);pushMy();
      await userMutate(u.id,r=>{r.requests=(r.requests||[]).filter(x=>x!==session);r.requests.push(session);return r});
      toast('Заявка отправлена: '+u.name);renderPossible();updateBadges();
    });
    c.appendChild(row);
  });
  if(!c.children.length)c.innerHTML='<div class="empty" style="font-size:12.5px">Зарегистрируйтесь — здесь появятся участники сайта, которым можно отправить заявку.</div>';
}

/* ---------- СООБЩЕСТВА (общие) ---------- */
function renderCommunities(){
  const g=$('#commGrid');g.innerHTML='';
  comms.slice().sort((a,b)=>b.id-a.id).forEach(cm=>{
    const c=document.createElement('div');c.className='card';
    const isOwner=cm.ownerId===session,isMember=(cm.members||[]).includes(session);
    c.innerHTML='<div style="height:64px;border-radius:10px;margin-bottom:10px;background:linear-gradient(90deg,'+PALETTE[Math.floor(cm.id)%6]+','+PALETTE[(Math.floor(cm.id)+2)%6]+');opacity:.85"></div>'+
      '<div class="person-name">'+(isOwner?'👑 ':'')+escapeHTML(cm.name)+'</div>'+
      '<div class="person-sub" style="margin:4px 0 10px">'+(isOwner?'Ваше сообщество · вы главный администратор':'Сообщество · участников: '+((cm.members||[]).length))+'</div>'+
      (cm.desc?'<div style="font-size:13px;color:var(--muted);margin-bottom:10px">'+escapeHTML(cm.desc)+'</div>':'')+
      ((isOwner||adminActive())?'<button class="btn-ghost w100" data-delcomm="1">Удалить сообщество</button>'
              :'<button class="'+(isMember?'btn-ghost w100':'btn-primary w100')+'">'+(isMember?'Вы участник':'Вступить')+'</button>');
    if(isOwner||adminActive())c.querySelector('[data-delcomm]').addEventListener('click',()=>{
      askConfirm('Удалить сообщество «'+cm.name+'»?','Удалить',async()=>{
        await siteMutate(s=>{s.comms=s.comms.filter(x=>x.id!==cm.id);return s});
        joined=joined.filter(x=>x!==cm.id);pushMy();
        renderCommunities();toast('Сообщество удалено');
      });
    });
    else c.querySelector('button').addEventListener('click',async()=>{
      if(!session){openAuth();return}
      const i=joined.indexOf(cm.id);
      if(i<0){joined.push(cm.id);await siteMutate(s=>{const q=s.comms.find(x=>x.id===cm.id);if(q){q.members=q.members||[];if(!q.members.includes(session))q.members.push(session)}return s});toast('Вы вступили в «'+cm.name+'»')}
      else{joined.splice(i,1);await siteMutate(s=>{const q=s.comms.find(x=>x.id===cm.id);if(q)q.members=(q.members||[]).filter(x=>x!==session);return s});toast('Вы покинули «'+cm.name+'»')}
      pushMy();renderCommunities();
    });
    g.appendChild(c);
  });
  if(!comms.length)g.innerHTML='<div class="card empty">Пока нет сообществ — создайте первое кнопкой выше!</div>';
}
$('#createCommBtn').addEventListener('click',()=>{
  if(!session){openAuth();toast('Войдите, чтобы создавать сообщества');return}
  $('#commName').value='';$('#commDesc').value='';
  $('#commFormCard').hidden=false;$('#commName').focus();
});
$('#commCancelBtn').addEventListener('click',()=>{$('#commFormCard').hidden=true});
$('#commSaveBtn').addEventListener('click',async()=>{
  if(!session){openAuth();return}
  const name=capFirst($('#commName').value);
  if(!name){toast('Укажите название');$('#commName').focus();return}
  const cm={id:Date.now(),name,desc:$('#commDesc').value.trim(),ownerId:session,members:[session]};
  await siteMutate(s=>{s.comms=(s.comms||[]).concat([cm]);return s});
  joined.push(cm.id);pushMy();
  $('#commFormCard').hidden=true;
  renderCommunities();toast('Сообщество создано — теперь вы его главный администратор');
});

/* ---------- ФОТО ---------- */
const photoGrads=['linear-gradient(135deg,#8b5cf6,#3b82f6)','linear-gradient(135deg,#3b82f6,#22c55e)','linear-gradient(135deg,#ec4899,#8b5cf6)','linear-gradient(135deg,#f59e0b,#ec4899)','linear-gradient(135deg,#22c55e,#06b6d4)','linear-gradient(135deg,#06b6d4,#3b82f6)','linear-gradient(135deg,#8b5cf6,#ec4899)','linear-gradient(135deg,#22c55e,#f59e0b)'];
function renderPhotos(){
  const g=$('#photoGrid');
  g.querySelectorAll('.user-photo').forEach(t=>t.remove());
  const u=me();
  if(u&&u.media.photos.length){
    const srcs=u.media.photos.map(f=>f.src);
    [...u.media.photos].reverse().forEach((f,i)=>{
      const t=document.createElement('div');t.className='photo-tile user-photo';t.style.backgroundImage='url('+f.src+')';
      t.innerHTML='<button class="tile-del" title="Удалить фото">✕</button>'+(f.when?'<div class="tile-when">'+ago(f.when)+'</div>':'');
      t.addEventListener('click',()=>openGallery(srcs,srcs.length-1-i,{owner:u,label:'Фотография'}));
      t.querySelector('.tile-del').addEventListener('click',e=>{
        e.stopPropagation();
        askConfirm('Вы действительно хотите удалить?','Да',()=>purgeMedia('photos',f.id));
      });
      g.insertBefore(t,g.firstChild);
    });
  }
  if(!g.children.length){
    photoGrads.forEach(gr=>{
      const t=document.createElement('div');t.className='photo-tile';t.style.background=gr;
      t.addEventListener('click',()=>openPlaceholder(gr));
      g.appendChild(t);
    });
  }
}

/* ---------- ЕДИНЫЙ ПЛЕЕР: полоса прогресса и время ---------- */
let playAudio=null,playRow=null;
/* ---------- ОБЩАЯ ГРОМКОСТЬ МУЗЫКИ (запоминается в браузере) ---------- */
const VOL_INPUT='<input class="t-vol" type="range" min="0" max="1" step="0.05" title="Громкость">';
let musicVol=1;
try{const v=parseFloat(localStorage.getItem('sf_musicvol'));if(!isNaN(v))musicVol=Math.min(1,Math.max(0,v))}catch(e){}
function fmtT(s){s=Math.floor(s||0);const m=Math.floor(s/60);return m+':'+String(s%60).padStart(2,'0')}
function ensureAudio(){
  if(!playAudio){
    playAudio=new Audio();
    playAudio.volume=musicVol;
    playAudio.addEventListener('timeupdate',()=>{
      if(!playRow||!isFinite(playAudio.duration))return;
      playRow.fill.style.width=Math.min(100,playAudio.currentTime/playAudio.duration*100)+'%';
      playRow.cur.textContent=fmtT(playAudio.currentTime);
    });
    playAudio.addEventListener('loadedmetadata',()=>{
      if(playRow)playRow.dur.textContent=fmtT(playAudio.duration);
    });
    playAudio.addEventListener('ended',()=>{if(playRow){playRow.reset();playRow=null}});
    playAudio.addEventListener('error',()=>{if(playRow){playRow.reset();playRow=null}toast('Не удалось воспроизвести файл')});
  }
  return playAudio;
}
function bindPlayer(row,src,title){
  const btn=row.querySelector('.play-btn');
  const fill=row.querySelector('.t-fill');
  const bar=row.querySelector('.t-bar');
  const cur=row.querySelector('.t-cur');
  const dur=row.querySelector('.t-dur');
  const vol=row.querySelector('.t-vol');
  if(vol){
    vol.value=musicVol;
    vol.addEventListener('input',()=>{
      musicVol=Math.min(1,Math.max(0,+vol.value||0));
      try{localStorage.setItem('sf_musicvol',String(musicVol))}catch(e){}
      if(playAudio)playAudio.volume=musicVol;
      $$('.t-vol').forEach(x=>{x.value=musicVol});
    });
  }
  const api={fill,cur,dur,
    reset(){btn.textContent='▶';row.classList.remove('playing');fill.style.width='0%';cur.textContent='0:00'},
    setPlaying(on){btn.textContent=on?'⏸':'▶';row.classList.toggle('playing',on)}
  };
  btn.addEventListener('click',()=>{
    const a=ensureAudio();
    if(playRow===api){
      if(!a.paused){a.pause();api.setPlaying(false)}
      else{a.play().catch(()=>{});api.setPlaying(true)}
      return;
    }
    if(playRow)playRow.reset();
    playRow=api;
    if(!sameUrl(a.src,src))a.src=src;
    a.play().catch(()=>{});
    api.setPlaying(true);
    if(title)toast('Играет: '+title);
  });
  if(bar)bar.addEventListener('click',e=>{
    if(playRow!==api||!playAudio||!isFinite(playAudio.duration))return;
    const r=bar.getBoundingClientRect();
    playAudio.currentTime=(e.clientX-r.left)/r.width*playAudio.duration;
  });
  const probe=new Audio();probe.preload='metadata';probe.src=src;
  probe.addEventListener('loadedmetadata',()=>{if(playRow!==api)dur.textContent=fmtT(probe.duration)});
  probe.addEventListener('error',()=>{if(playRow!==api)dur.textContent='--:--'});
  if(playAudio&&sameUrl(playAudio.src,src)){
    playRow=api;
    if(isFinite(playAudio.duration)){
      dur.textContent=fmtT(playAudio.duration);
      fill.style.width=Math.min(100,playAudio.currentTime/playAudio.duration*100)+'%';
      cur.textContent=fmtT(playAudio.currentTime);
    }
    if(!playAudio.paused)api.setPlaying(true);
  }
}

/* ---------- МУЗЫКА: общий список сайта ---------- */
function renderMusic(){
  const c=$('#trackList');c.innerHTML='';
  const head=document.createElement('div');head.className='music-head';
  head.innerHTML='<h3 class="sub-title" style="margin:0">Общая музыка</h3><span class="spacer"></span><button class="btn-primary" id="musicUploadBtn" style="padding:8px 14px">⬆ Загрузить треки</button>';
  c.appendChild(head);
  head.querySelector('#musicUploadBtn').addEventListener('click',()=>{
    if(!session){openAuth();toast('Войдите, чтобы загрузить трек');return}
    openMusicUpload('music-global');
  });
  const my=me();
  if(!gMusic.length){
    const e=document.createElement('div');e.className='card empty';
    e.textContent='В общем списке пока нет треков. Нажмите «Загрузить трек» — он появится у всех, и каждый сможет добавить его себе в плейлист.';
    c.appendChild(e);return;
  }
  gMusic.forEach(tr=>{
    const row=document.createElement('div');row.className='track';
    const inMine=my&&my.media.audio.some(x=>sameUrl(x.src,tr.src));
    const addHtml=session
      ? '<button class="track-add'+(inMine?' in-list':'')+'"'+(inMine?' title="Уже в вашем плейлисте"':' title="Добавить в свой плейлист"')+'>'+(inMine?'✓ В плейлисте':'+ Добавить')+'</button>'
      : '';
    const delHtml=(session&&(tr.owner===session||adminActive()))
      ? '<button class="track-x" title="Удалить трек отовсюду">✕</button>'
      : '';
    row.innerHTML=coverHTML(tr.cover)+'<button class="play-btn">▶</button>'+
      '<div class="track-mid"><div class="track-title">'+escapeHTML(tr.name||'Трек')+'</div><div class="track-artist">'+escapeHTML(tr.artist||tr.ownerName||'')+(tr.when?' · '+ago(tr.when):'')+'</div>'+
      '<div class="t-bar"><div class="t-fill"></div></div>'+
      '<div class="t-time"><span class="t-cur">0:00</span> / <span class="t-dur">--:--</span></div></div>'+VOL_INPUT+addHtml+delHtml;
    bindPlayer(row,tr.src,tr.name||'Трек');
    const addBtn=row.querySelector('.track-add');
    if(addBtn)addBtn.addEventListener('click',()=>{
      if(!session){openAuth();return}
      const m=me();if(!m)return;
      if(m.media.audio.some(x=>sameUrl(x.src,tr.src))){toast('Этот трек уже в вашем плейлисте');return}
      m.media.audio.push({id:'a'+uid(),name:tr.name,artist:tr.artist||'',cover:tr.cover||'',src:tr.src,when:Date.now()});
      saveAll();
      addBtn.textContent='✓ В плейлисте';addBtn.classList.add('in-list');addBtn.title='Уже в вашем плейлисте';
      if(mediaCat==='music')renderMedia();
      toast('Трек добавлен в ваш плейлист');
    });
    const delBtn=row.querySelector('.track-x');
    if(delBtn)delBtn.addEventListener('click',()=>askConfirm('Вы действительно хотите удалить?','Да',()=>purgeGTrack(tr)));
    c.appendChild(row);
  });
}

/* ---------- ЗАКЛАДКИ ---------- */
function renderBookmarks(){
  const c=$('#bookmarkList');c.innerHTML='';
  const list=posts.filter(p=>bookmarked.includes(p.id));
  if(!list.length){c.innerHTML='<div class="card empty">Закладок пока нет. Нажмите 🔖 под любой записью в ленте.</div>';return}
  list.forEach(p=>c.appendChild(postCard(p)));
}

/* ---------- ПРОФИЛЬ ---------- */
let lastViewedId=null;
function renderProfile(){
  const u=viewUserId?userById(viewUserId):me();
  const nameEl=$('#profileName'),infoEl=$('#profileInfo'),ph=$('#profilePh');
  if(!u){
    fillAvatar(ph,null);
    nameEl.textContent='Гость';
    infoEl.innerHTML='Вы просматриваете сайт как гость. <a href="#" id="goAuth" style="color:var(--accent2)">Войдите или зарегистрируйтесь</a>, чтобы у вас появилась своя страница.';
    $('#editProfileBtn').hidden=true;$('#avatarAddBtn').hidden=true;
    $('#mediaRow').hidden=true;closeMedia();$('#wallAddBtn').hidden=true;closeWall();lastViewedId=null;
    $('#profileStatus').textContent='оффлайн';
    $('#statFriends').textContent=0;$('#statPosts').textContent=0;$('#statPhotos').textContent=8;
    const ga=$('#goAuth');if(ga)ga.addEventListener('click',e=>{e.preventDefault();openAuth()});
    const wall=$('#profilePosts');wall.innerHTML='';
  } else {
    const self=!viewUserId||viewUserId===session;
    fillAvatar(ph,u);
    nameEl.innerHTML=escapeHTML(u.name)+adminBadgeHTML(u);
    $('#profileStatus').textContent=self?(document.body.classList.contains('is-online')?'онлайн':'оффлайн'):'оффлайн';
    const rows=[['Отчество',u.patr],['Дата рождения',fmtDate(u.birth)],['Пол',u.gender],['Город',u.city],
      ['Образование',u.edu],['Работа',u.job],['Хобби',u.hobby],['Интересы',u.ints],['Цели',u.goals]];
    infoEl.innerHTML=rows.filter(r=>r[1]).map(r=>'<b>'+r[0]+':</b> '+escapeHTML(String(r[1]))).join('<br>')+
      '<br><b>О себе:</b> '+escapeHTML(u.bio||'нажмите «Редактировать» и расскажите о себе')+
      (self||adminActive()?'<br><b>Почта:</b> '+escapeHTML(u.email)+(adminActive()&&!self?' <span class="adm-note">· видно в админ-режиме</span>':''):'')+
      (self||adminActive()?'<div class="uid-row"><span class="uid-lab">'+(self?'Ваш ID':'ID пользователя')+':</span><span class="uid-val">'+escapeHTML(u.uidCode||'—')+'</span><button type="button" class="uid-copy" data-uid="'+escapeHTML(u.uidCode||'')+'">📋 Скопировать</button></div>':'');
    $('#editProfileBtn').hidden=!self;$('#avatarAddBtn').hidden=!self;
    $('#mediaRow').hidden=false;$('#wallAddBtn').hidden=!self;
    if(!self)$('#profileEdit').hidden=true;
    if(lastViewedId!==u.id){closeMedia();closeWall();lastViewedId=u.id}
    if(self)$('#statFriends').textContent=friends.length;
    else{
      $('#statFriends').textContent='—';
      const vid=u.id;
      kvGet('user:'+vid).then(rec=>{if(viewUserId===vid)$('#statFriends').textContent=(rec&&rec.friends)?rec.friends.length:'—'}).catch(()=>{});
    }
    $('#statPosts').textContent=posts.filter(p=>p.authorId===u.id).length;
    $('#statPhotos').textContent=u.media.photos.length;
    const wall=$('#profilePosts');wall.innerHTML='';
    const mine=posts.filter(p=>p.authorId===u.id&&p.place==='wall').sort((a,b)=>b.time-a.time);
    if(!mine.length)wall.innerHTML=self
      ?'<div class="card empty">На стене пока пусто. Нажмите ➕ под заголовком «Стена», чтобы написать первую запись!</div>'
      :'<div class="card empty">На стене пользователя пока пусто.</div>';
    mine.forEach(p=>wall.appendChild(postCard(p)));
  }
}
$('#editProfileBtn').addEventListener('click',()=>{
  const u=me();if(!u){openAuth();return}
  const parts=(u.name||'').trim().split(/\s+/);
  $('#pfFirst').value=u.first||parts[0]||'';
  $('#pfLast').value=u.last||parts.slice(1).join(' ')||'';
  $('#pfPatr').value=u.patr||'';
  $('#pfBirth').value=u.birth||'';
  $('#pfGender').value=u.gender||'';
  $('#pfEdu').value=u.edu||'';$('#pfJob').value=u.job||'';$('#pfHobby').value=u.hobby||'';
  $('#pfBio').value=u.bio||'';$('#pfInts').value=u.ints||'';$('#pfGoals').value=u.goals||'';
  $('#profileEdit').hidden=false;
  $('#profileEdit').scrollIntoView({behavior:'smooth',block:'center'});
});
$('#cancelEditBtn').addEventListener('click',()=>{$('#profileEdit').hidden=true});
$('#saveProfileBtn').addEventListener('click',()=>{
  const u=me();if(!u){openAuth();return}
  const first=capWords($('#pfFirst').value),last=capWords($('#pfLast').value);
  if(!first){toast('Укажите имя');$('#pfFirst').focus();return}
  if(!last){toast('Укажите фамилию');$('#pfLast').focus();return}
  u.first=first;u.last=last;u.patr=capWords($('#pfPatr').value);
  u.birth=$('#pfBirth').value;u.gender=$('#pfGender').value;
  u.edu=$('#pfEdu').value.trim();u.job=$('#pfJob').value.trim();u.hobby=$('#pfHobby').value.trim();
  u.bio=$('#pfBio').value.trim();u.ints=$('#pfInts').value.trim();u.goals=$('#pfGoals').value.trim();
  u.name=(first+' '+last).trim();
  saveAll();updateHeader();renderProfile();
  $('#profileEdit').hidden=true;toast('Профиль сохранён');
});
$('#profileShell').addEventListener('click',()=>{const u=viewUserId?userById(viewUserId):me();if(u&&u.photo)openLightbox(u.photo,{owner:u,label:'Фотография профиля'})});

/* ---------- ИМЯ ТРЕКА БЕЗ РАСШИРЕНИЯ ---------- */
const stripExt=n=>{const s=String(n||'');const c=s.replace(/\.[a-z0-9]+$/i,'').trim();return c||s||'Трек'};
function cleanAudioNames(){let ch=false;users.forEach(u=>{if(u.media&&u.media.audio)u.media.audio.forEach(a=>{if(a.name&&a.name!==stripExt(a.name)){a.name=stripExt(a.name);ch=true}})});return ch}

/* ---------- ОКНО ЗАГРУЗКИ МУЗЫКИ ---------- */
(function(){
  const oldM=document.getElementById('musicUploadModal');if(oldM)oldM.remove();
  const m=document.createElement('div');
  m.id='musicUploadModal';m.className='modal-overlay';
  m.innerHTML='<div class="modal">'+
    '<button class="modal-close" id="musicUploadClose">✕</button>'+
    '<h3 class="modal-title">🎵 Загрузить музыку</h3>'+
    '<div class="music-drop" id="musicDrop">'+
      '<input type="file" id="musicModalFile" accept="audio/*" multiple hidden>'+
      '<div class="music-drop-ico">🎵</div>'+
      '<div class="music-drop-text" id="musicDropText">Нажмите, чтобы выбрать треки</div>'+
      '<div class="music-drop-hint">mp3, wav, ogg и другие аудиоформаты — до 48 МБ, до 10 треков за раз</div>'+
    '</div>'+
    '<div class="music-files-list" id="musicFilesList" hidden></div>'+
    '<button type="button" class="music-add-btn" id="musicAddBtn">+ Добавить трек</button>'+
    '<input type="file" id="musicCoverFile" accept="image/*" hidden>'+
    '<div class="modal-actions">'+
      '<button class="btn-ghost" id="musicCancelBtn">Отмена</button>'+
      '<button class="btn-primary" id="musicDoneBtn" disabled>Готово</button>'+
    '</div>'+
  '</div>';
  document.body.appendChild(m);
})();
let musicUpload={kind:null,files:[],cover:null,busy:false};
const MUSIC_MAX_FILES=10;
const MUSIC_MAX_SIZE=48*1024*1024;
function syncDoneBtn(){
  const b=$('#musicDoneBtn');if(!b)return;
  b.disabled=!!musicUpload.busy||!(musicUpload.files&&musicUpload.files.length);
}
function escAttr(s){return escapeHTML(s).replace(/"/g,'&quot;')}
function renderMusicFiles(){
  const box=$('#musicFilesList');if(!box)return;
  const list=musicUpload.files||[];
  box.hidden=!list.length;
  box.innerHTML=list.map((f,i)=>
    '<div class="music-file-row" data-i="'+i+'">'+
      '<button type="button" class="music-file-cover" title="Своя обложка для трека">'+
        (f._coverURL?'<img src="'+f._coverURL+'" alt="" loading="lazy">':'<span>🖼</span>')+
      '</button>'+
      '<div class="music-file-fields">'+
        '<input type="text" class="music-file-name music-name-input" maxlength="80" placeholder="Название трека" value="'+escAttr(f._name||stripExt(f.name))+'">'+
        '<input type="text" class="music-file-artist music-name-input" maxlength="80" placeholder="Исполнитель" value="'+escAttr(f._artist||'')+'">'+
      '</div>'+
      '<button type="button" class="music-file-x" title="Убрать трек">✕</button>'+
    '</div>').join('');
  $('#musicDropText').textContent=list.length?('Выбрано треков: '+list.length+(list.length>=MUSIC_MAX_FILES?' (максимум)':'')):'Нажмите, чтобы выбрать треки';
  $('#musicDrop').classList.toggle('has-file',!!list.length);
  box.querySelectorAll('.music-file-x').forEach(btn=>btn.addEventListener('click',()=>{
    if(musicUpload.busy)return;
    const i=+(btn.closest('.music-file-row').dataset.i);
    const gone=musicUpload.files[i];
    if(gone&&gone._coverURL){try{URL.revokeObjectURL(gone._coverURL)}catch(e){}}
    musicUpload.files.splice(i,1);
    if(musicUpload._coverTarget===i)musicUpload._coverTarget=null;
    renderMusicFiles();
    musicUpload._coverTarget=null;
    syncDoneBtn();
  }));
  box.querySelectorAll('.music-file-name').forEach(inp=>inp.addEventListener('input',()=>{
    const row=inp.closest('.music-file-row');
    const f=musicUpload.files[+row.dataset.i];
    if(f)f._name=inp.value;
  }));
  box.querySelectorAll('.music-file-artist').forEach(inp=>inp.addEventListener('input',()=>{
    const row=inp.closest('.music-file-row');
    const f=musicUpload.files[+row.dataset.i];
    if(f)f._artist=inp.value;
  }));
  const addBtn=$('#musicAddBtn');
  if(addBtn)addBtn.hidden=list.length>=MUSIC_MAX_FILES;
  box.querySelectorAll('.music-file-cover').forEach(btn=>btn.addEventListener('click',()=>{
    if(musicUpload.busy)return;
    musicUpload._coverTarget=+(btn.closest('.music-file-row').dataset.i);
    $('#musicCoverFile').click();
  }));
  syncDoneBtn();
}
function openMusicUpload(kind){
  if(!session){openAuth();toast('Войдите, чтобы загрузить трек');return}
  musicUpload={kind,files:[],cover:null,busy:false};
  $('#musicModalFile').value='';
  $('#musicFilesList').innerHTML='';$('#musicFilesList').hidden=true;
  $('#musicDoneBtn').disabled=true;$('#musicDoneBtn').textContent='Готово';
  $('#musicUploadModal').classList.add('open');
}
function stageMusicFiles(kind,files){
  const ok=[];
  for(const f of (files||[])){
    if(!/audio\//.test(f.type||'')&&!/\.(mp3|wav|ogg|oga|m4a|aac|flac|opus|webm)$/i.test(f.name)){toast('\u00ab'+f.name+'\u00bb \u2014 это не аудиофайл, пропустила');continue}
    if(f.size>MUSIC_MAX_SIZE){toast('\u00ab'+f.name+'\u00bb больше 48 МБ \u2014 пропустила');continue}
    ok.push(f);
  }
  if(!ok.length)return;
  musicUpload.kind=kind;
  const room=MUSIC_MAX_FILES-(musicUpload.files||[]).length;
  if(room<=0){toast('Максимум '+MUSIC_MAX_FILES+' треков за раз');return}
  const add=ok.slice(0,room);
  add.forEach(f=>{f._name=stripExt(f.name)});
  musicUpload.files=(musicUpload.files||[]).concat(add);
  if(ok.length>room)toast('Максимум '+MUSIC_MAX_FILES+' треков за раз \u2014 лишние не добавились');
  renderMusicFiles();
  $('#musicUploadModal').classList.add('open');
  const first=$('#musicFilesList .music-file-name');
  if(first){first.focus();first.select()}
}
function stageMusicFile(kind,f){stageMusicFiles(kind,[f])}
function closeMusicUpload(){$('#musicUploadModal').classList.remove('open')}
$('#musicDrop').addEventListener('click',()=>$('#musicModalFile').click());
$('#musicUploadClose').addEventListener('click',closeMusicUpload);
$('#musicCancelBtn').addEventListener('click',closeMusicUpload);
$('#musicUploadModal').addEventListener('click',e=>{if(e.target===$('#musicUploadModal'))closeMusicUpload()});
$('#musicAddBtn').addEventListener('click',()=>$('#musicModalFile').click());
$('#musicCoverFile').addEventListener('change',async e=>{
  const f=e.target.files[0];if(!f)return;e.target.value='';
  if(!/image\//.test(f.type||'')){toast('Выберите изображение для обложки');return}
  if(f.size>8*1024*1024){toast('Картинка больше 8 МБ — выберите поменьше');return}
  const raw=await readAsDataURL(f);if(!raw)return;
  const blob=await shrinkToBlob(raw,400);
  if(!blob){toast('Не удалось сжать обложку');return}
  const tgt=(musicUpload._coverTarget!=null)?musicUpload.files[musicUpload._coverTarget]:null;
  if(!tgt){toast('Сначала добавьте трек — обложка ставится отдельно у каждого');return}
  if(tgt._coverURL){try{URL.revokeObjectURL(tgt._coverURL)}catch(err){}}
  tgt._cover=blob;
  try{tgt._coverURL=URL.createObjectURL(blob)}catch(err){tgt._coverURL=''}
  renderMusicFiles();
  toast('Обложка для трека выбрана');
});
$('#musicModalFile').addEventListener('change',e=>{
  const picked=[...e.target.files];e.target.value='';
  if(!picked.length)return;
  const ok=[];
  for(const f of picked){
    if(!/audio\//.test(f.type||'')&&!/\.(mp3|wav|ogg|oga|m4a|aac|flac|opus|webm)$/i.test(f.name)){toast('«'+f.name+'» — это не аудиофайл, пропустила');continue}
    if(f.size>MUSIC_MAX_SIZE){toast('«'+f.name+'» больше 48 МБ — пропустила');continue}
    ok.push(f);
  }
  if(!ok.length)return;
  if(musicUpload.busy)return;
  const room=MUSIC_MAX_FILES-(musicUpload.files||[]).length;
  if(room<=0){toast('Максимум '+MUSIC_MAX_FILES+' треков за раз');return}
  const add=ok.slice(0,room);
  add.forEach(f=>{f._name=stripExt(f.name)});
  musicUpload.files=(musicUpload.files||[]).concat(add);
  if(ok.length>room)toast('Максимум '+MUSIC_MAX_FILES+' треков за раз — лишние не добавились');
  renderMusicFiles();
});
$('#musicDoneBtn').addEventListener('click',async()=>{
  if(!musicUpload.files||!musicUpload.files.length||musicUpload.busy)return;
  const kind=musicUpload.kind,files=musicUpload.files.slice();
  musicUpload.busy=true;
  const btn=$('#musicDoneBtn');
  btn.disabled=true;
  toast('Загружаю треки...');
  let doneCount=0;
  const wallItems=[];
  try{
    const u=me();
    if(!u){closeMusicUpload();return}
    const total=files.length;
    for(const f of files){
      btn.textContent=total>1?('Загружаю '+(doneCount+1)+' из '+total+'...'):'Загружаю...';
      const url=await uploadSafe(f,extOf(f));
      if(!url){f._failed=true;continue}
      const name=capFirst((f._name||stripExt(f.name)).trim())||stripExt(f.name);
      const artist=capFirst((f._artist||'').trim());
      const cov=f._cover?await uploadSafe(f._cover,'.jpg'):null;
      if(kind==='wall-music'){
        wallItems.push({type:'music',src:url,name:name,artist:artist,cover:cov});
      }else if(kind==='music-global'){
        gMusic.push({id:'g'+uid(),name:name,artist:artist,cover:cov,src:url,owner:session,ownerName:u.name,when:Date.now()});
      }else{
        u.media.audio.push({id:'a'+uid(),name:name,artist:artist,cover:cov,src:url,when:Date.now()});
      }
      doneCount++;
    }
  }finally{
    musicUpload.busy=false;
    btn.textContent='Готово';
    if(kind==='wall-music'){
      if(wallItems.length===1)wallAttach=wallItems[0];
      else if(wallItems.length)wallAttach={type:'music-list',items:wallItems};
      showWallAttach();
      musicUpload.files.forEach(x=>{if(x._coverURL){try{URL.revokeObjectURL(x._coverURL)}catch(e){}}});
      musicUpload.files=[];musicUpload._coverTarget=null;
      renderMusicFiles();
      closeMusicUpload();
      if(doneCount)toast('Треки прикреплены к записи');
    }else if(doneCount){
      saveAll();renderMusic();
      if(mediaCat==='music')renderMedia();
      if($('#view-profile').classList.contains('active'))renderProfile();
      musicUpload.files.forEach(x=>{if(x._coverURL){try{URL.revokeObjectURL(x._coverURL)}catch(e){}}});
      musicUpload.files=[];musicUpload._coverTarget=null;
      renderMusicFiles();
      closeMusicUpload();
      toast(doneCount>1?('Загружено треков: '+doneCount):'Трек загружен');
    }else{
      /* ни один трек не загрузился: окно остаётся открытым, все треки на месте — можно повторить */
      toast('Загрузка не удалась — проверьте интернет и нажмите «Готово» ещё раз',7000);
    }
    syncDoneBtn();
  }
});

/* ---------- ЗАГРУЗКА ФАЙЛОВ В ОБЛАКО ---------- */
$('#avatarAddBtn').addEventListener('click',()=>{
  if(!session){openAuth();toast('Войдите, чтобы загрузить фото');return}
  mediaFilePick('photo');
});
const ACCEPT_MAP={'photo':'image/*','photos':'image/*','gallery-photo':'image/*','music':'audio/*','music-global':'audio/*','videos':'video/*','wall-photo':'image/*','wall-video':'video/*','wall-music':'audio/*'};
function mediaFilePick(kind){
  const inp=$('#mediaFileInput');
  inp.accept=ACCEPT_MAP[kind]||'image/*';
  inp.dataset.kind=kind;
  inp.multiple=(kind==='music'||kind==='music-global'||kind==='wall-music');
  inp.click();
}
function inpKind(){return $('#mediaFileInput').dataset.kind||'photo'}
$('#mediaFileInput').addEventListener('change',async e=>{
  const picked=[...e.target.files];e.target.value='';
  if(!picked.length)return;
  if(!session){openAuth();return}
  const kind=inpKind();
  if(kind==='music'||kind==='music-global'||kind==='wall-music'){stageMusicFiles(kind,picked);return}
  const f=picked[0];
  if(f.size>48*1024*1024){toast('Файл больше 48 МБ — выберите поменьше');return}
  if(kind==='photo'||kind==='photos'||kind==='gallery-photo'||kind==='wall-photo'){
    toast('Загружаю фото...');
    const raw=await readAsDataURL(f);if(!raw)return;
    const size=kind==='photo'?400:(kind==='wall-photo'?900:700);
    const blob=await shrinkToBlob(raw,size);if(!blob){toast('Не удалось прочитать изображение');return}
    const url=await uploadSafe(blob,'.jpg');if(!url)return;
    if(kind==='photo'){
      const u=me();u.photo=url;
      if(!u.media.photos.some(x=>x.src===url))u.media.photos.push({id:'p'+uid(),src:url,when:Date.now()});
      saveAll();updateHeader();renderProfile();
      if($('#view-photos').classList.contains('active'))renderPhotos();
      if(mediaCat==='photos')renderMedia();
      toast('Фото профиля обновлено и добавлено в «Фотографии»');
    } else if(kind==='wall-photo'){
      wallAttach={type:'photo',src:url,name:f.name};showWallAttach();
    } else {
      const u=me();u.media.photos.push({id:'p'+uid(),src:url,when:Date.now()});
      saveAll();renderMedia();renderPhotos();
      if($('#view-profile').classList.contains('active'))renderProfile();
      toast('Фотография добавлена в раздел');
    }
  } else if(kind==='wall-video'||kind==='wall-music'){
    if(kind==='wall-music'){
      stageMusicFile(kind,f);
      return;
    }
    toast('Загружаю файл...');
    const url=await uploadSafe(f,extOf(f));if(!url)return;
    wallAttach={type:'video',src:url,name:f.name};showWallAttach();
  } else if(kind==='music'||kind==='music-global'||kind==='videos'){
    if(kind!=='videos'&&kind!=='music-global'&&!mediaCat)return;
    if(kind!=='videos'){
      stageMusicFile(kind,f);
      return;
    }
    toast('Загружаю файл...');
    const url=await uploadSafe(f,extOf(f));if(!url)return;
    const u=me();
    u.media.videos.push({id:'v'+uid(),name:f.name,src:url,when:Date.now()});
    saveAll();renderMusic();
    if(mediaCat)renderMedia();
    toast('Видео добавлено в раздел');
  }
});

/* ---------- НАСТРОЙКИ ---------- */
function renderSettings(){renderAdminToggle();
  const u=me();
  $('#setName').value=u?u.name:'';
  $('#setCity').value=u?(u.city||''):'';
  $('#setBio').value=u?(u.bio||''):'';
  const urow=$('#uidRow');
  if(urow){urow.hidden=!u;$('#setId').textContent=u?(u.uidCode||'—'):'—';$('#copyUidBtn').dataset.uid=u?(u.uidCode||''):'';}
}
$('#saveSettings').addEventListener('click',()=>{
  const u=me();if(!u){openAuth();return}
  u.name=$('#setName').value.trim()||u.name;
  u.city=$('#setCity').value.trim();
  u.bio=$('#setBio').value.trim();
  saveAll();updateHeader();toast('Настройки сохранены');viewUserId=null;showView('profile');
});
$('#settingsLogout').addEventListener('click',logout);

/* ---------- КОПИРОВАНИЕ ID ПОЛЬЗОВАТЕЛЯ ---------- */
function fallbackCopy(text,done){
  const ta=document.createElement('textarea');
  ta.value=text;ta.style.position='fixed';ta.style.opacity='0';
  document.body.appendChild(ta);ta.select();
  try{document.execCommand('copy');done()}catch(e){toast('Не удалось скопировать — выделите ID вручную')}
  ta.remove();
}
document.addEventListener('click',e=>{
  const btn=e.target.closest('.uid-copy');
  if(!btn)return;
  const row=btn.closest('.uid-row');
  const v=btn.dataset.uid||(row&&row.querySelector('.uid-val')?row.querySelector('.uid-val').textContent:'');
  if(!v){toast('ID пока не выдан — обновите страницу');return}
  const done=()=>toast('ID скопирован: '+v);
  if(navigator.clipboard&&navigator.clipboard.writeText)
    navigator.clipboard.writeText(v).then(done,()=>fallbackCopy(v,done));
  else fallbackCopy(v,done);
});

/* ---------- АВТОРИЗАЦИЯ (через общую базу) ---------- */
function openAuth(){$('#authModal').classList.add('open')}
function closeAuth(){$('#authModal').classList.remove('open')}
$('#authClose').addEventListener('click',closeAuth);
$('#authModal').addEventListener('click',e=>{if(e.target===$('#authModal'))closeAuth()});
$$('.tab-btn').forEach(b=>b.addEventListener('click',()=>{
  $$('.tab-btn').forEach(x=>x.classList.toggle('active',x===b));
  $('#loginForm').hidden=b.dataset.tab!=='login';
  $('#regForm').hidden=b.dataset.tab!=='reg';
}));
$('#loginForm').addEventListener('submit',async e=>{
  e.preventDefault();
  const email=$('#loginEmail').value.trim().toLowerCase(),pass=$('#loginPass').value;
  const u=users.find(x=>(x.email||'').toLowerCase()===email&&x.pass===pass);
  if(!u){toast('Неверная почта или пароль');return}
  session=u.id;local.set('sf_session',session);local.set('sf_self',u);
  await loadMy();await loadChats();
  closeAuth();applyLock();updateHeader();updateBadges();
  viewUserId=null;toast('С возвращением, '+u.name.split(' ')[0]+'!');showView('feed');
});
$('#regForm').addEventListener('submit',async e=>{
  e.preventDefault();
  if(!cloudBooted){toast('Подключаюсь к базе — попробуйте через несколько секунд');return}
  const name=$('#regName').value.trim(),email=$('#regEmail').value.trim().toLowerCase(),pass=$('#regPass').value;
  if(users.find(x=>(x.email||'').toLowerCase()===email)){toast('Эта почта уже зарегистрирована');return}
  const u={id:Date.now(),name,email,pass,color:PALETTE[users.length%PALETTE.length],uidCode:makeUserId(),city:'',bio:'',media:{photos:[],videos:[],audio:[],thoughts:[]}};
  users.push(u);
  await kvSet('site',{users,posts,comms,gmusic:gMusic});
  session=u.id;local.set('sf_session',session);local.set('sf_self',u);
  await kvSet('user:'+session,{friends:[],requests:[],sent:[],joined:[],liked:[],bookmarked:[],reposted:[],notifSeen:false,readMap:{},chatKeys:[]});
  friends=[];requests=[];sent=[];joined=[];liked=[];bookmarked=[];reposted=[];readMap={};chatKeys=[];notifSeen=false;
  await loadChats();
  closeAuth();applyLock();updateHeader();updateBadges();
  viewUserId=null;toast('Добро пожаловать, '+name.split(' ')[0]+'!');showView('profile');
});
function logout(){
  session=null;local.set('sf_session',null);
  friends=[];requests=[];sent=[];joined=[];liked=[];bookmarked=[];reposted=[];readMap={};chatKeys=[];
  chats=[];notifSeen=false;bmUnread=[];viewUserId=null;
  applyLock();
  updateHeader();updateBadges();toast('Вы вышли из аккаунта');showView('feed');
}

/* ---------- МЕНЮ ПОЛЬЗОВАТЕЛЯ ---------- */
$('#headerUser').addEventListener('click',e=>{e.stopPropagation();$('#userMenu').classList.toggle('open')});
document.addEventListener('click',e=>{const m=$('#userMenu');if(m.classList.contains('open')&&!m.contains(e.target))m.classList.remove('open')});
$$('#userMenu a').forEach(a=>a.addEventListener('click',e=>{
  e.preventDefault();
  const act=a.dataset.act;$('#userMenu').classList.remove('open');
  if(act==='myPage')showView('profile');
  if(act==='settings')showView('settings');
  if(act==='logout'){if(session)askConfirm('Вы хотите выйти из своей учётной записи?','Да',logout);else openAuth()}
}));

/* ---------- КОЛОКОЛЬЧИК ---------- */
let notifOpen=false;
function renderNotifPanel(){
  const p=$('#notifPanel');const items=notifItems();
  p.innerHTML='<div class="notif-head">Уведомления</div>'+
    (items.length
      ? items.map((n,i)=>'<div class="notif-item" data-n="'+i+'"><span class="notif-ico">'+n.ico+'</span><div class="notif-body"><div class="notif-text">'+n.text+'</div><div class="notif-time">'+n.time+'</div></div></div>').join('')
      : '<div class="notif-empty">Новых уведомлений нет</div>');
  p.querySelectorAll('.notif-item').forEach(el=>el.addEventListener('click',()=>{
    const n=items[+el.dataset.n];if(!n)return;
    closeNotif();
    if(n.go==='chat'){currentChat=n.chat;showView('messages');renderMessenger()}
    else if(n.go==='friends')showView('friends');
  }));
}
function closeNotif(){
  if(notifOpen){notifSeen=true;pushMy();updateBellBadge()}
  notifOpen=false;
  $('#notifPanel').classList.remove('open');
}
$('#bellBtn').addEventListener('click',e=>{
  e.stopPropagation();
  if(notifOpen){closeNotif();return}
  notifOpen=true;renderNotifPanel();
  $('#notifPanel').classList.add('open');updateBellBadge();
});
document.addEventListener('click',e=>{
  if(notifOpen&&!$('#notifPanel').contains(e.target)&&!$('#bellBtn').contains(e.target))closeNotif();
});

/* ---------- ТЕМА ---------- */
if(local.get('sf_theme','dark')==='light'){document.body.classList.add('light');$('#themeBtn .ico').textContent='☀️'}
$('#themeBtn').addEventListener('click',()=>{
  document.body.classList.toggle('light');
  const light=document.body.classList.contains('light');
  local.set('sf_theme',light?'light':'dark');
  $('#themeBtn .ico').textContent=light?'☀️':'🌙';
});
$$('[data-nav]').forEach(a=>a.addEventListener('click',e=>{e.preventDefault();if(a.dataset.nav==='profile')viewUserId=null;showView(a.dataset.nav)}));

/* ---------- БЕЙДЖИ ---------- */
function updateMsgBadge(){$('#msgBadge').textContent=unreadChatsCount()?unreadChatsCount():''}
function updateBellBadge(){$('#bellBadge').textContent=(!notifSeen&&notifCount())?notifCount():''}
function updateBadges(){tickerCheck();
  $('#bmBadge').textContent=bmUnread.length?bmUnread.length:'';
  $('#frBadge').textContent=requests.length?requests.length:'';
  updateMsgBadge();updateBellBadge();
}

/* ---------- МЕДИА-ОКОШКО ПОД ПРОФИЛЕМ ---------- */
let mediaCat=null;
function closeMedia(){
  mediaCat=null;
  const p=$('#mediaPopup');
  if(p){p.hidden=true;p.innerHTML=''}
  $$('.media-chip').forEach(x=>x.classList.remove('active'));
}
function renderMedia(){
  const u=viewUserId?userById(viewUserId):me();const p=$('#mediaPopup');
  if(!u||!mediaCat)return;
  const self=!viewUserId||viewUserId===session;
  const titles={photos:'Фотографии',music:'Музыка',videos:'Видео',thoughts:'Мысли'};
  let head='<div class="media-head"><h4>'+titles[mediaCat]+'</h4><span class="spacer"></span><button class="btn-ghost media-close" id="mediaClose">✕</button></div>';
  let body='';
  if(mediaCat==='photos'){
    body=(self?'<button class="btn-primary media-add" data-add="1">Добавить фото</button>':'')+'<div class="media-grid">'+
      (u.media.photos.length
        ? u.media.photos.map(f=>'<div class="media-photo-wrap" data-pid="'+f.id+'"><div class="media-photo" style="background-image:url('+f.src+')" title="Нажмите, чтобы открыть"></div>'+((self||adminActive())?'<button class="tile-del" data-del="'+f.id+'" data-cat="photos" title="Удалить фото">✕</button>':'')+(f.when?'<div class="tile-when">'+ago(f.when)+'</div>':'')+'</div>').join('')
        : '<div class="empty" style="grid-column:1/-1">'+(self?'Пока нет фотографий — добавьте первую кнопкой выше':'У пользователя пока нет фотографий')+'</div>')+
      '</div>';
  } else if(mediaCat==='music'){
    body=(self?'<button class="btn-primary media-add" data-add="1">Добавить аудио</button>':'')+'<div class="list">'+
      (u.media.audio.length
        ? u.media.audio.map(f=>'<div class="track mini-track" data-src="'+f.src+'">'+coverHTML(f.cover)+'<button class="play-btn">▶</button><div class="track-mid"><div class="track-title">'+escapeHTML(f.name)+'</div>'+(f.artist?'<div class="track-artist">'+escapeHTML(f.artist)+'</div>':'')+(f.when?'<div class="media-when">'+ago(f.when)+'</div>':'')+'<div class="t-bar"><div class="t-fill"></div></div><div class="t-time"><span class="t-cur">0:00</span> / <span class="t-dur">--:--</span></div></div>'+VOL_INPUT+(self?'<button class="btn-ghost media-del" data-del="'+f.id+'" data-cat="audio">✕</button>':'<button class="track-add" title="Добавить в свой плейлист">+ Добавить</button>')+'</div>').join('')
        : '<div class="empty">'+(self?'Пока нет аудиозаписей — добавьте первую кнопкой выше':'У пользователя пока нет аудиозаписей')+'</div>')+
      '</div>';
  } else if(mediaCat==='videos'){
    body=(self?'<button class="btn-primary media-add" data-add="1">Добавить видео</button>':'')+'<div class="media-grid">'+
      (u.media.videos.length
        ? u.media.videos.map(f=>'<div class="card media-video-card"><div class="video-wrap"><video controls src="'+f.src+'" class="media-file"></video>'+((self||adminActive())?'<button type="button" class="video-del" data-del="'+f.id+'" data-cat="videos" title="Удалить видео">✕</button>':'')+'</div><div class="video-meta"><span class="video-name">'+escapeHTML(f.name)+'</span>'+(f.when?'<span class="media-when">'+ago(f.when)+'</span>':'')+'<button type="button" class="video-expand" title="Развернуть на весь экран">⛶</button></div></div>').join('')
        : '<div class="empty" style="grid-column:1/-1">'+(self?'Пока нет видео — добавьте первое кнопкой выше':'У пользователя пока нет видео')+'</div>')+
      '</div>';
  } else {
    body=(self?'<div class="comment-input" style="margin-bottom:12px"><input id="thoughtInput" type="text" maxlength="300" placeholder="Что у вас на уме?"><button class="btn-primary" id="thoughtAdd" style="padding:7px 14px;font-size:13px">OK</button></div>':'')+
      '<div class="list">'+(u.media.thoughts.length
        ? u.media.thoughts.map((t,i)=>'<div class="card" style="padding:10px;margin-bottom:8px;display:flex;gap:8px;align-items:flex-start"><div style="flex:1;font-size:13.5px">'+linkify(t.text)+'<div class="post-time">'+ago(t.time)+'</div></div>'+(self?'<button class="btn-ghost media-del" data-del="'+i+'" data-cat="thoughts">✕</button>':'')+'</div>').join('')
        : '<div class="empty">'+(self?'Мыслей пока нет — напишите первую выше':'У пользователя пока нет мыслей')+'</div>')+'</div>';
  }
  p.innerHTML=head+body;
  p.querySelectorAll('.mini-track').forEach((row,idx)=>{bindPlayer(row,row.dataset.src);const f=u.media.audio[idx];if(f)bindAddToPlaylist(row,f)});
  p.querySelectorAll('.video-expand').forEach(b=>b.addEventListener('click',()=>{
    const card=b.closest('.media-video-card')||b.closest('.card');
    const v=card?card.querySelector('video'):null;
    if(v)openVideo(v.src,{owner:u,label:'Видео'});
  }));
  p.querySelector('#mediaClose').addEventListener('click',closeMedia);
  p.querySelectorAll('.media-photo-wrap').forEach(w=>w.addEventListener('click',e=>{
    if(e.target.closest('.tile-del'))return;
    const pid=w.dataset.pid;
    const idx=u.media.photos.findIndex(x=>x.id===pid);
    if(idx>=0)openGallery(u.media.photos.map(f=>f.src),idx,{owner:u,label:'Фотография'});
  }));
  const add=p.querySelector('.media-add');if(add)add.addEventListener('click',()=>mediaFilePick(mediaCat));
  p.querySelectorAll('[data-del]').forEach(el=>el.addEventListener('click',()=>{
    const cat=el.dataset.cat,id=el.dataset.del;
    askConfirm('Вы действительно хотите удалить?','Да',()=>purgeMedia(cat,id));
  }));
  const ta=p.querySelector('#thoughtAdd');if(ta)ta.addEventListener('click',addThought);
  const ti=p.querySelector('#thoughtInput');if(ti)ti.addEventListener('keydown',e=>{if(e.key==='Enter')addThought()});
  if(ti)attachEmoji(ti,ti.parentElement,p.querySelector('#thoughtAdd'));
}
function addThought(){
  const u=me();if(!u)return;
  const inp=$('#thoughtInput');const text=capFirst(inp.value);
  if(!text){toast('Напишите мысль');return}
  u.media.thoughts.push({text,time:Date.now()});
  saveAll();renderMedia();toast('Мысль добавлена');
}
$$('.media-chip').forEach(ch=>ch.addEventListener('click',()=>{
  if(!session){openAuth();toast('Войдите, чтобы добавлять файлы');return}
  const cat=ch.dataset.media;
  if(mediaCat===cat){closeMedia();return}
  mediaCat=cat;
  $$('.media-chip').forEach(x=>x.classList.toggle('active',x.dataset.media===cat));
  renderMedia();
  $('#mediaPopup').hidden=false;
  $('#mediaPopup').scrollIntoView({behavior:'smooth',block:'nearest'});
}));

/* ---------- КОМПОЗЕР СТЕНЫ ---------- */
let wallAttach=null;
function showWallAttach(){
  const box=$('#wallAttachInfo');
  if(!wallAttach){box.hidden=true;box.innerHTML='';return}
  const names={photo:'📷 Фото',video:'🎬 Видео',music:'🎵 Музыка'};
  if(wallAttach.type==='music-list'&&wallAttach.items){
    box.hidden=false;
    box.innerHTML='<span class="attach-chip">🎵 Музыка: '+wallAttach.items.length+' трек(ов)<button type="button" class="attach-x" id="wallAttachX" title="Убрать файлы">✕</button></span>';
    box.querySelector('#wallAttachX').addEventListener('click',()=>{wallAttach=null;showWallAttach()});
    return;
  }
  box.hidden=false;
  box.innerHTML='<span class="attach-chip">'+names[wallAttach.type]+' '+escapeHTML(wallAttach.name||'файл')+'<button type="button" class="attach-x" id="wallAttachX" title="Убрать файл">✕</button></span>';
  box.querySelector('#wallAttachX').addEventListener('click',()=>{wallAttach=null;showWallAttach()});
}
function closeWall(){
  $('#wallComposer').hidden=true;
  wallAttach=null;showWallAttach();
  $('#wallText').value='';
}
$('#wallAddBtn').addEventListener('click',()=>{
  if(!session){openAuth();toast('Войдите, чтобы писать на стене');return}
  const wc=$('#wallComposer');
  wc.hidden=!wc.hidden;
  if(wc.hidden)closeWall();else $('#wallText').focus();
});
$('#wallCancel').addEventListener('click',closeWall);
$$('#wallComposer .chip').forEach(b=>b.addEventListener('click',()=>{
  if(!session){openAuth();toast('Войдите, чтобы прикреплять файлы');return}
  mediaFilePick('wall-'+b.dataset.w);
}));
$('#wallPublish').addEventListener('click',()=>{
  const u=me();
  if(!u){openAuth();toast('Войдите, чтобы публиковать');return}
  const text=$('#wallText').value.trim();
  if(!text&&!wallAttach){toast('Добавьте текст или прикрепите файл');return}
  const p={id:uid(),authorId:u.id,text,time:Date.now(),likes:0,reposts:0,comments:[],place:'wall',attach:wallAttach?(wallAttach.items?{type:wallAttach.type,items:wallAttach.items.map(x=>({...x}))}:{...wallAttach}):null};
  posts.push(p);saveAll();closeWall();renderProfile();refreshAll();
  toast('Запись опубликована на стене');
});

/* ---------- ПОИСК ---------- */
$('#globalSearch').addEventListener('keydown',e=>{
  if(e.key!=='Enter')return;
  const q=e.target.value.trim().toLowerCase();
  if(!q){showView('feed');return}
  $('#searchTitle').textContent='Поиск: «'+q+'»';
  const ug=$('#searchUsers');ug.innerHTML='';
  users.filter(u=>u.name.toLowerCase().includes(q)).forEach(u=>{
    const c=document.createElement('div');c.className='card person';
    c.innerHTML=avStr(u,'grid')+'<div><div class="person-name">'+escapeHTML(u.name)+'</div><div class="person-sub">'+(u.city||'')+'</div></div>';
    ug.appendChild(c);
  });
  const pg=$('#searchPosts');pg.innerHTML='';
  posts.filter(p=>(p.text||'').toLowerCase().includes(q)).forEach(p=>pg.appendChild(postCard(p)));
  if(!ug.children.length&&!pg.children.length)pg.innerHTML='<div class="card empty">Ничего не найдено. Попробуйте другие слова.</div>';
  showView('search');
});

/* ---------- ЭМОДЗИ-ПАНЕЛЬ ---------- */
const EMOJIS=['😀','😄','😁','😊','🙂','😉','😍','😘','😜','🤩','🥳','😎','🤔','🤗','😴','😂','🤣','😅','😢','😮','🤦','🤷','👍','👎','👌','✌️','🤝','🙏','💪','🔥','⭐','✨','💫','❤️','🧡','💛','💚','💙','💜','💯','🎉','🎊','🎁','🎵','🎶','📷','🎬','📖','☕','🍕','🌸','🌙','☀️','⚡','🚀','🏆','💬','👋','🙌'];
function closeAllEmoji(except){$$('.emoji-pop.open').forEach(p=>{if(p!==except)p.classList.remove('open')})}
function insertAtCursor(inp,text){
  let s=inp.selectionStart,e=inp.selectionEnd;
  if(s===null||s===undefined){s=inp.value.length;e=s}
  inp.value=inp.value.slice(0,s)+text+inp.value.slice(e);
  const np=s+text.length;
  try{inp.setSelectionRange(np,np)}catch(err){}
}
function attachEmoji(input,container,beforeEl){
  if(!input||!container||input.dataset.emojiReady)return;
  input.dataset.emojiReady='1';
  container.classList.add('emoji-anchor');
  const btn=document.createElement('button');
  btn.type='button';btn.className='emoji-btn';btn.title='Смайлики';btn.textContent='😊';
  const pop=document.createElement('div');pop.className='emoji-pop';
  pop.innerHTML=EMOJIS.map(e=>'<button type="button" class="emoji-item">'+e+'</button>').join('');
  if(beforeEl&&beforeEl.parentNode===container)container.insertBefore(btn,beforeEl);
  else container.appendChild(btn);
  container.appendChild(pop);
  btn.addEventListener('click',e=>{
    e.stopPropagation();
    const willOpen=!pop.classList.contains('open');
    closeAllEmoji(pop);
    pop.classList.toggle('open',willOpen);
  });
  pop.addEventListener('click',e=>{
    const it=e.target.closest('.emoji-item');if(!it)return;
    e.stopPropagation();
    insertAtCursor(input,it.textContent);
    pop.classList.remove('open');input.focus();
  });
}
document.addEventListener('click',e=>{
  if(e.target.closest&&(e.target.closest('.emoji-pop')||e.target.closest('.emoji-btn')))return;
  closeAllEmoji();
});

/* ---------- ОКНО ПОДТВЕРЖДЕНИЯ ---------- */
let pendingConfirm=null;
function askConfirm(text,yesLabel,onYes){
  $('#confirmText').textContent=text;
  $('#confirmYes').textContent=yesLabel||'Да';
  pendingConfirm=onYes;
  $('#confirmModal').classList.add('open');
}
$('#confirmYes').addEventListener('click',()=>{
  $('#confirmModal').classList.remove('open');
  const f=pendingConfirm;pendingConfirm=null;if(f)f();
});
$('#confirmNo').addEventListener('click',()=>{$('#confirmModal').classList.remove('open');pendingConfirm=null});
$('#confirmModal').addEventListener('click',e=>{
  if(e.target===$('#confirmModal')){$('#confirmModal').classList.remove('open');pendingConfirm=null}
});

/* ---------- КАСТОМНЫЙ ВИДЕОПЛЕЕР ПОД СТИЛЬ САЙТА ----------
   Свои кнопки и меню вместо стандартных: пуск/пауза, перемотка, громкость,
   скорость воспроизведения и выбор качества (от исходного до 144p).
   Пониженное качество рендерится через canvas — картинка реально становится
   ниже разрешением, звук и ход времени не меняются. */
let VP=null;
function fmtVTime(t){
  t=Math.max(0,Math.floor(t||0));
  const s=t%60,m=Math.floor(t/60)%60,h=Math.floor(t/3600);
  return (h?h+':'+String(m).padStart(2,'0'):m)+':'+String(s).padStart(2,'0');
}
function destroyPlayer(){
  if(!VP)return;
  try{VP.v.pause()}catch(e){}
  if(VP.raf)cancelAnimationFrame(VP.raf);
  if(VP.docClick)document.removeEventListener('click',VP.docClick);
  try{if(document.fullscreenElement)document.exitFullscreen()}catch(e){}
  VP=null;
}
function buildVideoPlayer(wrap,src){
  destroyPlayer();
  const box=document.createElement('div');
  box.className='lb-player';
  box.innerHTML=
    '<video class="vp-video" src="'+src+'" playsinline autoplay></video>'+
    '<canvas class="vp-canvas" hidden></canvas>'+
    '<div class="vp-click"></div>'+
    '<button class="vp-bigplay" hidden title="Воспроизвести">▶</button>'+
    '<div class="vctrl">'+
      '<div class="vbar" title="Перемотка"><div class="vbuf"></div><div class="vfill"><span class="vknob"></span></div></div>'+
      '<div class="vrow">'+
        '<button class="vbtn vplay" title="Пауза / Пуск">❚❚</button>'+
        '<span class="vtime"><span class="t-cur">0:00</span> / <span class="t-dur">0:00</span></span>'+
        '<button class="vbtn vmute" title="Звук вкл/выкл">🔊</button>'+
        '<input class="vvol" type="range" min="0" max="1" step="0.05" value="1" title="Громкость">'+
        '<span class="spacer"></span>'+
        '<span class="vq"></span>'+
        '<button class="vbtn vmenu-btn" title="Настройки">⋮</button>'+
        '<button class="vbtn vfull" title="Во весь экран">⛶</button>'+
      '</div>'+
    '</div>'+
    '<div class="vmenu" hidden></div>';
  wrap.appendChild(box);
  const v=box.querySelector('.vp-video'),cv=box.querySelector('.vp-canvas'),
        click=box.querySelector('.vp-click'),big=box.querySelector('.vp-bigplay'),
        bar=box.querySelector('.vbar'),fill=box.querySelector('.vfill'),buf=box.querySelector('.vbuf'),
        play=box.querySelector('.vplay'),tCur=box.querySelector('.t-cur'),tDur=box.querySelector('.t-dur'),
        mute=box.querySelector('.vmute'),vol=box.querySelector('.vvol'),vq=box.querySelector('.vq'),
        menuBtn=box.querySelector('.vmenu-btn'),menu=box.querySelector('.vmenu'),
        full=box.querySelector('.vfull');
  const ctx=cv.getContext('2d');
  const STD=[2160,1440,1080,720,480,360,240,144];
  const st={v,cv,click,big,bar,fill,buf,play,tCur,tDur,mute,vol,vq,menu,menuBtn,full,
            raf:0,vw:0,vh:0,q:0,quals:[],speed:1,view:'root',drag:false,docClick:null};
  VP=st;
  function draw(){
    if(VP!==st||cv.hidden)return;
    ctx.drawImage(v,0,0,cv.width,cv.height);
    if(v.paused||v.ended){st.raf=0;return}
    st.raf=requestAnimationFrame(draw);
  }
  function applyQ(h){
    st.q=h;
    const useCv=h&&st.vh&&h<st.vh;
    if(useCv){
      const w=Math.max(2,Math.round(st.vw*h/st.vh/2)*2);
      cv.width=w;cv.height=h;
      cv.hidden=false;v.style.visibility='hidden';
      cancelAnimationFrame(st.raf);st.raf=requestAnimationFrame(draw);
    }else{
      cancelAnimationFrame(st.raf);st.raf=0;
      cv.hidden=true;v.style.visibility='visible';
    }
    renderMenu();
  }
  function setSpeed(r){st.speed=r;v.playbackRate=r;renderMenu()}
  function renderMenu(){
    vq.textContent=st.q?st.q+'p':'';
    if(st.view==='root'){
      menu.innerHTML=
        '<button class="vmenu-item" data-go="speed"><span>Скорость воспроизведения</span><span class="vbadge">'+(st.speed===1?'обычная':st.speed+'×')+'</span></button>'+
        '<button class="vmenu-item" data-go="quality"><span>Качество</span><span class="vbadge">'+(st.q?st.q+'p':(st.vh?'исходное · '+st.vh+'p':'исходное'))+'</span></button>';
    }else if(st.view==='speed'){
      menu.innerHTML=
        '<button class="vmenu-item back" data-go="root"><span>‹ Назад</span></button>'+
        [0.25,0.5,0.75,1,1.25,1.5,2].map(r=>
          '<button class="vmenu-item opt'+(st.speed===r?' on':'')+'" data-rate="'+r+'"><span>'+(r===1?'Обычная':r+'×')+'</span>'+(st.speed===r?'<span class="vmark">✓</span>':'')+'</button>'
        ).join('');
    }else{
      menu.innerHTML=
        '<button class="vmenu-item back" data-go="root"><span>‹ Назад</span></button>'+
        '<button class="vmenu-item opt'+(st.q===0?' on':'')+'" data-q="0"><span>Исходное'+(st.vh?' · '+st.vh+'p':'')+'</span>'+(st.q===0?'<span class="vmark">✓</span>':'')+'</button>'+
        st.quals.map(h=>
          '<button class="vmenu-item opt'+(st.q===h?' on':'')+'" data-q="'+h+'"><span>'+h+'p</span>'+(st.q===h?'<span class="vmark">✓</span>':'')+'</button>'
        ).join('');
    }
  }
  function toggle(){
    if(v.paused){const p=v.play();if(p&&p.catch)p.catch(()=>{})}
    else v.pause();
  }
  function seekTo(clientX){
    const r=bar.getBoundingClientRect();
    const x=Math.min(1,Math.max(0,(clientX-r.left)/Math.max(1,r.width)));
    if(v.duration)v.currentTime=x*v.duration;
  }
  v.addEventListener('loadedmetadata',()=>{
    st.vw=v.videoWidth||0;st.vh=v.videoHeight||0;
    st.quals=STD.filter(h=>h<st.vh);
    tDur.textContent=fmtVTime(v.duration);
    renderMenu();
  });
  v.addEventListener('timeupdate',()=>{
    tCur.textContent=fmtVTime(v.currentTime);
    if(v.duration&&!st.drag)fill.style.width=(v.currentTime/v.duration*100)+'%';
    let end=0;
    for(let i=0;i<v.buffered.length;i++)if(v.buffered.end(i)>end)end=v.buffered.end(i);
    if(v.duration)buf.style.width=Math.min(100,end/v.duration*100)+'%';
  });
  v.addEventListener('play',()=>{
    play.textContent='❚❚';big.hidden=true;
    if(!cv.hidden){cancelAnimationFrame(st.raf);st.raf=requestAnimationFrame(draw)}
  });
  v.addEventListener('pause',()=>{
    play.textContent='▶';big.hidden=false;
    if(!cv.hidden)ctx.drawImage(v,0,0,cv.width,cv.height);
  });
  v.addEventListener('seeked',()=>{if(!cv.hidden)ctx.drawImage(v,0,0,cv.width,cv.height)});
  v.addEventListener('ended',()=>{play.textContent='▶';big.hidden=false});
  v.addEventListener('waiting',()=>box.classList.add('v-loading'));
  v.addEventListener('playing',()=>box.classList.remove('v-loading'));
  v.addEventListener('volumechange',()=>{
    mute.textContent=(v.muted||!v.volume)?'🔇':'🔊';
    vol.value=v.muted?0:v.volume;
  });
  let tried=false;
  v.addEventListener('canplay',()=>{
    box.classList.remove('v-loading');
    if(!tried){tried=true;if(v.paused){const p=v.play();if(p&&p.catch)p.catch(()=>{})}}
  });
  play.addEventListener('click',toggle);
  click.addEventListener('click',toggle);
  click.addEventListener('dblclick',()=>{full.click()});
  big.addEventListener('click',toggle);
  mute.addEventListener('click',()=>{v.muted=!v.muted});
  vol.addEventListener('input',()=>{v.volume=+vol.value;v.muted=(+vol.value===0)});
  bar.addEventListener('pointerdown',e=>{
    st.drag=true;seekTo(e.clientX);
    const mv=ev=>seekTo(ev.clientX);
    const up=()=>{st.drag=false;window.removeEventListener('pointermove',mv);window.removeEventListener('pointerup',up)};
    window.addEventListener('pointermove',mv);
    window.addEventListener('pointerup',up);
  });
  menuBtn.addEventListener('click',e=>{
    e.stopPropagation();
    st.view='root';renderMenu();
    menu.hidden=!menu.hidden;
  });
  menu.addEventListener('click',e=>{
    e.stopPropagation();
    const b=e.target.closest('.vmenu-item');
    if(!b)return;
    if(b.dataset.go){st.view=b.dataset.go;renderMenu();return}
    if(b.dataset.rate){setSpeed(+b.dataset.rate);st.view='root';renderMenu();return}
    if(b.dataset.q!==undefined){
      applyQ(+b.dataset.q);
      menu.hidden=true;
    }
  });
  st.docClick=()=>{if(!menu.hidden)menu.hidden=true};
  document.addEventListener('click',st.docClick);
  full.addEventListener('click',()=>{
    if(document.fullscreenElement){document.exitFullscreen();return}
    const vid=box.querySelector('video');
    if(vid){
      if(vid.requestFullscreen)vid.requestFullscreen();
      else if(vid.webkitEnterFullscreen)vid.webkitEnterFullscreen(); /* iPhone */
      else if(vid.webkitRequestFullscreen)vid.webkitRequestFullscreen();
      return;
    }
    const shell=document.getElementById('lbShell');
    if(shell&&shell.requestFullscreen)shell.requestFullscreen();
  });
  st.toggle=toggle;
  st.seek=d=>{if(v.duration)v.currentTime=Math.min(v.duration,Math.max(0,v.currentTime+d))};
  st.toggleFull=()=>full.click();
  renderMenu();
  if(v.paused)big.hidden=false;
}

/* ---------- ПРОСМОТРЩИК ФОТО/ВИДЕО: РАМКА КАК ВО ВКОНТАКТЕ ---------- */
let lbItems=[],lbIdx=0,lbCtx=null,lbVideo=false,lbPh=null;
function lbRender(){
  destroyPlayer();
  const it=lbItems[lbIdx];
  const wrap=$('#lbMedia'),fr=$('#lbFrame');
  const oldV=wrap.querySelector('video');if(oldV){try{oldV.pause()}catch(e){}}
  wrap.innerHTML='';
  fr.classList.remove('plain');
  if(!it&&!lbPh){fr.style.display='none'}
  else{
    fr.style.display='flex';
    if(lbPh){
      fr.classList.add('plain');
      const d=document.createElement('div');d.className='lb-ph';d.style.background=lbPh;
      wrap.appendChild(d);lbPh=null;
    }else if(lbVideo){
      buildVideoPlayer(wrap,it);
    }else{
      const img=document.createElement('img');img.id='lightboxImg';img.src=it;img.alt='';
      wrap.appendChild(img);
    }
  }
  const multi=lbItems.length>1&&!lbVideo;
  $('#lbPrev').hidden=!multi;$('#lbNext').hidden=!multi;
  let cnt='';
  if(lbVideo){
    const o=lbCtx&&lbCtx.owner;
    if(o&&o.media&&Array.isArray(o.media.video)&&o.media.video.length){
      const i=o.media.video.findIndex(x=>sameUrl(x.src,lbItems[lbIdx]));
      if(i>=0)cnt='Видео '+(i+1)+' из '+o.media.video.length;
    }
  }else cnt=multi?(lbIdx+1)+' / '+lbItems.length:'';
  $('#lbCounter').textContent=cnt;
  renderLbSide();
}
function openGallery(items,idx,ctx){
  lbItems=(items||[]).filter(Boolean);
  lbIdx=Math.max(0,Math.min(idx||0,lbItems.length-1));
  lbVideo=false;lbPh=null;lbCtx=ctx||null;
  $('#lightbox').classList.remove('lb-wide');
  lbRender();
  $('#lightbox').classList.add('open');
}
function openLightbox(src,ctx){if(!src)return;openGallery([src],0,ctx)}
function openVideo(src,ctx){if(!src)return;lbItems=[src];lbIdx=0;lbVideo=true;lbPh=null;lbCtx=ctx||null;$('#lightbox').classList.add('lb-wide');lbRender();$('#lightbox').classList.add('open')}
function openPlaceholder(grad){
  lbItems=[];lbIdx=0;lbVideo=false;lbCtx=null;lbPh=grad;
  $('#lightbox').classList.remove('lb-wide');
  $('#lbPrev').hidden=true;$('#lbNext').hidden=true;$('#lbCounter').textContent='';
  lbRender();
  $('#lightbox').classList.add('open');
}
function closeLightbox(){
  destroyPlayer();
  const wrap=$('#lbMedia');const v=wrap&&wrap.querySelector('video');
  if(v){try{v.pause()}catch(e){}}
  $('#lightbox').classList.remove('open');
  $('#lightbox').classList.remove('lb-wide');
  const fr=$('#lbFrame');if(fr){fr.style.display='none';fr.classList.remove('plain')}
  wrap.innerHTML='';
  lbItems=[];lbIdx=0;lbCtx=null;lbVideo=false;lbPh=null;
}
/* Панель справа: автор записи, значки-действия и комментарии */
function renderLbSide(){
  const side=$('#lbSide');if(!side)return;
  const ctx=lbCtx;
  const p=(ctx&&ctx.post)?(posts.find(x=>x.id===ctx.post.id)||null):null;
  if(!p){
    const own=(ctx&&ctx.owner)||null;
    side.innerHTML=(own
      ?'<div class="lb-side-top">'+avStr(own,'post')+'<div><div class="lb-side-name">'+escapeHTML(own.name)+'</div><div class="lb-side-sub">'+escapeHTML(ctx.label||'Медиафайл')+'</div></div></div>'
      :'')
      +'<div class="lb-side-note">'+(lbItems.length>1?'Листайте стрелками ‹ › или клавишами ← → — всего файлов: '+lbItems.length:'Просмотр')+'</div>';
    return;
  }
  const author=userById(p.authorId)||{name:'Неизвестный',color:'#666'};
  const mine=session&&p.authorId===session;
  const isLiked=liked.includes(p.id),isBm=bookmarked.includes(p.id),isRep=reposted.includes(p.id);
  side.innerHTML=
    '<div class="lb-side-top">'+avStr(author,'post')+
      '<div><div class="lb-side-name">'+escapeHTML(author.name)+adminBadgeHTML(author)+'</div><div class="lb-side-sub">'+ago(p.time)+(p.edited?' · изменено':'')+'</div></div>'+
    '</div>'+
    (p.text?'<div class="lb-side-text">'+linkify(p.text)+'</div>':'')+
    (p.attach?'':embedHTML(firstUrl(p.text))+linkCardHTML(firstUrl(p.text)))+
    '<div class="lb-actions">'+
      '<button class="lb-act like'+(isLiked?' liked':'')+'" data-a="like">❤ <span>'+(p.likes||0)+'</span></button>'+
      '<button class="lb-act" data-a="comment" title="Написать комментарий">💬 <span>'+(p.comments?p.comments.length:0)+'</span></button>'+
      '<button class="lb-act'+(isRep?' liked':'')+'" data-a="repost" title="Поделиться">↪ <span>'+(p.reposts||0)+'</span></button>'+
      '<button class="lb-act bm'+(isBm?' bm':'')+'" data-a="bm" title="В закладки">🔖</button>'+
      ((mine||adminActive())?'<button class="lb-act del" data-a="del" title="Удалить запись">🗑</button>':'')+
    '</div>'+
    '<div class="lb-comments">'+
      ((p.comments||[]).length?'':'<div class="lb-no-comments">Оставьте первый комментарий</div>')+
      (p.comments||[]).map(c=>{
        const own=session&&c.uid===session;
        return '<div class="comment" data-ctime="'+c.time+'">'+avStr(userById(c.uid),'cmt')+
          '<div class="comment-main"><div class="comment-name">'+escapeHTML(c.name)+adminBadgeHTML(userById(c.uid))+'</div><div class="comment-text">'+linkify(c.text)+'</div><div class="post-time">'+ago(c.time)+'</div></div>'+
          ((own||adminActive())?'<span class="comment-tools"><button class="c-del" title="Удалить комментарий">🗑</button></span>':'')+
        '</div>';
      }).join('')+
      '<div class="comment-input lb-comment-input"><input type="text" placeholder="Ваш комментарий..."><button class="btn-primary" style="padding:7px 14px;font-size:13px">OK</button></div>'+
    '</div>';
  enhanceLinkCards(side);
  const refresh=()=>{renderLbSide();renderFeed()};
  side.querySelector('[data-a=like]').addEventListener('click',()=>{
    if(!session){openAuth();return}
    const i=liked.indexOf(p.id);
    if(i<0){liked.push(p.id);siteMutate(s=>{const q=s.posts.find(x=>x.id===p.id);if(q)q.likes=(q.likes||0)+1;return s})}
    else{liked.splice(i,1);siteMutate(s=>{const q=s.posts.find(x=>x.id===p.id);if(q)q.likes=Math.max(0,(q.likes||0)-1);return s})}
    pushMy();refresh();renderBookmarks();
  });
  side.querySelector('[data-a=comment]').addEventListener('click',()=>{
    const inp=side.querySelector('.lb-comment-input input');if(inp)inp.focus();
  });
  side.querySelector('[data-a=repost]').addEventListener('click',()=>openRepostModal(p));
  side.querySelector('[data-a=bm]').addEventListener('click',()=>{
    if(!session){openAuth();return}
    const i=bookmarked.indexOf(p.id);
    if(i<0){bookmarked.push(p.id);if(!bmUnread.includes(p.id))bmUnread.push(p.id);toast('Добавлено в закладки')}
    else{bookmarked.splice(i,1);bmUnread=bmUnread.filter(x=>x!==p.id);toast('Убрано из закладок')}
    pushMy();updateBadges();refresh();
  });
  const del=side.querySelector('[data-a=del]');
  if(del)del.addEventListener('click',()=>{
    askConfirm('Вы действительно хотите удалить эту запись?','Удалить',async()=>{
      await siteMutate(s=>{s.posts=s.posts.filter(x=>x.id!==p.id);return s});try{if(p.attach&&p.attach.src)delStorage(p.attach.src)}catch(e){}
      liked=liked.filter(id=>id!==p.id);bookmarked=bookmarked.filter(id=>id!==p.id);reposted=reposted.filter(id=>id!==p.id);
      pushMy();refreshAll();updateBadges();toast('Запись удалена');
      closeLightbox();
    });
  });
  const ci=side.querySelector('.lb-comment-input');
  const send=()=>{
    const inp=ci.querySelector('input');const text=inp.value.trim();
    if(!text)return;
    if(!session){openAuth();toast('Войдите, чтобы комментировать');return}
    const c={uid:session,name:me().name,text,time:Date.now()};
    openComments.add(p.id);
    mutatePost(p.id,q=>{(q.comments=q.comments||[]).push(c)}).then(ok=>{inp.value='';if(ok)renderLbSide()});
  };
  ci.querySelector('button').addEventListener('click',send);
  ci.querySelector('input').addEventListener('keydown',e=>{if(e.key==='Enter')send()});
  attachEmoji(ci.querySelector('input'),ci,ci.querySelector('button'));
  side.querySelectorAll('.c-del').forEach(btn=>btn.addEventListener('click',()=>{
    const wrapc=btn.closest('.comment');const tm=+wrapc.dataset.ctime;
    askConfirm('Удалить ваш комментарий?','Удалить',async()=>{
      const ok=await mutatePost(p.id,q=>{if(q.comments)q.comments=q.comments.filter(c=>c.time!==tm)});
      if(ok){toast('Комментарий удалён');renderLbSide()}
    });
  }));
}
$('#lbMedia').addEventListener('click',e=>e.stopPropagation());
$('#lightboxClose').addEventListener('click',e=>{e.stopPropagation();closeLightbox()});
$('#lbPrev').addEventListener('click',e=>{e.stopPropagation();if(!lbItems.length)return;lbIdx=(lbIdx-1+lbItems.length)%lbItems.length;lbRender()});
$('#lbNext').addEventListener('click',e=>{e.stopPropagation();if(!lbItems.length)return;lbIdx=(lbIdx+1)%lbItems.length;lbRender()});
$('#lightbox').addEventListener('click',e=>{if(e.target===$('#lightbox'))closeLightbox()});
document.addEventListener('keydown',e=>{
  if($('#lightbox').classList.contains('open')){
    if(e.key==='Escape'){closeLightbox();closeAllEmoji();return}
    if(lbVideo&&VP&&e.target.tagName!=='INPUT'&&e.target.tagName!=='TEXTAREA'){
      if(e.key==='ArrowLeft'){VP.seek(-5);e.preventDefault();return}
      if(e.key==='ArrowRight'){VP.seek(5);e.preventDefault();return}
      if(e.key===' '){VP.toggle();e.preventDefault();return}
      if(e.key==='f'||e.key==='F'){VP.toggleFull();e.preventDefault();return}
    }
    if(lbItems.length>1&&!lbVideo){
      if(e.key==='ArrowLeft'){lbIdx=(lbIdx-1+lbItems.length)%lbItems.length;lbRender()}
      if(e.key==='ArrowRight'){lbIdx=(lbIdx+1)%lbItems.length;lbRender()}
    }
    return;
  }
  if(e.key==='Escape')closeAllEmoji();
});

/* ---------- РЕПОСТ ---------- */
let repostTarget=null;
function openRepostModal(p){
  if(!session){openAuth();toast('Войдите, чтобы делиться записями');return}
  repostTarget=p;
  $('#repostModal').classList.add('open');
}
function closeRepostModal(){$('#repostModal').classList.remove('open');repostTarget=null}
$('#repostClose').addEventListener('click',closeRepostModal);
$('#repostModal').addEventListener('click',e=>{if(e.target===$('#repostModal'))closeRepostModal()});
$('#rpToMsg').addEventListener('click',()=>{closeRepostModal();openRepostDrawer('friends')});
$('#rpToComm').addEventListener('click',()=>{closeRepostModal();openRepostDrawer('communities')});
function repostText(p){
  const author=userById(p.authorId);
  let t='↪ Репост от '+(author?author.name:'автора')+':';
  if(p.text)t+='\n'+p.text;
  if(p.attach){const names={photo:'📷 фото',video:'🎬 видео',music:'🎵 аудио'};t+='\n(вложение: '+(names[p.attach.type]||'файл')+')'}
  return t;
}
async function doRepost(kind,target){
  const p=repostTarget;if(!p)return;
  if(!reposted.includes(p.id))reposted.push(p.id);
  if(kind==='friend'){
    const u=userById(target);if(!u)return;
    const k=await ensureChat(target);
    const msg={id:'m'+uid(),from:session,text:repostText(p),time:Date.now()};
    let ch=chats.find(c=>c.key===k);
    if(ch){ch.msgs.push(msg);currentChat=k}
    await chatMutate(k,r=>{r.msgs=(r.msgs||[]).concat([msg]);return r});
    toast('Запись отправлена в сообщения: '+u.name);
  } else {
    toast('Запись отправлена в «'+target.name+'»');
  }
  await siteMutate(s=>{const q=s.posts.find(x=>x.id===p.id);if(q)q.reposts=(q.reposts||0)+1;return s});
  pushMy();refreshAll();updateBadges();
  repostTarget=null;
}
function openRepostDrawer(kind){
  $('#repostDrawer').style.visibility='visible';
  const head=$('#drawerTitle'),body=$('#drawerBody');
  head.textContent=kind==='friends'?'Отправить в личные сообщения':'Выбрать сообщество';
  body.innerHTML='';
  if(kind==='friends'){
    const list=friends.map(userById).filter(Boolean);
    if(!list.length)body.innerHTML='<div class="empty">Пока нет друзей, с которыми у вас взаимная подписка. Заявки и добавление в друзья — в разделе «Друзья».</div>';
    list.forEach(u=>{
      const row=document.createElement('div');row.className='drawer-item';
      row.innerHTML=avStr(u,'grid')+'<div style="flex:1;min-width:0"><div class="person-name">'+escapeHTML(u.name)+'</div><div class="person-sub">взаимная подписка</div></div>';
      row.addEventListener('click',()=>{doRepost('friend',u.id);closeRepostDrawer()});
      body.appendChild(row);
    });
  } else {
    const own=comms.filter(c=>c.ownerId===session);
    if(!own.length)body.innerHTML='<div class="empty">Вы пока не создали своих сообществ. Пересылать в сообщество может его создатель — создайте своё в разделе «Сообщества».</div>';
    own.forEach(cm=>{
      const row=document.createElement('div');row.className='drawer-item';
      row.innerHTML='<span class="avatar-ph grid" style="background:linear-gradient(90deg,var(--accent),var(--accent2))">🏰</span>'+
        '<div style="flex:1;min-width:0"><div class="person-name">'+escapeHTML(cm.name)+'</div><div class="person-sub">вы главный администратор</div></div><span class="badge-own">👑</span>';
      row.addEventListener('click',()=>{doRepost('community',cm);closeRepostDrawer()});
      body.appendChild(row);
    });
  }
  $('#drawerBackdrop').classList.add('show');
  $('#repostDrawer').classList.add('open');
}
function closeRepostDrawer(){
  $('#drawerBackdrop').classList.remove('show');
  $('#repostDrawer').classList.remove('open');
  $('#repostDrawer').style.visibility='hidden';
}
$('#drawerClose').addEventListener('click',closeRepostDrawer);
$('#drawerBackdrop').addEventListener('click',closeRepostDrawer);

/* ---------- ЭМОДЗИ НА ПОСТОЯННЫХ ПОЛЯХ ---------- */
attachEmoji($('#msgInput'),$('.chat-input'),$('#sendBtn'));
attachEmoji($('#postText'),$('.composer-actions'),$('#publishBtn'));
const wActs=$('#wallComposer .composer-actions');
attachEmoji($('#wallText'),wActs,wActs.querySelector('.chip'));


/* ---------- ЗАКРЫТЫЙ РЕЖИМ: сайт виден только после входа ---------- */
function applyLock(){
  const locked=!session;
  document.body.classList.toggle('locked',locked);
  let ov=document.getElementById('lockOverlay');
  if(!ov){
    ov=document.createElement('div');
    ov.id='lockOverlay';
    document.body.appendChild(ov);
  }
  if(locked){
    const rb=$('.tab-btn[data-tab="reg"]');
    if(rb&&!rb.classList.contains('active'))rb.click();
    openAuth();
  }
}
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
let cloudBooted=false;
async function bootCloud(){
  let ok=await initCloud();
  for(let i=0;i<3&&!ok;i++){ await sleep(2500); ok=await initCloud(); }
  if(!ok)return;
  let loaded=false;
  for(let i=0;i<3&&!loaded;i++){
    try{ await loadCloud(); loaded=true; }
    catch(e){ if(i===2)cloudError('База недоступна ('+((e&&e.message)||e)+') — обновите страницу позже'); else await sleep(2500); }
  }
  if(!loaded)return;
  cloudBooted=true;
  if(session){
    const su=users.find(u=>u.id===session);
    if(su){ try{local.set('sf_self',su)}catch(e){} }
    else{
      session=null;local.set('sf_session',null);local.set('sf_self',null);
      applyLock();
    }
  }
  buildTicker();renderPossible();updateHeader();updateBadges();renderProfile();rerenderActive();
}

/* ---------- СТАРТ ---------- */
/* ---------- СТРАНИЦА ПОСЛЕ ОБНОВЛЕНИЯ: остаёмся на том же месте ---------- */
if('scrollRestoration' in history)history.scrollRestoration='manual';
let sfScrollSaved=0;
try{sfScrollSaved=parseInt(sessionStorage.getItem('sf_scroll')||'',10)||0}catch(e){}
window.addEventListener('beforeunload',()=>{try{sessionStorage.setItem('sf_scroll',String(Math.round(window.scrollY||0)))}catch(e){}});
if(sfScrollSaved>0){
  const sfRestore=()=>window.scrollTo(0,sfScrollSaved);
  requestAnimationFrame(sfRestore);
  if(document.readyState!=='complete')window.addEventListener('load',()=>requestAnimationFrame(sfRestore),{once:true});
  setTimeout(sfRestore,700);setTimeout(sfRestore,1800);
}

(async function init(){
  if(!document.querySelector('meta[name="viewport"]')){
    const m=document.createElement('meta');m.name='viewport';m.content='width=device-width, initial-scale=1';
    document.head.appendChild(m);
  }
  closeRepostDrawer();
  buildTicker();
  updateHeader();
  updateBadges();
  setOnline(false);
  applyLock();
  const SAVED_VIEWS=['feed','messages','friends','communities','photos','music','bookmarks','profile','settings'];
  const savedView=local.get('sf_view','feed');
  if(savedView==='profile'){
    const bself=local.get('sf_self',null);
    const svu=local.get('sf_view_user',null);
    if(svu&&bself&&bself.id===session)viewUserId=+svu;
  }
  showView(SAVED_VIEWS.includes(savedView)?savedView:'feed');
  bootCloud();
  setInterval(syncTick,4000);
})();

/* ===== ПРОСМОТРЩИК v42: медиа-комментарии + строка ввода внизу рамки ===== */
let mcommsCache={},mcommsLoaded=false,mcommsLoading=null;
function mcommsFor(url){return mcommsCache[url]||[]}
function ensureMcomms(){
  if(mcommsLoaded)return;
  if(!mcommsLoading){
    mcommsLoading=(async()=>{
      try{mcommsCache=(await kvGet('mcomms'))||{}}catch(e){mcommsCache={}}
      mcommsLoaded=true;
      if($('#lightbox').classList.contains('open'))renderLbSide();
    })();
  }
}
async function saveMcomms(){
  try{await kvSet('mcomms',mcommsCache)}
  catch(e){toast('Нет связи с базой — изменения не сохранились')}
}
(function ensureLbInputBar(){
  const fr=document.getElementById('lbFrame');if(!fr)return;
  if(!document.getElementById('lbInputBar')){
    const bar=document.createElement('div');bar.id='lbInputBar';bar.style.display='none';
    fr.appendChild(bar);
  }
})();
function renderLbInputBar(){
  const bar=document.getElementById('lbInputBar');if(!bar)return;
  const ctx=lbCtx;
  const p=(ctx&&ctx.post)?(posts.find(x=>x.id===ctx.post.id)||null):null;
  const it=lbItems[lbIdx];
  const mUrl=(!p&&typeof it==='string')?it:null;
  if(!p&&!mUrl){bar.style.display='none';return}
  bar.style.display='flex';
  bar.innerHTML='<input type="text" placeholder="Написать комментарий..." autocomplete="off">'
    +'<button class="lb-emoji" title="Эмодзи">🙂</button>'
    +'<button class="lb-send" title="Отправить">➤</button>';
  const inp=bar.querySelector('input');
  const send=()=>{
    const text=inp.value.trim();if(!text)return;
    if(!session){openAuth();toast('Войдите, чтобы комментировать');return}
    const c={uid:session,name:(me()?me().name:'Гость'),text,time:Date.now()};
    if(p){
      openComments.add(p.id);
      mutatePost(p.id,q=>{(q.comments=q.comments||[]).push(c)}).then(ok=>{
        if(ok){inp.value='';renderLbSide()}
      });
    }else{
      (mcommsCache[mUrl]=mcommsCache[mUrl]||[]).push(c);
      inp.value='';renderLbSide();
      saveMcomms();
    }
  };
  bar.querySelector('.lb-send').addEventListener('click',send);
  inp.addEventListener('keydown',e=>{if(e.key==='Enter')send();e.stopPropagation()});
  attachEmoji(inp,bar,bar.querySelector('.lb-emoji'));
}
function renderLbSide(){
  ensureMcomms();
  renderLbInputBar();
  const side=$('#lbSide');if(!side)return;
  const ctx=lbCtx;
  const p=(ctx&&ctx.post)?(posts.find(x=>x.id===ctx.post.id)||null):null;
  const it=lbItems[lbIdx];
  const mUrl=(!p&&typeof it==='string')?it:null;
  if(!p){
    const own=(ctx&&ctx.owner)||null;
    const mcs=mUrl?mcommsFor(mUrl):[];
    side.innerHTML=(own
      ?'<div class="lb-side-top">'+avStr(own,'post')+'<div><div class="lb-side-name">'+escapeHTML(own.name)+'</div><div class="lb-side-sub">'+escapeHTML(ctx.label||'Медиафайл')+'</div></div></div>'
      :'')
      +'<div class="lb-side-note">'+(lbItems.length>1?'Листайте стрелками ‹ › или клавишами ← → — всего файлов: '+lbItems.length:'Просмотр')+'</div>'
      +'<div class="lb-comments">'
      +(mcs.length?'':'<div class="lb-no-comments">'+(mUrl?'Оставьте первый комментарий':'')+'</div>')
      +mcs.map(c=>{
        const own=session&&c.uid===session;
        return '<div class="comment" data-ctime="'+c.time+'">'+avStr(userById(c.uid)||{name:'Гость',color:'#666'},'cmt')
          +'<div class="comment-main"><div class="comment-name">'+escapeHTML(c.name)+adminBadgeHTML(userById(c.uid))+'</div><div class="comment-text">'+linkify(c.text)+'</div><div class="post-time">'+ago(c.time)+'</div></div>'
          +((own||adminActive())?'<span class="comment-tools"><button class="c-del" title="Удалить комментарий">🗑</button></span>':'')
          +'</div>';
      }).join('')
      +'</div>';
    side.querySelectorAll('.c-del').forEach(btn=>btn.addEventListener('click',()=>{
      const wrapc=btn.closest('.comment');const tm=+wrapc.dataset.ctime;
      askConfirm('Удалить ваш комментарий?','Удалить',()=>{
        mcommsCache[mUrl]=mcommsCache[mUrl].filter(c=>!(c.uid===session&&c.time===tm));
        saveMcomms();renderLbSide();toast('Комментарий удалён');
      });
    }));
    return;
  }
  const author=userById(p.authorId)||{name:'Неизвестный',color:'#666'};
  const mine=session&&p.authorId===session;
  const isLiked=liked.includes(p.id),isBm=bookmarked.includes(p.id),isRep=reposted.includes(p.id);
  side.innerHTML=
    '<div class="lb-side-top">'+avStr(author,'post')+
      '<div><div class="lb-side-name">'+escapeHTML(author.name)+adminBadgeHTML(author)+'</div><div class="lb-side-sub">'+ago(p.time)+(p.edited?' · изменено':'')+'</div></div>'+
    '</div>'+
    (p.text?'<div class="lb-side-text">'+linkify(p.text)+'</div>':'')+
    (p.attach?'':embedHTML(firstUrl(p.text))+linkCardHTML(firstUrl(p.text)))+
    '<div class="lb-actions">'+
      '<button class="lb-act like'+(isLiked?' liked':'')+'" data-a="like">❤ <span>'+(p.likes||0)+'</span></button>'+
      '<button class="lb-act" data-a="comment" title="Написать комментарий">💬 <span>'+(p.comments?p.comments.length:0)+'</span></button>'+
      '<button class="lb-act'+(isRep?' liked':'')+'" data-a="repost" title="Поделиться">↪ <span>'+(p.reposts||0)+'</span></button>'+
      '<button class="lb-act bm'+(isBm?' bm':'')+'" data-a="bm" title="В закладки">🔖</button>'+
      ((mine||adminActive())?'<button class="lb-act del" data-a="del" title="Удалить запись">🗑</button>':'')+
    '</div>'+
    '<div class="lb-comments">'+
      ((p.comments||[]).length?'':'<div class="lb-no-comments">Оставьте первый комментарий</div>')+
      (p.comments||[]).map(c=>{
        const own=session&&c.uid===session;
        return '<div class="comment" data-ctime="'+c.time+'">'+avStr(userById(c.uid),'cmt')+
          '<div class="comment-main"><div class="comment-name">'+escapeHTML(c.name)+adminBadgeHTML(userById(c.uid))+'</div><div class="comment-text">'+linkify(c.text)+'</div><div class="post-time">'+ago(c.time)+'</div></div>'+
          ((own||adminActive())?'<span class="comment-tools"><button class="c-del" title="Удалить комментарий">🗑</button></span>':'')+
        '</div>';
      }).join('')+
    '</div>';
  enhanceLinkCards(side);
  const refresh=()=>{renderLbSide();renderFeed()};
  side.querySelector('[data-a=like]').addEventListener('click',()=>{
    if(!session){openAuth();return}
    const i=liked.indexOf(p.id);
    if(i<0){liked.push(p.id);siteMutate(s=>{const q=s.posts.find(x=>x.id===p.id);if(q)q.likes=(q.likes||0)+1;return s})}
    else{liked.splice(i,1);siteMutate(s=>{const q=s.posts.find(x=>x.id===p.id);if(q)q.likes=Math.max(0,(q.likes||0)-1);return s})}
    pushMy();refresh();renderBookmarks();
  });
  side.querySelector('[data-a=comment]').addEventListener('click',()=>{
    const bar=document.getElementById('lbInputBar');
    const inp=bar&&bar.querySelector('input');if(inp)inp.focus();
  });
  side.querySelector('[data-a=repost]').addEventListener('click',()=>openRepostModal(p));
  side.querySelector('[data-a=bm]').addEventListener('click',()=>{
    if(!session){openAuth();return}
    const i=bookmarked.indexOf(p.id);
    if(i<0){bookmarked.push(p.id);if(!bmUnread.includes(p.id))bmUnread.push(p.id);toast('Добавлено в закладки')}
    else{bookmarked.splice(i,1);bmUnread=bmUnread.filter(x=>x!==p.id);toast('Убрано из закладок')}
    pushMy();updateBadges();refresh();
  });
  const del=side.querySelector('[data-a=del]');
  if(del)del.addEventListener('click',()=>{
    askConfirm('Вы действительно хотите удалить эту запись?','Удалить',async()=>{
      await siteMutate(s=>{s.posts=s.posts.filter(x=>x.id!==p.id);return s});try{if(p.attach&&p.attach.src)delStorage(p.attach.src)}catch(e){}
      liked=liked.filter(id=>id!==p.id);bookmarked=bookmarked.filter(id=>id!==p.id);reposted=reposted.filter(id=>id!==p.id);
      pushMy();refreshAll();updateBadges();toast('Запись удалена');
      closeLightbox();
    });
  });
  side.querySelectorAll('.c-del').forEach(btn=>btn.addEventListener('click',()=>{
    const wrapc=btn.closest('.comment');const tm=+wrapc.dataset.ctime;
    askConfirm('Удалить ваш комментарий?','Удалить',async()=>{
      const ok=await mutatePost(p.id,q=>{if(q.comments)q.comments=q.comments.filter(c=>c.time!==tm)});
      if(ok){toast('Комментарий удалён');renderLbSide()}
    });
  }));
}
/* Пока печатаете в строке комментария — стрелки и Escape не уводят со страницы */
document.addEventListener('keydown',e=>{
  if(!$('#lightbox').classList.contains('open'))return;
  const tag=(e.target.tagName||'').toUpperCase();
  if(tag==='INPUT'||tag==='TEXTAREA'){
    if(e.key==='Escape'){e.stopPropagation();e.target.blur()}
    else{e.stopPropagation();e.stopImmediatePropagation()}
  }
},true);

/* ============ ОБРАЩЕНИЕ К АДМИНИСТРАЦИИ (этап 1 — форма, без отправки в ЛС) ============ */
(function(){
  const adm={reason:null,urgency:null,file:null,dropOpen:false};
  const REASONS=[
    {k:'Вопрос',ico:'❓',d:'спросить, уточнить или предложить идею'},
    {k:'Жалоба',ico:'⚠️',d:'сообщить о проблеме или нарушении'}
  ];
  const URGENCY=[
    {k:'Срочный вопрос',ico:'🚨',d:'нужен ответ как можно быстрее'},
    {k:'Средне',ico:'⏳',d:'важно, но может подождать — ответим в течение дня'},
    {k:'Не срочно',ico:'🌿',d:'спокойная тема — ответим по мере сил'}
  ];

  function injectAdminLink(){
    const note=document.querySelector('.side-note');
    if(!note)return false;
    if(note.nextElementSibling&&note.nextElementSibling.classList.contains('admin-link-wrap'))return true;
    const wrap=document.createElement('div');
    wrap.className='admin-link-wrap';
    wrap.innerHTML='Вы можете связаться с <a href="#" class="admin-link">Администрацией</a>';
    note.insertAdjacentElement('afterend',wrap);
    wrap.querySelector('.admin-link').addEventListener('click',e=>{e.preventDefault();openAdminForm();});
    return true;
  }
  [60,400,1200,2500].forEach(ms=>setTimeout(injectAdminLink,ms));

  function openAdminForm(){
    const old=document.querySelector('.admin-overlay');
    if(old)old.remove();
    adm.reason=null;adm.urgency=null;adm.file=null;adm.dropOpen=false;

    const ov=document.createElement('div');
    ov.className='modal-overlay admin-overlay open';
    ov.innerHTML=
      '<div class="modal card admin-modal">'
      +'<button class="modal-close admin-close" type="button">✕</button>'
      +'<div class="admin-title">📨 Обращение к администрации</div>'
      +'<div class="admin-sub">Заполните три пункта — ответ придёт вам в личные сообщения</div>'

      +'<div class="admin-field">'
      +'<label class="admin-label">1 · Причина обращения</label>'
      +'<div id="admReason"></div>'
      +'</div>'

      +'<div class="admin-field">'
      +'<label class="admin-label">2 · Срочность обращения</label>'
      +'<div class="admin-urgency" id="admUrg"></div>'
      +'</div>'

      +'<div class="admin-field">'
      +'<label class="admin-label">3 · Ваше сообщение</label>'
      +'<textarea class="admin-msg" id="admMsg" rows="4" maxlength="4000" placeholder="Опишите вопрос или жалобу — чем подробнее, тем быстрее поможем"></textarea>'
      +'<div class="admin-attach-row">'
      +'<button class="btn-ghost admin-attach-btn" type="button">📎 Прикрепить файл</button>'
      +'<input type="file" id="admFile" hidden accept=".pdf,.doc,.docx,.txt,.rtf,.png,.jpg,.jpeg,.gif,.webp,.zip,.rar,.mp3,.mp4">'
      +'<div class="admin-file-chip" id="admChip"></div>'
      +'</div>'
      +'</div>'

      +'<div class="admin-actions"><button class="btn-primary admin-send" type="button">Отправить</button></div>'
      +'<div class="admin-done" id="admDone" hidden>'
      +'<div class="ad-ico">✅</div>'
      +'<div class="ad-title">Обращение отправлено</div>'
      +'<div class="ad-text">Мы получили ваше сообщение и ответим как можно скорее — ответ придёт в личные сообщения.</div>'
      +'</div>'
      +'</div>';
    document.body.appendChild(ov);

    ov.querySelector('.admin-close').addEventListener('click',()=>ov.remove());
    ov.addEventListener('click',e=>{if(e.target===ov)ov.remove()});
    const esc=e=>{
      if(e.key==='Escape'&&document.body.contains(ov)){ov.remove();document.removeEventListener('keydown',esc)}
    };
    document.addEventListener('keydown',esc);

    function renderReason(){
      const box=ov.querySelector('#admReason');
      const cur=REASONS.find(r=>r.k===adm.reason);
      box.innerHTML=
        '<button type="button" class="admin-drop-btn'+(cur?' filled':'')+(adm.dropOpen?' open-arrow':'')+'">'
        +(cur
          ?'<span class="di-ico">'+cur.ico+'</span><span class="di-name">'+cur.k+'</span>'
          :'<span class="di-ph">Нажмите, чтобы выбрать…</span>')
        +'<span class="di-arrow">▾</span>'
        +'</button>'
        +'<div class="admin-drop'+(adm.dropOpen?' open':'')+'">'
        +REASONS.map(r=>
          '<div class="admin-drop-item" data-k="'+r.k+'">'
          +'<span class="di-ico">'+r.ico+'</span>'
          +'<span class="di-body"><span class="di-name">'+r.k+'</span><span class="di-desc">'+r.d+'</span></span>'
          +'</div>').join('')
        +'</div>';
      box.querySelector('.admin-drop-btn').addEventListener('click',()=>{adm.dropOpen=!adm.dropOpen;renderReason()});
      box.querySelectorAll('.admin-drop-item').forEach(it=>it.addEventListener('click',()=>{adm.reason=it.dataset.k;adm.dropOpen=false;renderReason()}));
    }

    function renderUrgency(){
      const box=ov.querySelector('#admUrg');
      box.innerHTML=URGENCY.map(u=>
        '<div class="admin-urg-item'+(adm.urgency===u.k?' sel':'')+'" data-k="'+u.k+'">'
        +'<div class="ui-ico">'+u.ico+'</div>'
        +'<div class="ui-body"><div class="ui-name">'+u.k+'</div><div class="ui-desc">'+u.d+'</div></div>'
        +'</div>').join('');
      box.querySelectorAll('.admin-urg-item').forEach(it=>it.addEventListener('click',()=>{adm.urgency=it.dataset.k;renderUrgency()}));
    }
    renderReason();renderUrgency();

    const fileInput=ov.querySelector('#admFile');
    ov.querySelector('.admin-attach-btn').addEventListener('click',()=>fileInput.click());
    fileInput.addEventListener('change',async()=>{
      const f=fileInput.files&&fileInput.files[0];
      if(!f)return;
      if(f.size>48*1024*1024){toast('Файл слишком большой — максимум 48 МБ',4000);fileInput.value='';return}
      const ext='.'+((f.name.split('.').pop())||'bin').toLowerCase();
      const chip=ov.querySelector('#admChip');
      chip.classList.add('show');
      chip.innerHTML='<span class="fc-load">Загружаем файл…</span>';
      const url=await uploadSafe(f,ext);
      if(!url){chip.classList.remove('show');chip.innerHTML='';fileInput.value='';return}
      adm.file={name:f.name,url:url};
      chip.innerHTML='<span class="fc-ico">📄</span><span class="fc-name">'+escapeHTML(f.name)+'</span><span class="fc-x" title="Убрать файл">✕</span>';
      chip.querySelector('.fc-x').addEventListener('click',()=>{adm.file=null;chip.classList.remove('show');chip.innerHTML='';fileInput.value=''});
      fileInput.value='';
    });

    const sendBtn=ov.querySelector('.admin-send');
    sendBtn.addEventListener('click',async()=>{
      const msg=(ov.querySelector('#admMsg').value||'').trim();
      if(!adm.reason){toast('Выберите причину обращения',3000);return}
      if(!adm.urgency){toast('Выберите срочность обращения',3000);return}
      if(!msg&&!adm.file){toast('Напишите сообщение или прикрепите файл',3000);return}
      sendBtn.disabled=true;sendBtn.textContent='Отправляем…';
      const ok=await sendSupportAppeal(adm.reason,adm.urgency,msg,adm.file);
      sendBtn.disabled=false;sendBtn.textContent='Отправить';
      if(!ok)return;
      ov.querySelectorAll('.admin-field,.admin-actions').forEach(el=>el.hidden=true);
      ov.querySelector('#admDone').hidden=false;
      toast('Обращение отправлено — оно появится в разделе «Сообщения»',4200);
      setTimeout(()=>{if(document.body.contains(ov))ov.remove()},3400);
    });
  }
})();
