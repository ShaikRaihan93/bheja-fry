import { el, sfx, flash, floatText, byLevel } from '../js/game-kit.js';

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

// line icons (24x24, stroke = currentColor)
const ROOMS = [
  { id: 'kitchen', name: 'Kitchen', icon: '<path d="M4 10h16v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5z"/><path d="M2 10h20M9 6.5C9 5 10.3 4 12 4s3 1 3 2.5"/>' },
  { id: 'bedroom', name: 'Bedroom', icon: '<path d="M3 19V7M3 15h18v4M21 15v-2.5A2.5 2.5 0 0 0 18.5 10H11v5"/><circle cx="7" cy="12" r="1.8"/>' },
  { id: 'bathroom', name: 'Bathroom', icon: '<path d="M3 12h18v3a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4z"/><path d="M6 12V6.5a2.5 2.5 0 0 1 5 0M7 19l-1 2M17 19l1 2"/>' },
  { id: 'living', name: 'Living room', icon: '<path d="M5 11V8a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v3"/><path d="M3 11a2 2 0 0 1 2 2v1h14v-1a2 2 0 1 1 4 0v5H1v-5a2 2 0 0 1 2-2zM4 18v2M20 18v2"/>' },
  { id: 'study', name: 'Study', icon: '<path d="M3 20h18M5 20v-6h14v6"/><path d="M14 14l-3-6 4-3M11 8l-2.5 1.5"/>' },
  { id: 'garden', name: 'Garden', icon: '<circle cx="12" cy="9" r="5"/><path d="M12 14v7M7 21h10"/>' },
  { id: 'garage', name: 'Garage', icon: '<path d="M3 16v-3l2-5h14l2 5v3z"/><circle cx="7.5" cy="16.5" r="2"/><circle cx="16.5" cy="16.5" r="2"/>' },
  { id: 'attic', name: 'Attic', icon: '<path d="M3 20L12 5l9 15z"/><circle cx="12" cy="14" r="2.6"/>' },
];

// widely supported emoji only (Unicode ≤ 11)
const ITEMS = [
  ['🍋', 'lemon'], ['🎸', 'guitar'], ['⏰', 'alarm clock'], ['🔑', 'key'], ['🎈', 'balloon'], ['📚', 'books'], ['🧸', 'teddy bear'],
  ['☂️', 'umbrella'], ['🕯️', 'candle'], ['🎩', 'top hat'], ['👟', 'sneaker'], ['🍉', 'watermelon'], ['🎁', 'gift'], ['🧀', 'cheese'],
  ['🍩', 'doughnut'], ['🥁', 'drum'], ['🎺', 'trumpet'], ['🖼️', 'painting'], ['🍕', 'pizza'], ['🚲', 'bicycle'], ['⚽', 'football'],
  ['🦆', 'duck'], ['🐟', 'fish'], ['🌵', 'cactus'], ['🍌', 'banana'], ['🍇', 'grapes'], ['🥕', 'carrot'], ['🧤', 'gloves'],
  ['🎻', 'violin'], ['📷', 'camera'], ['🔔', 'bell'], ['💡', 'light bulb'], ['🧭', 'compass'], ['🍍', 'pineapple'], ['🎲', 'dice'],
  ['🧲', 'magnet'], ['🦜', 'parrot'], ['🐢', 'tortoise'], ['🍄', 'mushroom'], ['🌻', 'sunflower'], ['🥥', 'coconut'],
  ['🏺', 'vase'], ['🎨', 'paint palette'], ['🧁', 'cupcake'], ['🔭', 'telescope'], ['⌛', 'hourglass'],
].map(([e, n]) => ({ e, n }));

