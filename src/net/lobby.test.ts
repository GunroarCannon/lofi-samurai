import { describe, expect, it } from 'vitest';
import { Lobby, Over } from './lobby';

type Say = 'yes' | 'no' | 'nothing';
/** Some people on one page, over relays that lose some words. Each answers the question a while after it is asked. */
function crowd(n: number, o: { lose?: number; v?: (i: number) => number; seed?: number; say?: (i: number) => Say; think?: (i: number) => number } = {}) {
  let r = o.seed ?? 5, now = 1000; const rnd = () => (r = (r * 48271) % 2147483647) / 2147483647;
  const post: { at: number; w: unknown }[] = [], met = new Map<number, { host: boolean; code: string }>(), free = Array(n).fill(true) as boolean[], asked = Array.from({ length: n }, () => [] as boolean[]), over = Array.from({ length: n }, () => [] as Over[]), due = new Map<number, number>(), left = new Set<number>();
  const all = Array.from({ length: n }, (_, i) => new Lobby(`p${(i * 7 + 3) % 10}${i}xx`, o.v?.(i) ?? 1, now, (w) => { if (rnd() >= (o.lose ?? 0)) post.push({ at: now + 80 + rnd() * 200, w: structuredClone(w) }); }, {
    spar: (yes) => { asked[i]!.push(yes); if (!due.has(i)) due.set(i, now + (o.think?.(i) ?? 1500)); }, over: (w) => { over[i]!.push(w); due.delete(i); }, found: (host, code) => { met.set(i, { host, code }); },
  }, rnd));
  const run = (ms: number) => { for (const end = now + ms; now < end; now += 50) { all.forEach((l, i) => { if (left.has(i)) return; l.tick(now, free[i]!); const d = due.get(i), s = o.say?.(i) ?? 'yes'; if (d && now >= d && s !== 'nothing') { due.delete(i); l.answer(s === 'yes', now); } }); for (const p of post.splice(0)) if (p.at > now) post.push(p); else all.forEach((l, i) => { if (!left.has(i)) l.got(p.w, now); }); } };
  return { all, met, free, asked, over, left, run, get now() { return now; } };
}
describe('the lobby', () => {
  it('counts who is there', () => { const c = crowd(3); c.free.fill(false); c.run(4000); expect(c.all.map((l) => l.count(c.now))).toEqual([3, 3, 3]); });
  it('leaves you a moment before it asks', () => { const c = crowd(2); c.run(2900); expect(c.asked.flat()).toEqual([]); c.run(5000); expect(c.met.size).toBe(2); });
  it('nobody goes anywhere without a yes from both', () => {
    const c = crowd(2, { say: (i) => (i ? 'nothing' : 'yes') }); c.run(15000); expect(c.met.size).toBe(0);
    // the one who has not answered is told that the other wants to
    expect(c.asked[0]).toEqual([false]); expect(c.asked[1]).toEqual([false, true]);
    c.run(25000); expect(c.met.size).toBe(0); expect(c.over[0]!.length).toBe(1); expect(c.over[1]!.length).toBe(1);
  });
  it('a no is told, and not asked again at once', () => { const c = crowd(2, { say: (i) => (i ? 'no' : 'yes'), think: (i) => (i ? 3000 : 1000) }); c.run(50000); expect(c.met.size).toBe(0); expect(c.over[0]).toEqual(['no']); expect(c.over[1]).toEqual([]); expect(c.asked[0]!.length).toBe(1); });
  it('after a no there may be somebody else', () => { const c = crowd(3, { say: (i) => (i ? 'yes' : 'no') }); c.run(60000); expect([...c.met.keys()].sort()).toEqual([1, 2]); });
  it('somebody who vanishes takes the question along', () => { const c = crowd(2, { say: () => 'nothing' }); c.run(6000); expect(c.asked[0]!.length).toBe(1); c.left.add(1); c.run(9000); expect(c.over[0]).toEqual(['gone']); });
  for (const n of [2, 4, 9]) for (const seed of [5, 23, 71]) it(`${n} people pair off, one host each (${seed})`, () => {
    const c = crowd(n, { lose: 0.3, seed, think: (i) => 500 + i * 700 }); c.run(120000); const rooms = new Map<string, boolean[]>(); for (const m of c.met.values()) rooms.set(m.code, [...(rooms.get(m.code) ?? []), m.host]);
    expect(rooms.size).toBe(Math.floor(n / 2)); for (const h of rooms.values()) expect(h.sort()).toEqual([false, true]);
  });
  it('never puts two versions together', () => { const c = crowd(2, { v: (i) => i }); c.run(20000); expect(c.asked.flat()).toEqual([]); });
  it('nobody is asked on a hidden page', () => { const c = crowd(2); c.free[0] = false; c.run(20000); expect(c.asked.flat()).toEqual([]); c.free[0] = true; c.run(9000); expect(c.met.size).toBe(2); });
  it('ignores nonsense', () => { const c = crowd(1); c.run(4000); for (const w of [null, 4, {}, { k: 'ask', f: 'somebody', t: 'p30xx', c: 'no' }, { k: 'hold', f: 'somebody', t: 'p30xx', c: 'ABCDEFGHIJ', y: true }, { k: 'look', f: '<b>' }]) c.all[0]!.got(w, c.now); expect(c.met.size).toBe(0); expect(c.asked[0]).toEqual([]); expect(c.all[0]!.count(c.now)).toBe(1); });
});
