// Cards shown on the sign-in screens: one random card per visit, then they rotate.
// Keep this content accurate: quotes only with well-documented attributions, facts only with a named source.
//   kind: 'quote' | 'fact' | 'tip'

export const CARDS = [
  // ---- quotes (attributions checked) ----
  { kind: 'quote', text: 'Almost everything will work again if you unplug it for a few minutes, including you.', by: 'Anne Lamott' },
  { kind: 'quote', text: 'There is no health without mental health.', by: 'World Health Organization' },
  { kind: 'quote', text: 'Rest is not idleness.', by: 'John Lubbock, The Use of Life' },
  { kind: 'quote', text: 'Self-care is not selfish. You cannot serve from an empty vessel.', by: 'Eleanor Brown' },
  { kind: 'quote', text: 'Arise, awake, and stop not till the goal is reached.', by: 'Swami Vivekananda' },
  { kind: 'quote', text: 'Dream, dream, dream. Dreams transform into thoughts and thoughts result in action.', by: 'A. P. J. Abdul Kalam' },
  { kind: 'quote', text: 'Not until we are lost do we begin to understand ourselves.', by: 'Henry David Thoreau, Walden' },

  // ---- facts (sources named) ----
  { kind: 'fact', big: '1 in 8', text: 'people worldwide were living with a mental disorder in 2019. You are far from alone.', by: 'World Health Organization' },
  { kind: 'fact', big: '~10%', text: 'of adults in India were found to have a mental health condition, and most never got care.', by: 'National Mental Health Survey of India, 2015–16' },
  { kind: 'fact', big: '2% → 20%', text: 'Your brain is about 2% of your body weight but uses roughly 20% of its energy. Feed it well.', by: 'Neuroscience textbooks' },
  { kind: 'fact', big: '7+ hrs', text: 'of sleep a night is what most adults need for memory, focus and mood.', by: 'American Academy of Sleep Medicine' },
  { kind: 'fact', big: '150 min', text: 'of moderate activity a week is recommended for adults, and it helps mood as well as the body.', by: 'World Health Organization' },
  { kind: 'fact', big: '14416', text: 'is Tele-MANAS, India’s free 24×7 mental health helpline, in many languages.', by: 'Government of India' },

  // ---- tips (our own words) ----
  { kind: 'tip', text: 'A 2-minute breather still counts. Try box breathing in Mind Kitchen: in 4, hold 4, out 4, hold 4.' },
  { kind: 'tip', text: 'Noticing your mind wandered is the skill, not the failure. Gently come back.' },
  { kind: 'tip', text: 'Small and daily beats big and rare. Three games a day keeps the bheja crispy.' },
  { kind: 'tip', text: 'Thoughts are not facts. Spotting a thinking trap is the first step to loosening it.' },
  { kind: 'tip', text: 'Drink some water. Even mild dehydration can make focus harder.' },
];
