// How much the computer uses the air: jumps, and hits on somebody who is already up there.
import { describe, expect, it } from 'vitest';
import { cpuInput, newBrain } from './cpu';
import { createGame, step } from './game';

/** Per minute of fighting, for the second fighter: jumps, launches, and hits landed on a body in the air. */
export function air(level: number, seeds = 30) {
  let jumps = 0, juggles = 0, frames = 0, best = 0;
  for (let s = 1; s <= seeds; s++) {
    const g = createGame('lofi', 'tryhard', s * 91), a = newBrain(3), b = newBrain(level);
    for (let i = 0; i < 60 * 60 * 5 && g.phase !== 'over'; i++) {
      const up = g.f[0].y > 0 && g.f[0].state === 'airHit';
      step(g, [cpuInput(g, 0, a), cpuInput(g, 1, b)]); if (g.phase === 'fight') frames++;
      for (const e of g.events) if (e.who === 1) { if (e.type === 'jump') jumps++; if (e.type === 'hit' && up) { juggles++; best = Math.max(best, g.f[1].combo); } }
    }
  }
  const min = frames / 3600; return { jumps: +(jumps / min).toFixed(1), juggles: +(juggles / min).toFixed(1), best };
}
describe('the computer in the air', { timeout: 30000 }, () => {
  it.each([1, 3, 6])('level %i jumps and juggles', (level) => { const r = air(level); expect(r.jumps).toBeGreaterThan(11); expect(r.juggles).toBeGreaterThan(3.5); });
});
