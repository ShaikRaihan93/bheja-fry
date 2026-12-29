import { el, sfx, flash, floatText, createClock } from '../js/game-kit.js';
import { GROUPS } from './data/odd-coach-out.js';

const CSS = `
.oc { flex: 1; min-height: 0; display: flex; flex-direction: column; justify-content: center; gap: 16px; max-width: 460px; width: 100%; margin: 0 auto; }
.oc h2 { margin: 0; text-align: center; font: 800 24px/1.2 var(--bf-font-display); }
.oc-train { display: grid; gap: 10px; position: relative; }
.oc-coach { min-height: 66px; border: 0; border-radius: 8px 8px 3px 3px; background: #1B3F8B; color: #fff; font: 800 clamp(20px, 6vw, 25px) var(--bf-font-display); cursor: pointer;
  border-top: 7px solid #C9D4EA; border-bottom: 5px solid #11285A; animation: oc-in .28s ease-out backwards; }
.oc-coach:nth-child(2) { animation-delay: .04s; } .oc-coach:nth-child(3) { animation-delay: .08s; } .oc-coach:nth-child(4) { animation-delay: .12s; }
.oc-coach:active { filter: brightness(1.15); }
.oc-coach.good { background: #0F7A41; border-bottom-color: #084625; } .oc-coach.bad { background: #B3261E; border-bottom-color: #6E130D; }
@keyframes oc-in { from { transform: translateX(-60px); opacity: 0; } }
.oc-why { min-height: 48px; margin: 0; text-align: center; font-size: 16px; color: var(--bf-text-muted); }
`;

export default {
  id: 'odd-coach-out',
  title: 'Odd Coach Out',
  category: 'LANGUAGE',
  durationSec: 60,
  scoreScale: 1500,
  howTo: [
    'Three coaches carry words that belong together. One was coupled by mistake.',
    'Tap the word that does not belong.',
    'Higher levels: trickier words and groups that are very close in meaning.',
  ],

  mount(root, ctx) {
    const rng = ctx.rng, L = ctx.level, clock = createClock(ctx);
    // level decides which groups appear and how close the odd word's own group is
    const pool = GROUPS.filter((g) => (L <= 3 ? g.tier === 1 : L <= 6 ? g.tier <= 2 : g.tier >= 2));
    let score = 0, right = 0, wrong = 0, run = 0, busy = false, over = false, odd = -1, bag = [];

    const train = el('div', { class: 'oc-train' }), why = el('p', { class: 'oc-why', 'aria-live': 'polite' });
    root.append(el('style', {}, CSS), el('div', { class: 'oc' }, el('h2', {}, 'Which one does not belong?'), train, why));

    function next() {
      if (over) return;
      if (!bag.length) bag = rng.shuffle(pool);
      const g = bag.pop();
      const near = GROUPS.filter((x) => x !== g && x.family === g.family), far = pool.filter((x) => x.family !== g.family);
      const other = near.length && rng.chance(L <= 2 ? 0 : L <= 5 ? 0.5 : 0.95) ? rng.pick(near) : rng.pick(far);
      const words = rng.shuffle(rng.shuffle(g.words).slice(0, 3).map((w) => ({ w })).concat({ w: rng.pick(other.words), odd: true }));
      odd = words.findIndex((x) => x.odd);
      why.textContent = '';
      train.replaceChildren(...words.map((x, i) => el('button', { type: 'button', class: 'oc-coach', onclick: () => pick(i) }, x.w)));
      train.dataset.why = `The others are ${g.label}. ${words[odd].w[0].toUpperCase() + words[odd].w.slice(1)} is one of the ${other.label}.`;
      busy = false;
    }
    function pick(i) {
      if (busy || over || ctx.isPaused() || !train.childNodes[i]) return;
      busy = true;
      const ok = i === odd;
      train.childNodes[odd].classList.add('good');
      why.textContent = train.dataset.why;
      if (ok) {
        right++; run++;
        const pts = 70 + L * 8 + Math.min(run, 8) * 3;
        score += pts; sfx.correct(); floatText(train, `+${pts}`);
      } else { wrong++; run = 0; score = Math.max(0, score - 30); train.childNodes[i].classList.add('bad'); sfx.wrong(); flash(train, 'bad'); }
      ctx.hud.setScore(score);
      clock.after(ok ? 900 : 2600, next);
    }
    const onKey = (e) => { if (/^[1-4]$/.test(e.key)) { pick(Number(e.key) - 1); e.preventDefault(); } };
    window.addEventListener('keydown', onKey);
    ctx.startTimer(60, () => { over = true; ctx.finish({ score, accuracy: right / Math.max(1, right + wrong), stats: { right, wrong } }); });
    next();
    return { destroy() { over = true; clock.destroy(); window.removeEventListener('keydown', onKey); } };
  },
};
