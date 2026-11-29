import { el, sfx, flash, floatText } from '../js/game-kit.js';
import SENTENCES from './data/fill-blank-sentences.js';

const STYLE = `
.fb { flex: 1; min-height: 0; display: flex; flex-direction: column; gap: 12px; }
.fb-top { display: flex; justify-content: center; gap: 6px; }
.fb-top i { width: 22px; height: 6px; border-radius: 99px; background: var(--bf-border); transition: background .25s; }
.fb-top i.good { background: var(--bf-success); } .fb-top i.bad { background: var(--bf-danger); } .fb-top i.cur { background: var(--bf-accent); }
.fb-card { background: var(--bf-surface); border-radius: var(--bf-radius-lg); box-shadow: var(--bf-shadow); padding: 20px 16px; text-align: center;
  border: 2px solid transparent; transition: border-color .2s; animation: fb-in .3s var(--bf-ease) both; }
.fb-card.good { border-color: var(--bf-success); } .fb-card.bad { border-color: var(--bf-danger); }
.fb-text { font-family: var(--bf-font-display); font-weight: 700; font-size: clamp(21px, 5.8vw, 28px); line-height: 1.3; }
.fb-blank { display: inline-block; min-width: 2.8em; border-bottom: 3px solid var(--bf-accent); color: var(--bf-accent); padding: 0 4px; line-height: 1.1;
  transition: color .2s, border-color .2s; }
.fb-blank.good { color: var(--bf-success); border-color: var(--bf-success); animation: fb-pop .3s var(--bf-ease); }
.fb-blank.bad { color: var(--bf-danger); border-color: var(--bf-danger); }
.fb-why { margin-top: 12px; font-size: 14px; line-height: 1.4; color: var(--bf-text-muted); animation: fb-in .25s var(--bf-ease) both; }
.fb-why b { color: var(--bf-text); }
.fb-opts { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
.fb-opts.one { grid-template-columns: 1fr; }
.fb-opts .bf-choice { font-size: clamp(16px, 4.6vw, 20px); min-height: 56px; line-height: 1.2; animation: fb-in .28s var(--bf-ease) both; overflow-wrap: anywhere; }
.fb-opts .bf-choice:nth-child(2) { animation-delay: .04s; } .fb-opts .bf-choice:nth-child(3) { animation-delay: .08s; } .fb-opts .bf-choice:nth-child(4) { animation-delay: .12s; }
.fb-opts .bf-choice.dim, .fb-opts .bf-choice[disabled] { animation: none; } .fb-opts .bf-choice.dim { opacity: .45; }
.fb-opts .bf-choice[disabled] { cursor: default; }
.fb-spacer { flex: 1; min-height: 0; }
.fb-next { align-self: center; min-width: 160px; padding: 10px 22px; font-size: 15px; animation: fb-in .25s var(--bf-ease) both; }
.fb-keys { text-align: center; font-size: 12px; color: var(--bf-text-muted); }
@media (hover: none) { .fb-keys { display: none; } }
@keyframes fb-in { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: none; } }
@keyframes fb-pop { 50% { transform: scale(1.15); } }
`;

const ROUNDS = 10;

