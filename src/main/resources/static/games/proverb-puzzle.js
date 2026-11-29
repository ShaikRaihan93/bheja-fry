import { el, keyboard, sfx, flash, floatText, byLevel } from '../js/game-kit.js';
import PROVERBS, { groups as GROUPS } from './data/proverbs.js';

const STYLE = `
.pp { flex: 1; min-height: 0; display: flex; flex-direction: column; gap: 12px; }
.pp-tag { align-self: center; font-size: 12px; font-weight: 800; letter-spacing: .08em; text-transform: uppercase; color: var(--bf-accent);
  background: var(--bf-accent-soft); padding: 4px 12px; border-radius: 99px; }
.pp-card { background: var(--bf-surface); border-radius: var(--bf-radius-lg); box-shadow: var(--bf-shadow); padding: 18px 16px; text-align: center;
  border: 2px solid transparent; transition: border-color .2s; }
.pp-card.good { border-color: var(--bf-success); } .pp-card.bad { border-color: var(--bf-danger); }
.pp-text { font-family: var(--bf-font-display); font-weight: 700; font-size: clamp(21px, 5.6vw, 28px); line-height: 1.25; color: var(--bf-text); }
.pp-text.meaning { font-family: var(--bf-font-body); font-weight: 600; font-size: clamp(17px, 4.6vw, 21px); }
.pp-blank { display: inline-block; min-width: 3.2em; border-bottom: 3px solid var(--bf-accent); color: var(--bf-accent); margin: 0 2px; line-height: 1.1; }
.pp-blank.good { color: var(--bf-success); border-color: var(--bf-success); } .pp-blank.bad { color: var(--bf-danger); border-color: var(--bf-danger); }
.pp-dots { color: var(--bf-text-muted); }
.pp-mean { margin-top: 10px; font-size: 14px; line-height: 1.35; color: var(--bf-text-muted); min-height: 0; }
.pp-mean b { color: var(--bf-text); }
.pp-body { flex: 1; min-height: 0; display: flex; flex-direction: column; gap: 10px; justify-content: flex-start; overflow-y: auto; }
.pp-opts { display: grid; grid-template-columns: 1fr; gap: 9px; }
.pp-opts .bf-choice { font-size: clamp(15px, 4.2vw, 18px); min-height: 52px; text-align: left; line-height: 1.25; padding: 10px 14px; font-weight: 600;
  animation: pp-in .28s var(--bf-ease) both; }
.pp-opts .bf-choice:nth-child(2) { animation-delay: .04s; } .pp-opts .bf-choice:nth-child(3) { animation-delay: .08s; } .pp-opts .bf-choice:nth-child(4) { animation-delay: .12s; }
.pp-opts .bf-choice[disabled] { cursor: default; }
.pp-opts .bf-choice[disabled] { animation: none; } .pp-opts .bf-choice.dim { opacity: .45; }
.pp-slots { display: flex; justify-content: center; gap: 6px; flex-wrap: wrap; }
.pp-slot { width: 34px; height: 42px; border-radius: 10px; background: var(--bf-surface); box-shadow: inset 0 0 0 2px var(--bf-border);
  display: grid; place-items: center; font-weight: 800; font-size: 22px; text-transform: uppercase; transition: box-shadow .15s, transform .1s; }
.pp-slot.cur { box-shadow: inset 0 0 0 2px var(--bf-accent); }
.pp-slot.fill { animation: pp-pop .15s var(--bf-ease); }
.pp-slot.good { background: var(--bf-success-soft); box-shadow: inset 0 0 0 2px var(--bf-success); color: var(--bf-success); }
.pp-slot.bad { background: var(--bf-danger-soft); box-shadow: inset 0 0 0 2px var(--bf-danger); color: var(--bf-danger); }
.pp-hint { text-align: center; font-size: 13px; color: var(--bf-text-muted); }
.pp-next { align-self: center; min-width: 160px; padding: 10px 22px; font-size: 15px; animation: pp-in .25s var(--bf-ease) both; }
.pp-kb { flex: none; }
.pp-enter { animation: pp-in .3s var(--bf-ease) both; }
@keyframes pp-in { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: none; } }
@keyframes pp-pop { 50% { transform: scale(1.12); } }
`;

const STOP = new Set('that with than there they what your have will when from this then them were been into only does dont cant wont isnt shouldnt make makes more most much many some time like before after over never every same where which while their what\'s'.split(' '));
const ROUNDS = 10;
const strip = (s) => s.replace(/[^a-z]/gi, '').toLowerCase();

