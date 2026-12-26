// The story: you are Lofi. Each chapter is a talk, a fight, and what is said after it. Plain data, so it is easy to rewrite.
// The words are the owner's own (story.txt): change them there first, then here, letter for letter.
import type { GameId } from './sim/games';
import { ROSTER } from './sim/moves';

/** Who says what. A line of `*` is something that happens instead of something that is said (CUES in view/main.ts). */
export type Line = [who: string, text: string];
export interface Chapter {
  /** Who is fought. Without one the chapter is only its small game. */
  foe?: string;
  /** Who stands there before the fight, when it is not yet the one who is fought. */ meets?: string;
  /** Which walk it opens on (scenes.ts), and where, when it is not at the rival's own place. */ open?: string; place?: string;
  /** How well the rival thinks, 0 to 10. It climbs from chapter to chapter; how hard they hit never changes. */
  level: number;
  /** Frost the rival starts with, in bars. */ bars?: number;
  /** Both are alight from the first moment, and nobody waits for a page with names on it. */ ablaze?: boolean;
  /** What the music makes of it: nobody can take this one seriously, or it is no joke at all. */ mood?: 'goofy' | 'doom';
  before: Line[]; after: Line[];
  /** Said instead of `before` when everybody has been alight since the first chapter (full aura). */ lit?: Line[];
  /** Nothing comes between the last word of this chapter and the next one: no walk, no black. */ straight?: boolean;
  /** The picture cuts to black and only this is there. */ card?: string;
  /** A small game on the way to the next chapter, and what happens when it is over. */ play?: GameId; falls?: boolean;
}

/** What happened, told over black shapes before the first chapter. */
export const LEGEND = [
  'Long ago, Try-Hard sealed Lofi in the ice and took his pillow.',
  'Try-Hard thought that was the end of him. Lofi thought it was bedtime.',
  'Then one day the ice cracked, and Lofi woke up from the longest nap ever taken.',
  'He picked up a sword and took the way of the samurai.',
  'He is not strong enough to beat Try-Hard. Not yet. So he will train on the way up.',
  'And the way up is full of guards, hired by Try-Hard, who trusts every one of them.',
] as const;

