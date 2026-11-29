import { el, sfx, flash, floatText } from '../js/game-kit.js';
import ENTRIES, { links as LINKS } from './data/synonyms.js';

const STYLE = `
.ss { flex: 1; min-height: 0; display: flex; flex-direction: column; gap: 14px; }
.ss-meter { display: flex; align-items: center; justify-content: center; gap: 10px; min-height: 28px; }
.ss-mult { font-family: var(--bf-font-display); font-weight: 800; font-size: 20px; color: var(--bf-accent); font-variant-numeric: tabular-nums; }
.ss-mult.bump { animation: ss-bump .35s var(--bf-ease); }
.ss-pips { display: flex; gap: 4px; }
.ss-pips i { width: 16px; height: 6px; border-radius: 99px; background: var(--bf-border); transition: background .2s; }
.ss-pips i.on { background: var(--bf-accent); }
.ss-card { flex: 1; min-height: 150px; max-height: 340px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 12px;
  background: var(--bf-surface); border-radius: var(--bf-radius-lg); box-shadow: var(--bf-shadow); padding: 16px; border: 2px solid transparent; transition: border-color .2s; }
.ss-card.enter { animation: ss-in .25s var(--bf-ease); }
.ss-card.good { border-color: var(--bf-success); } .ss-card.bad { border-color: var(--bf-danger); }
.ss-banner { font-size: 13px; font-weight: 800; letter-spacing: .14em; padding: 5px 14px; border-radius: 99px; color: #fff; background: var(--bf-accent); }
.ss-banner.ant { background: var(--bf-danger); }
.ss-banner.flip { animation: ss-flip .4s var(--bf-ease); }
.ss-word { font-family: var(--bf-font-display); font-weight: 800; font-size: clamp(32px, 10vw, 50px); line-height: 1.05; text-align: center; overflow-wrap: anywhere; }
.ss-ask { font-size: 13px; color: var(--bf-text-muted); font-weight: 600; text-align: center; }
.ss-ask b { color: var(--bf-text); }
.ss .bf-choices .bf-choice { font-size: clamp(17px, 5vw, 21px); line-height: 1.15; padding: 8px 6px; }
.ss .bf-choices .bf-choice.long { font-size: clamp(14px, 4vw, 17px); }
.ss .bf-choices .bf-choice.xlong { font-size: clamp(13px, 3.6vw, 15px); }
.ss .ss { justify-content: flex-end; }
.ss .bf-choice.dim { opacity: .45; }
@keyframes ss-in { from { transform: translateY(10px) scale(.97); opacity: .4; } to { transform: none; opacity: 1; } }
@keyframes ss-bump { 50% { transform: scale(1.35); } }
@keyframes ss-flip { 0% { transform: rotateX(90deg); } 100% { transform: none; } }
`;

