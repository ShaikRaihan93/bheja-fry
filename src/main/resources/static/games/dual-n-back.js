// Dual N-Back: a square lights up and a letter is shown (and spoken) each step.
// Press "Position" / "Letter" when the current one equals the one N steps back.
import { el, sfx, flash, floatText, byLevel } from '../js/game-kit.js';

const LETTERS = ['C', 'H', 'K', 'L', 'Q', 'R', 'S', 'T'];
const CELLS = [0, 1, 2, 3, 5, 6, 7, 8];          // 3x3 grid without the centre (centre shows the letter)

/** rAF clock that stops while the host is paused. */
function makeClock(ctx) {
  const tasks = new Set();
  let raf = 0, last = performance.now(), t = 0, dead = false;
  const loop = (now) => {
    if (dead) return;
    const dt = Math.min(250, now - last); last = now;
    if (!ctx.isPaused()) {
      t += dt;
      for (const task of [...tasks]) if (t >= task.at) { tasks.delete(task); task.fn(); }
    }
    raf = requestAnimationFrame(loop);
  };
  raf = requestAnimationFrame(loop);
  return {
    now: () => t + (ctx.isPaused() ? 0 : Math.min(250, performance.now() - last)),
    after(ms, fn) { const task = { at: t + ms, fn }; tasks.add(task); return task; },
    destroy() { dead = true; cancelAnimationFrame(raf); tasks.clear(); },
  };
}

const CSS = `
.dnb { flex: 1; min-height: 0; display: flex; flex-direction: column; gap: 12px; }
.dnb-cap { text-align: center; font-size: 14px; line-height: 20px; min-height: 20px; color: var(--bf-text-muted); }
.dnb-cap b { color: var(--bf-accent); }
.dnb-wrap { flex: 1; min-height: 0; container-type: size; display: grid; place-items: center; }
.dnb-grid { width: min(100cqw, 100cqh, 400px); aspect-ratio: 1; display: grid; grid-template-columns: repeat(3, 1fr);
  grid-template-rows: repeat(3, 1fr); gap: 4%; }
.dnb-cell { border-radius: var(--bf-radius); background: var(--bf-surface); box-shadow: 0 3px 0 var(--bf-border);
  transition: background .14s var(--bf-ease), transform .14s var(--bf-ease), box-shadow .14s; }
.dnb-cell.lit { background: var(--bf-accent); transform: scale(1.05);
  box-shadow: 0 0 0 5px var(--bf-accent-soft), 0 3px 0 rgba(0,0,0,.2); }
.dnb-centre { background: var(--bf-surface-2); box-shadow: inset 0 0 0 2px var(--bf-border); display: grid; place-items: center;
  font-family: var(--bf-font-display); font-weight: 800; font-size: clamp(30px, 13cqmin, 66px); line-height: 1; color: var(--bf-text); }
.dnb-centre .dot { width: 10px; height: 10px; border-radius: 50%; background: var(--bf-border); }
.dnb-centre .ltr { animation: dnb-pop .28s var(--bf-ease); }
.dnb-btns { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
.dnb-btn { position: relative; min-height: 68px; border: 2px solid var(--bf-border); background: var(--bf-surface); color: var(--bf-text);
  border-radius: var(--bf-radius); box-shadow: 0 4px 0 var(--bf-border); font-weight: 700; font-size: 17px; cursor: pointer;
  display: flex; align-items: center; justify-content: center; gap: 10px; padding: 8px; user-select: none; touch-action: manipulation;
  transition: transform .08s, box-shadow .08s, background .15s, border-color .15s, opacity .2s; }
.dnb-btn svg { width: 24px; height: 24px; flex: none; }
.dnb-btn:active { transform: translateY(3px); box-shadow: 0 1px 0 var(--bf-border); }
.dnb-btn kbd { position: absolute; top: 6px; right: 8px; font: 700 11px var(--bf-font-body); color: var(--bf-text-muted);
  border: 1px solid var(--bf-border); border-radius: 5px; padding: 1px 5px; }
.dnb-btn.off { opacity: .45; }
.dnb-btn.good { background: var(--bf-success-soft); border-color: var(--bf-success); color: var(--bf-success); }
.dnb-btn.bad { background: var(--bf-danger-soft); border-color: var(--bf-danger); color: var(--bf-danger); }
.dnb-btn.missed { border-color: var(--bf-danger); border-style: dashed; }
@media (hover: none) { .dnb-btn kbd { display: none; } }
@keyframes dnb-pop { 0% { transform: scale(.5); opacity: 0; } 60% { transform: scale(1.12); opacity: 1; } 100% { transform: scale(1); } }
`;