export const WHOLE_STORY: Chapter[] = [
  {
    foe: 'fud', level: 0,
    before: [
      ['fud', "You're up. It's been like a hundred years."],
      ['lofi', "Where's Try-Hard?"],
      ['fud', 'Busy. He pays me to watch you. By the hour.'],
      ['lofi', "My pillow's gone."],
      ['fud', "You missed a hundred years and that's what you're upset about?"],
      ['lofi', 'It was a good pillow.'],
      ['fud', "Sell me that old sword and I'll tell you who took it."],
      ['lofi', 'No.'],
      ['fud', "Then I'll take the sword and tell you nothing."],
    ],
    after: [
      ['fud', "Okay, okay. Try-Hard took it. He's up at the gate."],
      ['lofi', 'Is he still training?'],
      ['fud', "He never stopped. You're not ready for him, you know."],
      ['lofi', 'LOL'],
    ],
  },
  {
    foe: 'blub', level: 0.4, mood: 'goofy', card: 'Lofi told everybody.',
    before: [
      ['blub', 'Halt. You stand before a king.'],
      ['lofi', "You're a fish."],
      ['blub', "Well, I found a crown which means I'm king."],
      ['lofi', 'Bro, I only want to cross.'],
      ['blub', 'The toll is your life.'],
    ],
    after: [
      ['blub', 'You may cross.'],
      ['lofi', 'And the toll?'],
      ['blub', "Tell nobody about this and we're even."],
      ['lofi', 'Lol'],
    ],
  },
  // the night market: nobody to fight. They throw it, Lofi cuts it
  { level: 0, place: 'market', open: 'market', play: 'cut', mood: 'goofy', before: [], after: [] },
  {
    foe: 'sudeng', level: 0.9, card: 'He ran noisily.', play: 'ice', falls: true,
    before: [
      ['sudeng', 'The road is closed.'],
      ['lofi', 'Since when?'],
      ['sudeng', 'Since Try-Hard came through with a pillow. He said to stop whoever came after it.'],
      ['lofi', "It's my pillow."],
      ['sudeng', "Then it's you I have to stop."],
    ],
    after: [
      ['sudeng', 'Well...the road is open.'],
      ['lofi', 'Hmph, Which way did he go?'],
      ['sudeng', 'Through the bamboo, over the lake, up to the gate.'],
      ['sudeng', "I'm going to lie down now. Walk quietly."],
      ['lofi', 'LOL'],
    ],
  },
  {
    foe: 'walrus', level: 1.2,
    before: [
      ['lofi', 'What happened? I fell through the lake.'],
      ['walrus', "No kidding. That's why I put the ring here."],
      ['walrus', 'I remember every fight on this mountain.'],
      ['lofi', 'That sounds tiring.'],
      ['walrus', "You've had a few since you woke. I know which cut you start with."],
      ['lofi', 'Then you know I only want to go past.'],
      ['walrus', "Nobody goes past until they show me a cut I don't know."],
    ],
    after: [
      ['walrus', 'That one ...was new.'],
      ['lofi', 'I just button mashed.'],
      ['walrus', "I...can't forget anything. I even keep a copy of myself."],
      ['lofi', 'What for?'],
      ['walrus', "it's my job"],
      ['lofi', 'LOL'],
    ],
  },
  {
    foe: 'blast', level: 1.4,
    before: [
      ['blast', 'Freeze.'],
      ['lofi', 'I just did that.'],
      ['blast', "Try-Hard said you'd be armed."],
      ['lofi', 'I have a sword.'],
      ['blast', 'Just the sword? Now I feel bad.'],
      ['blast', "Okay, I'm over it."],
    ],
    after: [
      ['blast', 'I lost to a sword.'],
      ['lofi', "It's a good sword."],
      ['blast', 'Do swords... come in pink?'],
      ['lofi', 'LOL'],
    ],
  },
  // waits for his model: the chapter appears by itself as soon as there is a fighter called bear
  {
    foe: 'bear', level: 1.6, place: 'cave', card: 'Lofi forgot the request.',
    before: [
      ['bear', 'How long did you sleep?'],
      ['lofi', 'I lost count.'],
      ['bear', 'Well at least you got to sleep.'],
      ['lofi', "I'm just passing through."],
      ['bear', "That's what they all say, til I smash them to the floor."],
      ['bear', 'Try-Hard said if I stop you, nobody wakes me till spring.'],
    ],
    after: [
      ['bear', 'Can I ask for a favour?'],
      ['lofi', 'What?'],
      ['bear', 'Get me a good pillow.'],
      ['lofi', 'LOL'],
    ],
  },
  {
    foe: 'fomo', meets: 'fud', open: 'again', place: 'gate', level: 1.8, bars: 1, mood: 'goofy', play: 'draw', card: 'Fud was quickly transported to the hospital.',
    before: [
      ['lofi', 'You again'],
      ['fud', 'I...will not lose ...again...'],
      ['*', 'green'],
      ['fomo', 'ULTrAAa inStiNnNCCCCttt!!!'],
      ['lofi', 'Wrong color'],
    ],
    lit: [
      ['lofi', 'You again'],
      ['fud', 'I...will not lose ...again...'],
      ['*', 'green'],
      ['fomo', 'ULTrAAa inStiNnNCCCCttt!!!'],
      ['lofi', 'You were already glowing.'],
      ['fomo', 'NOT GREEN!!!'],
      ['lofi', 'Wrong color'],
    ],
    after: [
      ['*', 'calm'],
      ['fud', 'I almost had you.'],
      ['lofi', "You didn't."],
      ['fud', "He's right up there. Think you're ready?"],
      ['lofi', 'I am now. Thanks for the practice.'],
      ['fud', 'LOL..'],
    ],
  },
  {
    foe: 'tryhard', level: 2, straight: true,
    before: [
      ['tryhard', 'Ten thousand cuts a day. The whole time you slept.'],
      ['lofi', 'Why?'],
      ['tryhard', 'So you could never catch up. All that training on the way here? Pointless.'],
      ['lofi', 'I was asleep. You could have won any time.'],
      ['tryhard', "It wouldn't have counted."],
    ],
    after: [
      ['tryhard', 'Again.'],
      ['lofi', 'I thought it was pointless.'],
      ['tryhard', 'AGAIN.'],
    ],
  },
  {
    foe: 'harder', meets: 'tryhard', open: 'harder', level: 2.1, bars: 2, ablaze: true, mood: 'doom',
    before: [
      ['harder', "I've been holding back."],
      ['lofi', 'Me too.'],
      ['harder', "Then let's both stop."],
      ['*', 'both'],
    ],
    lit: [
      ['harder', 'You thought that was my full aura?'],
      ['lofi', 'You were on fire.'],
      ['harder', 'That was the pilot light.'],
      ['lofi', 'I was half asleep.'],
      ['*', 'both'],
    ],
    after: [
      ['harder', 'How? You just woke up.'],
      ['lofi', 'I slept well.'],
      ['harder', "What's that like?"],
      ['lofi', 'Keep the pillow. Find out.'],
      ['harder', 'Really?'],
      ['lofi', 'No.'],
      ['lofi', 'LOL'],
    ],
  },
];

/** What can be played today: a chapter whose rival is not in the game yet is left out. */
export const STORY = WHOLE_STORY.filter((c) => !c.foe || c.foe in ROSTER);
