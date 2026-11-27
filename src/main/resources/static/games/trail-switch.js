// Trail Switch: tap circles alternating number → letter (1-A-2-B-3-C…) as fast as you can.
import { el, sfx, flash, floatText, byLevel } from '../js/game-kit.js';

const LETTERS = 'ABCDEFGHIJKLMNOP';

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
    cancel(task) { tasks.delete(task); },
    destroy() { dead = true; cancelAnimationFrame(raf); tasks.clear(); },
  };
}

const CSS = `
.ts { flex: 1; min-height: 0; display: flex; flex-direction: column; gap: 10px; }
.ts-next { display: flex; align-items: center; justify-content: center; gap: 8px; font-size: 14px; color: var(--bf-text-muted); min-height: 32px; }
.ts-seq { display: inline-flex; gap: 4px; align-items: center; }
.ts-seq span { min-width: 26px; height: 26px; padding: 0 4px; border-radius: 99px; display: grid; place-items: center; font-weight: 700; font-size: 13px;
  background: var(--bf-surface); box-shadow: inset 0 0 0 2px var(--bf-border); color: var(--bf-text-muted); }
.ts-seq span.now { background: var(--bf-accent); color: #fff; box-shadow: none; }
.ts-seq i { font-style: normal; opacity: .6; }
.ts-board { position: relative; flex: 1; min-height: 0; border-radius: var(--bf-radius-lg); background: var(--bf-surface-2);
  box-shadow: inset 0 0 0 2px var(--bf-border); overflow: hidden; touch-action: manipulation; transition: opacity .25s var(--bf-ease); }
.ts-board.fade { opacity: 0; }
.ts-svg { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; }
.ts-svg line { stroke: var(--bf-accent); stroke-width: 5; stroke-linecap: round; opacity: .55; }
.ts-dot { position: absolute; border-radius: 50%; border: 0; padding: 0; background: var(--bf-surface); color: var(--bf-text);
  box-shadow: inset 0 0 0 2.5px var(--bf-border), 0 3px 0 var(--bf-border); font-family: var(--bf-font-display); font-weight: 800;
  display: grid; place-items: center; cursor: pointer; user-select: none; line-height: 1; touch-action: manipulation;
  transition: background .15s, color .15s, box-shadow .15s, transform .1s; animation: ts-in .3s var(--bf-ease) backwards; }
.ts-dot::before { content: ''; position: absolute; inset: -5px; border-radius: 50%; }
.ts-dot:active { transform: scale(.94); }
.ts-dot.done { background: var(--bf-accent); color: #fff; box-shadow: 0 3px 0 rgba(0,0,0,.2); }
.ts-dot.last { box-shadow: 0 0 0 5px var(--bf-accent-soft), 0 3px 0 rgba(0,0,0,.2); }
.ts-dot.bad { background: var(--bf-danger-soft); color: var(--bf-danger); box-shadow: inset 0 0 0 2.5px var(--bf-danger); }
.ts-dot.hint { animation: ts-hint 1s var(--bf-ease) infinite; }
@keyframes ts-in { from { transform: scale(0); opacity: 0; } to { transform: scale(1); opacity: 1; } }
@keyframes ts-hint { 0%, 100% { box-shadow: inset 0 0 0 2.5px var(--bf-accent), 0 0 0 0 var(--bf-accent-soft); } 50% { box-shadow: inset 0 0 0 2.5px var(--bf-accent), 0 0 0 8px var(--bf-accent-soft); } }
`;