export default {
  id: 'fill-the-blank',
  title: 'Fill the Blank',
  category: 'LANGUAGE',
  durationSec: 75,
  scoreScale: 1300,
  howTo: [
    'Read the sentence and choose the word that fits the blank.',
    'Watch for grammar traps: tenses, prepositions, their/there, affect/effect.',
    'Quick, correct answers score more. 10 sentences, 75 seconds.',
  ],
  mount(root, ctx) {
    const L = ctx.level, rng = ctx.rng;
    const all = SENTENCES.map(([t, a, w, why, d]) => ({ t, a, w, why, d }));
    const wD = L <= 2 ? [1, 0, 0] : L <= 3 ? [0.65, 0.35, 0] : L <= 5 ? [0.3, 0.6, 0.1] : L <= 7 ? [0.1, 0.55, 0.35] : [0.05, 0.4, 0.55];
    const used = new Set();
    const byText = new Map(all.map((s) => [s.t, s]));
    const reviewQ = (ctx.review || []).map((k) => byText.get(k)).filter(Boolean);
    const reviewLog = [];
    function pick() {
      // a due review sentence on rounds 2, 4, 6, 8
      if (reviewQ.length && round % 2 === 0) { const s = reviewQ.shift(); used.add(s); s.review = true; return s; }
      let r = rng(), d = 3;
      if ((r -= wD[0]) < 0) d = 1; else if ((r -= wD[1]) < 0) d = 2;
      let pool = all.filter((s) => s.d === d && !used.has(s));
      if (!pool.length) pool = all.filter((s) => !used.has(s));
      const s = rng.pick(pool); used.add(s); return s;
    }

    let round = 0, score = 0, right = 0, answered = 0, streak = 0, over = false, busy = false, startAt = 0, timer = null;
    let freezeUntil = 0, freezeFrom = 0, raf = 0, current = null;
    const timeouts = new Set();
    const later = (fn, ms) => { const t = setTimeout(() => { timeouts.delete(t); fn(); }, ms); timeouts.add(t); };

    const pips = el('div', { class: 'fb-top' }, Array.from({ length: ROUNDS }, () => el('i')));
    const stageEl = el('div', { class: 'fb', style: { flex: '1', minHeight: '0' } });
    const wrap = el('div', { class: 'fb' }, pips, stageEl);
    root.append(el('style', {}, STYLE), wrap);

    function nextRound() {
      if (over) return;
      freezeUntil = 0;
      if (round >= ROUNDS) return end(true);
      round++;
      ctx.hud.setInfo(`${round}/${ROUNDS}`);
      pips.children[round - 1].classList.add('cur');
      busy = false;
      const s = pick();
      const [pre, post] = s.t.split('___');
      const blank = el('span', { class: 'fb-blank' }, '   ');
      const card = el('div', { class: 'fb-card' }, s.review ? el('span', { class: 'bf-review-tag' }, '🔁 Review') : null,
        el('div', { class: 'fb-text' }, pre, blank, post));
      const opts = rng.shuffle([s.a, ...s.w]);
      const long = opts.some((o) => o.length > 12);
      const box = el('div', { class: 'fb-opts' + (long ? ' one' : '') });
      opts.forEach((o, i) => box.append(el('button', { class: 'bf-choice', type: 'button', dataset: { i: i + 1 },
        onclick: (e) => choose(e.currentTarget, o) }, o)));
      const keysHint = el('div', { class: 'fb-keys' }, 'Tip: press 1–4 on your keyboard');
      stageEl.replaceChildren(...[card, el('div', { class: 'fb-spacer' }), box, round === 1 ? keysHint : null].filter(Boolean));
      current = { s, card, blank, box, opts };
      startAt = performance.now();
    }

    function choose(btn, o) {
      if (busy || over || !current) return;
      busy = true; answered++;
      const { s, card, blank, box } = current;
      const ok = o === s.a;
      reviewLog.push({ k: s.t, ok });
      const secs = (performance.now() - startAt) / 1000;
      [...box.children].forEach((b) => {
        b.disabled = true;
        if (b.textContent === s.a) b.classList.add('good');
        else if (b !== btn) b.classList.add('dim');
      });
      blank.textContent = s.a;
      blank.classList.add(ok ? 'good' : 'bad');
      card.classList.add(ok ? 'good' : 'bad');
      pips.children[round - 1].classList.remove('cur');
      pips.children[round - 1].classList.add(ok ? 'good' : 'bad');
      if (ok) {
        right++; streak++;
        const speed = Math.max(0, Math.round(50 - secs * 6));
        const pts = 70 + 20 * s.d + speed + (streak >= 3 ? 10 * Math.min(streak - 2, 5) : 0);
        score += pts; ctx.hud.setScore(score);
        sfx.correct(); flash(card, 'good');
        floatText(root, `+${pts}`, { y: '6%' });
      } else {
        streak = 0;
        btn.classList.add('bad');
        sfx.wrong(); flash(card, 'bad');
      }
      card.append(el('div', { class: 'fb-why' }, ok ? null : el('b', {}, `Answer: ${s.a}. `), s.why));
      const hold = ok ? 1600 : 2700;
      freezeFrom = timer ? timer.remaining() : 0;
      freezeUntil = performance.now() + hold;
      let done = false;
      const go = () => { if (done || over) return; done = true; nextRound(); };
      stageEl.append(el('button', { class: 'bf-btn secondary fb-next', type: 'button', onclick: go }, round >= ROUNDS ? 'Finish' : 'Next →'));
      later(go, hold);
    }

    // freeze the clock while the explanation is showing
    const loop = () => {
      if (over) return;
      if (timer && performance.now() < freezeUntil && timer.remaining() < freezeFrom) timer.add(freezeFrom - timer.remaining());
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);

    const onKey = (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey || !current) return;
      if (/^[1-4]$/.test(e.key) && !busy) {
        const b = current.box.children[Number(e.key) - 1];
        if (b) { e.preventDefault(); b.click(); }
      } else if ((e.key === 'Enter' || e.key === ' ') && busy) {
        const n = stageEl.querySelector('.fb-next');
        if (n) { e.preventDefault(); n.click(); }
      }
    };
    window.addEventListener('keydown', onKey);

    function end(completed) {
      if (over) return;
      over = true;
      cancelAnimationFrame(raf);
      window.removeEventListener('keydown', onKey);
      timeouts.forEach(clearTimeout); timeouts.clear();
      let bonus = 0;
      if (completed && timer) { bonus = Math.round(timer.remaining() * 4 * (right / ROUNDS)); score += bonus; timer.stop(); }
      ctx.hud.setScore(score);
      const denom = answered + (!completed && !busy && round > 0 ? 1 : 0);
      ctx.finish({ score, accuracy: denom ? right / denom : 0, stats: { correct: right, answered, timeBonus: bonus, review: reviewLog } });
    }

    timer = ctx.startTimer(75, () => end(false));
    nextRound();

    return {
      destroy() {
        over = true; cancelAnimationFrame(raf);
        window.removeEventListener('keydown', onKey);
        timeouts.forEach(clearTimeout); timeouts.clear();
      },
    };
  },
};
