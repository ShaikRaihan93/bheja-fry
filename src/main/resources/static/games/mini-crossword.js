import { el, keyboard, sfx, flash, floatText } from '../js/game-kit.js';
import CLUES from './data/crossword-clues.js';

const STYLE = `
.mc { flex: 1; min-height: 0; display: flex; flex-direction: column; gap: 8px; }
.mc-clue { display: flex; align-items: center; gap: 6px; background: var(--bf-accent-soft); border-radius: var(--bf-radius); padding: 4px; min-height: 54px; }
.mc-clue .nav { flex: none; width: 36px; height: 44px; border: 0; border-radius: 12px; background: transparent; color: var(--bf-accent); font-size: 22px; font-weight: 800; cursor: pointer; }
.mc-clue .nav:active { background: var(--bf-surface); }
.mc-clue .txt { flex: 1; min-width: 0; display: flex; align-items: center; gap: 8px; cursor: pointer; }
.mc-clue .num { flex: none; font-weight: 800; font-size: 13px; color: #fff; background: var(--bf-accent); border-radius: 8px; padding: 3px 7px; }
.mc-clue .q { font-size: 15px; font-weight: 600; line-height: 1.25; color: var(--bf-text); display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
.mc-clue.swap .q { animation: mc-in .2s var(--bf-ease); }
.mc-gridwrap { flex: 1; min-height: 120px; display: grid; place-items: center; }
.mc-grid { display: grid; gap: 3px; touch-action: manipulation; }
.mc-cell { position: relative; width: var(--mc-cell); height: var(--mc-cell); border-radius: 6px; background: var(--bf-surface); box-shadow: inset 0 0 0 2px var(--bf-border);
  display: grid; place-items: center; font-family: var(--bf-font-display); font-weight: 800; font-size: calc(var(--mc-cell) * .56); text-transform: uppercase;
  cursor: pointer; user-select: none; line-height: 1; transition: background .12s, box-shadow .12s, color .12s; color: var(--bf-text); }
.mc-cell.blk { background: transparent; box-shadow: none; cursor: default; }
.mc-cell.blk::after { content: ''; position: absolute; inset: 22%; border-radius: 50%; background: var(--bf-border); opacity: .6; }
.mc-cell .n { position: absolute; top: 2px; left: 3px; font: 700 calc(var(--mc-cell) * .22)/1 var(--bf-font-body); color: var(--bf-text-muted); }
.mc-cell.word { background: var(--bf-accent-soft); }
.mc-cell.sel { background: var(--bf-accent); color: #fff; box-shadow: none; }
.mc-cell.sel .n { color: rgba(255,255,255,.85); }
.mc-cell.hint { color: var(--bf-accent); }
.mc-cell.sel.hint { color: #fff; }
.mc-cell.hint::before { content: ''; position: absolute; right: 3px; top: 3px; width: 5px; height: 5px; border-radius: 50%; background: var(--bf-gold); }
.mc-cell.wrong { color: var(--bf-danger); box-shadow: inset 0 0 0 2px var(--bf-danger); }
.mc-cell.sel.wrong { color: #fff; background: var(--bf-danger); }
.mc-cell.pop { animation: mc-pop .16s var(--bf-ease); }
.mc-grid.won .mc-cell:not(.blk) { background: var(--bf-success); color: #fff; box-shadow: none; animation: mc-win .5s var(--bf-ease) both; }
.mc-grid.won .mc-cell .n { color: rgba(255,255,255,.8); }
.mc-tools { display: flex; gap: 8px; justify-content: center; align-items: center; }
.mc-tools .bf-btn { padding: 8px 16px; font-size: 14px; min-height: 40px; }
.mc-tools .prog { font-size: 12px; font-weight: 700; color: var(--bf-text-muted); min-width: 64px; text-align: center; }
.mc .bf-keyboard { gap: 5px; }
.mc .bf-keyboard .bf-key { min-height: 44px; }
@keyframes mc-in { from { opacity: 0; transform: translateY(4px); } }
@keyframes mc-pop { 50% { transform: scale(1.12); } }
@keyframes mc-win { 0% { transform: scale(1); } 50% { transform: scale(1.12); } 100% { transform: scale(1); } }
`;