const CSS = `
.mp { flex: 1; min-height: 0; display: flex; flex-direction: column; gap: 10px; }
.mp-house { display: flex; flex-direction: column; flex: 1; min-height: 0; }
.mp-roof { display: block; width: 100%; height: clamp(26px, 7vh, 46px); flex: none; }
.mp-roof polygon { fill: var(--bf-accent-soft); stroke: var(--bf-accent); stroke-width: 3; stroke-linejoin: round; }
.mp-roof rect { fill: var(--bf-accent); }
.mp-rooms { flex: 1; min-height: 0; display: grid; gap: 8px; padding: 8px; background: var(--bf-accent-soft); border-radius: 0 0 var(--bf-radius) var(--bf-radius);
  border: 3px solid var(--bf-accent); border-top: 0; grid-auto-rows: 1fr; }
.mp-room { position: relative; border: 2px solid var(--bf-border); background: var(--bf-surface); border-radius: var(--bf-radius-sm); min-height: 64px;
  display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 2px; padding: 6px 4px; cursor: default;
  transition: border-color .2s, background .2s, transform .1s; overflow: hidden; }
.mp-room svg { width: 26px; height: 26px; fill: none; stroke: var(--bf-text-muted); stroke-width: 1.6; stroke-linecap: round; stroke-linejoin: round; opacity: .55; }
.mp-room .nm { font-size: 12px; font-weight: 700; color: var(--bf-text-muted); letter-spacing: .02em; white-space: nowrap; }
.mp-room .it { position: absolute; inset: 0; display: grid; place-items: center; font-size: clamp(30px, 9vw, 44px); background: var(--bf-surface); line-height: 1; }
.mp-room .it.pop { animation: mp-pop .35s var(--bf-ease); }
.mp-room.lit { border-color: var(--bf-accent); background: var(--bf-surface); box-shadow: 0 0 0 3px var(--bf-accent-soft); }
.mp-room.pickable { cursor: pointer; box-shadow: 0 3px 0 var(--bf-border); }
.mp-room.pickable:active { transform: translateY(2px); }
.mp-room.good { border-color: var(--bf-success); background: var(--bf-success-soft); }
.mp-room.bad { border-color: var(--bf-danger); background: var(--bf-danger-soft); }
.mp-room.good .it, .mp-room.bad .it { background: transparent; }
.mp-room .kk { position: absolute; top: 3px; left: 6px; font-size: 10px; color: var(--bf-text-muted); font-weight: 600; }
@media (hover: none) { .mp-room .kk, .mp-choices .k { display: none; } }
.mp-panel { flex: none; min-height: 132px; display: flex; flex-direction: column; gap: 10px; justify-content: center; }
.mp-q { text-align: center; font-family: var(--bf-font-display); font-weight: 700; font-size: clamp(18px, 5.4vw, 23px); line-height: 1.25; }
.mp-q .em { font-size: 1.5em; vertical-align: middle; }
.mp-q small { display: block; font-family: var(--bf-font-body); font-size: 13px; font-weight: 600; color: var(--bf-text-muted); }
.mp-choices { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; }
.mp-choices .bf-choice { font-size: clamp(28px, 8vw, 36px); min-height: 64px; padding: 4px; position: relative; line-height: 1; }
.mp-choices .k { position: absolute; top: 3px; left: 6px; font-size: 10px; color: var(--bf-text-muted); font-weight: 600; }
.mp-dots { display: flex; justify-content: center; gap: 5px; }
.mp-dots i { width: 8px; height: 8px; border-radius: 50%; background: var(--bf-border); transition: background .2s; }
.mp-dots i.on { background: var(--bf-accent); }
.mp-anim { animation: mp-fade .3s var(--bf-ease); }
@keyframes mp-pop { 0% { transform: scale(.3); opacity: 0; } 60% { transform: scale(1.15); opacity: 1; } 100% { transform: scale(1); } }
@keyframes mp-fade { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: none; } }
`;

