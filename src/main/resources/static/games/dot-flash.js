import { el, keypad, sfx, flash, floatText, byLevel } from '../js/game-kit.js';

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

const ROUNDS = 12;
const SVGNS = 'http://www.w3.org/2000/svg';
const svgEl = (tag, attrs) => { const n = document.createElementNS(SVGNS, tag); for (const k in attrs) n.setAttribute(k, attrs[k]); return n; };

const CSS = `
.df { flex: 1; min-height: 0; display: flex; flex-direction: column; gap: 10px; }
.df-q { text-align: center; font-family: var(--bf-font-display); font-weight: 700; font-size: clamp(18px, 5.5vw, 24px); min-height: 1.3em; line-height: 1.3; }
.df-q.muted { color: var(--bf-text-muted); }
.df-field { flex: 1; min-height: 110px; display: grid; place-items: center; padding: 8px; position: relative; }
.df-field svg { width: 100%; height: 100%; display: block; }
.df-field .dot { fill: var(--bf-text); }
.df-field .dot.alt { fill: var(--bf-accent); }
.df-field .mask { fill: var(--bf-text-muted); opacity: .35; }
.df-field .ready { fill: var(--bf-accent); }
.df-field.reveal .dot { opacity: .45; }
.df-big { position: absolute; inset: 0; display: grid; place-items: center; pointer-events: none; }
.df-big div { background: var(--bf-surface); box-shadow: var(--bf-shadow-lg); border-radius: var(--bf-radius-lg); padding: 10px 22px; text-align: center;
  animation: df-in .25s var(--bf-ease); }
.df-big b { display: block; font-family: var(--bf-font-display); font-size: 40px; line-height: 1; }
.df-big span { font-size: 13px; color: var(--bf-text-muted); font-weight: 600; }
.df-choices { min-height: 128px; align-content: end; }
.df-choices .bf-choice { font-family: var(--bf-font-display); font-size: 26px; font-variant-numeric: tabular-nums; min-height: 58px; }
.df-choices .k { font-size: 11px; color: var(--bf-text-muted); margin-right: 6px; font-family: var(--bf-font-body); vertical-align: middle; }
@media (hover: none) { .df-choices .k { display: none; } }
.df-input.idle { opacity: .45; pointer-events: none; }
.df-input { transition: opacity .2s; }
.df-input .bf-key { min-height: 46px; }
.df-input .bf-display { min-height: 48px; }
@keyframes df-in { from { transform: scale(.85); opacity: 0; } to { transform: scale(1); opacity: 1; } }
`;

