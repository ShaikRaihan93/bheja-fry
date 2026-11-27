import { el, keyboard, sfx, flash, floatText } from '../js/game-kit.js';
import WORDS from './data/hangman-words.js';

const STYLE = `
.hm { flex: 1; min-height: 0; display: flex; flex-direction: column; gap: 8px; }
.hm-top { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.hm-cat { font-size: 12px; font-weight: 800; letter-spacing: .07em; text-transform: uppercase; color: var(--bf-accent); background: var(--bf-accent-soft);
  padding: 5px 12px; border-radius: 99px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; min-width: 0; }
.hm-lives { display: flex; gap: 4px; flex: none; }
.hm-lives i { width: 12px; height: 12px; border-radius: 50%; background: var(--bf-gold); box-shadow: inset 0 -2px 0 rgba(0,0,0,.15); transition: background .3s, transform .3s; }
.hm-lives i.gone { background: var(--bf-border); transform: scale(.75); box-shadow: none; }
.hm-art { flex: 1; min-height: 90px; max-height: 210px; position: relative; }
.hm-art svg { position: absolute; inset: 0; width: 100%; height: 100%; }
.hm-word { display: flex; justify-content: center; flex-wrap: wrap; gap: 4px; min-height: 48px; align-items: flex-end; }
.hm-slot { width: var(--hm-w, 34px); height: calc(var(--hm-w, 34px) * 1.25); border-bottom: 3px solid var(--bf-text-muted); display: grid; place-items: center;
  font-family: var(--bf-font-display); font-weight: 800; font-size: calc(var(--hm-w, 34px) * .78); text-transform: uppercase; line-height: 1; }
.hm-slot.shown { border-color: var(--bf-accent); animation: hm-pop .3s var(--bf-ease); }
.hm-slot.miss { color: var(--bf-danger); border-color: var(--bf-danger); }
.hm-word.solved .hm-slot { color: var(--bf-success); border-color: var(--bf-success); }
.hm-msg { text-align: center; font-size: 13px; font-weight: 700; min-height: 18px; color: var(--bf-text-muted); }
.hm-msg.good { color: var(--bf-success); } .hm-msg.bad { color: var(--bf-danger); }
.hm .bf-keyboard .bf-key.wide { display: none; }
.hm .bf-keyboard .bf-key { min-height: 46px; transition: background .2s, color .2s, opacity .2s; }
.hm .bf-keyboard .bf-key.hm-good { background: var(--bf-success); color: #fff; box-shadow: 0 3px 0 rgba(0,0,0,.2); }
.hm .bf-keyboard .bf-key.hm-bad { background: var(--bf-danger-soft); color: var(--bf-danger); opacity: .55; box-shadow: none; }
/* ---- the frying brain ---- */
.hm-art .flame { transform-box: fill-box; transform-origin: 50% 100%; transform: scale(0); transition: transform .45s var(--bf-ease); }
.hm-art .flame.f1 { animation: hm-flicker .5s ease-in-out infinite alternate; }
.hm-art .flame.f2 { animation: hm-flicker .42s ease-in-out infinite alternate-reverse; }
.hm-art .brain-body { transition: fill .5s; }
.hm-art .steam, .hm-art .sweat, .hm-art .brow, .hm-art .sizzle, .hm-art .smoke, .hm-art .dizzy { opacity: 0; transition: opacity .4s; }
.hm-art .steam path { animation: hm-steam 1.6s ease-in-out infinite; }
.hm-art .steam path:nth-child(2) { animation-delay: .5s; } .hm-art .steam path:nth-child(3) { animation-delay: 1s; }
.hm-art .smoke circle { animation: hm-smoke 2s ease-out infinite; transform-box: fill-box; transform-origin: center; }
.hm-art .smoke circle:nth-child(2) { animation-delay: .6s; } .hm-art .smoke circle:nth-child(3) { animation-delay: 1.2s; }
.hm-art .mouth { opacity: 0; transition: opacity .2s; }
.hm-art.jolt .brain { animation: hm-jolt .4s var(--bf-ease); transform-box: fill-box; transform-origin: 50% 100%; }
.hm-art.happy .brain { animation: hm-hop .5s var(--bf-ease); transform-box: fill-box; transform-origin: 50% 100%; }
@keyframes hm-flicker { from { transform: scale(var(--fs, 0)) scaleY(.92); } to { transform: scale(var(--fs, 0)) scaleY(1.06); } }
@keyframes hm-steam { 0% { transform: translateY(6px); opacity: 0; } 40% { opacity: .9; } 100% { transform: translateY(-10px); opacity: 0; } }
@keyframes hm-smoke { 0% { transform: translateY(0) scale(.6); opacity: .8; } 100% { transform: translateY(-22px) scale(1.4); opacity: 0; } }
@keyframes hm-jolt { 30% { transform: translateY(-6px) rotate(-3deg); } 60% { transform: translateY(0) rotate(2deg); } }
@keyframes hm-hop { 40% { transform: translateY(-10px) scale(1.04); } }
@keyframes hm-pop { 0% { transform: scale(.4); } 60% { transform: scale(1.15); } 100% { transform: none; } }
`;

