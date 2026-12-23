import { describe, expect, it } from 'vitest';
import { cpuInput, newBrain } from './cpu';
import { createGame, hash, load, save, scaled, step } from './game';
import { ATK, RIGHT } from './input';

function run(frames: number, seed = 7) {
  const g = createGame('lofi', 'fud', seed);
  const a = newBrain(6), b = newBrain(4);
  for (let i = 0; i < frames; i++) step(g, [cpuInput(g, 0, a), cpuInput(g, 1, b)]);
  return g;
}

describe('sim', () => {
  it('is deterministic', () => {
    expect(hash(run(3000))).toBe(hash(run(3000)));
  });
  it('save and load replay the same', () => {
    const g = run(500);
    const copy = load(save(g));
    const a = newBrain(5), b = newBrain(5);
    const a2 = newBrain(5), b2 = newBrain(5);
    for (let i = 0; i < 300; i++) {
      step(g, [cpuInput(g, 0, a), cpuInput(g, 1, b)]);
      step(copy, [cpuInput(copy, 0, a2), cpuInput(copy, 1, b2)]);
    }
    expect(hash(copy)).toBe(hash(g));
  });
  it('stays in integers', () => {
    const g = run(2000);
    for (const p of g.f) for (const k of ['x', 'y', 'vx', 'vy', 'hp', 'meter'] as const) expect(Number.isInteger(p[k])).toBe(true);
  });
  it('a CPU fight ends', () => {
    const g = run(60 * 60 * 6);
    expect(g.phase).toBe('over');
  });
  it('scales combo damage with a floor', () => {
    expect(scaled(100, 1)).toBe(100);
    expect(scaled(100, 2)).toBe(90);
    expect(scaled(100, 20)).toBe(20);
  });
  it('a jab lands on a fighter standing in front', () => {
    const g = createGame('lofi', 'fud');
    for (let i = 0; i < 110; i++) step(g, [0, 0]);
    g.f[0].x = -500; g.f[1].x = 400;
    let hit = false;
    for (let i = 0; i < 20; i++) {
      step(g, [i === 0 ? ATK : 0, 0]);
      if (g.events.some((e) => e.type === 'hit')) hit = true;
    }
    expect(hit).toBe(true);
    void RIGHT;
  });
});
