// Symbol Swap: a key maps digits to symbols; tap the digit for the symbol shown (or the reverse at higher levels).
import { el, sfx, flash, floatText, byLevel } from '../js/game-kit.js';

// simple line glyphs on a 24x24 grid, drawn with currentColor
const GLYPHS = [
  '<circle cx="12" cy="12" r="8"/>',
  '<path d="M12 4 L20 19 H4 Z"/>',
  '<rect x="5" y="5" width="14" height="14" rx="1"/>',
  '<path d="M12 3 L21 12 L12 21 L3 12 Z"/>',
  '<path d="M5 5 L19 19 M19 5 L5 19"/>',
  '<path d="M12 4 V20 M4 12 H20"/>',
  '<path d="M4 17 A8 8 0 0 1 20 17 Z"/>',
  '<path d="M6 4 H18 L6 20 H18 Z"/>',
  '<path d="M3 12 C6 5 9 5 12 12 S18 19 21 12"/>',
  '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="2.2" fill="currentColor"/>',
  '<path d="M5 5 H19 M12 5 V20"/>',
  '<path d="M7 4 V19 H19"/>',
  '<path d="M4 16 L12 7 L20 16"/>',
  '<path d="M5 8.5 H19 M5 15.5 H19"/>',
  '<path d="M12 3.5 L14.6 9.1 L20.6 9.8 L16.1 13.9 L17.3 19.9 L12 16.9 L6.7 19.9 L7.9 13.9 L3.4 9.8 L9.4 9.1 Z"/>',
  '<path d="M6 19 V9 a6 6 0 0 1 12 0 V19"/>',
];
const glyph = (i, size) => `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">${GLYPHS[i]}</svg>`;
const REV_KEYS = ['a', 's', 'd', 'f'];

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
.ss { flex: 1; min-height: 0; display: flex; flex-direction: column; gap: 12px; }
.ss-key { display: grid; gap: 4px; background: var(--bf-surface); border-radius: var(--bf-radius); box-shadow: var(--bf-shadow); padding: 8px; }
.ss-key.shuffle { animation: ss-shuffle .45s var(--bf-ease); }
.ss-kc { display: flex; flex-direction: column; align-items: center; gap: 2px; padding: 4px 0; border-radius: 8px; min-width: 0; }
.ss-kc svg { width: min(28px, 80%); height: auto; color: var(--bf-text); }
.ss-kc b { font-size: 15px; font-variant-numeric: tabular-nums; color: var(--bf-accent); line-height: 1.1; }
.ss-kc + .ss-kc { box-shadow: -1px 0 0 var(--bf-border); border-radius: 0; }
.ss-stage { flex: 1; min-height: 0; container-type: size; display: grid; place-items: center; position: relative; }
.ss-prompt { width: min(60cqh, 70cqw, 200px); aspect-ratio: 1; border-radius: var(--bf-radius-lg); background: var(--bf-surface);
  box-shadow: var(--bf-shadow-lg); display: grid; place-items: center; color: var(--bf-text); position: relative; }
