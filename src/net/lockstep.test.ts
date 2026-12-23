// Two copies of a fight on a bad line, with the same buttons, have to stay the same fight.
import { describe, expect, it } from 'vitest';
import { cpuInput, newBrain } from '../sim/cpu';
import { createGame, step } from '../sim/game';
import { Lockstep, Packet, sum } from './lockstep';

function line(lag: number, frames: number, spoil = false) {
  let seed = 9; const rnd = (n: number) => { seed = (Math.imul(seed, 1103515245) + 12345) >>> 0; return (seed >>> 16) % n; };
  const wires: { at: number; p: Packet; to: 0 | 1 }[] = []; let now = 0;
  const games = [createGame('lofi', 'blub', 77), createGame('lofi', 'blub', 77)], brains = [newBrain(5), newBrain(5)];
  for (const g of games) g.qteFor = 2;
  // in order, as the channel delivers them
  const ends = ([0, 1] as const).map((s) => new Lockstep(s, (p) => { const last = wires.filter((w) => w.to !== s).at(-1)?.at ?? 0; wires.push({ at: Math.max(last, now + lag + rnd(lag + 1)), p, to: s ? 0 : 1 }); }));
  let stalls = 0;
  while (Math.min(...ends.map((e) => e.frame)) < frames && now < frames * 8) {
    now++;
    for (let i = 0; i < wires.length;) { const w = wires[i]!; if (w.at <= now) { ends[w.to]!.take(w.p); wires.splice(i, 1); } else i++; }
    ends.forEach((e, i) => { if (e.needs) e.press(cpuInput(structuredClone(games[i]!), i, brains[i]!)); const v = e.next(); if (!v) { stalls++; return; } step(games[i]!, v); if (spoil && i === 1 && e.frame === 300) games[1]!.f[0].hp--; e.check(games[i]!); });
  }
  return { games, ends, stalls, now };
}
describe('a fight over the network', () => {
  it('stays the same fight on a slow and uneven line', () => {
    for (const lag of [1, 4, 9]) { const { games, ends } = line(lag, 1500); expect(ends.map((e) => e.apart)).toEqual([false, false]); expect(ends[0]!.frame).toBeGreaterThanOrEqual(1500); const [a, b] = games; while (Math.abs(ends[0]!.frame - ends[1]!.frame) > 0) break; if (ends[0]!.frame === ends[1]!.frame) expect(sum(a!)).toBe(sum(b!)); }
  });
  it('does not wait when the line is quicker than the head start', () => { expect(line(1, 600).stalls).toBeLessThan(12); });
  it('notices when the two fights are no longer the same', () => { const { ends } = line(2, 900, true); expect(ends.some((e) => e.apart)).toBe(true); });
  it('ignores nonsense from the other side', () => { const e = new Lockstep(0, () => {}); for (const p of [null, 5, {}, { t: 'i', f: 4, v: 99999 }, { t: 'i', f: -3, v: 1 }, { t: 'i', f: 1e9, v: 1 }, { t: 'i', f: 4.5, v: 1 }, 'x']) expect(() => e.take(p)).not.toThrow(); for (let i = 0; i < 4; i++) { e.press(0); e.next(); } e.press(0); expect(e.next()).toBeNull(); });
});
