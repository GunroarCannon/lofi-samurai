// Whole matches, CPU against CPU: they must end, stay on the stage, and replay the same from the same seed.
import { describe, expect, it } from 'vitest';
import { cpuInput, newBrain } from './cpu';
import { STAGE_HALF, createGame, hash, step } from './game';

function play(seed: number) {
  const g = createGame('lofi', 'fud', seed), a = newBrain(5), b = newBrain(4);
  const seen = new Set<string>();
  let n = 0;
  for (; n < 60 * 60 * 8 && g.phase !== 'over'; n++) {
    step(g, [cpuInput(g, 0, a), cpuInput(g, 1, b)]);
    for (const e of g.events) seen.add(e.type);
    for (const p of g.f) {
      if (Math.abs(p.x) > STAGE_HALF || p.y < 0 || !Number.isInteger(p.x) || !Number.isInteger(p.y)) throw new Error(`seed ${seed} frame ${n}: ${p.char} at ${p.x},${p.y} in ${p.state} ${p.move}`);
    }
  }
  return { g, n, seen, end: hash(g) };
}

describe('a whole match', () => {
  const runs = [1, 2, 3, 4, 5, 6, 7, 8].map(play);
  it('always ends, with a winner on two rounds', () => {
    for (const r of runs) { expect(r.g.phase).toBe('over'); expect(Math.max(...r.g.wins)).toBe(2); }
  });
  it('uses the whole game: hits, blocks, supers and knockouts', () => {
    const all = new Set(runs.flatMap((r) => [...r.seen]));
    for (const e of ['hit', 'block', 'super', 'ko', 'jump', 'dash', 'land']) expect(all).toContain(e);
  });
  it('an arcade fight is one round, and starts with the health that was left', () => {
    const g = createGame('lofi', 'fud', 4), b = newBrain(5); g.need = 1; g.f[0].hp = 200;
    let n = 0; for (; n < 60 * 120 && g.phase !== 'over'; n++) step(g, [0, cpuInput(g, 1, b)]);
    expect(g.phase).toBe('over'); expect(g.wins).toEqual([0, 1]); expect(g.round).toBe(1);
  });
  it('replays identically from the same seed', () => { expect(play(3).end).toBe(runs[2]!.end); });
  it('reports how matches went', () => {
    console.log(runs.map((r, i) => `seed ${i + 1}: ${r.g.wins.join('-')} in ${(r.n / 60).toFixed(0)}s, ${r.g.round} rounds`).join('\n'));
  });
});

describe('the sword saint', () => {
  it('beats a middling rival far more often than not, and juggles on the way', () => {
    let won = 0, n = 0, longest = 0;
    for (const [me, foe] of [['lofi', 'fud'], ['tryhard', 'lofi'], ['bear', 'blub'], ['sudeng', 'walrus'], ['blast', 'lofi'], ['fud', 'bear']] as const) for (let s = 1; s <= 12; s++) {
      const g = createGame(foe, me, s * 31), a = newBrain(5), b = Object.assign(newBrain(10), { master: true });
      for (let i = 0; i < 60 * 60 * 8 && g.phase !== 'over'; i++) { step(g, [cpuInput(g, 0, a), cpuInput(g, 1, b)]); if (g.f[0].y > 0) longest = Math.max(longest, g.f[1].combo); }
      n++; if (g.wins[1] > g.wins[0]) won++;
    }
    expect(won / n).toBeGreaterThan(0.6); expect(longest).toBeGreaterThan(5);
  }, 40000);
});
