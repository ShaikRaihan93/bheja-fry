import { el, keypad, sfx, flash, floatText, byLevel } from '../js/game-kit.js';

const STYLE = `
.nr-field { position: relative; flex: 1; min-height: 150px; border-radius: var(--bf-radius-lg); overflow: hidden;
  background: linear-gradient(180deg, var(--bf-accent-soft), var(--bf-surface-2) 85%); box-shadow: inset 0 0 0 2px var(--bf-border); }
.nr-ground { position: absolute; left: 0; right: 0; bottom: 0; height: 6px; background: var(--bf-danger); opacity: .35; transition: opacity .2s; }
.nr-field.hit .nr-ground { opacity: 1; }
.nr-field.hit { animation: nr-hit .35s var(--bf-ease); }
.nr-lives { position: absolute; top: 8px; right: 10px; display: flex; gap: 4px; z-index: 2; font-size: 18px; }
.nr-lives span { color: var(--bf-danger); transition: transform .25s var(--bf-ease), opacity .25s; }
.nr-lives span.lost { opacity: .2; transform: scale(.7); filter: grayscale(1); }
.nr-streak { position: absolute; top: 8px; left: 12px; z-index: 2; font-size: 13px; font-weight: 800; color: var(--bf-accent); letter-spacing: .03em; }
.nr-drop { position: absolute; top: 0; transform: translate(-50%, 0); padding: 8px 14px; border-radius: 16px; white-space: nowrap;
  background: var(--bf-surface); color: var(--bf-text); box-shadow: 0 3px 0 var(--bf-border), var(--bf-shadow);
  font-family: var(--bf-font-display); font-weight: 800; font-size: clamp(22px, 6.4vw, 30px); line-height: 1.1; font-variant-numeric: tabular-nums;
  will-change: transform; }
.nr-drop.danger { box-shadow: 0 3px 0 var(--bf-danger), var(--bf-shadow); }
.nr-drop.pop { animation: nr-pop .3s var(--bf-ease) forwards; background: var(--bf-success); color: #fff; }
.nr-drop.land { animation: nr-land .4s var(--bf-ease) forwards; background: var(--bf-danger); color: #fff; }
.nr-pad { margin-top: 10px; }
.nr-pad .bf-key { min-height: 46px; }
.nr-pad .bf-display { min-height: 46px; font-size: 26px; }
.nr-pad .bf-display.bf-bad-flash { color: var(--bf-danger); }
@keyframes nr-pop { to { opacity: 0; scale: 1.5; } }
@keyframes nr-land { to { opacity: 0; scale: .7 1.2; } }
@keyframes nr-hit { 0%,100% { transform: translateY(0); } 30% { transform: translateY(4px); } 60% { transform: translateY(-2px); } }
@media (max-height: 620px) { .nr-pad .bf-key { min-height: 42px; } .nr-pad .bf-display { min-height: 40px; } }
`;

/** One arithmetic problem for the level. Returns { text, ans }. */
export function makeProblem(L, rng) {
  const r = (a, b) => rng.int(a, b);
  const ops = L <= 1 ? ['+'] : L <= 3 ? ['+', '-'] : L <= 5 ? ['+', '-', '×'] : ['+', '-', '×', '÷'];
  const weights = { '+': 1, '-': 1, '×': L >= 8 ? 1.4 : 1, '÷': L >= 8 ? 1.2 : 0.8 };
  let total = ops.reduce((s, o) => s + weights[o], 0), x = rng() * total, op = ops[0];
  for (const o of ops) { x -= weights[o]; if (x <= 0) { op = o; break; } }
  const addMax = Math.round(byLevel(L, 9, 99));
  const tblMax = L <= 5 ? Math.round(byLevel(L, 3, 9)) : 9 + Math.round(byLevel(L, 0, 3));
  let a, b, ans;
  if (op === '+') {
    if (L <= 2) { a = r(1, 9); b = r(1, 9); } else { a = r(2, addMax); b = r(2, Math.max(9, Math.round(addMax * 0.7))); }
    ans = a + b;
  } else if (op === '-') {
    a = r(L <= 3 ? 4 : 10, Math.max(10, addMax)); b = r(1, a - 1); ans = a - b;
  } else if (op === '×') {
    if (L >= 8 && rng.chance(0.55)) { a = r(11, L >= 10 ? 25 : 19); b = r(2, L >= 10 ? 9 : 6); }
    else { a = r(2, tblMax); b = r(2, Math.max(3, tblMax)); }
    if (rng.chance(0.5)) [a, b] = [b, a];
    ans = a * b;
  } else {
    b = r(2, tblMax); ans = L >= 9 && rng.chance(0.4) ? r(11, 19) : r(2, Math.max(3, tblMax)); a = b * ans;
  }
  const sym = op === '-' ? '−' : op;
  return { text: `${a} ${sym} ${b}`, ans };
}

