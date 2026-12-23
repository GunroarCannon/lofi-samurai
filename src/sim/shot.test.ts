// A shot is a box that flies: far away it lands later, it can be blocked, and it dies with the one who fired it.
import { expect, it } from 'vitest';
import { createGame, hitbox, step } from './game';
import { SPC } from './input';

const fire = (gap: number, theirs: (frame: number) => number = () => 0) => {
  const g = createGame('blast', 'lofi', 5, true); g.phase = 'fight'; g.wild = false; g.f[0].x = -gap / 2; g.f[1].x = gap / 2;
  let hit = -1, block = -1;
  for (let i = 0; i < 90; i++) { step(g, [i === 1 ? SPC : 0, theirs(i)]); if (hit < 0 && g.events.some((e) => e.type === 'hit' && e.who === 0)) hit = i; if (block < 0 && g.events.some((e) => e.type === 'block')) block = i; }
  return { g, hit, block };
};
it('takes longer to get further', () => { const near = fire(1500).hit, far = fire(3400).hit; expect(near).toBeGreaterThan(0); expect(far).toBeGreaterThan(near + 6); });
it('hits once', () => { const g = createGame('blast', 'lofi', 5, true); g.phase = 'fight'; g.wild = false; g.f[0].x = -900; g.f[1].x = 900; let n = 0; for (let i = 0; i < 90; i++) { step(g, [i === 1 ? SPC : 0, 0]); n += g.events.filter((e) => e.type === 'hit').length; } expect(n).toBe(1); });
it('can be blocked from across the screen', () => { const r = fire(3000, () => 8); expect(r.block).toBeGreaterThan(0); expect(r.hit).toBe(-1); });
it('is gone when she is', () => { const g = createGame('blast', 'lofi', 5, true); g.phase = 'fight'; g.wild = false; g.f[0].x = -1700; g.f[1].x = 1700; for (let i = 0; i < 24; i++) step(g, [i === 1 ? SPC : 0, 0]); expect(hitbox(g.f[0])).not.toBeNull(); g.f[0].state = 'hit'; g.f[0].stun = 20; expect(hitbox(g.f[0])).toBeNull(); });
