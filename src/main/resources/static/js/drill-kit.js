// Brain Exercises: shared guide for off-screen hand-coordination drills.
// Each drill is a list of steps; every beat the two hand cards switch to the next step.
// No score, no levels, no comparison: the app only keeps the beat and shows what to do.
import { el, sfx } from './game-kit.js';

export const FINGERS = ['Index', 'Middle', 'Ring', 'Pinky'];

const SECONDS = 30;          // every exercise is a 30-second hand break
const DEFAULT_BPM = 54;      // a comfortable, steady beat

const CSS = `
.dk-wrap { flex: 1; min-height: 0; overflow-y: auto; display: flex; flex-direction: column; justify-content: safe center; gap: 16px; padding: 4px 2px 12px; width: 100%; max-width: 520px; margin: 0 auto; }
.dk-hero { border-radius: 28px; padding: 18px 14px 16px; display: flex; flex-direction: column; gap: 14px;
  background: radial-gradient(120% 90% at 20% 0%, color-mix(in srgb, var(--bf-accent) 22%, var(--bf-accent-soft)) 0%, var(--bf-accent-soft) 70%); }
.dk-h { font-family: var(--bf-font-display); font-size: clamp(24px, 6.5vw, 30px); font-weight: 800; margin: 0; line-height: 1.1; text-align: center; }
.dk-p { margin: 0; color: var(--bf-text-muted); font-size: 15px; line-height: 1.45; text-align: center; padding: 0 6px; }
.dk-small { margin: 0; font-size: 12px; color: var(--bf-text-muted); text-align: center; }
.dk-hands { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; width: 100%; }
.dk-hand { position: relative; border-radius: 22px; background: var(--bf-surface); box-shadow: var(--bf-shadow); padding: 12px 8px 14px;
  display: flex; flex-direction: column; align-items: center; gap: 4px; text-align: center; transition: opacity .2s, box-shadow .2s; }
.dk-hand.rest { opacity: .5; }
.dk-hand.beat { box-shadow: 0 0 0 3px var(--bf-accent), var(--bf-shadow-lg); }
.dk-side { font-size: 11px; font-weight: 700; letter-spacing: .08em; text-transform: uppercase; color: var(--bf-text-muted); }
.dk-glyph { font-size: clamp(54px, 16vw, 76px); line-height: 1; height: 1.2em; display: grid; place-items: center; }
.dk-what { font-weight: 700; font-size: 15px; line-height: 1.25; min-height: 2.5em; display: flex; align-items: center; justify-content: center; }
.dk-fingers { display: flex; gap: 6px; height: 22px; align-items: center; }
.dk-fingers span { width: 22px; height: 22px; border-radius: 50%; display: grid; place-items: center; font-size: 11px; font-weight: 700;
  background: var(--bf-surface-2); color: var(--bf-text-muted); transition: transform .15s, background .15s; }
.dk-fingers span.on { background: var(--bf-accent); color: #fff; transform: scale(1.2); }
.dk-sound:focus-visible { outline: 3px solid var(--bf-accent); outline-offset: 2px; }
.dk-go { display: flex; gap: 10px; align-items: center; }
.dk-go .bf-btn { flex: 1; }
.dk-sound { flex: none; width: 52px; height: 52px; border-radius: 50%; border: 0; background: var(--bf-surface); box-shadow: var(--bf-shadow);
  cursor: pointer; font-size: 22px; display: grid; place-items: center; }
.dk-stage { flex: 1; min-height: 300px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 18px; }
.dk-cue { font-family: var(--bf-font-display); font-weight: 800; font-size: clamp(30px, 9vw, 40px); line-height: 1; color: var(--bf-accent); text-align: center; min-height: 1.1em; }
.dk-pop { animation: dk-pop .3s var(--bf-ease); }
@keyframes dk-pop { 0% { transform: scale(.8); } 60% { transform: scale(1.1); } 100% { transform: scale(1); } }
.dk-progress { width: 100%; height: 8px; border-radius: 99px; background: var(--bf-surface-2); overflow: hidden; }
.dk-progress i { display: block; height: 100%; width: 0; border-radius: 99px; background: var(--bf-accent); }
.dk-status { display: flex; justify-content: space-between; width: 100%; font-size: 14px; font-weight: 600; color: var(--bf-text-muted); font-variant-numeric: tabular-nums; }
.dk-end { align-self: center; border: 0; background: none; color: var(--bf-text-muted); font: inherit; font-weight: 600; font-size: 15px; cursor: pointer;
  padding: 10px 18px; border-radius: 99px; }
.dk-end:hover { background: var(--bf-surface-2); }
@media (prefers-reduced-motion: reduce) { .dk-pop { animation: none; } .dk-hand, .dk-fingers span { transition: none; } }
`;

