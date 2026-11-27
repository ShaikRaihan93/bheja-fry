import { el, sfx, flash, floatText } from '../js/game-kit.js';

const ROUNDS = 10;
const GAME_SEC = 90;

function range(L) {
  if (L <= 3) return [0, 1];
  if (L <= 6) return [0, 2];
  if (L <= 8) return [-1, 1];
  return [-1, 2];
}

const gcd = (a, b) => (b ? gcd(b, a % b) : Math.abs(a));

/**
 * A value to place. kind: frac | mixed | dec | pct.  Returns { v, kind, n, d, w, neg, text }.
 */
export function makeValue(L, rng, [lo, hi]) {
  const kinds = [['frac', 1, 3], ['dec', 2, 1.5], ['pct', 3, 1.2], ['mixed', 4, 1.5]].filter(([, m]) => L >= m);
  for (let tries = 0; tries < 200; tries++) {
    let x = rng() * kinds.reduce((s, k) => s + k[2], 0), kind = kinds[0][0];
    for (const k of kinds) { x -= k[2]; if (x <= 0) { kind = k[0]; break; } }
    const maxD = L <= 1 ? 4 : L <= 3 ? 8 : L <= 6 ? 10 : 12;
    const neg = lo < 0 && rng.chance(0.4);
    let v, out;
    if (kind === 'frac') {
      const d = rng.int(2, maxD);
      const improper = hi > 1 && !neg && L >= 5 && rng.chance(0.35);
      const n = rng.int(1, improper ? 2 * d - 1 : d - 1);
      if (gcd(n, d) !== 1) continue;
      v = n / d; out = { kind, n, d };
    } else if (kind === 'mixed') {
      if (hi <= 1 && !neg) continue;
      const d = rng.int(2, Math.min(maxD, 8)), n = rng.int(1, d - 1);
      if (gcd(n, d) !== 1) continue;
      v = 1 + n / d; out = { kind, w: 1, n, d };
    } else if (kind === 'dec') {
      const step = L >= 6 ? 0.05 : 0.1;
      v = Math.round(rng.int(1, Math.round((neg ? 1 : hi) / step) - 1) * step * 100) / 100;
      out = { kind };
    } else {
      const step = L >= 6 ? 5 : 10;
      v = rng.int(1, Math.round(((neg ? 1 : hi) * 100) / step) - 1) * step / 100;
      out = { kind };
    }
    if (neg) v = -v;
    if (v <= lo || v >= hi || Number.isInteger(v)) continue;
    if (L <= 2 && Math.abs(v - 0.5) < 1e-9 && rng.chance(0.7)) continue;   // ½ is too easy to see too often
    return { ...out, v, neg };
  }
  return { kind: 'frac', n: 3, d: 4, v: 0.75, neg: false };
}

function valueNode(val) {
  const sign = val.neg ? el('span', { class: 'fl-sign' }, '−') : null;
  const stack = (n, d) => el('span', { class: 'fl-fr' }, el('span', { class: 'fl-num' }, n), el('span', { class: 'fl-den' }, d));
  if (val.kind === 'frac') return el('span', { class: 'fl-val' }, sign, stack(val.n, val.d));
  if (val.kind === 'mixed') return el('span', { class: 'fl-val' }, sign, el('span', {}, val.w), stack(val.n, val.d));
  const a = Math.abs(val.v);
  if (val.kind === 'dec') return el('span', { class: 'fl-val' }, sign, String(a));
  return el('span', { class: 'fl-val' }, sign, `${Math.round(a * 100)}%`);
}
const plainLabel = (val) => {
  const s = val.neg ? '−' : '';
  if (val.kind === 'frac') return `${s}${val.n}/${val.d}`;
  if (val.kind === 'mixed') return `${s}${val.w} ${val.n}/${val.d}`;
  if (val.kind === 'dec') return s + Math.abs(val.v);
  return `${s}${Math.round(Math.abs(val.v) * 100)}%`;
};

