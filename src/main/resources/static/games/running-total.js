import { el, keypad, sfx, flash, floatText, byLevel } from '../js/game-kit.js';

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

const CSS = `
.rt { flex: 1; min-height: 0; display: flex; flex-direction: column; gap: 10px; }
.rt-top { display: flex; align-items: center; justify-content: space-between; gap: 8px; min-height: 24px; }
.rt-round { font-size: 13px; font-weight: 700; color: var(--bf-text-muted); letter-spacing: .04em; text-transform: uppercase; }
.rt-dots { display: flex; gap: 5px; }
.rt-dots i { width: 9px; height: 9px; border-radius: 50%; background: var(--bf-border); transition: background .15s, transform .15s; }
.rt-dots i.on { background: var(--bf-accent); transform: scale(1.15); }
.rt-card { flex: 1; min-height: 110px; display: grid; place-items: center; position: relative; overflow: hidden; }
.rt-num { font-family: var(--bf-font-display); font-weight: 800; font-size: clamp(56px, 20vw, 104px); line-height: 1; font-variant-numeric: tabular-nums;
  user-select: none; }
.rt-num.in { animation: rt-in .18s var(--bf-ease); }
.rt-num.plus { color: var(--bf-success); }
.rt-num.minus { color: var(--bf-danger); }
.rt-msg { font-family: var(--bf-font-display); font-weight: 700; font-size: clamp(20px, 6vw, 26px); text-align: center; line-height: 1.25; }
.rt-msg small { display: block; font-family: var(--bf-font-body); font-size: 14px; color: var(--bf-text-muted); font-weight: 600; margin-top: 4px; }
.rt-msg b { color: var(--bf-accent); }
.rt-pad { transition: opacity .2s; }
.rt-pad.idle { opacity: .4; pointer-events: none; }
.rt-pad .bf-key { min-height: 48px; }
.rt-pad .bf-display { min-height: 50px; }
@keyframes rt-in { from { transform: translateY(14px) scale(.9); opacity: 0; } to { transform: none; opacity: 1; } }
`;

export default {
  id: 'running-total',
  title: 'Running Total',
  category: 'MEMORY',
  durationSec: 70,
  scoreScale: 650,
  howTo: [
    'Numbers flash up one at a time and vanish.',
    'Keep a running total in your head (higher levels add − numbers too).',
    'When they stop, type the total on the keypad. Exact and fast scores best.',
  ],

  mount(root, ctx) {
    const L = ctx.level, rng = ctx.rng, clock = makeClock(ctx);
    const rounds = L <= 5 ? 6 : 5;
    const count = Math.round(byLevel(L, 4, 9));
    const maxV = Math.round(byLevel(L, 9, 40));
    const minV = L >= 6 ? 3 : 1;
    const minusP = L >= 4 ? byLevel(L, 0.15, 0.45) : 0;
    const showMs = Math.round(byLevel(L, 1500, 750));
    const gapMs = 220;

    let round = 0, score = 0, exact = 0, credit = 0, over = false, accepting = false, total = 0, askedAt = 0, prevV = null;

    root.append(el('style', {}, CSS));
    const roundEl = el('div', { class: 'rt-round' }, '');
    const dotsEl = el('div', { class: 'rt-dots' });
    const card = el('div', { class: 'bf-card rt-card' });
    const padWrap = el('div', { class: 'rt-pad idle' });
    root.append(el('div', { class: 'rt' }, el('div', { class: 'rt-top' }, roundEl, dotsEl), card, padWrap));
    const kp = keypad(padWrap, { maxLength: 4, submitLabel: 'OK', onSubmit: (v) => submit(Number(v)) });

    function setCard(node) { card.textContent = ''; if (node) card.append(node); }
    function setDots(on) { dotsEl.textContent = ''; for (let i = 0; i < count; i++) dotsEl.append(el('i', { class: i < on ? 'on' : '' })); }

    function makeSeq() {
      const seq = [];
      let sum = 0;
      for (let i = 0; i < count; i++) {
        let v, g = 0;
        do { v = rng.int(minV, maxV); } while ((v === prevV || (i > 0 && v === Math.abs(seq[i - 1]))) && g++ < 10);
        prevV = v;
        const neg = i > 0 && rng.chance(minusP) && sum - v >= 0;
        seq.push(neg ? -v : v);
        sum += neg ? -v : v;
      }
      return { seq, sum };
    }

    function startRound() {
      if (over) return;
      if (round >= rounds) return end();
      round++;
      roundEl.textContent = `Round ${round}/${rounds}`;
      ctx.hud.setInfo(`${round}/${rounds}`);
      padWrap.classList.add('idle');
      kp.clear();
      const { seq, sum } = makeSeq();
      total = sum;
      setDots(0);
      setCard(el('div', { class: 'rt-msg' }, 'Ready…', el('small', {}, `${count} numbers coming`)));
      clock.after(900, () => showNum(seq, 0));
    }

    function showNum(seq, i) {
      if (over) return;
      if (i >= seq.length) {
        setCard(el('div', { class: 'rt-msg' }, 'Total?', el('small', {}, 'Type it and press OK')));
        kp.clear();
        padWrap.classList.remove('idle');
        askedAt = clock.now();
        accepting = true;
        return;
      }
      const v = seq[i];
      const txt = i === 0 ? String(v) : v < 0 ? '−' + Math.abs(v) : '+' + v;
      setCard(el('div', { class: 'rt-num in' + (i === 0 ? '' : v < 0 ? ' minus' : ' plus') }, txt));
      setDots(i + 1);
      sfx.tick();
      clock.after(showMs, () => {
        setCard(null);
        clock.after(gapMs, () => showNum(seq, i + 1));
      });
    }

    function submit(a) {
      if (!accepting || over || ctx.isPaused()) return;
      accepting = false;
      padWrap.classList.add('idle');
      const rt = clock.now() - askedAt;
      const diff = Math.abs(a - total);
      let pts = 0;
      if (diff === 0) {
        exact++; credit += 1;
        pts = 100 + Math.max(0, Math.round(30 - Math.max(0, rt - 1500) / 150));
        sfx.correct(); flash(card, 'good');
        setCard(el('div', { class: 'rt-msg' }, el('b', {}, total), el('small', {}, 'Exactly right!')));
      } else if (diff === 1) {
        credit += 0.3; pts = 30;
        sfx.tap(); flash(card, 'bad');
        setCard(el('div', { class: 'rt-msg' }, 'So close! It was ', el('b', {}, total), el('small', {}, `You said ${a}`)));
      } else {
        sfx.wrong(); flash(card, 'bad');
        setCard(el('div', { class: 'rt-msg' }, 'The total was ', el('b', {}, total), el('small', {}, `You said ${a}`)));
      }
      score += pts;
      ctx.hud.setScore(score);
      if (pts) floatText(card, '+' + pts, { y: '15%' });
      clock.after(diff === 0 ? 1000 : 1500, startRound);
    }

    function end() {
      if (over) return;
      over = true;
      ctx.finish({ score, accuracy: credit / rounds, stats: { exact, rounds, numbersPerRound: count } });
    }

    ctx.hud.setScore(0);
    startRound();

    return {
      destroy() { over = true; clock.destroy(); kp.destroy(); },
    };
  },
};
