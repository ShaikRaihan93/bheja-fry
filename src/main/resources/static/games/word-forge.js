import { el, keyboard, sfx, flash, floatText, byLevel } from '../js/game-kit.js';

const STYLE = `
.wf { flex: 1; min-height: 0; display: flex; flex-direction: column; gap: 10px; }
.wf-loading { flex: 1; display: grid; place-items: center; color: var(--bf-text-muted); font-weight: 600; }
.wf-loading span { display: inline-block; animation: wf-pulse 1s ease-in-out infinite; }
.wf-word { position: relative; min-height: 52px; display: flex; align-items: center; justify-content: center; gap: 3px; border-radius: var(--bf-radius);
  background: var(--bf-surface); box-shadow: inset 0 0 0 2px var(--bf-border); font-family: var(--bf-font-display); font-weight: 800;
  font-size: clamp(26px, 7.5vw, 34px); letter-spacing: .08em; text-transform: uppercase; transition: box-shadow .2s; }
.wf-word.good { box-shadow: inset 0 0 0 2px var(--bf-success); } .wf-word.bad { box-shadow: inset 0 0 0 2px var(--bf-danger); }
.wf-word .ph { color: var(--bf-text-muted); font: 600 15px var(--bf-font-body); letter-spacing: 0; text-transform: none; }
.wf-word .caret { width: 3px; height: 30px; border-radius: 2px; background: var(--bf-accent); animation: wf-blink 1s steps(1) infinite; }
.wf-word .lt { animation: wf-pop .14s var(--bf-ease); }
.wf-msg { text-align: center; font-size: 13px; font-weight: 700; min-height: 18px; color: var(--bf-text-muted); transition: color .2s; }
.wf-msg.good { color: var(--bf-success); } .wf-msg.bad { color: var(--bf-danger); }
.wf-tiles { display: flex; justify-content: center; gap: 7px; }
.wf-tiles .bf-tile { width: min(46px, 12.5vw); font-size: clamp(20px, 6vw, 24px); text-transform: uppercase; font-family: var(--bf-font-display); font-weight: 800;
  transition: transform .25s var(--bf-ease), background .15s, color .15s; touch-action: manipulation; }
.wf-tiles .bf-tile.on { transform: translateY(3px) scale(.94); }
.wf-tiles.shuffling .bf-tile { animation: wf-spin .35s var(--bf-ease); }
.wf-tools { display: flex; gap: 8px; justify-content: center; }
.wf-tools .bf-btn { padding: 9px 16px; font-size: 14px; min-height: 40px; }
.wf-found { flex: 1; min-height: 44px; overflow-y: auto; background: var(--bf-surface-2); border-radius: var(--bf-radius); padding: 8px; align-content: flex-start;
  display: flex; flex-wrap: wrap; gap: 6px; }
.wf-found .empty { color: var(--bf-text-muted); font-size: 13px; margin: auto; text-align: center; padding: 4px; }
.wf-chip { display: inline-flex; align-items: baseline; gap: 4px; background: var(--bf-surface); border-radius: 99px; padding: 4px 10px; font-weight: 700; font-size: 14px;
  box-shadow: 0 1px 0 var(--bf-border); text-transform: uppercase; letter-spacing: .03em; animation: wf-chip .3s var(--bf-ease); }
.wf-chip small { color: var(--bf-text-muted); font-size: 11px; font-weight: 700; letter-spacing: 0; }
.wf-chip.pangram { background: var(--bf-gold); color: #3B2A00; } .wf-chip.pangram small { color: #3B2A00; }
.wf-chip.flash { animation: wf-chip-flash .6s var(--bf-ease); }
.wf-head { display: flex; justify-content: space-between; font-size: 12px; color: var(--bf-text-muted); font-weight: 700; padding: 0 4px; margin-bottom: -4px; }
.wf .bf-keyboard .bf-key { min-height: 44px; }
.wf .bf-keyboard .bf-key.used { opacity: .18; }
.wf .bf-keyboard .bf-key.avail { color: var(--bf-accent); }
.wf-end { position: absolute; inset: 0; z-index: 3; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 10px; text-align: center;
  background: color-mix(in srgb, var(--bf-bg) 94%, transparent); animation: wf-fade .25s var(--bf-ease); padding: 16px; }
.wf-end h2 { font-family: var(--bf-font-display); margin: 0; font-size: 28px; }
.wf-end p { margin: 0; color: var(--bf-text-muted); font-size: 14px; }
.wf-end .list { display: flex; flex-wrap: wrap; justify-content: center; gap: 6px; max-width: 340px; }
@keyframes wf-blink { 50% { opacity: 0; } }
@keyframes wf-pop { from { transform: scale(1.3); } to { transform: none; } }
@keyframes wf-chip { from { transform: scale(.6); opacity: 0; } to { transform: none; opacity: 1; } }
@keyframes wf-chip-flash { 0%, 100% { transform: none; } 30% { transform: scale(1.15); } }
@keyframes wf-spin { 50% { transform: scale(.7) rotate(-12deg); } }
@keyframes wf-fade { from { opacity: 0; } }
@keyframes wf-pulse { 50% { opacity: .4; } }
`;

