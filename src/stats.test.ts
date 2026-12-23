import { describe, expect, it } from 'vitest';
import { clock, count, none, readStats, short } from './stats';
import { createGame, step } from './sim/game';
import { cpuInput, newBrain } from './sim/cpu';

describe('stats', () => {
  it('counts a real fight from one side only', () => {
    const g = createGame('lofi', 'blub'), s = none(), other = none(), a = newBrain(2), b = newBrain(2);
    for (let i = 0; i < 60 * 40; i++) { step(g, [cpuInput(g, 0, a), cpuInput(g, 1, b)]); count(s, g.events, 0); count(other, g.events, 1); }
    expect(s.strokes).toBeGreaterThan(5); expect(s.hits).toBeGreaterThan(0); expect(s.dealt).toBe(other.taken); expect(s.taken).toBe(other.dealt);
  });
  it('survives a broken save', () => {
    expect(readStats('{oops')).toEqual(none()); expect(readStats('null')).toEqual(none()); expect(readStats(null)).toEqual(none());
    expect(readStats('{"hits":4,"time":-3,"kos":"x"}')).toEqual({ ...none(), hits: 4 });
  });
  it('writes time and large numbers short', () => {
    expect([clock(45), clock(750), clock(12000)]).toEqual(['45s', '12m', '3h 20m']); expect([short(950), short(12400), short(3.1e6)]).toEqual(['950', '12.4K', '3.1M']);
  });
});
