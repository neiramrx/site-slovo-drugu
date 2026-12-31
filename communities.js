/* ============ СООБЩЕСТВА v3 — расширение «Слово другу» ============ */
/* Подключается ПОСЛЕ script.js. Твой script.js не изменяется. */

const COMM_TYPES=['Интересная группа','Публичная страница','Бизнес','Спортивная команда','Музыкальная группа','Игровое сообщество','Творческий коллектив','Другое'];
let commPageId=null,commTab='wall',commAttach=null,commChipSkip=false,mgrAva=null,mgrCover=null;
let commFileInput=null,mgrFileInput=null,commIdsPre=[];

function commById(id){return (comms||[]).find(c=>String(c.id)===String(id))||null}
function commGrad(cm){const i=Math.floor(cm.id)%6;return 'linear-gradient(135deg,'+PALETTE[i]+','+PALETTE[(i+2)%6]+')'}
function commCanManage(cm){return !!session&&(cm.ownerId===session||adminActive())}
function commCanPost(cm){return !!session&&(commCanManage(cm)||(cm.members||[]).includes(session))}
function commIsClosed(cm){return !!cm.closed}
function commCanSee(cm){return !commIsClosed(cm)||commCanManage(cm)||(cm.members||[]).includes(session)}
function commAvaHTML(cm,cls){
  const glow=(cls==='m'||cls==='l')?' comm-ava-glow':'';
  if(cm.ava)return '<span class="comm-ava-wrap'+glow+'"><span class="comm-ava '+cls+'"><img src="'+cm.ava+'" alt=""></span></span>';
  return '<span class="comm-ava-wrap'+glow+'"><span class="comm-ava '+cls+'" style="background:'+commGrad(cm)+'">🏰</span></span>';
}
function commCoverStyle(cm){return cm.cover?('background-image:url('+cm.cover+')'):('background:'+commGrad(cm))}
function commCoverPageStyle(cm){return cm.cover?('background:#0b0f0c;--cimg:url('+cm.cover+')'):('background:'+commGrad(cm))}
function commBadge(cm){
  let s='';
  if(commIsClosed(cm))s+='<span class="comm-badge comm-badge-lock">🔒 Закрытое</span>';
  if(cm.age)s+='<span class="comm-badge comm-badge-age">'+cm.age+'+</span>';
  return s;
}
function commSub(cm){
  const n=(cm.members||[]).length;
  const t=commIsClosed(cm)?'Закрытая группа':(cm.type||'Интересная группа');
  return t+' · '+(n%10===1&&n%100!==11?'участник':'участников')+': '+n;
}
function commAgeOK(cm){try{return JSON.parse(localStorage.getItem('sf_commage')||'[]').includes(cm.id)}catch(e){return false}}
function commSetAgeOK(cm){try{const a=JSON.parse(localStorage.getItem('sf_commage')||'[]');if(!a.includes(cm.id)){a.push(cm.id);localStorage.setItem('sf_commage',JSON.stringify(a))}}catch(e){}}
function commRefresh(){
  const act=$('.view.active');
  if(act&&act.id==='view-community')renderCommunityPage();
  if($('#view-communities')&&$('#view-communities').classList.contains('active'))renderCommunities();
}

/* ---------- Статистика: считаем ТОЛЬКО уникальных посетителей ---------- */
async function commTrackView(cm){
  if(!session||!cm)return;
  await siteMutate(s=>{const q=s.comms.find(x=>x.id===cm.id);if(!q)return s;
    q.stats=q.stats||{uniq:{},days:{}};
    q.stats.uniq=q.stats.uniq||{};
    q.stats.days=q.stats.days||{};
    const uidKey=String(session);
    const d=new Date().toISOString().slice(0,10);
    if(!q.stats.uniq[uidKey])q.stats.uniq[uidKey]=d;
    if(typeof q.stats.days[d]!=='object'||!q.stats.days[d])q.stats.days[d]={};
    if(!q.stats.days[d][uidKey])q.stats.days[d][uidKey]=1;
    return s;});
}

/* ---------- Вступление: публичное — сразу, приватное — заявка ---------- */
async function commJoinAction(cm){
  if(!session){openAuth();return}
  if((cm.members||[]).includes(session))return;
  if(commIsClosed(cm)){
    if(commCanManage(cm))return;
    if((cm.requests||[]).includes(session)){toast('Заявка уже отправлена — ждите одобрения владельца');return}
    await siteMutate(s=>{const q=s.comms.find(x=>x.id===cm.id);if(q){q.requests=q.requests||[];if(!q.requests.includes(session))q.requests.push(session)}return s});
    commRefresh();toast('Заявка отправлена владельцу сообщества');
    return;
  }
  joined.push(cm.id);
  await siteMutate(s=>{const q=s.comms.find(x=>x.id===cm.id);if(q){q.members=q.members||[];if(!q.members.includes(session))q.members.push(session)}return s});
  pushMy();commRefresh();toast('Вы вступили в «'+cm.name+'»');
}

/* ---------- СПИСОК СООБЩЕСТ ---------- */
function renderCommunities(){
  commEnsureCreateOption();
  const g=$('#commGrid');if(!g)return;
  g.innerHTML='';
  const list=(comms||[]).slice().sort((a,b)=>b.id-a.id);
  if(!list.length){g.innerHTML='<div class="card empty">Пока нет сообществ — создайте первое кнопкой выше!</div>';return}
  list.forEach(cm=>{
    const card=document.createElement('div');
    card.className='card comm-card';
    const isMember=(cm.members||[]).includes(session),mgr=commCanManage(cm);
    const isRequested=(cm.requests||[]).includes(session);
    let joinBtn='';
    if(mgr)joinBtn='<button class="btn-primary comm-mgr-btn">⚙ Управление</button>';
    else if(isMember)joinBtn='<button class="btn-ghost comm-leave-btn">✓ Вы участник</button>';
    else if(commIsClosed(cm))joinBtn=isRequested?'<button class="btn-ghost comm-req-sent" disabled>✓ Заявка отправлена</button>'
                                             :'<button class="btn-primary comm-join-btn">🔒 Подать заявку</button>';
    else joinBtn='<button class="btn-primary comm-join-btn">Вступить</button>';
    card.innerHTML=
      '<div class="comm-cover" style="'+commCoverStyle(cm)+'">'+
        '<div class="comm-cover-badges">'+commBadge(cm)+'</div>'+
      '</div>'+
      '<div class="comm-card-row">'+
        commAvaHTML(cm,'m')+
        '<div class="comm-card-info">'+
          '<div class="person-name">'+(cm.ownerId===session?'👑 ':'')+escapeHTML(cm.name)+'</div>'+
          '<div class="person-sub">'+escapeHTML(commSub(cm))+'</div>'+
        '</div>'+
      '</div>'+
      (cm.desc?'<div class="comm-card-desc">'+escapeHTML(cm.desc)+'</div>':'')+
      '<div class="comm-card-actions">'+joinBtn+'</div>';
    card.addEventListener('click',e=>{
      if(e.target.closest('button'))return;
      if(!session){openAuth();return}
      openCommunity(cm.id);
    });
    const join=card.querySelector('.comm-join-btn');
    if(join)join.addEventListener('click',e=>{e.stopPropagation();commJoinAction(cm)});
    const leave=card.querySelector('.comm-leave-btn');
    if(leave)leave.addEventListener('click',async e=>{
      e.stopPropagation();
      joined=joined.filter(x=>x!==cm.id);
      await siteMutate(s=>{const q=s.comms.find(x=>x.id===cm.id);if(q)q.members=(q.members||[]).filter(x=>x!==session);return s});
      pushMy();renderCommunities();toast('Вы покинули «'+cm.name+'»');
    });
    const mbtn=card.querySelector('.comm-mgr-btn');
    if(mbtn)mbtn.addEventListener('click',e=>{e.stopPropagation();commManage(cm)});
    g.appendChild(card);
  });
}

/* ---------- Выбор приватности при создании ---------- */
function commEnsureCreateOption(){
  const card=document.getElementById('commFormCard');
  const nameIn=document.getElementById('commName');
  if(!card||!nameIn||document.getElementById('commCreatePriv'))return;
  const sel=document.createElement('select');
  sel.id='commCreatePriv';
  sel.innerHTML='<option value="0">🌐 Публичное — открыто для всех</option>'+
                '<option value="1">🔒 Приватное — вступление по заявке</option>';
  nameIn.parentElement.insertBefore(sel,nameIn);
  const btn=document.getElementById('commSaveBtn');
  if(btn&&!btn.dataset.commHook){
    btn.dataset.commHook='1';
    btn.addEventListener('click',async()=>{
      const c2=document.getElementById('commFormCard');
      if(c2&&!c2.hidden)return;
      const sel2=document.getElementById('commCreatePriv');
      const wantPriv=sel2&&sel2.value==='1';
      if(sel2)sel2.value='0';
      if(!wantPriv)return;
      const pre=commIdsPre;
      let created=null;
      for(let i=0;i<6;i++){
        created=(comms||[]).find(c=>!pre.includes(c.id));
        if(created)break;
        await new Promise(r=>setTimeout(r,150));
      }
      if(created){
        await siteMutate(s=>{const q=s.comms.find(x=>x.id===created.id);if(q)q.closed=true;return s});
        commRefresh();
        toast('Сообщество создано как приватное — заявки будут приходить в «Управление»');
      }
    });
  }
}
document.addEventListener('click',()=>{commIdsPre=(comms||[]).map(c=>c.id)},true);

/* ---------- СТРАНИЦА СООБЩЕСТВА ---------- */
(function ensureCommView(){
  const run=function(){
    if(document.getElementById('view-community'))return;
    const anchor=$('#view-feed');
    const parent=anchor?anchor.parentElement:(document.querySelector('main')||document.body);
    const v=document.createElement('div');
    v.className='view';v.id='view-community';
    parent.appendChild(v);
  };
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',run);else run();
})();

