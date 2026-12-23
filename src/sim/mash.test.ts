// Hammering one button must not win. Slow, so it has a file of its own.
import { describe, expect, it } from 'vitest';
import { cpuInput, newBrain } from './cpu';
import { createGame, step } from './game';
import { ATK } from './input';

describe('mashing', { timeout: 30000 }, () => {
  it('hammering one button loses: more often than not to a middling opponent, soundly to a good one', () => {
    const lost = (level: number) => { let n = 0; for (let s = 1; s <= 30; s++) { const g = createGame('lofi', 'lofi', s * 31), b = newBrain(level); for (let i = 0; i < 60 * 60 * 8 && g.phase !== 'over'; i++) step(g, [i % 5 ? 0 : ATK, cpuInput(g, 1, b)]); if (g.wins[1] > g.wins[0]) n++; } return n / 30; };
    expect(lost(5)).toBeGreaterThan(0.5);
    expect(lost(8)).toBeGreaterThan(0.75);
  });
});
