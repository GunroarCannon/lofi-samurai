import { describe, expect, it } from 'vitest';
import { Lobby } from './lobby';

/** Some people on one page, over relays that lose some words. */
function crowd(n: number, o: { lose?: number; v?: (i: number) => number; seed?: number } = {}) {
  let r = o.seed ?? 5, now = 1000; const rnd = () => (r = (r * 48271) % 2147483647) / 2147483647;
  const post: { at: number; w: unknown }[] = [], met = new Map<number, { host: boolean; code: string }>(), free = Array(n).fill(true) as boolean[];
  const all = Array.from({ length: n }, (_, i) => new Lobby(`p${(i * 7 + 3) % 10}${i}xx`, o.v?.(i) ?? 1, now, (w) => { if (rnd() >= (o.lose ?? 0)) post.push({ at: now + 80 + rnd() * 200, w: structuredClone(w) }); }, (host, code) => { met.set(i, { host, code }); }, rnd));
  const run = (ms: number) => { for (const end = now + ms; now < end; now += 50) { all.forEach((l, i) => l.tick(now, free[i]!)); for (const p of post.splice(0)) if (p.at > now) post.push(p); else for (const l of all) l.got(p.w, now); } };
  return { all, met, free, run, get now() { return now; } };
}
describe('the lobby', () => {
  it('counts who is there', () => { const c = crowd(3); c.free.fill(false); c.run(4000); expect(c.all.map((l) => l.count(c.now))).toEqual([3, 3, 3]); });
  it('leaves you a moment to choose something else first', () => { const c = crowd(2); c.run(2900); expect(c.met.size).toBe(0); c.run(4000); expect(c.met.size).toBe(2); });
  for (const n of [2, 4, 9]) for (const seed of [5, 23, 71]) it(`${n} people pair off, one host each (${seed})`, () => {
    const c = crowd(n, { lose: 0.2, seed }); c.run(60000); const rooms = new Map<string, boolean[]>(); for (const m of c.met.values()) rooms.set(m.code, [...(rooms.get(m.code) ?? []), m.host]);
    // a yes can get lost: that room has one in it, and they come back to look again
    const whole = [...rooms.values()].filter((h) => h.length === 2); expect(whole.length).toBeGreaterThanOrEqual(Math.floor(n / 2) - 1); for (const h of whole) expect(h.sort()).toEqual([false, true]); for (const h of rooms.values()) expect(h.length).toBeLessThanOrEqual(2);
    if (n === 2) expect(whole.length).toBe(1);
  });
  it('never puts two versions together', () => { const c = crowd(2, { v: (i) => i }); c.run(20000); expect(c.met.size).toBe(0); });
  it('nobody is taken from a hidden page', () => { const c = crowd(2); c.free[0] = false; c.run(20000); expect(c.met.size).toBe(0); c.free[0] = true; c.run(9000); expect(c.met.size).toBe(2); });
  it('ignores nonsense', () => { const c = crowd(1); c.run(4000); for (const w of [null, 4, {}, { k: 'ask', f: 'somebody', t: 'p30xx', c: 'no' }, { k: 'yes', f: 'somebody', t: 'p30xx', c: 'ABCDEFGHIJ' }, { k: 'look', f: '<b>' }]) c.all[0]!.got(w, c.now); expect(c.met.size).toBe(0); expect(c.all[0]!.count(c.now)).toBe(1); });
});