function openCommunity(id){
  if(!session){openAuth();return}
  const cm=commById(id);
  if(!cm){toast('Сообщество не найдено');return}
  commPageId=id;commTab='wall';
  commTrackView(cm);
  showView('community');
}
const COMM_SECTIONS=[
 {t:'music',n:'Музыка',i:'🎵'},
 {t:'photo',n:'Фото',i:'🖼️'},
 {t:'goods',n:'Товары',i:'🛍️'},
 {t:'discuss',n:'Обсуждения',i:'💬'},
 {t:'moments',n:'Моменты',i:'✨'},
 {t:'articles',n:'Статьи',i:'📝'},
 {t:'chats',n:'Чаты',i:'🗨️'},
 {t:'events',n:'Мероприятия',i:'📅'}
];
function renderCommunityPage(){
  const v=$('#view-community');if(!v)return;
  const cm=commById(commPageId);
  if(!cm){showView('communities');return}
  const isMember=(cm.members||[]).includes(session),mgr=commCanManage(cm);
  const isRequested=(cm.requests||[]).includes(session);
  if(cm.age&&!mgr&&!commAgeOK(cm)){
    v.innerHTML='<div class="comm-page">'+
      '<div class="comm-cover comm-cover-page" style="'+commCoverPageStyle(cm)+'">'+
        '<div class="comm-cover-badges">'+commBadge(cm)+'</div></div>'+
      '<div class="card comm-gate"><div class="comm-gate-icon">🔞</div>'+
        '<h3>Возрастное ограничение '+cm.age+'+</h3>'+
        '<p>Содержимое этого сообщества может не подходить лицам младше '+cm.age+' лет.</p>'+
        '<button class="btn-primary" id="commGateYes">Да, мне есть '+cm.age+'</button></div>'+
    '</div>';
    v.querySelector('#commGateYes').addEventListener('click',()=>{commSetAgeOK(cm);renderCommunityPage()});
    return;
  }
  const canSee=commCanSee(cm);
  let joinBtn='';
  if(mgr)joinBtn='<button class="btn-primary comm-open-mgr">⚙ Управление</button>';
  else if(isMember)joinBtn='<button class="btn-ghost comm-head-leave">Вы участник</button>';
  else if(commIsClosed(cm))joinBtn=isRequested?'<button class="btn-ghost comm-head-sent" disabled>✓ Заявка отправлена</button>'
                                             :'<button class="btn-primary comm-head-join">🔒 Подать заявку</button>';
  else joinBtn='<button class="btn-primary comm-head-join">Вступить</button>';
  const secOn=(cm.sections&&cm.sections.length)?cm.sections:COMM_SECTIONS.map(s=>s.t);
  const visibleSecs=COMM_SECTIONS.filter(s=>secOn.includes(s.t));
  if(!['wall','info','members'].includes(commTab)&&!visibleSecs.some(s=>s.t===commTab))commTab='wall';
  const secTiles=visibleSecs.map(s=>
    '<button class="comm-sec'+(commTab===s.t?' active':'')+'" data-t="'+s.t+'">'+
      '<span class="comm-sec-ico">'+s.i+'</span><span>'+s.n+'</span></button>').join('');
  v.innerHTML=
    '<div class="comm-page">'+
      '<div class="comm-cover comm-cover-page" style="'+commCoverPageStyle(cm)+'">'+
        '<div class="comm-cover-badges">'+commBadge(cm)+'</div></div>'+
      '<div class="card comm-head">'+
        commAvaHTML(cm,'l')+
        '<div class="comm-head-info">'+
          '<div class="comm-head-name">'+escapeHTML(cm.name)+(cm.ownerId===session?' <span class="comm-own-crown" title="Вы владелец">👑</span>':'')+'</div>'+
          '<div class="person-sub">'+escapeHTML(commSub(cm))+'</div>'+
        '</div>'+
        '<div class="comm-head-actions">'+joinBtn+'</div>'+
      '</div>'+
      '<div class="comm-tabs">'+
        (canSee?'<button class="comm-tab'+(commTab==='wall'?' active':'')+'" data-t="wall">Стена</button>':'')+
        '<button class="comm-tab'+(commTab==='info'||!canSee?' active':'')+'" data-t="info">Информация</button>'+
        (canSee&&(!cm.hideMembers||mgr)?'<button class="comm-tab'+(commTab==='members'?' active':'')+'" data-t="members">Участники</button>':'')+
      '</div>'+
      (canSee?'<div class="comm-sections">'+secTiles+'</div>':'')+
      '<div class="comm-tab-body"></div>'+
    '</div>';
  v.querySelectorAll('.comm-tab').forEach(b=>b.addEventListener('click',()=>{commTab=b.dataset.t;renderCommunityPage()}));
  v.querySelectorAll('.comm-sec').forEach(b=>b.addEventListener('click',()=>{commTab=b.dataset.t;renderCommunityPage()}));
  const join=v.querySelector('.comm-head-join');
  if(join)join.addEventListener('click',()=>commJoinAction(cm));
  const leave=v.querySelector('.comm-head-leave');
  if(leave)leave.addEventListener('click',async()=>{
    joined=joined.filter(x=>x!==cm.id);
    await siteMutate(s=>{const q=s.comms.find(x=>x.id===cm.id);if(q)q.members=(q.members||[]).filter(x=>x!==session);return s});
    pushMy();renderCommunityPage();toast('Вы покинули «'+cm.name+'»');
  });
  const mbtn=v.querySelector('.comm-open-mgr');
  if(mbtn)mbtn.addEventListener('click',()=>commManage(cm));
  const body=v.querySelector('.comm-tab-body');
  if(!canSee){
    body.innerHTML='<div class="card empty">🔒 Это закрытое сообщество — содержимое видно только участникам.'+
      (isRequested?' Заявка отправлена, ждите одобрения владельца.':'')+'</div>';
    return;
  }
  if(commTab==='wall')commRenderWall(body,cm);
  else if(commTab==='members')commRenderMembers(body,cm);
  else if(commTab==='info')commRenderInfo(body,cm);
  else commRenderSection(body,cm,commTab);
}
function commRenderSection(box,cm,t){
  const map={music:commRenderMusic,photo:commRenderPhoto,goods:commRenderGoods,
    discuss:commRenderDiscuss,moments:commRenderMoments,articles:commRenderArticles,
    chats:commRenderChat,events:commRenderEvents};
  (map[t]||commRenderWall)(box,cm);
}

/* ---------- СТЕНА ---------- */
function commRenderWall(box,cm){
  const canPost=commCanPost(cm),mgr=commCanManage(cm);
  let html='';
  if(canPost){
    html+='<div class="card comm-composer">'+
      '<textarea rows="2" placeholder="Напишите запись в сообщество…"></textarea>'+
      '<div class="comm-composer-attach"></div>'+
      '<div class="comm-composer-row">'+
        '<button class="chip" data-att="photo">📷 Фото</button>'+
        '<button class="chip" data-att="video">🎬 Видео</button>'+
        '<button class="chip" data-att="music">🎵 Музыка</button>'+
        '<span class="spacer"></span>'+
        '<button class="btn-primary comm-publish">Опубликовать</button>'+
      '</div>'+
    '</div>';
  } else {
    html+='<div class="card empty">Чтобы писать на стене — вступите в сообщество.</div>';
  }
  html+='<div class="comm-wall'+((cm.noComments&&!mgr)?' comm-nocomments':'')+'"></div>';
  box.innerHTML=html;
  const wall=box.querySelector('.comm-wall');
  const ta=box.querySelector('textarea');
  if(ta&&typeof attachEmoji==='function')attachEmoji(ta,box.querySelector('.comm-composer-row'),box.querySelector('[data-att=photo]'));
  box.querySelectorAll('[data-att]').forEach(b=>b.addEventListener('click',()=>{
    if(!session){openAuth();return}
    commPick(b.dataset.att);
  }));
  const pub=box.querySelector('.comm-publish');
  if(pub)pub.addEventListener('click',()=>{
    const text=ta.value.trim();
    if(!text&&!commAttach){toast('Напишите что-нибудь или прикрепите файл');return}
    const p={id:uid(),authorId:session,commId:cm.id,place:'comm',text,time:Date.now(),likes:0,reposts:0,comments:[],attach:commAttach?{...commAttach}:null};
    posts.push(p);saveAll();commAttach=null;commShowAttach();ta.value='';
    commRefresh();toast('Запись опубликована');
  });
  commShowAttach(box);
  if(cm.noComments&&!mgr){
    wall.addEventListener('click',e=>{
      const b=e.target.closest('[data-a=comment]');
      if(b){e.stopPropagation();e.preventDefault();toast('Комментарии ограничены в этом сообществе')}
    },true);
  }
  const list=posts.filter(p=>p.commId===cm.id).sort((a,b)=>b.time-a.time);
  if(!list.length){
    wall.innerHTML='<div class="card empty">На стене пока пусто —'+(canPost?' напишите первую запись!':' записи появятся, когда участники их опубликуют.')+'</div>';
    return;
  }
  commChipSkip=true;
  list.forEach(p=>wall.appendChild(postCard(p)));
  commChipSkip=false;
}
function commShowAttach(box){
  const el=(box||$('#view-community'));
  const info=el&&el.querySelector('.comm-composer-attach');
  if(!info)return;
  if(!commAttach){info.innerHTML='';return}
  const names={photo:'📷 Фото',video:'🎬 Видео',music:'🎵 Музыка'};
  info.innerHTML='<span class="attach-chip">'+names[commAttach.type]+' '+escapeHTML(commAttach.name||'файл')+'<button type="button" class="attach-x" title="Убрать файл">✕</button></span>';
  info.querySelector('.attach-x').addEventListener('click',()=>{commAttach=null;commShowAttach()});
}

/* ---------- ИНФОРМАЦИЯ ---------- */
function commRenderInfo(box,cm){
  const owner=userById(cm.ownerId);
  const n=(cm.members||[]).length;
  box.innerHTML='<div class="card comm-info">'+
    '<h4>Информация</h4>'+
    '<div class="comm-info-row"><span class="comm-info-label">Тип</span><span>'+escapeHTML(cm.type||'Интересная группа')+'</span></div>'+
    '<div class="comm-info-row"><span class="comm-info-label">Приватность</span><span>'+(commIsClosed(cm)?'🔒 Закрытое — вступление по заявке':'🌐 Публичное — открыто для всех')+'</span></div>'+
    '<div class="comm-info-row"><span class="comm-info-label">Комментарии</span><span>'+(cm.noComments?'Ограничены — только администрация':'Открыты для участников')+'</span></div>'+
    '<div class="comm-info-row"><span class="comm-info-label">Возраст</span><span>'+(cm.age?cm.age+'+':'Без ограничения')+'</span></div>'+
    '<div class="comm-info-row"><span class="comm-info-label">Описание</span><span>'+(cm.desc?escapeHTML(cm.desc):'Описание пока не добавлено')+'</span></div>'+
    (cm.site?'<div class="comm-info-row"><span class="comm-info-label">Ссылка</span><span><a class="post-link" href="'+escapeHTML(cm.site)+'" target="_blank" rel="noopener noreferrer">'+escapeHTML(cm.site)+'</a></span></div>':'')+
    '<div class="comm-info-row"><span class="comm-info-label">Участники</span><span>'+n+'</span></div>'+
    '<div class="comm-info-row"><span class="comm-info-label">Создано</span><span>'+fmtDate(new Date(cm.id).toISOString())+'</span></div>'+
    '<h4 style="margin-top:14px">Владелец</h4>'+
    '<div class="person comm-owner-row">'+avStr(owner,'grid')+
      '<div style="flex:1;min-width:0"><div class="person-name">'+(owner?escapeHTML(owner.name):'Участник недоступен')+'</div><div class="person-sub">👑 владелец сообщества</div></div></div>'+
    (commCanManage(cm)?'<button class="btn-primary w100" id="commInfoMgr">⚙ Управление сообществом</button>':'')+
  '</div>';
  const or=box.querySelector('.comm-owner-row');
  if(or)or.addEventListener('click',()=>{if(cm.ownerId!==session)openUserProfile(cm.ownerId)});
  const ib=box.querySelector('#commInfoMgr');
  if(ib)ib.addEventListener('click',()=>commManage(cm));
}

/* ---------- УЧАСТНИКИ ---------- */
function commRenderMembers(box,cm){
  const mgr=commCanManage(cm);
  if(cm.hideMembers&&!mgr){
    box.innerHTML='<div class="card empty">Список участников скрыт настройками сообщества. Участников: '+((cm.members||[]).length)+'</div>';
    return;
  }
  box.innerHTML='<div class="card comm-info"><h4>Участники: '+((cm.members||[]).length)+'</h4><div class="comm-members"></div></div>';
  const list=box.querySelector('.comm-members');
  (cm.members||[]).forEach(id=>{
    const u=userById(id);
    const row=document.createElement('div');
    row.className='person comm-member-row';
    row.innerHTML=avStr(u,'grid')+
      '<div style="flex:1;min-width:0"><div class="person-name">'+(u?escapeHTML(u.name):'Участник')+'</div><div class="person-sub">'+(id===cm.ownerId?'👑 владелец':'участник')+'</div></div>';
    if(mgr&&id!==cm.ownerId)row.insertAdjacentHTML('beforeend','<button class="btn-ghost comm-kick">Исключить</button>');
    row.addEventListener('click',e=>{
      if(e.target.closest('button'))return;
      if(id!==session)openUserProfile(id);
    });
    const kb=row.querySelector('.comm-kick');
    if(kb)kb.addEventListener('click',e=>{
      e.stopPropagation();
      askConfirm('Исключить участника «'+(u?u.name:'')+'» из сообщества?','Исключить',async()=>{
        await siteMutate(s=>{const q=s.comms.find(x=>x.id===cm.id);if(q)q.members=(q.members||[]).filter(x=>x!==id);return s});
        if(id===session)joined=joined.filter(x=>x!==cm.id);
        pushMy();renderCommunityPage();toast('Участник исключён');
      });
    });
    list.appendChild(row);
  });
}

/* ---------- ПРИКРЕПЛЕНИЕ ФАЙЛОВ К ЗАПИСИ ---------- */
function commPick(kind){
  if(!commFileInput){
    commFileInput=document.createElement('input');
    commFileInput.type='file';commFileInput.style.display='none';
    document.body.appendChild(commFileInput);
    commFileInput.addEventListener('change',commFileChosen);
  }
  commFileInput.accept={photo:'image/*',video:'video/*',music:'audio/*'}[kind]||'image/*';
  commFileInput.dataset.kind=kind;
  commFileInput.click();
}
async function commFileChosen(e){
  const f=e.target.files[0];e.target.value='';
  if(!f)return;
  if(f.size>48*1024*1024){toast('Файл больше 48 МБ — выберите поменьше');return}
  toast('Загружаю файл…');
  const ext={photo:'.jpg',video:'.mp4',music:'.mp3'}[commFileInput.dataset.kind]||'.jpg';
  const url=await uploadSafe(f,ext);
  if(!url)return;
  const k=commFileInput.dataset.kind;
  commAttach={type:k,src:url,name:f.name};
  commShowAttach();
  toast('Файл прикреплён');
}

