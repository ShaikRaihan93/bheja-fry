import { el, sfx, flash, floatText, createClock, byLevel } from '../js/game-kit.js';

const CSS = `
.pc { flex: 1; min-height: 0; display: flex; flex-direction: column; justify-content: center; gap: 16px; max-width: 460px; width: 100%; margin: 0 auto; }
.pc-board { background: #0D0F0E; color: #FFB52E; border-radius: 6px; padding: 12px 14px; border: 4px solid #2A2E2C; }
.pc-r { display: flex; justify-content: space-between; gap: 12px; font-weight: 800; font-size: clamp(17px, 5vw, 21px); padding: 7px 0; border-top: 1px solid #2A2E2C; font-variant-numeric: tabular-nums; }
.pc-r:first-child { border: 0; color: #B9BDB9; font-size: 14px; font-weight: 600; padding-top: 0; }
.pc-r.gone span:last-child { opacity: .35; }
.pc-r.ask { color: #fff; }
.pc-say { min-height: 124px; display: flex; flex-direction: column; justify-content: center; text-align: center; position: relative; }
.pc-say small { font-size: 14px; color: var(--bf-text-muted); }
.pc-say b { font: 800 clamp(20px, 6vw, 26px)/1.25 var(--bf-font-display); }
.pc-say.enter b { animation: pc-in .25s ease-out; }
@keyframes pc-in { from { opacity: 0; transform: translateY(8px); } }
.pc-pf { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; }
.pc-pf.hide { visibility: hidden; }
.pc-pf button { min-height: 60px; border: 2px solid #1A1A17; border-radius: 6px; background: #FFC72C; color: #1A1A17; font: 800 24px var(--bf-font-display); cursor: pointer; }
.pc-pf button:active { filter: brightness(.9); }
.pc-pf button.good { background: #0F7A41; color: #fff; } .pc-pf button.bad { background: #B3261E; color: #fff; }
`;
const TRAINS = ['Chai Express', 'Samosa Mail', 'Jalebi Local', 'Dosa Superfast', 'Lassi Passenger', 'Pakoda Link', 'Kulfi Intercity', 'Poha Special'];
const ROUNDS = 5;

export default {
  id: 'platform-change',
  title: 'Platform Change',
  category: 'MEMORY',
  durationSec: 110,
  scoreScale: 1100,
  howTo: [
    'Memorise which platform each train leaves from. Then the board goes blank.',
    'Listen to the announcements: some trains move to a new platform.',
    'Answer with the latest platform for each train. Forget the old one!',
  ],

  mount(root, ctx) {
    const rng = ctx.rng, L = ctx.level, clock = createClock(ctx);
    const nTrains = Math.round(byLevel(L, 2, 5)), nChanges = Math.round(byLevel(L, 1, 6)), nAsk = Math.min(nTrains, L <= 3 ? 2 : 3);
    const showMs = 1400 + nTrains * 900, sayMs = Math.round(byLevel(L, 3000, 2100));
    let score = 0, right = 0, asked = 0, round = 0, over = false, onPick = null, trains = [], at = {};

    const board = el('div', { class: 'pc-board' }), say = el('div', { class: 'pc-say', 'aria-live': 'polite' });
    const pf = el('div', { class: 'pc-pf hide' }, [1, 2, 3, 4, 5, 6].map((n) => el('button', { type: 'button', 'aria-label': `Platform ${n}`, onclick: () => pick(n) }, n)));
    root.append(el('style', {}, CSS), el('div', { class: 'pc' }, board, say, pf));

    const drawBoard = (hidden, askFor) => board.replaceChildren(el('div', { class: 'pc-r' }, el('span', {}, 'Train'), el('span', {}, 'Platform')),
      ...trains.map((t) => el('div', { class: 'pc-r' + (hidden ? ' gone' : '') + (t === askFor ? ' ask' : '') }, el('span', {}, t), el('span', {}, hidden ? (t === askFor ? '?' : '–') : at[t]))));
    function speak(small, text) {
      say.replaceChildren(el('small', {}, small), el('b', {}, text));
      say.classList.remove('enter'); void say.offsetWidth; say.classList.add('enter');
    }

    function startRound() {
      if (over) return;
      if (round === ROUNDS) return end();
      round++;
      ctx.hud.setInfo(`Round ${round}/${ROUNDS}`);
      pf.classList.add('hide');
      trains = rng.shuffle(TRAINS).slice(0, nTrains);
      const plats = rng.shuffle([1, 2, 3, 4, 5, 6]);
      at = Object.fromEntries(trains.map((t, i) => [t, plats[i]]));
      drawBoard(false);
      speak('Departures', 'Memorise the board');
      clock.after(showMs, () => { drawBoard(true); announce(0, null); });
    }
    function announce(i, last) {
      if (over) return;
      if (i === nChanges) return ask(rng.shuffle(trains).slice(0, nAsk));
      sfx.tick();
      if (L >= 7 && i % 3 === 2) {                                   // two trains trade places
        const [a, b] = rng.shuffle(trains);
        [at[a], at[b]] = [at[b], at[a]];
        speak('Attention please', `${a} and ${b} swap platforms`);
        last = a;
      } else {
        const t = rng.pick(trains.filter((x) => x !== last));
        const free = [1, 2, 3, 4, 5, 6].filter((n) => !Object.values(at).includes(n));
        at[t] = rng.pick(free);
        speak('Attention please', `${t} will now leave from platform ${at[t]}`);
        last = t;
      }
      clock.after(sayMs, () => announce(i + 1, last));
    }
    function ask(queue) {
      if (over) return;
      if (!queue.length) return startRound();
      const [t, ...rest] = queue;
      drawBoard(true, t);
      speak('Which platform now?', t);
      pf.classList.remove('hide');
      pf.childNodes.forEach((b) => { b.className = ''; });
      onPick = (n) => {
        onPick = null; asked++;
        const ok = n === at[t];
        pf.childNodes[at[t] - 1].className = 'good';
        if (ok) {
          right++;
          const pts = 80 + L * 10; score += pts;
          ctx.hud.setScore(score); sfx.correct(); floatText(say, `+${pts}`, { y: '0' });
        } else { pf.childNodes[n - 1].className = 'bad'; sfx.wrong(); flash(pf, 'bad'); }
        clock.after(ok ? 600 : 1300, () => ask(rest));
      };
    }
    function pick(n) { if (onPick && !ctx.isPaused()) onPick(n); }
    function end() {
      over = true;
      ctx.finish({ score, accuracy: right / Math.max(1, asked), stats: { right, asked } });
    }
    const onKey = (e) => { if (/^[1-6]$/.test(e.key)) { pick(Number(e.key)); e.preventDefault(); } };
    window.addEventListener('keydown', onKey);
    startRound();
    return { destroy() { over = true; clock.destroy(); window.removeEventListener('keydown', onKey); } };
  },
};
