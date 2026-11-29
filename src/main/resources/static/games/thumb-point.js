// Thumb and Point: thumbs-up on one hand, point at it with the other; swap. Unscored.
import { makeDrill } from '../js/drill-kit.js';

export default makeDrill({
  id: 'thumb-point',
  title: 'Thumb and Point',
  intro: 'Give a thumbs-up with one hand and point at it with the other. On every beat, swap the two hands.',
  howTo: [
    'Make two fists in front of you.',
    'Lift the thumb on one hand and point the index finger of the other hand at it.',
    'On each beat, swap: thumb becomes point, point becomes thumb.',
  ],
  steps: [
    { L: { glyph: '👍', label: 'Thumb up' }, R: { glyph: '👈', label: 'Point at thumb' } },
    { L: { glyph: '👉', label: 'Point at thumb' }, R: { glyph: '👍', label: 'Thumb up' } },
  ],
});