/* ---------- КАДРИРОВАНИЕ ОБЛОЖКИ И АВАТАРА ---------- */
let cropCtx=null,cropDrag=null;
function commEnsureCrop(){
  if(document.getElementById('commCropOverlay'))return;
  const ov=document.createElement('div');
  ov.id='commCropOverlay';ov.className='modal-overlay';
  ov.innerHTML=
    '<div class="modal card comm-mgr comm-crop">'+
      '<button class="modal-close comm-crop-close" type="button">✕</button>'+
      '<div class="comm-mgr-title">🖼 Кадрирование</div>'+
      '<div id="cropStageWrap"></div>'+
      '<input type="range" id="cropZoom" min="100" max="400" value="100">'+
      '<div class="comm-crop-hint">Перетаскивайте картинку пальцем или мышью, чтобы выбрать нужный участок. Рамка показывает, как область будет выглядеть на сайте.</div>'+
      '<div id="cropPrevWrap" style="display:none"></div>'+
      '<div class="comm-mgr-row" id="cropBtnRow"></div>'+
    '</div>';
  document.body.appendChild(ov);
  ov.querySelector('.comm-crop-close').addEventListener('click',commCropClose);
  ov.addEventListener('click',e=>{if(e.target===ov)commCropClose()});
  ov.querySelector('#cropZoom').addEventListener('input',e=>{
    if(cropCtx){cropCtx.zoom=+e.target.value/100;commCropApply()}
  });
  const wrap=ov.querySelector('#cropStageWrap');
  wrap.addEventListener('pointerdown',commCropDown);
  wrap.addEventListener('pointermove',commCropMove);
  wrap.addEventListener('pointerup',commCropUp);
  wrap.addEventListener('pointercancel',commCropUp);
}
function commCropClose(){
  const ov=$('#commCropOverlay');
  if(ov)ov.classList.remove('open');
  cropCtx=null;cropDrag=null;
}
function commCropOpen(target,file){
  if(!/^image\//.test(file.type||'')){toast('Это не картинка — выберите JPG или PNG');return}
  if(file.size>48*1024*1024){toast('Файл больше 48 МБ — выберите поменьше');return}
  commEnsureCrop();
  const ov=$('#commCropOverlay');
  if(cropCtx&&cropCtx.url)try{URL.revokeObjectURL(cropCtx.url)}catch(e){}
  cropCtx={target,url:URL.createObjectURL(file),zoom:1,dx:0,dy:0,step:'edit'};
  ov.querySelector('.comm-mgr-title').textContent=target==='cover'?'🖼 Кадрирование обложки':'🖼 Кадрирование аватара';
  const wrap=ov.querySelector('#cropStageWrap');
  wrap.innerHTML='<div class="comm-crop-stage '+(target==='cover'?'is-cover':'is-ava')+'"><img alt=""><div class="comm-crop-frame"></div></div>';
  const img=wrap.querySelector('img');
  img.src=cropCtx.url;
  cropCtx.img=img;cropCtx.stage=wrap.querySelector('.comm-crop-stage');
  img.onload=()=>{
    cropCtx.nw=img.naturalWidth;cropCtx.nh=img.naturalHeight;
    const r=cropCtx.stage.getBoundingClientRect();
    if(!r.width){setTimeout(commCropFit,60);return}
    commCropFit();
  };
  ov.querySelector('#cropPrevWrap').style.display='none';
  ov.querySelector('#cropStageWrap').style.display='';
  ov.querySelector('#cropZoom').style.display='';
  ov.querySelector('#cropZoom').value=100;
  ov.querySelector('.comm-crop-hint').style.display='';
  commCropButtons('edit');
  ov.classList.add('open');
}
function commCropFit(){
  if(!cropCtx||!cropCtx.img||!cropCtx.nw)return;
  const r=cropCtx.stage.getBoundingClientRect();
  if(!r.width){setTimeout(commCropFit,60);return}
  cropCtx.base=Math.max(r.width/cropCtx.nw,r.height/cropCtx.nh);
  cropCtx.zoom=1;
  $('#commCropOverlay').querySelector('#cropZoom').value=100;
  cropCtx.dx=0;cropCtx.dy=0;
  commCropApply();
}
function commCropApply(){
  if(!cropCtx||!cropCtx.img||!cropCtx.base)return;
  const r=cropCtx.stage.getBoundingClientRect();
  const z=cropCtx.base*(cropCtx.zoom||1);
  const maxX=Math.max(0,(cropCtx.nw*z-r.width)/2);
  const maxY=Math.max(0,(cropCtx.nh*z-r.height)/2);
  cropCtx.dx=Math.min(maxX,Math.max(-maxX,cropCtx.dx));
  cropCtx.dy=Math.min(maxY,Math.max(-maxY,cropCtx.dy));
  cropCtx.img.style.transform='translate(calc(-50% + '+cropCtx.dx+'px),calc(-50% + '+cropCtx.dy+'px)) scale('+z+')';
}
function commCropDown(e){
  if(!cropCtx||cropCtx.step!=='edit')return;
  cropDrag={x:e.clientX,y:e.clientY,dx:cropCtx.dx,dy:cropCtx.dy};
  e.currentTarget.setPointerCapture&&e.currentTarget.setPointerCapture(e.pointerId);
}
function commCropMove(e){
  if(!cropDrag||!cropCtx)return;
  cropCtx.dx=cropDrag.dx+(e.clientX-cropDrag.x);
  cropCtx.dy=cropDrag.dy+(e.clientY-cropDrag.y);
  commCropApply();
}
function commCropUp(){cropDrag=null}
function commCropNext(){
  if(!cropCtx||!cropCtx.img)return;
  const r=cropCtx.stage.getBoundingClientRect();
  const z=cropCtx.base*(cropCtx.zoom||1);
  const outW=cropCtx.target==='cover'?1200:512;
  const outH=cropCtx.target==='cover'?400:512;
  const sx=(cropCtx.nw-r.width)/(2*z)-cropCtx.dx/z;
  const sy=(cropCtx.nh-r.height)/(2*z)-cropCtx.dy/z;
  const sw=r.width/z,sh=r.height/z;
  const cv=document.createElement('canvas');cv.width=outW;cv.height=outH;
  const cx=cv.getContext('2d');
  cx.imageSmoothingQuality='high';
  cx.drawImage(cropCtx.img,sx,sy,sw,sh,0,0,outW,outH);
  cv.toBlob(blob=>{
    if(!blob){toast('Не удалось обработать картинку');return}
    cropCtx.blob=blob;
    commCropPreview(blob);
  },'image/jpeg',0.92);
}
function commCropPreview(blob){
  const ov=$('#commCropOverlay');
  const url=URL.createObjectURL(blob);
  ov.querySelector('#cropStageWrap').style.display='none';
  ov.querySelector('#cropZoom').style.display='none';
  ov.querySelector('.comm-crop-hint').style.display='none';
  const pw=ov.querySelector('#cropPrevWrap');
  pw.style.display='block';
  if(cropCtx.target==='cover'){
    pw.innerHTML=
      '<div class="crop-prev-label">Так обложка будет выглядеть на странице сообщества:</div>'+
      '<div class="comm-cover-page crop-prev-cover" style="background:#0b0f0c;--cimg:url('+url+')"></div>'+
      '<div class="crop-prev-label">Так — в карточке в списке сообществ:</div>'+
      '<div class="crop-prev-card"><div class="comm-cover" style="background-image:url('+url+')"></div></div>';
  } else {
    pw.innerHTML=
      '<div class="crop-prev-label">Так аватар будет выглядеть на сайте:</div>'+
      '<div class="crop-prev-avarow">'+
        '<span class="comm-ava l crop-prev-ava"><img src="'+url+'" alt=""></span>'+
        '<span class="comm-ava m crop-prev-ava"><img src="'+url+'" alt=""></span>'+
        '<span class="comm-ava s crop-prev-ava"><img src="'+url+'" alt=""></span>'+
      '</div>';
  }
  cropCtx.previewUrl=url;
  cropCtx.step='preview';
  commCropButtons('preview');
}
function commCropBack(){
  const ov=$('#commCropOverlay');
  ov.querySelector('#cropPrevWrap').style.display='none';
  ov.querySelector('#cropStageWrap').style.display='';
  ov.querySelector('#cropZoom').style.display='';
  ov.querySelector('.comm-crop-hint').style.display='';
  cropCtx.step='edit';
  commCropButtons('edit');
}
async function commCropUpload(){
  if(!cropCtx||!cropCtx.blob)return;
  const ok=$('#commCropOverlay').querySelector('#cropOk');
  if(ok){ok.disabled=true;ok.textContent='Загружаю…'}
  toast('Загружаю…');
  const file=new File([cropCtx.blob],cropCtx.target==='cover'?'cover.jpg':'avatar.jpg',{type:'image/jpeg'});
  const url=await uploadSafe(file,'.jpg');
  if(ok){ok.disabled=false;ok.textContent='✅ Подтвердить и загрузить'}
  if(!url)return;
  if(cropCtx.target==='cover')mgrCover=url;else mgrAva=url;
  commMgrPreview();
  commCropClose();
  toast('Готово — не забудьте «Сохранить»');
}
function commCropButtons(step){
  const row=$('#commCropOverlay').querySelector('#cropBtnRow');
  row.innerHTML=step==='edit'
    ?'<button class="btn-primary" id="cropNext">Далее — превью</button><button class="btn-ghost" id="cropCancel">Отмена</button>'
    :'<button class="btn-primary" id="cropOk">✅ Подтвердить и загрузить</button><button class="btn-ghost" id="cropBack">↩ Изменить кадр</button><button class="btn-ghost" id="cropCancel">Отмена</button>';
  row.querySelector('#cropCancel').addEventListener('click',commCropClose);
  if(step==='edit')row.querySelector('#cropNext').addEventListener('click',commCropNext);
  else{
    row.querySelector('#cropOk').addEventListener('click',commCropUpload);
    row.querySelector('#cropBack').addEventListener('click',commCropBack);
  }
}

/* ---------- ОКНО УПРАВЛЕНИЯ ---------- */
function commEnsureModal(){
  if(document.getElementById('commMgrOverlay'))return;
  const ov=document.createElement('div');
  ov.id='commMgrOverlay';ov.className='modal-overlay';
  ov.innerHTML=
    '<div class="modal card comm-mgr">'+
      '<button class="modal-close comm-mgr-close" type="button">✕</button>'+
      '<div class="comm-mgr-title">⚙ Управление сообществом</div>'+
      '<div class="comm-mgr-media">'+
        '<div class="comm-mgr-media-block"><div class="comm-mgr-cover" id="cmgrCoverPrev"></div><button class="btn-ghost" id="cmgrCoverBtn">🖼 Обложка</button></div>'+
        '<div class="comm-mgr-media-block"><span class="comm-ava-wrap comm-ava-glow"><span class="comm-mgr-ava" id="cmgrAvaPrev">🏰</span></span><button class="btn-ghost" id="cmgrAvaBtn">Аватар</button></div>'+
      '</div>'+
      '<input id="cmgrName" placeholder="Название сообщества" maxlength="60">'+
      '<select id="cmgrType"></select>'+
      '<textarea id="cmgrDesc" rows="3" placeholder="Описание сообщества"></textarea>'+
      '<input id="cmgrSite" placeholder="Ссылка на сайт или соцсеть (необязательно)">'+
      '<div class="comm-mgr-h">Настройки сообщества</div>'+
      '<select id="cmgrPriv">'+
        '<option value="0">🌐 Публичное — открыто для всех</option>'+
        '<option value="1">🔒 Приватное — вступление по заявке</option>'+
      '</select>'+
      '<select id="cmgrAge">'+
        '<option value="0">Возраст: без ограничения</option>'+
        '<option value="16">Возраст: 16+</option>'+
        '<option value="18">Возраст: 18+</option>'+
      '</select>'+
      '<label class="comm-mgr-check"><input type="checkbox" id="cmgrNoComm"><span>Запретить комментарии (записи комментирует только администрация)</span></label>'+
      '<label class="comm-mgr-check"><input type="checkbox" id="cmgrHide"><span>Скрыть список участников (показывать только их число)</span></label>'+
      '<div class="comm-mgr-h">Разделы сообщества</div>'+
      '<div id="cmgrSections" class="comm-mgr-secs"></div>'+
      '<div class="comm-mgr-h">Заявки на вступление</div>'+
      '<div id="cmgrReqs"></div>'+
      '<div class="comm-mgr-h">📊 Статистика посещений</div>'+
      '<div id="cmgrStats"></div>'+
      '<div class="comm-mgr-row">'+
        '<button class="btn-primary" id="cmgrSave">Сохранить</button>'+
        '<button class="btn-ghost" id="cmgrCancel">Отмена</button>'+
      '</div>'+
      '<button class="btn-ghost comm-mgr-del" id="cmgrDelete">🗑 Удалить сообщество</button>'+
    '</div>';
  document.body.appendChild(ov);
  const sel=ov.querySelector('#cmgrType');
  COMM_TYPES.forEach(t=>{const o=document.createElement('option');o.value=t;o.textContent=t;sel.appendChild(o)});
  ov.querySelector('.comm-mgr-close').addEventListener('click',()=>ov.classList.remove('open'));
  ov.addEventListener('click',e=>{if(e.target===ov)ov.classList.remove('open')});
  ov.querySelector('#cmgrCoverBtn').addEventListener('click',()=>mgrPick('cover'));
  ov.querySelector('#cmgrAvaBtn').addEventListener('click',()=>mgrPick('ava'));
  ov.querySelector('#cmgrCancel').addEventListener('click',()=>ov.classList.remove('open'));
  ov.querySelector('#cmgrSave').addEventListener('click',commSaveManage);
  ov.querySelector('#cmgrDelete').addEventListener('click',commDeleteManage);
}
function mgrPick(target){
  if(!mgrFileInput){
    mgrFileInput=document.createElement('input');
    mgrFileInput.type='file';mgrFileInput.accept='image/*';
    mgrFileInput.style.display='none';
    document.body.appendChild(mgrFileInput);
    mgrFileInput.addEventListener('change',e=>{
      const f=e.target.files[0];e.target.value='';
      if(!f)return;
      commCropOpen(mgrFileInput.dataset.target,f);
    });
  }
  mgrFileInput.dataset.target=target;
  mgrFileInput.click();
}
function commMgrPreview(){
  const ov=$('#commMgrOverlay');if(!ov)return;
  const cv=ov.querySelector('#cmgrCoverPrev'),av=ov.querySelector('#cmgrAvaPrev');
  const cm=commById(commPageId);
  const cUrl=mgrCover||(cm&&cm.cover)||null;
  const aUrl=mgrAva||(cm&&cm.ava)||null;
  cv.style.background=cUrl?('url('+cUrl+') center/cover no-repeat'):commGrad(cm||{id:1});
  if(aUrl){av.innerHTML='<img src="'+aUrl+'" alt="">';av.style.background='transparent'}
  else{av.innerHTML='🏰';av.style.background=commGrad(cm||{id:1})}
}
function commManage(cm){
  commEnsureModal();
  commPageId=cm.id;
  const ov=$('#commMgrOverlay');
  ov.querySelector('#cmgrName').value=cm.name||'';
  ov.querySelector('#cmgrType').value=cm.type||'Интересная группа';
  ov.querySelector('#cmgrDesc').value=cm.desc||'';
  ov.querySelector('#cmgrSite').value=cm.site||'';
  ov.querySelector('#cmgrPriv').value=commIsClosed(cm)?'1':'0';
  ov.querySelector('#cmgrAge').value=String(cm.age||0);
  ov.querySelector('#cmgrNoComm').checked=!!cm.noComments;
  ov.querySelector('#cmgrHide').checked=!!cm.hideMembers;
  commRenderSecs(ov);
  mgrAva=null;mgrCover=null;
  commMgrPreview();
  commRenderReqs(ov);
  commRenderStats(ov);
  ov.classList.add('open');
}
function commRenderSecs(ov){
  const cm=commById(commPageId);
  const box=ov.querySelector('#cmgrSections');if(!box||!cm)return;
  const on=(cm.sections&&cm.sections.length)?cm.sections:COMM_SECTIONS.map(s=>s.t);
  box.innerHTML=COMM_SECTIONS.map(s=>
    '<label class="comm-mgr-check"><input type="checkbox" data-sec="'+s.t+'"'+(on.includes(s.t)?' checked':'')+'><span>'+s.i+' '+s.n+'</span></label>').join('');
}
function commRenderReqs(ov){
  const cm=commById(commPageId);
  const box=ov.querySelector('#cmgrReqs');if(!box||!cm)return;
  const reqs=(cm.requests||[]).filter(id=>!(cm.members||[]).includes(id));
  if(!reqs.length){box.innerHTML='<div class="comm-req-empty">'+(commIsClosed(cm)?'Заявок на вступление пока нет':'Доступно для приватных сообществ')+'</div>';return}
  box.innerHTML=reqs.map(id=>{
    const u=userById(id);
    return '<div class="comm-req-row" data-uid="'+String(id)+'">'+avStr(u,'grid')+
      '<div class="comm-req-name">'+(u?escapeHTML(u.name):'Участник')+'</div>'+
      '<button class="btn-primary comm-req-ok">Одобрить</button>'+
      '<button class="btn-ghost comm-req-no">Отклонить</button></div>';
  }).join('');
  box.querySelectorAll('.comm-req-ok').forEach(b=>b.addEventListener('click',async()=>{
    const id=+b.closest('.comm-req-row').dataset.uid;
    await siteMutate(s=>{const q=s.comms.find(x=>x.id===commPageId);if(!q)return s;
      q.members=q.members||[];if(!q.members.includes(id))q.members.push(id);
      q.requests=(q.requests||[]).filter(x=>x!==id);return s});
    commRenderReqs(ov);commRefresh();toast('Заявка одобрена — участник добавлен');
  }));
  box.querySelectorAll('.comm-req-no').forEach(b=>b.addEventListener('click',async()=>{
    const id=+b.closest('.comm-req-row').dataset.uid;
    await siteMutate(s=>{const q=s.comms.find(x=>x.id===commPageId);if(q)q.requests=(q.requests||[]).filter(x=>x!==id);return s});
    commRenderReqs(ov);toast('Заявка отклонена');
  }));
}
function commDayName(iso){
  const dt=new Date(iso+'T00:00:00');
  const M=['янв','фев','мар','апр','мая','июн','июл','авг','сен','окт','ноя','дек'];
  return dt.getDate()+' '+M[dt.getMonth()];
}
function commRenderStats(ov){
  const cm=commById(commPageId);
  const box=ov.querySelector('#cmgrStats');if(!box||!cm)return;
  const st=cm.stats||{uniq:{},days:{}};
  const cnt=v=>typeof v==='number'?v:Object.keys(v||{}).length;
  const uniq=Object.keys(st.uniq||{}).length;
  const today=new Date().toISOString().slice(0,10);
  const days=Object.entries(st.days||{}).sort((a,b)=>a[0]<b[0]?1:-1).slice(0,7);
  box.innerHTML=
    '<div class="comm-stat-row"><span>Уникальных посетителей всего</span><b>'+uniq+'</b></div>'+
    '<div class="comm-stat-row"><span>Уникальных посетителей сегодня</span><b>'+cnt((st.days||{})[today])+'</b></div>'+
    (days.length?'<div class="comm-stat-days">'+days.map(d=>'<div class="comm-stat-row"><span>'+commDayName(d[0])+'</span><b>'+cnt(d[1])+'</b></div>').join('')+'</div>':'')+
    '<div class="comm-req-empty">Повторные заходы одного пользователя не учитываются — только разные люди</div>';
}
async function commSaveManage(){
  const ov=$('#commMgrOverlay');
  const cm=commById(commPageId);
  if(!cm)return;
  const name=capFirst(ov.querySelector('#cmgrName').value);
  if(!name){toast('Укажите название');return}
  await siteMutate(s=>{
    const q=s.comms.find(x=>x.id===cm.id);
    if(q){
      q.name=name;
      q.type=ov.querySelector('#cmgrType').value;
      q.desc=ov.querySelector('#cmgrDesc').value.trim();
      q.site=ov.querySelector('#cmgrSite').value.trim();
      q.closed=ov.querySelector('#cmgrPriv').value==='1';
      q.age=+ov.querySelector('#cmgrAge').value||0;
      q.noComments=ov.querySelector('#cmgrNoComm').checked;
      q.hideMembers=ov.querySelector('#cmgrHide').checked;
      const secs=[...ov.querySelectorAll('#cmgrSections input:checked')].map(x=>x.dataset.sec);
      q.sections=secs.length?secs:COMM_SECTIONS.map(x=>x.t);
      if(mgrAva)q.ava=mgrAva;
      if(mgrCover)q.cover=mgrCover;
    }
    return s;
  });
  ov.classList.remove('open');
  commRefresh();toast('Сообщество обновлено');
}
function commDeleteManage(){
  const cm=commById(commPageId);
  if(!cm)return;
  askConfirm('Удалить сообщество «'+cm.name+'» вместе со всеми записями на его стене?','Удалить',async()=>{
    posts.filter(p=>p.commId===cm.id&&p.attach&&p.attach.src).forEach(p=>{try{delStorage(p.attach.src)}catch(e){}});
    await siteMutate(s=>{
      s.comms=(s.comms||[]).filter(x=>x.id!==cm.id);
      s.posts=s.posts.filter(p=>p.commId!==cm.id);
      return s;
    });
    joined=joined.filter(x=>x!==cm.id);
    pushMy();
    try{localStorage.removeItem('sf_comm');localStorage.removeItem('sf_commview')}catch(e){}
    $('#commMgrOverlay').classList.remove('open');
    showView('communities');
    toast('Сообщество удалено');
  });
}
function commDeletePost(p){
  if(!session){openAuth();return}
  const cm=commById(p.commId);
  if(!cm||!commCanManage(cm))return;
  askConfirm('Удалить запись из сообщества «'+cm.name+'»?','Удалить',async()=>{
    await siteMutate(s=>{s.posts=s.posts.filter(x=>x.id!==p.id);return s});
    try{if(p.attach&&p.attach.src)delStorage(p.attach.src)}catch(e){}
    liked=liked.filter(id=>id!==p.id);bookmarked=bookmarked.filter(id=>id!==p.id);reposted=reposted.filter(id=>id!==p.id);
    pushMy();commRefresh();updateBadges();toast('Запись удалена');
  });
}

/* ---------- ВОССТАНОВЛЕНИЕ ВКЛАДКИ ПОСЛЕ ОБНОВЛЕНИЯ СТРАНИЦЫ ----------
   Сайт при старте перезаписывает sf_view на 'feed', поэтому сообщества
   держат своё отдельное значение sf_commview и «дозанимают» вкладку,
   пока база не догрузится. */
let commRestored=false;
function commRestoreView(){
  if(commRestored)return;
  let want='';try{want=localStorage.getItem('sf_commview')||''}catch(e){}
  if(want!=='1'){clearInterval(commRestoreTimer);return}
  if(!session)return;
  let pid=null;try{pid=JSON.parse(localStorage.getItem('sf_comm')||'null')}catch(e){}
  if(!pid||!commById(pid))return;
  commRestored=true;
  clearInterval(commRestoreTimer);
  commPageId=pid;
  try{localStorage.setItem('sf_view','community')}catch(e){}
  commTrackView(commById(pid));
  showView('community');
}
const commRestoreTimer=setInterval(commRestoreView,300);
setTimeout(()=>clearInterval(commRestoreTimer),30000);

/* ---------- ОБЁРТКИ СУЩЕСТВУЮЩИХ ФУНКЦИЙ ---------- */
const _postCard=postCard;
postCard=function(p){
  const el=_postCard(p);
  if(p&&p.commId){
    const cm=commById(p.commId);
    if(cm){
      if(!commChipSkip){
        const head=el.querySelector('.post-head');
        if(head&&!el.querySelector('.comm-chip')){
          const chip=document.createElement('div');
          chip.className='comm-chip';
          chip.innerHTML=commAvaHTML(cm,'s')+'<span>Сообщество: <b>'+escapeHTML(cm.name)+'</b></span>';
          chip.addEventListener('click',()=>openCommunity(cm.id));
          head.insertAdjacentElement('afterend',chip);
        }
      }
      if(commCanManage(cm)){
        const actions=el.querySelector('.post-actions');
        if(actions&&!actions.querySelector('[data-a=del]')){
          const del=document.createElement('button');
          del.className='act';del.dataset.a='del';del.title='Удалить запись';
          del.textContent='🗑';
          del.addEventListener('click',()=>commDeletePost(p));
          actions.appendChild(del);
        }
      }
    }
  }
  return el;
};

const _showView=showView;
showView=function(name){
  _showView(name);
  if(name==='community'){
    $$('.nav-item').forEach(a=>a.classList.toggle('active',a.dataset.nav==='communities'));
    try{localStorage.setItem('sf_comm',JSON.stringify(commPageId));localStorage.setItem('sf_commview','1')}catch(e){}
    renderCommunityPage();
  } else if(name){
    try{localStorage.removeItem('sf_commview')}catch(e){}
  }
};

const _rerenderActive=rerenderActive;
rerenderActive=function(){
  const v=$('.view.active');
  if(v&&v.id==='view-community'){updateBadges();renderCommunityPage();return}
  _rerenderActive();
};

const _doRepost=doRepost;
doRepost=function(kind,target){
  if(kind==='community'&&target){
    const p=repostTarget;
    if(!p||!session){openAuth();return}
    const np={id:uid(),authorId:session,commId:target.id,place:'comm',text:repostText(p),time:Date.now(),likes:0,reposts:0,comments:[],attach:p.attach?{...p.attach}:null};
    posts.push(np);
    if(!reposted.includes(p.id))reposted.push(p.id);
    pushMy();
    siteMutate(s=>{const q=s.posts.find(x=>x.id===p.id);if(q)q.reposts=(q.reposts||0)+1;return s});
    saveAll();commRefresh();refreshAll();updateBadges();
    toast('Запись опубликована на стене «'+target.name+'»');
    repostTarget=null;
    return;
  }
  return _doRepost(kind,target);
};

const _openTickerNews=openTickerNews;
openTickerNews=function(pid,owner){
  const p=posts.find(x=>String(x.id)===String(pid));
  if(p&&p.commId){openCommunity(p.commId);return}
  return _openTickerNews(pid,owner);
};

const _tickerList=tickerList;
tickerList=function(){
  const base=_tickerList();
  if(!session)return base;
  const fresh=Date.now()-3*24*60*60*1000;
  const extra=[];
  (comms||[]).filter(c=>(joined||[]).includes(c.id)).forEach(cm=>{
    posts.filter(p=>p.commId===cm.id&&p.time>=fresh&&p.authorId!==session).forEach(p=>{
      extra.push({time:p.time,pid:p.id,owner:cm.ownerId,type:'comm',name:cm.name,kind:'wall',post:p});
    });
  });
  return extra.concat(base).sort((a,b)=>b.time-a.time).slice(0,12);
};

if(typeof tickerCheck==='function'){const _tk=tickerCheck;tickerCheck=function(){const s=tickerSigCalc();if(s!==tickerSig){tickerSig=s;tickerRender()}}}

/* ============ СООБЩЕСТВА v4 — разделы с контентом ============ */
async function commPatch(id,fn){await siteMutate(s=>{const q=s.comms.find(x=>x.id===id);if(q)fn(q);return s});commRefresh()}
function commPickFile(accept,cb){
  const inp=document.createElement('input');
  inp.type='file';inp.accept=accept;inp.style.display='none';
  document.body.appendChild(inp);
  inp.addEventListener('change',()=>{const f=inp.files[0];inp.remove();if(f)cb(f)});
  inp.click();
}
function commTimeStr(t){return new Date(t).toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit'})}
function commSecHead(title,addId,addLabel,can){
  return '<div class="comm-sec-head"><h4>'+title+'</h4>'+
    (can?'<button class="btn-primary" id="'+addId+'">+ '+addLabel+'</button>':'')+'</div>';
}
function commCanComment(cm){return commCanManage(cm)||!cm.noComments}

/* ----- Лайтбокс фото ----- */
function commLightbox(list,i){
  const ov=document.createElement('div');
  ov.className='modal-overlay open';
  ov.innerHTML='<div class="comm-lb"><button class="modal-close" type="button">✕</button>'+
    '<img alt=""><div class="comm-lb-nav"><button type="button" class="lb-prev">‹</button>'+
    '<button type="button" class="lb-next">›</button></div></div>';
  document.body.appendChild(ov);
  const img=ov.querySelector('img');
  const draw=()=>{img.src=list[i]};
  draw();
  ov.querySelector('.modal-close').addEventListener('click',()=>ov.remove());
  ov.addEventListener('click',e=>{if(e.target===ov)ov.remove()});
  ov.querySelector('.lb-prev').addEventListener('click',()=>{i=(i-1+list.length)%list.length;draw()});
  ov.querySelector('.lb-next').addEventListener('click',()=>{i=(i+1)%list.length;draw()});
}

/* ----- ФОТО ----- */
function commRenderPhoto(box,cm){
  const media=(cm.media||[]).map(x=>typeof x==='string'?{src:x,kind:'photo'}:x);
  const can=commCanPost(cm),mgr=commCanManage(cm);
  box.innerHTML=commSecHead('🖼️ Фото и видео сообщества','secPhotoAdd','Загрузить',can)+
    (media.length?'<div class="comm-photo-grid">'+media.map((m,i2)=>
      (m.kind==='video'
        ?'<div class="comm-photo-cell comm-photo-vid" data-i="'+i2+'"><video src="'+m.src+'" muted preload="metadata"></video><span class="comm-vid-badge">▶</span>'
        :'<div class="comm-photo-cell" data-i="'+i2+'"><img src="'+m.src+'" alt="" loading="lazy">')+
      (mgr?'<button class="comm-photo-del" title="Удалить">✕</button>':'')+'</div>').join('')+'</div>'
    :'<div class="card empty">Пока ничего нет'+(can?' — загрузите фото или видео!':'')+'</div>');
  const add=box.querySelector('#secPhotoAdd');
  if(add)add.addEventListener('click',()=>commPickFile('image/*,video/*',async f=>{
    if(f.size>48*1024*1024){toast('Файл больше 48 МБ');return}
    const kind=/^video\//.test(f.type||'')?'video':'photo';
    toast('Загружаю '+(kind==='video'?'видео':'фото')+'…');
    const url=await uploadSafe(f,kind==='video'?'.mp4':(typeof extOf==='function'?extOf(f):'.jpg'));
    if(!url)return;
    await commPatch(cm.id,q=>{q.media=q.media||[];q.media.push({src:url,kind})});
    toast(kind==='video'?'Видео добавлено':'Фото добавлено');
  }));
  box.querySelectorAll('.comm-photo-cell').forEach(c=>c.addEventListener('click',e=>{
    if(e.target.closest('.comm-photo-del'))return;
    commOpenMedia(cm,media,+c.dataset.i);
  }));
  box.querySelectorAll('.comm-photo-del').forEach(b=>b.addEventListener('click',e=>{
    e.stopPropagation();
    const idx=+b.closest('.comm-photo-cell').dataset.i;
    askConfirm('Удалить этот файл?','Удалить',async()=>{
      await commPatch(cm.id,q=>{q.media=(q.media||[]).filter((x,xi)=>xi!==idx)});
      toast('Удалено');
    });
  }));
}

/* ----- МУЗЫКА (плеер) ----- */
let commAudio=null,commAudioMid=null;
function commFmtTime(s){if(!isFinite(s))return '0:00';s=Math.max(0,Math.floor(s));return Math.floor(s/60)+':'+String(s%60).padStart(2,'0')}
function commEnsureAudio(){
  if(commAudio)return;
  commAudio=new Audio();
  commAudio.addEventListener('timeupdate',commMusicSync);
  commAudio.addEventListener('play',commMusicSync);
  commAudio.addEventListener('pause',commMusicSync);
  commAudio.addEventListener('ended',()=>{commAudioMid=null;commMusicSync()});
}
function commMusicSync(){
  document.querySelectorAll('.comm-music-row').forEach(r=>{
    const active=r.dataset.mid===String(commAudioMid);
    r.classList.toggle('playing',active);
    const b=r.querySelector('.comm-play');
    if(b)b.textContent=active&&!commAudio.paused?'⏸':'▶';
    const volRow=r.querySelector('.comm-music-vol');
    if(volRow)volRow.classList.toggle('open',active);
    if(active&&commAudio&&isFinite(commAudio.volume)&&volRow){
      const vb=volRow.querySelector('.comm-vol-bar'),vk=volRow.querySelector('.comm-vol-knob');
      if(vb)vb.style.width=(commAudio.volume*100)+'%';
      if(vk)vk.style.left='calc('+(commAudio.volume*100)+'% - 7px)';
    }
    if(active&&isFinite(commAudio.duration)){
      const t=r.querySelector('.comm-music-time');
      if(t)t.textContent=commFmtTime(commAudio.currentTime)+' / '+commFmtTime(commAudio.duration);
      const bar=r.querySelector('.comm-music-bar');
      if(bar)bar.style.width=(100*commAudio.currentTime/commAudio.duration)+'%';
      const kn=r.querySelector('.comm-music-knob');
      if(kn)kn.style.left='calc('+(100*commAudio.currentTime/commAudio.duration)+'% - 6px)';
    }
  });
}
function commMusicToggle(m){
  commEnsureAudio();
  if(commAudioMid===m.id){
    if(commAudio.paused)commAudio.play();else commAudio.pause();
  }else{
    commAudio.src=m.url;commAudioMid=m.id;commAudio.volume=isFinite(commVolRemember)?commVolRemember:0.8;commAudio.play();
  }
  setTimeout(commMusicSync,60);
}
function commRenderMusic(box,cm){
  const tracks=cm.music||[];
  box.innerHTML=commSecHead('🎵 Музыка сообщества','secMusicAdd','Загрузить трек',commCanPost(cm))+
    (tracks.length?'<div class="card comm-music-list">'+tracks.map(m=>
      '<div class="comm-music-row" data-mid="'+m.id+'">'+
        '<button class="comm-play" type="button">▶</button>'+
        '<span class="comm-music-cov'+(m.cover?'':' comm-music-cov-ic')+'"'+(m.cover?' style="background-image:url('+m.cover+')"':'')+'>🎵</span>'+
        '<div class="comm-music-info"><div class="comm-music-name">'+escapeHTML(m.name)+'</div>'+
        (m.artist?'<div class="comm-music-artist">'+escapeHTML(m.artist)+'</div>':'')+
        '<div class="person-sub"><span class="comm-music-time">'+commFmtTime(m.dur||0)+'</span></div>'+
        '<div class="comm-music-track"><div class="comm-music-bar"></div><div class="comm-music-knob"></div></div></div>'+
        (commCanManage(cm)?'<button class="btn-ghost comm-music-edit" title="Изменить">✎</button><button class="btn-ghost comm-music-del" title="Удалить">✕</button>':'')+
      '</div>').join('')+'</div>'
    :'<div class="card empty">Треков пока нет'+(commCanPost(cm)?' — загрузите первый!':'')+'</div>');
  commEnsureAudio();
  const add=box.querySelector('#secMusicAdd');
  if(add)add.addEventListener('click',()=>commMusicModal(cm));
  box.querySelectorAll('.comm-music-row').forEach(r=>{
    r.querySelector('.comm-play').addEventListener('click',()=>{
      const m=(cm.music||[]).find(x=>String(x.id)===r.dataset.mid);
      if(m)commMusicToggle(m);
    });
    const del=r.querySelector('.comm-music-del');
    if(del)del.addEventListener('click',()=>commPatch(cm.id,q=>{q.music=(q.music||[]).filter(x=>String(x.id)!==r.dataset.mid)}));
    const ed=r.querySelector('.comm-music-edit');
    if(ed)ed.addEventListener('click',()=>{
      const m=(cm.music||[]).find(x=>String(x.id)===r.dataset.mid);
      if(m)commMusicModal(cm,m);
    });
    /* Перемотка: клик по полосе и перетаскивание */
    const track=r.querySelector('.comm-music-track');
    if(track){
      const seekTo=e=>{
        const m=(cm.music||[]).find(x=>String(x.id)===r.dataset.mid);
        if(!m)return;
        commEnsureAudio();
        if(commAudioMid!==m.id){commAudio.src=m.url;commAudioMid=m.id;commAudio.volume=isFinite(commVolRemember)?commVolRemember:0.8;commAudio.play()}
        const rect=track.getBoundingClientRect();
        if(!rect.width)return;
        const ratio=Math.min(1,Math.max(0,(e.clientX-rect.left)/rect.width));
        if(isFinite(commAudio.duration)&&commAudio.duration>0)commAudio.currentTime=ratio*commAudio.duration;
        const bar=track.querySelector('.comm-music-bar');
        if(bar)bar.style.width=(ratio*100)+'%';
        const kn=track.querySelector('.comm-music-knob');
        if(kn)kn.style.left='calc('+(ratio*100)+'% - 6px)';
      };
      let scrubbing=false;
      track.addEventListener('pointerdown',e=>{if(e.target.closest('button'))return;scrubbing=true;try{track.setPointerCapture(e.pointerId)}catch(err){}seekTo(e)});
      track.addEventListener('pointermove',e=>{if(scrubbing)seekTo(e)});
      track.addEventListener('pointerup',()=>{scrubbing=false});
      track.addEventListener('pointercancel',()=>{scrubbing=false});
    }
    /* Бегунок громкости у играющего трека */
    if(!r.querySelector('.comm-music-vol')){
      const vol=document.createElement('div');
      vol.className='comm-music-vol';
      vol.innerHTML='<span class="comm-vol-ico">🔊</span><div class="comm-vol-track"><div class="comm-vol-bar"></div><div class="comm-vol-knob"></div></div>';
      const infoEl=r.querySelector('.comm-music-info');
      (infoEl||r).appendChild(vol);
      const vt=vol.querySelector('.comm-vol-track'),vb=vol.querySelector('.comm-vol-bar'),vk=vol.querySelector('.comm-vol-knob');
      const paint=v=>{vb.style.width=(v*100)+'%';vk.style.left='calc('+(v*100)+'% - 7px)'};
      paint(commAudio&&isFinite(commAudio.volume)?commAudio.volume:commVolRemember);
      const setVol=e=>{
        commEnsureAudio();
        const rect=vt.getBoundingClientRect();
        if(!rect.width)return;
        const v=Math.min(1,Math.max(0,(e.clientX-rect.left)/rect.width));
        if(!isFinite(v))return;
        commAudio.volume=v;commVolRemember=v;paint(v);
      };
      let volDrag=false;
      vt.addEventListener('pointerdown',e=>{volDrag=true;try{vt.setPointerCapture(e.pointerId)}catch(err){}setVol(e)});
      vt.addEventListener('pointermove',e=>{if(volDrag)setVol(e)});
      vt.addEventListener('pointerup',()=>{volDrag=false});
      vt.addEventListener('pointercancel',()=>{volDrag=false});
    }
  });
}

/* ----- ОКНО ЗАГРУЗКИ ТРЕКА (как в профиле: название + исполнитель) ----- */
function commMusicModal(cm,editTrack){
  if(!session){openAuth();return}
  let file=null,coverFile=null,coverPrev=null,busy=false;
  let coverVal=(editTrack&&editTrack.cover)?editTrack.cover:null;
  const ov=document.createElement('div');
  ov.className='modal-overlay open';
  ov.innerHTML='<div class="modal comm-music-modal">'+
    '<button class="modal-close" type="button">✕</button>'+
    '<h3 class="modal-title">🎵 '+(editTrack?'Изменить трек':'Загрузить трек')+'</h3>'+
    '<div class="music-drop">'+
      '<input type="file" accept="audio/*" hidden>'+
      '<div class="music-drop-ico">🎵</div>'+
      '<div class="music-drop-text">Нажмите, чтобы выбрать трек</div>'+
      '<div class="music-drop-hint">mp3, wav, ogg и другие аудиоформаты — до 48 МБ</div>'+
    '</div>'+
    '<input type="text" class="music-name-input" maxlength="80" placeholder="Название трека" disabled>'+
    '<input type="text" class="music-name-input" maxlength="80" placeholder="Исполнитель" disabled>'+
    '<div class="comm-track-cover-row">'+
      '<button type="button" class="comm-track-cover" title="Выбрать обложку"><span class="comm-track-cover-ico">🖼️</span></button>'+
      '<div class="comm-track-cover-hint"><b>Обложка трека</b><span>необязательно — квадратная картинка смотрится лучше всего</span></div>'+
      '<button type="button" class="btn-ghost comm-track-cover-x" style="display:none">✕</button>'+
    '</div>'+
    '<input type="file" accept="image/*" class="comm-cover-input" hidden>'+
    '<div class="comm-upl" style="display:none"><div class="comm-upl-bar"></div><div class="comm-upl-text">Загружаю трек…</div></div>'+
    '<div class="modal-actions">'+
      '<button class="btn-ghost" type="button">Отмена</button>'+
      '<button class="btn-primary" type="button" disabled>Готово</button>'+
    '</div>'+
  '</div>';
  document.body.appendChild(ov);
  const drop=ov.querySelector('.music-drop'),
        finp=ov.querySelector('input[type=file]'),
        dtext=ov.querySelector('.music-drop-text'),
        nInp=ov.querySelectorAll('.music-name-input')[0],
        aInp=ov.querySelectorAll('.music-name-input')[1],
        upl=ov.querySelector('.comm-upl'),
        cancel=ov.querySelector('.btn-ghost'),
        done=ov.querySelector('.btn-primary'),
        coverBtn=ov.querySelector('.comm-track-cover'),
        cInput=ov.querySelector('.comm-cover-input'),
        coverX=ov.querySelector('.comm-track-cover-x');
  const close=()=>{if(!busy)ov.remove()};
  ov.querySelector('.modal-close').addEventListener('click',close);
  cancel.addEventListener('click',close);
  ov.addEventListener('click',e=>{if(e.target===ov)close()});
  const setCoverPreview=u=>{
    coverBtn.innerHTML=u?'<img src="'+u+'" alt="">':'<span class="comm-track-cover-ico">🖼️</span>';
    coverX.style.display=u?'':'none';
  };
  coverBtn.addEventListener('click',()=>cInput.click());
  coverX.addEventListener('click',()=>{
    coverFile=null;
    if(coverPrev){try{URL.revokeObjectURL(coverPrev)}catch(e){}}
    coverPrev=null;coverVal=null;
    setCoverPreview(null);
  });
  cInput.addEventListener('change',()=>{
    const f=cInput.files[0];cInput.value='';
    if(!f)return;
    if(!/^image\//.test(f.type||'')){toast('Выберите картинку');return}
    if(f.size>48*1024*1024){toast('Файл больше 48 МБ — выберите поменьше');return}
    if(coverPrev){try{URL.revokeObjectURL(coverPrev)}catch(e){}}
    coverFile=f;coverPrev=URL.createObjectURL(f);
    setCoverPreview(coverPrev);
  });
  if(editTrack){
    nInp.disabled=false;aInp.disabled=false;done.disabled=false;
    nInp.value=editTrack.name||'';aInp.value=editTrack.artist||'';
    dtext.textContent='Трек выбран — файл можно не менять';
    drop.classList.add('has-file');
    setCoverPreview(coverVal);
  }
  drop.addEventListener('click',()=>finp.click());
  finp.addEventListener('change',()=>{
    const f=finp.files[0];if(!f)return;
    if(f.size>48*1024*1024){toast('Файл больше 48 МБ — выберите поменьше');finp.value='';return}
    if(!/audio\//.test(f.type||'')&&!/\.(mp3|wav|ogg|oga|m4a|aac|flac|opus|webm)$/i.test(f.name)){toast('Выберите аудиофайл');finp.value='';return}
    file=f;
    dtext.textContent=f.name;drop.classList.add('has-file');
    nInp.disabled=false;aInp.disabled=false;
    nInp.value=stripExt(f.name);aInp.value='';
    done.disabled=false;
    nInp.focus();nInp.select();
  });
  done.addEventListener('click',async()=>{
    if(busy)return;
    if(!file&&!editTrack)return;
    const name=capFirst(nInp.value.trim())||(file?stripExt(file.name):'Трек');
    const artist=aInp.value.trim();
    busy=true;done.disabled=true;done.textContent='Загружаю...';
    upl.style.display='block';
    toast('Загружаю трек…');
    let durP=null;
    if(file)durP=new Promise(res=>{
      const a=new Audio(URL.createObjectURL(file));
      a.addEventListener('loadedmetadata',()=>{res(Math.round(a.duration)||0);try{URL.revokeObjectURL(a.src)}catch(e){}},{once:true});
      setTimeout(()=>res(0),5000);
    });
    const url=file?await uploadSafe(file,typeof extOf==='function'?extOf(file):'.mp3'):(editTrack&&editTrack.url);
    const dur=file?await durP:((editTrack&&editTrack.dur)||0);
    if(coverFile){
      const cu=await uploadSafe(coverFile,'.jpg');
      if(cu)coverVal=cu;
    }
    upl.style.display='none';
    busy=false;done.textContent='Готово';
    if(!url){done.disabled=false;return}
    if(editTrack){
      await commPatch(cm.id,q=>{
        const t=(q.music||[]).find(x=>String(x.id)===String(editTrack.id));
        if(t){t.name=name;t.artist=artist;t.url=url;t.dur=dur;t.cover=coverVal||null}
      });
      ov.remove();
      commRefresh();toast('Трек обновлён');
    }else{
      await commPatch(cm.id,q=>{
        q.music=q.music||[];
        q.music.push({id:uid(),name,artist,url,dur,cover:coverVal||null});
      });
      ov.remove();
      commRefresh();toast('Трек добавлен');
    }
  });
}

/* ----- ТОВАРЫ ----- */
function commRenderGoods(box,cm){
  const goods=cm.goods||[];
  const can=commCanPost(cm);
  box.innerHTML=commSecHead('🛍️ Товары сообщества','secGoodsAdd','Добавить товар',can)+
    '<div class="comm-goods-form" id="goodsForm" style="display:none">'+
      '<input id="goodsName" placeholder="Название товара" maxlength="80">'+
      '<input id="goodsPrice" type="number" min="0" placeholder="Цена (₽)">'+
      '<textarea id="goodsDesc" rows="2" placeholder="Описание"></textarea>'+
      '<div class="comm-mgr-row"><button class="btn-primary" id="goodsSave">Опубликовать</button>'+
      '<button class="btn-ghost" id="goodsCancel">Отмена</button></div></div>'+
    (goods.length?'<div class="comm-goods-grid">'+goods.map(g=>
      '<div class="card comm-goods-card">'+
        (g.img?'<div class="comm-goods-img" style="background-image:url('+g.img+')"></div>':'<div class="comm-goods-img comm-goods-noimg">🛍️</div>')+
        '<div class="comm-goods-body"><div class="comm-goods-name">'+escapeHTML(g.name)+'</div>'+
        '<div class="comm-goods-price">'+escapeHTML(String(g.price))+' ₽</div>'+
        (g.desc?'<div class="comm-goods-desc">'+escapeHTML(g.desc)+'</div>':'')+
        '<div class="person-sub">Продавец: '+escapeHTML((userById(g.authorId)||{}).name||'участник')+'</div>'+
        '<div class="comm-goods-actions"><button class="btn-ghost comm-goods-seller">👤 Профиль продавца</button>'+
        (commCanManage(cm)||g.authorId===session?'<button class="btn-ghost comm-goods-del">✕</button>':'')+'</div></div></div>').join('')+'</div>'
    :'<div class="card empty">Товаров пока нет'+(can?' — добавьте первый!':'')+'</div>');
  const add=box.querySelector('#secGoodsAdd');
  if(add)add.addEventListener('click',()=>{const f=box.querySelector('#goodsForm');f.style.display=f.style.display==='none'?'block':'none'});
  box.querySelector('#goodsCancel').addEventListener('click',()=>{box.querySelector('#goodsForm').style.display='none'});
  box.querySelector('#goodsSave').addEventListener('click',()=>{
    const name=box.querySelector('#goodsName').value.trim();
    const price=+box.querySelector('#goodsPrice').value||0;
    if(!name){toast('Укажите название товара');return}
    commPickFile('image/*',async f2=>{
      let img=null;
      if(f2){toast('Загружаю фото…');img=await uploadSafe(f2,'.jpg')}
      await commPatch(cm.id,q=>{q.goods=q.goods||[];q.goods.unshift({id:uid(),name,price,desc:box.querySelector('#goodsDesc').value.trim(),img,authorId:session,time:Date.now()})});
      toast('Товар добавлен');
    });
  });
  box.querySelectorAll('.comm-goods-card').forEach(card=>card.addEventListener('click',e=>{
    if(e.target.closest('button'))return;
    openUserProfile(cm.ownerId);
  }));
  box.querySelectorAll('.comm-goods-seller').forEach(b=>b.addEventListener('click',()=>{
    const idx=[...box.querySelectorAll('.comm-goods-card')].indexOf(b.closest('.comm-goods-card'));
    const g=(cm.goods||[])[idx];if(g)openUserProfile(g.authorId);
  }));
  box.querySelectorAll('.comm-goods-del').forEach(b=>b.addEventListener('click',()=>{
    const idx=[...box.querySelectorAll('.comm-goods-card')].indexOf(b.closest('.comm-goods-card'));
    const g=(cm.goods||[])[idx];
    askConfirm('Удалить товар «'+(g?g.name:'')+'»?','Удалить',()=>commPatch(cm.id,q=>{q.goods=(q.goods||[]).filter(x=>x.id!==g.id)}));
  }));
}

let commArtId=null;

let commTopicId=null;
function commRenderDiscuss(box,cm){
  const topics=cm.topics||[];
  const mgr=commCanManage(cm);
  if(commTopicId){
    const t=topics.find(x=>String(x.id)===String(commTopicId));
    if(!t){commTopicId=null;return commRenderDiscuss(box,cm)}
    const can=commCanComment(cm);
    box.innerHTML='<button class="btn-ghost comm-back" id="topicBack">‹ Все обсуждения</button>'+
      '<div class="card comm-topic"><h3>'+escapeHTML(t.title)+'</h3>'+
      '<div class="person-sub">'+escapeHTML((userById(t.authorId)||{}).name||'участник')+' · '+fmtDate(new Date(t.time))+'</div>'+
      '<p class="comm-topic-text">'+escapeHTML(t.text)+'</p>'+
      (mgr||t.authorId===session?'<button class="btn-ghost comm-topic-del-open">🗑 Удалить обсуждение</button>':'')+'</div>'+
      '<div class="card comm-cmts"><h4>Ответы: '+((t.comments||[]).length)+'</h4>'+
      ((t.comments||[]).map((c,ci)=>{const u=userById(c.authorId);
        return '<div class="comm-cmt">'+avStr(u,'s')+'<div style="flex:1;min-width:0"><b>'+escapeHTML(u?u.name:'участник')+'</b>'+
        ' <span class="comm-cmt-time">'+commTimeStr(c.time)+'</span><div>'+escapeHTML(c.text)+'</div></div>'+
        (mgr?'<button class="comm-mini-del" data-i="'+ci+'" title="Удалить ответ">✕</button>':'')+'</div>'}).join('')||'<div class="comm-req-empty">Пока нет ответов</div>')+
      (can?'<textarea id="topicCmt" rows="2" placeholder="Написать ответ…"></textarea><button class="btn-primary" id="topicCmtSend">Ответить</button>'
          :'<div class="comm-req-empty">Комментарии ограничены в этом сообществе</div>')+'</div>';
    box.querySelector('#topicBack').addEventListener('click',()=>{commTopicId=null;renderCommunityPage()});
    const delT=box.querySelector('.comm-topic-del-open');
    if(delT)delT.addEventListener('click',()=>{
      askConfirm('Удалить это обсуждение?','Удалить',()=>{
        commTopicId=null;
        commPatch(cm.id,q=>{q.topics=(q.topics||[]).filter(x=>String(x.id)!==String(t.id))});
      });
    });
    box.querySelectorAll('.comm-mini-del').forEach(b=>b.addEventListener('click',()=>{
      const i=+b.dataset.i;
      commPatch(cm.id,q=>{const tt=(q.topics||[]).find(x=>String(x.id)===String(t.id));if(tt)tt.comments=(tt.comments||[]).filter((x,xi)=>xi!==i)});
    }));
    const send=box.querySelector('#topicCmtSend');
    if(send)send.addEventListener('click',async()=>{
      const ta=box.querySelector('#topicCmt');
      const text=ta.value.trim();if(!text)return;
      await commPatch(cm.id,q=>{const tt=(q.topics||[]).find(x=>String(x.id)===String(t.id));if(tt){tt.comments=tt.comments||[];tt.comments.push({authorId:session,text,time:Date.now()})}});
      toast('Ответ добавлен');
    });
    return;
  }
  const can=commCanPost(cm);
  box.innerHTML=commSecHead('💬 Обсуждения','secTopicAdd','Создать обсуждение',can)+
    '<div class="comm-goods-form" id="topicForm" style="display:none">'+
      '<input id="topicTitle" placeholder="Заголовок обсуждения" maxlength="100">'+
      '<textarea id="topicText" rows="3" placeholder="Первое сообщение"></textarea>'+
      '<div class="comm-mgr-row"><button class="btn-primary" id="topicSave">Создать</button>'+
      '<button class="btn-ghost" id="topicCancel">Отмена</button></div></div>'+
    (topics.length?'<div class="card comm-topic-list">'+topics.map(t=>
      '<div class="person comm-topic-row" data-id="'+t.id+'">'+avStr(userById(t.authorId),'grid')+
      '<div style="flex:1;min-width:0"><div class="person-name">'+escapeHTML(t.title)+'</div>'+
      '<div class="person-sub">'+escapeHTML((userById(t.authorId)||{}).name||'участник')+' · ответов: '+((t.comments||[]).length)+'</div></div>'+
      (mgr?'<button class="btn-ghost comm-topic-del" title="Удалить обсуждение">✕</button>':'')+'</div>').join('')+'</div>'
    :'<div class="card empty">Обсуждений пока нет'+(can?' — создайте первое!':'')+'</div>');
  const add=box.querySelector('#secTopicAdd');
  if(add)add.addEventListener('click',()=>{const f=box.querySelector('#topicForm');f.style.display=f.style.display==='none'?'block':'none'});
  box.querySelector('#topicCancel').addEventListener('click',()=>{box.querySelector('#topicForm').style.display='none'});
  box.querySelector('#topicSave').addEventListener('click',()=>{
    const title=box.querySelector('#topicTitle').value.trim();
    const text=box.querySelector('#topicText').value.trim();
    if(!title||!text){toast('Заполните заголовок и сообщение');return}
    commPatch(cm.id,q=>{q.topics=q.topics||[];q.topics.unshift({id:uid(),title,text,authorId:session,time:Date.now(),comments:[]})}).then(()=>{commTopicId=null;toast('Обсуждение создано')});
  });
  box.querySelectorAll('.comm-topic-row').forEach(r=>r.addEventListener('click',e=>{
    if(e.target.closest('.comm-topic-del'))return;
    commTopicId=r.dataset.id;renderCommunityPage();
  }));
  box.querySelectorAll('.comm-topic-del').forEach(b=>b.addEventListener('click',e=>{
    e.stopPropagation();
    const id=b.closest('.comm-topic-row').dataset.id;
    askConfirm('Удалить это обсуждение?','Удалить',()=>commPatch(cm.id,q=>{q.topics=(q.topics||[]).filter(x=>String(x.id)!==String(id))}));
  }));
}

/* ----- МОМЕНТЫ ----- */
function commRenderMoments(box,cm){
  const list=cm.moments||[];
  const can=commCanPost(cm);
  box.innerHTML=commSecHead('✨ Моменты сообщества','secMomAdd','Новый момент',can)+
    '<div class="comm-goods-form" id="momForm" style="display:none">'+
      '<textarea id="momText" rows="2" placeholder="Что происходит?"></textarea>'+
      '<div class="comm-mgr-row"><button class="btn-primary" id="momSave">Опубликовать</button>'+
      '<button class="btn-ghost" id="momCancel">Отмена</button></div></div>'+
    (list.length?list.map(m=>{const u=userById(m.authorId);
      return '<div class="card comm-moment">'+
        '<div class="comm-cmt">'+avStr(u,'s')+'<div><b>'+escapeHTML(u?u.name:'участник')+'</b>'+
        ' <span class="comm-cmt-time">'+fmtDate(new Date(m.time))+'</span></div></div>'+
        (m.text?'<div class="comm-moment-text">'+escapeHTML(m.text)+'</div>':'')+
        (m.img?'<div class="comm-moment-img"><img src="'+m.img+'" alt="" loading="lazy"></div>':'')+
        ((commCanManage(cm)||m.authorId===session)?'<button class="btn-ghost comm-mom-del">✕ Удалить</button>':'')+
      '</div>'}).join('')
    :'<div class="card empty">Моментов пока нет'+(can?' — опубликуйте первый!':'')+'</div>');
  const add=box.querySelector('#secMomAdd');
  if(add)add.addEventListener('click',()=>{const f=box.querySelector('#momForm');f.style.display=f.style.display==='none'?'block':'none'});
  box.querySelector('#momCancel').addEventListener('click',()=>{box.querySelector('#momForm').style.display='none'});
  box.querySelector('#momSave').addEventListener('click',()=>{
    const text=box.querySelector('#momText').value.trim();
    if(!text){toast('Напишите что-нибудь');return}
    commPickFile('image/*',async f2=>{
      let img=null;
      if(f2){toast('Загружаю фото…');img=await uploadSafe(f2,'.jpg')}
      await commPatch(cm.id,q=>{q.moments=q.moments||[];q.moments.unshift({id:uid(),authorId:session,text,img,time:Date.now()})});
      toast('Момент опубликован');
    });
  });
  box.querySelectorAll('.comm-mom-del').forEach(b=>b.addEventListener('click',()=>{
    const idx=[...box.querySelectorAll('.comm-moment')].indexOf(b.closest('.comm-moment'));
    const m=(cm.moments||[])[idx];
    commPatch(cm.id,q=>{q.moments=(q.moments||[]).filter(x=>x.id!==m.id)});
  }));
  box.querySelectorAll('.comm-moment-img img').forEach(img=>img.addEventListener('click',()=>commLightbox([img.src],0)));
}

/* ----- СТАТЬИ ----- */
function commRenderArticles(box,cm){
  const list=cm.articles||[];
  const can=commCanPost(cm),mgr=commCanManage(cm);
  if(commArtId){
    const a=list.find(x=>String(x.id)===String(commArtId));
    if(!a){commArtId=null;return commRenderArticles(box,cm)}
    box.innerHTML='<button class="btn-ghost comm-back" id="artBack">‹ Все статьи</button>'+
      '<div class="card comm-article">'+(a.cover?'<div class="comm-article-cover" style="background-image:url('+a.cover+')"></div>':'')+
      '<h3>'+escapeHTML(a.title)+'</h3>'+
      '<div class="person-sub">'+escapeHTML((userById(a.authorId)||{}).name||'участник')+' · '+fmtDate(new Date(a.time))+'</div>'+
      '<div class="comm-article-text">'+escapeHTML(a.text).split('\n').map(x=>x?'<p>'+x+'</p>':'').join('')+'</div>'+
      (mgr||a.authorId===session?'<button class="btn-ghost comm-art-del-open">🗑 Удалить статью</button>':'')+'</div>';
    box.querySelector('#artBack').addEventListener('click',()=>{commArtId=null;renderCommunityPage()});
    const delA=box.querySelector('.comm-art-del-open');
    if(delA)delA.addEventListener('click',()=>{
      askConfirm('Удалить эту статью?','Удалить',()=>{
        commArtId=null;
        commPatch(cm.id,q=>{q.articles=(q.articles||[]).filter(x=>String(x.id)!==String(a.id))});
      });
    });
    return;
  }
  box.innerHTML=commSecHead('📝 Статьи сообщества','secArtAdd','Написать статью',can)+
    '<div class="comm-goods-form" id="artForm" style="display:none">'+
      '<input id="artTitle" placeholder="Заголовок статьи" maxlength="120">'+
      '<textarea id="artText" rows="8" placeholder="Текст статьи (абзацы с новой строки)"></textarea>'+
      '<button class="btn-ghost" id="artCoverBtn">🖼 Обложка статьи (необязательно)</button>'+
      '<div class="comm-mgr-row"><button class="btn-primary" id="artSave">Опубликовать</button>'+
      '<button class="btn-ghost" id="artCancel">Отмена</button></div></div>'+
    (list.length?'<div class="comm-art-list">'+list.map(a=>
      '<div class="card comm-art-card" data-id="'+a.id+'">'+
        (a.cover?'<div class="comm-art-thumb" style="background-image:url('+a.cover+')"></div>':'<div class="comm-art-thumb comm-art-noimg">📝</div>')+
        '<div style="flex:1;min-width:0"><div class="person-name">'+escapeHTML(a.title)+'</div>'+
        '<div class="person-sub">'+escapeHTML((userById(a.authorId)||{}).name||'участник')+' · '+fmtDate(new Date(a.time))+'</div></div>'+
        (mgr||a.authorId===session?'<button class="btn-ghost comm-art-del" title="Удалить статью">✕</button>':'')+
      '</div>').join('')+'</div>'
    :'<div class="card empty">Статей пока нет'+(can?' — напишите первую!':'')+'</div>');
  const add=box.querySelector('#secArtAdd');
  if(add)add.addEventListener('click',()=>{const f=box.querySelector('#artForm');f.style.display=f.style.display==='none'?'block':'none'});
  box.querySelector('#artCancel').addEventListener('click',()=>{box.querySelector('#artForm').style.display='none'});
  let artCoverFile=null;
  const cb=box.querySelector('#artCoverBtn');
  if(cb)cb.addEventListener('click',()=>commPickFile('image/*',f=>{artCoverFile=f;cb.textContent='🖼 Обложка: '+f.name}));
  box.querySelector('#artSave').addEventListener('click',async()=>{
    const title=box.querySelector('#artTitle').value.trim();
    const text=box.querySelector('#artText').value.trim();
    if(!title||!text){toast('Заполните заголовок и текст');return}
    let cover=null;
    if(artCoverFile){toast('Загружаю обложку…');cover=await uploadSafe(artCoverFile,'.jpg')}
    await commPatch(cm.id,q=>{q.articles=q.articles||[];q.articles.unshift({id:uid(),title,text,cover,authorId:session,time:Date.now()})});
    toast('Статья опубликована');
  });
  box.querySelectorAll('.comm-art-card').forEach(r=>r.addEventListener('click',e=>{
    if(e.target.closest('.comm-art-del'))return;
    commArtId=r.dataset.id;renderCommunityPage();
  }));
  box.querySelectorAll('.comm-art-del').forEach(b=>b.addEventListener('click',e=>{
    e.stopPropagation();
    const id=b.closest('.comm-art-card').dataset.id;
    askConfirm('Удалить эту статью?','Удалить',()=>commPatch(cm.id,q=>{q.articles=(q.articles||[]).filter(x=>String(x.id)!==String(id))}));
  }));
}

/* ----- ЧАТ ----- */
function commRenderChat(box,cm){
  const msgs=cm.chat||[];
  const can=commCanPost(cm),mgr=commCanManage(cm);
  box.innerHTML='<div class="card comm-chat">'+
    '<h4>🗨️ Чат сообщества</h4>'+
    '<div class="comm-chat-list" id="commChatList">'+
      (msgs.length?msgs.map(m=>{const u=userById(m.authorId);
        return '<div class="comm-cmt'+(m.authorId===session?' mine':'')+'">'+avStr(u,'s')+
        '<div style="flex:1;min-width:0"><b>'+escapeHTML(u?u.name:'участник')+'</b> <span class="comm-cmt-time">'+commTimeStr(m.time)+'</span>'+
        '<div>'+escapeHTML(m.text)+'</div></div>'+
        ((mgr||m.authorId===session)?'<button class="comm-mini-del comm-chat-del" data-id="'+m.id+'" title="Удалить сообщение">✕</button>':'')+
        '</div>'}).join('')
      :'<div class="comm-req-empty">Сообщений пока нет — напишите первое!</div>')+
    '</div>'+
    (can?'<div class="comm-chat-input"><textarea id="chatMsg" rows="1" placeholder="Сообщение в чат сообщества…"></textarea>'+
      '<button class="btn-primary" id="chatSend">➤</button></div>'
      :'<div class="comm-req-empty">Чат доступен только участникам</div>')+
  '</div>';
  const listEl=box.querySelector('#commChatList');
  listEl.scrollTop=listEl.scrollHeight;
  box.querySelectorAll('.comm-chat-del').forEach(b=>b.addEventListener('click',()=>{
    const id=b.dataset.id;
    commPatch(cm.id,q=>{q.chat=(q.chat||[]).filter(x=>String(x.id)!==String(id))});
  }));
  const send=box.querySelector('#chatSend');
  if(send)send.addEventListener('click',async()=>{
    const ta=box.querySelector('#chatMsg');
    const text=ta.value.trim();if(!text)return;
    await commPatch(cm.id,q=>{q.chat=q.chat||[];q.chat.push({id:uid(),authorId:session,text,time:Date.now()})});
  });
  const ta=box.querySelector('#chatMsg');
  if(ta)ta.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();send&&send.click()}});
}

/* ----- МЕРОПРИЯТИЯ ----- */
function commFmtDT(iso){
  const d=new Date(iso);
  if(isNaN(d))return 'дата уточняется';
  return d.toLocaleDateString('ru-RU',{day:'numeric',month:'long'})+', '+d.toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit'});
}
function commRenderEvents(box,cm){
  const list=(cm.events||[]).slice().sort((a,b)=>a.date>b.date?1:-1);
  const can=commCanPost(cm);
  box.innerHTML=commSecHead('📅 Мероприятия','secEvAdd','Создать событие',can)+
    '<div class="comm-goods-form" id="evForm" style="display:none">'+
      '<input id="evTitle" placeholder="Название события" maxlength="100">'+
      '<input id="evDate" type="datetime-local">'+
      '<textarea id="evDesc" rows="2" placeholder="Описание"></textarea>'+
      '<div class="comm-mgr-row"><button class="btn-primary" id="evSave">Создать</button>'+
      '<button class="btn-ghost" id="evCancel">Отмена</button></div></div>'+
    (list.length?list.map(ev=>{
      const going=(ev.going||[]);
      const me=going.includes(session);
      return '<div class="card comm-event">'+
        '<div class="comm-event-date">📅 '+commFmtDT(ev.date)+'</div>'+
        '<h4>'+escapeHTML(ev.title)+'</h4>'+
        (ev.desc?'<div class="person-sub">'+escapeHTML(ev.desc)+'</div>':'')+
        '<div class="comm-event-foot"><span class="person-sub">Пойдут: '+going.length+'</span>'+
        (session?'<button class="'+(me?'btn-ghost':'btn-primary')+' comm-ev-go" data-id="'+ev.id+'">'+(me?'✓ Я иду':'Пойду')+'</button>':'')+
        (commCanManage(cm)?'<button class="btn-ghost comm-ev-del" data-id="'+ev.id+'">✕</button>':'')+'</div></div>'}).join('')
    :'<div class="card empty">Мероприятий пока нет'+(can?' — создайте первое!':'')+'</div>');
  const add=box.querySelector('#secEvAdd');
  if(add)add.addEventListener('click',()=>{const f=box.querySelector('#evForm');f.style.display=f.style.display==='none'?'block':'none'});
  box.querySelector('#evCancel').addEventListener('click',()=>{box.querySelector('#evForm').style.display='none'});
  box.querySelector('#evSave').addEventListener('click',()=>{
    const title=box.querySelector('#evTitle').value.trim();
    const date=box.querySelector('#evDate').value;
    if(!title||!date){toast('Укажите название и дату');return}
    commPatch(cm.id,q=>{q.events=q.events||[];q.events.push({id:uid(),title,desc:box.querySelector('#evDesc').value.trim(),date,going:[],authorId:session,time:Date.now()})});
    toast('Событие создано');
  });
  box.querySelectorAll('.comm-ev-go').forEach(b=>b.addEventListener('click',()=>{
    if(!session){openAuth();return}
    const id=b.dataset.id;
    commPatch(cm.id,q=>{const ev=(q.events||[]).find(x=>x.id===id);if(!ev)return;
      ev.going=ev.going||[];
      if(ev.going.includes(session))ev.going=ev.going.filter(x=>x!==session);else ev.going.push(session)});
  }));
  box.querySelectorAll('.comm-ev-del').forEach(b=>b.addEventListener('click',()=>{
    const id=b.dataset.id;
    askConfirm('Удалить это событие?','Удалить',()=>commPatch(cm.id,q=>{q.events=(q.events||[]).filter(x=>x.id!==id)}));
  }));
}

/* ============ СООБЩЕСТВА v7 — просмотр медиа на весь экран с комментариями ============ */
function commOpenMedia(cm,items,idx){
  if(!session){openAuth();return}
  let i=idx;
  const ov=document.createElement('div');
  ov.className='modal-overlay open comm-media-ov';
  document.body.appendChild(ov);
  function close(){ov.remove()}
  function drawCmts(){
    const list=ov.querySelector('#cmCmtList');if(!list)return;
    const it=items[i];if(!it)return;
    const arr=((cm.mcomments||{})[it.src]||[]);
    list.innerHTML=arr.length?arr.map((c,ci)=>{const u=userById(c.authorId);
      const canDel=commCanManage(cm)||c.authorId===session;
      return '<div class="comm-cmt">'+avStr(u,'s')+'<div style="flex:1;min-width:0"><b>'+escapeHTML(u?u.name:'участник')+'</b> <span class="comm-cmt-time">'+commTimeStr(c.time)+'</span><div>'+linkify(c.text)+'</div></div>'+(canDel?'<button class="cm-cmt-del" data-i="'+ci+'" title="Удалить комментарий">✕</button>':'')+'</div>'}).join('')
      :'<div class="comm-req-empty">Комментариев пока нет — напишите первый!</div>';
    list.scrollTop=list.scrollHeight;
    list.querySelectorAll('.cm-cmt-del').forEach(b=>b.addEventListener('click',async()=>{
      const ci=+b.dataset.i;
      await siteMutate(s=>{
        const q=s.comms.find(x=>x.id===cm.id);if(!q)return s;
        q.mcomments=q.mcomments||{};
        const a=q.mcomments[it.src]||[];
        a.splice(ci,1);
        return s;
      });
      const cm2=commById(cm.id);
      if(cm2)cm.mcomments=cm2.mcomments;
      drawCmts();
    }));
  }
  function draw(){
    const it=items[i];
    if(!it){close();return}
    const media=it.kind==='video'
      ?'<video src="'+it.src+'" controls autoplay playsinline></video>'
      :'<img src="'+it.src+'" alt="">';
    ov.innerHTML='<div class="comm-media-box card">'+
      '<button class="modal-close cm-mx" type="button">✕</button>'+
      '<div class="comm-media-stage">'+
        (items.length>1?'<button class="lb-prev" type="button">‹</button>':'')+
        media+
        (items.length>1?'<button class="lb-next" type="button">›</button>':'')+
      '</div>'+
      '<div class="comm-media-side">'+
        '<div class="comm-media-side-head">💬 Комментарии</div>'+
        '<div class="comm-media-cmts" id="cmCmtList"></div>'+
        (commCanComment(cm)
          ?'<div class="comm-media-input"><textarea id="cmCmtText" rows="2" placeholder="Написать комментарий…"></textarea><button class="btn-primary" id="cmCmtSend" type="button">➤</button></div>'
          :'<div class="comm-req-empty">Комментарии ограничены в этом сообществе</div>')+
      '</div>'+
    '</div>';
    ov.querySelector('.cm-mx').addEventListener('click',close);
    ov.addEventListener('click',e=>{if(e.target===ov)close()});
    const p=ov.querySelector('.lb-prev'),n=ov.querySelector('.lb-next');
    if(p)p.addEventListener('click',()=>{i=(i-1+items.length)%items.length;draw()});
    if(n)n.addEventListener('click',()=>{i=(i+1)%items.length;draw()});
    drawCmts();
    const ta=ov.querySelector('#cmCmtText');
    if(ta){
      const send=ov.querySelector('#cmCmtSend');
      if(typeof attachEmoji==='function')attachEmoji(ta,ov.querySelector('.comm-media-input'),send);
      send.addEventListener('click',async()=>{
        const text=ta.value.trim();if(!text)return;
        await siteMutate(s=>{
          const q=s.comms.find(x=>x.id===cm.id);if(!q)return s;
          q.mcomments=q.mcomments||{};
          const arr=q.mcomments[it.src]=q.mcomments[it.src]||[];
          arr.push({authorId:session,text,time:Date.now()});
          return s;
        });
        const cm2=commById(cm.id);
        if(cm2)cm.mcomments=cm2.mcomments;
        ta.value='';drawCmts();
      });
      ta.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();send.click()}});
    }
    if(commCanManage(cm)){
      const del=document.createElement('button');
      del.className='btn-ghost comm-media-del';del.textContent='🗑 Удалить файл';
      del.addEventListener('click',()=>{
        askConfirm('Удалить этот файл из сообщества?','Удалить',async()=>{
          await commPatch(cm.id,q=>{q.media=(q.media||[]).filter((x,xi)=>xi!==i)});
          items.splice(i,1);
          if(!items.length){close();return}
          i=i%items.length;draw();
        });
      });
      ov.querySelector('.comm-media-side').appendChild(del);
    }
  }
  draw();
}