const STYLE = `
.fl { flex: 1; min-height: 0; display: flex; flex-direction: column; gap: 14px; justify-content: center; }
.fl-card { text-align: center; padding: 14px 12px 18px; }
.fl-card small { display: block; font-size: 12px; font-weight: 700; letter-spacing: .1em; text-transform: uppercase; color: var(--bf-text-muted); margin-bottom: 6px; }
.fl-val { display: inline-flex; align-items: center; gap: 6px; font-family: var(--bf-font-display); font-weight: 800; font-size: clamp(44px, 13vw, 64px);
  line-height: 1; font-variant-numeric: tabular-nums; animation: fl-in .3s var(--bf-ease); }
.fl-fr { display: inline-flex; flex-direction: column; align-items: center; font-size: .62em; }
.fl-num { border-bottom: .08em solid currentColor; padding: 0 .15em .05em; } .fl-den { padding: .05em .15em 0; }
.fl-line { position: relative; height: 128px; margin: 0 4px; touch-action: none; user-select: none; cursor: pointer; outline: none; border-radius: var(--bf-radius); }
.fl-line:focus-visible { box-shadow: 0 0 0 3px var(--bf-accent-soft); }
.fl-track { position: absolute; left: 24px; right: 24px; top: 64px; height: 8px; margin-top: -4px; border-radius: 99px; background: color-mix(in srgb, var(--bf-text-muted) 35%, var(--bf-border)); }
.fl-band { position: absolute; top: 0; bottom: 0; border-radius: 99px; background: var(--bf-danger); opacity: 0; transition: opacity .3s; }
.fl-band.show { opacity: .55; } .fl-band.good { background: var(--bf-success); }
.fl-tick { position: absolute; top: 50%; width: 3px; height: 26px; margin: -13px 0 0 -1.5px; border-radius: 2px; background: var(--bf-text-muted); }
.fl-tick.minor { height: 14px; margin-top: -7px; width: 2px; opacity: .5; }
.fl-tick b { position: absolute; top: 30px; left: 50%; transform: translateX(-50%); font-size: 15px; font-weight: 700; color: var(--bf-text-muted); font-variant-numeric: tabular-nums; }
.fl-pin { position: absolute; top: 0; width: 0; height: 100%; pointer-events: none; transition: left .06s linear; }
.fl-pin .knob { position: absolute; left: -17px; top: 47px; width: 34px; height: 34px; border-radius: 50%; background: var(--bf-accent); border: 4px solid var(--bf-surface);
  box-shadow: 0 3px 8px rgba(0,0,0,.25); transition: transform .15s var(--bf-ease); }
.fl-pin.drag .knob { transform: scale(1.15); }
.fl-pin .stem { position: absolute; left: -1.5px; top: 18px; width: 3px; height: 30px; background: var(--bf-accent); border-radius: 2px; }
.fl-pin.placed .knob { background: var(--bf-text-muted); }
.fl-pin.placed .stem { background: var(--bf-text-muted); }
.fl-true { position: absolute; top: 0; width: 0; height: 100%; pointer-events: none; opacity: 0; transition: opacity .25s; }
.fl-true.show { opacity: 1; animation: fl-drop .4s var(--bf-ease); }
.fl-true .flag { position: absolute; left: 0; top: 2px; transform: translateX(-50%); padding: 3px 10px; border-radius: 99px; background: var(--bf-success); color: #fff;
  font-weight: 800; font-size: 14px; white-space: nowrap; font-variant-numeric: tabular-nums; }
.fl-true .stem { position: absolute; left: -1.5px; top: 24px; width: 3px; height: 40px; background: var(--bf-success); border-radius: 2px; }
.fl-true .dot { position: absolute; left: -8px; top: 56px; width: 16px; height: 16px; border-radius: 50%; background: var(--bf-success); border: 3px solid var(--bf-surface); }
.fl-help { min-height: 22px; text-align: center; font-size: 14px; font-weight: 600; color: var(--bf-text-muted); }
.fl-help.good { color: var(--bf-success); } .fl-help.bad { color: var(--bf-danger); }
.fl-go { width: 100%; min-height: 56px; font-size: 18px; }
@keyframes fl-in { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: none; } }
@keyframes fl-drop { from { transform: translateY(-12px); } to { transform: none; } }
`;

