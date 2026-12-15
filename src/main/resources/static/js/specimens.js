// "Specimens": tiny printed previews of what each game actually looks like, used instead of emoji art.
// Each one is plain DOM in the newspaper style, so it themes with the page (ink, paper, spot colour).
import { el } from './game-kit.js';

const grid = (cols, cells, cls = '') => el('div', { class: 'sp-grid ' + cls, style: { gridTemplateColumns: `repeat(${cols}, 1fr)` } },
  cells.map((c) => (c && typeof c === 'object' && c.nodeType ? c : el('span', { class: c === '■' ? 'fill' : c === '·' ? 'dim' : '' }, c === '■' || c === '·' ? '' : String(c)))));
const line = (txt, cls = '') => el('div', { class: 'sp-line ' + cls }, txt);
const tiles = (s, cls = '') => el('div', { class: 'sp-tiles ' + cls }, [...s].map((ch) => el('span', { class: ch === '_' ? 'blank' : '' }, ch === '_' ? '' : ch)));
const spot = (txt) => el('em', { class: 'sp-spot' }, txt);

const SPECIMENS = {
  'schulte-table': () => grid(4, [7, 12, 3, 16, 1, 9, 14, 5, 11, 4, 8, 13, 2, 15, 6, 10]),
  'stroop-rush': () => el('div', { class: 'sp-stack' }, el('div', { class: 'sp-word', style: { color: 'var(--sp-blue)' } }, 'RED'), line('ink or word?', 'sp-small')),
  'signal-hunt': () => grid(5, ['·', '·', '·', '·', '·', '·', '·', '■', '·', '·', '·', '·', '·', '·', '·', '·', '·', '·', '·', '·'], 'sp-dots'),
  'dot-flash': () => el('div', { class: 'sp-dots-free' }, [[12, 18], [60, 10], [34, 46], [78, 58], [20, 72], [52, 80], [86, 30]].map(([x, y]) =>
    el('i', { style: { left: x + '%', top: y + '%' } }))),
  'memory-palace': () => grid(3, ['', 'key', '', '', '', 'cup', 'pen', '', ''], 'words'),
  'running-total': () => el('div', { class: 'sp-stack' }, line('8 + 5 − 3 + 9'), line('= ?', 'sp-big')),
  'pattern-recall': () => grid(4, ['■', '', '', '■', '', '■', '', '', '', '', '■', '', '■', '', '', '']),
  'number-rush': () => el('div', { class: 'sp-stack' }, line('17 × 3'), line('51', 'sp-big')),
  'make-24': () => el('div', { class: 'sp-stack' }, tiles('4788', 'cards'), line('→ 24', 'sp-small')),
  'target-number': () => el('div', { class: 'sp-stack' }, line('target', 'sp-small'), line('347', 'sp-big'), tiles('25 6 3', 'nums')),
  'true-false-blitz': () => el('div', { class: 'sp-stack' }, line('7 + 6 = 14'), el('div', { class: 'sp-yn' }, el('span', {}, 'TRUE'), el('span', { class: 'on' }, 'FALSE'))),
  'sequence-sleuth': () => el('div', { class: 'sp-stack' }, line('2, 6, 12, 20, ?'), line('n(n+1)', 'sp-small')),
  'estimate-it': () => el('div', { class: 'sp-stack' }, line('≈ 38 × 51'), el('div', { class: 'sp-ruler' }, el('i', { style: { left: '64%' } }))),
  'fraction-line': () => el('div', { class: 'sp-stack' }, line('where is ⅝?'), el('div', { class: 'sp-ruler' }, el('i', { style: { left: '62.5%' } }))),
  'proverb-puzzle': () => el('div', { class: 'sp-stack' }, line('“A stitch in time', 'sp-serif'), line('saves ____.”', 'sp-serif')),
  'fill-the-blank': () => el('div', { class: 'sp-stack' }, line('She ____ to school', 'sp-serif'), line('goes · go · gone', 'sp-small')),
  'word-forge': () => el('div', { class: 'sp-stack' }, tiles('TADKA'), line('TAD · DAK · …', 'sp-small')),
  'mini-crossword': () => grid(4, ['C', 'H', 'A', 'I', 'A', '■', 'L', '■', 'R', 'O', 'O', 'T', 'D', '■', 'O', '■'], 'xw'),
  hangman: () => el('div', { class: 'sp-stack' }, tiles('S_M_SA', 'blanks'), line('E  R  T  ✗✗', 'sp-small')),
  'synonym-snap': () => el('div', { class: 'sp-stack' }, line('BRAVE', 'sp-serif'), line('= bold ?', 'sp-small')),
  'dual-n-back': () => el('div', { class: 'sp-stack' }, grid(3, ['', '', '', '', '■', '', '', '', ''], 'nback'), line('K · 2-back', 'sp-small')),
  'tower-tadka': () => el('div', { class: 'sp-pegs' }, [[3, 2, 1], [], []].map((p) => el('div', { class: 'peg' }, p.map((w) => el('i', { style: { width: 20 + w * 14 + '%' } }))))),
  'rule-flip': () => el('div', { class: 'sp-stack' }, line('ODD?  ↔  >5?'), line('7', 'sp-big')),
  'trail-switch': () => el('div', { class: 'sp-stack' }, line('1 → A → 2 → B'), line('→ 3 → ?', 'sp-small')),
  'symbol-swap': () => grid(4, ['★', '◆', '●', '▲', 3, 1, 4, 2], 'key'),
  'thinking-traps': () => el('div', { class: 'sp-stack' }, line('“I always mess up.”', 'sp-serif'), line(spot('all-or-nothing'), 'sp-small')),
  'thought-record': () => el('div', { class: 'sp-stack sp-left' }, line('Situation ……', 'sp-small'), line('Thought ………', 'sp-small'), line('Kinder view …', 'sp-small')),
  'box-breathing': () => el('div', { class: 'sp-box' }, el('span', {}, 'in 4'), el('span', {}, 'hold'), el('span', {}, 'out 4'), el('span', {}, 'hold')),
  'grounding-54321': () => el('div', { class: 'sp-count' }, ['5', '4', '3', '2', '1'].map((n) => el('span', {}, n))),
  'focus-sprint': () => el('div', { class: 'sp-stack' }, line('25:00', 'sp-big'), line('one task. chai after.', 'sp-small')),
  'finger-taps': () => el('div', { class: 'sp-stack' }, line('I M R P R M', 'sp-mono'), line('L ⇄ R', 'sp-small')),
  'fist-point': () => el('div', { class: 'sp-stack' }, line('fist ⇄ point'), line('swap!', 'sp-small')),
  'thumb-point': () => el('div', { class: 'sp-stack' }, line('thumb ⇄ point'), line('swap!', 'sp-small')),
  'index-pinky': () => el('div', { class: 'sp-stack' }, line('index ⇄ pinky'), line('swap!', 'sp-small')),
  'nose-ear': () => el('div', { class: 'sp-stack' }, line('nose · ear'), line('clap · switch', 'sp-small')),
};

export function specimen(id) {
  const make = SPECIMENS[id];
  return el('div', { class: 'specimen', 'aria-hidden': 'true' }, make ? make() : line('?', 'sp-big'));
}
