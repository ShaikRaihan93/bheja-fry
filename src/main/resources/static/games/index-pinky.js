// Index and Pinky: index finger up on one hand, pinky up on the other; swap. Unscored.
import { makeDrill } from '../js/drill-kit.js';

export default makeDrill({
  id: 'index-pinky',
  title: 'Index and Pinky',
  intro: 'Raise both hands. Lift the index finger on one hand and the pinky on the other. On every beat, swap.',
  howTo: [
    'Raise both hands in loose fists.',
    'Lift the index finger on one hand and only the pinky on the other.',
    'On each beat, swap them over. Keep the other fingers curled.',
  ],
  steps: [
    { L: { glyph: '☝️', label: 'Index up' }, R: { glyph: '🤙', label: 'Pinky up' } },
    { L: { glyph: '🤙', label: 'Pinky up' }, R: { glyph: '☝️', label: 'Index up' } },
  ],
});
