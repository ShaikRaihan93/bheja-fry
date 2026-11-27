// Spot the Thinking Trap: read an everyday moment and its inner thought, name the trap, see a kinder reframe.
import { el, sfx, flash, floatText, byLevel } from '../js/game-kit.js';
import { TRAPS, CONFUSABLE, SCENARIOS } from './data/thinking-traps.js';

const ROUNDS = 10;
const TRAP_BY_ID = Object.fromEntries(TRAPS.map((t) => [t.id, t]));
const DIFF_MULT = { 1: 1, 2: 1.2, 3: 1.4 };

const CSS = `
.tt-wrap { flex: 1; min-height: 0; overflow-y: auto; display: flex; flex-direction: column; gap: 14px; padding-bottom: 8px; }
.tt-card { display: flex; flex-direction: column; gap: 10px; }
.tt-meta { display: flex; justify-content: space-between; align-items: center; font-size: 12px; font-weight: 700; letter-spacing: .06em;
  text-transform: uppercase; color: var(--bf-text-muted); }
.tt-diff { display: inline-flex; gap: 3px; }
.tt-diff i { width: 7px; height: 7px; border-radius: 50%; background: var(--bf-border); }
.tt-diff i.on { background: var(--bf-accent); }
.tt-sit { margin: 0; font-size: clamp(15px, 4.2vw, 17px); line-height: 1.45; color: var(--bf-text); }
.tt-thought { position: relative; margin: 4px 0 0; padding: 14px 16px; border-radius: 18px 18px 18px 4px; background: var(--bf-accent-soft);
  color: var(--bf-text); font-family: var(--bf-font-display); font-weight: 600; font-size: clamp(17px, 5vw, 21px); line-height: 1.3; }
.tt-thought::before { content: 'Inner voice'; display: block; font-family: var(--bf-font-body); font-size: 11px; font-weight: 700; letter-spacing: .06em;
  text-transform: uppercase; color: var(--bf-accent); margin-bottom: 4px; }
.tt-q { margin: 2px 0 0; text-align: center; font-size: 14px; color: var(--bf-text-muted); }
.tt-choices .bf-choice { font-size: clamp(14px, 4vw, 16px); min-height: 58px; line-height: 1.2; position: relative; }
.tt-choices .bf-choice kbd { position: absolute; top: 4px; left: 8px; font: 600 10px var(--bf-font-body); color: var(--bf-text-muted); opacity: .8; }
.tt-choices .bf-choice:disabled { cursor: default; }
.tt-choices .bf-choice.dim { opacity: .5; }
.tt-choices .bf-choice:focus-visible { outline: 3px solid var(--bf-accent); outline-offset: 2px; }
.tt-feedback { display: flex; flex-direction: column; gap: 8px; animation: bf-fade .3s var(--bf-ease); }
.tt-verdict { font-weight: 700; font-size: 15px; }
.tt-verdict.good { color: var(--bf-success); }
.tt-verdict.bad { color: var(--bf-text); }
.tt-explain { font-size: 14px; color: var(--bf-text-muted); margin: 0; }
.tt-reframe { padding: 12px 14px; border-radius: var(--bf-radius); background: var(--bf-surface-2); border-left: 4px solid var(--bf-accent); margin: 0;
  font-size: 15px; line-height: 1.45; }
.tt-reframe b { display: block; font-size: 11px; letter-spacing: .06em; text-transform: uppercase; color: var(--bf-accent); margin-bottom: 2px; }
.tt-next { align-self: stretch; }
.tt-foot { margin-top: auto; text-align: center; font-size: 12px; color: var(--bf-text-muted); }
`;

