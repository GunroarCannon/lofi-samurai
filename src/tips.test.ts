import { describe, expect, it } from 'vitest';
import { createGame, step } from './sim/game';
import { ATK, LEFT } from './sim/input';
import { tipFor } from './tips';

describe('what a beaten player reads', () => {
  it('starts with blocking for whoever hardly blocks, and goes on to the openings', () => {
    expect(tipFor(0, 0, 0).title).toBe('BLOCK'); expect(tipFor(0, 0, 1).title).toBe('HIT BACK');
    expect([0, 1, 2, 3].map((n) => tipFor(9, 0, n).title)).toContain('PARRY');
    expect([0, 1, 2, 3].map((n) => tipFor(9, 2, n).title)).not.toContain('PARRY');
  });
  it('tells the truth: a block costs nothing, and the one who swung is still reeling when the guard is free again', () => {
    const g = createGame('lofi', 'fud', 3); while (g.phase !== 'fight') step(g, [0, 0]);
    g.f[0].x = 0; g.f[1].x = 900; const hp = g.f[0].hp; let met = false;
    for (let i = 0; i < 60 && !met; i++) { step(g, [LEFT, i === 0 ? ATK : 0]); met = g.events.some((e) => e.type === 'block'); }
    expect(met).toBe(true); expect(g.f[0].hp).toBe(hp);
    for (let i = 0; i < 90 && g.f[0].state === 'block'; i++) step(g, [LEFT, 0]);
    expect(g.f[1].state).toBe('recoil'); expect(g.f[0].hp).toBe(hp);
  });
});
