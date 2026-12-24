import { describe, expect, it } from 'vitest';
import { Lockstep } from './lockstep';
import { Note, Talk } from './talk';

/** A whole fight's worth of buttons over relays as bad as measured: slow, uneven, losing words, sometimes silent for seconds. */
function fight(o: { ms: number; lose: number; hole?: number; ahead?: number; secs: number }) {
  let r = 77, now = 1000; const rnd = () => (r = (r * 48271) % 2147483647) / 2147483647, air: { at: number; to: number; n: Note }[] = [];
  const quiet = () => !!o.hole && now % 20000 < o.hole, locks: Lockstep[] = [], played: number[][][] = [[], []], ends: string[] = [];
  const talks = [0, 1].map((i) => new Talk(i === 0, `me${i}`, now, (n, road) => { if (road === 'wire') return false; if (!quiet() && rnd() >= o.lose) air.push({ at: now + o.ms * (0.6 + rnd() * rnd() * 3), to: 1 - i, n: structuredClone(n) }); return true; }, { open: () => {}, data: (d) => locks[i]?.take(d), end: (e) => ends.push(e) }));
  const run = (ms: number, each?: () => void) => { for (const end = now + ms; now < end; now += 1000 / 60) { talks.forEach((t) => t.tick(now)); for (const a of air.splice(0)) if (a.at > now) air.push(a); else talks[a.to]!.got(a.n, 'relay', now); each?.(); } };
  run(20000); expect(talks.every((t) => t.opened)).toBe(true); const ahead = o.ahead ?? talks[0]!.delay;
  for (const i of [0, 1] as const) locks.push(new Lockstep(i, (p) => talks[i]!.send(p, now), ahead)); let still = 0, longest = 0;
  run(o.secs * 1000, () => { let moved = false; locks.forEach((k, i) => { if (k.needs) k.press(Math.floor(rnd() * 512)); const v = k.next(); if (v) { played[i]!.push(v); moved = true; } }); still = moved ? 0 : still + 1; longest = Math.max(longest, still); });
  const n = Math.min(played[0]!.length, played[1]!.length); expect(played[0]!.slice(0, n)).toEqual(played[1]!.slice(0, n)); expect(ends).toEqual([]);
  return { ahead, speed: n / (o.secs * 60), longest: longest / 60 };
}
describe('a bad line', () => {
  for (const o of [{ ms: 90, lose: 0.05 }, { ms: 300, lose: 0.3 }, { ms: 700, lose: 0.6 }, { ms: 700, lose: 0.6, hole: 4000 }]) it(`${JSON.stringify(o)}`, () => { const f = fight({ ...o, secs: 90 }); expect(f.speed).toBeGreaterThan(o.ms < 100 ? 0.8 : 0.1); });
});
