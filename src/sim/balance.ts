// The cast against itself, CPU against CPU. 80 bouts a fighter: with 40, luck alone could make anyone look unbeatable.
// Slow, so the fighters are shared out over three test files that run beside each other.
import { expect, it } from 'vitest';
import { cpuInput, newBrain } from './cpu';
import { createGame, step } from './game';
import type { CharId } from './moves';

const CAST: CharId[] = ['lofi', 'fud', 'blub', 'sudeng', 'walrus', 'tryhard', 'blast', 'bear'];
export const meets = (...who: CharId[]) => it.each(who)('%s meets everyone, on both sides, and is neither hopeless nor unbeatable', (me) => {
  const lost: Record<string, number> = {}; let won = 0, fought = 0;
  for (const foe of CAST) if (foe !== me) for (let s = 1; s <= 8; s++) for (const side of [0, 1] as const) {
    const g = side ? createGame(foe, me, s * 57) : createGame(me, foe, s * 57), x = newBrain(6), y = newBrain(6);
    for (let i = 0; i < 60 * 60 * 8 && g.phase !== 'over'; i++) step(g, [cpuInput(g, 0, x), cpuInput(g, 1, y)]);
    expect(g.phase).toBe('over');
    fought++; if (g.wins[side] > g.wins[1 - side]!) won++; else lost[foe] = (lost[foe] ?? 0) + 1;
  }
  const rate = Math.round((100 * won) / fought), say = `${me} wins ${rate}%, lost to ${JSON.stringify(lost)}`;
  expect(rate, say).toBeGreaterThan(25); expect(rate, say).toBeLessThan(75);
}, 30000);
