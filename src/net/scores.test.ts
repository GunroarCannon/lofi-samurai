import { describe, expect, it } from 'vitest';
import { CutGame, DrawGame, IceGame, REACH, RIVALS } from '../sim/games';
import { idOf, parseScore, rank } from './scores';

describe('score board', () => {
  const ok = { v: 1, k: 'score', g: 'cut', n: 'ABC', s: 120 };
  it('takes a score and nothing that only looks like one', () => {
    expect(parseScore(ok)).toEqual({ g: 'cut', n: 'ABC', s: 120 }); expect(parseScore({ ...ok, g: 'run', s: 48000 })).toEqual({ g: 'run', n: 'ABC', s: 48000 });
    for (const bad of [null, 'x', { ...ok, n: '<b>' }, { ...ok, n: 'ABCD' }, { ...ok, s: 1e9 }, { ...ok, s: 1.5 }, { ...ok, s: -4 }, { ...ok, g: 'toString' }, { ...ok, v: 2 }]) expect(parseScore(bad)).toBeNull();
  });
  it('turns the number Sui gives into the id Walrus wants', () => {
    expect(idOf('1')).toBe('AQ' + 'A'.repeat(41)); expect(idOf('256')).toBe('AAE' + 'A'.repeat(40));
    expect(idOf((2n ** 256n - 1n).toString())).toBe('_'.repeat(42) + '8'); expect(idOf((2n ** 256n).toString())).toBeNull(); expect(idOf('-1')).toBeNull();
  });
  it('keeps the best of each name, highest first', () => {
    const r = rank([{ g: 'cut', n: 'AAA', s: 10 }, { g: 'cut', n: 'BBB', s: 30 }, { g: 'cut', n: 'AAA', s: 40 }, { g: 'ice', n: 'AAA', s: 5 }]);
    expect(r.cut.map((s) => s.n + s.s)).toEqual(['AAA40', 'BBB30']); expect(r.ice).toHaveLength(1); expect(r.draw).toHaveLength(0);
  });
});

describe('small games', () => {
  it('fruit: cutting everything in reach and leaving bombs alone lasts to the end of the clock', () => {
    const g = new CutGame(5); let n = 0;
    while (!g.over && n++ < 5000) { const q = g.things.find((o) => !o.bomb && o.x < REACH[1] - 0.2); g.tick(!!q?.high, !!q && !q.high); }
    expect(g.lives).toBe(3); expect(g.score).toBeGreaterThan(400); expect(g.score).toBeLessThanOrEqual(3000);
  });
  it('fruit: doing nothing loses', () => { const g = new CutGame(5); let n = 0; while (!g.over && n++ < 5000) g.tick(false, false); expect(g.lives).toBe(0); });
  it('ice: striking on the crack breaks blocks, striking off it ends the game', () => {
    const g = new IceGame(3); for (let i = 0; i < 3000 && g.block < 6; i++) g.tick(Math.abs(g.mark - g.crack) < g.wide * 0.6, false);
    expect(g.block).toBe(6); expect(g.lives).toBe(3);
    const h = new IceGame(3); let n = 0; while (!h.over && n++ < 2000) h.tick(Math.abs(h.mark - h.crack) > h.wide * 1.5, false); expect(h.over).toBe(true);
  });
  it('standoff: a tick faster than each rival beats all five; too early or too late does not', () => {
    const play = (when: (g: DrawGame, t: number) => boolean) => { const g = new DrawGame(9); let t = -1, n = 0; while (!g.over && n++ < 9000) { g.tick(when(g, t), false); if (g.events.some((e) => e.type === 'signal')) t = 0; else if (t >= 0) t++; if (g.events.some((e) => ['won', 'lost', 'early'].includes(e.type))) t = -1; } return g; };
    const good = play((g, t) => t >= RIVALS[g.rival]![1] - 3); expect(good.lives).toBe(3); expect(good.score).toBeGreaterThan(1000);
    expect(play(() => true).lives).toBe(0); expect(play(() => false).lives).toBe(0);
  });
});