export default {
  id: 'memory-palace',
  title: 'Memory Palace',
  category: 'MEMORY',
  durationSec: 70,
  scoreScale: 1500,
  howTo: [
    'Memory champions use the “method of loci”: they picture each thing in a place they know well.',
    'Watch items appear in the rooms of the house. Imagine each one there, the sillier the better (a 🍋 cooking on the stove!).',
    'Then answer: what was in each room, and where did each item go?',
  ],

  mount(root, ctx) {
    const L = ctx.level, rng = ctx.rng, clock = makeClock(ctx);
    const nItems = Math.round(byLevel(L, 4, 9));
    const nRooms = Math.round(byLevel(L, 3, 6));
    const rounds = nItems <= 5 ? 3 : 2;
    const showMs = Math.round(byLevel(L, 1900, 1050));

    let round = 0, score = 0, correct = 0, asked = 0, over = false, accepting = false;
    let rooms = [], placed = [], questions = [], qi = 0, askedAt = 0, roomEls = {}, usedItems = new Set(), mode = null, curQ = null, choiceBtns = [];

    root.append(el('style', {}, CSS));
    const roof = el('div', { html: '<svg class="mp-roof" viewBox="0 0 300 46" preserveAspectRatio="none" aria-hidden="true"><rect x="214" y="8" width="18" height="26" rx="2"/><polygon points="6,44 150,4 294,44"/></svg>' });
    const roomsGrid = el('div', { class: 'mp-rooms' });
    const panel = el('div', { class: 'mp-panel' });
    root.append(el('div', { class: 'mp' }, el('div', { class: 'mp-house' }, roof.firstChild, roomsGrid), panel));

    function setPanel(...children) { panel.textContent = ''; const w = el('div', { class: 'mp-anim', style: { display: 'flex', flexDirection: 'column', gap: '10px' } }, ...children); panel.append(w); }
    function dotsEl(n, on) { return el('div', { class: 'mp-dots' }, Array.from({ length: n }, (_, i) => el('i', { class: i < on ? 'on' : '' }))); }

    function buildHouse() {
      roomsGrid.textContent = '';
      roomEls = {};
      roomsGrid.style.gridTemplateColumns = `repeat(${nRooms <= 4 ? 2 : 3}, 1fr)`;
      rooms.forEach((r, i) => {
        const b = el('button', { class: 'mp-room', type: 'button', 'aria-label': r.name, onpointerdown: (e) => { e.preventDefault(); pickRoom(r.id); } },
          el('span', { class: 'kk' }, i + 1), el('span', { html: `<svg viewBox="0 0 24 24">${r.icon}</svg>` }), el('span', { class: 'nm' }, r.name));
        roomEls[r.id] = b;
        roomsGrid.append(b);
      });
      // 3 rooms in a 2-col grid: let the last one span both columns
      if (nRooms === 3) roomsGrid.lastChild.style.gridColumn = 'span 2';
      if (nRooms === 5) roomsGrid.lastChild.style.gridColumn = 'span 2';
    }

    function showItem(roomId, item, cls = '') {
      const r = roomEls[roomId];
      r.querySelector('.it')?.remove();
      r.append(el('div', { class: 'it pop ' + cls }, item.e));
    }
    function clearItems() { Object.values(roomEls).forEach((r) => { r.querySelector('.it')?.remove(); r.classList.remove('lit', 'good', 'bad', 'pickable'); }); }

    function startRound() {
      if (over) return;
      if (round >= rounds) return end();
      round++;
      rooms = rng.shuffle(ROOMS).slice(0, nRooms);
      const pool = rng.shuffle(ITEMS.filter((it) => !usedItems.has(it.e)));
      const items = pool.slice(0, nItems);
      items.forEach((it) => usedItems.add(it.e));
      // every room gets at least one item when there are enough items
      const roomSeq = rng.shuffle(rooms.flatMap((r) => [r]).concat(Array.from({ length: Math.max(0, nItems - nRooms) }, () => rng.pick(rooms)))).slice(0, nItems);
      placed = items.map((it, i) => ({ item: it, room: roomSeq[i] }));
      buildHouse();
      ctx.hud.setInfo(`House ${round}/${rounds}`);
      setPanel(el('div', { class: 'mp-q' }, round === 1 ? 'Look around the house' : 'A new house!', el('small', {}, `${nItems} items are moving in. Picture each one in its room.`)));
      clock.after(1500, () => studyStep(0));
    }

    function studyStep(i) {
      if (over) return;
      Object.values(roomEls).forEach((r) => { r.classList.remove('lit'); r.querySelector('.it')?.remove(); });
      if (i >= placed.length) {
        setPanel(el('div', { class: 'mp-q' }, 'Now recall!', el('small', {}, 'The items have hidden. Where did they go?')));
        sfx.levelUp();
        return clock.after(1100, startRecall);
      }
      const p = placed[i];
      roomEls[p.room.id].classList.add('lit');
      showItem(p.room.id, p.item);
      sfx.tap();
      setPanel(el('div', { class: 'mp-q' }, el('span', { class: 'em' }, p.item.e), ` ${p.item.n} → ${p.room.name}`), dotsEl(placed.length, i + 1));
      clock.after(showMs, () => {
        roomEls[p.room.id].classList.remove('lit');
        roomEls[p.room.id].querySelector('.it')?.remove();
        clock.after(260, () => studyStep(i + 1));
      });
    }

    function startRecall() {
      questions = rng.shuffle(placed.map((p) => ({ ...p, type: rng.chance(0.5) ? 'where' : 'what' })));
      qi = 0;
      nextQuestion();
    }

    function nextQuestion() {
      if (over) return;
      clearItems();
      if (qi >= questions.length) return clock.after(200, startRound);
      curQ = questions[qi++];
      askedAt = clock.now();
      choiceBtns = [];
      if (curQ.type === 'where') {
        mode = 'where';
        Object.values(roomEls).forEach((r) => r.classList.add('pickable'));
        setPanel(el('div', { class: 'mp-q' }, 'Where was the ', el('span', { class: 'em' }, curQ.item.e), '?', el('small', {}, `Tap the room (${curQ.item.n})`)),
          dotsEl(questions.length, qi));
      } else {
        mode = 'what';
        roomEls[curQ.room.id].classList.add('lit');
        const sameRoom = new Set(placed.filter((p) => p.room.id === curQ.room.id).map((p) => p.item.e));
        const seenLures = rng.shuffle(placed.filter((p) => !sameRoom.has(p.item.e)).map((p) => p.item));
        const fresh = rng.shuffle(ITEMS.filter((it) => !usedItems.has(it.e)));
        const lures = [...seenLures.slice(0, L >= 4 ? 2 : 1), ...fresh].slice(0, 3);
        const opts = rng.shuffle([curQ.item, ...lures]);
        choiceBtns = opts.map((it, i) => {
          const b = el('button', { class: 'bf-choice', type: 'button', 'aria-label': it.n, onpointerdown: (e) => { e.preventDefault(); pickItem(it, b); } },
            el('span', { class: 'k' }, i + 1), it.e);
          b.dataset.e = it.e;
          return b;
        });
        setPanel(el('div', { class: 'mp-q' }, `What was in the ${curQ.room.name}?`), el('div', { class: 'mp-choices' }, choiceBtns), dotsEl(questions.length, qi));
      }
      accepting = true;
    }

    function award(ok, node) {
      asked++;
      const rt = clock.now() - askedAt;
      if (ok) {
        correct++;
        const pts = 100 + Math.max(0, Math.round(50 - Math.max(0, rt - 800) / 70));
        score += pts;
        sfx.correct(); flash(node, 'good');
        floatText(root, '+' + pts, { y: '35%' });
      } else { sfx.wrong(); flash(node, 'bad'); }
      ctx.hud.setScore(score);
    }

    function pickRoom(id) {
      if (!accepting || mode !== 'where' || over || ctx.isPaused()) return;
      accepting = false;
      const ok = id === curQ.room.id;
      Object.values(roomEls).forEach((r) => r.classList.remove('pickable'));
      roomEls[curQ.room.id].classList.add('good');
      showItem(curQ.room.id, curQ.item);
      if (!ok) roomEls[id].classList.add('bad');
      award(ok, roomEls[id]);
      clock.after(ok ? 750 : 1300, nextQuestion);
    }

    function pickItem(it, btn) {
      if (!accepting || mode !== 'what' || over || ctx.isPaused()) return;
      accepting = false;
      const ok = it.e === curQ.item.e;
      btn.classList.add(ok ? 'good' : 'bad');
      if (!ok) choiceBtns.find((b) => b.dataset.e === curQ.item.e)?.classList.add('good');
      roomEls[curQ.room.id].classList.remove('lit');
      roomEls[curQ.room.id].classList.add(ok ? 'good' : 'bad');
      showItem(curQ.room.id, curQ.item);
      award(ok, btn);
      clock.after(ok ? 750 : 1300, nextQuestion);
    }

    const onKey = (e) => {
      if (ctx.isPaused() || !accepting) return;
      const i = Number(e.key) - 1;
      if (!Number.isInteger(i) || i < 0) return;
      if (mode === 'where' && rooms[i]) { e.preventDefault(); pickRoom(rooms[i].id); }
      else if (mode === 'what' && choiceBtns[i]) { e.preventDefault(); choiceBtns[i].dispatchEvent(new Event('pointerdown')); }
    };
    window.addEventListener('keydown', onKey);

    function end() {
      if (over) return;
      over = true;
      ctx.finish({ score, accuracy: asked ? correct / asked : 0, stats: { correct, questions: asked, items: nItems, rooms: nRooms } });
    }

    ctx.hud.setScore(0);
    startRound();

    return {
      destroy() { over = true; clock.destroy(); window.removeEventListener('keydown', onKey); },
    };
  },
};
