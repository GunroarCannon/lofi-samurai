// Up and a cut are one thing, however untidily the two are pressed, on the move or not.
import { describe, expect, it } from 'vitest';
import { createGame, step } from './game';
import { ATK, RIGHT, SPC, UP } from './input';

/** The last thing that starts when the button comes `late` frames after up. */
function out(who: string, button: number, late: number, walking: boolean) {
  const g = createGame(who, 'fud', 7, true); g.phase = 'fight'; g.f[0].x = -400; g.f[1].x = 400; let last = '', hit = false;
  for (let i = 0; i < 80; i++) {
    step(g, [(i >= 30 && i < 36 ? UP : 0) | (i >= 30 + late && i < 34 + late ? button : 0) | (walking && i > 22 && i < 42 ? RIGHT : 0), 0]);
    for (const e of g.events) { if (e.type === 'start' && e.who === 0) last = e.move!; if (e.type === 'hit' && e.who === 0) hit = true; }
  }
  return `${last}${hit ? '' : ' missed'}`;
}
describe('up and a cut', () => {
  for (const who of ['lofi', 'fud', 'sudeng', 'walrus', 'tryhard', 'blast', 'bear']) it(`${who} throws them up, from four frames early to ten late`, () => {
    for (const walking of [false, true]) for (let late = -4; late <= 10; late++) {
      if (late <= 8 || walking) expect(out(who, ATK, late, walking), `light ${late} ${walking}`).toBe('8J');
      expect(out(who, SPC, late, walking), `heavy ${late} ${walking}`).toBe(who === 'fud' ? '8K' : 'POP');
    }
  });
  it('right after a miss he waits for the throw and does not hop', () => {
    for (const button of [ATK, SPC]) { const g = createGame('lofi', 'fud', 7, true); g.phase = 'fight'; g.f[0].x = -1500; g.f[1].x = 1500; const seen: string[] = [];
      for (let i = 0; i < 90; i++) { step(g, [i >= 5 && i < 8 ? ATK : i >= 34 && i < 37 ? button | UP : 0, 0]); for (const e of g.events) if (e.who === 0 && (e.type === 'jump' || (e.type === 'start' && i > 10))) seen.push(e.type === 'jump' ? 'jump' : e.move!); }
      expect(seen).toEqual([button === ATK ? 'SWALLOW' : '8K']); }
  });
});
