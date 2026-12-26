// The partner in the dojo does what its label says, for every fighter.
import { describe, expect, it } from 'vitest';
import { Drill, PartnerId, partner } from './dojo';
import { newBrain } from './sim/cpu';
import { createGame, step } from './sim/game';
import { ATK } from './sim/input';

const ALL = ['lofi', 'fud', 'blub', 'sudeng', 'walrus', 'tryhard', 'blast', 'bear'];
/** One light cut every second and a half; counts what came of it. */
function train(id: PartnerId, you: string, foe: string, cut = true, gap = 90) {
  const g = createGame(you, foe, 7, true), seen: Record<string, number> = {}; g.phase = 'fight';
  for (let i = 0; i < gap * 10; i++) {
    if (i % gap === 0) { g.f[0].x = -400; g.f[1].x = 400; }
    for (const p of g.f) p.hp = 1000;
    step(g, [cut && i % gap === 5 ? ATK : 0, partner(g, id, newBrain(5))]);
    for (const e of g.events) seen[`${e.type}${e.who}`] = (seen[`${e.type}${e.who}`] ?? 0) + 1;
  }
  return seen;
}
describe('the partner in the dojo', () => {
  for (const c of ALL) {
    it(`${c} stands still, blocks and parries`, () => {
      expect(train('still', 'lofi', c).hit0).toBe(10); expect(train('still', 'lofi', c).hit1).toBeUndefined();
      const b = train('block', 'lofi', c); expect(b.hit0).toBeUndefined(); expect(b.block0).toBe(10);
      const p = train('parry', 'lofi', c); expect(p.parry1).toBe(10); expect(p.hit0).toBeUndefined(); expect(p.hit1).toBeUndefined();
      expect(train('parry', c, 'lofi').parry1).toBe(10);
    });
    it(`${c} parries and hits back, and attacks`, () => {
      const r = train('reply', 'lofi', c, true, 240); expect(r.parry1).toBeGreaterThan(7); expect(r.hit1).toBeGreaterThan(7);
      expect(train('swing', 'lofi', c, false, 240).hit1).toBeGreaterThan(5);
    });
  }
  /** Presses so many frames after the third beat shows (or never). */
  const drill = (c: string, late: number | null) => {
    const g = createGame('lofi', c, 7, true), d = new Drill(); g.phase = 'fight'; let at = -1; const notes: string[] = [];
    for (let i = 0; i < 1800; i++) {
      for (const p of g.f) p.hp = 1000;
      const mine = late !== null && at >= 0 && i - at >= late && i - at < late + 3 ? ATK : 0, was = d.view.beat;
      step(g, [mine, d.foe(g, mine)]); if (d.view.beat !== was && d.view.beat === (late !== null && late < 0 ? 2 : 3)) at = late !== null && late < 0 ? i - late : i;
      if (d.watch(g)) notes.push(d.view.note);
    }
    return { notes, best: d.view.best };
  };
  it('the parry drill: on the beat it is a parry, with everybody, every time', () => {
    for (const c of ALL) { const r = drill(c, 1); expect(r.notes.length, c).toBeGreaterThan(6); expect(new Set(r.notes), c).toEqual(new Set(['Parried'])); expect(r.best).toBe(r.notes.length); }
  });
  it('the drill says what was wrong', () => { expect(drill('lofi', null).notes[0]).toBe('Too late'); expect(drill('lofi', -10).notes[0]).toBe('Too early'); });
});