const POINTS = { 3: 10, 4: 20, 5: 35, 6: 55, 7: 80, 8: 110 };

function unpack(groups) {
  const out = [];
  for (const [len, str] of Object.entries(groups)) {
    const n = Number(len);
    for (let i = 0; i < str.length; i += n) out.push(str.slice(i, i + n));
  }
  return out;
}
function counts(w) { const c = {}; for (const ch of w) c[ch] = (c[ch] || 0) + 1; return c; }
function fits(word, avail) {
  const c = {};
  for (const ch of word) { c[ch] = (c[ch] || 0) + 1; if (!avail[ch] || c[ch] > avail[ch]) return false; }
  return true;
}

export default {
  id: 'word-forge',
  title: 'Word Forge',
  category: 'LANGUAGE',
  durationSec: 75,
  scoreScale: 500,
  howTo: [
    'Make words of 3 or more letters from the tiles. Tap tiles or type.',
    'Longer words score more. Use every tile for a big bonus!',
    'Stuck? Shuffle the tiles for a fresh look.',
  ],
  mount(root, ctx) {
    const L = ctx.level, rng = ctx.rng;
    let over = false, destroyed = false, kb = null, timer = null;
    const timeouts = new Set();
    const later = (fn, ms) => { const t = setTimeout(() => { timeouts.delete(t); fn(); }, ms); timeouts.add(t); };
    const wrap = el('div', { class: 'wf' }, el('div', { class: 'wf-loading' }, el('span', {}, 'Heating the forge…')));
    root.append(el('style', {}, STYLE), wrap);

    Promise.all([import('./data/words-forge-valid.js'), import('./data/words-forge-common.js')]).then(([v, c]) => {
      if (destroyed) return;
      start(new Set(unpack(v.default)), new Set(unpack(c.common)), unpack(c.sources));
    }).catch((e) => {
      console.error(e);
      wrap.replaceChildren(el('div', { class: 'wf-loading' }, 'Could not load the word list.'));
      later(() => ctx.finish({ score: 0, accuracy: 0, stats: { error: 1 } }), 1500);
    });

    function start(valid, common, sources) {
      // ---- choose the source word ----
      const want7 = L <= 3 ? 0 : L <= 6 ? 0.5 : 0.85;
      const len = rng.chance(want7) ? 7 : 6;
      const pool = sources.filter((w) => w.length === len);
      const source = rng.pick(pool.length ? pool : sources);
      const avail = counts(source);
      const possible = [...valid].filter((w) => w.length <= source.length && fits(w, avail));
      const possibleCommon = possible.filter((w) => common.has(w));
      const target = Math.max(4, Math.min(Math.round(byLevel(L, 6, 15)), Math.round(possibleCommon.length * 0.6)));

      let letters = rng.shuffle(source.split(''));
      let picked = [];          // indices into letters
      let score = 0, valids = 0, invalids = 0;
      const found = new Map();  // word -> chip

      // ---- UI ----
      const wordEl = el('div', { class: 'wf-word', 'aria-live': 'polite' });
      const msg = el('div', { class: 'wf-msg' }, ' ');
      const tilesEl = el('div', { class: 'wf-tiles' });
      const head = el('div', { class: 'wf-head' }, el('span', {}, 'Found 0'), el('span', {}, `${possible.length} possible`));
      const foundEl = el('div', { class: 'wf-found' }, el('div', { class: 'empty' }, 'Your words will appear here'));
      const shuffleBtn = el('button', { class: 'bf-btn secondary', type: 'button', onclick: shuffle }, '⟳ Shuffle');
      const clearBtn = el('button', { class: 'bf-btn secondary', type: 'button', onclick: () => { picked = []; paint(); } }, '✕ Clear');
      const kbBox = el('div');
      wrap.replaceChildren(wordEl, msg, tilesEl, el('div', { class: 'wf-tools' }, shuffleBtn, clearBtn), head, foundEl, kbBox);

      function paintTiles() {
        tilesEl.replaceChildren(...letters.map((ch, i) => el('button', {
          class: 'bf-tile' + (picked.includes(i) ? ' on' : ''), type: 'button', 'aria-label': ch,
          onpointerdown: (e) => { e.preventDefault(); tapTile(i); },
        }, ch)));
      }
      function paint() {
        const word = picked.map((i) => letters[i]).join('');
        wordEl.classList.remove('good', 'bad');
        if (word.length === 1 && msg.classList.contains('bad')) say('\u00a0');
        if (!word) wordEl.replaceChildren(el('span', { class: 'ph' }, 'Tap tiles or type a word'));
        else wordEl.replaceChildren(...word.split('').map((ch, i) => el('span', { class: i === word.length - 1 ? 'lt' : '' }, ch)), el('i', { class: 'caret' }));
        [...tilesEl.children].forEach((t, i) => t.classList.toggle('on', picked.includes(i)));
      }
      function say(text, kind = '') { msg.textContent = text; msg.className = 'wf-msg ' + kind; }
      function tapTile(i) {
        if (over) return;
        sfx.tap();
        const at = picked.indexOf(i);
        if (at === -1) picked.push(i);
        else if (at === picked.length - 1) picked.pop();
        else return;
        paint();
      }
      function typeLetter(ch) {
        if (over) return;
        const i = letters.findIndex((c, k) => c === ch && !picked.includes(k));
        if (i === -1) { flash(wordEl, 'bad'); return; }
        picked.push(i); paint();
      }
      function shuffle() {
        if (over) return;
        const word = picked.map((i) => letters[i]);
        letters = rng.shuffle(letters);
        // re-map picked tiles to new positions holding the same letters
        const used = new Set();
        picked = word.map((ch) => { const k = letters.findIndex((c, j) => c === ch && !used.has(j)); used.add(k); return k; });
        tilesEl.classList.remove('shuffling'); void tilesEl.offsetWidth; tilesEl.classList.add('shuffling');
        paintTiles(); paint();
      }
      function submit() {
        if (over) return;
        const word = picked.map((i) => letters[i]).join('');
        if (!word) return;
        if (word.length < 3) return reject('Use at least 3 letters');
        if (found.has(word)) {
          const chip = found.get(word); chip.classList.remove('flash'); void chip.offsetWidth; chip.classList.add('flash');
          chip.scrollIntoView({ block: 'nearest' });
          return reject('Already found', true);
        }
        if (!valid.has(word)) return reject('Not in the word list');
        valids++;
        const pangram = word.length === source.length;
        const pts = (POINTS[word.length] || 110) + (pangram ? 50 : 0);
        score += pts; ctx.hud.setScore(score);
        ctx.hud.setInfo(`${found.size + 1} word${found.size ? 's' : ''}`);
        sfx.correct();
        if (pangram) sfx.levelUp();
        wordEl.classList.add('good'); flash(wordEl, 'good');
        say(pangram ? `All tiles used! +${pts}` : word.length >= 6 ? `Superb! +${pts}` : word.length >= 5 ? `Great word! +${pts}` : `+${pts}`, 'good');
        floatText(root, `+${pts}`, { y: '2%', color: pangram ? 'var(--bf-gold)' : 'var(--bf-success)' });
        if (!found.size) foundEl.replaceChildren();
        const chip = el('span', { class: 'wf-chip' + (pangram ? ' pangram' : '') }, word, el('small', {}, pts));
        found.set(word, chip);
        foundEl.prepend(chip);
        foundEl.scrollTop = 0;
        head.firstChild.textContent = `Found ${found.size}`;
        later(() => { if (!over) { picked = []; paint(); } }, 260);
      }
      function reject(text, soft = false) {
        if (!soft) invalids++;
        sfx.wrong();
        wordEl.classList.add('bad'); flash(wordEl, 'bad');
        say(text, 'bad');
        later(() => { if (!over) { picked = []; paint(); } }, 380);
      }

      paintTiles(); paint();
      const srcSet = new Set(source);
      kb = keyboard(kbBox, {
        enterLabel: 'Enter',
        onKey: (ch) => { const c = ch.toLowerCase(); if (srcSet.has(c)) typeLetter(c); else { flash(wordEl, 'bad'); } },
        onBackspace: () => { if (!over) { picked.pop(); paint(); } },
        onEnter: submit,
      });
      for (const ch of 'abcdefghijklmnopqrstuvwxyz') kb.mark(ch.toUpperCase(), srcSet.has(ch) ? 'avail' : 'used');
      const onSpace = (e) => { if (e.key === ' ' && !over) { e.preventDefault(); shuffle(); } };
      window.addEventListener('keydown', onSpace);
      cleanup.push(() => window.removeEventListener('keydown', onSpace));

      timer = ctx.startTimer(75, finish);

      function finish() {
        if (over) return;
        over = true;
        if (kb) { kb.destroy(); kb = null; }
        const missed = possibleCommon.filter((w) => !found.has(w)).sort((a, b) => b.length - a.length || (a < b ? -1 : 1));
        const longest = missed.slice(0, 8);
        const allFound = found.size;
        const precision = valids + invalids ? valids / (valids + invalids) : 0;
        const progress = Math.min(1, allFound / target);
        const accuracy = Math.max(0, Math.min(1, progress * 0.75 + precision * 0.25 * (allFound ? 1 : 0)));

        root.append(el('div', { class: 'wf-end' },
          el('h2', {}, allFound ? `${allFound} word${allFound === 1 ? '' : 's'} forged!` : 'Time!'),
          el('p', {}, longest.length ? 'Words you could also have made:' : 'You found every common word!'),
          el('div', { class: 'list' }, longest.map((w) => el('span', { class: 'wf-chip' + (w.length === source.length ? ' pangram' : '') }, w))),
        ));
        later(() => ctx.finish({ score, accuracy, stats: { words: allFound, possible: possible.length, invalid: invalids, source: source.length } }), 2800);
      }
    }

    const cleanup = [];
    return {
      destroy() {
        destroyed = true; over = true;
        timeouts.forEach(clearTimeout); timeouts.clear();
        if (kb) { kb.destroy(); kb = null; }
        cleanup.forEach((f) => f());
      },
    };
  },
};
