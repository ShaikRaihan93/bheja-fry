// Thinking traps (CBT "cognitive distortions") in plain words, plus original everyday scenarios.
// Used by games/thinking-traps.js (and the trap list by games/thought-record.js).
// Scenario: { s: situation, t: inner thought, trap: trap id, d: difficulty 1-3, r: kinder reframe }

export const TRAPS = [
  { id: 'all-or-nothing', name: 'All-or-nothing', explain: 'Seeing things as total success or total failure, with nothing in between.' },
  { id: 'overgeneralising', name: 'Overgeneralising', explain: 'Taking one event and deciding it always (or never) happens.' },
  { id: 'mental-filter', name: 'Mental filter', explain: 'Zooming in on one bad detail and ignoring everything else.' },
  { id: 'discounting-positive', name: 'Discounting the positive', explain: 'Brushing off good things as luck, or as "not counting".' },
  { id: 'mind-reading', name: 'Mind reading', explain: 'Assuming you know what others think, without checking.' },
  { id: 'fortune-telling', name: 'Fortune telling', explain: 'Predicting things will go badly, as if it is already decided.' },
  { id: 'catastrophising', name: 'Catastrophising', explain: 'Jumping to the worst possible outcome and treating it as likely.' },
  { id: 'emotional-reasoning', name: 'Emotional reasoning', explain: 'Believing something is true because you feel it strongly.' },
  { id: 'should-statements', name: 'Should statements', explain: 'Rigid rules about how you or others "should" or "must" be.' },
  { id: 'labelling', name: 'Labelling', explain: 'Stamping a harsh label on yourself or others from one action.' },
  { id: 'personalisation', name: 'Personalisation', explain: 'Blaming yourself for things that are not (fully) in your control.' },
  { id: 'blaming', name: 'Blaming', explain: 'Putting all the responsibility on someone else, which leaves you stuck.' },
];

/** Traps that are easy to mix up with each other: used for harder distractors. */
export const CONFUSABLE = {
  'all-or-nothing': ['labelling', 'should-statements', 'catastrophising'],
  'overgeneralising': ['labelling', 'mental-filter', 'all-or-nothing'],
  'mental-filter': ['discounting-positive', 'overgeneralising', 'all-or-nothing'],
  'discounting-positive': ['mental-filter', 'labelling', 'all-or-nothing'],
  'mind-reading': ['fortune-telling', 'personalisation', 'emotional-reasoning'],
  'fortune-telling': ['catastrophising', 'mind-reading', 'overgeneralising'],
  'catastrophising': ['fortune-telling', 'all-or-nothing', 'emotional-reasoning'],
  'emotional-reasoning': ['mind-reading', 'fortune-telling', 'labelling'],
  'should-statements': ['labelling', 'all-or-nothing', 'blaming'],
  'labelling': ['overgeneralising', 'all-or-nothing', 'should-statements'],
  'personalisation': ['blaming', 'mind-reading', 'labelling'],
  'blaming': ['personalisation', 'should-statements', 'labelling'],
};

