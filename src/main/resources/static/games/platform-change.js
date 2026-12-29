import { el, sfx, flash, floatText, createClock, byLevel } from '../js/game-kit.js';

const CSS = `
.pc { flex: 1; min-height: 0; display: flex; flex-direction: column; justify-content: center; gap: 14px; max-width: 480px; width: 100%; margin: 0 auto; }
.pc-board { background: #2B1050; color: #fff; border-radius: 18px; padding: 12px; box-shadow: var(--bf-shadow-lg); display: grid; gap: 7px; }
.pc-r { display: flex; justify-content: space-between; align-items: center; gap: 12px; font: 800 clamp(18px, 5vw, 22px)/1.2 var(--bf-font-display); padding: 6px 6px 6px 14px; border-radius: 12px; }
.pc-r:first-child { background: none; color: #D9C8F5; font: 600 14px var(--bf-font-body); padding: 0 6px; }
.pc-r:not(:first-child) span:last-child { background: #fff; color: #2B1050; min-width: 42px; text-align: center; border-radius: 9px; padding: 6px 0 4px; }
.pc-r.ask { outline: 4px solid #FFD166; }
.pc-say { min-height: 116px; display: flex; flex-direction: column; justify-content: center; text-align: center; position: relative; background: #FFD166; color: #36052E; border-radius: 18px; padding: 12px 16px; }
.pc-say small { font-size: 15px; font-weight: 600; }
.pc-say b { font: 800 clamp(20px, 6vw, 26px)/1.2 var(--bf-font-display); }
.pc-say.enter { animation: pc-in .3s var(--bf-ease); }
@keyframes pc-in { from { transform: scale(.94) rotate(-1deg); } }
.pc-pf { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px 10px; padding-bottom: 6px; }
.pc-pf.hide { visibility: hidden; }
.pc-pf button { min-height: 60px; border: 0; border-radius: 16px; background: #7C3AED; box-shadow: 0 6px 0 #4C1D95; color: #fff; font: 800 27px var(--bf-font-display); cursor: pointer; }
.pc-pf button:active { transform: translateY(5px); box-shadow: none; }
.pc-pf button.good { background: #0E8A45; box-shadow: 0 6px 0 #075C2C; } .pc-pf button.bad { background: #D01543; box-shadow: 0 6px 0 #8E0B2C; }
`;
const TRAINS = ['Chai Express', 'Samosa Mail', 'Jalebi Local', 'Dosa Superfast', 'Lassi Passenger', 'Pakoda Link', 'Kulfi Intercity', 'Poha Special'];
const COLOURS = ['#C2410C', '#0F766E', '#BE185D', '#1D4ED8', '#4D7C0F', '#A21CAF', '#B45309', '#0369A1'];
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
      ...trains.map((t) => el('div', { class: 'pc-r' + (hidden ? ' gone' : '') + (t === askFor ? ' ask' : ''), style: { background: COLOURS[TRAINS.indexOf(t)] } }, el('span', {}, t), el('span', {}, hidden ? (t === askFor ? '?' : '–') : at[t]))));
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
        speak('📢 Attention please', `${a} and ${b} swap platforms`);
        last = a;
      } else {
        const t = rng.pick(trains.filter((x) => x !== last));
        const free = [1, 2, 3, 4, 5, 6].filter((n) => !Object.values(at).includes(n));
        at[t] = rng.pick(free);
        speak('📢 Attention please', `${t} will now leave from platform ${at[t]}`);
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
