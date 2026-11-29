// Fist and Point: one hand a fist, the other pointing; swap on every beat. Unscored.
import { makeDrill } from '../js/drill-kit.js';

export default makeDrill({
  id: 'fist-point',
  title: 'Fist and Point',
  intro: 'One hand makes a fist while the other points forward. On every beat, swap them. Keep both hands moving at the same moment.',
  howTo: [
    'Hold both hands in front of your chest.',
    'Make a fist with one hand and point forward with the other.',
    'On each beat, swap: the fist points and the pointing hand closes.',
  ],
  steps: [
    { L: { glyph: '✊', label: 'Fist' }, R: { glyph: '👈', label: 'Point' } },
    { L: { glyph: '👉', label: 'Point' }, R: { glyph: '✊', label: 'Fist' } },
  ],
});