// brain colour per fry stage (0 fresh … 7 fully fried)
const BRAIN = ['#F9B8CF', '#F9B8CF', '#F6C3A0', '#F2C979', '#E9B04F', '#D8913A', '#B8702A', '#7A4318'];
const ART = `
<svg viewBox="0 0 200 160" role="img" aria-label="A cartoon brain frying in a pan">
  <g class="smoke" fill="var(--bf-text-muted)">
    <circle cx="78" cy="30" r="7"/><circle cx="102" cy="22" r="9"/><circle cx="124" cy="30" r="7"/>
  </g>
  <g class="steam" fill="none" stroke="var(--bf-text-muted)" stroke-width="3" stroke-linecap="round">
    <path d="M74 42 q-5 -6 0 -12 t0 -12"/><path d="M100 36 q-5 -6 0 -12 t0 -12"/><path d="M126 42 q-5 -6 0 -12 t0 -12"/>
  </g>
  <ellipse cx="100" cy="104" rx="70" ry="9" fill="color-mix(in srgb, var(--bf-text) 55%, var(--bf-bg))"/>
  <g class="brain">
    <path class="brain-body" fill="#F9B8CF" stroke="color-mix(in srgb, var(--bf-language) 70%, #000)" stroke-width="3" stroke-linejoin="round"
      d="M62 104 C46 104 40 90 47 81 C40 70 50 56 63 60 C64 47 81 42 90 50 C96 41 113 41 117 51 C130 46 144 57 139 68 C150 74 147 92 135 95 C133 103 122 106 114 104 Z"/>
    <g fill="none" stroke="color-mix(in srgb, var(--bf-language) 55%, #000)" stroke-width="2.5" stroke-linecap="round" opacity=".55">
      <path d="M97 51 C92 60 101 66 95 75"/><path d="M62 66 C71 63 76 71 69 77"/><path d="M124 60 C115 62 115 72 124 75"/><path d="M58 88 C64 84 70 90 66 96"/><path d="M128 84 C134 88 132 96 126 98"/>
    </g>
    <g class="eyes" fill="#2A1A2E">
      <circle class="eye" cx="84" cy="80" r="4.5"/><circle class="eye" cx="112" cy="80" r="4.5"/>
      <circle cx="85.5" cy="78.5" r="1.4" fill="#fff"/><circle cx="113.5" cy="78.5" r="1.4" fill="#fff"/>
    </g>
    <g class="dizzy" stroke="#2A1A2E" stroke-width="3" stroke-linecap="round">
      <path d="M79 75 l10 10 M89 75 l-10 10"/><path d="M107 75 l10 10 M117 75 l-10 10"/>
    </g>
    <g class="brow" stroke="#2A1A2E" stroke-width="2.5" stroke-linecap="round"><path d="M77 72 l10 -4"/><path d="M119 72 l-10 -4"/></g>
    <path class="mouth m-smile" d="M89 89 Q98 97 107 89" fill="none" stroke="#2A1A2E" stroke-width="3" stroke-linecap="round"/>
    <path class="mouth m-flat" d="M90 92 L106 92" fill="none" stroke="#2A1A2E" stroke-width="3" stroke-linecap="round"/>
    <path class="mouth m-wavy" d="M87 93 q3 -4 6 0 t6 0 t6 0 t4 0" fill="none" stroke="#2A1A2E" stroke-width="3" stroke-linecap="round"/>
    <ellipse class="mouth m-o" cx="98" cy="93" rx="4.5" ry="5.5" fill="#2A1A2E"/>
    <path class="sweat" d="M138 62 C134 70 134 74 138 75 C142 74 142 70 138 62 Z" fill="#9FD6FF" stroke="#3B82C4" stroke-width="1.5"/>
    <circle cx="70" cy="88" r="5" fill="#F06B9A" opacity=".35"/><circle cx="126" cy="88" r="5" fill="#F06B9A" opacity=".35"/>
  </g>
  <g class="sizzle" stroke="var(--bf-gold)" stroke-width="3" stroke-linecap="round">
    <path d="M36 82 l-9 -4"/><path d="M34 96 l-10 0"/><path d="M160 80 l9 -4"/><path d="M162 94 l10 0"/>
  </g>
  <path d="M30 104 L170 104 C166 126 150 133 100 133 C50 133 34 126 30 104 Z" fill="color-mix(in srgb, var(--bf-text) 78%, var(--bf-bg))"/>
  <path d="M40 112 C70 118 130 118 160 112" fill="none" stroke="var(--bf-bg)" stroke-opacity=".25" stroke-width="3" stroke-linecap="round"/>
  <rect x="166" y="100" width="32" height="9" rx="4.5" fill="color-mix(in srgb, var(--bf-text) 78%, var(--bf-bg))"/>
  <g transform="translate(0 2)">
    <path class="flame f1" d="M72 158 C60 148 66 138 72 128 C78 138 84 148 72 158 Z" fill="var(--bf-primary)"/>
    <path class="flame f2" d="M100 158 C86 146 93 132 100 120 C107 132 114 146 100 158 Z" fill="var(--bf-primary)"/>
    <path class="flame f1" d="M128 158 C116 148 122 138 128 128 C134 138 140 148 128 158 Z" fill="var(--bf-primary)"/>
    <path class="flame f2" d="M100 158 C93 151 96 143 100 136 C104 143 107 151 100 158 Z" fill="var(--bf-gold)"/>
  </g>
</svg>`;

