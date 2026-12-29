package com.bhejafry.catalog

import org.springframework.stereotype.Component

import static com.bhejafry.catalog.Category.*
import static com.bhejafry.catalog.Skill.*

/** Every game the app offers. The module for each lives at static/games/<id>.js. */
@Component
class GameCatalog {

    final List<GameDef> games = [
        // Focus
        g('stroop-rush', 'Stroop Rush', FOCUS, [ATTENTION, FLEXIBILITY], 'Tap the ink colour, not the word. Trains impulse control.', 2500),
        g('schulte-table', 'Schulte Table', FOCUS, [ATTENTION, SPEED], 'Tap 1, 2, 3… on a shuffled grid. Widens your focus.', 1400),
        g('signal-hunt', 'Signal Hunt', FOCUS, [ATTENTION], 'React only to the target and ignore the look-alikes.', 450),
        g('dot-flash', 'Dot Flash', FOCUS, [SPEED, ATTENTION], 'Dots flash for a blink. How many were there?', 1000),
        g('ticket-checker', 'Ticket Checker', FOCUS, [ATTENTION, SPEED], 'Does the ticket match the chart? Spot the one detail that is off.', 2000),
        // Memory
        g('memory-palace', 'Memory Palace', MEMORY, [WORKING_MEMORY], 'Place items around a house, then recall where they were.', 1500),
        g('running-total', 'Running Total', MEMORY, [WORKING_MEMORY, PROBLEM_SOLVING], 'Numbers flash by. Keep the total in your head.', 650),
        g('pattern-recall', 'Pattern Recall', MEMORY, [WORKING_MEMORY], 'Remember which tiles lit up and tap them back.', 1300),
        g('platform-change', 'Platform Change', MEMORY, [WORKING_MEMORY, ATTENTION], 'Trains keep moving platforms. Remember only the latest one.', 1100),
        // Math
        g('number-rush', 'Number Rush', MATH, [SPEED, PROBLEM_SOLVING], 'Solve falling sums before they hit the ground.', 700),
        g('make-24', 'Make 24', MATH, [PROBLEM_SOLVING, FLEXIBILITY], 'Combine four numbers with + − × ÷ to make 24.', 700),
        g('target-number', 'Target Number', MATH, [PROBLEM_SOLVING], 'Reach the target using six number tiles.', 350),
        g('true-false-blitz', 'True or False Blitz', MATH, [SPEED], 'Is the sum right? Swipe as fast as you can.', 900),
        g('sequence-sleuth', 'Sequence Sleuth', MATH, [PROBLEM_SOLVING], 'Crack the pattern and find the next number.', 1000),
        g('estimate-it', 'Estimate It', MATH, [PROBLEM_SOLVING, SPEED], 'Close enough wins. Sharpen your number sense.', 800),
        g('fraction-line', 'Fraction Line', MATH, [PROBLEM_SOLVING], 'Drop fractions and decimals on the number line.', 900),
        g('exact-change', 'Exact Change', MATH, [PROBLEM_SOLVING, SPEED], 'Run the tea stall and hand back the right change.', 1300),
        // Language
        g('proverb-puzzle', 'Proverb Puzzle', LANGUAGE, [VERBAL], 'Finish the proverb and learn what it means.', 1300),
        g('fill-the-blank', 'Fill the Blank', LANGUAGE, [VERBAL], 'Pick the word that fits. Grammar, sorted.', 1300),
        g('word-forge', 'Word Forge', LANGUAGE, [VERBAL, FLEXIBILITY], 'Forge as many words as you can from the letters.', 500),
        g('mini-crossword', 'Mini Crossword', LANGUAGE, [VERBAL, PROBLEM_SOLVING], 'A bite-sized crossword. Fill the grid.', 500),
        g('hangman', 'Hangman', LANGUAGE, [VERBAL], 'Guess the word before the samosa is fried.', 900),
        g('synonym-snap', 'Synonym Snap', LANGUAGE, [VERBAL, SPEED], 'Snap the word that means the same.', 900),
        g('odd-coach-out', 'Odd Coach Out', LANGUAGE, [VERBAL, FLEXIBILITY], 'Three words belong together. Uncouple the one that does not.', 1500),
        // Executive
        g('dual-n-back', 'Dual N-Back', EXECUTIVE, [WORKING_MEMORY, ATTENTION], 'Match positions and letters from N steps back.', 1000),
        g('tower-tadka', 'Tower Tadka', EXECUTIVE, [PROBLEM_SOLVING], 'Restack the plates in the fewest moves. Plan first!', 1600),
        g('rule-flip', 'Rule Flip', EXECUTIVE, [FLEXIBILITY, ATTENTION], 'Sort by shape, colour or count, but the rule keeps flipping.', 900),
        g('trail-switch', 'Trail Switch', EXECUTIVE, [FLEXIBILITY, SPEED], 'Connect 1-A-2-B-3-C… as fast as you can.', 1000),
        g('symbol-swap', 'Symbol Swap', EXECUTIVE, [SPEED], 'Decode symbols to digits against the clock.', 1000),
        g('shunting-yard', 'Shunting Yard', EXECUTIVE, [PROBLEM_SOLVING], 'Use two sidings to send the coaches out in order.', 1200),
        // Mind Kitchen (CBT-style wellbeing; always free)
        g('thinking-traps', 'Spot the Thinking Trap', MIND, [VERBAL, FLEXIBILITY], 'Name the unhelpful thinking pattern, then reframe it.', 1500),
        u('thought-record', 'Thought Record', 'Untangle a stressful thought, one step at a time.'),
        u('box-breathing', 'Box Breathing', 'A few slow breaths to reset your bheja.'),
        u('grounding-54321', '5-4-3-2-1 Grounding', 'Come back to the present through your senses.'),
        u('focus-sprint', 'Focus Sprint', 'A gentle focus timer that is kind to wandering minds.'),
        // Brain Exercises (hand-coordination drills done off-screen; guided, unscored, always free)
        m('finger-taps', 'Finger Tap Switch', 'Tap each fingertip to your thumb, with your hands going opposite ways.'),
        m('fist-point', 'Fist and Point', 'One hand makes a fist, the other points. Swap on the beat.'),
        m('thumb-point', 'Thumb and Point', 'Thumbs up on one hand, point at it with the other. Swap.'),
        m('index-pinky', 'Index and Pinky', 'Index finger up on one hand, pinky up on the other. Swap.'),
        m('nose-ear', 'Nose and Ear', 'Hold your nose and the opposite ear, clap, then switch hands.'),
    ].asImmutable()

    /** Shown with a "New" tag. Update this when the next batch lands. */
    static final Set<String> NEW_IDS = ['ticket-checker', 'platform-change', 'exact-change', 'odd-coach-out', 'shunting-yard'] as Set<String>

    static boolean isNew(String id) { id in NEW_IDS }

    private final Map<String, GameDef> byId = games.collectEntries { [it.id, it] }

    GameDef find(String id) { byId[id] }

    List<GameDef> inCategory(Category c) { games.findAll { it.category == c } }

    private static GameDef g(String id, String name, Category c, List<Skill> skills, String desc, int scale) {
        new GameDef(id: id, name: name, category: c, skills: skills, description: desc, scoreScale: scale, unscored: false)
    }

    private static GameDef u(String id, String name, String desc) {
        new GameDef(id: id, name: name, category: MIND, skills: [], description: desc, scoreScale: 1, unscored: true)
    }

    private static GameDef m(String id, String name, String desc) {
        new GameDef(id: id, name: name, category: MOVE, skills: [], description: desc, scoreScale: 1, unscored: true)
    }
}
