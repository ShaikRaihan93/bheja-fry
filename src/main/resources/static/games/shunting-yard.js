import { el, sfx, flash, floatText, createClock } from '../js/game-kit.js';

const CSS = `
.sy { flex: 1; min-height: 0; display: flex; flex-direction: column; justify-content: center; gap: 12px; max-width: 500px; width: 100%; margin: 0 auto; position: relative; }
.sy-info { display: flex; justify-content: space-between; font-weight: 700; font-size: 16px; font-variant-numeric: tabular-nums; }
.sy-track { appearance: none; text-align: left; width: 100%; border: 2px solid transparent; border-radius: 8px; background: var(--bf-surface); padding: 8px 10px 14px; cursor: pointer; color: inherit; }
.sy-track.sel { border-color: var(--bf-accent); } .sy-track.can { border: 2px dashed var(--bf-accent); }
.sy-track.out { background: none; cursor: default; }
.sy-track small { display: block; font-size: 14px; font-weight: 600; color: var(--bf-text-muted); margin-bottom: 6px; }
.sy-rail { height: 52px; display: flex; gap: 4px; align-items: flex-end; justify-content: flex-end; position: relative; padding: 0 6px 6px; }
.sy-rail::after { content: ""; position: absolute; left: 0; right: 0; bottom: -4px; height: 10px; border-top: 3px solid var(--bf-text);
  background: repeating-linear-gradient(90deg, color-mix(in srgb, var(--bf-text) 45%, transparent) 0 6px, transparent 6px 16px); }
.sy-c { width: min(52px, 12.4%); height: 40px; border-radius: 5px 5px 2px 2px; background: #1B3F8B; color: #fff; display: grid; place-items: center; font: 800 20px var(--bf-font-display);
  border-top: 5px solid #C9D4EA; flex: none; }
.sy-c.next { background: #B3261E; border-top-color: #F3C6C1; }
.sy-track.sel .sy-c:last-child { transform: translateY(-6px); }
.sy-c.in { animation: sy-in .22s ease-out; }
@keyframes sy-in { from { transform: translateX(-24px); opacity: .2; } }
.sy-hint { min-height: 24px; text-align: center; color: var(--bf-text-muted); font-size: 15px; margin: 0; }
`;
const COACHES = [3, 4, 4, 5, 5, 5, 6, 6, 6, 7];
const MIN_PAR = [1, 2, 3, 3, 4, 5, 5, 6, 7, 8];
const YARDS = 5, LIMIT = 150;

/** tracks[0] = arrivals, [1] and [2] = sidings; the last item of each is the coach at the open end. */
function settle(tracks, next) {
  let t = tracks.map((x) => x.slice());
  for (;;) { const i = t.findIndex((x) => x[x.length - 1] === next); if (i < 0) return [t, next]; t[i].pop(); next++; }
}
/** Fewest sideways moves needed, by breadth-first search. */
export function par(order) {
  const n = order.length;
  let [t, next] = settle([order, [], []], 1);
  let frontier = [[t, next]], moves = 0;
  const seen = new Set([JSON.stringify(t)]);
  while (frontier.length) {
    const nextFrontier = [];
    for (const [s, k] of frontier) {
      if (k > n) return moves;
      for (let a = 0; a < 3; a++) for (let b = 1; b < 3; b++) {
        if (a === b || !s[a].length) continue;
        const c = s.map((x) => x.slice()); c[b].push(c[a].pop());
        const [u, k2] = settle(c, k), key = JSON.stringify(u);
        if (!seen.has(key)) { seen.add(key); nextFrontier.push([u, k2]); }
      }
    }
    frontier = nextFrontier; moves++;
  }
  return moves;
}

