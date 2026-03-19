
/* ════ RÉSULTATS — cookies de session + localStorage ════ */

/* — Helpers cookies — */
function setCookie(name,value){
  document.cookie=name+'='+encodeURIComponent(value)+'; path=/; SameSite=Strict';
}
function getCookie(name){
  const m=document.cookie.match('(?:^|; )'+name+'=([^;]*)');
  return m?decodeURIComponent(m[1]):null;
}

/* — Sauvegarde un résultat (cookie de session + localStorage) — */
function saveResult(pct,score,total,timeStr,catStats){
  const entry={
    date:new Date().toISOString(),
    dateDisplay:new Date().toLocaleDateString('fr-FR',{day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'}),
    pct,score,total,time:timeStr,categories:catStats||{}
  };
  /* cookie de session : dernier résultat uniquement (limite ~4 Ko) */
  setCookie('permis_last',JSON.stringify(entry));
  /* localStorage : historique complet */
  const history=JSON.parse(localStorage.getItem('permis_history')||'[]');
  history.unshift(entry);
  if(history.length>100)history.pop();
  localStorage.setItem('permis_history',JSON.stringify(history));
  showLastResult();
}

/* — Export manuel — */
function exportResults(){
  const history=JSON.parse(localStorage.getItem('permis_history')||'[]');
  if(!history.length){alert('Aucun résultat à exporter.');return;}
  const data={application:'Code de la Route 2026',exportDate:new Date().toISOString(),totalSessions:history.length,resultats:history};
  const blob=new Blob([JSON.stringify(data,null,2)],{type:'application/json'});
  const url=URL.createObjectURL(blob);
  const a=document.createElement('a');
  a.href=url;a.download='resultats-code-route.json';
  document.body.appendChild(a);a.click();
  document.body.removeChild(a);URL.revokeObjectURL(url);
}

function showLastResult(){
  const bar=document.getElementById('last-result-bar');
  if(!bar)return;
  /* priorité : cookie de session ; fallback : localStorage */
  const raw=getCookie('permis_last')||localStorage.getItem('permis_last');
  if(!raw){bar.style.display='none';return;}
  const r=JSON.parse(raw);
  const col=r.pct>=75?'var(--green)':r.pct>=50?'var(--gold)':'var(--red)';
  bar.style.display='flex';
  bar.innerHTML=`<span>Dernier résultat :</span><strong style="color:${col}">${r.pct}%</strong><span>${r.score}/${r.total}</span><span class="lr-time">⏱ ${r.time}</span><span class="lr-date">${r.dateDisplay}</span>`;
}

/* ════ SETTINGS ════ */
const DEFAULT_SETTINGS={timerEnabled:true,questionCount:40,trainingMode:false};
let settings={...DEFAULT_SETTINGS};

function loadSettings(){
  try{const raw=getCookie('permis_settings')||localStorage.getItem('permis_settings');const s=JSON.parse(raw||'null');if(s)settings={...DEFAULT_SETTINGS,...s};}catch(e){}
  applySettingsUI();
}

function applySettingsUI(){
  /* Sync modal state */
  const timerCb=document.getElementById('opt-timer');
  const trainCb=document.getElementById('opt-training');
  if(timerCb)timerCb.checked=settings.timerEnabled&&!settings.trainingMode;
  if(trainCb)trainCb.checked=settings.trainingMode;
  /* Chips */
  document.querySelectorAll('#opt-questions-group .chip').forEach(c=>{
    c.classList.toggle('active',parseInt(c.dataset.val)===settings.questionCount);
  });
  /* Stats row on home */
  const sq=document.getElementById('stat-questions');
  const st=document.getElementById('stat-timer');
  if(sq)sq.textContent=settings.questionCount;
  if(st)st.textContent=(settings.timerEnabled&&!settings.trainingMode)?'20s':'∞';
}

function selectChip(el){
  document.querySelectorAll('#opt-questions-group .chip').forEach(c=>c.classList.remove('active'));
  el.classList.add('active');
  applySettings();
}

function applySettings(){
  const trainCb=document.getElementById('opt-training');
  settings.trainingMode=trainCb.checked;
  const timerCb=document.getElementById('opt-timer');
  settings.timerEnabled=!settings.trainingMode&&timerCb.checked;
  const activeChip=document.querySelector('#opt-questions-group .chip.active');
  settings.questionCount=activeChip?parseInt(activeChip.dataset.val):40;
  const s=JSON.stringify(settings);
  setCookie('permis_settings',s);
  localStorage.setItem('permis_settings',s);
  applySettingsUI();
}

/* ════ TAB NAVIGATION ════ */
let savedQuizScreen=null; /* écran à restaurer lors du retour sur l'onglet quiz */

function showTab(tab){
  document.getElementById('tab-quiz').classList.toggle('active',tab==='quiz');
  document.getElementById('tab-lessons').classList.toggle('active',tab==='lessons');

  if(tab==='lessons'){
    const qVisible=document.getElementById('quiz-screen').style.display==='block';
    const sVisible=document.getElementById('score-screen').style.display==='block';
    /* En mode entraînement, mémoriser l'écran actif sans tout réinitialiser */
    if(settings.trainingMode&&(qVisible||sVisible)){
      savedQuizScreen=qVisible?'quiz-screen':'score-screen';
      clearInterval(totalTimer); /* pause du chrono total */
    }else{
      savedQuizScreen=null;
      clearInterval(timerInterval);clearInterval(totalTimer);
    }
    ['home-screen','quiz-screen','score-screen','lesson-detail-screen'].forEach(id=>{
      document.getElementById(id).style.display='none';
    });
    document.getElementById('lessons-screen').style.display='block';
    buildGrid();
  }else{
    ['lessons-screen','lesson-detail-screen'].forEach(id=>{
      document.getElementById(id).style.display='none';
    });
    if(savedQuizScreen){
      /* Restaurer la progression */
      ['home-screen','quiz-screen','score-screen'].forEach(id=>{
        document.getElementById(id).style.display='none';
      });
      document.getElementById(savedQuizScreen).style.display='block';
      if(savedQuizScreen==='quiz-screen'){
        /* Reprendre le chrono total */
        clearInterval(totalTimer);
        totalTimer=setInterval(()=>totalTime++,1000);
      }
      savedQuizScreen=null;
    }else{
      ['home-screen','quiz-screen','score-screen'].forEach(id=>{
        document.getElementById(id).style.display='none';
      });
      document.getElementById('home-screen').style.display='block';
    }
  }
}

/* ════ LESSONS ════ */
function buildGrid(){
  const g=document.getElementById('lessons-grid');
  if(g.children.length)return;
  g.innerHTML=LESSONS.map((l,i)=>`
    <div class="lesson-card lc-${l.cc}" onclick="openLesson(${i})">
      <span class="lesson-icon">${l.icon}</span>
      <div class="lesson-title">${l.title}</div>
      <div class="lesson-desc">${l.desc}</div>
      <div class="lesson-meta"><span class="lesson-pill lp-${l.cc}">${l.tag}</span></div>
    </div>`).join('');
}

function openLesson(i){
  const l=LESSONS[i];
  document.getElementById('lessons-screen').style.display='none';
  const d=document.getElementById('lesson-detail-screen');
  d.style.display='block';
  document.getElementById('lesson-content').innerHTML=l.content+`
    <div class="lesson-nav-btns">
      <button class="btn-lesson-quiz" onclick="savedQuizScreen=null;showTab('quiz')">🎯 Tester mes connaissances</button>
      <button class="btn-outline" style="flex:0;padding:13px 20px" onclick="backToLessons()">← Autres leçons</button>
    </div>`;
  window.scrollTo({top:0,behavior:'smooth'});
}

function backToLessons(){
  document.getElementById('lesson-detail-screen').style.display='none';
  document.getElementById('lessons-screen').style.display='block';
}

document.getElementById('lesson-back').addEventListener('click',backToLessons);

/* ════ QUIZ ════ */
function shuffle(a){const r=[...a];for(let i=r.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[r[i],r[j]]=[r[j],r[i]];}return r;}
let order=[],current=0,score=0,answered=false,pendingAns=-1,focusedOption=0;
let timerInterval=null,timeLeft=20,totalTime=0,totalTimer=null,results=[];

function startQuiz(){
  const n=Math.min(settings.questionCount,Q.length);
  order=shuffle([...Array(Q.length).keys()]).slice(0,n);
  current=0;score=0;answered=false;pendingAns=-1;savedQuizScreen=null;results=[];totalTime=0;
  ['home-screen','score-screen'].forEach(id=>document.getElementById(id).style.display='none');
  document.getElementById('quiz-screen').style.display='block';
  document.getElementById('score-live').textContent='0';
  document.getElementById('q-total').textContent=order.length;
  document.querySelector('.score-mini').style.visibility=settings.trainingMode?'visible':'hidden';
  renderQ();
  clearInterval(totalTimer);totalTimer=setInterval(()=>totalTime++,1000);
}

function renderQ(){
  const q=Q[order[current]];
  document.getElementById('q-num').textContent=current+1;
  document.getElementById('progress-fill').style.width=`${(current/order.length)*100}%`;
  document.getElementById('cat-tag').textContent=(CI[q.c]||'')+' '+q.c;
  document.getElementById('q-text').textContent=q.q;
  /* Image de la question */
  const imgWrap=document.getElementById('q-img-wrap');
  const imgEl=document.getElementById('q-img');
  if(q.img){imgEl.src=q.img;imgWrap.style.display='flex';}
  else{imgWrap.style.display='none';}
  document.getElementById('exp-box').style.display='none';
  document.getElementById('btn-next').classList.remove('show');
  answered=false;pendingAns=-1;
  const od=document.getElementById('options');od.innerHTML='';
  const L=['A','B','C','D'];
  q.o.forEach((o,i)=>{
    const b=document.createElement('button');
    b.className='option-btn slide-in';b.style.animationDelay=i*60+'ms';
    b.innerHTML=`<span class="option-letter">${L[i]}</span><span>${o}</span>`;
    b.addEventListener('click',()=>pickAns(i));
    od.appendChild(b);
  });
  focusedOption=0;updateOptionFocus();
  startTimer(q.a,q.e);
}

function updateOptionFocus(){
  document.querySelectorAll('.option-btn').forEach((b,i)=>{
    b.classList.toggle('kb-focus',i===focusedOption);
  });
}

function startTimer(ca,exp){
  clearInterval(timerInterval);
  const arc=document.getElementById('timer-arc'),num=document.getElementById('timer-num'),C=138.2;
  /* Timer désactivé ou mode entraînement */
  if(!settings.timerEnabled||settings.trainingMode){
    num.textContent='∞';arc.style.strokeDashoffset=0;arc.style.stroke='var(--muted)';
    return;
  }
  timeLeft=20;arc.style.stroke='var(--gold)';
  function tick(){
    arc.style.strokeDashoffset=C*(1-timeLeft/20);num.textContent=timeLeft;
    arc.style.stroke=timeLeft<=5?'var(--red)':timeLeft<=10?'#E8A03B':'var(--gold)';
    if(timeLeft<=0){clearInterval(timerInterval);if(!answered)lockAns();}
    timeLeft--;
  }
  tick();timerInterval=setInterval(tick,1000);
}

function pickAns(i){
  if(answered)return;
  pendingAns=i;
  /* Arrête le timer dès le premier choix */
  clearInterval(timerInterval);
  /* Highlight provisoire — les autres restent actives pour changer */
  document.querySelectorAll('.option-btn').forEach((b,j)=>{
    b.classList.remove('selected','kb-focus');
    if(j===i)b.classList.add('selected');
  });
  focusedOption=i;
  const nb=document.getElementById('btn-next');
  nb.textContent='Confirmer →';nb.classList.add('show');
}

function lockAns(){
  if(answered)return;answered=true;
  const q=Q[order[current]];
  const chosen=pendingAns; /* -1 = timeout sans sélection */
  document.querySelectorAll('.option-btn').forEach((b,i)=>{
    b.classList.remove('kb-focus','selected');
    b.disabled=true;
    if(i===q.a&&settings.trainingMode)b.classList.add('correct');
    else if(i===chosen)b.classList.add(settings.trainingMode?'wrong':'selected');
    else b.classList.add('faded');
  });
  if(chosen===q.a){score++;document.getElementById('score-live').textContent=score;}
  results.push({idx:order[current],chosen,correct:q.a});
  const nb=document.getElementById('btn-next');
  const lastQ=current>=order.length-1;
  if(settings.trainingMode){
    document.getElementById('exp-text').textContent=q.e;
    document.getElementById('exp-box').style.display='block';
    nb.textContent=lastQ?'Voir mes résultats →':'Question suivante →';
  }else{
    nb.textContent=lastQ?'Voir mes résultats →':'Suivant →';
  }
  nb.classList.add('show');
}

document.getElementById('btn-next').addEventListener('click',()=>{
  if(!answered){
    if(pendingAns===-1)return; /* rien sélectionné, ignorer */
    lockAns();
    if(settings.trainingMode)return; /* rester pour lire l'explication */
  }
  current++;
  if(current>=order.length){clearInterval(totalTimer);showScore();}
  else{
    const b=document.getElementById('q-body');b.classList.add('slide-out');
    setTimeout(()=>{b.classList.remove('slide-out');renderQ();},280);
  }
});

function showScore(){
  document.getElementById('quiz-screen').style.display='none';
  document.getElementById('score-screen').style.display='block';
  const total=order.length,pct=Math.round(score/total*100);
  const mins=Math.floor(totalTime/60),secs=totalTime%60;
  const cs={};
  results.forEach(r=>{const q=Q[r.idx];if(!cs[q.c])cs[q.c]={t:0,ok:0};cs[q.c].t++;if(r.chosen===r.correct)cs[q.c].ok++;});
  saveResult(pct,score,total,`${mins}m ${secs}s`,cs);
  document.getElementById('s-pct').textContent=pct+'%';
  document.getElementById('s-fraction').textContent=`${score} / ${total}`;
  document.getElementById('s-correct').textContent=score;
  document.getElementById('s-wrong').textContent=total-score;
  document.getElementById('s-time').textContent=`${mins}m ${secs}s`;
  const arc=document.getElementById('score-arc'),C=439.8;
  arc.style.stroke=pct>=75?'var(--green)':pct>=50?'var(--gold)':'var(--red)';
  setTimeout(()=>{arc.style.strokeDashoffset=C*(1-pct/100);},200);
  let t,s;
  if(pct>=90){t="Excellent ! 🎉";s="Un résultat remarquable. Vous êtes prêt(e) pour l'examen officiel !";}
  else if(pct>=75){t="Très bien !";s="Quelques points à consolider, mais vous avez de très solides bases.";}
  else if(pct>=60){t="Assez bien";s="Des lacunes à combler. Parcourez les leçons pour cibler vos points faibles.";}
  else{t="À retravailler 💪";s="Ne vous découragez pas ! Les leçons sont là pour vous aider.";}
  document.getElementById('s-title').textContent=t;document.getElementById('s-sub').textContent=s;
  const cr=document.getElementById('cat-rows');cr.innerHTML='';
  Object.entries(cs).forEach(([c,s])=>{
    const pc=Math.round(s.ok/s.t*100);
    const col=pc>=75?'var(--green)':pc>=50?'var(--gold)':'var(--red)';
    cr.innerHTML+=`<div class="cat-row"><div class="cat-name">${CI[c]||''} ${c}</div><div class="cat-bar-bg"><div class="cat-bar" style="width:0%;background:${col}" data-w="${pc}"></div></div><div class="cat-score">${s.ok}/${s.t}</div></div>`;
  });
  setTimeout(()=>{document.querySelectorAll('.cat-bar').forEach(b=>{b.style.width=b.dataset.w+'%';});},300);
  const rl=document.getElementById('review-list');rl.innerHTML='';
  results.forEach(r=>{
    if(r.chosen===r.correct)return;
    const q=Q[r.idx];
    rl.innerHTML+=`<div class="review-item wrong"><div class="review-item-q">${q.q}</div><div class="review-item-ans">${r.chosen>=0?`<span class="wrong-ans">✗ Votre réponse : ${q.o[r.chosen]}</span><br>`:'<span class="wrong-ans">✗ Temps écoulé</span><br>'}<span class="correct-ans">✓ Bonne réponse : ${q.o[r.correct]}</span></div><div class="review-item-exp">${q.e}</div></div>`;
  });
  document.getElementById('review-toggle').classList.remove('open');rl.classList.remove('open');
  const wc=results.filter(r=>r.chosen!==r.correct).length;
  const btn=document.getElementById('btn-wrong-only');
  if(wc===0)btn.style.display='none';
  else{btn.style.display='';btn.textContent=`⚡ Réviser ${wc} erreur${wc>1?'s':''}`;}
}

document.getElementById('review-toggle').addEventListener('click',function(){
  this.classList.toggle('open');document.getElementById('review-list').classList.toggle('open');
});
/* ════ KEYBOARD NAVIGATION ════ */
document.addEventListener('keydown',e=>{
  const quizVisible=document.getElementById('quiz-screen').style.display!=='none';
  if(!quizVisible)return;
  if(!answered){
    if(e.key==='ArrowDown'){
      e.preventDefault();
      focusedOption=(focusedOption+1)%4;updateOptionFocus();
    }else if(e.key==='ArrowUp'){
      e.preventDefault();
      focusedOption=(focusedOption+3)%4;updateOptionFocus();
    }else if(e.key==='Enter'||e.key===' '){
      e.preventDefault();
      /* Si une réponse est en attente : confirmer. Sinon : sélectionner l'option focalisée */
      if(pendingAns!==-1){
        document.getElementById('btn-next').click();
      }else{
        const btns=document.querySelectorAll('.option-btn');
        if(btns[focusedOption]&&!btns[focusedOption].disabled)btns[focusedOption].click();
      }
    }else{
      const keyMap={a:0,b:1,c:2,d:3};
      const k=e.key.toLowerCase();
      if(k in keyMap){
        focusedOption=keyMap[k];updateOptionFocus();
        const btns=document.querySelectorAll('.option-btn');
        if(btns[focusedOption])btns[focusedOption].click();
      }
    }
  }else{
    if(e.key==='Enter'||e.key===' '){
      e.preventDefault();
      const nb=document.getElementById('btn-next');
      if(nb.classList.contains('show'))nb.click();
    }
  }
});

document.getElementById('btn-start').addEventListener('click',startQuiz);
document.getElementById('btn-restart').addEventListener('click',startQuiz);
// Init
loadSettings();
showLastResult();
initOnlineTracker();

document.getElementById('btn-wrong-only').addEventListener('click',()=>{
  const wi=results.filter(r=>r.chosen!==r.correct).map(r=>r.idx);
  order=shuffle(wi);current=0;score=0;answered=false;results=[];totalTime=0;
  document.getElementById('score-screen').style.display='none';
  document.getElementById('quiz-screen').style.display='block';
  document.getElementById('score-live').textContent='0';
  renderQ();clearInterval(totalTimer);totalTimer=setInterval(()=>totalTime++,1000);
});

/* ════ ANIMATION DE FOND ════ */
(function(){
  const canvas = document.getElementById('bg-canvas');
  const ctx    = canvas.getContext('2d');

  const COLORS = [
    'rgba(26,75,219,',    // bleu
    'rgba(59,110,255,',   // bleu clair
    'rgba(232,184,75,',   // or
    'rgba(245,243,238,',  // blanc
  ];

  let W, H, particles = [], raf;
  const COUNT = 55;

  function rand(min, max){ return Math.random()*(max-min)+min; }

  function makeParticle(){
    const color = COLORS[Math.floor(Math.random()*COLORS.length)];
    return {
      x:    rand(0, W),
      y:    rand(0, H),
      r:    rand(1, 3.5),
      speed:rand(0.15, 0.55),
      drift:rand(-0.18, 0.18),
      alpha:rand(0.08, 0.45),
      fade: rand(0.001, 0.003),
      dir:  1,
      color
    };
  }

  function resize(){
    W = canvas.width  = window.innerWidth;
    H = canvas.height = window.innerHeight;
  }

  function draw(){
    ctx.clearRect(0, 0, W, H);
    for(const p of particles){
      /* montée + dérive douce */
      p.y -= p.speed;
      p.x += p.drift;

      /* oscillation d'opacité */
      p.alpha += p.fade * p.dir;
      if(p.alpha >= 0.45 || p.alpha <= 0.06) p.dir *= -1;

      /* reboucle en haut */
      if(p.y < -6){ p.y = H + 6; p.x = rand(0, W); }
      if(p.x < -10) p.x = W + 10;
      if(p.x > W + 10) p.x = -10;

      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI*2);
      ctx.fillStyle = p.color + p.alpha + ')';
      ctx.fill();
    }
    raf = requestAnimationFrame(draw);
  }

  function start(){
    resize();
    particles = Array.from({length: COUNT}, makeParticle);
    canvas.classList.add('visible');
    draw();
  }

  function stop(){
    canvas.classList.remove('visible');
    cancelAnimationFrame(raf);
  }

  window.addEventListener('resize', resize);

  /* Démarrage initial si on est sur home */
  const homeEl = document.getElementById('home-screen');
  const obs = new MutationObserver(() => {
    const visible = homeEl.style.display !== 'none';
    visible ? start() : stop();
  });
  obs.observe(homeEl, {attributes:true, attributeFilter:['style']});

  /* Premier chargement — home visible par défaut */
  start();
})();

/* ════ TRACKER UTILISATEURS EN LIGNE ════ */
function initOnlineTracker(){
  /* Identifiant de session unique par onglet/visiteur */
  let sid=sessionStorage.getItem('_tracker_id');
  if(!sid){
    sid=Math.random().toString(36).slice(2)+Date.now().toString(36);
    sessionStorage.setItem('_tracker_id',sid);
  }

  const bar  = document.getElementById('online-bar');
  const dot  = document.getElementById('online-dot');
  const txt  = document.getElementById('online-text');

  function setOffline(){
    bar.classList.add('offline');
    txt.textContent='Hors ligne';
  }

  async function ping(){
    try{
      const res=await fetch('/api/ping',{
        method:'POST',
        headers:{'Content-Type':'application/json'},
        body:JSON.stringify({id:sid})
      });
      if(!res.ok){setOffline();return;}
      const {users}=await res.json();
      bar.classList.remove('offline');
      if(users<=1){
        txt.textContent='Vous êtes seul en ligne';
      }else{
        txt.textContent=users+' utilisateur'+(users>1?'s':'')+' en ligne';
      }
    }catch{
      setOffline();
    }
  }

  ping();
  setInterval(ping,20000);
}