export default {
  id: 'hangman',
  title: 'Hangman',
  category: 'LANGUAGE',
  durationSec: 90,
  scoreScale: 900,
  howTo: [
    'Guess the hidden word one letter at a time. The category is your clue.',
    'Each wrong letter heats the pan. Too many and the brain is fried!',
    'Solve as many words as you can in 90 seconds.',
  ],
  mount(root, ctx) {
    const L = ctx.level, rng = ctx.rng;
    const maxWrong = L <= 4 ? 7 : 6;
    const tierW = L <= 2 ? [1, 0, 0] : L <= 4 ? [0.6, 0.4, 0] : L <= 6 ? [0.25, 0.6, 0.15] : L <= 8 ? [0.05, 0.55, 0.4] : [0, 0.4, 0.6];
    const bank = [];
    for (const [cat, tiers] of Object.entries(WORDS)) tiers.forEach((s, t) => s.split(/\s+/).filter(Boolean).forEach((w) => bank.push({ w: w.toUpperCase(), cat, tier: t + 1 })));
    const used = new Set();
    let lastCat = '';
    function pickWord() {
      let r = rng(), tier = 3;
      if ((r -= tierW[0]) < 0) tier = 1; else if ((r -= tierW[1]) < 0) tier = 2;
      let pool = bank.filter((b) => b.tier === tier && !used.has(b.w) && b.cat !== lastCat);
      if (!pool.length) pool = bank.filter((b) => !used.has(b.w));
      const b = rng.pick(pool);
      used.add(b.w); lastCat = b.cat;
      return b;
    }

    let over = false, busy = false, score = 0, solved = 0, failed = 0, totalRight = 0, totalWrong = 0;
    let cur = null, guessed = new Set(), wrong = 0;
    const timeouts = new Set();
    const later = (fn, ms) => { const t = setTimeout(() => { timeouts.delete(t); fn(); }, ms); timeouts.add(t); };

    const catEl = el('span', { class: 'hm-cat' });
    const livesEl = el('div', { class: 'hm-lives', 'aria-label': 'Guesses left' });
    const art = el('div', { class: 'hm-art', html: ART });
    const wordEl = el('div', { class: 'hm-word' });
    const msg = el('div', { class: 'hm-msg' }, ' ');
    const kbBox = el('div');
    const wrap = el('div', { class: 'hm' }, el('div', { class: 'hm-top' }, catEl, livesEl), art, msg, wordEl, kbBox);
    root.append(el('style', {}, STYLE), wrap);
    const q = (s) => art.querySelectorAll(s);
    const kb = keyboard(kbBox, { showEnter: false, onKey: guess, onBackspace: () => {} });

    function setStage() {
      const st = Math.min(7, Math.round((wrong / maxWrong) * 7));
      q('.brain-body')[0].setAttribute('fill', BRAIN[st]);
      const fs = st === 0 ? 0 : 0.35 + st * 0.1;
      q('.flame').forEach((f, i) => { f.style.setProperty('--fs', i === 1 ? Math.min(1.15, fs + 0.1) : fs); f.style.transform = `scale(${fs})`; });
      q('.steam')[0].style.opacity = st >= 3 ? '1' : '0';
      q('.sweat')[0].style.opacity = st >= 2 && st < 7 ? '1' : '0';
      q('.brow')[0].style.opacity = st >= 2 && st < 7 ? '1' : '0';
      q('.sizzle')[0].style.opacity = st >= 5 ? '1' : '0';
      q('.smoke')[0].style.opacity = st >= 7 ? '1' : '0';
      q('.dizzy')[0].style.opacity = st >= 7 ? '1' : '0';
      q('.eyes')[0].style.opacity = st >= 7 ? '0' : '1';
      const mouth = st <= 1 ? 'm-smile' : st <= 3 ? 'm-flat' : st <= 5 ? 'm-wavy' : 'm-o';
      q('.mouth').forEach((m) => { m.style.opacity = m.classList.contains(mouth) ? '1' : '0'; });
      [...livesEl.children].forEach((d, i) => d.classList.toggle('gone', i >= maxWrong - wrong));
    }
    function bump(cls) { art.classList.remove('jolt', 'happy'); void art.offsetWidth; art.classList.add(cls); }

    function newWord() {
      if (over) return;
      cur = pickWord(); guessed = new Set(); wrong = 0; busy = false;
      kb.reset();
      catEl.textContent = cur.cat;
      livesEl.replaceChildren(...Array.from({ length: maxWrong }, () => el('i')));
      const n = cur.w.length;
      const avail = Math.max(240, (wrap.clientWidth || 320));
      const w = Math.max(18, Math.min(36, Math.floor((avail - (n - 1) * 4) / n)));
      wordEl.style.setProperty('--hm-w', w + 'px');
      wordEl.classList.remove('solved');
      wordEl.replaceChildren(...cur.w.split('').map(() => el('span', { class: 'hm-slot' })));
      msg.textContent = `${n} letters`; msg.className = 'hm-msg';
      setStage();
      ctx.hud.setInfo(`Solved ${solved}`);
    }

    function guess(ch) {
      if (over || busy || !cur || guessed.has(ch)) return;
      guessed.add(ch);
      if (cur.w.includes(ch)) {
        totalRight++;
        kb.mark(ch, 'hm-good');
        sfx.tap();
        [...wordEl.children].forEach((s, i) => { if (cur.w[i] === ch) { s.textContent = ch; s.classList.add('shown'); } });
        const left = [...new Set(cur.w)].filter((c) => !guessed.has(c)).length;
        msg.textContent = left ? `Nice! ${left} more letter${left === 1 ? '' : 's'} to find` : ''; msg.className = 'hm-msg good';
        if (!left) win();
      } else {
        totalWrong++; wrong++;
        kb.mark(ch, 'hm-bad');
        sfx.wrong();
        bump('jolt');
        setStage();
        const left = maxWrong - wrong;
        msg.textContent = left ? `No ${ch}. ${left} guess${left === 1 ? '' : 'es'} left` : ''; msg.className = 'hm-msg bad';
        if (left <= 0) lose();
      }
    }

    function win() {
      busy = true; solved++;
      const lives = maxWrong - wrong;
      const pts = Math.round((40 + 8 * cur.w.length + 15 * lives) * (1 + 0.25 * (cur.tier - 1)));
      score += pts; ctx.hud.setScore(score); ctx.hud.setInfo(`Solved ${solved}`);
      wordEl.classList.add('solved');
      sfx.correct(); flash(wordEl, 'good'); bump('happy');
      floatText(root, `+${pts}`, { y: '30%' });
      msg.textContent = lives === maxWrong ? 'Flawless! Not even warm.' : 'Solved! Saved from the pan.'; msg.className = 'hm-msg good';
      later(newWord, 1200);
    }
    function lose() {
      busy = true; failed++;
      [...wordEl.children].forEach((s, i) => { if (!s.textContent) { s.textContent = cur.w[i]; s.classList.add('miss'); } });
      flash(wordEl, 'bad');
      msg.textContent = `Fried! The word was ${cur.w}`; msg.className = 'hm-msg bad';
      later(newWord, 2000);
    }

    function end() {
      if (over) return;
      over = true;
      timeouts.forEach(clearTimeout); timeouts.clear();
      let partial = 0, attempts = solved + failed;
      if (!busy && cur && guessed.size > 0) {
        const uniq = [...new Set(cur.w)];
        partial = 0.5 * (uniq.filter((c) => guessed.has(c)).length / uniq.length);
        attempts++;
      }
      const accuracy = attempts ? Math.min(1, (solved + partial) / attempts) : 0;
      ctx.finish({ score, accuracy, stats: { solved, failed, rightGuesses: totalRight, wrongGuesses: totalWrong } });
    }

    ctx.startTimer(90, end);
    newWord();
    return {
      destroy() { over = true; timeouts.forEach(clearTimeout); timeouts.clear(); kb.destroy(); },
    };
  },
};