export default {
  id: 'dot-flash',
  title: 'Dot Flash',
  category: 'FOCUS',
  durationSec: 60,
  scoreScale: 1000,
  howTo: [
    'A cloud of dots flashes for under a second. Don’t count, estimate!',
    'Pick how many you saw (higher levels: type it on the keypad).',
    'Exact answers score most; close guesses earn partial points.',
  ],

  mount(root, ctx) {
    const L = ctx.level, rng = ctx.rng, clock = makeClock(ctx);
    const flashMs = Math.round(byLevel(L, 800, 400));
    const minN = Math.round(byLevel(L, 5, 18)), maxN = Math.round(byLevel(L, 12, 42));
    const useKeypad = L >= 6;
    const tol = byLevel(L, 4, 2.5);           // closeness → credit falloff
    const mixedSize = L >= 4, twoTone = L >= 8;

    let round = 0, score = 0, creditSum = 0, exact = 0, over = false, accepting = false, n = 0, askedAt = 0, dots = [];

    root.append(el('style', {}, CSS));
    const q = el('div', { class: 'df-q muted' }, 'Get ready…');
    const svg = svgEl('svg', { viewBox: '0 0 100 100', preserveAspectRatio: 'xMidYMid meet', 'aria-hidden': 'true' });
    const field = el('div', { class: 'bf-card df-field' }, svg);
    const input = el('div', { class: 'df-input' + (useKeypad ? ' idle' : '') });
    root.append(el('div', { class: 'df' }, q, field, input));

    let kp = null, choiceBtns = [];
    if (useKeypad) {
      kp = keypad(input, { maxLength: 3, submitLabel: 'OK', onSubmit: (v) => submit(Number(v)) });
    } else {
      input.classList.add('bf-choices', 'df-choices');
    }

    function clearSvg() { while (svg.firstChild) svg.firstChild.remove(); }

    function genDots(count) {
      const out = [];
      const rMax = mixedSize ? 3.6 : 3.2;
      for (let tries = 0; out.length < count && tries < 6000; tries++) {
        const r = mixedSize ? 1.8 + rng() * (rMax - 1.8) : 3.2;
        const x = 6 + rng() * 88, y = 6 + rng() * 88;
        if (out.every((d) => Math.hypot(d.x - x, d.y - y) > d.r + r + 1.6)) out.push({ x, y, r, alt: twoTone && rng.chance(0.4) });
      }
      return out;
    }
    function drawDots() {
      clearSvg();
      for (const d of dots) svg.append(svgEl('circle', { cx: d.x.toFixed(2), cy: d.y.toFixed(2), r: d.r.toFixed(2), class: 'dot' + (d.alt ? ' alt' : '') }));
    }
    function drawMask() {
      clearSvg();
      for (let i = 0; i < 70; i++) {
        const x = rng() * 96, y = rng() * 96;
        svg.append(svgEl('rect', { x: x.toFixed(1), y: y.toFixed(1), width: (1.5 + rng() * 4).toFixed(1), height: (1.5 + rng() * 4).toFixed(1), class: 'mask' }));
      }
    }
    function drawReady() {
      clearSvg();
      svg.append(svgEl('circle', { cx: 50, cy: 50, r: 3, class: 'ready' }));
      svg.append(svgEl('circle', { cx: 50, cy: 50, r: 9, fill: 'none', stroke: 'currentColor', 'stroke-width': 0.8, opacity: 0.35 }));
    }

    function nextRound() {
      if (over) return;
      if (round >= ROUNDS) return end();
      round++;
      ctx.hud.setInfo(`${round}/${ROUNDS}`);
      field.classList.remove('reveal');
      field.querySelector('.df-big')?.remove();
      q.className = 'df-q muted'; q.textContent = 'Watch the centre…';
      if (!useKeypad) { input.textContent = ''; choiceBtns = []; }
      else { kp.clear(); input.classList.add('idle'); }
      n = rng.int(minN, maxN);
      dots = genDots(n);
      n = dots.length;
      drawReady();
      clock.after(650, () => {
        if (over) return;
        drawDots();
        clock.after(flashMs, () => {
          if (over) return;
          drawMask();
          clock.after(180, () => { if (!over) { clearSvg(); ask(); } });
        });
      });
    }

    function ask() {
      q.className = 'df-q'; q.textContent = 'How many dots?';
      askedAt = clock.now();
      accepting = true;
      if (useKeypad) { kp.clear(); input.classList.remove('idle'); return; }
      const step = Math.max(1, Math.round(n * byLevel(L, 0.22, 0.12)));
      const offs = rng.shuffle([-2, -1, 1, 2, 3]).filter((o) => n + o * step > 0).slice(0, 3);
      const opts = [n, ...offs.map((o) => n + o * step)].sort((a, b) => a - b);
      choiceBtns = opts.map((v, i) => el('button', { class: 'bf-choice', type: 'button',
        onpointerdown: (e) => { e.preventDefault(); submit(v, choiceBtns[i]); } }, el('span', { class: 'k' }, i + 1), v));
      choiceBtns.forEach((b, i) => { b.dataset.v = opts[i]; b.style.animation = `df-in .2s ${i * 40}ms var(--bf-ease) both`; });
      input.append(...choiceBtns);
    }

    function submit(a, btn) {
      if (!accepting || over || ctx.isPaused()) return;
      accepting = false;
      const rel = Math.abs(a - n) / n;
      const credit = a === n ? 1 : Math.max(0, 1 - rel * tol);
      const rt = clock.now() - askedAt;
      const bonus = a === n ? Math.max(0, Math.round(20 - Math.max(0, rt - 1200) / 100)) : 0;
      const pts = Math.round(100 * credit) + bonus;
      score += pts; creditSum += credit; if (a === n) exact++;
      ctx.hud.setScore(score);
      if (useKeypad) input.classList.add('idle');
      if (a === n) { sfx.correct(); flash(field, 'good'); }
      else if (credit > 0.5) { sfx.tap(); }
      else { sfx.wrong(); flash(field, 'bad'); }
      if (btn) {
        btn.classList.add(a === n ? 'good' : 'bad');
        if (a !== n) choiceBtns.find((b) => Number(b.dataset.v) === n)?.classList.add('good');
      }
      // reveal the dots with the true count
      drawDots(); field.classList.add('reveal');
      const verdict = a === n ? 'Exact!' : credit >= 0.6 ? `Close, you said ${a}` : `You said ${a}`;
      field.append(el('div', { class: 'df-big' }, el('div', {}, el('b', { style: { color: a === n ? 'var(--bf-success)' : 'var(--bf-text)' } }, n), el('span', {}, verdict))));
      q.className = 'df-q muted'; q.textContent = a === n ? 'Spot on!' : credit > 0 ? 'Partial credit' : 'Way off this time';
      floatText(field, pts > 0 ? '+' + pts : '0', { y: '12%', color: pts > 0 ? 'var(--bf-success)' : 'var(--bf-danger)' });
      clock.after(1150, nextRound);
    }

    const onKey = (e) => {
      if (useKeypad || ctx.isPaused()) return;
      const i = Number(e.key) - 1;
      if (Number.isInteger(i) && choiceBtns[i]) { e.preventDefault(); submit(Number(choiceBtns[i].dataset.v), choiceBtns[i]); }
    };
    window.addEventListener('keydown', onKey);

    function end() {
      if (over) return;
      over = true;
      ctx.finish({ score, accuracy: creditSum / ROUNDS, stats: { exact, rounds: ROUNDS, flashMs } });
    }

    ctx.hud.setScore(0);
    clock.after(300, nextRound);

    return {
      destroy() { over = true; clock.destroy(); kp?.destroy(); window.removeEventListener('keydown', onKey); },
    };
  },
};