export default {
  id: 'trail-switch',
  title: 'Trail Switch',
  category: 'EXECUTIVE',
  durationSec: 75,
  scoreScale: 1000,
  howTo: [
    'Tap the circles in order, switching between numbers and letters: 1 → A → 2 → B → 3 → C…',
    'Wrong taps cost 2 seconds. Clear a board for a bonus.',
    'On a keyboard you can type the next label instead.',
  ],
  mount(root, ctx) {
    const { level: L, rng } = ctx;
    const n = Math.round(byLevel(L, 8, 24) / 2) * 2;
    const label = (k) => (k % 2 === 0 ? String(k / 2 + 1) : LETTERS[(k - 1) / 2]);
    const clock = makeClock(ctx);

    root.append(el('style', {}, CSS));
    const seqEl = el('span', { class: 'ts-seq' });
    const nextBar = el('div', { class: 'ts-next' }, 'Next', seqEl);
    const board = el('div', { class: 'ts-board' });
    root.append(el('div', { class: 'ts' }, nextBar, board));

    let dots = [], svg = null, d = 44, nextK = 0, boardsDone = 0, done = false, locked = true;
    let score = 0, correctTaps = 0, wrongTaps = 0, lastTapAt = 0, tapTimes = [], hintTask = null, typed = '', typedTask = null;

    function place(w, h) {
      // circle size from the available area, then rejection-sample positions (fractions) without overlap
      d = Math.max(40, Math.min(56, Math.sqrt((w * h) / n) * 0.55));
      for (let attempt = 0; attempt < 12; attempt++) {
        const min = d * 1.22, pad = 6;
        const pts = [];
        let ok = true;
        for (let k = 0; k < n && ok; k++) {
          let placed = false;
          for (let tries = 0; tries < 400; tries++) {
            const x = pad + d / 2 + rng() * (w - d - 2 * pad);
            const y = pad + d / 2 + rng() * (h - d - 2 * pad);
            if (pts.every((p) => (p.x - x) ** 2 + (p.y - y) ** 2 >= min * min)) { pts.push({ x, y }); placed = true; break; }
          }
          ok = placed;
        }
        if (ok) return pts.map((p) => ({ fx: (p.x - d / 2) / (w - d), fy: (p.y - d / 2) / (h - d) }));
        d = Math.max(34, d * 0.94);
      }
      // fallback: jittered grid
      const cols = Math.ceil(Math.sqrt((n * w) / h)), rows = Math.ceil(n / cols);
      return rng.shuffle(Array.from({ length: cols * rows }, (_, i) => i)).slice(0, n)
        .map((i) => ({ fx: ((i % cols) + 0.5) / cols * 0.9 + 0.05, fy: (Math.floor(i / cols) + 0.5) / rows * 0.9 + 0.05 }));
    }

    function layout() {
      const w = board.clientWidth, h = board.clientHeight;
      if (!w || !h) return;
      const centre = (dot) => ({ x: d / 2 + dot.fx * (w - d), y: d / 2 + dot.fy * (h - d) });
      for (const dot of dots) {
        const c = centre(dot);
        Object.assign(dot.node.style, { left: `${c.x - d / 2}px`, top: `${c.y - d / 2}px`, width: `${d}px`, height: `${d}px`,
          fontSize: `${Math.round(d * 0.42)}px` });
      }
      svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
      svg.querySelectorAll('line').forEach((ln) => {
        const a = centre(dots[+ln.dataset.a]), b = centre(dots[+ln.dataset.b]);
        ln.setAttribute('x1', a.x); ln.setAttribute('y1', a.y); ln.setAttribute('x2', b.x); ln.setAttribute('y2', b.y);
      });
    }

    function renderSeq() {
      const items = [];
      for (let k = Math.max(0, nextK - 1); k < Math.min(n, nextK + 3); k++) {
        if (items.length) items.push(el('i', {}, '→'));
        items.push(el('span', { class: k === nextK ? 'now' : '', style: k < nextK ? { opacity: '.45' } : null }, label(k)));
      }
      seqEl.replaceChildren(...items);
      ctx.hud.setInfo(`Board ${boardsDone + 1} · ${nextK}/${n}`);
    }

    function newBoard() {
      const w = board.clientWidth, h = board.clientHeight;
      const pos = place(w, h);
      svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.setAttribute('class', 'ts-svg');
      dots = pos.map((p, k) => {
        const node = el('button', { class: 'ts-dot', type: 'button', 'aria-label': label(k), style: { animationDelay: `${Math.min(300, k * 15)}ms` },
          onpointerdown: (e) => { e.preventDefault(); tap(k); } }, label(k));
        return { ...p, node };
      });
      board.replaceChildren(svg, ...dots.map((x) => x.node));
      nextK = 0;
      layout();
      board.classList.remove('fade');
      renderSeq();
      lastTapAt = clock.now();
      locked = false;
      armHint();
    }

    function armHint() {
      if (hintTask) clock.cancel(hintTask);
      dots.forEach((x) => x.node.classList.remove('hint'));
      if (L <= 4 || nextK === 0) {
        hintTask = clock.after(nextK === 0 ? 2500 : 4000, () => { if (!done && dots[nextK]) dots[nextK].node.classList.add('hint'); });
      }
    }

    function tap(k) {
      if (locked || done || ctx.isPaused()) return;
      const dot = dots[k];
      if (k < nextK) return;                       // already on the trail
      if (k !== nextK) {
        wrongTaps++;
        sfx.wrong();
        dot.node.classList.add('bad');
        flash(dot.node, 'bad');
        clock.after(420, () => dot.node.classList.remove('bad'));
        timer.add(-2);
        floatText(board, '−2s', { x: dot.node.style.left, y: dot.node.style.top, color: 'var(--bf-danger)' });
        return;
      }
      const now = clock.now();
      tapTimes.push(now - lastTapAt); lastTapAt = now;
      correctTaps++;
      sfx.tap();
      dots.forEach((x) => x.node.classList.remove('last'));
      dot.node.classList.add('done', 'last');
      if (k > 0) {
        const ln = document.createElementNS('http://www.w3.org/2000/svg', 'line');
        ln.dataset.a = k - 1; ln.dataset.b = k;
        svg.append(ln);
        layout();
      }
      score += 10;
      nextK++;
      if (nextK >= n) {
        locked = true;
        const bonus = n * 5;
        score += bonus;
        boardsDone++;
        sfx.correct();
        flash(board, 'good');
        floatText(root, `Board clear! +${bonus}`, { y: '45%' });
        if (hintTask) clock.cancel(hintTask);
        clock.after(650, () => board.classList.add('fade'));
        clock.after(900, () => { if (!done) newBoard(); });
      } else {
        armHint();
      }
      ctx.hud.setScore(score);
      renderSeq();
    }

    // physical keyboard: type the next label (numbers above 9 take two digits)
    const onKey = (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
      if (!/^[0-9a-zA-Z]$/.test(e.key)) return;
      e.preventDefault();
      if (locked || done || ctx.isPaused()) return;
      typed += e.key.toUpperCase();
      if (typedTask) clock.cancel(typedTask);
      const want = label(nextK);
      if (typed === want) { typed = ''; tap(nextK); return; }
      if (want.startsWith(typed)) { typedTask = clock.after(1200, () => { typed = ''; }); return; }
      const k = dots.findIndex((x, i) => i > nextK && label(i) === typed);
      typed = '';
      if (k >= 0) tap(k);
      else { wrongTaps++; sfx.wrong(); flash(seqEl, 'bad'); timer.add(-2); }
    };
    window.addEventListener('keydown', onKey);

    const ro = new ResizeObserver(() => { if (svg) layout(); });
    ro.observe(board);

    function end() {
      if (done) return;
      done = true;
      const total = correctTaps + wrongTaps;
      const avg = tapTimes.length ? tapTimes.reduce((a, b) => a + b, 0) / tapTimes.length : 0;
      ctx.finish({
        score,
        accuracy: total ? correctTaps / total : 0,
        stats: { boards: boardsDone, circles: n, wrongTaps, avgTapMs: Math.round(avg) },
      });
    }

    ctx.hud.setScore(0);
    const timer = ctx.startTimer(75, end);
    // wait one frame so the board has its final size
    requestAnimationFrame(() => { if (!done) newBoard(); });

    return {
      destroy() {
        done = true;
        clock.destroy();
        timer.stop();
        ro.disconnect();
        window.removeEventListener('keydown', onKey);
      },
    };
  },
};
