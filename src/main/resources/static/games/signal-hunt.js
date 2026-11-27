import { el, sfx, flash, floatText, byLevel } from '../js/game-kit.js';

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

// ---------- shapes (viewBox -50..50) ----------
const poly = (pts) => `<polygon points="${pts}"/>`;
function regular(n, r, rot = -90) {
  return Array.from({ length: n }, (_, i) => {
    const a = (rot + (360 / n) * i) * Math.PI / 180;
    return `${(Math.cos(a) * r).toFixed(1)},${(Math.sin(a) * r).toFixed(1)}`;
  }).join(' ');
}
function star(n, r1, r2) {
  return Array.from({ length: n * 2 }, (_, i) => {
    const a = (-90 + (180 / n) * i) * Math.PI / 180, r = i % 2 ? r2 : r1;
    return `${(Math.cos(a) * r).toFixed(1)},${(Math.sin(a) * r).toFixed(1)}`;
  }).join(' ');
}
const SHAPES = {
  circle: { svg: '<circle r="38"/>', rot: false },
  square: { svg: '<rect x="-33" y="-33" width="66" height="66" rx="4"/>', rot: false },
  diamond: { svg: poly('0,-44 38,0 0,44 -38,0'), rot: false },
  pentagon: { svg: poly(regular(5, 41)), rot: false },
  hexagon: { svg: poly(regular(6, 41)), rot: false },
  star5: { svg: poly(star(5, 44, 19)), rot: false },
  star6: { svg: poly(star(6, 44, 22)), rot: false },
  plus: { svg: poly('-12,-40 12,-40 12,-12 40,-12 40,12 12,12 12,40 -12,40 -12,12 -40,12 -40,-12 -12,-12'), rot: false },
  triangle: { svg: poly('0,-40 40,32 -40,32'), rot: true },
  arrow: { svg: poly('0,-44 34,-6 13,-6 13,42 -13,42 -13,-6 -34,-6'), rot: true },
  ell: { svg: poly('-32,-42 -8,-42 -8,18 32,18 32,42 -32,42'), rot: true, mirror: true },
  tee: { svg: poly('-40,-38 40,-38 40,-14 12,-14 12,42 -12,42 -12,-14 -40,-14'), rot: true },
  semi: { svg: '<path d="M-42 14 A42 42 0 0 1 42 14 Z"/>', rot: true },
};
const SIMILAR = {
  circle: ['hexagon'], hexagon: ['circle', 'pentagon'], pentagon: ['hexagon'], square: ['diamond'], diamond: ['square'],
  star5: ['star6'], star6: ['star5'], plus: ['tee'], tee: ['plus', 'ell'], ell: ['tee'], triangle: ['arrow', 'semi'],
  arrow: ['triangle', 'tee'], semi: ['triangle', 'circle'],
};
// fixed, mid-luminance colours that read on light and dark surfaces
const COLORS = { red: '#E5383B', orange: '#F97316', blue: '#3B82F6', purple: '#A855F7', green: '#16A34A', pink: '#EC4899' };
const SIMCOL = { red: ['orange', 'pink'], orange: ['red'], blue: ['purple'], purple: ['blue', 'pink'], green: ['blue'], pink: ['red', 'purple'] };

function shapeSvg(s, cls = '') {
  const sh = SHAPES[s.shape];
  const tf = `rotate(${s.rot || 0})${s.mirror ? ' scale(-1,1)' : ''}`;
  return el('div', { class: cls, html: `<svg viewBox="-50 -50 100 100" aria-hidden="true"><g transform="${tf}" fill="${COLORS[s.color]}" stroke="rgba(0,0,0,.12)" stroke-width="2" stroke-linejoin="round">${sh.svg}</g></svg>` });
}
const same = (a, b) => a.shape === b.shape && a.color === b.color && (a.rot || 0) % 360 === (b.rot || 0) % 360 && !!a.mirror === !!b.mirror;

