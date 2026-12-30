import { el, sfx, flash, floatText, byLevel, createClock } from '../js/game-kit.js';

// The method of loci: walk a house you get to know, picture each thing somewhere silly, then walk back in your mind.
// Every room is one drawing (360 x 300) with two spots. `front` is painted over the item, so it can lie in the bed or the bath.
// spot: x and baseline y of the item, size, `at` ("What was …?") and what the item is up to there.
const box = (x, y, w, h, fill, rx = 6) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${fill}"/>`;
const dot = (x, y, r, fill) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`;
const room = (wall, floor) => `${box(0, 0, 360, 300, wall, 0)}${box(0, 218, 360, 82, floor, 0)}${box(0, 214, 360, 6, 'rgba(255,255,255,.55)', 0)}`;
const windowPane = (x, y, sky) => `${box(x, y, 74, 74, '#fff', 8)}${box(x + 6, y + 6, 62, 62, sky, 4)}${box(x + 34, y + 6, 6, 62, '#fff', 0)}${box(x + 6, y + 34, 62, 6, '#fff', 0)}`;

const ROOMS = [
  { id: 'bedroom', name: 'Bedroom',
    back: `${room('#C9D7FF', '#A97B5B')}${windowPane(150, 30, '#26346B')}${dot(202, 52, 9, '#FFE9A8')}
      <ellipse cx="180" cy="272" rx="150" ry="20" fill="#8E9BE8"/>${box(22, 112, 16, 140, '#7A4B2E')}${box(30, 178, 200, 60, '#8A5636', 8)}${box(34, 164, 196, 40, '#fff', 12)}${box(42, 142, 70, 36, '#FDF3FF', 14)}
      ${box(262, 192, 78, 10, '#7A4B2E', 4)}${box(270, 202, 62, 52, '#9A6644', 4)}${box(278, 214, 46, 14, '#7A4B2E', 3)}${dot(301, 221, 3, '#FFD166')}`,
    front: `<path d="M96 196c20-18 50-18 70-8s44 6 66 2v44a8 8 0 0 1-8 8H96z" fill="#6C5CE7"/><path d="M96 196c20-18 50-18 70-8s44 6 66 2v12c-22 4-46 8-66-2s-50-10-70 8z" fill="#A79BFF"/>`,
    spots: [{ x: 138, y: 196, at: 'in the bed', does: ['snoring in the bed', 'refusing to get out of the bed'] },
      { x: 301, y: 190, at: 'on the bedside table', does: ['telling a story on the bedside table', 'yawning on the bedside table'] }] },
  { id: 'kitchen', name: 'Kitchen',
    back: `${room('#FFE1AE', '#D98E5F')}${Array.from({ length: 8 }, (_, i) => box(16 + i * 28, 104, 24, 24, i % 2 ? '#FFF3D9' : '#FFCF86', 3)).join('')}
      ${box(24, 26, 98, 46, '#E4572E', 8)}${box(70, 30, 5, 38, '#B93F1C', 0)}${box(14, 164, 218, 12, '#7A4B2E', 4)}${box(20, 176, 206, 80, '#fff', 4)}${box(44, 190, 92, 58, '#3B3B4F', 8)}${box(54, 204, 72, 34, '#FF9F45', 6)}${dot(58, 183, 4, '#3B3B4F')}${dot(122, 183, 4, '#3B3B4F')}${box(150, 188, 66, 26, '#F0E3D0', 4)}${box(150, 220, 66, 28, '#F0E3D0', 4)}
      ${box(256, 100, 82, 158, '#7FD1C7', 12)}${box(256, 154, 82, 4, '#4FA79C', 0)}${box(264, 120, 6, 24, '#fff', 3)}${box(264, 170, 6, 34, '#fff', 3)}`,
    front: `${box(48, 148, 84, 20, '#4A4A62', 8)}${box(128, 150, 44, 8, '#2E2E42', 4)}<path d="M60 140q-6-8 0-16M120 140q-6-8 0-16" stroke="#fff" stroke-width="4" fill="none" stroke-linecap="round" opacity=".8"/>`,
    spots: [{ x: 90, y: 156, at: 'in the frying pan', does: ['sizzling in the frying pan', 'doing backflips in the frying pan'] },
      { x: 297, y: 98, at: 'on top of the fridge', does: ['dancing on top of the fridge', 'hiding on top of the fridge'] }] },
  { id: 'bathroom', name: 'Bathroom',
    back: `${room('#BDEBF2', '#6FB7C8')}${Array.from({ length: 20 }, (_, i) => box((i % 10) * 36 + 2, 150 + Math.floor(i / 10) * 32, 32, 28, '#D8F5F9', 3)).join('')}
      <path d="M38 176V84a18 18 0 0 1 36 0" stroke="#8A97A8" stroke-width="8" fill="none" stroke-linecap="round"/>${box(60, 84, 28, 10, '#8A97A8', 5)}
      ${box(258, 36, 78, 72, '#fff', 36)}${box(264, 42, 66, 60, '#E9FBFF', 30)}${box(286, 178, 22, 76, '#fff', 4)}`,
    front: `<path d="M22 188h216v20c0 30-18 46-44 46H66c-26 0-44-16-44-46z" fill="#fff"/>${box(16, 180, 228, 14, '#F4F7FB', 7)}${box(52, 252, 14, 14, '#E0A93B', 4)}${box(192, 252, 14, 14, '#E0A93B', 4)}
      ${[[46, 178, 12], [66, 172, 15], [90, 178, 11], [172, 177, 12], [194, 171, 16], [218, 178, 11]].map(([x, y, r]) => dot(x, y, r, '#FDFEFF')).join('')}<path d="M250 166h94c0 20-18 30-47 30s-47-10-47-30z" fill="#fff"/>${box(246, 160, 102, 10, '#F4F7FB', 5)}`,
    spots: [{ x: 130, y: 188, at: 'in the bathtub', does: ['having a bubble bath', 'singing in the bathtub'] },
      { x: 297, y: 166, at: 'in the sink', does: ['brushing its teeth in the sink', 'paddling in the sink'] }] },
  { id: 'living', name: 'Living room',
    back: `${room('#FFD3C4', '#B5805B')}${box(56, 40, 60, 46, '#7A4B2E', 4)}${box(62, 46, 48, 34, '#BFE8D4', 2)}<path d="M62 80l16-20 12 12 8-8 12 16z" fill="#4FA37A"/>
      <ellipse cx="170" cy="274" rx="140" ry="18" fill="#F6B26B"/>${box(28, 136, 190, 84, '#2F9E8F', 20)}${box(40, 186, 166, 40, '#46C2B0', 10)}${box(18, 164, 28, 78, '#268A7C', 12)}${box(200, 164, 28, 78, '#268A7C', 12)}${box(30, 240, 12, 14, '#5B3A24', 3)}${box(204, 240, 12, 14, '#5B3A24', 3)}
      ${box(246, 212, 102, 10, '#7A4B2E', 4)}${box(254, 222, 86, 34, '#9A6644', 4)}${box(246, 112, 102, 88, '#2B2B3C', 10)}${box(254, 120, 86, 72, '#9BE1FF', 6)}${box(286, 200, 22, 12, '#2B2B3C', 0)}<path d="M297 112l-18-24M297 112l20-26" stroke="#2B2B3C" stroke-width="4" stroke-linecap="round"/>`,
    front: `<path d="M260 126h26l-18 40h-8z" fill="#fff" opacity=".35"/>`,
    spots: [{ x: 123, y: 206, at: 'on the sofa', does: ['hogging the whole sofa', 'bouncing on the sofa'] },
      { x: 297, y: 180, size: 50, at: 'on the TV', does: ['reading the news on the TV', 'winning a quiz show on the TV'] }] },
  { id: 'study', name: 'Study',
    back: `${room('#D9CBF7', '#8F6B52')}${windowPane(60, 30, '#9BDCFF')}${box(22, 176, 190, 12, '#7A4B2E', 4)}${box(32, 188, 12, 70, '#8A5636', 2)}${box(190, 188, 12, 70, '#8A5636', 2)}${box(130, 188, 60, 34, '#9A6644', 4)}${dot(160, 205, 3, '#FFD166')}
      <path d="M44 176v-26l22-22" stroke="#E4572E" stroke-width="6" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M58 118l24 18-22 12z" fill="#E4572E"/>${box(158, 166, 40, 10, '#fff', 2)}${box(162, 158, 34, 8, '#6C5CE7', 2)}
      ${box(240, 110, 100, 148, '#7A4B2E', 4)}${[118, 164, 210].map((y, r) => box(248, y, 84, 38, '#5B3A24', 2) + ['#E4572E', '#FFD166', '#2F9E8F', '#6C5CE7', '#FF8FA3'].map((c, i) => box(252 + i * 15, y + 6 + ((i + r) % 3) * 4, 12, 32 - ((i + r) % 3) * 4, c, 2)).join('')).join('')}`,
    front: '',
    spots: [{ x: 116, y: 176, at: 'on the desk', does: ['doing homework on the desk', 'signing autographs on the desk'] },
      { x: 290, y: 108, at: 'on the bookshelf', does: ['balancing on the bookshelf', 'reading poems on the bookshelf'] }] },
  { id: 'garden', name: 'Garden',
    back: `${box(0, 0, 360, 300, '#A9E3FF', 0)}${dot(52, 44, 22, '#FFD65C')}<path d="M206 48a16 16 0 0 1 30-6 14 14 0 0 1 22 14h-54a10 10 0 0 1 2-8z" fill="#fff"/>${box(0, 200, 360, 100, '#86CC6A', 0)}<path d="M0 206q90-26 180 0t180 0v14H0z" fill="#74BC58"/>
      <path d="M32 250L56 84M164 250L140 84M48 88h100" stroke="#9A5B34" stroke-width="9" stroke-linecap="round"/><path d="M74 88v110M124 88v110" stroke="#F5E6C8" stroke-width="4"/>${box(64, 196, 70, 10, '#E4572E', 4)}
      ${box(300, 130, 24, 116, '#8A5636', 6)}${dot(312, 92, 48, '#3F9C52')}${dot(276, 118, 32, '#4DB162')}${dot(344, 122, 32, '#4DB162')}${dot(296, 84, 6, '#E4572E')}${dot(330, 104, 6, '#E4572E')}${dot(274, 122, 6, '#E4572E')}`,
    front: `${[[20, 282], [44, 290], [196, 284], [340, 286]].map(([x, y], i) => dot(x, y, 7, ['#FF8FA3', '#FFD166', '#fff', '#A79BFF'][i]) + dot(x, y, 3, '#E4572E')).join('')}<path d="M226 268q6-14 10 0q6-18 12 0q6-12 10 0z" fill="#5BA845"/>`,
    spots: [{ x: 99, y: 196, at: 'on the swing', does: ['flying high on the swing', 'shouting "higher!" on the swing'] },
      { x: 252, y: 262, at: 'under the tree', does: ['napping under the tree', 'having a picnic under the tree'] }] },
];

// one clear thing each (so "the … is" always reads right); widely supported emoji only
const ITEMS = [
  ['🍋', 'lemon'], ['🎸', 'guitar'], ['⏰', 'alarm clock'], ['🎈', 'balloon'], ['🧸', 'teddy bear'], ['🎩', 'top hat'], ['🍉', 'watermelon'],
  ['🎁', 'present'], ['🧀', 'cheese'], ['🍩', 'doughnut'], ['🥁', 'drum'], ['🎺', 'trumpet'], ['🍕', 'pizza'], ['🚲', 'bicycle'], ['⚽', 'football'],
  ['🦆', 'duck'], ['🐟', 'fish'], ['🌵', 'cactus'], ['🍌', 'banana'], ['🥕', 'carrot'], ['📷', 'camera'], ['🔔', 'bell'], ['🍍', 'pineapple'],
  ['🦜', 'parrot'], ['🐢', 'tortoise'], ['🍄', 'mushroom'], ['🌻', 'sunflower'], ['🏺', 'vase'], ['🧁', 'cupcake'], ['🔭', 'telescope'],
  ['🐘', 'elephant'], ['🐧', 'penguin'], ['🐙', 'octopus'], ['🤖', 'robot'], ['🚀', 'rocket'], ['🐸', 'frog'], ['🍦', 'ice cream'], ['🥥', 'coconut'],
].map(([e, n]) => ({ e, n }));

const CSS = `
.mp { flex: 1; min-height: 0; display: flex; flex-direction: column; gap: 12px; }
.mp-route { flex: none; display: flex; justify-content: center; gap: 6px; flex-wrap: wrap; }
.mp-route span { font-size: 12px; font-weight: 700; padding: 4px 10px; border-radius: 99px; background: var(--bf-surface); color: var(--bf-text-muted); }
.mp-route span.on { background: var(--bf-accent); color: #fff; }
.mp-view { flex: 1 1 0; min-height: 120px; display: grid; place-items: center; container-type: size; }
.mp-pic { position: relative; width: 100%; width: min(100cqw, 120cqh); aspect-ratio: 6 / 5; border-radius: 22px; overflow: hidden; box-shadow: var(--bf-shadow); }
.mp-pic svg, .mp-mini svg { display: block; width: 100%; height: 100%; }
.mp-pic.in { animation: mp-in .35s var(--bf-ease); }
.mp-item { transform-box: fill-box; transform-origin: 50% 100%; }
.mp-item.pop { animation: mp-pop .45s var(--bf-ease); }
.mp-glow { fill: rgba(255,255,255,.88); stroke: var(--bf-accent); stroke-width: 5; stroke-dasharray: 9 7; }
.mp-mark { font: 800 30px var(--bf-font-display); fill: var(--bf-accent); text-anchor: middle; }
.mp-spot { position: absolute; transform: translate(-50%, -100%); width: 72px; height: 72px; border-radius: 50%; border: 3px dashed var(--bf-accent); background: rgba(255,255,255,.82);
  color: var(--bf-accent); font: 800 26px var(--bf-font-display); cursor: pointer; }
.mp-panel { flex: none; min-height: 196px; display: flex; flex-direction: column; gap: 12px; justify-content: center; text-align: center; }
.mp-map + .mp-panel { min-height: 0; }
.mp-name { color: color-mix(in srgb, var(--bf-accent) 62%, var(--bf-text)); }
.mp-q { font-family: var(--bf-font-display); font-weight: 700; font-size: clamp(20px, 5.8vw, 26px); line-height: 1.2; text-wrap: balance; }
.mp-q .em { font-size: 1.35em; vertical-align: -.08em; }
.mp-sub { font-size: 14px; color: var(--bf-text-muted); }
.mp-next { position: relative; overflow: hidden; align-self: center; min-width: 200px; }
.mp-next i { position: absolute; left: 0; bottom: 0; height: 5px; width: 100%; background: rgba(255,255,255,.75); transform-origin: left; animation: mp-bar linear forwards; }
[data-paused] .mp-next i { animation-play-state: paused; }
.mp-choices { display: grid; grid-template-columns: repeat(var(--n, 3), 1fr); gap: 8px; }
.mp-choices .bf-choice { min-height: 74px; padding: 6px 2px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 2px; font-size: 30px; line-height: 1.1; }
.mp-choices small { font-size: 12px; font-weight: 600; color: var(--bf-text-muted); }
.mp-map { flex: 1 1 0; min-height: 0; container-type: size; display: flex; flex-wrap: wrap; justify-content: center; align-content: center; gap: 10px; }
.mp-mini { position: relative; flex: none; width: min(50cqw - 5px, (100cqh - 10px * (var(--rows) - 1)) / var(--rows) * 1.2); aspect-ratio: 6 / 5; padding: 0; border: 4px solid var(--bf-surface); border-radius: 18px; overflow: hidden; background: var(--bf-surface); box-shadow: var(--bf-shadow); color: inherit; font: inherit; }
button.mp-mini { cursor: pointer; } button.mp-mini:active { transform: scale(.98); }
.mp-mini b { position: absolute; left: 6px; bottom: 6px; padding: 2px 10px; border-radius: 99px; font-size: 13px; background: var(--bf-surface); color: var(--bf-text); }
.mp-mini.good { border-color: var(--bf-success); } .mp-mini.bad { border-color: var(--bf-danger); }
@keyframes mp-in { from { opacity: 0; transform: translateX(36px); } to { opacity: 1; transform: none; } }
@keyframes mp-pop { 0% { transform: scale(.2); } 65% { transform: scale(1.18); } 100% { transform: scale(1); } }
@keyframes mp-bar { from { transform: scaleX(1); } to { transform: scaleX(0); } }
`;

const emoji = (item, s, cls = '') => `<text class="mp-item ${cls}" x="${s.x}" y="${s.y - (s.size || 62) * 0.12}" font-size="${s.size || 62}" text-anchor="middle">${item.e}</text>`;
/** One room as a picture: `items` = [[spotIndex, item, class]], `ask` = spot to mark with a question mark. */
function drawRoom(r, { items = [], ask = null, ticks = [] } = {}) {
  const s = ask === null ? null : r.spots[ask];
  return `<svg viewBox="0 0 360 300" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${r.back}${items.map(([i, it, cls]) => emoji(it, r.spots[i], cls)).join('')}${r.front}
    ${s ? `<circle class="mp-glow" cx="${s.x}" cy="${s.y - 28}" r="32"/><text class="mp-mark" x="${s.x}" y="${s.y - 18}">?</text>` : ''}
    ${ticks.map(([i, ok]) => dot(r.spots[i].x + 32, r.spots[i].y - 52, 13, ok ? '#15803D' : '#DC2626') + `<path d="${ok ? 'M-6 0l4 5 8-9' : 'M-5-5L5 5M5-5L-5 5'}" transform="translate(${r.spots[i].x + 32} ${r.spots[i].y - 52})" stroke="#fff" stroke-width="3.5" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`).join('')}</svg>`;
}

export default {
  id: 'memory-palace',
  title: 'Memory Palace',
  category: 'MEMORY',
  durationSec: 85,
  scoreScale: 1500,
  howTo: [
    'Walk through the house. Something silly is going on in every room.',
    'Picture each scene for a moment. Strange pictures are the easiest to remember.',
    'Then walk back in your mind: what was where, and in which order?',
  ],

  mount(root, ctx) {
    const L = ctx.level, rng = ctx.rng, clock = createClock(ctx);
    const sizes = [Math.round(byLevel(L, 3, 7)), Math.round(byLevel(L, 4, 9))];   // things to remember on each walk
    const house = rng.shuffle(ROOMS).slice(0, Math.round(byLevel(L, 3, 6)));       // same house on both walks: you get to know it
    const studyMs = Math.round(byLevel(L, 6000, 3200));
    const nChoices = L >= 4 ? 6 : 4;

    let walk = 0, placed = [], used = [], score = 0, correct = 0, asked = 0, over = false;
    let keys = [], askedAt = 0;   // keys: what Enter / 1-9 do right now

    const route = el('div', { class: 'mp-route', 'aria-hidden': 'true' });
    const view = el('div', { class: 'mp-view' });
    const panel = el('div', { class: 'mp-panel', 'aria-live': 'polite' });
    const wrap = el('div', { class: 'mp' }, route, view, panel);
    root.append(el('style', {}, CSS), wrap);

    function setRoute(current) { route.replaceChildren(...house.map((r) => el('span', { class: r === current ? 'on' : '' }, r.name))); }
    function showRoom(r, opts, enter) {
      view.className = 'mp-view';
      view.replaceChildren(el('div', { class: 'mp-pic' + (enter ? ' in' : ''), role: 'img', 'aria-label': r.name, html: drawRoom(r, opts) }));
      setRoute(r);
      return view.firstChild;
    }
    function setPanel(...nodes) { panel.replaceChildren(...nodes); }
    /** Runs fn once: on tap, on Enter, or by itself after ms. */
    function nextButton(label, ms, fn) {
      let done = false;
      const go = () => { if (done || over || ctx.isPaused()) return; done = true; keys = []; fn(); };
      keys = [go];
      clock.after(ms, go);
      return el('button', { class: 'bf-btn mp-next', type: 'button', onclick: go }, label, el('i', { style: { animationDuration: ms + 'ms' } }));
    }

    // ---------- 1. the walk ----------
    function startWalk() {
      const n = sizes[walk++];
      ctx.hud.setInfo(`Walk ${walk}/${sizes.length}`);
      // every room gets something before any room gets a second thing, then follow the route
      const first = house.map((r) => ({ room: r, spot: rng.int(0, 1) }));
      const second = first.map((p) => ({ room: p.room, spot: 1 - p.spot }));
      const places = [...rng.shuffle(first), ...rng.shuffle(second)].slice(0, n).sort((a, b) => house.indexOf(a.room) - house.indexOf(b.room));
      const items = rng.shuffle(ITEMS.filter((i) => !used.includes(i))).slice(0, n);
      used.push(...items);
      placed = places.map((p, i) => ({ ...p, item: items[i], does: rng.pick(p.room.spots[p.spot].does), ok: null }));
      visit(0);
    }
    function visit(i) {
      if (over) return;
      if (i >= placed.length) return turnBack();
      const p = placed[i], here = placed.slice(0, i).filter((x) => x.room === p.room);   // what you already saw in this room stays
      showRoom(p.room, { items: [...here.map((x) => [x.spot, x.item]), [p.spot, p.item, 'pop']] }, !here.length);
      sfx.tap();
      setPanel(el('div', { class: 'mp-q' }, 'The ', el('span', { class: 'mp-name' }, p.item.n), ` is ${p.does}!`),
        el('div', { class: 'mp-sub' }, `${i + 1} of ${placed.length}`),
        nextButton(i === placed.length - 1 ? 'Got it' : 'Next', studyMs, () => visit(i + 1)));
    }
    function turnBack() {
      drawMap(() => ({}));
      setPanel(el('div', { class: 'mp-q' }, 'Everything has gone! Where was it all?'), nextButton('I’m ready', 3500, ask(questions())));
      sfx.levelUp();
    }

    // ---------- 2. walking back ----------
    /** One question per thing. Walk 1 follows the route; walk 2 jumps around. */
    function questions() {
      const list = walk === 1 ? placed.slice() : rng.shuffle(placed);
      return list.map((p, i) => {
        const at = placed.indexOf(p);
        const kinds = ['what', 'where'].concat(L >= 3 && at > 0 ? ['after'] : []);
        const kind = i === 0 ? 'what' : rng.pick(kinds);
        // wrong answers are things you really saw: this walk first, then the last walk
        const others = rng.shuffle(placed.filter((x) => x !== p && !(kind === 'after' && x === placed[at - 1])).map((x) => x.item));
        const earlier = rng.shuffle(used.filter((x) => !placed.some((y) => y.item === x)));
        const unseen = rng.shuffle(ITEMS.filter((x) => !used.includes(x)));
        const mix = walk === 1 ? [...others, ...unseen] : [...others.slice(0, nChoices - 2), ...earlier, ...others.slice(nChoices - 2), ...unseen];
        return { p, kind, before: placed[at - 1], options: rng.shuffle([p.item, ...mix.slice(0, nChoices - 1)]) };
      });
    }
    function ask(list, i = 0) {
      return () => {
        if (over) return;
        if (i >= list.length) return recap();
        const q = list[i], next = ask(list, i + 1);
        askedAt = clock.now();
        if (q.kind === 'where') askWhere(q, next); else askItem(q, next);
      };
    }
    function askItem({ p, kind, before, options }, next) {
      if (kind === 'what') showRoom(p.room, { ask: p.spot }, true);
      else drawMap(() => ({}));
      let done = false;
      const buttons = options.map((it) => el('button', { class: 'bf-choice', type: 'button', onclick: () => pick(it) }, el('span', { 'aria-hidden': 'true' }, it.e), el('small', {}, it.n)));
      function pick(it) {
        if (done || over || ctx.isPaused()) return;
        done = true; keys = [];
        const ok = it === p.item, b = buttons[options.indexOf(it)];
        b.classList.add(ok ? 'good' : 'bad');
        if (!ok) buttons[options.indexOf(p.item)].classList.add('good');
        showRoom(p.room, { items: [[p.spot, p.item, 'pop']] });
        mark(p, ok, b, next);
      }
      keys = options.map((it) => () => pick(it));
      setPanel(el('div', { class: 'mp-q' }, ...(kind === 'what' ? [`What was ${p.room.spots[p.spot].at}?`] : ['What came right after the ', el('span', { class: 'em' }, before.item.e), ` ${before.item.n}?`])),
        el('div', { class: 'mp-choices', style: { '--n': nChoices === 4 ? 4 : 3 } }, buttons));
    }
    function askWhere({ p }, next) {
      const title = () => el('div', { class: 'mp-q' }, 'Where was the ', el('span', { class: 'em' }, p.item.e), ` ${p.item.n}?`);
      let done = false;
      const tiles = drawMap(() => ({}), (r, tile) => {
        if (done || over || ctx.isPaused()) return;
        done = true; keys = [];
        const ok = r === p.room;
        if (ok && L >= 4) return exactSpot();
        tile.classList.add(ok ? 'good' : 'bad');
        const right = tiles[house.indexOf(p.room)];
        right.classList.add('good');
        right.querySelector('svg').outerHTML = drawRoom(p.room, { items: [[p.spot, p.item, 'pop']] });
        mark(p, ok, tile, next);
      });
      keys = house.map((_, i) => () => tiles[i].click());
      setPanel(title());
      function exactSpot() {
        const pic = showRoom(p.room, {}, true);
        let picked = false;
        const buttons = p.room.spots.map((s, i) => el('button', { class: 'mp-spot', type: 'button', 'aria-label': s.at, style: { left: s.x / 3.6 + '%', top: (s.y + 6) / 3 + '%' }, onclick: () => {
          if (picked || over || ctx.isPaused()) return;
          picked = true; keys = [];
          showRoom(p.room, { items: [[p.spot, p.item, 'pop']] });
          mark(p, i === p.spot, view.firstChild, next);
        } }, i + 1));
        keys = buttons.map((b) => () => b.click());
        pic.append(...buttons);
        setPanel(el('div', { class: 'mp-q' }, `Yes, the ${p.room.name.toLowerCase()}! Where exactly?`), el('div', { class: 'mp-sub' }, 'Tap the right spot.'));
      }
    }
    /** Every answer, right or wrong, ends on the original scene so it sticks. */
    function mark(p, ok, node, next) {
      asked++; p.ok = ok;
      if (ok) {
        const pts = 100 + Math.max(0, Math.round(50 - Math.max(0, clock.now() - askedAt - 1500) / 90));
        correct++; score += pts;
        ctx.hud.setScore(score);
        sfx.correct(); floatText(root, '+' + pts, { y: '35%' });
      } else sfx.wrong();
      flash(node, ok ? 'good' : 'bad');
      const q = panel.querySelector('.mp-q');
      q?.replaceChildren(ok ? 'Yes! ' : 'Remember? ', `The ${p.item.n} was ${p.does}.`);
      clock.after(ok ? 1100 : 2400, next);
    }

    // ---------- the whole house ----------
    function drawMap(opts, onPick) {
      route.replaceChildren();   // the tiles carry the names
      const tiles = house.map((r) => {
        const t = el(onPick ? 'button' : 'div', { class: 'mp-mini', ...(onPick ? { type: 'button', 'aria-label': r.name, onclick: () => onPick(r, t) } : {}), html: drawRoom(r, opts(r)) });
        t.append(el('b', {}, r.name));
        return t;
      });
      view.className = 'mp-map';
      view.style.setProperty('--rows', Math.ceil(house.length / 2));
      view.replaceChildren(...tiles);
      return tiles;
    }
    function recap() {
      const good = placed.filter((p) => p.ok).length, last = walk >= sizes.length;
      drawMap((r) => {
        const here = placed.filter((p) => p.room === r);
        return { items: here.map((p) => [p.spot, p.item]), ticks: here.map((p) => [p.spot, p.ok]) };
      });
      setPanel(el('div', { class: 'mp-q' }, good === placed.length ? `All ${good}! What a memory.` : `You remembered ${good} of ${placed.length}.`),
        el('div', { class: 'mp-sub' }, last ? 'Here is where everything was.' : `Same house, new visitors: ${sizes[walk]} this time.`),
        nextButton(last ? 'Finish' : 'Second walk', 7000, last ? end : startWalk));
    }
    function end() {
      if (over) return;
      over = true;
      ctx.finish({ score, accuracy: asked ? correct / asked : 0, stats: { correct, questions: asked, rooms: house.length } });
    }

    const onKey = (e) => {
      if (ctx.isPaused() || over || e.repeat) return;
      const i = e.key === 'Enter' || e.key === ' ' ? 0 : Number(e.key) - 1;
      if (e.key.length > 1 && e.key !== 'Enter') return;
      if ((e.key === 'Enter' || e.key === ' ') && (keys.length !== 1 || e.target.closest?.('button'))) return;   // a focused button handles itself
      if (keys[i]) { e.preventDefault(); keys[i](); }
    };
    window.addEventListener('keydown', onKey);

    ctx.hud.setScore(0);
    startWalk();
    return { destroy() { over = true; clock.destroy(); window.removeEventListener('keydown', onKey); } };
  },
};
