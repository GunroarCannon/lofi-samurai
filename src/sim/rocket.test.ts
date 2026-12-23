import { expect, test } from 'vitest';
import { createGame, hash, step } from './game';
import { ATK, RIGHT, SPC } from './input';

/** Rocket Ride, and then somebody who keeps pressing. */
function ride(start: number, press: boolean, gap: number) {
  const g = createGame('blast', 'lofi', 3); g.phase = 'fight'; g.wild = false; g.f[0].x = start; g.f[1].x = start + gap; g.f[0].style = 1000;
  const seen: string[] = []; let hits = 0, damage = 0;
  for (let k = 0; k < 420; k++) {
    step(g, [k === 2 ? RIGHT | SPC : press && !seen.includes('RIDE6') && k > 20 && k % 8 === 0 ? ATK : 0, 0]);
    for (const e of g.events) { if (e.type === 'start' && e.who === 0) seen.push(e.move!); if (e.type === 'hit' && e.who === 0) { hits++; damage += e.damage ?? 0; } }
    if (g.f[0].state === 'idle' && k > 60) break;
  }
  return { seen, hits, damage, end: g.f[0].state, h: hash(g) };
}
test.each([[-900, 1300], [-900, 700], [2800, 1200], [-4200, 1500]])('the rocket comes back as long as somebody presses (from %i, %i away)', (x, gap) => {
  const r = ride(x, true, gap);
  expect(r.seen.slice(0, 6)).toEqual(['6K', 'RIDE2', 'RIDE3', 'RIDE4', 'RIDE5', 'RIDE6']); expect(r.hits).toBe(6);
  expect(r.damage, String(r.damage)).toBeLessThan(330); expect(ride(x, true, gap).h).toBe(r.h);
});
test('and not when nobody does', () => { expect(ride(-900, false, 1300).seen).toEqual(['6K']); });
