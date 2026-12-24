import { describe, expect, it } from 'vitest';
import { Parcel, Post } from './post';

/** Two posts over a road that loses, doubles and delays. */
function road(lose: number, seed = 1) {
  let r = seed; const rnd = () => (r = (r * 48271) % 2147483647) / 2147483647;
  const wires: { at: number; to: 0 | 1; p: Parcel }[] = [], got: unknown[][] = [[], []]; let now = 0;
  const ends = ([0, 1] as const).map((s) => new Post((p) => { for (let k = 0; k < 2; k++) if (rnd() > lose) wires.push({ at: now + 60 + rnd() * 200, to: (1 - s) as 0 | 1, p: JSON.parse(JSON.stringify(p)) }); }, (d) => got[s]!.push(d)));
  return { ends, got, run(ms: number, each?: (t: number) => void) { for (const end = now + ms; now < end; now += 16) { each?.(now); for (const e of ends) e.tick(now); for (const w of wires.splice(0).filter((w) => w.at > now || (ends[w.to]!.take(w.p), false))) wires.push(w); } } };
}
describe('the post', () => {
  for (const lose of [0, 0.3, 0.7]) it(`brings every letter once and in order when ${lose * 100}% of the parcels are lost`, () => {
    const w = road(lose, 7); let n = 0; w.run(3000, () => { w.ends[0]!.put(n); w.ends[1]!.put(-n); n++; }); w.run(6000);
    expect(w.got[1]).toEqual(Array.from({ length: n }, (_, i) => i)); expect(w.got[0]!.length).toBe(n);
  });
  it('ignores nonsense', () => { const got: unknown[] = [], p = new Post(() => {}, (d) => got.push(d)); for (const x of [null, 3, 'x', {}, { a: 0, q: 5, m: [1] }, { a: 99, q: -1, m: [1] }, { a: 1.5, q: 0, m: [1] }, { a: 0, q: 0, m: 'no' }]) p.take(x); expect(got).toEqual([]); });
  it('gives a sign of life when there is nothing to say', () => { let n = 0; const p = new Post(() => n++, () => {}); for (let t = 0; t < 5000; t += 16) p.tick(t); expect(n).toBeGreaterThanOrEqual(5); expect(n).toBeLessThan(8); });
});
