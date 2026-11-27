import { el, sfx, flash, floatText, byLevel } from '../js/game-kit.js';
import { createBoard, F, frac, fracNode } from './data/number-combine.js';
import { dealHand } from './data/make-24-solver.js';

const STYLE = `
.m24 { flex: 1; min-height: 0; display: flex; flex-direction: column; gap: 14px; justify-content: center; }
.m24-top { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.m24-goal { display: inline-flex; align-items: baseline; gap: 8px; padding: 6px 16px; border-radius: 99px; background: var(--bf-accent-soft); color: var(--bf-accent);
  font-family: var(--bf-font-display); font-weight: 800; font-size: 18px; }
.m24-goal b { font-size: 30px; line-height: 1; font-variant-numeric: tabular-nums; }
.m24-tier { font-size: 12px; font-weight: 700; letter-spacing: .06em; text-transform: uppercase; color: var(--bf-text-muted); }
.m24-tier i { display: inline-block; width: 8px; height: 8px; border-radius: 50%; background: var(--bf-border); margin-left: 3px; }
.m24-tier i.on { background: var(--bf-accent); }
.m24-msg { min-height: 24px; text-align: center; font-size: 15px; font-weight: 600; color: var(--bf-text-muted); transition: color .2s; }
.m24-msg.bad { color: var(--bf-danger); } .m24-msg.good { color: var(--bf-success); }
.m24-msg .cb-frac { font-size: 1.2em; }
.m24-actions { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 10px; }
.m24-actions .bf-btn { padding: 12px 8px; font-size: 15px; min-height: 48px; }
.m24 .cb-card.win { background: var(--bf-success); color: #fff; box-shadow: 0 4px 0 rgba(0,0,0,.2); }
`;

export default {
  id: 'make-24',
  title: 'Make 24',
  category: 'MATH',
  durationSec: 90,
  scoreScale: 700,
  howTo: [
    'Tap a card, an operator, then another card to combine them.',
    'Keep combining until one card is left. It must be 24.',
    'Solve as many hands as you can. Skipping costs points.',
  ],
  mount(root, ctx) {
    const L = ctx.level, rng = ctx.rng;
    const maxCard = L <= 2 ? 9 : L <= 4 ? 10 : L <= 7 ? 12 : 13;
    const p2 = L < 5 ? 0 : Math.max(0, byLevel(L, -0.15, 0.4));
    const p1 = L < 3 ? 0 : byLevel(L, -0.05, 0.45);
    const seen = new Set();
    let score = 0, solved = 0, skipped = 0, misses = 0, hand = null, handStart = 0, busy = false, ended = false;
    const timeouts = new Set();
    const later = (fn, ms) => { const t = setTimeout(() => { timeouts.delete(t); fn(); }, ms); timeouts.add(t); };

    const tierDots = el('span', { class: 'm24-tier' }, 'Spice', el('i'), el('i'), el('i'));
    const msg = el('div', { class: 'm24-msg' }, '');
    const boardWrap = el('div');
    const undoBtn = el('button', { class: 'bf-btn secondary', type: 'button', onclick: () => !busy && board.undo() }, '↶ Undo');
    const resetBtn = el('button', { class: 'bf-btn secondary', type: 'button', onclick: () => !busy && board.reset() }, '⟲ Reset');
    const skipBtn = el('button', { class: 'bf-btn secondary', type: 'button', onclick: () => skip() }, 'Skip −25');
    root.append(el('style', {}, STYLE), el('div', { class: 'm24' },
      el('div', { class: 'm24-top' }, el('span', { class: 'm24-goal' }, 'Make', el('b', {}, '24')), tierDots),
      boardWrap, msg, el('div', { class: 'm24-actions' }, undoBtn, resetBtn, skipBtn)));

    const setMsg = (content, cls = '') => { msg.className = 'm24-msg ' + cls; msg.replaceChildren(...[].concat(content)); };
    const updateButtons = () => { undoBtn.disabled = !board.canUndo(); resetBtn.disabled = !board.canUndo(); };

    const board = createBoard(boardWrap, {
      values: [1, 2, 3, 4], columns: 2, cardHeight: 'clamp(76px, 19vh, 150px)', cardFont: 'clamp(38px, 11vw, 58px)',
      onChange: (cards) => { updateButtons(); check(cards); },
      onReject: (m) => { setMsg(m, 'bad'); },
    });

    function pickTier() {
      if (solved + skipped === 0 && L < 7) return 0;
      const r = rng();
      return r < p2 ? 2 : r < p2 + p1 ? 1 : 0;
    }
    function deal() {
      hand = dealHand(rng, { tier: pickTier(), max: maxCard, seen });
      board.setValues(hand.nums);
      board.lock(false);
      [...tierDots.querySelectorAll('i')].forEach((d, i) => d.classList.toggle('on', i <= hand.tier));
      setMsg('Tap a card to start');
      handStart = performance.now();
      busy = false;
      updateButtons();
      ctx.hud.setInfo(`Solved ${solved}`);
    }

    function check(cards) {
      if (busy) return;
      if (cards.length > 1) {
        const last = cards.find((c) => c.expr.includes(' '));
        setMsg(cards.length === 2 ? 'One more step…' : last ? 'Nice, keep going' : 'Tap a card to start');
        return;
      }
      const v = cards[0].v;
      if (F.eq(v, frac(24))) {
        busy = true;
        board.lock(true);
        const secs = (performance.now() - handStart) / 1000;
        const pts = 100 + [0, 30, 80][hand.tier] + Math.max(0, Math.round(40 - secs * 2));
        score += pts; solved++;
        ctx.hud.setScore(score); ctx.hud.setInfo(`Solved ${solved}`);
        sfx.correct();
        const card = board.slotEl(cards[0].slot);
        card.classList.add('win'); flash(card, 'good');
        floatText(root, `+${pts}`, { y: '30%' });
        setMsg(cards[0].expr + ' = 24', 'good');
        later(deal, 900);
      } else {
        misses++;
        sfx.wrong();
        board.flashCard(cards[0].slot, 'bad');
        setMsg(['That makes ', fracNode(v), ', not 24'], 'bad');
        busy = true;
        later(() => { busy = false; board.undo(); setMsg('Undid the last step. Try another way.'); }, 1000);
      }
    }

    function skip() {
      if (busy || ended) return;
      busy = true; skipped++;
      score = Math.max(0, score - 25);
      ctx.hud.setScore(score);
      board.lock(true);
      sfx.wrong();
      setMsg(['One way: ', el('b', {}, hand.expr)], '');
      floatText(root, '−25', { y: '30%', color: 'var(--bf-danger)' });
      later(deal, 1900);
    }

    const onKey = (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === 'Backspace' || e.key === 'u' || e.key === 'U') { if (!busy) board.undo(); }
      else if (e.key === 'r' || e.key === 'R') { if (!busy) board.reset(); }
      else if (e.key === 's' || e.key === 'S') skip();
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);

    deal();
    ctx.startTimer(90, () => {
      ended = true; board.lock(true);
      const attempts = solved + skipped + misses * 0.25;
      ctx.finish({ score, accuracy: attempts ? solved / attempts : 0, stats: { solved, skipped, misses } });
    });

    return {
      destroy() {
        window.removeEventListener('keydown', onKey);
        timeouts.forEach(clearTimeout); timeouts.clear();
        board.destroy();
      },
    };
  },
};