export default {
  id: 'synonym-snap',
  title: 'Synonym Snap',
  category: 'LANGUAGE',
  durationSec: 60,
  scoreScale: 900,
  howTo: [
    'A word appears. Tap the option that means the same thing.',
    'Watch the banner: on ANTONYM rounds, pick the opposite!',
    'Keep a streak going to raise your multiplier. 60 seconds.',
  ],
  mount(root, ctx) {
    const L = ctx.level, rng = ctx.rng;
    // ---- related-sense clusters so a distractor is never secretly correct ----
    const entries = ENTRIES.map((e, i) => ({ ...e, i, sense: new Set([e.word, ...e.syn]) }));
    const parent = entries.map((_, i) => i);
    const find = (i) => (parent[i] === i ? i : (parent[i] = find(parent[i])));
    const byWord = new Map();
    entries.forEach((e) => e.sense.forEach((w) => { if (!byWord.has(w)) byWord.set(w, []); byWord.get(w).push(e.i); }));
    for (const list of byWord.values()) for (let k = 1; k < list.length; k++) parent[find(list[k])] = find(list[0]);
    const headIdx = new Map(entries.map((e) => [e.word, e.i]));
    for (const [a, b] of LINKS) if (headIdx.has(a) && headIdx.has(b)) parent[find(headIdx.get(a))] = find(headIdx.get(b));
    const clusterWords = new Map();
    entries.forEach((e) => { const c = find(e.i); if (!clusterWords.has(c)) clusterWords.set(c, new Set()); e.sense.forEach((w) => clusterWords.get(c).add(w)); });
    const clusterOfWord = (w) => (byWord.has(w) ? find(byWord.get(w)[0]) : null);
    const clusterAnts = new Map();
    entries.forEach((e) => { const c = find(e.i); if (!clusterAnts.has(c)) clusterAnts.set(c, new Set()); e.ant.forEach((w) => clusterAnts.get(c).add(w)); });
    function forbidden(e) {
      const c = find(e.i);
      const mine = clusterWords.get(c);
      const bad = new Set([...mine, ...clusterAnts.get(c)]);
      // words in the same sense-cluster as any antonym (other words for "sad" when asking about "happy")
      for (const a of clusterAnts.get(c)) { const k = clusterOfWord(a); if (k != null) clusterWords.get(k).forEach((w) => bad.add(w)); }
      // clusters that list one of our words as their antonym
      entries.forEach((o) => { if (o.ant.some((a) => mine.has(a))) clusterWords.get(find(o.i)).forEach((w) => bad.add(w)); });
      return bad;
    }
    const wordsUpTo = [1, 2, 3].map((d) => [...new Set(entries.filter((e) => e.d <= d).flatMap((e) => [...e.sense, ...e.ant]))].filter((w) => w.length <= 14));
    const lvlD = L >= 7 ? 3 : L >= 4 ? 2 : 1;
    const stem = (w) => w.replace(/^(un|in|im|dis|ir|il)/, '').slice(0, 4);

    const dW = L <= 2 ? [1, 0, 0] : L <= 4 ? [0.6, 0.4, 0] : L <= 6 ? [0.2, 0.6, 0.2] : L <= 8 ? [0.05, 0.45, 0.5] : [0, 0.3, 0.7];
    const antP = L <= 3 ? 0 : L <= 5 ? 0.25 : L <= 7 ? 0.35 : 0.45;
    const used = new Set();
    let lastMode = 'syn', asked = 0;
    // review items ("syn:word" / "ant:word") come back on every other question near the start
    const reviewQ = (ctx.review || []).map((k) => {
      const [m, ...rest] = String(k).split(':');
      const e = headIdx.has(rest.join(':')) ? entries[headIdx.get(rest.join(':'))] : null;
      return e ? { e, mode: m === 'ant' && e.ant.length ? 'ant' : 'syn' } : null;
    }).filter(Boolean);
    const reviewLog = [];
    function makeQ() {
      asked++;
      const rv = reviewQ.length && asked % 2 === 0 ? reviewQ.shift() : null;
      let e, mode;
      if (rv) { ({ e, mode } = rv); }
      else {
      let r = rng(), d = 3;
      if ((r -= dW[0]) < 0) d = 1; else if ((r -= dW[1]) < 0) d = 2;
      const wantAnt = rng.chance(antP);
      let pool = entries.filter((e) => e.d === d && !used.has(e.i) && (!wantAnt || e.ant.length));
      if (!pool.length) pool = entries.filter((e) => !used.has(e.i) && (!wantAnt || e.ant.length));
      if (!pool.length) { used.clear(); pool = entries.filter((e) => !wantAnt || e.ant.length); }
      e = rng.pick(pool);
      mode = wantAnt ? 'ant' : 'syn';
      }
      used.add(e.i);
      const answer = rng.pick(mode === 'ant' ? e.ant : e.syn);
      const bad = forbidden(e);
      const opts = [answer];
      // a deliberate trap: the opposite relation (antonym on synonym rounds and vice versa)
      const trapPool = mode === 'ant' ? e.syn : e.ant;
      if (trapPool.length && L >= (mode === 'ant' ? 4 : 3) && rng.chance(0.75)) opts.push(rng.pick(trapPool));
      const shared = (w) => stem(w) === stem(e.word) || stem(w) === stem(answer);
      const others = rng.shuffle(wordsUpTo[Math.max(e.d, lvlD) - 1].filter((w) => !bad.has(w) && w !== e.word && !shared(w)));
      // prefer distractors of similar length
      others.sort((a, b) => Math.abs(a.length - answer.length) - Math.abs(b.length - answer.length));
      const near = rng.shuffle(others.slice(0, 24));
      for (const w of near) { if (opts.length >= 4) break; if (!opts.includes(w)) opts.push(w); }
      return { e, mode, answer, opts: rng.shuffle(opts), review: !!rv };
    }

    let score = 0, streak = 0, best = 0, right = 0, wrongN = 0, over = false, locked = false, q = null, shownAt = 0;
    const timeouts = new Set();
    const later = (fn, ms) => { const t = setTimeout(() => { timeouts.delete(t); fn(); }, ms); timeouts.add(t); };

    const multEl = el('span', { class: 'ss-mult' }, '×1');
    const pips = el('span', { class: 'ss-pips' }, [0, 1, 2].map(() => el('i')));
    const banner = el('span', { class: 'ss-banner' }, 'SYNONYM');
    const wordEl = el('div', { class: 'ss-word' });
    const ask = el('div', { class: 'ss-ask' });
    const card = el('div', { class: 'ss-card' }, banner, wordEl, ask);
    const choices = el('div', { class: 'bf-choices' });
    root.append(el('style', {}, STYLE), el('div', { class: 'ss' }, el('div', { class: 'ss-meter' }, multEl, pips), card, choices));

    const mult = () => Math.min(4, 1 + Math.floor(streak / 3));
    function meter(bumped) {
      multEl.textContent = '×' + mult();
      [...pips.children].forEach((p, i) => p.classList.toggle('on', mult() >= 4 || i < streak % 3));
      if (bumped) { multEl.classList.remove('bump'); void multEl.offsetWidth; multEl.classList.add('bump'); }
      ctx.hud.setInfo(streak >= 2 ? `Streak ${streak}` : '');
    }

    function next() {
      if (over) return;
      q = makeQ();
      locked = false;
      banner.textContent = q.mode === 'ant' ? 'ANTONYM' : 'SYNONYM';
      banner.classList.toggle('ant', q.mode === 'ant');
      if (q.mode !== lastMode) { banner.classList.remove('flip'); void banner.offsetWidth; banner.classList.add('flip'); }
      lastMode = q.mode;
      wordEl.textContent = q.e.word;
      ask.replaceChildren(q.mode === 'ant' ? el('span', {}, 'Pick the ', el('b', {}, 'opposite')) : el('span', {}, 'Pick the word that means the ', el('b', {}, 'same')),
        q.review ? el('span', { class: 'bf-review-tag' }, '🔁 Review') : null);
      card.classList.remove('good', 'bad', 'enter'); void card.offsetWidth; card.classList.add('enter');
      choices.replaceChildren(...q.opts.map((o) => el('button', { class: 'bf-choice' + (o.length > 13 ? ' xlong' : o.length > 10 ? ' long' : ''), type: 'button',
        onpointerdown: (ev) => { ev.preventDefault(); answer(ev.currentTarget, o); } }, o)));
      shownAt = performance.now();
    }

    function answer(btn, o) {
      if (over || locked || !q) return;
      locked = true;
      const ok = o === q.answer;
      reviewLog.push({ k: `${q.mode}:${q.e.word}`, ok });
      [...choices.children].forEach((b) => {
        if (b.textContent === q.answer) b.classList.add('good');
        else if (b !== btn) b.classList.add('dim');
      });
      if (ok) {
        const before = mult();
        streak++; best = Math.max(best, streak); right++;
        const fast = performance.now() - shownAt < 2000 ? 4 : 0;
        const pts = (10 + fast + (q.e.d - 1) * 2 + (q.mode === 'ant' ? 2 : 0)) * mult();
        score += pts; ctx.hud.setScore(score);
        card.classList.add('good');
        sfx.correct(); flash(btn, 'good');
        floatText(root, `+${pts}`, { y: '30%' });
        meter(mult() > before);
        later(next, 380);
      } else {
        streak = 0; wrongN++;
        btn.classList.add('bad'); card.classList.add('bad');
        sfx.wrong(); flash(card, 'bad');
        meter(false);
        later(next, 1100);
      }
    }

    const onKey = (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey || !/^[1-4]$/.test(e.key)) return;
      const b = choices.children[Number(e.key) - 1];
      if (b && q) { e.preventDefault(); answer(b, q.opts[Number(e.key) - 1]); }
    };
    window.addEventListener('keydown', onKey);

    ctx.startTimer(60, () => {
      if (over) return;
      over = true;
      timeouts.forEach(clearTimeout); timeouts.clear();
      window.removeEventListener('keydown', onKey);
      const total = right + wrongN;
      ctx.finish({ score, accuracy: total ? right / total : 0, stats: { correct: right, wrong: wrongN, bestStreak: best, review: reviewLog.slice(-60) } });
    });
    meter(false);
    next();

    return {
      destroy() { over = true; timeouts.forEach(clearTimeout); timeouts.clear(); window.removeEventListener('keydown', onKey); },
    };
  },
};
