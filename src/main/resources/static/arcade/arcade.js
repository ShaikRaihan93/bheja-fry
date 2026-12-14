import {GAMES,seeded,question,scoreAnswer,localDate,streak} from './engine.mjs';
const root=document.querySelector('#arcade'),dialog=document.querySelector('#game-dialog');
const KEY='bf_arcade_v1';
let data={plays:[],xp:0,sound:false,dailyBonuses:[]};
try{const saved=JSON.parse(localStorage.getItem(KEY));if(saved&&Array.isArray(saved.plays))data={...data,...saved};}catch{}
let page='home',filter='All games',session=null,delay=null,interval=null,audio=null,difficulty=1;
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const today=()=>localDate();
const todayPlays=()=>data.plays.filter(p=>p.date===today());
const best=id=>Math.max(0,...data.plays.filter(p=>p.id===id).map(p=>p.score));
const goals=()=>{const p=todayPlays();return [p.length>=3,p.some(x=>x.accuracy>=80),new Set(p.map(x=>x.category)).size>=2];};
const level=()=>Math.floor(data.xp/500)+1;
function save(){try{localStorage.setItem(KEY,JSON.stringify(data));}catch{announce('Storage is unavailable. Progress will last for this visit.');}}
function announce(s){document.querySelector('#announcement').textContent=s;}
function sound(good=true){if(!data.sound)return;try{audio ||=new(window.AudioContext||window.webkitAudioContext)();audio.resume();const o=audio.createOscillator(),g=audio.createGain();o.connect(g);g.connect(audio.destination);o.type='sine';o.frequency.setValueAtTime(good?660:180,audio.currentTime);o.frequency.exponentialRampToValueAtTime(good?990:110,audio.currentTime+.12);g.gain.setValueAtTime(.08,audio.currentTime);g.gain.exponentialRampToValueAtTime(.001,audio.currentTime+.18);o.start();o.stop(audio.currentTime+.2);}catch{}}
const brand=()=>'<div class="brand-mark" aria-hidden="true">✳</div><span>Bheja <em>Fry.</em></span>';
const navItems=[['home','⌂','Playground'],['games','▦','All games'],['progress','▥','My progress'],['badges','♧','Achievements']];
function nav(mobile=false){return navItems.map(([id,ico,label])=>`<button class="${mobile?'':'nav-btn '}${page===id?'active':''}" data-page="${id}" ${page===id?'aria-current="page"':''}><span aria-hidden="true">${ico}</span>${mobile?({home:'Home',games:'Games',progress:'Progress',badges:'Badges'}[id]):label}</button>`).join('');}
function render(){
 root.innerHTML=`<div class="layout"><aside class="sidebar"><a class="brand" href="/arcade.html">${brand()}</a><div><p class="eyebrow">Your brain club</p><nav class="side-nav" aria-label="Main navigation">${nav()}</nav></div><div class="side-note"><span aria-hidden="true">✧</span><br><b>Little wins. Big energy.</b><p>A few playful minutes. A little more you.</p></div><button class="nav-btn" data-account><span aria-hidden="true">☺</span>My Bheja Fry account</button><div class="side-foot">THODA BHEJA LAGAO.</div></aside><div class="workspace"><header class="topbar"><div class="top-label">Your space to <strong>play, pause & grow.</strong></div><a class="brand mobile-brand" href="/arcade.html">${brand()}</a><div class="top-actions"><div class="pill" title="Consecutive days played">🔥 <b>${streak(data.plays.map(p=>p.date))}</b> <span>day streak</span></div><button class="icon-button" id="sound" aria-label="${data.sound?'Mute':'Enable'} game sounds" aria-pressed="${data.sound}">${data.sound?'♫':'♪'}</button><button class="avatar" data-account aria-label="Open Bheja Fry account">B</button></div></header><main class="content">${page==='progress'?progressView():page==='badges'?badgesView():homeView()}</main></div><nav class="mobile-nav" aria-label="Mobile navigation">${nav(true)}</nav></div>`;
 root.querySelectorAll('[data-page]').forEach(b=>b.onclick=()=>{page=b.dataset.page;filter='All games';render();window.scrollTo({top:0,behavior:'instant'});});
 root.querySelectorAll('[data-account]').forEach(b=>b.onclick=account);
 root.querySelector('#sound').onclick=()=>{data.sound=!data.sound;save();render();sound();};
 root.querySelectorAll('[data-game]').forEach(b=>b.onclick=()=>openGame(b.dataset.game,b.dataset.daily==='true'));
 root.querySelectorAll('[data-filter]').forEach(b=>b.onclick=()=>{filter=b.dataset.filter;render();});
 root.querySelectorAll('[data-daily]').forEach(b=>{if(!b.dataset.game)b.onclick=startDaily;});
 root.querySelectorAll('[data-browse]').forEach(b=>b.onclick=()=>{page='games';render();});
}
function account(){if(window.BhejaArcade){window.BhejaArcade.account();return;}location.href='/index.html#/login';}
function art(g){if(g.id==='memory')return `<div class="mini-grid">${'<i></i>'.repeat(9)}</div>`;const arts={color:'<span style="color:#382452">C<span style="color:#f8ffe7">O</span>L<span style="color:#5e438b">O</span>R</span>',math:'7 <span style="color:#fff0cf">×</span> 8',odd:'◉ ◎ ◉',rule:'<span style="color:#edffe0">⌘</span> ⇄',sequence:'2 · 4 · <span style="color:#fffbe7">?</span>'};return `<div class="art-object">${arts[g.id]}</div>`;}
function card(g){return `<button class="game-card ${g.color}" data-game="${g.id}" aria-label="Play ${g.name}, ${g.category}"><div class="game-art" aria-hidden="true">${art(g)}</div><div class="game-body"><span class="category">${g.category}</span><h3>${g.name}</h3><p>${g.tag}</p><div class="game-meta"><span>${best(g.id)?`Best ${best(g.id).toLocaleString()}`:'8 rounds · Quick play'}</span><span class="play-small" aria-hidden="true">▶</span></div></div></button>`;}
function homeView(){const all=page==='games';const filtered=GAMES.filter(g=>filter==='All games'||g.category===filter);return `<div class="intro"><div><div class="eyebrow">${all?'Find your next favorite':'A little play goes a long way'}</div><h1>${all?'Meet your mental playground.':'Good to see you, bright mind. ✧'}</h1><p>${all?'Six ways to switch on. Pick what feels good today.':'Big brain energy starts with one small challenge.'}</p></div><span class="date-label">${new Date().toLocaleDateString('en',{weekday:'long',day:'numeric',month:'short'})}</span></div><div class="dashboard"><div>${!all?`<section class="hero"><div class="hero-copy"><div class="eyebrow">The daily brain break</div><h2>Less scrolling.<br>More sparkling.</h2><p>Your next small win is just a few taps away. Ready to surprise yourself?</p><button class="primary" data-daily><span aria-hidden="true">▶</span> Play today's challenge</button></div><div class="hero-art" aria-hidden="true"><div class="orbit"></div><div class="brain-tile">✳</div><span class="spark s1">✧</span><span class="spark s2">✦</span><span class="spark s3">✳</span></div></section>`:''}<div class="section-head"><div><h2>${all?'All games':'Pick your brain teaser'}</h2><p>Short rounds. Fresh challenges. Your kind of fun.</p></div>${!all?'<button class="small-link" data-browse>View all games</button>':''}</div><div class="filters" aria-label="Filter games">${['All games','Focus','Memory','Math','Flexibility','Logic'].map(c=>`<button class="filter ${filter===c?'active':''}" data-filter="${c}" aria-pressed="${filter===c}">${c}</button>`).join('')}</div><div class="game-grid">${filtered.map(card).join('')}</div></div><aside class="rail">${dailyPanel()}<section class="panel"><div class="eyebrow">Your momentum</div><div class="stat-row"><span>Explorer level</span><b>${level()}</b></div><div class="meter" role="progressbar" aria-valuenow="${data.xp%500}" aria-valuemin="0" aria-valuemax="500" aria-label="XP to next level"><div style="width:${data.xp%500/5}%"></div></div><p>${data.xp%500} / 500 XP to level ${level()+1}</p><div class="week">${weekView()}</div></section><section class="panel note-panel"><div class="eyebrow">✧ A friendly reminder</div><h3 style="margin-top:12px">Play for the feeling.</h3><p>Your best is personal. Take a break whenever you need one; the playground will be here.</p></section></aside></div>${footer()}`;}
function dailyPanel(){const g=goals(),done=g.filter(Boolean).length;return `<section class="panel"><div class="daily-heading"><h3>Your daily spark</h3><span aria-hidden="true">✦</span></div><p>Three little goals. One good feeling.</p><div class="daily-progress" style="--progress:${done/3*360}deg" aria-label="${done} of 3 daily goals completed"><div><strong>${done}<span style="font-size:22px;color:var(--muted)">/3</span></strong><small>goals complete</small></div></div>${['Finish 3 games','Hit 80% accuracy','Explore 2 categories'].map((t,i)=>`<div class="task ${g[i]?'done':''}"><span>${t}</span><span>${g[i]?'✓':i===0?Math.min(3,todayPlays().length)+'/3':'○'}</span></div>`).join('')}<button class="primary light full" data-daily>${done===3?'Play a bonus round':'Find my next challenge'}</button><div class="reward">✧ ${data.dailyBonuses.includes(today())?'Daily bonus collected':'Complete all goals for +150 XP'}</div></section>`;}
function weekView(){const dates=new Set(data.plays.map(p=>p.date));return Array.from({length:7},(_,i)=>{const d=new Date();d.setDate(d.getDate()-6+i);const done=dates.has(localDate(d));return `<div class="day ${done?'played':''}"><i>${done?'✓':d.getDate()}</i>${d.toLocaleDateString('en',{weekday:'narrow'})}</div>`;}).join('');}
function footer(){return `<footer class="footer"><span>Made for curious minds. Built for little breaks.</span><span>Guest progress stays on this device · Practice, not a medical treatment.</span></footer>`;}
function progressView(){const count=data.plays.length,accuracy=count?Math.round(data.plays.reduce((a,p)=>a+p.accuracy,0)/count):0;return `<div class="intro"><div><div class="eyebrow">Every little win counts</div><h1>Look at you grow.</h1><p>Your guest arcade stats, saved on this device.</p></div></div><div class="progress-cards"><div class="panel"><p>Games played</p><b>${count}</b></div><div class="panel"><p>Average accuracy</p><b>${accuracy}%</b></div><div class="panel"><p>Total XP</p><b>${data.xp}</b></div></div><div class="section-head"><h2>Your personal bests</h2></div><div class="best-list">${GAMES.map(g=>`<div class="best-row ${g.color}"><span class="game-symbol" aria-hidden="true">${g.icon}</span><strong>${g.name}</strong><b>${best(g.id)||'—'}</b><button class="secondary" data-game="${g.id}">Play</button></div>`).join('')}</div><div class="section-head"><h2>Recent sessions</h2></div>${count?`<div class="best-list">${data.plays.slice(-8).reverse().map(p=>`<div class="best-row"><strong>${GAMES.find(g=>g.id===p.id)?.name||'Game'}<br><small style="font-weight:400;color:var(--muted)">${p.date}</small></strong><span>${p.accuracy}% accuracy</span><b>${p.score}</b></div>`).join('')}</div>`:'<div class="panel"><p>Your first round starts your story. Pick a game and give it a go.</p><button class="primary light" data-browse>Explore games</button></div>'}${footer()}`;}
function badges(){return [
 ['✧','First spark','Finish your first game.',data.plays.length>=1],
 ['◎','Perfect rhythm','Finish a round with 100% accuracy.',data.plays.some(p=>p.accuracy===100)],
 ['▦','Curious mind','Try all six arcade games.',new Set(data.plays.map(p=>p.id)).size===6],
 ['♧','On a roll','Play on three consecutive days.',streak(data.plays.map(p=>p.date))>=3||data.plays.some(p=>streak(data.plays.map(x=>x.date),p.date)>=3)],
 ['✳','Daily glow','Complete all three daily goals.',data.dailyBonuses.length>0],
 ['♛','Brain explorer','Reach explorer level five.',level()>=5]
 ];}
function badgesView(){return `<div class="intro"><div><div class="eyebrow">A shelf for your small wins</div><h1>Good things add up.</h1><p>${badges().filter(b=>b[3]).length} of 6 achievements unlocked. Play at your pace.</p></div></div><div class="badge-grid">${badges().map(([ico,title,desc,earned])=>`<div class="badge-card ${earned?'earned':''}"><span class="medal" aria-hidden="true">${ico}</span><h3>${title}</h3><p>${desc}</p><span class="category" style="color:${earned?'var(--lime)':'var(--muted)'}">${earned?'Unlocked':'Keep exploring'}</span></div>`).join('')}</div>${footer()}`;}
function startDaily(){const played=new Set(todayPlays().map(p=>p.id));const n=Number(today().replaceAll('-',''));const ordered=GAMES.map((_,i)=>GAMES[(n+i)%GAMES.length]);openGame((ordered.find(g=>!played.has(g.id))||ordered[0]).id,true);}
function stopTimers(){clearTimeout(delay);clearInterval(interval);delay=null;interval=null;}
function titleBar(g){return `<div class="dialog-top"><h2 id="game-title">${g.name}</h2><button class="icon-button" id="close-game" aria-label="Close game">×</button></div>`;}
function openGame(id,daily=false){stopTimers();const game=GAMES.find(g=>g.id===id);session={game,daily,difficulty:daily?1:difficulty,round:0,score:0,correct:0,combo:0,bestCombo:0,locked:true,status:'intro'};dialog.innerHTML=titleBar(game)+`<div class="dialog-content ${game.color}"><div class="big-icon" aria-hidden="true">${game.icon}</div><div class="eyebrow">${daily?'Daily challenge · Same puzzles today':game.category+' · Quick play'}</div><h3>${game.tag}</h3><p>${game.description}</p><div class="how"><span>8 rounds</span><span>No time pressure</span><span>Build your combo</span></div>${daily?'<p>Daily challenges use the Flow difficulty.</p>':`<div class="difficulty" aria-label="Difficulty">${['Chill','Flow','Spicy'].map((s,i)=>`<button data-difficulty="${i}" class="${difficulty===i?'selected':''}" aria-pressed="${difficulty===i}">${s}</button>`).join('')}</div>`}<button class="primary light full" id="begin">Let's play</button><p style="font-size:12px">Use the buttons or number keys. Escape to leave.</p></div>`;
 dialog.querySelector('#close-game').onclick=closeGame;
 dialog.querySelectorAll('[data-difficulty]').forEach(b=>b.onclick=()=>{difficulty=Number(b.dataset.difficulty);session.difficulty=difficulty;dialog.querySelectorAll('[data-difficulty]').forEach(x=>{const on=x===b;x.classList.toggle('selected',on);x.setAttribute('aria-pressed',on);});});
 dialog.querySelector('#begin').onclick=()=>{session.rng=daily?seeded(`${today()}:${id}`):Math.random;session.status='playing';session.started=performance.now();nextQuestion();};
 if(!dialog.open)dialog.showModal();
}
function closeGame(){stopTimers();session=null;dialog.close();render();}
dialog.addEventListener('cancel',e=>{e.preventDefault();closeGame();});
function nextQuestion(repeat=false){
 stopTimers();if(!session)return;if(session.round>=8){finish();return;}
 const s=session;s.locked=false;s.q=repeat?s.q:question(s.game.id,s.round,s.difficulty,s.rng);s.selected=[];s.revealing=s.game.id==='memory';s.status='playing';
 const q=s.q;
 dialog.innerHTML=titleBar(s.game)+`<div class="dialog-content"><div class="game-status"><span>Round <b>${s.round+1}</b> / 8</span><span><b>${s.score}</b> pts · ${s.combo}× combo</span></div><div class="meter"><div style="width:${s.round/8*100}%"></div></div><div class="prompt" id="prompt">${q.prompt}</div>${s.game.id==='memory'?`<div class="tile-board" style="grid-template-columns:repeat(${q.size},1fr)">${Array.from({length:q.size*q.size},(_,i)=>`<button data-answer="${i}" class="${q.targets.includes(i)?'glow':''}" aria-label="Tile ${i+1}" disabled></button>`).join('')}</div>`:s.game.id==='odd'?`<div class="tile-board" style="grid-template-columns:repeat(${q.size},1fr)">${q.options.map((x,i)=>`<button data-answer="${i}" aria-label="Symbol ${i+1}">${x}</button>`).join('')}</div>`:`<div class="question ${s.game.id==='sequence'?'sequence':''}" ${q.ink?`style="color:${q.ink}"`:''}>${q.word}</div><div class="answers">${q.options.map((x,i)=>`<button class="answer" data-answer="${i}"><small aria-hidden="true">${i+1}</small>${x}</button>`).join('')}</div>`}<div class="feedback" id="feedback" role="status" aria-live="polite"></div><button class="small-link" id="pause">Pause for a breather</button></div>`;
 dialog.querySelector('#close-game').onclick=closeGame;
 dialog.querySelectorAll('[data-answer]').forEach(b=>b.onclick=()=>answer(Number(b.dataset.answer)));
 dialog.querySelector('#pause').onclick=pause;
 if(s.revealing){s.locked=true;delay=setTimeout(()=>{if(session!==s)return;s.revealing=false;s.locked=false;dialog.querySelectorAll('[data-answer]').forEach(b=>{b.classList.remove('glow');b.disabled=false;});dialog.querySelector('#prompt').textContent=`Tap the ${q.targets.length} tiles you remember`;announce('Tiles hidden. Recall the glowing tiles.');},q.preview);}
}
function answer(index){
 const s=session;if(!s||s.locked||s.status!=='playing')return;
 const q=s.q;let good=false;
 if(s.game.id==='memory'){
  if(s.selected.includes(index))return;
  s.selected.push(index);good=q.targets.includes(index);
  const b=dialog.querySelector(`[data-answer="${index}"]`);b.classList.add(good?'correct':'wrong');b.disabled=true;
  if(good&&s.selected.length<q.targets.length){sound(true);return;}
  if(!good)q.targets.forEach(i=>dialog.querySelector(`[data-answer="${i}"]`).classList.add('glow'));
 }else{
  good=index===q.answer;
  dialog.querySelector(`[data-answer="${index}"]`).classList.add(good?'correct':'wrong');
  if(!good)dialog.querySelector(`[data-answer="${q.answer}"]`).classList.add('correct');
 }
 s.locked=true;dialog.querySelectorAll('[data-answer]').forEach(b=>b.disabled=true);
 if(good){s.combo++;s.correct++;const points=scoreAnswer(s.combo,s.difficulty);s.score+=points;s.bestCombo=Math.max(s.bestCombo,s.combo);dialog.querySelector('#feedback').textContent=`${s.combo>=3?'On fire!':'Nice one!'} +${points} points`;}
 else{s.combo=0;dialog.querySelector('#feedback').textContent='That’s okay. Take a breath, try the next one.';}
 dialog.querySelector('.game-status').innerHTML=`<span>Round <b>${s.round+1}</b> / 8</span><span><b>${s.score}</b> pts · ${s.combo}× combo</span>`;
 sound(good);s.round++;delay=setTimeout(nextQuestion,good?650:1300);
}
function pause(){if(!session||session.status!=='playing')return;const repeat=!session.locked||session.revealing;stopTimers();session.status='paused';dialog.querySelector('.dialog-content').innerHTML='<div class="big-icon" style="color:var(--lime);background:#303c22">☕</div><h3>Room to breathe.</h3><p>Stretch your hands. Look away for a moment.<br>Your next round can wait.</p><button class="primary light full" id="resume">Ready when you are</button>';dialog.querySelector('#resume').onclick=()=>nextQuestion(repeat);}
document.addEventListener('visibilitychange',()=>{if(document.hidden&&session?.status==='playing')pause();});
document.addEventListener('keydown',e=>{if(!dialog.open||e.repeat||session?.status!=='playing'||e.ctrlKey||e.metaKey||e.altKey)return;const n=Number(e.key);if(n>=1&&n<=9){const b=dialog.querySelector(`[data-answer="${n-1}"]`);if(b&&!b.disabled){e.preventDefault();b.click();}}});
function finish(){
 const s=session;if(!s)return;s.status='finished';stopTimers();
 const accuracy=Math.round(s.correct/8*100),previous=best(s.game.id),xp=Math.round(s.score/10)+25;
 const previousBadges=badges().filter(b=>b[3]).length;
 data.plays.push({id:s.game.id,category:s.game.category,date:today(),score:s.score,accuracy,difficulty:s.difficulty});data.xp+=xp;
 let bonus=0;if(goals().every(Boolean)&&!data.dailyBonuses.includes(today())){bonus=150;data.xp+=bonus;data.dailyBonuses.push(today());}save();
 const newBadges=badges().filter(b=>b[3]).length-previousBadges;
 dialog.innerHTML=titleBar(s.game)+`<div class="dialog-content celebrate"><div class="eyebrow">${s.score>previous?'✧ New personal best':'✧ A little brighter than before'}</div><h3>${accuracy===100?'A perfect little spark.':accuracy>=75?'Look at that brain go.':'Curiosity looks good on you.'}</h3><div class="result-score">${s.score.toLocaleString()}</div><p>points of pure you.</p><div class="result-stats"><div><b>${accuracy}%</b><small>Accuracy</small></div><div><b>${s.bestCombo}×</b><small>Best combo</small></div><div><b>+${xp+bonus}</b><small>XP earned</small></div></div>${bonus?'<p style="color:var(--lime)">Daily goals complete! +150 bonus XP collected.</p>':''}${newBadges?`<p style="color:var(--purple)">${newBadges} new achievement${newBadges>1?'s':''} unlocked!</p>`:''}<div class="result-actions"><button class="primary light" id="again">Play again</button><button class="secondary" id="next-game">Try another game</button><button class="secondary" id="done">All done for now</button></div><p style="font-size:12px">A good round is a great place to take a break.</p></div>`;
 dialog.querySelector('#close-game').onclick=closeGame;dialog.querySelector('#done').onclick=closeGame;
 dialog.querySelector('#again').onclick=()=>openGame(s.game.id,s.daily);
 dialog.querySelector('#next-game').onclick=()=>openGame(GAMES[(GAMES.findIndex(g=>g.id===s.game.id)+1)%GAMES.length].id);
 render();announce(`Round complete. ${s.score} points. ${accuracy} percent accuracy.`);
}
window.addEventListener('pageshow',()=>{if(!dialog.open)render();});
render();
