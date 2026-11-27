import { el, sfx, flash, floatText, byLevel } from '../js/game-kit.js';

// Fixed, mid-luminance ink colours: readable on both the light (#FFF) and dark (#1E1B2E) surfaces.
const INKS = [
  { id: 'red', name: 'RED', hex: '#E5383B' },
  { id: 'blue', name: 'BLUE', hex: '#3B82F6' },
  { id: 'green', name: 'GREEN', hex: '#16A34A' },
  { id: 'orange', name: 'ORANGE', hex: '#F97316' },
  { id: 'purple', name: 'PURPLE', hex: '#A855F7' },
  { id: 'pink', name: 'PINK', hex: '#EC4899' },
  { id: 'grey', name: 'GREY', hex: '#8B8BA0' },
];

/** Pausable scheduler driven by rAF: jobs don't advance while the host is paused. */
function makeClock(ctx) {
  let t = 0, last = performance.now(), raf = 0, dead = false;
  const jobs = [];
  const loop = (now) => {
    if (dead) return;
    const dt = Math.min(1000, now - last); last = now;
    if (!ctx.isPaused()) {
      t += dt;
      for (let i = 0; i < jobs.length; i++) if (jobs[i].at <= t) { const j = jobs.splice(i, 1)[0]; i--; j.fn(); }
    }
    raf = requestAnimationFrame(loop);
  };
  raf = requestAnimationFrame(loop);
  return {
    now: () => t,
    after(ms, fn) { const j = { at: t + ms, fn }; jobs.push(j); return j; },
    destroy() { dead = true; cancelAnimationFrame(raf); jobs.length = 0; },
  };
}

const CSS = `
.sr { flex: 1; min-height: 0; display: flex; flex-direction: column; gap: 12px; }
.sr-top { display: flex; justify-content: space-between; align-items: center; gap: 8px; min-height: 34px; }
.sr-rule { display: inline-flex; align-items: center; gap: 6px; padding: 6px 12px; border-radius: 99px; font-size: 13px; font-weight: 700;
  background: var(--bf-surface); color: var(--bf-text-muted); box-shadow: var(--bf-shadow); transition: background .2s, color .2s; white-space: nowrap; }
.sr-rule b { color: var(--bf-text); letter-spacing: .04em; }
.sr.word-mode .sr-rule { background: var(--bf-accent); color: #fff; }
.sr.word-mode .sr-rule b { color: #fff; }
.sr-mult { font-family: var(--bf-font-display); font-weight: 800; font-size: 18px; color: var(--bf-text-muted); padding: 2px 10px; border-radius: 99px;
  font-variant-numeric: tabular-nums; transition: color .2s, background .2s; }
.sr-mult.hot { color: var(--bf-accent); background: var(--bf-accent-soft); }
.sr-mult.pop { animation: sr-pop .35s var(--bf-ease); }
.sr-card { flex: 1; min-height: 120px; display: grid; place-items: center; position: relative; overflow: hidden;
  border: 3px solid transparent; transition: border-color .2s; }
.sr.word-mode .sr-card { border-color: var(--bf-accent); border-style: dashed; }
.sr-word { font-family: var(--bf-font-display); font-weight: 800; font-size: clamp(44px, 15vw, 84px); letter-spacing: .03em; line-height: 1;
  text-shadow: 0 1px 0 rgba(0,0,0,.12); user-select: none; }
.sr-word.in { animation: sr-in .16s var(--bf-ease); }
.sr-word.hide { opacity: 0; }
.sr-banner { position: absolute; left: 0; right: 0; top: 50%; transform: translateY(-50%); z-index: 3; pointer-events: none;
  background: var(--bf-accent); color: #fff; text-align: center; padding: 18px 12px; font-family: var(--bf-font-display);
  font-weight: 800; font-size: clamp(22px, 7vw, 32px); line-height: 1.15; box-shadow: var(--bf-shadow-lg); animation: sr-banner 1.1s var(--bf-ease) forwards; }
.sr-banner small { display: block; font-family: var(--bf-font-body); font-weight: 600; font-size: 14px; opacity: .9; margin-top: 4px; }
.sr-btns { display: flex; flex-wrap: wrap; justify-content: center; gap: 10px; }
.sr-btns.c2 .sr-btn { flex: 0 0 calc((100% - 10px) / 2); }
.sr-btns.c3 .sr-btn { flex: 0 0 calc((100% - 20px) / 3); }
.sr-btn { position: relative; min-height: 60px; font-size: clamp(15px, 4.4vw, 19px); letter-spacing: .04em; padding: 8px 4px; color: var(--bf-text); }
.sr-btns.c3 .sr-btn { min-height: 56px; }
.sr-btn .k { position: absolute; top: 4px; left: 7px; font-size: 11px; font-weight: 600; color: var(--bf-text-muted); letter-spacing: 0; }
.sr-btns.shuffling .sr-btn { animation: sr-shuf .22s var(--bf-ease); }
@media (hover: none) { .sr-btn .k { display: none; } }
@keyframes sr-in { from { transform: scale(.82); opacity: 0; } to { transform: scale(1); opacity: 1; } }
@keyframes sr-pop { 0% { transform: scale(1); } 50% { transform: scale(1.3); } 100% { transform: scale(1); } }
@keyframes sr-shuf { from { opacity: .2; transform: scale(.92); } to { opacity: 1; transform: scale(1); } }
@keyframes sr-banner { 0% { opacity: 0; transform: translateY(-50%) scaleY(.2); } 15% { opacity: 1; transform: translateY(-50%) scaleY(1); }
  85% { opacity: 1; transform: translateY(-50%); } 100% { opacity: 0; transform: translateY(-50%); } }
`;