/** Which fingertip touches the thumb: four dots (I M R P), index nearest the thumb side (the middle of the screen). */
export function fingerStrip(finger, rightHand) {
  const dots = FINGERS.map((n, i) => el('span', { class: i === finger ? 'on' : '' }, n[0]));
  return el('div', { class: 'dk-fingers', 'aria-hidden': 'true' }, rightHand ? dots : dots.reverse());
}

/**
 * Build a game module for one drill.
 * cfg: { id, title, howTo[], intro, safety?, bpm?, steps: [{ cue?, L: pose, R: pose }] }
 * pose: { glyph?: string, finger?: 0-3, label: string, rest?: boolean }   (the Right card is drawn mirrored)
 */
export function makeDrill(cfg) {
  return {
    id: cfg.id,
    title: cfg.title,
    category: 'MOVE',
    unscored: true,
    durationSec: 60,
    howTo: cfg.howTo,
    mount(root, ctx) {
      const bpm = cfg.bpm || DEFAULT_BPM, seconds = SECONDS;
      let sound = !sfx.muted;
      let raf = 0, running = false, destroyed = false, last = 0, elapsed = 0, beat = -1, nextBeatAt = 0, steps = [], audio = null, ui = {};

      root.append(el('style', {}, CSS));
      const wrap = el('div', { class: 'dk-wrap' });
      root.append(wrap);

      function ensureAudio() {
        if (!sound || audio) return;
        try { audio = new (window.AudioContext || window.webkitAudioContext)(); } catch (_) { audio = null; }
      }
      function tick(high) {
        if (!sound || !audio || ctx.isPaused()) return;
        try {
          const t0 = audio.currentTime, o = audio.createOscillator(), g = audio.createGain();
          o.type = 'sine'; o.frequency.value = high ? 880 : 660;
          g.gain.setValueAtTime(0.0001, t0);
          g.gain.exponentialRampToValueAtTime(0.06, t0 + 0.01);
          g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.12);
          o.connect(g).connect(audio.destination);
          o.start(t0); o.stop(t0 + 0.14);
        } catch (_) { /* audio unavailable */ }
      }

      function handCard(side) {
        const glyph = el('div', { class: 'dk-glyph' });
        const strip = el('div', {});
        const what = el('div', { class: 'dk-what' });
        const card = el('div', { class: 'dk-hand' }, el('div', { class: 'dk-side' }, side), glyph, strip, what);
        return { card, glyph, strip, what, right: side === 'Right' };
      }
      function drawPose(h, p, pop) {
        // the right hand is drawn as a mirror image of the left; pointing hands keep their direction.
        // The mirror sits on an inner span so the beat's pop animation (on the outer box) can't override it.
        const g = el('span', { style: { display: 'inline-block' } }, p.finger != null ? '🖐️' : (p.glyph || '✋'));
        if (h.right && !['👈', '👉'].includes(p.glyph)) g.style.transform = 'scaleX(-1)';
        h.glyph.replaceChildren(g);
        h.strip.replaceChildren(p.finger != null ? fingerStrip(p.finger, h.right) : '');
        h.what.textContent = p.label;
        h.card.classList.toggle('rest', !!p.rest);
        if (pop) {
          h.glyph.classList.remove('dk-pop'); void h.glyph.offsetWidth; h.glyph.classList.add('dk-pop');
          h.card.classList.add('beat'); clearTimeout(h.t); h.t = setTimeout(() => h.card.classList.remove('beat'), 180);
        }
      }


      function setup() {
        const L = handCard('Left'), R = handCard('Right');
        drawPose(L, cfg.steps[0].L, false); drawPose(R, cfg.steps[0].R, false);
        const soundBtn = el('button', { class: 'dk-sound', type: 'button' });
        const drawSound = () => {
          soundBtn.textContent = sound ? '🔔' : '🔕';
          soundBtn.setAttribute('aria-pressed', String(sound));
          soundBtn.setAttribute('aria-label', sound ? 'Beat sound on' : 'Beat sound off');
          soundBtn.title = sound ? 'Beat sound on' : 'Beat sound off';
        };
        soundBtn.addEventListener('click', () => { sound = !sound; drawSound(); });
        drawSound();
        wrap.replaceChildren(
          el('div', { class: 'dk-hero' },
            el('h2', { class: 'dk-h' }, cfg.title),
            el('div', { class: 'dk-hands' }, L.card, R.card),
            el('p', { class: 'dk-p' }, cfg.intro)),
          el('div', { class: 'dk-go' }, soundBtn, el('button', { class: 'bf-btn', type: 'button', onclick: begin }, 'Start · 30 sec')),
          el('p', { class: 'dk-small' }, cfg.safety || 'Go at your own pace and stop if anything hurts. Mixing up your hands is normal; just pick it up again.'),
        );
      }

      function begin() {
        ensureAudio();
        try { audio?.resume?.(); } catch (_) { /* ignore */ }
        steps = cfg.steps;
        const L = handCard('Left'), R = handCard('Right');
        const cue = el('div', { class: 'dk-cue', 'aria-live': 'polite' }, 'Get ready…');
        const bar = el('i');
        const bpmEl = el('span'), leftEl = el('span');
        wrap.replaceChildren(
          el('div', { class: 'dk-stage' }, cue, el('div', { class: 'dk-hands' }, L.card, R.card),
            el('div', { class: 'dk-progress', 'aria-hidden': 'true' }, bar), el('div', { class: 'dk-status' }, bpmEl, leftEl)),
          el('button', { class: 'dk-end', type: 'button', onclick: () => end(true) }, 'Finish early'),
        );
        ui = { L, R, cue, bar, bpmEl, leftEl };
        bpmEl.textContent = 'Follow the beat';
        leftEl.textContent = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
        drawPose(L, steps[0].L, false); drawPose(R, steps[0].R, false);
        elapsed = 0; beat = -1; nextBeatAt = 1.5;   // a short lead-in before the first beat
        running = true; last = performance.now();
        raf = requestAnimationFrame(loop);
      }

      function loop(now) {
        if (destroyed || !running) return;
        const dt = now - last; last = now;
        if (!ctx.isPaused() && dt < 1000) elapsed += dt / 1000;
        if (elapsed >= seconds + 1.5) { end(false); return; }
        if (elapsed >= nextBeatAt) {
          beat++;
          const s = steps[beat % steps.length];
          drawPose(ui.L, s.L, true); drawPose(ui.R, s.R, true);
          ui.cue.textContent = s.cue || (beat === 0 ? 'Go!' : 'Switch!');
          ui.cue.classList.remove('dk-pop'); void ui.cue.offsetWidth; ui.cue.classList.add('dk-pop');
          tick(beat % steps.length === 0);
          nextBeatAt += 60 / bpm;
        }
        const done = Math.min(1, Math.max(0, (elapsed - 1.5) / seconds));
        ui.bar.style.width = `${(done * 100).toFixed(1)}%`;
        const left = Math.max(0, Math.ceil(seconds + 1.5 - elapsed));
        ui.leftEl.textContent = `${Math.floor(Math.min(left, seconds) / 60)}:${String(Math.min(left, seconds) % 60).padStart(2, '0')}`;
        raf = requestAnimationFrame(loop);
      }

      function end(early) {
        running = false;
        cancelAnimationFrame(raf);
        const switches = Math.max(0, beat + 1);
        const secs = Math.round(Math.max(0, elapsed - 1.5));
        ctx.finish({
          score: 0, accuracy: 1,
          title: early ? 'Nice warm-up' : 'Hands warmed up',
          summary: switches
            ? `${switches} switches in ${secs} seconds. Felt clumsy? That’s normal and part of the practice.`
            : 'Come back whenever you want a quick hand break.',
          stats: { seconds: secs, switches },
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
}