export const SCENARIOS = [
  // ---- all-or-nothing ----
  { trap: 'all-or-nothing', d: 1, s: 'You scored 92 out of 100 in a maths board practice test.', t: 'I didn’t get 100. I’ve basically failed.', r: '92 is a strong score. The few lost marks show what to revise, not that I failed.' },
  { trap: 'all-or-nothing', d: 1, s: 'You ate two samosas at a colleague’s farewell, in your healthy-eating week.', t: 'Diet ruined. The whole week is a waste now.', r: 'Two samosas are one snack, not the whole week. My next meal is a fresh start.' },
  { trap: 'all-or-nothing', d: 1, s: 'Your gully cricket team won, but you got out for a duck.', t: 'If I didn’t score, I contributed nothing at all.', r: 'One innings is one part of a match. I fielded, cheered and can enjoy the win, then practise batting.' },
  { trap: 'all-or-nothing', d: 2, s: 'Your presentation went well, but you stumbled on one slide.', t: 'If it isn’t perfect, it’s a flop.', r: 'Most of it went well. A stumble is normal, and most people barely notice it.' },
  { trap: 'all-or-nothing', d: 2, s: 'You missed one morning walk after a 20-day streak.', t: 'Either I walk every single day or there’s no point.', r: 'Twenty walks still happened and still helped. Missing one day just means I walk tomorrow.' },
  { trap: 'all-or-nothing', d: 3, s: 'A friend helps you shift flats but turns up two hours late.', t: 'Either a friend is always there for you, or they’re not a real friend.', r: 'Friends can be late and still care. He gave up his Sunday to help me.' },
  { trap: 'all-or-nothing', d: 3, s: 'You got a “meets expectations” rating in your appraisal.', t: 'Anything less than “outstanding” means I’m doing badly.', r: '“Meets expectations” means I’m doing the job well. There is room to grow without it being bad.' },

  // ---- overgeneralising ----
  { trap: 'overgeneralising', d: 1, s: 'An auto driver refuses your ride to the station.', t: 'Nobody ever agrees to take me anywhere.', r: 'One driver said no. Plenty of rides have worked before, and another auto may come in a minute.' },
  { trap: 'overgeneralising', d: 1, s: 'You burnt the rice while cooking for guests.', t: 'I always mess up everything in the kitchen.', r: 'I burnt the rice this once. I’ve cooked many meals that turned out fine.' },
  { trap: 'overgeneralising', d: 1, s: 'You weren’t picked for the office cricket team this season.', t: 'I never get chosen for anything.', r: 'I wasn’t picked this time. I’ve been chosen for other things, and there’s next season.' },
  { trap: 'overgeneralising', d: 2, s: 'A friend cancels your movie plan at the last minute.', t: 'People always let me down.', r: 'One plan fell through. Many people have shown up for me, including this friend before.' },
  { trap: 'overgeneralising', d: 2, s: 'You got stuck in traffic and reached an interview late.', t: 'Every important day of my life goes wrong.', r: 'Today’s traffic was bad luck. Many important days have gone just fine.' },
  { trap: 'overgeneralising', d: 3, s: 'A second investor turns down your startup pitch.', t: 'This is how it goes for me: rejection after rejection, every time.', r: 'Two no’s are part of the process. Most founders hear many before a yes.' },
  { trap: 'overgeneralising', d: 3, s: 'Your younger cousin ignores your message in the family WhatsApp group.', t: 'The youngsters in this family never respect me.', r: 'One cousin didn’t reply to one message. Others do talk to me, and he may just be busy.' },

  // ---- mental filter ----
  { trap: 'mental-filter', d: 1, s: 'Your manager praises your report but points out one typo.', t: 'All I can think about is that typo. The report was bad.', r: 'The feedback was mostly praise. One typo is a tiny fix in a good report.' },
  { trap: 'mental-filter', d: 1, s: 'Your birthday party was fun, but one guest left early.', t: 'The whole evening was spoiled because she left.', r: 'Most people stayed, laughed and ate cake. One early exit doesn’t erase the fun.' },
  { trap: 'mental-filter', d: 1, s: 'Your photo gets 40 likes and one teasing comment.', t: 'That one comment is all that matters.', r: 'Forty people liked it. One comment is a small slice of the reactions.' },
  { trap: 'mental-filter', d: 2, s: 'Your Goa trip had great beaches and food, but it rained on the last day.', t: 'Honestly, the trip was a washout.', r: 'Four days were lovely. The rainy day is part of the story, not the whole story.' },
  { trap: 'mental-filter', d: 2, s: 'Your exam went smoothly except for one question you couldn’t solve.', t: 'I keep replaying that one question. The paper went terribly.', r: 'I answered most questions with confidence. One tough question is normal in any paper.' },
  { trap: 'mental-filter', d: 3, s: 'At a family wedding everyone loved your dance, but one uncle said your kurta was too bright.', t: 'I just looked silly the whole night.', r: 'People cheered my dance. One comment about colour is just one uncle’s taste.' },
  { trap: 'mental-filter', d: 3, s: 'First week at a new job: a helpful team and good lunches, but you got lost finding a meeting room twice.', t: 'This week was nothing but embarrassment.', r: 'The team was kind and I learned a lot. Getting lost in a new office happens to everyone.' },

  // ---- discounting the positive ----
  { trap: 'discounting-positive', d: 1, s: 'Your teacher says your essay was the best in the class.', t: 'She’s just being nice. It doesn’t count.', r: 'Teachers don’t call something the best for no reason. I can accept that I wrote well.' },
  { trap: 'discounting-positive', d: 1, s: 'You took three wickets in the society cricket match.', t: 'Their batsmen were just bad. Anyone could have done it.', r: 'I bowled well, and that deserves credit, even if the batting was weak.' },
  { trap: 'discounting-positive', d: 1, s: 'A colleague thanks you for helping fix her spreadsheet.', t: 'That was nothing. It doesn’t really count as help.', r: 'It helped her, and that matters. Small help is still real help.' },
  { trap: 'discounting-positive', d: 2, s: 'You cleared the bank exam prelims.', t: 'Prelims are easy. It doesn’t prove anything.', r: 'Lakhs of people sit for it. Clearing it took real preparation, and it’s a step forward.' },
  { trap: 'discounting-positive', d: 2, s: 'Friends say they love the biryani you made.', t: 'They’re only saying that because they were hungry.', r: 'They came back for second helpings. I can let myself enjoy the compliment.' },
  { trap: 'discounting-positive', d: 3, s: 'You get a promotion after two years of hard work.', t: 'They probably had nobody else to give it to.', r: 'Promotions are decided on work. Two years of effort is a real reason, and I can own it.' },
  { trap: 'discounting-positive', d: 3, s: 'Your gym trainer says your stamina has improved a lot.', t: 'Only because I started so low. It’s not real progress.', r: 'Progress from any starting point is progress. Improving from a low start still counts.' },

  // ---- mind reading ----
  { trap: 'mind-reading', d: 1, s: 'Your boss hasn’t replied to your email all day.', t: 'She must be angry with me.', r: 'She may be busy or in meetings. I don’t know her reason yet, and I can check tomorrow.' },
  { trap: 'mind-reading', d: 1, s: 'A classmate yawns during your seminar talk.', t: 'He thinks I’m boring.', r: 'He might be tired or up late studying. A yawn is not a review of my talk.' },
  { trap: 'mind-reading', d: 1, s: 'Your neighbour doesn’t smile at you in the lift.', t: 'She doesn’t like me.', r: 'She might be distracted or worried about her day. I can’t know what she’s thinking.' },
  { trap: 'mind-reading', d: 2, s: 'Your friends go quiet when you join their table in the canteen.', t: 'They were talking about me.', r: 'Conversations pause when someone arrives. I could just ask what they were chatting about.' },
  { trap: 'mind-reading', d: 2, s: 'Your father-in-law is silent after you share your new job plan.', t: 'He thinks it’s a stupid idea.', r: 'Silence could mean he’s thinking it over. I can ask him instead of guessing.' },
  { trap: 'mind-reading', d: 3, s: 'The interview panel takes lots of notes while you answer.', t: 'They’re writing down everything I got wrong.', r: 'Panels take notes on everyone, good points included. I don’t know what they wrote.' },
  { trap: 'mind-reading', d: 3, s: 'A senior reads your long Slack message and replies only “ok”.', t: 'She’s clearly irritated with me.', r: 'Short replies are common when people are busy. “Ok” might simply mean ok.' },

  // ---- fortune telling ----
  { trap: 'fortune-telling', d: 1, s: 'You have your driving test next week.', t: 'I’m going to fail it. I just know.', r: 'I can’t know the result yet. Practising this week gives me a real chance.' },
  { trap: 'fortune-telling', d: 1, s: 'You’re going to a party where you only know the host.', t: 'I’ll stand alone all night and nobody will talk to me.', r: 'I don’t know how it will go. I can start with the host and see who I meet.' },
  { trap: 'fortune-telling', d: 1, s: 'You’ve applied to five colleges.', t: 'None of them will accept me.', r: 'The results aren’t out. I applied because I have a fair chance at these colleges.' },
  { trap: 'fortune-telling', d: 2, s: 'You want to start learning the guitar at 35.', t: 'I’ll never be any good, so why start?', r: 'Plenty of people learn later in life. I can’t know how far I’ll get until I try for a few months.' },
  { trap: 'fortune-telling', d: 2, s: 'India needs 40 off the last 3 overs, and you’re watching with friends.', t: 'We’re definitely going to lose. It’s over.', r: 'It’s a tough chase, not a finished one. Matches turn in an over, so I can enjoy the tension.' },
  { trap: 'fortune-telling', d: 3, s: 'You plan to ask your manager for a day off for your sister’s engagement.', t: 'He’ll say no, so there’s no point asking.', r: 'I’m deciding his answer for him. Asking politely gives me a real chance at a yes.' },
  { trap: 'fortune-telling', d: 3, s: 'You started a new fitness plan this Monday.', t: 'I’ll give up within a week. That’s how this will go.', r: 'The future isn’t written. I can plan small, easy steps for this week and see.' },

  // ---- catastrophising ----
  { trap: 'catastrophising', d: 1, s: 'You notice a small scratch on your new phone.', t: 'It’ll crack, then die, and I’ll lose everything on it.', r: 'It’s a small scratch. Phones survive scratches; most likely it will keep working fine.' },
  { trap: 'catastrophising', d: 1, s: 'You made an error in a client invoice and your manager noticed.', t: 'I’ll be fired, never find another job, and my family will suffer.', r: 'Errors get corrected all the time. The likely outcome is a fix and a reminder, not disaster.' },
  { trap: 'catastrophising', d: 1, s: 'Your child has a mild fever two days before an exam.', t: 'He’ll miss it, fail the year, and his whole future will be ruined.', r: 'A mild fever usually passes in a day or two. Even if he misses one exam, there are ways to handle it.' },
  { trap: 'catastrophising', d: 2, s: 'You forgot your best friend’s birthday until the evening.', t: 'This is going to end our friendship.', r: 'I can call her now and say sorry. Years of friendship don’t end over one late wish.' },
  { trap: 'catastrophising', d: 2, s: 'Your flight to a family wedding is delayed by an hour.', t: 'I’ll miss everything, everyone will be furious, it’ll be a nightmare.', r: 'An hour’s delay is annoying but manageable. I can message the family and still make it.' },
  { trap: 'catastrophising', d: 3, s: 'You have a headache after a long day of screen time.', t: 'What if it’s something terrible? What if it’s serious?', r: 'Long screen days often cause headaches. Rest, water and a break are the likely fix; I can see a doctor if it continues.' },
  { trap: 'catastrophising', d: 3, s: 'The power goes off while your laptop has an unsaved assignment.', t: 'Everything is gone. I’ll get zero and have to repeat the semester.', r: 'I may have lost some work, but autosave might have caught it, and I can redo parts or ask for more time.' },

  // ---- emotional reasoning ----
  { trap: 'emotional-reasoning', d: 1, s: 'You feel nervous before your first day at a new office.', t: 'I feel so anxious, so this job must be a bad choice.', r: 'Nerves are normal before anything new. Feeling anxious doesn’t mean the choice was wrong.' },
  { trap: 'emotional-reasoning', d: 1, s: 'You feel guilty for taking a Sunday off from studying.', t: 'I feel guilty, so I must be doing something wrong.', r: 'Rest helps learning. Guilt is a feeling, not proof that resting is wrong.' },
  { trap: 'emotional-reasoning', d: 1, s: 'You feel silly after asking a question in class.', t: 'I feel stupid, so I must be stupid.', r: 'Feeling awkward doesn’t measure intelligence. Asking questions is how people learn.' },
  { trap: 'emotional-reasoning', d: 2, s: 'You slept badly and feel low about how you look.', t: 'I feel ugly today, so I must look terrible.', r: 'Tiredness changes how I feel, not who I am. These feelings shift with a good night’s sleep.' },
  { trap: 'emotional-reasoning', d: 2, s: 'Your flat is messy before Diwali and you feel overwhelmed.', t: 'I feel overwhelmed, so this must be impossible to sort out.', r: 'Overwhelm makes tasks look bigger. Fifteen minutes on one corner is very doable.' },
  { trap: 'emotional-reasoning', d: 3, s: 'Your partner is late coming home and you feel uneasy.', t: 'I have such a bad feeling. Something must be wrong.', r: 'Unease is a feeling, not a fact. Traffic is the most likely reason, and I can send a message.' },
  { trap: 'emotional-reasoning', d: 3, s: 'You feel like a fraud while leading your first team meeting.', t: 'I feel like I don’t belong here, so I probably don’t.', r: 'Many new leads feel this way. I was chosen for reasons, and the feeling fades with practice.' },

  // ---- should statements ----
  { trap: 'should-statements', d: 1, s: 'You still feel sad a month after a close friend moved to another city.', t: 'I shouldn’t feel this way. I should be over it by now.', r: 'Missing a friend is natural. Feelings take their own time, and that’s okay.' },
  { trap: 'should-statements', d: 1, s: 'A colleague takes a long lunch break.', t: 'He should never take more than 30 minutes. It’s so wrong.', r: 'I’d like people to be on time, but others have their reasons. It needn’t spoil my afternoon.' },
  { trap: 'should-statements', d: 1, s: 'You took a nap on a weekday afternoon.', t: 'I should be productive every single minute.', r: 'Rest is part of being productive. I’m allowed to recharge.' },
  { trap: 'should-statements', d: 2, s: 'Your exam result is good, but your cousin’s is better.', t: 'I must always be the top scorer in the family.', r: 'I wanted to do well, and I did. Life isn’t a ranking with my cousins.' },
  { trap: 'should-statements', d: 2, s: 'Your son wants to study music instead of engineering.', t: 'Children must do exactly what their parents say.', r: 'I can share my view and still listen to his. He has his own interests and path.' },
  { trap: 'should-statements', d: 3, s: 'Another driver cuts into your lane at a signal.', t: 'People must drive properly! They have no right to be so careless.', r: 'I wish everyone drove well, but they won’t always. I can stay safe and let it go.' },
  { trap: 'should-statements', d: 3, s: 'You didn’t finish your to-do list today.', t: 'A responsible adult ought to finish everything they plan.', r: 'Most to-do lists are wish lists. I did several things today; the rest can move to tomorrow.' },

  // ---- labelling ----
  { trap: 'labelling', d: 1, s: 'You forgot to pay the electricity bill on time.', t: 'I’m such an idiot.', r: 'I forgot one bill. That’s a mistake, not who I am. I can set a reminder.' },
  { trap: 'labelling', d: 1, s: 'A teammate drops an easy catch in the final over.', t: 'He’s a total loser.', r: 'He dropped one catch under pressure. He’s a teammate having a bad moment.' },
  { trap: 'labelling', d: 1, s: 'You lost your temper with your little sister.', t: 'I’m a horrible person.', r: 'I snapped once, and I can apologise. Good people lose their temper sometimes.' },
  { trap: 'labelling', d: 2, s: 'You took a wrong turn following Maps in a new area.', t: 'I’m hopeless. A complete failure.', r: 'I took a wrong turn in a new place. That happens to almost everyone.' },
  { trap: 'labelling', d: 2, s: 'Your flatmate leaves dirty dishes in the sink again.', t: 'He’s a lazy slob.', r: 'He leaves dishes, which annoys me. I can talk about the dishes, not about who he is.' },
  { trap: 'labelling', d: 3, s: 'You can’t answer an interviewer’s technical question.', t: 'I’m just a fraud. Not a real engineer.', r: 'I didn’t know one answer. Every engineer has gaps, and I can learn this topic.' },
  { trap: 'labelling', d: 3, s: 'Your friend hasn’t returned your book for months.', t: 'She’s so selfish and irresponsible.', r: 'She forgot about a book. That’s one habit, and I can simply remind her.' },

  // ---- personalisation ----
  { trap: 'personalisation', d: 1, s: 'Your friend seems in a bad mood at lunch.', t: 'It must be something I did.', r: 'Lots of things affect mood: work, sleep, family. I can ask if she’s okay.' },
  { trap: 'personalisation', d: 1, s: 'Your team of four loses the college quiz.', t: 'We lost because of me.', r: 'A team wins and loses together. I was one of four people answering.' },
  { trap: 'personalisation', d: 1, s: 'Your parents argue at the dinner table.', t: 'It’s my fault they’re fighting.', r: 'Their disagreement is between them. I’m not responsible for their argument.' },
  { trap: 'personalisation', d: 2, s: 'It rains on the day of the picnic you organised.', t: 'I ruined everyone’s day.', r: 'I don’t control the weather. I planned it well; the rain wasn’t my doing.' },
  { trap: 'personalisation', d: 2, s: 'Your company announces layoffs in another department.', t: 'This is happening because my project didn’t do well.', r: 'Layoffs come from big business decisions. One project didn’t cause them.' },
  { trap: 'personalisation', d: 3, s: 'Your child gets a low mark in science.', t: 'If only I’d sat with him more, this wouldn’t have happened. It’s all on me.', r: 'I can support him, but his mark depends on many things. We can look at it together.' },
  { trap: 'personalisation', d: 3, s: 'The office printer jams right after you use it.', t: 'I must have done something to break it.', r: 'Printers jam all the time. It probably just needed attention, and I can report it.' },

  // ---- blaming ----
  { trap: 'blaming', d: 1, s: 'You slept through your alarm and were late for work.', t: 'It’s my flatmate’s fault for not waking me.', r: 'It would have been kind, but my alarm is my job. I can set two tomorrow.' },
  { trap: 'blaming', d: 1, s: 'You did badly in an exam you didn’t revise for.', t: 'The teacher set an unfair paper on purpose.', r: 'The paper may have been tough, and I also didn’t revise. Next time I’ll plan my study time.' },
  { trap: 'blaming', d: 1, s: 'Your team loses the weekend cricket match.', t: 'It’s all the umpire’s fault.', r: 'I didn’t like one call, but we also dropped catches. There’s plenty we can work on.' },
  { trap: 'blaming', d: 2, s: 'You overspent in a festive sale and are short of money this month.', t: 'These companies trick people. It’s their fault I’m broke.', r: 'Sales are designed to tempt, and I also chose to buy. A budget can help next time.' },
  { trap: 'blaming', d: 2, s: 'You and your brother argue about who will look after Dadi this weekend.', t: 'He’s the reason this family is always in a mess.', r: 'We both have a part in this. Talking calmly about a plan helps more than blame.' },
  { trap: 'blaming', d: 3, s: 'Your project deadline slips by a week.', t: 'If the client had been clearer, none of this would have happened. Nothing I could do.', r: 'Clearer instructions would have helped, and I can also ask more questions early next time.' },
  { trap: 'blaming', d: 3, s: 'You feel unhappy in your career.', t: 'My parents pushed me into this. My life is stuck because of them.', r: 'Their push shaped my start, but I can make choices now, even small ones, about what’s next.' },
];