/** Build a crossword. Returns { n, grid, words:[{w,c,r,col,dir,num}] } */
export function buildCrossword(n, rng, pool, minWords) {
  const cand = pool.filter((p) => p.w.length >= 3 && p.w.length <= n);
  let best = null, bestScore = -1;
  const deadline = performance.now() + 220;
  for (let attempt = 0; attempt < 400 && (attempt < 20 || performance.now() < deadline); attempt++) {
    const grid = Array.from({ length: n }, () => Array(n).fill(null));
    const use = Array.from({ length: n }, () => Array.from({ length: n }, () => ''));
    const words = [];
    const usedW = new Set();
    const fits = (w, r, c, dir) => {
      const dr = dir === 'D' ? 1 : 0, dc = dir === 'A' ? 1 : 0;
      const er = r + dr * (w.length - 1), ec = c + dc * (w.length - 1);
      if (r < 0 || c < 0 || er >= n || ec >= n) return -1;
      const pr = r - dr, pc = c - dc, ar = er + dr, ac = ec + dc;
      if (pr >= 0 && pc >= 0 && grid[pr][pc]) return -1;
      if (ar < n && ac < n && grid[ar][ac]) return -1;
      let cross = 0;
      for (let i = 0; i < w.length; i++) {
        const rr = r + dr * i, cc = c + dc * i, cell = grid[rr][cc];
        if (cell) {
          if (cell !== w[i] || use[rr][cc].includes(dir)) return -1;
          cross++;
        } else {
          const a1r = rr + dc, a1c = cc + dr, a2r = rr - dc, a2c = cc - dr;
          if (a1r < n && a1c < n && grid[a1r][a1c]) return -1;
          if (a2r >= 0 && a2c >= 0 && grid[a2r][a2c]) return -1;
        }
      }
      if (words.length && cross === 0) return -1;
      if (cross === w.length) return -1;
      return cross;
    };
    const place = (p, r, c, dir) => {
      const dr = dir === 'D' ? 1 : 0, dc = dir === 'A' ? 1 : 0;
      for (let i = 0; i < p.w.length; i++) { grid[r + dr * i][c + dc * i] = p.w[i]; use[r + dr * i][c + dc * i] += dir; }
      words.push({ w: p.w, c: p.c, r, col: c, dir });
      usedW.add(p.w);
    };
    // first word: long-ish, across, random row
    const firsts = cand.filter((p) => p.w.length >= n - 1);
    const f = rng.pick(firsts.length ? firsts : cand);
    place(f, rng.int(0, Math.min(n - 1, 1 + Math.floor(n / 2))), rng.int(0, n - f.w.length), 'A');
    for (let step = 0; step < 14; step++) {
      const sample = rng.shuffle(cand).filter((p) => !usedW.has(p.w)).slice(0, 140);
      let pick = null, pickScore = -1;
      for (const p of sample) {
        for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
          const cell = grid[r][c];
          if (!cell) continue;
          for (let i = 0; i < p.w.length; i++) {
            if (p.w[i] !== cell) continue;
            for (const dir of ['A', 'D']) {
              if (use[r][c].includes(dir)) continue;
              const sr = dir === 'D' ? r - i : r, sc = dir === 'A' ? c - i : c;
              const x = fits(p.w, sr, sc, dir);
              if (x <= 0) continue;
              const s = x * 6 + p.w.length + rng() * 4;
              if (s > pickScore) { pickScore = s; pick = { p, r: sr, c: sc, dir }; }
            }
          }
        }
      }
      if (!pick) break;
      place(pick.p, pick.r, pick.c, pick.dir);
    }
    const filled = grid.flat().filter(Boolean).length;
    const across = words.filter((w) => w.dir === 'A').length;
    const balanced = across > 0 && across < words.length;
    const score = filled + words.length * 4 + (balanced ? 6 : -20) + (words.length >= minWords ? 25 : 0);
    if (score > bestScore) { bestScore = score; best = { n, grid, words }; }
  }
  // number the clues in reading order
  const starts = new Map();
  for (const w of best.words) { const k = w.r * n + w.col; if (!starts.has(k)) starts.set(k, []); starts.get(k).push(w); }
  let num = 0;
  [...starts.keys()].sort((a, b) => a - b).forEach((k) => { num++; starts.get(k).forEach((w) => { w.num = num; }); });
  best.words.sort((a, b) => (a.dir === b.dir ? a.num - b.num : a.dir === 'A' ? -1 : 1));
  return best;
}

