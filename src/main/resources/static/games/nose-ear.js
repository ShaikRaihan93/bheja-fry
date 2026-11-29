// Nose and Ear: one hand holds the nose, the other the opposite ear; clap and switch. Unscored.
import { makeDrill } from '../js/drill-kit.js';

export default makeDrill({
  id: 'nose-ear',
  title: 'Nose and Ear',
  intro: 'Hold your nose with one hand and the opposite ear with the other. Clap, then switch hands. It sounds easy until you try it quickly!',
  howTo: [
    'Left hand holds your nose. Right hand crosses over and holds your left ear.',
    'On the next beat, let go and clap.',
    'Then switch: right hand on your nose, left hand on your right ear. Clap, and repeat.',
  ],
  bpm: 60,
  steps: [
    { L: { glyph: '👃', label: 'Hold nose' }, R: { glyph: '👂', label: 'Hold left ear' } },
    { cue: 'Clap!', L: { glyph: '👏', label: 'Clap' }, R: { glyph: '👏', label: 'Clap' } },
    { L: { glyph: '👂', label: 'Hold right ear' }, R: { glyph: '👃', label: 'Hold nose' } },
    { cue: 'Clap!', L: { glyph: '👏', label: 'Clap' }, R: { glyph: '👏', label: 'Clap' } },
  ],
});