const CSS = `
.sh { flex: 1; min-height: 0; display: flex; flex-direction: column; gap: 12px; user-select: none; }
.sh-target { display: flex; align-items: center; gap: 12px; padding: 10px 14px; }
.sh-target .lbl { flex: 1; font-size: 13px; color: var(--bf-text-muted); font-weight: 600; line-height: 1.3; }
.sh-target .lbl b { display: block; color: var(--bf-text); font-size: 16px; }
.sh-target .mini { width: 52px; height: 52px; flex: none; padding: 4px; border-radius: 12px; background: var(--bf-surface-2); }
.sh-target .mini svg, .sh-stim svg, .sh-big svg { width: 100%; height: 100%; display: block; }
.sh-target.swap { animation: sh-pulse .5s var(--bf-ease); }
.sh-arena { flex: 1; min-height: 140px; position: relative; display: grid; place-items: center; cursor: pointer; overflow: hidden; touch-action: manipulation; }
.sh-stim { width: min(56%, 230px); aspect-ratio: 1; }
.sh-stim.in { animation: sh-in .12s var(--bf-ease); }
.sh-stim.out { opacity: 0; transition: opacity .08s; }
.sh-msg { position: absolute; bottom: 12px; left: 0; right: 0; text-align: center; font-weight: 700; font-size: 14px; color: var(--bf-text-muted); min-height: 18px; }
.sh-arena.hitflash { box-shadow: inset 0 0 0 4px var(--bf-success); }
.sh-arena.badflash { box-shadow: inset 0 0 0 4px var(--bf-danger); }
.sh-intro { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 8px;
  background: var(--bf-surface); z-index: 2; animation: sh-in .25s var(--bf-ease); text-align: center; padding: 12px; }
.sh-intro h3 { margin: 0; font-family: var(--bf-font-display); font-size: 24px; color: var(--bf-accent); }
.sh-intro p { margin: 0; color: var(--bf-text-muted); font-size: 14px; }
.sh-big { width: min(40%, 150px); aspect-ratio: 1; }
.sh-tap { width: 100%; min-height: 68px; font-size: 20px; letter-spacing: .06em; border-radius: var(--bf-radius); }
.sh-tap.press { transform: translateY(3px); box-shadow: 0 1px 0 rgba(0,0,0,.18); }
.sh-tap .k { font-size: 12px; font-weight: 600; opacity: .8; margin-left: 6px; letter-spacing: 0; }
@media (hover: none) { .sh-tap .k { display: none; } }
@keyframes sh-in { from { transform: scale(.85); opacity: 0; } to { transform: scale(1); opacity: 1; } }
@keyframes sh-pulse { 0%,100% { transform: scale(1); } 50% { transform: scale(1.04); box-shadow: 0 0 0 4px var(--bf-accent-soft); } }
`;