export default {
  id: 'mini-crossword',
  title: 'Mini Crossword',
  category: 'LANGUAGE',
  durationSec: 180,
  scoreScale: 500,
  howTo: [
    'Tap a square to pick a clue. Tap it again to switch Across/Down.',
    'Type the answers. "Check" marks wrong letters; a hint reveals one (costs points).',
    'Solve the whole grid within 3 minutes. Faster means more points!',
  ],
  mount(root, ctx) {
    const L = ctx.level, rng = ctx.rng;
    const n = L <= 3 ? 5 : L <= 7 ? 6 : 7;
    const minWords = n === 5 ? 5 : n === 6 ? 6 : 7;
    const TIME = 180;
    const HINT_COST = 25, CHECK_COST = 10;
    const cw = buildCrossword(n, rng, CLUES, minWords);
    const sol = cw.grid;
    const entry = sol.map((row) => row.map((ch) => (ch ? '' : null)));
    const hinted = sol.map((row) => row.map(() => false));
    const wrongMark = sol.map((row) => row.map(() => false));
    const total = sol.flat().filter(Boolean).length;
    let selR = cw.words[0].r, selC = cw.words[0].col, dir = cw.words[0].dir;
    let over = false, hints = 0, checks = 0, timer = null, kb = null;
    const timeouts = new Set();
    const later = (fn, ms) => { const t = setTimeout(() => { timeouts.delete(t); fn(); }, ms); timeouts.add(t); };

    const wordsAt = (r, c) => cw.words.filter((w) => (w.dir === 'A' ? w.r === r && c >= w.col && c < w.col + w.w.length : w.col === c && r >= w.r && r < w.r + w.w.length));
    const cellsOf = (w) => Array.from({ length: w.w.length }, (_, i) => (w.dir === 'A' ? [w.r, w.col + i] : [w.r + i, w.col]));
    const curWord = () => { const ws = wordsAt(selR, selC); return ws.find((w) => w.dir === dir) || ws[0]; };

    // ---- UI ----
    const numEl = el('span', { class: 'num' });
    const qEl = el('span', { class: 'q' });
    const clueBar = el('div', { class: 'mc-clue' },
      el('button', { class: 'nav', type: 'button', 'aria-label': 'Previous clue', onclick: () => jumpClue(-1) }, '‹'),
      el('div', { class: 'txt', onclick: toggleDir }, numEl, qEl),
      el('button', { class: 'nav', type: 'button', 'aria-label': 'Next clue', onclick: () => jumpClue(1) }, '›'));
    const gridEl = el('div', { class: 'mc-grid', style: { gridTemplateColumns: `repeat(${n}, var(--mc-cell))` } });
    const gridWrap = el('div', { class: 'mc-gridwrap' }, gridEl);
    const prog = el('span', { class: 'prog' });
    const checkBtn = el('button', { class: 'bf-btn secondary', type: 'button', onclick: check }, 'Check');
    const hintBtn = el('button', { class: 'bf-btn secondary', type: 'button', onclick: hint }, `Hint −${HINT_COST}`);
    const kbBox = el('div');
    const wrap = el('div', { class: 'mc' }, clueBar, gridWrap, el('div', { class: 'mc-tools' }, checkBtn, prog, hintBtn), kbBox);
    root.append(el('style', {}, STYLE), wrap);

    const starts = new Map(cw.words.map((w) => [w.r * n + w.col, w.num]));
    const cellEls = [];
    for (let r = 0; r < n; r++) {
      cellEls.push([]);
      for (let c = 0; c < n; c++) {
        const blk = !sol[r][c];
        const node = el('div', { class: 'mc-cell' + (blk ? ' blk' : ''), role: blk ? null : 'button',
          onpointerdown: blk ? null : (e) => { e.preventDefault(); tapCell(r, c); } },
        !blk && starts.has(r * n + c) ? el('span', { class: 'n' }, starts.get(r * n + c)) : null, el('span', { class: 'l' }));
        cellEls[r].push(node);
        gridEl.append(node);
      }
    }

    // size cells to fit the space available
    const fit = () => {
      const w = gridWrap.clientWidth, h = gridWrap.clientHeight;
      if (!w || !h) return;
      const size = Math.max(26, Math.min(58, Math.floor((Math.min(w, h) - 3 * (n - 1)) / n)));
      gridEl.style.setProperty('--mc-cell', size + 'px');
    };
    const ro = new ResizeObserver(fit);
    ro.observe(gridWrap);
    gridEl.style.setProperty('--mc-cell', '40px');

    function paint() {
      const w = curWord();
      const inWord = new Set(cellsOf(w).map(([r, c]) => r * n + c));
      let filled = 0;
      for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
        if (!sol[r][c]) continue;
        const node = cellEls[r][c];
        node.querySelector('.l').textContent = entry[r][c];
        if (entry[r][c]) filled++;
        node.classList.toggle('sel', r === selR && c === selC);
        node.classList.toggle('word', inWord.has(r * n + c));
        node.classList.toggle('hint', hinted[r][c]);
        node.classList.toggle('wrong', wrongMark[r][c]);
      }
      const label = `${w.num} ${w.dir === 'A' ? 'Across' : 'Down'}`;
      if (numEl.textContent !== label) { numEl.textContent = label; qEl.textContent = w.c; clueBar.classList.remove('swap'); void clueBar.offsetWidth; clueBar.classList.add('swap'); }
      prog.textContent = `${filled}/${total}`;
    }

    function tapCell(r, c) {
      if (over) return;
      sfx.tap();
      if (r === selR && c === selC) toggleDir();
      else {
        selR = r; selC = c;
        const ws = wordsAt(r, c);
        if (!ws.some((w) => w.dir === dir)) dir = ws[0].dir;
        paint();
      }
    }
    function toggleDir() {
      const ws = wordsAt(selR, selC);
      if (ws.length > 1) { dir = dir === 'A' ? 'D' : 'A'; paint(); }
    }
    function selectWord(w, preferEmpty = true) {
      dir = w.dir;
      const cells = cellsOf(w);
      const empty = preferEmpty ? cells.find(([r, c]) => !entry[r][c]) : null;
      [selR, selC] = empty || cells[0];
      paint();
    }
    function jumpClue(step) {
      if (over) return;
      const i = cw.words.indexOf(curWord());
      selectWord(cw.words[(i + step + cw.words.length) % cw.words.length]);
    }
    function nextOpenClue() {
      const i = cw.words.indexOf(curWord());
      for (let k = 1; k <= cw.words.length; k++) {
        const w = cw.words[(i + k) % cw.words.length];
        if (cellsOf(w).some(([r, c]) => !entry[r][c])) return selectWord(w);
      }
      paint();
    }

    function typeLetter(ch) {
      if (over) return;
      if (!hinted[selR][selC]) {
        entry[selR][selC] = ch;
        wrongMark[selR][selC] = false;
        const node = cellEls[selR][selC]; node.classList.remove('pop'); void node.offsetWidth; node.classList.add('pop');
      }
      const w = curWord(), cells = cellsOf(w);
      const idx = cells.findIndex(([r, c]) => r === selR && c === selC);
      const after = cells.slice(idx + 1).find(([r, c]) => !entry[r][c]);
      if (after) [selR, selC] = after;
      else if (cells.some(([r, c]) => !entry[r][c])) [selR, selC] = cells.find(([r, c]) => !entry[r][c]);
      else if (idx < cells.length - 1 && !isComplete()) [selR, selC] = cells[idx + 1];
      else if (!isComplete()) return nextOpenClue();
      paint();
      afterChange();
    }
    function backspace() {
      if (over) return;
      if (entry[selR][selC] && !hinted[selR][selC]) { entry[selR][selC] = ''; wrongMark[selR][selC] = false; paint(); return; }
      const cells = cellsOf(curWord());
      const idx = cells.findIndex(([r, c]) => r === selR && c === selC);
      if (idx > 0) {
        [selR, selC] = cells[idx - 1];
        if (!hinted[selR][selC]) { entry[selR][selC] = ''; wrongMark[selR][selC] = false; }
      }
      paint();
    }
    const isComplete = () => sol.every((row, r) => row.every((ch, c) => !ch || entry[r][c]));
    const correctCount = (excludeHints) => {
      let k = 0;
      for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (sol[r][c] && entry[r][c] === sol[r][c] && !(excludeHints && hinted[r][c])) k++;
      return k;
    };
    let fullWarned = false;
    function afterChange() {
      if (!isComplete()) { fullWarned = false; return; }
      if (correctCount(false) === total) return win();
      if (!fullWarned) { fullWarned = true; sfx.wrong(); flash(gridEl, 'bad'); floatText(root, 'Not quite! Try Check', { y: '40%', color: 'var(--bf-danger)' }); }
    }

    function check() {
      if (over) return;
      let wrong = 0;
      for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
        if (sol[r][c] && entry[r][c] && entry[r][c] !== sol[r][c]) { wrongMark[r][c] = true; wrong++; }
      }
      const filled = sol.flat().filter(Boolean).length && entry.flat().filter((x) => x).length;
      if (!filled) { floatText(root, 'Fill in some letters first', { y: '40%', color: 'var(--bf-text-muted)' }); return; }
      checks++;
      paint();
      if (wrong) { sfx.wrong(); flash(gridEl, 'bad'); floatText(root, `${wrong} wrong · −${CHECK_COST}`, { y: '40%', color: 'var(--bf-danger)' }); }
      else { sfx.correct(); floatText(root, `All correct so far · −${CHECK_COST}`, { y: '40%' }); }
      updateScore();
    }
    function hint() {
      if (over) return;
      // reveal the selected cell, or the first wrong/empty cell in the current word
      let target = null;
      if (entry[selR][selC] !== sol[selR][selC]) target = [selR, selC];
      else target = cellsOf(curWord()).find(([r, c]) => entry[r][c] !== sol[r][c]) || null;
      if (!target) {
        for (const w of cw.words) { target = cellsOf(w).find(([r, c]) => entry[r][c] !== sol[r][c]); if (target) { dir = w.dir; break; } }
      }
      if (!target) return;
      const [r, c] = target;
      entry[r][c] = sol[r][c]; hinted[r][c] = true; wrongMark[r][c] = false;
      hints++;
      selR = r; selC = c;
      sfx.tap();
      floatText(root, `−${HINT_COST}`, { y: '40%', color: 'var(--bf-gold)' });
      typeLetter(sol[r][c]);
      updateScore();
    }

    function liveScore(solved) {
      const base = correctCount(true) * 10;
      const bonus = solved ? 150 + Math.round((timer ? timer.remaining() : 0) * 2) : 0;
      return Math.max(0, base + bonus - hints * HINT_COST - checks * CHECK_COST);
    }
    function updateScore() { ctx.hud.setScore(liveScore(false)); ctx.hud.setInfo(`${cw.words.length} clues · ${n}×${n}`); }

    function win() {
      if (over) return;
      over = true;
      const score = liveScore(true);
      timer && timer.stop();
      ctx.hud.setScore(score);
      gridEl.querySelectorAll('.mc-cell:not(.blk)').forEach((c, i) => { c.style.animationDelay = `${i * 18}ms`; });
      gridEl.classList.add('won');
      sfx.levelUp();
      floatText(root, `Solved! +${150 + Math.round((timer ? timer.remaining() : 0) * 2)}`, { y: '40%' });
      if (kb) { kb.destroy(); kb = null; }
      later(() => ctx.finish({ score, accuracy: correctCount(true) / total, stats: { solved: 1, hints, checks, words: cw.words.length, size: n } }), 1600);
    }
    function timeUp() {
      if (over) return;
      over = true;
      if (kb) { kb.destroy(); kb = null; }
      // show the solution briefly
      for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (sol[r][c] && entry[r][c] !== sol[r][c]) { wrongMark[r][c] = true; }
      const score = liveScore(false);
      const right = correctCount(true);
      for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (sol[r][c]) entry[r][c] = sol[r][c];
      paint();
      floatText(root, 'Time! Here is the solution', { y: '40%', color: 'var(--bf-text)' });
      later(() => ctx.finish({ score, accuracy: right / total, stats: { solved: 0, hints, checks, words: cw.words.length, size: n } }), 2200);
    }

    kb = keyboard(kbBox, { enterLabel: 'Next', onKey: typeLetter, onBackspace: backspace, onEnter: () => jumpClue(1) });
    const onArrow = (e) => {
      if (over) return;
      const mv = { ArrowLeft: [0, -1, 'A'], ArrowRight: [0, 1, 'A'], ArrowUp: [-1, 0, 'D'], ArrowDown: [1, 0, 'D'] }[e.key];
      if (e.key === ' ' || e.key === 'Tab') { e.preventDefault(); if (e.key === ' ') toggleDir(); else jumpClue(e.shiftKey ? -1 : 1); return; }
      if (!mv) return;
      e.preventDefault();
      if (dir !== mv[2] && wordsAt(selR, selC).some((w) => w.dir === mv[2])) { dir = mv[2]; paint(); return; }
      let r = selR + mv[0], c = selC + mv[1];
      while (r >= 0 && c >= 0 && r < n && c < n && !sol[r][c]) { r += mv[0]; c += mv[1]; }
      if (r >= 0 && c >= 0 && r < n && c < n) { selR = r; selC = c; const ws = wordsAt(r, c); if (!ws.some((w) => w.dir === dir)) dir = ws[0].dir; paint(); }
    };
    window.addEventListener('keydown', onArrow);

    paint(); updateScore();
    timer = ctx.startTimer(TIME, timeUp);
    requestAnimationFrame(fit);

    return {
      destroy() {
        over = true;
        timeouts.forEach(clearTimeout); timeouts.clear();
        ro.disconnect();
        window.removeEventListener('keydown', onArrow);
        if (kb) { kb.destroy(); kb = null; }
      },
    };
  },
};
