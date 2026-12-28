/* ============ СООБЩЕСТВА v1 — расширение «Слово другу» ============ */
/* Подключается ПОСЛЕ script.js. Твой script.js не изменяется. */

const COMM_TYPES=['Интересная группа','Публичная страница','Бизнес','Спортивная команда','Музыкальная группа','Игровое сообщество','Творческий коллектив','Другое'];
let commPageId=null,commTab='wall',commAttach=null,commChipSkip=false,mgrAva=null,mgrCover=null;
let commFileInput=null,mgrFileInput=null;

function commById(id){return (comms||[]).find(c=>String(c.id)===String(id))||null}
function commGrad(cm){const i=Math.floor(cm.id)%6;return 'linear-gradient(135deg,'+PALETTE[i]+','+PALETTE[(i+2)%6]+')'}
function commCanManage(cm){return !!session&&(cm.ownerId===session||adminActive())}
function commCanPost(cm){return !!session&&((cm.members||[]).includes(session)||commCanManage(cm))}
function commAvaHTML(cm,cls){
  if(cm.ava)return '<span class="comm-ava '+cls+'"><img src="'+cm.ava+'" alt=""></span>';
  return '<span class="comm-ava '+cls+'" style="background:'+commGrad(cm)+'">🏰</span>';
}
function commCoverStyle(cm){return cm.cover?('background-image:url('+cm.cover+')'):('background:'+commGrad(cm))}
function commRefresh(){
  const act=$('.view.active');
  if(act&&act.id==='view-community')renderCommunityPage();
  if($('#view-communities')&&$('#view-communities').classList.contains('active'))renderCommunities();
}
function commSub(cm){
  const t=cm.type||'Интересная группа';
  const n=(cm.members||[]).length;
  return t+' · '+(n%10===1&&n%100!==11?'участник':'участников')+': '+n;
}

