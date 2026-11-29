// Finger Tap Switch: tap each fingertip to the thumb, with the two hands going opposite ways. Unscored.
import { makeDrill, FINGERS } from '../js/drill-kit.js';

// back and forth without restarting: index → pinky → index …; the right hand always does the opposite
const LEFT = [0, 1, 2, 3, 2, 1], RIGHT = [3, 2, 1, 0, 1, 2];

export default makeDrill({
  id: 'finger-taps',
  title: 'Finger Tap Switch',
  intro: 'On each beat, touch the lit fingertip to your thumb. Your hands go opposite ways: when the left is on its index, the right is on its pinky.',
  howTo: [
    'Hold both hands up in front of you.',
    'On each beat, touch the lit fingertip to your thumb: index, middle, ring, pinky, then back down: ring, middle, index…',
    'The hands go opposite ways: left starts on the index, right starts on the pinky.',
  ],
  steps: LEFT.map((l, i) => ({
    L: { finger: l, label: `${FINGERS[l]} + thumb` },
    R: { finger: RIGHT[i], label: `${FINGERS[RIGHT[i]]} + thumb` },
  })),
});
