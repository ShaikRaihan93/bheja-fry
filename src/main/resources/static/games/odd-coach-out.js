import { el, sfx, flash, floatText, createClock } from '../js/game-kit.js';
import { GROUPS } from './data/odd-coach-out.js';

const CSS = `
.oc { flex: 1; min-height: 0; display: flex; flex-direction: column; justify-content: center; gap: 14px; max-width: 480px; width: 100%; margin: 0 auto; }
.oc h2 { margin: 0; text-align: center; font: 800 26px/1.2 var(--bf-font-display); }
.oc-yard { border-radius: 22px; padding: 14px 16px 20px; background: #9ADCF3; display: grid; justify-items: center; }
.oc-loco { font-size: 58px; line-height: 1; margin-bottom: -4px; animation: oc-puff .9s infinite alternate ease-in-out; } @keyframes oc-puff { to { transform: translateY(-3px); } }
.oc-train { display: grid; gap: 18px; position: relative; width: 100%; }
.oc-coach { min-height: 64px; border: 0; border-radius: 16px 16px 8px 8px; color: #fff; font: 800 clamp(22px, 6vw, 27px) var(--bf-font-display); cursor: pointer; position: relative;
  box-shadow: inset 0 9px 0 #ffffff59, inset 0 -7px 0 #0000002e; animation: oc-in .32s var(--bf-ease) backwards; }
.oc-coach::after { content: ""; position: absolute; left: 22px; right: 22px; bottom: -10px; height: 17px; background: radial-gradient(circle 8px at 9px 50%, #2B2B33 96%, transparent), radial-gradient(circle 8px at 32px 50%, #2B2B33 96%, transparent), radial-gradient(circle 8px at calc(100% - 9px) 50%, #2B2B33 96%, transparent), radial-gradient(circle 8px at calc(100% - 32px) 50%, #2B2B33 96%, transparent); }
.oc-coach:nth-child(1) { background: #DB2777; } .oc-coach:nth-child(2) { background: #7C3AED; animation-delay: .05s; } .oc-coach:nth-child(3) { background: #C2540A; animation-delay: .1s; } .oc-coach:nth-child(4) { background: #1D5FD1; animation-delay: .15s; }
.oc-coach:hover { filter: brightness(1.08); } .oc-coach:active { transform: scale(.97); }
.oc-coach.good { background: #0E8A45; transform: translateX(22px) rotate(1.5deg); transition: transform .25s; } .oc-coach.bad { background: #55444F; }
@keyframes oc-in { from { transform: translateX(-90px); opacity: 0; } }
.oc-why { min-height: 48px; margin: 0; text-align: center; font-size: 16px; color: var(--bf-text); }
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
    root.append(el('style', {}, CSS), el('div', { class: 'oc' }, el('h2', {}, 'Which one does not belong?'), el('div', { class: 'oc-yard' }, el('div', { class: 'oc-loco', 'aria-hidden': 'true' }, '🚂'), train), why));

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