export default {
  id: 'stroop-rush',
  title: 'Stroop Rush',
  category: 'FOCUS',
  durationSec: 60,
  scoreScale: 2500,
  howTo: [
    'A colour word appears, printed in a different INK colour.',
    'Tap the button naming the INK colour, not the word (keys 1–7 work too).',
    'Streaks build a multiplier. When the banner says “Tap the WORD”, switch rules!',
  ],

  mount(root, ctx) {
    const L = ctx.level, rng = ctx.rng, clock = makeClock(ctx);
    const nColours = Math.min(INKS.length, 3 + Math.floor((L - 1) / 2));
    const active = INKS.slice(0, nColours);
    const congruentP = byLevel(L, 0.3, 0.08);
    const flipsOn = L >= 3;
    const shuffleEvery = L >= 7 ? 1 : L >= 4 ? 5 : 0;

    let score = 0, correct = 0, wrong = 0, streak = 0, bestStreak = 0, rtSum = 0;
    let mode = 'ink', trialNo = 0, nextFlipAt = rng.int(7, 11), flipLeft = 0;
    let order = active.slice();
    let cur = null, accepting = false, shownAt = 0, over = false, prev = null;

    root.append(el('style', {}, CSS));
    const ruleEl = el('div', { class: 'sr-rule' }, 'Tap the ', el('b', {}, 'INK'), ' colour');
    const multEl = el('div', { class: 'sr-mult' }, '×1');
    const wordEl = el('div', { class: 'sr-word hide' }, '');
    const card = el('div', { class: 'bf-card sr-card' }, wordEl);
    const btnWrap = el('div', { class: 'sr-btns ' + (nColours > 4 ? 'c3' : 'c2') });
    const wrap = el('div', { class: 'sr' }, el('div', { class: 'sr-top' }, ruleEl, multEl), card, btnWrap);
    root.append(wrap);

    let btns = [];
    function renderButtons(animate) {
      btnWrap.textContent = '';
      btns = order.map((c, i) => {
        const b = el('button', { class: 'bf-choice sr-btn', type: 'button', 'aria-label': c.name,
          onpointerdown: (e) => { e.preventDefault(); answer(c.id, b); } }, el('span', { class: 'k' }, i + 1), c.name);
        b.dataset.id = c.id;
        return b;
      });
      btnWrap.append(...btns);
      if (animate) { btnWrap.classList.remove('shuffling'); void btnWrap.offsetWidth; btnWrap.classList.add('shuffling'); }
    }
    renderButtons(false);

    const mult = () => Math.min(5, 1 + Math.floor(streak / 5));
    function updateHud() {
      ctx.hud.setScore(score);
      ctx.hud.setInfo(streak >= 2 ? `Streak ${streak}` : '');
      const m = mult();
      if (multEl.textContent !== '×' + m) { multEl.textContent = '×' + m; if (m > 1) { multEl.classList.remove('pop'); void multEl.offsetWidth; multEl.classList.add('pop'); } }
      multEl.classList.toggle('hot', m > 1);
    }

    function setMode(m) {
      mode = m;
      wrap.classList.toggle('word-mode', m === 'word');
      ruleEl.textContent = '';
      ruleEl.append('Tap the ', el('b', {}, m === 'word' ? 'WORD' : 'INK'), m === 'word' ? ' meaning' : ' colour');
    }

    function banner(text, sub, then) {
      accepting = false;
      wordEl.classList.add('hide');
      const b = el('div', { class: 'sr-banner' }, text, el('small', {}, sub));
      card.append(b);
      sfx.levelUp();
      clock.after(1100, () => { b.remove(); then(); });
    }

    function nextTrial() {
      if (over) return;
      trialNo++;
      // rule flips (blocks of 3–5 "word" trials)
      if (flipsOn) {
        if (mode === 'ink' && trialNo >= nextFlipAt) {
          setMode('word'); flipLeft = rng.int(3, 5);
          return banner('Rule flip! Tap the WORD', 'Ignore the ink colour', showTrial);
        }
        if (mode === 'word' && flipLeft <= 0) {
          setMode('ink'); nextFlipAt = trialNo + rng.int(7, 12);
          return banner('Back to INK colour', 'Ignore what the word says', showTrial);
        }
      }
      showTrial();
    }

    function showTrial() {
      if (over) return;
      if (shuffleEvery && trialNo > 1 && trialNo % shuffleEvery === 0) { order = rng.shuffle(order); renderButtons(true); }
      let ink, word, guard = 0;
      do {
        ink = rng.pick(active);
        const congruent = mode === 'ink' && rng.chance(congruentP);
        word = congruent ? ink : rng.pick(active.filter((c) => c.id !== ink.id));
      } while (prev && prev.ink === ink && prev.word === word && guard++ < 10);
      cur = { ink, word };
      prev = cur;
      wordEl.textContent = word.name;
      wordEl.style.color = ink.hex;
      wordEl.classList.remove('hide', 'in'); void wordEl.offsetWidth; wordEl.classList.add('in');
      shownAt = clock.now();
      accepting = true;
    }

    function answer(id, btn) {
      if (!accepting || over || ctx.isPaused()) return;
      accepting = false;
      const target = mode === 'ink' ? cur.ink.id : cur.word.id;
      const rt = clock.now() - shownAt;
      if (mode === 'word') flipLeft--;
      if (id === target) {
        const m = mult();
        const speed = Math.max(0, Math.min(10, 10 - (rt - 450) / 110));
        const pts = Math.round((10 + speed) * m);
        score += pts; correct++; streak++; bestStreak = Math.max(bestStreak, streak); rtSum += rt;
        sfx.correct(); flash(btn, 'good'); btn.classList.add('good');
        floatText(card, '+' + pts, { y: '18%' });
        updateHud();
        clock.after(170, () => { btn.classList.remove('good'); wordEl.classList.add('hide'); });
        clock.after(230, nextTrial);
      } else {
        wrong++; streak = 0;
        sfx.wrong(); flash(card, 'bad'); btn.classList.add('bad');
        const right = btns.find((b) => b.dataset.id === target);
        right && right.classList.add('good');
        updateHud();
        clock.after(520, () => { btn.classList.remove('bad'); right && right.classList.remove('good'); wordEl.classList.add('hide'); });
        clock.after(600, nextTrial);
      }
    }

    const onKey = (e) => {
      if (ctx.isPaused() || e.ctrlKey || e.metaKey || e.altKey) return;
      const n = Number(e.key);
      if (Number.isInteger(n) && n >= 1 && n <= btns.length) { e.preventDefault(); const b = btns[n - 1]; answer(b.dataset.id, b); }
    };
    window.addEventListener('keydown', onKey);

    updateHud();
    clock.after(250, nextTrial);
    ctx.startTimer(60, () => {
      over = true; accepting = false;
      const total = correct + wrong;
      ctx.finish({ score, accuracy: total ? correct / total : 0,
        stats: { correct, wrong, bestStreak, avgRtMs: correct ? Math.round(rtSum / correct) : 0, colours: nColours } });
    });

    return {
      destroy() { over = true; clock.destroy(); window.removeEventListener('keydown', onKey); },
    };
  },
};