const ICON_POS = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5" fill="currentColor"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg>';
const ICON_LTR = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 19 L8 5 L13 19 M5 14 H11"/><path d="M15 9 h3.5 a2.5 2.5 0 0 1 0 5 H15 Z M15 14 h4 a2.5 2.5 0 0 1 0 5 H15 Z"/></svg>';

export default {
  id: 'dual-n-back',
  title: 'Dual N-Back',
  category: 'EXECUTIVE',
  durationSec: 70,
  scoreScale: 1000,
  howTo: [
    'Each step a square lights up and a letter appears (and is spoken).',
    'Tap Position (A) if the square is the same as N steps back, Letter (L) if the letter is.',
    'Both can match at once. Wrong taps cost points.',
  ],
  mount(root, ctx) {
    const { level: L, rng } = ctx;
    const N = L <= 2 ? 1 : L <= 6 ? 2 : L <= 9 ? 3 : 4;
    const T = 20 + N;
    const stepMs = Math.round(byLevel(L, 3000, 2500));
    const showMs = 900;
    const pts = 50 * N;

    // ---- sequences with ~30% matches per channel (exactly placed) ----
    const channel = (count) => {
      const scoreable = T - N;
      const k = Math.round(scoreable * 0.3);
      const matches = new Set(rng.shuffle([...Array(scoreable).keys()]).slice(0, k).map((i) => i + N));
      const seq = [];
      for (let i = 0; i < T; i++) {
        if (i >= N && matches.has(i)) seq.push(seq[i - N]);
        else if (i >= N) { let v; do { v = rng.int(0, count - 1); } while (v === seq[i - N]); seq.push(v); }
        else seq.push(rng.int(0, count - 1));
      }
      return seq;
    };
    const posSeq = channel(CELLS.length);
    const ltrSeq = channel(LETTERS.length);
    const isMatch = (seq, i) => i >= N && seq[i] === seq[i - N];

    // ---- UI ----
    root.append(el('style', {}, CSS));
    const cap = el('div', { class: 'dnb-cap' });
    const cells = [];
    const centre = el('div', { class: 'dnb-cell dnb-centre' }, el('span', { class: 'dot' }));
    const grid = el('div', { class: 'dnb-grid' }, Array.from({ length: 9 }, (_, i) => {
      if (i === 4) return centre;
      const c = el('div', { class: 'dnb-cell' }); cells[i] = c; return c;
    }));
    const mkBtn = (label, icon, key, ch) => el('button', {
      class: 'dnb-btn off', type: 'button', 'aria-label': label + ' match',
      onpointerdown: (e) => { e.preventDefault(); press(ch); },
    }, el('span', { html: icon, style: { display: 'contents' } }), label, el('kbd', {}, key));
    const btnPos = mkBtn('Position', ICON_POS, 'A', 'pos');
    const btnLtr = mkBtn('Letter', ICON_LTR, 'L', 'ltr');
    const wrap = el('div', { class: 'dnb' }, cap, el('div', { class: 'dnb-wrap' }, grid), el('div', { class: 'dnb-btns' }, btnPos, btnLtr));
    root.append(wrap);

    // ---- speech ----
    const synth = 'speechSynthesis' in window ? window.speechSynthesis : null;
    const speak = (ch) => {
      if (!synth || sfx.muted) return;
      try { synth.cancel(); const u = new SpeechSynthesisUtterance(ch); u.rate = 1.05; u.lang = 'en-US'; synth.speak(u); } catch (_) { /* no voice */ }
    };

    // ---- game state ----
    const clock = makeClock(ctx);
    let i = -1, done = false, evaluated = -1;
    let pressed = { pos: false, ltr: false };
    let hits = 0, misses = 0, fa = 0, cr = 0, net = 0;
    let timer = null;

    const setCap = () => {
      if (i < N) cap.innerHTML = `Remember these… matching starts at step <b>${N + 1}</b>`;
      else cap.innerHTML = `Same as <b>${N} back</b>? Tap to match`;
    };
    const updateHud = () => {
      ctx.hud.setScore(Math.max(0, net) * pts);
      ctx.hud.setInfo(`${N}-back · ${Math.min(T, i + 1)}/${T}`);
    };

    const evaluate = (idx) => {
      if (idx < N || evaluated >= idx) return;
      evaluated = idx;
      for (const [ch, seq, btn] of [['pos', posSeq, btnPos], ['ltr', ltrSeq, btnLtr]]) {
        const m = isMatch(seq, idx);
        if (m && !pressed[ch]) { misses++; btn.classList.add('missed'); }
        else if (!m && !pressed[ch]) cr++;
      }
    };

    const step = () => {
      if (done) return;
      evaluate(i);
      i++;
      if (i >= T) { end(); return; }
      pressed = { pos: false, ltr: false };
      for (const b of [btnPos, btnLtr]) { b.classList.remove('good', 'bad', 'missed'); b.classList.toggle('off', i < N); }
      const cell = cells[CELLS[posSeq[i]]];
      const letter = LETTERS[ltrSeq[i]];
      cell.classList.add('lit');
      centre.replaceChildren(el('span', { class: 'ltr' }, letter));
      speak(letter);
      setCap(); updateHud();
      clock.after(showMs, () => { cell.classList.remove('lit'); centre.replaceChildren(el('span', { class: 'dot' })); });
      clock.after(stepMs, step);
    };

    function press(ch) {
      if (done || ctx.isPaused() || i < N || i >= T || pressed[ch]) return;
      pressed[ch] = true;
      const btn = ch === 'pos' ? btnPos : btnLtr;
      const m = isMatch(ch === 'pos' ? posSeq : ltrSeq, i);
      if (m) {
        hits++; net++;
        btn.classList.add('good'); flash(btn, 'good'); sfx.correct();
        floatText(root, '+' + pts, { x: ch === 'pos' ? '25%' : '75%', y: '72%' });
      } else {
        fa++; net--;
        btn.classList.add('bad'); flash(btn, 'bad'); sfx.wrong();
        floatText(root, '−' + pts, { x: ch === 'pos' ? '25%' : '75%', y: '72%', color: 'var(--bf-danger)' });
      }
      updateHud();
    }

    function end() {
      if (done) return;
      done = true;
      if (i < T) evaluate(i);
      const decisions = 2 * (T - N);
      ctx.finish({
        score: Math.max(0, net) * pts,
        accuracy: decisions ? (hits + cr) / decisions : 0,
        stats: { n: N, trials: T, hits, misses, falseAlarms: fa },
      });
    }

    const onKey = (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
      const k = e.key.toLowerCase();
      if (k === 'a' || e.key === 'ArrowLeft') press('pos');
      else if (k === 'l' || e.key === 'ArrowRight') press('ltr');
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);

    setCap(); updateHud();
    timer = ctx.startTimer((T * stepMs + 700) / 1000 + 0.6, end);
    clock.after(700, step);

    return {
      pause() { try { synth && synth.cancel(); } catch (_) { /* ignore */ } },
      destroy() {
        done = true;
        clock.destroy();
        timer && timer.stop();
        window.removeEventListener('keydown', onKey);
        try { synth && synth.cancel(); } catch (_) { /* ignore */ }
      },
    };
  },
};