export default {
  id: 'shunting-yard',
  title: 'Shunting Yard',
  category: 'EXECUTIVE',
  durationSec: LIMIT,
  scoreScale: 1200,
  howTo: [
    'Send the coaches out in order: 1 first, then 2, 3 and so on.',
    'Only the coach at the right-hand end of a track can move. Tap a track, then tap the siding to park it on.',
    'The next coach leaves by itself once nothing blocks it. Plan ahead and use the fewest moves.',
  ],

  mount(root, ctx) {
    const rng = ctx.rng, L = ctx.level, clock = createClock(ctx);
    const n = COACHES[L - 1] || 5;
    let score = 0, yard = 0, effs = [], tracks, next, moves, best, order, sel = -1, busy = true, over = false, landed = -1;

    const info = el('div', { class: 'sy-info' }), hint = el('p', { class: 'sy-hint', 'aria-live': 'polite' });
    const NAMES = ['Arrivals', 'Siding A', 'Siding B'];
    const rails = NAMES.map(() => el('div', { class: 'sy-rail' }));
    const btns = NAMES.map((name, i) => el('button', { type: 'button', class: 'sy-track', onclick: () => tap(i) }, el('small', {}, name), rails[i]));
    const outRail = el('div', { class: 'sy-rail', style: { justifyContent: 'flex-start' } });
    const wrap = el('div', { class: 'sy' }, info, el('div', { class: 'sy-track out' }, el('small', {}, 'Departed'), outRail), btns, hint,
      el('button', { type: 'button', class: 'bf-btn secondary', onclick: restart }, 'Start this yard again'));
    root.append(el('style', {}, CSS), wrap);

    function draw() {
      info.replaceChildren(el('span', {}, `Yard ${yard} of ${YARDS}`), el('span', {}, `${moves} moves, best is ${best}`));
      tracks.forEach((t, i) => {
        rails[i].replaceChildren(...t.map((c, k) => el('span', { class: 'sy-c' + (c === next ? ' next' : '') + (i === landed && k === t.length - 1 ? ' in' : '') }, c)));
        btns[i].classList.toggle('sel', i === sel);
        btns[i].classList.toggle('can', sel >= 0 && i !== sel && i > 0);
        btns[i].setAttribute('aria-label', `${NAMES[i]}: ${t.length ? 'coaches ' + t.join(', ') : 'empty'}`);
      });
      outRail.replaceChildren(...Array.from({ length: next - 1 }, (_, i) => el('span', { class: 'sy-c' }, i + 1)));
      hint.textContent = busy ? '' : sel >= 0 ? `Park coach ${tracks[sel][tracks[sel].length - 1]} on a siding` : `Coach ${next} leaves next`;
    }
    function newYard() {
      if (over) return;
      if (yard === YARDS) return end();
      yard++;
      const want = MIN_PAR[L - 1] || 4;
      let top = null;
      for (let i = 0; i < 24; i++) {
        const o = rng.shuffle(Array.from({ length: n }, (_, k) => k + 1)), p = par(o);
        if (!top || Math.abs(p - want) < Math.abs(top.p - want)) top = { o, p };
        if (p === want) break;
      }
      order = top.o; best = Math.max(1, top.p);
      moves = 0; reset();
    }
    function reset() { [tracks, next] = settle([order, [], []], 1); sel = -1; landed = -1; busy = false; draw(); }
    function restart() { if (busy || over || ctx.isPaused()) return; sfx.tap(); reset(); }   // moves already made still count

    function tap(i) {
      if (busy || over || ctx.isPaused()) return;
      if (sel < 0 || sel === i || i === 0) {
        if (!tracks[i].length) { flash(btns[i], 'bad'); return; }
        sel = sel === i ? -1 : i; landed = -1; sfx.tap(); draw(); return;
      }
      tracks[i].push(tracks[sel].pop());
      moves++; sel = -1; landed = i; busy = true; sfx.tap(); draw();
      clock.after(240, depart);
    }
    function depart() {
      const i = tracks.findIndex((t) => t[t.length - 1] === next);
      landed = -1;
      if (i >= 0) { tracks[i].pop(); next++; sfx.tick(); draw(); clock.after(200, depart); return; }
      if (next > n) return solved();
      busy = false; draw();
    }
    function solved() {
      const eff = Math.min(1, best / Math.max(1, moves));
      effs.push(eff);
      const pts = Math.round((200 + L * 20) * (0.4 + 0.6 * eff));
      score += pts; ctx.hud.setScore(score);
      sfx.correct(); floatText(wrap, `+${pts}`); draw();
      hint.textContent = moves <= best ? 'Perfect! Fewest moves possible.' : `Train made up in ${moves} moves. Best is ${best}.`;
      clock.after(1300, newYard);
    }
    function end() {
      if (over) return;
      over = true;
      ctx.finish({ score, accuracy: effs.reduce((a, b) => a + b, 0) / Math.max(1, Math.min(YARDS, effs.length + (effs.length < YARDS ? 1 : 0))),
        stats: { yards: effs.length, perfect: effs.filter((e) => e === 1).length } });
    }
    ctx.startTimer(LIMIT, end);
    newYard();
    return { destroy() { over = true; clock.destroy(); } };
  },
};
