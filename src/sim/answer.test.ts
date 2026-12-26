// Answering: a light or a heavy just before their blade lands is a parry; and the biggest ultimate cannot be guarded once it has begun.
import { describe, expect, it } from 'vitest';
import { createGame, step } from './game';
import { ATK, DOWN, LEFT, SPC, SUP } from './input';

const ALL = ['lofi', 'fud', 'blub', 'sudeng', 'walrus', 'tryhard', 'blast', 'bear'];
/** How many different moments of the answer are a parry. */
function parried(who: string, foe: number, mine: number) {
  let n = 0;
  for (let late = 1; late <= 24; late++) {
    const g = createGame(who, 'lofi', 7, true); g.phase = 'fight'; g.f[0].x = -400; g.f[1].x = 400; let first = '';
    for (let i = 0; i < 50 && !first; i++) { step(g, [i >= 10 + late && i < 13 + late ? mine : 0, i >= 10 && i < 13 ? foe : 0]); first = g.events.filter((e) => ['parry', 'hit', 'clash', 'counter'].includes(e.type)).map((e) => e.type + e.who)[0] ?? ''; }
    if (first === 'parry0') n++;
  }
  return n;
}
/** The biggest ultimate against somebody who guards from this frame on. It starts at 20. */
function ultimate(who: string, from: number) {
  const g = createGame(who, 'lofi', 7, true); g.phase = 'fight'; g.f[0].x = -400; g.f[1].x = 400; g.f[0].meter = 3000; let hit = 0, block = 0;
  for (let i = 0; i < 260; i++) { g.f[1].hp = 1000; step(g, [i >= 20 && i < 24 ? SUP | DOWN : 0, i >= from ? LEFT * 2 : 0]); for (const e of g.events) if (e.who === 0) { if (e.type === 'hit') hit++; if (e.type === 'block') block++; } }
  return { hit, block };
}
describe('answers', () => {
  for (const who of ALL) {
    it(`${who} parries with a light and with a heavy`, () => { for (const foe of [ATK, SPC]) for (const mine of [ATK, SPC]) expect(parried(who, foe, mine), `${foe} ${mine}`).toBeGreaterThanOrEqual(4); });
    it(`${who}: the biggest ultimate`, () => {
      const late = ultimate(who, 21); expect(late.block, 'guard after it began').toBe(0); expect(late.hit).toBeGreaterThan(2);
      const early = ultimate(who, 5); expect(early.hit, 'already on guard').toBe(0); expect(early.block).toBeGreaterThan(0);
    });
  }
  it('a super that is hit in the middle says so, once', () => {
    const g = createGame('lofi', 'fud', 7, true); g.phase = 'fight'; g.f[0].x = -400; g.f[1].x = 400; g.f[1].state = 'attack'; g.f[1].move = 'L6'; g.f[1].frame = 45; let n = 0;
    for (let i = 0; i < 40; i++) { step(g, [i < 3 ? ATK : 0, 0]); n += g.events.filter((e) => e.type === 'broke' && e.who === 0 && e.move === 'L6').length; }
    expect(n).toBe(1);
  });
  it('holding away is what guards here', () => expect(LEFT * 2).toBe(8));
});