export default {
  id: 'proverb-puzzle',
  title: 'Proverb Puzzle',
  category: 'LANGUAGE',
  durationSec: 75,
  scoreScale: 1300,
  howTo: [
    'A well-known proverb is missing its ending. Pick the right one.',
    'Higher levels: type a missing word, or match a proverb to its meaning.',
    'Answer quickly for bonus points. 10 proverbs, 75 seconds.',
  ],
  mount(root, ctx) {
    const L = ctx.level, rng = ctx.rng;
    const all = PROVERBS.map(([s, e, m, d]) => ({ s, e, m, d, full: `${s} ${e}` }));
    const groupOf = new Map();
    GROUPS.forEach((g, i) => g.forEach((s) => { if (!groupOf.has(s)) groupOf.set(s, new Set()); groupOf.get(s).add(i); }));
    const related = (a, b) => {
      if (a === b) return true;
      const ga = groupOf.get(a.s), gb = groupOf.get(b.s);
      if (!ga || !gb) return false;
      for (const g of ga) if (gb.has(g)) return true;
      return false;
    };

    // ---- difficulty mix by level ----
    const wD = L <= 2 ? [1, 0, 0] : L <= 3 ? [0.7, 0.3, 0] : L <= 5 ? [0.35, 0.55, 0.1] : L <= 7 ? [0.15, 0.55, 0.3] : [0.05, 0.45, 0.5];
    const wM = L <= 2 ? { end: 1, meaning: 0, word: 0 } : L <= 4 ? { end: 0.7, meaning: 0.3, word: 0 }
      : L <= 6 ? { end: 0.45, meaning: 0.3, word: 0.25 } : { end: 0.3, meaning: 0.35, word: 0.35 };
    const pickW = (weights) => {
      const entries = Object.entries(weights); let r = rng() * entries.reduce((a, [, w]) => a + w, 0);
      for (const [k, w] of entries) { if ((r -= w) <= 0) return k; }
      return entries[entries.length - 1][0];
    };
    const used = new Set();
    const byStart = new Map(all.map((p) => [p.s, p]));
    const reviewQ = (ctx.review || []).map((k) => byStart.get(k)).filter(Boolean);
    const reviewLog = [];
    function pickProverb() {
      // a due review proverb on rounds 2, 4, 6, 8
      if (reviewQ.length && round % 2 === 0) { const p = reviewQ.shift(); used.add(p); p.review = true; return p; }
      const d = Number(pickW({ 1: wD[0], 2: wD[1], 3: wD[2] }));
      let pool = all.filter((p) => p.d === d && !used.has(p));
      if (!pool.length) pool = all.filter((p) => !used.has(p));
      const p = rng.pick(pool);
      used.add(p);
      return p;
    }
    function distractors(p, n, key) {
      // prefer distractors of a similar length so the answer doesn't stand out
      const pool = rng.shuffle(all.filter((q) => !related(p, q) && strip(q[key]) !== strip(p[key])));
      const len = p[key].length;
      pool.sort((a, b) => Math.abs(a[key].length - len) - Math.abs(b[key].length - len));
      const near = pool.slice(0, 14);
      const out = [];
      for (const q of rng.shuffle(near)) {
        if (out.length >= n) break;
        if (out.some((o) => related(o, q) || strip(o[key]) === strip(q[key]))) continue;
        out.push(q);
      }
      return out;
    }
    function blankWord(p) {
      const words = p.full.split(/\s+/);
      const cands = [];
      words.forEach((w, i) => {
        const m = w.match(/^([^A-Za-z']*)([A-Za-z]+)([^A-Za-z']*)$/);
        if (!m || i === 0 || m[2].length < 4 || STOP.has(m[2].toLowerCase())) return;
        cands.push({ i, pre: m[1], word: m[2], post: m[3] });
      });
      if (!cands.length) return null;
      const c = rng.pick(cands);
      return { before: words.slice(0, c.i).join(' ') + ' ' + c.pre, after: c.post + ' ' + words.slice(c.i + 1).join(' '), word: c.word.toLowerCase() };
    }
    const accept = (answer, typed) => {
      if (typed === answer) return true;
      // accept US spellings of UK words (valour/valor, favours/favors)
      return answer.includes('our') && typed === answer.replace('our', 'or');
    };

    // ---- state ----
    let round = 0, score = 0, right = 0, answered = 0, streak = 0, over = false, busy = false, kb = null, startAt = 0, timer = null;
    const modeCount = { end: 0, meaning: 0, word: 0 };
    const timeouts = new Set();
    const later = (fn, ms) => { const t = setTimeout(() => { timeouts.delete(t); fn(); }, ms); timeouts.add(t); };

    const wrap = el('div', { class: 'pp' });
    root.append(el('style', {}, STYLE), wrap);
    ctx.hud.setInfo(`1/${ROUNDS}`);

    function clearKb() { if (kb) { kb.destroy(); kb = null; } }

    function nextRound() {
      if (over) return;
      if (round >= ROUNDS) return end(true);
      round++;
      ctx.hud.setInfo(`${round}/${ROUNDS}`);
      busy = false;
      clearKb();
      wrap.replaceChildren();
      const p = pickProverb();
      currentReview = !!p.review;
      let mode = pickW(wM);
      let blank = null;
      if (mode === 'word') { blank = blankWord(p); if (!blank) mode = 'end'; }
      modeCount[mode]++;
      startAt = performance.now();
      if (mode === 'end') renderEnd(p);
      else if (mode === 'meaning') renderMeaning(p);
      else renderWord(p, blank);
    }

    let currentReview = false;
    function card(...children) {
      return el('div', { class: 'pp-card pp-enter' }, currentReview ? el('span', { class: 'bf-review-tag' }, '🔁 Review') : null, ...children);
    }

    function renderEnd(p) {
      const blankEl = el('span', { class: 'pp-blank' }, ' ? ');
      const c = card(el('div', { class: 'pp-text' }, p.s + ' ', blankEl));
      const mean = el('div', { class: 'pp-mean' });
      c.append(mean);
      const opts = rng.shuffle([p, ...distractors(p, 3, 'e')]);
      const box = el('div', { class: 'pp-opts' });
      const body = el('div', { class: 'pp-body' }, box);
      opts.forEach((q) => box.append(el('button', { class: 'bf-choice', type: 'button',
        onclick: (e) => choose(e.currentTarget, q === p) }, '…' + q.e)));
      wrap.append(el('span', { class: 'pp-tag' }, 'Finish the proverb'), c, body);
      function choose(btn, ok) {
        if (busy || over) return;
        blankEl.textContent = p.e;
        blankEl.classList.add(ok ? 'good' : 'bad');
        resolve(ok, p, c, box, btn, mean, body);
      }
    }

    function renderMeaning(p) {
      const c = card(el('div', { class: 'pp-text meaning' }, '“' + p.m + '”'));
      const mean = el('div', { class: 'pp-mean' });
      c.append(mean);
      const opts = rng.shuffle([p, ...distractors(p, 3, 'full')]);
      const box = el('div', { class: 'pp-opts' });
      const body = el('div', { class: 'pp-body' }, box);
      opts.forEach((q) => box.append(el('button', { class: 'bf-choice', type: 'button',
        onclick: (e) => { if (!busy && !over) resolve(q === p, p, c, box, e.currentTarget, mean, body, true); } }, q.full)));
      wrap.append(el('span', { class: 'pp-tag' }, 'Which proverb means…'), c, body);
    }

    function renderWord(p, blank) {
      const n = blank.word.length;
      let typed = '';
      const slots = el('div', { class: 'pp-slots' }, Array.from({ length: n }, () => el('span', { class: 'pp-slot' })));
      const blankEl = el('span', { class: 'pp-blank' }, ' ' + '_ '.repeat(n).trim() + ' ');
      const c = card(el('div', { class: 'pp-text' }, blank.before, blankEl, blank.after));
      const mean = el('div', { class: 'pp-mean' });
      c.append(mean);
      const hint = el('div', { class: 'pp-hint' }, `Type the missing ${n}-letter word`);
      const body = el('div', { class: 'pp-body' }, slots, hint);
      const kbBox = el('div', { class: 'pp-kb' });
      wrap.append(el('span', { class: 'pp-tag' }, 'Missing word'), c, body, kbBox);
      const paint = () => [...slots.children].forEach((s, i) => {
        s.textContent = typed[i] || '';
        s.classList.toggle('cur', i === typed.length);
      });
      paint();
      kb = keyboard(kbBox, {
        enterLabel: 'Enter',
        onKey: (ch) => {
          if (busy || over || typed.length >= n) return;
          typed += ch.toLowerCase(); paint();
          const s = slots.children[typed.length - 1]; s.classList.remove('fill'); void s.offsetWidth; s.classList.add('fill');
        },
        onBackspace: () => { if (busy || over) return; typed = typed.slice(0, -1); paint(); },
        onEnter: () => {
          if (busy || over) return;
          if (typed.length < n) { flash(slots, 'bad'); hint.textContent = `It has ${n} letters`; return; }
          const ok = accept(blank.word, typed);
          [...slots.children].forEach((s, i) => { s.classList.remove('cur'); s.classList.add(ok ? 'good' : 'bad'); s.textContent = (ok ? typed : blank.word)[i] || ''; });
          blankEl.textContent = (ok ? typed : blank.word);
          blankEl.classList.add(ok ? 'good' : 'bad');
          hint.textContent = ok ? 'Spot on!' : `You typed “${typed.toUpperCase()}”`;
          resolve(ok, p, c, null, null, mean, body, false, 1.5);
        },
      });
    }

    function resolve(ok, p, c, box, btn, mean, body, isMeaning = false, mult = 1) {
      busy = true;
      answered++;
      reviewLog.push({ k: p.s, ok });
      const secs = (performance.now() - startAt) / 1000;
      if (box) {
        [...box.children].forEach((b) => {
          b.disabled = true;
          const isRight = isMeaning ? b.textContent === p.full : b.textContent === '…' + p.e;
          if (isRight) b.classList.add('good');
          else if (b !== btn) b.classList.add('dim');
        });
        if (btn && !ok) btn.classList.add('bad');
      }
      c.classList.add(ok ? 'good' : 'bad');
      if (ok) {
        right++; streak++;
        const speed = Math.max(0, Math.round(50 - secs * 5));
        const pts = Math.round((70 + 20 * p.d + speed) * mult * (isMeaning ? 1.15 : 1)) + (streak >= 3 ? 10 * Math.min(streak - 2, 5) : 0);
        score += pts; ctx.hud.setScore(score);
        sfx.correct(); flash(c, 'good');
        floatText(root, `+${pts}`, { y: '4%' });
      } else {
        streak = 0;
        sfx.wrong(); flash(c, 'bad');
      }
      mean.replaceChildren(isMeaning ? el('span', {}, el('b', {}, p.full)) : el('span', {}, el('b', {}, 'Meaning: '), p.m));
      // pause the clock while the meaning is on screen (reading is part of learning)
      const t0 = timer ? timer.remaining() : 0;
      const holdMs = ok ? 1700 : 2600;
      let advanced = false;
      const go = () => {
        if (advanced || over) return; advanced = true;
        freezeUntil = 0;
        nextRound();
      };
      const next = el('button', { class: 'bf-btn secondary pp-next', type: 'button', onclick: go }, round >= ROUNDS ? 'Finish' : 'Next →');
      body.append(next);
      if (kb) { kb.destroy(); kb = null; }
      later(go, holdMs);
      freezeUntil = performance.now() + holdMs;
      freezeFrom = t0;
    }
    // keep the timer frozen during the reveal by topping it back up every frame
    let freezeUntil = 0, freezeFrom = 0, raf = 0;
    const freezeLoop = () => {
      if (over) return;
      if (timer && performance.now() < freezeUntil && timer.remaining() < freezeFrom) timer.add(freezeFrom - timer.remaining());
      raf = requestAnimationFrame(freezeLoop);
    };
    raf = requestAnimationFrame(freezeLoop);

    const onKey = (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey || over) return;
      if (/^[1-4]$/.test(e.key) && !busy) {
        const b = wrap.querySelectorAll('.pp-opts .bf-choice')[Number(e.key) - 1];
        if (b) { e.preventDefault(); b.click(); }
      } else if ((e.key === 'Enter' || e.key === ' ') && busy) {
        const n = wrap.querySelector('.pp-next');
        if (n) { e.preventDefault(); n.click(); }
      }
    };
    window.addEventListener('keydown', onKey);

    function end(completed) {
      if (over) return;
      over = true;
      window.removeEventListener('keydown', onKey);
      cancelAnimationFrame(raf);
      clearKb();
      timeouts.forEach(clearTimeout); timeouts.clear();
      let bonus = 0;
      if (completed && timer) { bonus = Math.round(timer.remaining() * 4 * (right / ROUNDS)); score += bonus; timer.stop(); }
      ctx.hud.setScore(score);
      const denom = answered + (!completed && !busy && round > 0 ? 1 : 0);
      ctx.finish({ score, accuracy: denom ? right / denom : 0,
        stats: { correct: right, answered, timeBonus: bonus, typed: modeCount.word, meaning: modeCount.meaning, review: reviewLog } });
    }

    timer = ctx.startTimer(75, () => end(false));
    nextRound();

    return {
      destroy() { over = true; window.removeEventListener('keydown', onKey); cancelAnimationFrame(raf); timeouts.forEach(clearTimeout); timeouts.clear(); clearKb(); },
    };
  },
};
