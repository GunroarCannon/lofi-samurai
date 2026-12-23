import { describe, expect, it } from 'vitest';
import { createGame, step, type Game } from './game';
import { ROSTER } from './moves';

const RIGHT = 8, ATK = 16;
function ready(glow: boolean, a = 'lofi', b = 'fud'): Game {
  const g = createGame(a, b, 1); g.glow = glow; for (let i = 0; i < 101; i++) step(g, [0, 0]); expect(g.phase).toBe('fight'); return g;
}
/** Walks up, cuts once, and says what came of it. */
function cut(glow: boolean) {
  const g = ready(glow), d = g.f[1], full = d.hp; let walked = 0;
  while (d.x - g.f[0].x > 1150 && walked < 400) { step(g, [RIGHT, 0]); walked++; }
  step(g, [ATK, 0]); let busy = 0; while (busy < 200 && (g.f[0].state === 'attack' || busy < 3)) { step(g, [0, 0]); busy++; }
  return { walked, busy, hurt: full - d.hp, back: d.x };
}
describe('full aura', () => {
  it('gets there sooner, hits harder and is done quicker', () => {
    const plain = cut(false), lit = cut(true);
    expect(plain.hurt).toBeGreaterThan(0);
    expect(lit.walked).toBeLessThan(plain.walked * 0.85); expect(lit.hurt).toBeGreaterThan(plain.hurt * 1.2); expect(lit.busy).toBeLessThan(plain.busy);
  });
  it('keeps the style bar full, whatever happens', () => {
    const g = ready(true); for (let i = 0; i < 600 && g.phase === 'fight'; i++) { step(g, [i % 40 < 20 ? RIGHT : ATK, 0]); if (g.phase === 'fight' && !g.hitstop && !g.freeze) expect(g.f.map((p) => p.style)).toEqual([1000, 1000]); }
  });
  it('is the same fight twice from the same keys', () => {
    const run = () => { const g = ready(true, 'blast', 'bear'); for (let i = 0; i < 900; i++) step(g, [(i * 7) % 61 < 30 ? RIGHT : (i * 7) % 97 < 30 ? ATK : 0, (i * 5) % 53 < 25 ? 4 : (i % 31) < 3 ? 32 : 0]); return JSON.stringify(g.f.map((p) => [p.x, p.y, p.hp, p.frame, p.state])); };
    expect(run()).toBe(run()); expect(Object.keys(ROSTER).length).toBeGreaterThan(5);
  });
});