.ss-prompt svg { width: 62%; height: 62%; }
.ss-prompt .dg { font-family: var(--bf-font-display); font-weight: 800; font-size: min(36cqh, 42cqw, 120px); line-height: 1; color: var(--bf-accent); }
.ss-prompt.pop { animation: ss-pop .18s var(--bf-ease); }
.ss-tag { position: absolute; top: -12px; left: 50%; transform: translateX(-50%); white-space: nowrap; font-size: 11px; font-weight: 700;
  letter-spacing: .08em; text-transform: uppercase; padding: 3px 10px; border-radius: 99px; background: var(--bf-accent); color: #fff; }
.ss-banner { position: absolute; inset: 0; display: grid; place-items: center; font-family: var(--bf-font-display); font-weight: 800;
  font-size: clamp(24px, 9cqw, 36px); color: var(--bf-accent); background: color-mix(in srgb, var(--bf-bg) 80%, transparent);
  border-radius: var(--bf-radius-lg); animation: bf-fade .2s var(--bf-ease); z-index: 2; }
.ss-pad { display: grid; gap: 8px; }
.ss-btn { position: relative; border: 2px solid var(--bf-border); background: var(--bf-surface); color: var(--bf-text); border-radius: 14px;
  box-shadow: 0 3px 0 var(--bf-border); font-size: 24px; font-weight: 700; cursor: pointer; display: grid; place-items: center; padding: 0;
  font-variant-numeric: tabular-nums; user-select: none; touch-action: manipulation; transition: transform .06s, background .12s, border-color .12s; }
.ss-btn:active { transform: translateY(2px); box-shadow: 0 1px 0 var(--bf-border); }
.ss-btn svg { width: 34px; height: 34px; }
.ss-btn kbd { position: absolute; top: 4px; right: 6px; font: 700 10px var(--bf-font-body); color: var(--bf-text-muted); }
.ss-btn.good { background: var(--bf-success-soft); border-color: var(--bf-success); color: var(--bf-success); }
.ss-btn.bad { background: var(--bf-danger-soft); border-color: var(--bf-danger); color: var(--bf-danger); }
@media (hover: none) { .ss-btn kbd { display: none; } }
@keyframes ss-pop { from { transform: scale(.88); opacity: .3; } to { transform: scale(1); opacity: 1; } }
@keyframes ss-shuffle { 0% { transform: scale(1); } 40% { transform: scale(.94) rotateX(50deg); opacity: .4; } 100% { transform: scale(1); opacity: 1; } }
`;

export default {
  id: 'symbol-swap',
  title: 'Symbol Swap',
  category: 'EXECUTIVE',
  durationSec: 60,
  scoreScale: 1000,
  howTo: [
    'The key at the top pairs each digit with a symbol.',
    'A symbol appears: tap its digit (or type it) as fast as you can.',
    'Higher levels flip it around (find the symbol) and reshuffle the key.',
  ],
  mount(root, ctx) {
    const { level: L, rng } = ctx;
    const k = Math.round(byLevel(L, 6, 9));
    const reverseP = L >= 6 ? 0.25 + (L - 6) * 0.05 : 0;
    const reshuffle = L >= 7;
    const boardSize = 12;
    const rows = Math.ceil(k / 3);
    const clock = makeClock(ctx);

    root.append(el('style', {}, CSS));
    const keyEl = el('div', { class: 'ss-key', style: { gridTemplateColumns: `repeat(${k}, 1fr)` } });
    const stage = el('div', { class: 'ss-stage' });
    const pad = el('div', { class: 'ss-pad', style: { gridTemplateRows: `repeat(${rows}, 54px)`, height: `${rows * 54 + (rows - 1) * 8}px` } });
    root.append(el('div', { class: 'ss' }, keyEl, stage, pad));
    const showHints = matchMedia('(hover: hover) and (pointer: fine)').matches;

    let map = [], padMode = '';               // map[d-1] = glyph index for digit d
    let q = null, promptEl = null, buttons = [], answered = false, locked = true, done = false;
    let score = 0, correct = 0, wrong = 0, streak = 0, inBoard = 0, boards = 0, shownAt = 0;
    const rts = [];

    function newKey() {
      map = rng.shuffle(GLYPHS.map((_, i) => i)).slice(0, k);
      keyEl.replaceChildren(...map.map((g, i) => el('div', { class: 'ss-kc' }, el('span', { html: glyph(g, 28), style: { display: 'contents' } }), el('b', {}, i + 1))));
    }

    function buildPad() {
      buttons = [];
      if (!q.reverse) {
        pad.style.gridTemplateColumns = 'repeat(3, 1fr)';
        pad.style.gridTemplateRows = `repeat(${rows}, 1fr)`;
        for (let dgt = 1; dgt <= k; dgt++) {
          const b = el('button', { class: 'ss-btn', type: 'button', 'aria-label': String(dgt), onpointerdown: (e) => { e.preventDefault(); answer(dgt); } }, dgt);
          buttons.push({ b, val: dgt });
        }
      } else {
        pad.style.gridTemplateColumns = 'repeat(2, 1fr)';
        pad.style.gridTemplateRows = 'repeat(2, 1fr)';
        q.choices.forEach((g, i) => {
          const b = el('button', { class: 'ss-btn', type: 'button', 'aria-label': `Symbol ${i + 1}`, onpointerdown: (e) => { e.preventDefault(); answer(g); } },
            el('span', { html: glyph(g, 34), style: { display: 'contents' } }), showHints ? el('kbd', {}, REV_KEYS[i].toUpperCase()) : null);
          buttons.push({ b, val: g });
        });
      }
      pad.replaceChildren(...buttons.map((x) => x.b));
    }

    function nextQuestion() {
      if (done) return;
      let dgt;
      do { dgt = rng.int(1, k); } while (q && dgt === q.digit && k > 1);
      const reverse = rng.chance(reverseP);
      q = { digit: dgt, glyph: map[dgt - 1], reverse };
      if (reverse) {
        const others = rng.shuffle(map.filter((g) => g !== q.glyph)).slice(0, 3);
        q.choices = rng.shuffle([q.glyph, ...others]);
      }
      if (reverse || padMode !== 'digits') buildPad();
      else buttons.forEach((x) => x.b.classList.remove('good', 'bad'));
      padMode = reverse ? 'symbols' : 'digits';
      promptEl = el('div', { class: 'ss-prompt pop' },
        reverse ? el('span', { class: 'ss-tag' }, 'Find the symbol') : null,
        reverse ? el('span', { class: 'dg' }, dgt) : el('span', { html: glyph(q.glyph, 100), style: { display: 'contents' } }));
      stage.replaceChildren(promptEl);
      answered = false; locked = false;
      shownAt = clock.now();
    }

    function answer(val) {
      if (locked || answered || done || ctx.isPaused()) return;
      answered = true;
      const want = q.reverse ? q.glyph : q.digit;
      const ok = val === want;
      const btn = buttons.find((x) => x.val === val)?.b;
      if (ok) {
        rts.push(clock.now() - shownAt);
        correct++; streak++;
        const pts = 10 + Math.min(streak, 10) + (q.reverse ? 5 : 0);
        score += pts;
        ctx.hud.setScore(score);
        sfx.correct();
        if (btn) btn.classList.add('good');
        floatText(stage, '+' + pts, { y: '10%' });
      } else {
        wrong++; streak = 0;
        sfx.wrong();
        if (btn) { btn.classList.add('bad'); flash(btn, 'bad'); }
        flash(promptEl, 'bad');
        const right = buttons.find((x) => x.val === want)?.b;
        if (right) right.classList.add('good');
      }
      ctx.hud.setInfo(streak >= 3 ? `Streak ${streak}` : '');
      inBoard++;
      const delay = ok ? 120 : 550;
      if (inBoard >= boardSize) {
        inBoard = 0; boards++;
        if (reshuffle) {
          locked = true;
          clock.after(delay, () => {
            if (done) return;
            newKey();
            keyEl.classList.remove('shuffle'); void keyEl.offsetWidth; keyEl.classList.add('shuffle');
            stage.append(el('div', { class: 'ss-banner' }, 'New key!'));
            sfx.tick();
          });
          clock.after(delay + 900, nextQuestion);
          return;
        }
      }
      clock.after(delay, nextQuestion);
    }

    const onKey = (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || !q) return;
      if (!q.reverse && /^[1-9]$/.test(e.key) && Number(e.key) <= k) answer(Number(e.key));
      else if (q.reverse && REV_KEYS.includes(e.key.toLowerCase())) answer(q.choices[REV_KEYS.indexOf(e.key.toLowerCase())]);
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);

    function end() {
      if (done) return;
      done = true;
      const total = correct + wrong;
      ctx.finish({
        score,
        accuracy: total ? correct / total : 0,
        stats: { correct, wrong, symbols: k, avgRtMs: rts.length ? Math.round(rts.reduce((a, b) => a + b, 0) / rts.length) : 0 },
      });
    }

    ctx.hud.setScore(0);
    newKey();
    nextQuestion();
    const timer = ctx.startTimer(60, end);

    return {
      destroy() {
        done = true;
        clock.destroy();
        timer.stop();
        window.removeEventListener('keydown', onKey);
      },
    };
  },
};
