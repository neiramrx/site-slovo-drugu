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
  if(cm.ava)return '<span class="comm-ava '+cls+'"><img src="'+cm.ava+'" alt=""></span>';
  return '<span class="comm-ava '+cls+'" style="background:'+commGrad(cm)+'">🏰</span>';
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
function renderCommunityPage(){
  const v=$('#view-community');if(!v)return;
  const cm=commById(commPageId);
  if(!cm){showView('communities');return}
  const isMember=(cm.members||[]).includes(session),mgr=commCanManage(cm);
  const isRequested=(cm.requests||[]).includes(session);
  /* Возрастной гейт */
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
      '<div class="comm-tab-body"></div>'+
    '</div>';
  v.querySelectorAll('.comm-tab').forEach(b=>b.addEventListener('click',()=>{commTab=b.dataset.t;renderCommunityPage()}));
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
    body.innerHTML='<div class="card empty">🔒 Это закрытое сообщество — стена и участники видны только участникам.'+
      (isRequested?' Заявка отправлена, ждите одобрения владельца.':'')+'</div>';
    return;
  }
  if(commTab==='wall')commRenderWall(body,cm);
  else if(commTab==='members')commRenderMembers(body,cm);
  else commRenderInfo(body,cm);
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
  const cv=document.createElement('canvas');cv.width=outW;cv.height=outH;
  const cx=cv.getContext('2d');
  cx.imageSmoothingQuality='high';
  cx.drawImage(cropCtx.img,(-cropCtx.dx)/z,(-cropCtx.dy)/z,r.width/z,r.height/z,0,0,outW,outH);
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
        '<div class="comm-mgr-media-block"><div class="comm-mgr-ava" id="cmgrAvaPrev">🏰</div><button class="btn-ghost" id="cmgrAvaBtn">Аватар</button></div>'+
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
  mgrAva=null;mgrCover=null;
  commMgrPreview();
  commRenderReqs(ov);
  commRenderStats(ov);
  ov.classList.add('open');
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
