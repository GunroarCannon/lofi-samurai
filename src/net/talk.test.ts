import { describe, expect, it } from 'vitest';
import { End, LOST, Note, Road, Talk } from './talk';

/** Two games and the two roads between them; time only passes in run(). */
function world(o: { wire?: number; lose?: number } = {}) {
  const w = { now: 1000, wire: o.wire ?? Infinity, relay: true, lose: o.lose ?? 0, asleep: [false, false] }; let r = 11; const rnd = () => (r = (r * 48271) % 2147483647) / 2147483647;
  const post: { at: number; to: number; n: Note; road: Road }[] = [], got: unknown[][] = [[], []], opened = [0, 0], ends: (End | null)[] = [null, null];
  const ends_ = [0, 1].map((i) => new Talk(i === 0, `id${i}`, w.now, (n, road) => {
    if (road === 'wire') { if (w.now < w.wire) return false; post.push({ at: w.now + 10, to: 1 - i, n: structuredClone(n), road }); return true; }
    if (w.relay && rnd() >= w.lose) post.push({ at: w.now + 80 + rnd() * 150, to: 1 - i, n: structuredClone(n), road }); return true;
  }, { open: () => { opened[i]!++; }, data: (d) => got[i]!.push(d), end: (e) => { ends[i] = e; } })) as [Talk, Talk];
  const run = (ms: number, each?: () => void) => { for (const end = w.now + ms; w.now < end; w.now += 12) { each?.(); ends_.forEach((t, i) => { if (!w.asleep[i]) t.tick(w.now); });
    // a sleeping page gets its post when it wakes
    for (const p of post.splice(0).sort((a, b) => a.at - b.at)) if (p.at > w.now || w.asleep[p.to]) post.push(p); else ends_[p.to]!.got(p.n, p.road, w.now); } };
  return { w, host: ends_[0], guest: ends_[1], got, opened, ends, run };
}
const count = (n: number) => Array.from({ length: n }, (_, i) => i);

describe('meeting', () => {
  it('goes over the wire at once when there is one', () => { const x = world({ wire: 0 }); x.run(1500); expect(x.opened).toEqual([1, 1]); expect(x.guest.road).toBe('direct'); expect(x.host.road).toBe('direct'); });
  it('goes over the relays when there never is a wire', () => { const x = world({ lose: 0.4 }); x.run(9000); expect(x.opened).toEqual([1, 1]); expect(x.host.road).toBe('relay'); });
  it('waits for a host who is still in another app', () => { const x = world(); x.w.asleep[0] = true; x.run(40000); expect(x.ends).toEqual([null, null]); x.w.asleep[0] = false; x.run(9000); expect(x.opened).toEqual([1, 1]); });
  it('says so when nobody is there', () => { const x = world(); x.w.relay = false; x.run(91000); expect(x.ends[1]).toBe('nobody'); expect(x.ends[0]).toBe(null); });
  it('a third one is told that the room is full', () => {
    const x = world({ wire: 0 }); x.run(1500); let told = ''; const third = new Talk(false, 'id3', x.w.now, (n) => { x.host.got(n, 'relay', x.w.now); return true; }, { open: () => {}, data: () => {}, end: (e) => { told = e; } });
    const say = (x.host as unknown as { say: (n: Note, r: Road) => boolean }); const was = say.say; say.say = (n, r) => { if (n.t === 'id3') { third.got(n, 'relay', x.w.now); return true; } return was(n, r); };
    third.tick(x.w.now + 700); expect(told).toBe('full'); expect(x.ends).toEqual([null, null]);
  });
});
describe('staying together', () => {
  const talk = (x: ReturnType<typeof world>, n: number, ms: number) => { let i = 0; x.run(ms, () => { if (i < n) { x.host.send(i, x.w.now); x.guest.send(i, x.w.now); i++; } }); };
  it('the wire breaks in the middle and nothing is lost', () => {
    const x = world({ wire: 0 }); x.run(1500); let i = 0;
    x.run(12000, () => { if (i === 200) x.w.wire = Infinity; if (i < 600) { x.host.send(i, x.w.now); x.guest.send(i, x.w.now); i++; } });
    expect(x.got[0]).toEqual(count(600)); expect(x.got[1]).toEqual(count(600)); expect(x.ends).toEqual([null, null]); expect(x.host.road).toBe('relay');
  });
  it('a wire that comes late is taken', () => { const x = world(); x.run(9000); x.w.wire = 0; talk(x, 100, 6000); expect(x.host.road).toBe('direct'); expect(x.got[0]).toEqual(count(100)); });
  it('a minute in another app: away, back, and on', () => {
    const x = world({ wire: 0 }); x.run(1500); x.w.asleep[0] = true; x.guest.send('while you were out', x.w.now); x.run(60000);
    expect(x.guest.away).toBeGreaterThan(50000); x.w.asleep[0] = false; x.run(3000); expect(x.ends).toEqual([null, null]); expect(x.guest.away).toBe(0); expect(x.host.away).toBe(0); expect(x.got[0]).toEqual(['while you were out']);
  });
  it('both roads down for twenty seconds', () => { const x = world({ wire: 0 }); x.run(1500); x.w.wire = Infinity; x.w.relay = false; x.run(20000); x.w.relay = true; talk(x, 50, 6000); expect(x.ends).toEqual([null, null]); expect(x.got[1]).toEqual(count(50)); });
});
describe('parting', () => {
  it('a goodbye is heard at once', () => { const x = world({ wire: 0 }); x.run(1500); x.host.bye(); x.run(500); expect(x.ends[1]).toBe('bye'); });
  it('a long silence ends it', () => { const x = world({ wire: 0 }); x.run(1500); x.w.asleep[0] = true; x.run(LOST - 5000); expect(x.ends[1]).toBe(null); x.run(9000); expect(x.ends[1]).toBe('lost'); });
  it('ignores nonsense and strangers', () => { const x = world({ wire: 0 }); x.run(1500); for (const n of [null, 1, 'x', {}, { k: 'bye', f: 'who', t: 'id0' }, { k: 'bye', f: 'id1' }, { k: 'p', f: 'id1', t: 'id0', p: 5 }]) x.host.got(n, 'relay', x.w.now); x.run(100); expect(x.ends).toEqual([null, null]); });
});