/* ---------- НОВЫЙ СПИСОК СООБЩЕСТ (карточки как в VK) ---------- */
function renderCommunities(){
  const g=$('#commGrid');if(!g)return;
  g.innerHTML='';
  const list=(comms||[]).slice().sort((a,b)=>b.id-a.id);
  if(!list.length){g.innerHTML='<div class="card empty">Пока нет сообществ — создайте первое кнопкой выше!</div>';return}
  list.forEach(cm=>{
    const card=document.createElement('div');
    card.className='card comm-card';
    const isMember=(cm.members||[]).includes(session),mgr=commCanManage(cm);
    card.innerHTML=
      '<div class="comm-cover" style="'+commCoverStyle(cm)+'"></div>'+
      '<div class="comm-card-row">'+
        commAvaHTML(cm,'m')+
        '<div class="comm-card-info">'+
          '<div class="person-name">'+(cm.ownerId===session?'👑 ':'')+escapeHTML(cm.name)+'</div>'+
          '<div class="person-sub">'+escapeHTML(commSub(cm))+'</div>'+
        '</div>'+
      '</div>'+
      (cm.desc?'<div class="comm-card-desc">'+escapeHTML(cm.desc)+'</div>':'')+
      '<div class="comm-card-actions">'+
        (mgr?'<button class="btn-primary comm-mgr-btn">⚙ Управление</button>':'')+
        (isMember?'<button class="btn-ghost comm-leave-btn">✓ Вы участник</button>'
                  :'<button class="btn-primary comm-join-btn">Вступить</button>')+
      '</div>';
    card.addEventListener('click',e=>{
      if(e.target.closest('button'))return;
      if(!session){openAuth();return}
      openCommunity(cm.id);
    });
    const join=card.querySelector('.comm-join-btn');
    if(join)join.addEventListener('click',async e=>{
      e.stopPropagation();
      if(!session){openAuth();return}
      joined.push(cm.id);
      await siteMutate(s=>{const q=s.comms.find(x=>x.id===cm.id);if(q){q.members=q.members||[];if(!q.members.includes(session))q.members.push(session)}return s});
      pushMy();renderCommunities();toast('Вы вступили в «'+cm.name+'»');
    });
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
  if(!commById(id)){toast('Сообщество не найдено');return}
  commPageId=id;commTab='wall';
  showView('community');
}
function renderCommunityPage(){
  const v=$('#view-community');if(!v)return;
  const cm=commById(commPageId);
  if(!cm){showView('communities');return}
  const isMember=(cm.members||[]).includes(session),mgr=commCanManage(cm);
  v.innerHTML=
    '<div class="comm-page">'+
      '<div class="comm-cover comm-cover-page" style="'+commCoverStyle(cm)+'"></div>'+
      '<div class="card comm-head">'+
        commAvaHTML(cm,'l')+
        '<div class="comm-head-info">'+
          '<div class="comm-head-name">'+escapeHTML(cm.name)+(cm.ownerId===session?' <span class="comm-own-crown" title="Вы владелец">👑</span>':'')+'</div>'+
          '<div class="person-sub">'+escapeHTML(commSub(cm))+'</div>'+
        '</div>'+
        '<div class="comm-head-actions">'+
          (mgr?'<button class="btn-primary comm-open-mgr">⚙ Управление</button>':'')+
          (isMember?'<button class="btn-ghost comm-head-leave">Вы участник</button>'
                    :'<button class="btn-primary comm-head-join">Вступить</button>')+
        '</div>'+
      '</div>'+
      '<div class="comm-tabs">'+
        '<button class="comm-tab'+(commTab==='wall'?' active':'')+'" data-t="wall">Стена</button>'+
        '<button class="comm-tab'+(commTab==='info'?' active':'')+'" data-t="info">Информация</button>'+
        '<button class="comm-tab'+(commTab==='members'?' active':'')+'" data-t="members">Участники</button>'+
      '</div>'+
      '<div class="comm-tab-body"></div>'+
    '</div>';
  v.querySelectorAll('.comm-tab').forEach(b=>b.addEventListener('click',()=>{commTab=b.dataset.t;renderCommunityPage()}));
  const join=v.querySelector('.comm-head-join');
  if(join)join.addEventListener('click',async()=>{
    joined.push(cm.id);
    await siteMutate(s=>{const q=s.comms.find(x=>x.id===cm.id);if(q){q.members=q.members||[];if(!q.members.includes(session))q.members.push(session)}return s});
    pushMy();renderCommunityPage();toast('Вы вступили в «'+cm.name+'»');
  });
  const leave=v.querySelector('.comm-head-leave');
  if(leave)leave.addEventListener('click',async()=>{
    joined=joined.filter(x=>x!==cm.id);
    await siteMutate(s=>{const q=s.comms.find(x=>x.id===cm.id);if(q)q.members=(q.members||[]).filter(x=>x!==session);return s});
    pushMy();renderCommunityPage();toast('Вы покинули «'+cm.name+'»');
  });
  const mbtn=v.querySelector('.comm-open-mgr');
  if(mbtn)mbtn.addEventListener('click',()=>commManage(cm));
  const body=v.querySelector('.comm-tab-body');
  if(commTab==='wall')commRenderWall(body,cm);
  else if(commTab==='info')commRenderInfo(body,cm);
  else commRenderMembers(body,cm);
}
function commRenderWall(box,cm){
  const canPost=commCanPost(cm);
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
  html+='<div class="comm-wall"></div>';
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
function commRenderInfo(box,cm){
  const owner=userById(cm.ownerId);
  const n=(cm.members||[]).length;
  box.innerHTML='<div class="card comm-info">'+
    '<h4>Информация</h4>'+
    '<div class="comm-info-row"><span class="comm-info-label">Тип</span><span>'+escapeHTML(cm.type||'Интересная группа')+'</span></div>'+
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
function commRenderMembers(box,cm){
  box.innerHTML='<div class="card comm-info"><h4>Участники: '+((cm.members||[]).length)+'</h4><div class="comm-members"></div></div>';
  const list=box.querySelector('.comm-members');
  (cm.members||[]).forEach(id=>{
    const u=userById(id);
    const row=document.createElement('div');
    row.className='person comm-member-row';
    row.innerHTML=avStr(u,'grid')+
      '<div style="flex:1;min-width:0"><div class="person-name">'+(u?escapeHTML(u.name):'Участник')+'</div><div class="person-sub">'+(id===cm.ownerId?'👑 владелец':'участник')+'</div></div>';
    const kick=(commCanManage(cm)&&id!==cm.ownerId)?'<button class="btn-ghost comm-kick">Исключить</button>':'';
    if(kick)row.insertAdjacentHTML('beforeend',kick);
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
    mgrFileInput.addEventListener('change',mgrFileChosen);
  }
  mgrFileInput.dataset.target=target;
  mgrFileInput.click();
}
async function mgrFileChosen(e){
  const f=e.target.files[0];e.target.value='';
  if(!f)return;
  if(f.size>48*1024*1024){toast('Файл больше 48 МБ — выберите поменьше');return}
  toast('Загружаю…');
  const url=await uploadSafe(f,typeof extOf==='function'?extOf(f):'.jpg');
  if(!url)return;
  const t=mgrFileInput.dataset.target;
  if(t==='ava')mgrAva=url;else mgrCover=url;
  commMgrPreview();
  toast('Изображение готово — не забудьте «Сохранить»');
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
  mgrAva=null;mgrCover=null;
  commMgrPreview();
  ov.classList.add('open');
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
    renderCommunityPage();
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

/* Переприцепляем слушатели бегущей строки на новый рендер */
if(typeof tickerCheck==='function'){const _tk=tickerCheck;tickerCheck=function(){const s=tickerSigCalc();if(s!==tickerSig){tickerSig=s;tickerRender()}}}