export default {
  id: 'fraction-line',
  title: 'Fraction Line',
  category: 'MATH',
  durationSec: GAME_SEC,
  scoreScale: 900,
  howTo: [
    'A fraction, decimal or percentage appears.',
    'Drag the marker to where it sits on the number line (or use ← → and Enter).',
    'The closer you get, the more you score. 10 rounds.',
  ],
  mount(root, ctx) {
    const L = ctx.level, rng = ctx.rng;
    const [lo, hi] = range(L);
    const span = hi - lo;
    let round = 0, score = 0, totalPts = 0, val = null, pos = null, busy = true, over = false, dragId = null, askedAt = 0;
    const timeouts = new Set();
    const later = (fn, ms) => { const t = setTimeout(() => { timeouts.delete(t); fn(); }, ms); timeouts.add(t); };

    const valBox = el('div');
    const band = el('div', { class: 'fl-band' });
    const track = el('div', { class: 'fl-track' }, band);
    const pin = el('div', { class: 'fl-pin', style: { display: 'none' } }, el('div', { class: 'stem' }), el('div', { class: 'knob' }));
    const flag = el('div', { class: 'flag' });
    const truePin = el('div', { class: 'fl-true' }, flag, el('div', { class: 'stem' }), el('div', { class: 'dot' }));
    const line = el('div', { class: 'fl-line', tabindex: '0', role: 'slider', 'aria-label': 'Number line', 'aria-valuemin': lo, 'aria-valuemax': hi });
    // ticks: every whole number labelled; halves (and quarters on 0–1 at low levels? no — that gives it away) as minor ticks on wide ranges
    for (let t = lo; t <= hi + 1e-9; t += 0.5) {
      const whole = Math.abs(t - Math.round(t)) < 1e-9;
      if (!whole && span <= 1) continue;
      track.append(el('div', { class: 'fl-tick' + (whole ? '' : ' minor'), style: { left: `${((t - lo) / span) * 100}%` } },
        whole ? el('b', {}, t < 0 ? `−${-t}` : t) : null));
    }
    line.append(track, pin, truePin);
    const help = el('div', { class: 'fl-help' }, 'Tap or drag on the line');
    const go = el('button', { class: 'bf-btn fl-go', type: 'button', disabled: true, onclick: () => submit() }, 'Place it');
    root.append(el('style', {}, STYLE), el('div', { class: 'fl' },
      el('div', { class: 'bf-card fl-card' }, el('small', {}, 'Where is'), valBox), line, help, go));

    // track geometry: positions are % of the track, which is inset 24px inside .fl-line
    const toX = (v) => `calc(24px + (100% - 48px) * ${(v - lo) / span})`;
    function setPos(v) {
      pos = Math.max(lo, Math.min(hi, v));
      pin.style.display = '';
      pin.style.left = toX(pos);
      line.setAttribute('aria-valuenow', pos.toFixed(2));
      go.disabled = busy;
    }
    function fromEvent(e) {
      const r = track.getBoundingClientRect();
      return lo + ((e.clientX - r.left) / r.width) * span;
    }

    line.addEventListener('pointerdown', (e) => {
      if (busy || over) return;
      e.preventDefault();
      dragId = e.pointerId;
      line.setPointerCapture?.(e.pointerId);
      pin.classList.add('drag');
      pin.style.transition = 'none';
      setPos(fromEvent(e));
      if (help.textContent.startsWith('Tap')) help.textContent = 'Happy? Tap “Place it”';
    });
    line.addEventListener('pointermove', (e) => { if (e.pointerId === dragId && !busy) setPos(fromEvent(e)); });
    const endDrag = (e) => { if (e.pointerId !== dragId) return; dragId = null; pin.classList.remove('drag'); pin.style.transition = ''; };
    line.addEventListener('pointerup', endDrag);
    line.addEventListener('pointercancel', endDrag);

    const onKey = (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey || over || ctx.isPaused()) return;
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        if (busy) return;
        const step = span * (e.shiftKey ? 0.05 : 0.01) * (e.key === 'ArrowLeft' ? -1 : 1);
        setPos(pos == null ? lo + span / 2 : pos + step);
      } else if (e.key === 'Enter' || e.key === ' ') {
        if (!busy && pos != null) submit();
      } else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);

    function ask() {
      val = makeValue(L, rng, [lo, hi]);
      valBox.replaceChildren(valueNode(val));
      pos = null; pin.style.display = 'none'; pin.classList.remove('placed');
      truePin.classList.remove('show'); band.classList.remove('show', 'good');
      help.className = 'fl-help'; help.textContent = round === 0 ? 'Tap or drag on the line' : `Round ${round + 1} of ${ROUNDS}`;
      go.textContent = 'Place it';
      busy = false; go.disabled = true;
      ctx.hud.setInfo(`${round + 1}/${ROUNDS}`);
      askedAt = performance.now();
    }

    function submit() {
      if (busy || over || pos == null || ctx.isPaused()) return;
      busy = true; go.disabled = true;
      const errFrac = Math.abs(pos - val.v) / span;
      let pts = Math.round(100 * Math.max(0, Math.min(1, 1 - (errFrac - 0.01) / 0.14)));
      const secs = (performance.now() - askedAt) / 1000;
      if (pts >= 50) pts += Math.round(Math.max(0, 1 - secs / 6) * 15);
      score += pts; totalPts += Math.min(100, pts);
      ctx.hud.setScore(score);
      pin.classList.add('placed');
      flag.textContent = plainLabel(val);
      truePin.style.left = toX(val.v);
      truePin.classList.add('show');
      const a = Math.min(pos, val.v), b = Math.max(pos, val.v);
      band.style.left = `${((a - lo) / span) * 100}%`;
      band.style.width = `${((b - a) / span) * 100}%`;
      band.classList.add('show');
      const off = Math.abs(pos - val.v);
      if (errFrac <= 0.03) { sfx.correct(); band.classList.add('good'); help.className = 'fl-help good'; help.textContent = errFrac <= 0.01 ? 'Spot on!' : 'So close!'; flash(line, 'good'); }
      else if (pts > 0) { sfx.correct(); help.className = 'fl-help'; help.textContent = `Off by ${off.toFixed(2)}`; }
      else { sfx.wrong(); help.className = 'fl-help bad'; help.textContent = `Off by ${off.toFixed(2)}`; flash(line, 'bad'); }
      floatText(root, `+${pts}`, { y: '20%', color: pts ? 'var(--bf-success)' : 'var(--bf-text-muted)' });
      round++;
      later(() => (round >= ROUNDS ? end() : ask()), 1600);
    }

    function end() {
      if (over) return;
      over = true; busy = true;
      ctx.finish({ score, accuracy: round ? totalPts / (round * 100) : 0, stats: { rounds: round } });
    }

    ask();
    ctx.startTimer(GAME_SEC, end);
    return {
      destroy() {
        window.removeEventListener('keydown', onKey);
        timeouts.forEach(clearTimeout); timeouts.clear();
      },
    };
  },
};
