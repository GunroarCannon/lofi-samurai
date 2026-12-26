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
describe('somebody with ordinary eyes and thumbs', () => {
  /** He waits, sees them begin, and presses this many frames later. */
  const answer = (who: string, foe: number, after: number, before = 0) => {
    const g = createGame('lofi', who, 7, true); g.phase = 'fight'; g.wild = false; g.f[0].x = -400; g.f[1].x = 400; const hp = g.f[0].hp; let from = -1, turned = false;
    for (let i = 0; i < 110; i++) { step(g, [(from >= 0 && i >= from + after && i < from + after + 3) || (i >= 34 - before && i < 36 - before && before) ? ATK : 0, i >= 40 && i < 43 ? foe : 0]); if (from < 0 && g.events.some((e) => e.type === 'start' && e.who === 1)) from = i; if (g.events.some((e) => e.type === 'parry' && e.who === 0)) turned = true; }
    return { turned, whole: g.f[0].hp === hp };
  };
  for (const who of ALL.filter((c) => c !== 'blast' && c !== 'fud')) it(`parries the heavy of ${who} a quarter of a second after it begins, and loses nothing`, () => { for (const after of [13, 15, 17]) expect(answer(who, SPC, after), `${after}`).toEqual({ turned: true, whole: true }); });
  it('after being knocked down and getting up again, a late press still turns the next one', () => {
    const g = createGame('lofi', 'sudeng', 7, true); g.phase = 'fight'; g.wild = false; g.f[0].x = -400; g.f[1].x = 400; const seen: string[] = [];
    for (let i = 0; i < 700; i++) { if (i === 400) { g.f[0].x = -400; g.f[1].x = 400; } step(g, [i >= 425 && i < 428 ? ATK : 0, (i >= 10 && i < 13) || (i >= 402 && i < 405) ? SPC : 0]); seen.push(...g.events.filter((e) => ['hit', 'parry'].includes(e.type)).map((e) => e.type + e.who)); }
    expect(seen).toEqual(['hit1', 'hit1', 'parry0']);
  });
  it('not half a second after, and not by hammering', () => {
    expect(answer('lofi', SPC, 34).turned).toBe(false);
    const g = createGame('lofi', 'lofi', 7, true); g.phase = 'fight'; g.wild = false; g.f[0].x = -400; g.f[1].x = 400; g.f[0].cool = 0; let late = 0;
    for (let i = 0; i < 60; i++) { g.f[0].sinceA = 3; step(g, [0, i > 10 && i < 13 ? SPC : 0]); if (g.late) late++; } expect(late).toBe(0);
  });
});
