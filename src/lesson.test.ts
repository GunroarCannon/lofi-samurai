// The tutorial, played with real button presses.
import { describe, expect, it } from 'vitest';
import { Lesson, STEPS } from './lesson';
import { STAGE_HALF, createGame, step } from './sim/game';
import { ATK, LEFT, SPC, SUP, UP } from './sim/input';
import { ROSTER } from './sim/moves';

const at = (title: string) => STEPS.findIndex((s) => s.title === title);
function training(title: string) {
  const g = createGame('lofi', 'dummy', 3, true), l = new Lesson();
  g.phase = 'fight'; g.open = true; g.f[0].x = -500; g.f[1].x = 500; l.at = at(title);
  const seen: string[] = [], log: string[] = [];
  /** One frame with these buttons held. */
  const go = (m: number) => { step(g, [m, l.foe(g)]); const w = l.watch(g); if (w) { log.push(w); if (w === 'next') seen.push(l.step.title); } return w; };
  return { g, l, go, seen, log };
}

describe('the tutorial', () => {
  for (const every of [5, 6, 7, 8, 9, 10, 12]) it(`tapping on at the third cut does the rush as well (a tap every ${every} frames)`, () => {
    const t = training('THREE CUTS');
    for (let i = 0; i < 400 && !t.seen.length; i++) t.go(i % every < 2 ? ATK : 0);
    expect(t.seen).toEqual(['MIX THEM']);
  });
  it('three taps and no more still leaves the rush to be learnt', () => {
    const t = training('THREE CUTS');
    for (let i = 0; i < 300 && !t.seen.length; i++) t.go(i < 27 && i % 9 < 2 ? ATK : 0);
    expect(t.seen).toEqual(['KEEP TAPPING']);
  });
  it('the joke waits until the ultimate is over', () => {
    const t = training('SUPER'); let asked = -1;
    for (let i = 0; i < 1500 && !t.seen.length; i++) { t.go(i === 5 ? SUP : 0); if (asked < 0 && t.log.includes('done')) asked = i; }
    expect(asked).toBeGreaterThan(0); expect(t.seen).toEqual(['OR JUST MASH']);
    expect(t.g.freeze).toBe(0); expect(t.g.f[0].state).not.toBe('attack'); expect(['airHit', 'down', 'getup']).not.toContain(t.g.f[1].state);
  });
  it('a jump, a dash or a swing never carries him out of the open ends, walking does', () => {
    const t = training('MOVE'); t.g.f[0].x = -STAGE_HALF + 100; t.g.f[1].x = -STAGE_HALF + 1500;
    for (let i = 0; i < 200; i++) { t.go(i % 40 < 3 ? UP | LEFT : i % 40 > 20 && i % 8 < 2 ? SPC : 0); }
    for (let i = 0; i < 90; i++) { t.go(i % 20 === 0 ? 128 | LEFT : 0); expect(Math.abs(t.g.f[0].x)).toBeLessThanOrEqual(STAGE_HALF); }
    for (let i = 0; i < 60; i++) t.go(LEFT);
    expect(t.g.f[0].x).toBeLessThan(-STAGE_HALF - 200);
  });
});

describe('throwing him up', () => {
  // up and the cut: pressed up to five frames apart, whichever comes first
  for (const [up, cut] of [[0, 0], [0, 2], [0, 4], [0, 5], [2, 0], [4, 0]] as const) it(`works with up at frame ${up} and the cut at frame ${cut}`, () => {
    const t = training('THROW HIM UP');
    for (let i = 0; i < 120 && !t.seen.length && !t.log.includes('done'); i++) t.go((i >= up && i < up + 6 ? UP : 0) | (i >= cut && i < cut + 4 ? ATK : 0));
    expect(t.log).toContain('done'); expect(t.g.f[1].state).toBe('airHit');
  });
  it('a real jump with a later cut is still a jump', () => {
    const t = training('THROW HIM UP'); let high = 0;
    for (let i = 0; i < 40; i++) { t.go((i < 6 ? UP : 0) | (i >= 14 && i < 17 ? ATK : 0)); high = Math.max(high, t.g.f[0].y); }
    expect(high).toBeGreaterThan(900);
  });
  it('blocking is the second thing to learn', () => expect(at('BLOCK')).toBe(1));
  for (const who of ['lofi', 'fud', 'blub', 'sudeng', 'walrus', 'blast', 'bear', 'tryhard'] as const) it(`${who} can do every step`, () => {
    const m = ROSTER[who]!; for (const id of ['5JJ', '5JJJ', 'RUSH', 'CROSS', '8J', '5K', '6K', '4K', '2K', '8K', 'jK', 'L', 'L6', 'L2']) expect(Object.keys(m.moves)).toContain(id);
  });
});
describe('the tutorial takes what people really do', () => {
  it('moving counts on foot, in the air and in a dash', () => {
    for (const way of ['walk', 'fly', 'dash']) { const t = training('MOVE'); t.g.f[0].x = 0; t.g.f[1].x = 3000;
      for (let i = 0; i < 260 && !t.log.length; i++) { const d = i < 90 ? 8 : LEFT; t.go(way === 'walk' ? d : way === 'fly' ? (i % 45 < 12 ? UP | d : d) * (i % 90 < 60 ? 1 : 0) : i % 45 < 2 ? 128 | d : 0); }
      expect(t.log, way).toContain('done'); }
  });
  it('light, heavy, light at any pace, with extra taps or none', () => {
    for (const gap of [4, 7, 10, 14, 18, 24, 32, 40]) for (const extra of [0, 2]) { const t = training('MIX THEM'); t.g.f[0].meter = 3000;
      const on = [2, 2 + gap, 2 + gap * 2, ...(extra ? [2 + gap * 2 + 6, 2 + gap * 2 + 12] : [])]; for (let i = 0; i < 200 && !t.log.length; i++) t.go(on.some((k) => i >= k && i < k + 3) ? (i >= 2 + gap && i < 5 + gap ? SPC : ATK) : 0);
      expect(t.log, `${gap} ${extra}`).toContain('done'); }
  });
  it('a heavy with up, close to him, is a heavy with a direction', () => { const t = training('HEAVY + DIRECTION'); for (let i = 0; i < 60; i++) t.go(i > 2 && i < 8 ? UP | SPC : 0); expect(t.log).toContain('done'); });
});
