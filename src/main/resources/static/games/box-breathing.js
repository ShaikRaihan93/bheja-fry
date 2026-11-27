// Box Breathing: an animated, paced breathing guide (box 4-4-4-4 or 4-7-8). Unscored.
import { el, sfx } from '../js/game-kit.js';

const PATTERNS = {
  box: { name: 'Box', sub: '4 · 4 · 4 · 4', desc: 'steady', phases: [
    { k: 'in', label: 'Breathe in', sec: 4 }, { k: 'hold', label: 'Hold', sec: 4 },
    { k: 'out', label: 'Breathe out', sec: 4 }, { k: 'rest', label: 'Hold', sec: 4 }] },
  relax: { name: '4-7-8', sub: 'long, slow exhale', desc: '', phases: [
    { k: 'in', label: 'Breathe in', sec: 4 }, { k: 'hold', label: 'Hold', sec: 7 },
    { k: 'out', label: 'Breathe out', sec: 8 }] },
};
const MINUTES = [1, 2, 3];
const MIN_SCALE = 0.42;

const CSS = `
.bb-wrap { flex: 1; min-height: 0; overflow-y: auto; display: flex; flex-direction: column; gap: 14px; padding: 2px 2px 8px; }
.bb-h { font-family: var(--bf-font-display); font-size: clamp(22px, 6vw, 28px); font-weight: 700; margin: 0; line-height: 1.15; text-align: center; }
.bb-p { margin: 0; color: var(--bf-text-muted); font-size: 15px; line-height: 1.45; text-align: center; }
.bb-small { margin: 0; font-size: 12px; color: var(--bf-text-muted); text-align: center; }
.bb-label { font-size: 12px; font-weight: 700; letter-spacing: .06em; text-transform: uppercase; color: var(--bf-text-muted); margin-bottom: -4px; }
.bb-seg { display: grid; gap: 8px; }
.bb-seg.two { grid-template-columns: 1fr 1fr; }
.bb-seg.three { grid-template-columns: repeat(3, 1fr); }
.bb-opt { min-height: 56px; border-radius: var(--bf-radius); border: 2px solid var(--bf-border); background: var(--bf-surface); cursor: pointer;
  padding: 10px 8px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 2px; transition: border-color .15s, background .15s; }
.bb-opt b { font-size: 17px; }
.bb-opt small { font-size: 12px; color: var(--bf-text-muted); }
.bb-opt[aria-checked="true"] { border-color: var(--bf-accent); background: var(--bf-accent-soft); }
.bb-opt:focus-visible, .bb-btn-row .bf-btn:focus-visible, .bb-sound:focus-visible { outline: 3px solid var(--bf-accent); outline-offset: 2px; }
.bb-sound { align-self: center; display: inline-flex; align-items: center; gap: 8px; min-height: 44px; padding: 8px 16px; border-radius: 99px;
  border: 2px solid var(--bf-border); background: var(--bf-surface); cursor: pointer; font-weight: 600; font-size: 14px; }
.bb-sound[aria-pressed="false"] { color: var(--bf-text-muted); }
.bb-stage { flex: 1; min-height: 240px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 16px; }
.bb-viz { position: relative; width: min(72vw, 300px, 46dvh); aspect-ratio: 1; }
.bb-viz svg { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; }
.bb-track { fill: none; stroke: var(--bf-border); stroke-width: 3; }
.bb-trail { fill: none; stroke: var(--bf-accent); stroke-width: 4; stroke-linecap: round; }
.bb-dot { fill: var(--bf-accent); }
.bb-dot-halo { fill: var(--bf-accent); opacity: .22; }
.bb-blob { position: absolute; inset: 14%; border-radius: 50%; will-change: transform;
  background: radial-gradient(circle at 35% 30%, color-mix(in srgb, var(--bf-surface) 65%, var(--bf-accent-soft)) 0%, var(--bf-accent-soft) 50%, color-mix(in srgb, var(--bf-accent) 28%, var(--bf-accent-soft)) 100%);
  box-shadow: 0 0 0 1px color-mix(in srgb, var(--bf-accent) 20%, transparent), 0 10px 40px color-mix(in srgb, var(--bf-accent) 22%, transparent); }
.bb-center { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; pointer-events: none; }
.bb-phase { font-family: var(--bf-font-display); font-weight: 700; font-size: clamp(22px, 6.5vw, 30px); line-height: 1.1; color: var(--bf-text); }
.bb-count { font-family: var(--bf-font-display); font-weight: 800; font-size: clamp(34px, 10vw, 48px); line-height: 1; color: var(--bf-accent);
  font-variant-numeric: tabular-nums; margin-top: 4px; }
.bb-steps { display: flex; gap: 6px; justify-content: center; }
.bb-steps span { padding: 6px 10px; border-radius: 99px; font-size: 13px; font-weight: 600; background: var(--bf-surface-2); color: var(--bf-text-muted); transition: background .3s, color .3s; }
.bb-steps span.on { background: var(--bf-accent); color: #fff; }
.bb-status { font-size: 14px; color: var(--bf-text-muted); font-variant-numeric: tabular-nums; text-align: center; }
.bb-btn-row { display: flex; gap: 10px; }
.bb-btn-row .bf-btn { flex: 1; }
/* reduced motion: no moving shapes, a calm text + countdown */
.bb-rm .bb-viz { display: none; }
.bb-rm-box { display: none; }
.bb-rm .bb-rm-box { display: flex; flex-direction: column; align-items: center; gap: 8px; padding: 28px 16px; width: 100%; max-width: 320px;
  border-radius: var(--bf-radius-lg); background: var(--bf-accent-soft); }
.bb-rm-box .bb-phase { font-size: clamp(26px, 8vw, 34px); }
.bb-rm-box .bb-count { font-size: clamp(48px, 14vw, 64px); }
`;