export default {
  id: 'signal-hunt',
  title: 'Signal Hunt',
  category: 'FOCUS',
  durationSec: 60,
  scoreScale: 450,
  howTo: [
    'Your target shape is shown at the top. Shapes flash one at a time.',
    'Tap (or press Space) ONLY when the exact target appears. Fast taps score more.',
    'Beware look-alikes: same shape in a different colour, a turned or mirrored copy… Wrong taps and misses cost points.',
  ],

  mount(root, ctx) {
    const L = ctx.level, rng = ctx.rng, clock = makeClock(ctx);
    const showMs = Math.round(byLevel(L, 1000, 520));
    const gapMs = Math.round(byLevel(L, 450, 230));
    const windowMs = showMs + gapMs;
    // lure tier weights [easy, medium, hard, sneaky]
    const W0 = [0.7, 0.3, 0, 0], W5 = [0.2, 0.4, 0.3, 0.1], W10 = [0, 0.2, 0.4, 0.4];
    const W = L <= 5 ? W0.map((v, i) => v + (W5[i] - v) * (L - 1) / 4) : W5.map((v, i) => v + (W10[i] - v) * (L - 5) / 5);

    let score = 0, hits = 0, missesN = 0, fas = 0, crs = 0, targets = 0, lures = 0, rtSum = 0;
    let target = null, stim = null, block = [], over = false, live = false, intro = true, blockNo = 0;

    root.append(el('style', {}, CSS));
    const miniWrap = el('div', { class: 'mini' });
    const tgtBox = el('div', { class: 'bf-card sh-target' }, miniWrap, el('div', { class: 'lbl' }, el('b', {}, 'Tap only for this'), 'Ignore look-alikes'));
    const stimWrap = el('div', { class: 'sh-stim out' });
    const msg = el('div', { class: 'sh-msg' }, '');
    const arena = el('div', { class: 'bf-card sh-arena', onpointerdown: (e) => { e.preventDefault(); press(); } }, stimWrap, msg);
    const tapBtn = el('button', { class: 'bf-btn sh-tap', type: 'button', onpointerdown: (e) => { e.preventDefault(); press(); } }, 'TAP', el('span', { class: 'k' }, '(Space)'));
    root.append(el('div', { class: 'sh' }, tgtBox, arena, tapBtn));

    // ---------- content ----------
    function pickTarget() {
      const pool = Object.keys(SHAPES).filter((k) => (L >= 6 ? SHAPES[k].rot : true));
      let t;
      do {
        const shape = rng.pick(pool);
        t = { shape, color: rng.pick(Object.keys(COLORS)), rot: SHAPES[shape].rot && L >= 4 ? rng.pick([0, 90, 180, 270]) : 0, mirror: false };
      } while (target && t.shape === target.shape);
      return t;
    }
    function weighted(w) { let r = rng() * w.reduce((a, b) => a + b, 0); for (let i = 0; i < w.length; i++) { r -= w[i]; if (r <= 0) return i; } return 0; }
    function lure() {
      const T = target, cols = Object.keys(COLORS), shapes = Object.keys(SHAPES);
      const sims = SIMILAR[T.shape] || [];
      const otherCol = () => rng.pick(cols.filter((c) => c !== T.color));
      const nearCol = () => rng.pick(SIMCOL[T.color]);
      const farShape = () => rng.pick(shapes.filter((s) => s !== T.shape && !sims.includes(s)));
      const anyRot = (s) => (SHAPES[s].rot ? rng.pick([0, 90, 180, 270]) : 0);
      let c, guard = 0;
      do {
        const tier = weighted(W);
        if (tier === 0) { const s = farShape(); c = { shape: s, color: otherCol(), rot: anyRot(s) }; }
        else if (tier === 1) {
          if (rng.chance(0.5)) c = { shape: T.shape, color: otherCol(), rot: T.rot };
          else { const s = farShape(); c = { shape: s, color: T.color, rot: anyRot(s) }; }
        } else if (tier === 2) {
          if (rng.chance(0.5) && sims.length) { const s = rng.pick(sims); c = { shape: s, color: T.color, rot: SHAPES[s].rot ? T.rot : 0 }; }
          else c = { shape: T.shape, color: nearCol(), rot: T.rot };
        } else {
          const sh = SHAPES[T.shape];
          if (sh.rot) {
            if (sh.mirror && rng.chance(0.5)) c = { shape: T.shape, color: T.color, rot: T.rot, mirror: true };
            else c = { shape: T.shape, color: T.color, rot: (T.rot + rng.pick([90, 180, 270])) % 360 };
          } else if (sims.length) { const s = rng.pick(sims); c = { shape: s, color: nearCol(), rot: 0 }; }
          else c = { shape: T.shape, color: nearCol(), rot: 0 };
        }
      } while ((same(c, T) || (stim && same(c, stim.s))) && guard++ < 20);
      if (same(c, T)) c = { shape: farShape(), color: otherCol(), rot: 0 };
      return c;
    }
    function makeBlock() {
      const n = 16, nt = rng.int(4, 6);
      let seq;
      for (let tries = 0; tries < 50; tries++) {
        seq = rng.shuffle(Array.from({ length: n }, (_, i) => i < nt));
        let ok = !seq[0], run = 0;
        for (const x of seq) { run = x ? run + 1 : 0; if (run > 2) ok = false; }
        if (ok) break;
      }
      return seq;
    }

    function setTarget(t) {
      target = t;
      miniWrap.textContent = '';
      miniWrap.append(shapeSvg(t));
      tgtBox.classList.remove('swap'); void tgtBox.offsetWidth; tgtBox.classList.add('swap');
    }

    function startBlock() {
      if (over) return;
      blockNo++;
      setTarget(pickTarget());
      block = makeBlock();
      intro = true; live = false;
      stimWrap.className = 'sh-stim out';
      const ov = el('div', { class: 'sh-intro' }, el('h3', {}, blockNo === 1 ? 'Your target' : 'New target!'), shapeSvg(target, 'sh-big'),
        el('p', {}, 'Tap only for this exact shape'));
      arena.append(ov);
      if (blockNo > 1) sfx.levelUp();
      clock.after(blockNo === 1 ? 1700 : 1400, () => { ov.remove(); intro = false; clock.after(250, nextStim); });
    }

    function nextStim() {
      if (over) return;
      if (!block.length) return startBlock();
      const isT = block.shift();
      const s = isT ? { ...target } : lure();
      stim = { s, isT, at: clock.now(), done: false };
      stimWrap.textContent = '';
      stimWrap.append(shapeSvg(s));
      stimWrap.className = 'sh-stim in';
      live = true;
      const me = stim;
      clock.after(showMs, () => { if (stim === me) stimWrap.className = 'sh-stim out'; });
      clock.after(windowMs, () => { resolve(me); nextStim(); });
    }

    function resolve(st) {
      if (st.done) return;
      st.done = true;
      if (st.isT) {
        targets++; missesN++;
        score = Math.max(0, score - 10);
        sfx.wrong(); feedback('bad', 'Missed!');
        floatText(arena, '−10', { y: '20%', color: 'var(--bf-danger)' });
      } else { lures++; crs++; }
      ctx.hud.setScore(score);
    }

    let fbTimer = null;
    function feedback(kind, text) {
      arena.classList.remove('hitflash', 'badflash');
      void arena.offsetWidth;
      arena.classList.add(kind === 'good' ? 'hitflash' : 'badflash');
      msg.textContent = text;
      msg.style.color = kind === 'good' ? 'var(--bf-success)' : 'var(--bf-danger)';
      const mine = fbTimer = {};
      clock.after(380, () => { if (fbTimer === mine) { arena.classList.remove('hitflash', 'badflash'); msg.textContent = ''; } });
    }

    function press() {
      if (over || intro || ctx.isPaused()) return;
      tapBtn.classList.remove('press'); void tapBtn.offsetWidth; tapBtn.classList.add('press');
      clock.after(120, () => tapBtn.classList.remove('press'));
      if (!live || !stim || stim.done) return;
      stim.done = true;
      const rt = clock.now() - stim.at;
      if (stim.isT) {
        targets++; hits++; rtSum += rt;
        const pts = 20 + Math.round(20 * Math.max(0, Math.min(1, 1 - (rt - 250) / (windowMs - 250))));
        score += pts;
        sfx.correct(); feedback('good', rt < 450 ? 'Lightning!' : 'Got it!');
        floatText(arena, '+' + pts, { y: '20%' });
      } else {
        lures++; fas++;
        score = Math.max(0, score - 15);
        sfx.wrong(); feedback('bad', 'Not the target');
        flash(stimWrap, 'bad');
        floatText(arena, '−15', { y: '20%', color: 'var(--bf-danger)' });
      }
      ctx.hud.setScore(score);
      ctx.hud.setInfo(`Hits ${hits}`);
    }

    const onKey = (e) => {
      if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); if (!e.repeat) press(); }
    };
    window.addEventListener('keydown', onKey);

    ctx.hud.setScore(0);
    startBlock();
    ctx.startTimer(60, () => {
      over = true; live = false;
      const hitRate = targets ? hits / targets : 0;
      const crRate = lures ? crs / lures : 0;
      ctx.finish({ score, accuracy: targets + lures ? (hitRate + crRate) / 2 : 0,
        stats: { hits, misses: missesN, falseTaps: fas, avgRtMs: hits ? Math.round(rtSum / hits) : 0 } });
    });

    return {
      destroy() { over = true; clock.destroy(); window.removeEventListener('keydown', onKey); },
    };
  },
};