export default {
  id: 'number-rush',
  title: 'Number Rush',
  category: 'MATH',
  durationSec: 60,
  scoreScale: 700,
  howTo: [
    'Sums fall from the top. Type the answer to pop one.',
    'Any falling sum counts, so go for the lowest first.',
    'Three landings and you’re out. Streaks speed things up!',
  ],
  mount(root, ctx) {
    const L = ctx.level, rng = ctx.rng;
    const baseFall = byLevel(L, 9, 6.5);           // seconds to fall the full height
    const maxDrops = L <= 2 ? 3 : 4;
    let drops = [], lives = 3, score = 0, streak = 0, best = 0, popped = 0, wrong = 0, landed = 0;
    let raf = 0, last = performance.now(), spawnIn = 0.3, over = false, nextX = 0;
    const timeouts = new Set();
    const later = (fn, ms) => { const t = setTimeout(() => { timeouts.delete(t); fn(); }, ms); timeouts.add(t); };

    const livesEl = el('div', { class: 'nr-lives' }, [0, 1, 2].map(() => el('span', {}, '♥')));
    const streakEl = el('div', { class: 'nr-streak' });
    const field = el('div', { class: 'nr-field' }, el('div', { class: 'nr-ground' }), livesEl, streakEl);
    const padWrap = el('div', { class: 'nr-pad' });
    root.append(el('style', {}, STYLE), field, padWrap);

    const fallTime = () => Math.max(2.8, baseFall / (1 + Math.min(streak, 25) * 0.035));
    const mult = () => 1 + Math.min(4, Math.floor(streak / 5)) * 0.5;

    function spawn() {
      let p, tries = 0;
      do { p = makeProblem(L, rng); tries++; }
      while (tries < 20 && drops.some((d) => d.ans === p.ans || String(d.ans).startsWith(String(p.ans)) || String(p.ans).startsWith(String(d.ans))));
      // spread across lanes, avoiding the last one used
      const lanes = [22, 50, 78];
      let lane; do { lane = rng.int(0, 2); } while (lane === nextX && rng.chance(0.85));
      nextX = lane;
      const node = el('div', { class: 'nr-drop', style: { left: lanes[lane] + '%' } }, p.text);
      field.append(node);
      drops.push({ ...p, node, y: -50, speed: 1 / fallTime() });
    }

    function setStreak() {
      streakEl.textContent = streak >= 3 ? `🔥 ${streak}  ×${mult()}` : '';
      ctx.hud.setInfo(streak >= 3 ? `Streak ${streak}` : '');
    }

    function pop(d) {
      drops = drops.filter((x) => x !== d);
      streak++; best = Math.max(best, streak); popped++;
      const pts = Math.round(10 * mult());
      score += pts; ctx.hud.setScore(score);
      d.node.classList.add('pop');
      sfx.correct();
      floatText(field, `+${pts}`, { x: d.node.style.left, y: Math.max(10, d.y) + 'px' });
      later(() => d.node.remove(), 320);
      setStreak();
      if (!drops.length) spawnIn = Math.min(spawnIn, 0.25);
    }

    function land(d) {
      drops = drops.filter((x) => x !== d);
      landed++; lives--; streak = 0; setStreak();
      d.node.classList.add('land');
      later(() => d.node.remove(), 420);
      sfx.wrong();
      field.classList.remove('hit'); void field.offsetWidth; field.classList.add('hit');
      livesEl.children[2 - lives]?.classList.add('lost');
      if (lives <= 0) end();
    }

    const pad = keypad(padWrap, {
      maxLength: 4,
      submitLabel: 'Go',
      onChange: (v) => {
        if (over || !v) return;
        const hit = drops.find((d) => String(d.ans) === v);
        const prefixOfOther = drops.some((d) => String(d.ans) !== v && String(d.ans).startsWith(v));
        if (hit && !prefixOfOther) { pop(hit); pad.clear(); return; }
        const maxLen = Math.max(1, ...drops.map((d) => String(d.ans).length));
        if (!hit && !prefixOfOther && v.length >= maxLen) miss();
      },
      onSubmit: (v) => {
        if (over) return;
        const hit = drops.find((d) => String(d.ans) === v);
        if (hit) { pop(hit); pad.clear(); } else miss();
      },
    });

    function miss() {
      wrong++; streak = 0; setStreak();
      sfx.wrong(); flash(pad.display, 'bad');
      later(() => pad.clear(), 160);
    }

    function frame(now) {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      if (ctx.isPaused() || over) return;
      const h = field.clientHeight;
      spawnIn -= dt;
      if (spawnIn <= 0 && drops.length < maxDrops) {
        spawn();
        spawnIn = fallTime() / (L <= 2 ? 2.6 : 3.1) * (0.85 + rng() * 0.3);
      }
      for (const d of drops.slice()) {
        const bh = d.node.offsetHeight || 44;
        const travel = h - bh - 6;
        d.y = Math.min(travel, d.y + d.speed * travel * dt);
        d.node.style.transform = `translate(-50%, ${d.y}px)`;
        d.node.classList.toggle('danger', d.y > travel * 0.7);
        if (d.y >= travel) land(d);
      }
    }
    raf = requestAnimationFrame(frame);

    function end() {
      if (over) return;
      over = true;
      later(() => ctx.finish({
        score,
        accuracy: popped / Math.max(1, popped + wrong + landed),
        stats: { popped, wrong, landed, bestStreak: best },
      }), lives <= 0 ? 600 : 0);
    }
    ctx.startTimer(60, end);

    return {
      resume() { last = performance.now(); },
      destroy() {
        cancelAnimationFrame(raf);
        timeouts.forEach(clearTimeout); timeouts.clear();
        pad.destroy();
      },
    };
  },
};