export default {
  id: 'box-breathing',
  title: 'Box Breathing',
  category: 'MIND',
  unscored: true,
  durationSec: 120,
  howTo: [
    'Sit comfortably. Choose box breathing or 4-7-8, and 1 to 3 minutes.',
    'Follow the shape: breathe in as it grows, out as it shrinks. Go gently.',
    'For practice and wellbeing, not a medical treatment.',
  ],
  mount(root, ctx) {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let patternKey = 'box', minutes = 1, sound = !sfx.muted;
    let raf = 0, destroyed = false, running = false, last = 0, elapsed = 0, lastPhaseIdx = -1, lastWhole = -1;
    let audio = null;

    root.append(el('style', {}, CSS));
    const wrap = el('div', { class: 'bb-wrap' + (reduced ? ' bb-rm' : '') });
    root.append(wrap);

    // ---------------- soft tones (own WebAudio so we can do gentle swells) ----------------
    function ensureAudio() {
      if (!sound || audio) return;
      try { audio = new (window.AudioContext || window.webkitAudioContext)(); } catch (_) { audio = null; }
    }
    function hum(freq, dur) {
      if (!sound || !audio || ctx.isPaused()) return;
      try {
        const t0 = audio.currentTime;
        const g = audio.createGain();
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.exponentialRampToValueAtTime(0.045, t0 + 0.35);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
        g.connect(audio.destination);
        [freq, freq * 1.5].forEach((f, i) => {
          const o = audio.createOscillator();
          o.type = 'sine'; o.frequency.value = f;
          const og = audio.createGain(); og.gain.value = i ? 0.35 : 1;
          o.connect(og).connect(g);
          o.start(t0); o.stop(t0 + dur + 0.05);
        });
      } catch (_) { /* audio unavailable */ }
    }
    const TONE = { in: 330, hold: 262, out: 220, rest: 196 };

    // ---------------- setup ----------------
    function setup() {
      const radio = (group, items, isOn, onPick, cls) => {
        const box = el('div', { class: 'bb-seg ' + cls, role: 'radiogroup', 'aria-label': group });
        const draw = () => box.replaceChildren(...items.map((it, i) => {
          const on = isOn(it);
          const b = el('button', { class: 'bb-opt', type: 'button', role: 'radio', 'aria-checked': String(on), tabindex: on ? 0 : -1,
            onclick: () => { sfx.tap(); onPick(it); draw(); box.querySelector('[aria-checked="true"]')?.focus(); } },
          el('b', {}, it.title), it.sub ? el('small', {}, it.sub) : null);
          b.addEventListener('keydown', (e) => {
            const dir = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
            if (!dir) return;
            e.preventDefault();
            onPick(items[(i + dir + items.length) % items.length]); draw(); box.querySelector('[aria-checked="true"]')?.focus();
          });
          return b;
        }));
        draw();
        return box;
      };
      const soundBtn = el('button', { class: 'bb-sound', type: 'button', 'aria-pressed': String(sound) });
      const drawSound = () => { soundBtn.textContent = sound ? '🔔 Soft tones on' : '🔕 Soft tones off'; soundBtn.setAttribute('aria-pressed', String(sound)); };
      soundBtn.addEventListener('click', () => { sound = !sound; drawSound(); });
      drawSound();
      wrap.replaceChildren(
        el('h2', { class: 'bb-h' }, 'Breathe with me'),
        el('p', { class: 'bb-p' }, 'A few slow breaths can help you feel more settled. Breathe through your nose if it’s comfortable, and never strain.'),
        el('div', { class: 'bb-label' }, 'Pattern'),
        radio('Breathing pattern', Object.entries(PATTERNS).map(([k, p]) => ({ k, title: p.name, sub: p.sub })),
          (it) => it.k === patternKey, (it) => { patternKey = it.k; }, 'two'),
        el('div', { class: 'bb-label' }, 'Time'),
        radio('Duration', MINUTES.map((m) => ({ m, title: `${m} min` })), (it) => it.m === minutes, (it) => { minutes = it.m; }, 'three'),
        soundBtn,
        el('button', { class: 'bf-btn', type: 'button', onclick: begin }, 'Begin'),
        el('p', { class: 'bb-small' }, 'If you feel dizzy, stop and breathe normally. For practice and wellbeing, not a medical treatment.'),
      );
    }

    // ---------------- session ----------------
    let pat, cycleLen, cycles, totalSec, ui = {};
    function begin() {
      ensureAudio();
      try { audio?.resume?.(); } catch (_) { /* ignore */ }
      pat = PATTERNS[patternKey];
      cycleLen = pat.phases.reduce((s, p) => s + p.sec, 0);
      cycles = Math.max(1, Math.round((minutes * 60) / cycleLen));
      totalSec = cycles * cycleLen;
      elapsed = 0; lastPhaseIdx = -1; lastWhole = -1;
      buildSession();
      running = true;
      last = performance.now();
      raf = requestAnimationFrame(loop);
    }

    function buildSession() {
      const isBox = patternKey === 'box';
      const NS = 'http://www.w3.org/2000/svg';
      const svg = document.createElementNS(NS, 'svg');
      svg.setAttribute('viewBox', '0 0 200 200');
      svg.setAttribute('aria-hidden', 'true');
      let track;
      if (isBox) {
        track = document.createElementNS(NS, 'rect');
        Object.entries({ x: 8, y: 8, width: 184, height: 184, rx: 22 }).forEach(([k, v]) => track.setAttribute(k, v));
      } else {
        track = document.createElementNS(NS, 'circle');
        Object.entries({ cx: 100, cy: 100, r: 92 }).forEach(([k, v]) => track.setAttribute(k, v));
        track.setAttribute('transform', 'rotate(-90 100 100)');
      }
      track.setAttribute('class', 'bb-track');
      const trail = track.cloneNode();
      trail.setAttribute('class', 'bb-trail');
      const halo = document.createElementNS(NS, 'circle'); halo.setAttribute('r', 11); halo.setAttribute('class', 'bb-dot-halo');
      const dot = document.createElementNS(NS, 'circle'); dot.setAttribute('r', 6); dot.setAttribute('class', 'bb-dot');
      svg.append(track, trail, halo, dot);
      const blob = el('div', { class: 'bb-blob' });
      const phaseEl = el('div', { class: 'bb-phase' }, '');
      const countEl = el('div', { class: 'bb-count' }, '');
      const rmPhase = el('div', { class: 'bb-phase', 'aria-live': 'polite' }, '');
      const rmCount = el('div', { class: 'bb-count' }, '');
      const steps = el('div', { class: 'bb-steps', 'aria-hidden': 'true' }, pat.phases.map((p) => el('span', {}, `${p.k === 'in' ? 'In' : p.k === 'out' ? 'Out' : 'Hold'} ${p.sec}`)));
      const status = el('div', { class: 'bb-status' }, '');
      const viz = el('div', { class: 'bb-viz' }, svg, blob, el('div', { class: 'bb-center', 'aria-live': reduced ? null : 'polite' }, phaseEl, countEl));
      wrap.replaceChildren(
        el('div', { class: 'bb-stage' },
          viz,
          el('div', { class: 'bb-rm-box' }, rmPhase, rmCount),
          steps,
          status),
        el('div', { class: 'bb-btn-row' },
          el('button', { class: 'bf-btn secondary', type: 'button', onclick: endEarly }, 'End early')),
      );
      // perimeter length for trail drawing (pathLength normalises it)
      trail.setAttribute('pathLength', 100);
      trail.style.strokeDasharray = '0 100';
      ui = { isBox, track, trail, dot, halo, blob, phaseEl, countEl, rmPhase, rmCount, steps: [...steps.children], status };
    }

    function pointOnTrack(frac) {
      if (ui.isBox) {
        // rounded square: start at the middle of the top-left corner arc so each side is one phase
        const L = ui.len || (ui.len = ui.track.getTotalLength());
        const startLen = L - (Math.PI * 22) / 4;
        const p = ui.track.getPointAtLength((startLen + frac * L) % L);
        return [p.x, p.y];
      }
      const a = frac * Math.PI * 2 - Math.PI / 2;
      return [100 + 92 * Math.cos(a), 100 + 92 * Math.sin(a)];
    }

    function loop(now) {
      if (destroyed || !running) return;
      const dt = now - last; last = now;
      if (!ctx.isPaused() && dt < 1000) elapsed += dt / 1000;
      if (elapsed >= totalSec) { complete(); return; }
      const inCycle = elapsed % cycleLen;
      let acc = 0, idx = 0;
      for (; idx < pat.phases.length; idx++) { if (inCycle < acc + pat.phases[idx].sec) break; acc += pat.phases[idx].sec; }
      const ph = pat.phases[idx];
      const t = (inCycle - acc) / ph.sec;
      const whole = Math.max(1, Math.ceil(ph.sec - (inCycle - acc)));
      if (idx !== lastPhaseIdx) {
        lastPhaseIdx = idx;
        ui.phaseEl.textContent = ph.label; ui.rmPhase.textContent = ph.label;
        ui.steps.forEach((s, i) => s.classList.toggle('on', i === idx));
        hum(TONE[ph.k], ph.k === 'in' ? 1.6 : ph.k === 'out' ? 2.2 : 1.1);
      }
      if (whole !== lastWhole) {
        lastWhole = whole;
        ui.countEl.textContent = whole; ui.rmCount.textContent = whole;
        const cycleNo = Math.min(cycles, Math.floor(elapsed / cycleLen) + 1);
        const left = Math.ceil(totalSec - elapsed);
        ui.status.textContent = `Breath ${cycleNo} of ${cycles} · ${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')} left`;
      }
      if (!reduced) {
        const ease = (x) => 0.5 - 0.5 * Math.cos(Math.PI * x);
        let scale = 1;
        if (ph.k === 'in') scale = MIN_SCALE + (1 - MIN_SCALE) * ease(t);
        else if (ph.k === 'hold') scale = 1;
        else if (ph.k === 'out') scale = 1 - (1 - MIN_SCALE) * ease(t);
        else scale = MIN_SCALE;
        ui.blob.style.transform = `scale(${scale.toFixed(4)})`;
        const frac = (acc + ph.sec * t) / cycleLen;
        const [x, y] = pointOnTrack(frac);
        ui.dot.setAttribute('cx', x.toFixed(2)); ui.dot.setAttribute('cy', y.toFixed(2));
        ui.halo.setAttribute('cx', x.toFixed(2)); ui.halo.setAttribute('cy', y.toFixed(2));
        // dash offset so the trail starts at the top-left corner (rect path starts at x+rx) / top (circle)
        const pct = frac * 100;
        ui.trail.style.strokeDasharray = `${pct.toFixed(2)} ${(100 - pct + 0.01).toFixed(2)}`;
        if (ui.isBox) ui.trail.style.strokeDashoffset = (((Math.PI * 22) / 4 / (ui.len || ui.track.getTotalLength())) * 100).toFixed(3);
      }
      raf = requestAnimationFrame(loop);
    }

    function complete() {
      running = false;
      cancelAnimationFrame(raf);
      const mins = Math.max(1, Math.round(totalSec / 60));
      ctx.finish({
        score: 0, accuracy: 1,
        title: 'Breathing done',
        summary: `${cycles} slow ${pat.name.toLowerCase() === 'box' ? 'box' : '4-7-8'} breaths, about ${mins} minute${mins > 1 ? 's' : ''}. Notice how your body feels right now.`,
      });
    }

    function endEarly() {
      running = false;
      cancelAnimationFrame(raf);
      const done = Math.floor(elapsed / cycleLen);
      ctx.finish({
        score: 0, accuracy: 1,
        title: 'A pause well taken',
        summary: done > 0 ? `${done} slow breath${done > 1 ? 's' : ''} completed. Even one mindful breath counts.` : 'Even a few mindful seconds count. Come back any time.',
      });
    }

    setup();

    return {
      pause() { try { audio?.suspend?.(); } catch (_) { /* ignore */ } },
      resume() { last = performance.now(); try { audio?.resume?.(); } catch (_) { /* ignore */ } },
      destroy() {
        destroyed = true; running = false;
        cancelAnimationFrame(raf);
        try { audio?.close?.(); } catch (_) { /* ignore */ }
        audio = null;
      },
    };
  },
};
