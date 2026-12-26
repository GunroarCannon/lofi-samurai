// What a beaten player reads: how to block, and where the openings are. Every line is a rule of the sim (game.ts), nothing is made up.
export interface Tip { title: string; /** As glyphs, see glyph in hud.ts. */ keys: string; text: string }

const BLOCK: Tip = { title: 'BLOCK', keys: 'b', text: 'Hold away from them. It stops every blow and costs you nothing.' };
const ANSWER: Tip = { title: 'HIT BACK', keys: 'ba', text: 'A blow you block makes them reel. That is your opening.' };
const MISS: Tip = { title: 'LET THEM MISS', keys: 'bxa', text: 'Step out of reach. While they recover, dash in and cut.' };
const PARRY: Tip = { title: 'PARRY', keys: 'a', text: 'When their weapon flashes, attack once. They stand open even longer than after a block.' };
const DUCK: Tip = { title: 'BLOCK LOW', keys: 'd', text: 'Ducking blocks too, but not what comes down from above. Hold away for that.' };

/** Blocks and parries of the fight just lost, and how many were lost before it in this visit: whoever hardly blocks hears about that first. */
export function tipFor(blocked: number, parried: number, before: number): Tip {
  const list = blocked < 3 ? [BLOCK, ANSWER, MISS] : parried < 1 ? [ANSWER, PARRY, MISS, DUCK] : [MISS, ANSWER, DUCK];
  return list[before % list.length]!;
}