export default {
  id: 'thinking-traps',
  title: 'Spot the Thinking Trap',
  category: 'MIND',
  durationSec: 120,
  scoreScale: 1500,
  howTo: [
    'Read a small everyday moment and the inner thought that pops up.',
    'Pick the thinking trap it shows. Then read a kinder way to see it.',
    'For practice and wellbeing, not a medical treatment.',
  ],
  mount(root, ctx) {
    const { rng, level } = ctx;
    const rounds = pickRounds(rng, level);
    let idx = 0, score = 0, correct = 0, streak = 0, bestStreak = 0;
    let answered = false, shownAt = 0, pausedAt = 0, pausedTotal = 0, choiceBtns = [], nextBtn = null, currentOpts = [];
    let destroyed = false;
    const timeouts = new Set();
    const later = (fn, ms) => { const id = setTimeout(() => { timeouts.delete(id); if (!destroyed) fn(); }, ms); timeouts.add(id); };

    root.append(el('style', {}, CSS));
    const wrap = el('div', { class: 'tt-wrap' });
    root.append(wrap);
    ctx.hud.setScore(0);

    function render() {
      const sc = rounds[idx];
      answered = false;
      ctx.hud.setInfo(`${idx + 1}/${ROUNDS}`);
      currentOpts = options(sc);
      choiceBtns = currentOpts.map((id, i) => el('button', {
        class: 'bf-choice', type: 'button', 'aria-label': TRAP_BY_ID[id].name,
        onclick: () => answer(i),
      }, el('kbd', { 'aria-hidden': 'true' }, i + 1), TRAP_BY_ID[id].name));
      wrap.replaceChildren(
        el('div', { class: 'bf-card tt-card' },
          el('div', { class: 'tt-meta' }, el('span', {}, `Moment ${idx + 1}`),
            el('span', { class: 'tt-diff', title: 'Difficulty', 'aria-label': `Difficulty ${sc.d} of 3` },
              [1, 2, 3].map((n) => el('i', { class: n <= sc.d ? 'on' : '' })))),
          el('p', { class: 'tt-sit' }, sc.s),
          el('p', { class: 'tt-thought' }, `“${sc.t}”`)),
        el('p', { class: 'tt-q' }, 'Which thinking trap is this?'),
        el('div', { class: 'bf-choices tt-choices' }, choiceBtns),
        el('div', { class: 'tt-foot' }, 'Everyone falls into these. Spotting them is the skill.'),
      );
      wrap.scrollTop = 0;
      shownAt = performance.now(); pausedTotal = 0; pausedAt = 0;
    }

    function options(sc) {
      const others = TRAPS.map((t) => t.id).filter((id) => id !== sc.trap);
      const hardP = byLevel(level, 0.15, 0.85) + (sc.d - 1) * 0.15;
      const picks = [];
      for (const c of rng.shuffle(CONFUSABLE[sc.trap] || [])) {
        if (picks.length < 2 && rng.chance(hardP)) picks.push(c);
      }
      for (const o of rng.shuffle(others)) { if (picks.length >= 3) break; if (!picks.includes(o)) picks.push(o); }
      return rng.shuffle([sc.trap, ...picks]);
    }

    function answer(i) {
      if (answered || ctx.isPaused()) return;
      answered = true;
      const sc = rounds[idx];
      const pickedId = currentOpts[i];
      const ok = pickedId === sc.trap;
      const secs = (performance.now() - shownAt - pausedTotal) / 1000;
      choiceBtns.forEach((b, j) => {
        b.disabled = true;
        if (currentOpts[j] === sc.trap) b.classList.add('good');
        else if (j === i) b.classList.add('bad');
        else b.classList.add('dim');
      });
      if (ok) {
        correct++; streak++; bestStreak = Math.max(bestStreak, streak);
        const speed = Math.round(50 * Math.min(1, Math.max(0, (20 - secs) / 16)));
        const pts = Math.round((100 + speed) * DIFF_MULT[sc.d]) + Math.min(50, (streak - 1) * 10);
        score += pts;
        ctx.hud.setScore(score);
        sfx.correct(); flash(choiceBtns[i], 'good');
        floatText(root, '+' + pts, { y: '30%' });
      } else {
        streak = 0;
        sfx.wrong(); flash(choiceBtns[i], 'bad');
      }
      const trap = TRAP_BY_ID[sc.trap];
      const last = idx === ROUNDS - 1;
      nextBtn = el('button', { class: 'bf-btn tt-next', type: 'button', onclick: next }, last ? 'See how you did' : 'Next moment');
      const fb = el('div', { class: 'bf-card tt-feedback', role: 'status' },
        el('div', { class: 'tt-verdict ' + (ok ? 'good' : 'bad') },
          ok ? `Yes! ${trap.name}.` : `This one is ${trap.name.toLowerCase()}. Tricky, they overlap a lot.`),
        el('p', { class: 'tt-explain' }, trap.explain),
        el('p', { class: 'tt-reframe' }, el('b', {}, 'A kinder thought'), sc.r),
        nextBtn);
      wrap.querySelector('.tt-foot')?.remove();
      wrap.append(fb);
      later(() => { fb.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); nextBtn?.focus({ preventScroll: true }); }, 60);
    }

    function next() {
      if (!answered || ctx.isPaused()) return;
      sfx.tap();
      idx++;
      if (idx >= ROUNDS) {
        ctx.finish({ score, accuracy: correct / ROUNDS, stats: { correct, rounds: ROUNDS, bestStreak } });
        return;
      }
      render();
    }

    const onKey = (e) => {
      if (ctx.isPaused() || e.ctrlKey || e.metaKey || e.altKey) return;
      if (!answered && /^[1-4]$/.test(e.key)) { e.preventDefault(); answer(Number(e.key) - 1); }
      else if (answered && (e.key === 'Enter' || e.key === ' ') && document.activeElement !== nextBtn) { e.preventDefault(); next(); }
    };
    window.addEventListener('keydown', onKey);

    render();

    return {
      pause() { pausedAt = performance.now(); },
      resume() { if (pausedAt) { pausedTotal += performance.now() - pausedAt; pausedAt = 0; } },
      destroy() {
        destroyed = true;
        window.removeEventListener('keydown', onKey);
        timeouts.forEach(clearTimeout); timeouts.clear();
      },
    };
  },
};

/** Pick ROUNDS scenarios suited to the level, with variety in traps. */
function pickRounds(rng, level) {
  // weights for difficulty 1/2/3 by level
  const w1 = byLevel(level, 0.7, 0.1), w3 = byLevel(level, 0.05, 0.5), w2 = Math.max(0.1, 1 - w1 - w3);
  const want = () => { const x = rng() * (w1 + w2 + w3); return x < w1 ? 1 : x < w1 + w2 ? 2 : 3; };
  const pool = rng.shuffle(SCENARIOS);
  const used = new Set(), trapCount = {};
  const out = [];
  while (out.length < ROUNDS) {
    const d = want();
    let pick = pool.find((s) => !used.has(s) && s.d === d && (trapCount[s.trap] || 0) < 1)
      || pool.find((s) => !used.has(s) && (trapCount[s.trap] || 0) < 1)
      || pool.find((s) => !used.has(s));
    used.add(pick); trapCount[pick.trap] = (trapCount[pick.trap] || 0) + 1;
    out.push(pick);
  }
  return out;
}
