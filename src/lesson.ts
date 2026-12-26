// The tutorial: one thing at a time, done with real buttons against a real opponent. It moves on when you have done it.
import { Game, moveOf, rankOf } from './sim/game';
import { ATK, LEFT, RIGHT } from './sim/input';
import { ROSTER } from './sim/moves';

export interface Step {
  title: string;
  /** Keys as glyphs (see glyph in hud.ts), and the line under them; on glass the line is `touch`, by how the left thumb moves him. */
  keys: string; hint: string; /** The line for a pad, where it is not the same. RT stands for the super button. */ pad?: string; touch: string | Record<'swipe' | 'stick' | 'dpad', string>;
  /** What the opponent does: nothing, swing at you now and then, or only come back when he is knocked away. */
  foe?: 'swing' | 'back';
  /** Stamped on it when it is done, instead of GOOD; and how many frames until the next one. */
  praise?: string; rest?: number;
  /** Fill the frost. */
  frost?: boolean;
  /** Style is left alone up to and including this step; after it, it stays full. */
  cold?: boolean;
  /** Done while the one before it was being done or stamped: he knows it already, so it is never asked for. */
  early?: boolean;
  /** Nothing new until the ultimate is over and the other one has landed. */
  settle?: boolean;
  done: (g: Game, l: Lesson) => boolean;
}
/** Is an ultimate still going on, or somebody still falling from it? */
const finished = (g: Game) => g.freeze === 0 && g.hitstop === 0 && (!g.qte || g.qte.over) && !moveOf(g.f[0])?.cost && !['airHit', 'down', 'getup'].includes(g.f[1].state);
const started = (g: Game, ...ids: string[]) => g.events.some((e) => e.type === 'start' && e.who === 0 && ids.includes(e.move!));
const struck = (g: Game) => g.events.some((e) => e.type === 'hit' && e.who === 0);
const hit = (g: Game, ...ids: string[]) => g.events.some((e) => e.type === 'hit' && e.who === 0 && ids.includes(e.move!));

const HEAVIES = ['6K', '4K', '2K', '8K', 'POP'], LIGHTS = ['5J', '5JJ', '5JJJ', '6J', '4J', '8J', '2J'];

export const STEPS: Step[] = [
  { title: 'MOVE', keys: '←→', hint: 'Both ways.', touch: { swipe: 'Slide a thumb on the left, both ways.', stick: 'Push the stick, both ways.', dpad: 'Hold ← and then →.' }, done: (g, l) => { const p = g.f[0], v = p.vx * p.facing; /* walking, dashing or flying: it is all moving */ if (['walkF', 'walkB', 'dash', 'backdash', 'air', 'airdash'].includes(p.state)) { if (v > 0) l.a++; if (v < 0) l.b++; } return l.a > 10 && l.b > 10; } },
  { title: 'BLOCK', keys: 'b', hint: 'Hold away from him.', touch: 'Hold away from him.', foe: 'swing', done: (g) => g.events.some((e) => e.type === 'block' && e.who === 1) },
  { title: 'JUMP', keys: 'j', hint: '', touch: { swipe: 'Swipe up.', stick: 'Push it up.', dpad: 'Press ↑.' }, done: (g) => g.events.some((e) => e.type === 'jump' && e.who === 0) },
  { title: 'JUMP TWICE', keys: 'jj', hint: 'Again, in the air.', touch: { swipe: 'Swipe up, and up again.', stick: 'Push it up, let go, up again.', dpad: 'Press ↑ twice.' }, early: true, done: (g) => g.events.some((e) => e.type === 'jump' && e.who === 0 && e.y > 0) },
  { title: 'JUMP HIGH', keys: 'dj', hint: 'Down, then up.', pad: 'Down, then jump.', touch: { swipe: 'Swipe down, then straight up.', stick: 'Pull it down, then straight up.', dpad: 'Press ↓, then ↑.' }, done: (g) => g.events.some((e) => e.type === 'jump' && e.who === 0 && e.heavy) },
  { title: 'DASH', keys: 'x', hint: 'Double tap to dash, either way. Works in the air.', pad: 'Lean the way you want to go. Works in the air.', touch: { swipe: 'Swipe the same way twice. Works in the air.', stick: 'Push the same way twice. Works in the air.', dpad: 'Tap ← or → twice. Works in the air.' }, done: (g) => g.events.some((e) => e.type === 'dash' && e.who === 0) },
  { title: 'LIGHT', keys: 'aa', hint: 'Two quick taps. Hit him.', touch: 'Two quick taps. Hit him.', done: (g) => hit(g, '5JJ') },
  { title: 'HEAVY', keys: 'k', hint: 'A different special every time.', touch: 'A different special every time.', done: (g) => started(g, ...HEAVIES, 'KK', 'KKK', 'SLIDE', '5K') },
  { title: 'HEAVY + DIRECTION', keys: '→k', hint: 'Hold one to pick the special yourself.', touch: 'Hold a direction, or flick A2 that way.', done: (g) => started(g, ...HEAVIES, 'SLIDE', 'jK', 'jKA', 'jPOP', 'jKC') },
  { title: 'STYLE', keys: 'akk', hint: 'Land different moves to fill the three marks. They open longer combos, and fade when you stop.', touch: 'Land different moves to fill the three marks. They open longer combos, and fade when you stop.', cold: true, done: (g) => rankOf(g.f[0]) >= 1 },
  { title: 'THREE CUTS', keys: 'aaa', hint: 'You need one style mark for the third cut.', touch: 'You need one style mark for the third cut.', /* tapping on turns the third cut into the rush before it lands: that is both of them */ done: (g) => hit(g, '5JJJ') || started(g, 'RUSH') },
  { title: 'KEEP TAPPING', keys: 'aaaaaa', hint: 'With one style mark, a fourth tap starts the flurry.', touch: 'With one style mark, a fourth tap starts the flurry.', early: true, done: (g) => started(g, 'RUSH') },
  { title: 'MIX THEM', keys: 'aka', hint: 'Light, heavy, light. No hurry.', touch: 'A1, A2, A1. No hurry.', /* one after the other is enough, whatever they turn into */ done: (g, l) => { if (l.a === 1 && started(g, '5K', 'KK', ...HEAVIES)) l.a = 2; else if (l.a === 2 && started(g, ...LIGHTS, 'SWALLOW', 'IAI', 'RUSH', 'LATE')) return true; else if (l.a === 0 && started(g, ...LIGHTS)) l.a = 1; return started(g, 'CROSS'); } },
  { title: 'THROW HIM UP', keys: 'j+a', hint: 'Both together.', touch: 'Flick A1 up, or both together.', done: (g) => hit(g, '8J') || (g.f[1].state === 'airHit' && struck(g)) },
  { title: 'JUGGLE', keys: 'j+ajaaa', hint: 'Throw him up and hold up: you go after him. Keep cutting.', touch: 'Throw him up. Jump after him. Keep tapping A1.', early: true, /* the throw and two more before he lands, from the ground or the air */ done: (g, l) => { if (g.f[1].state !== 'airHit') l.a = 0; else if (struck(g) && g.f[0].combo > 1) l.a++; return l.a >= 2; } },
  { title: 'SUPER', keys: 'S', hint: 'Both together. Toward him is the cheap one, down is the big one. Then press the keys it shows you.', pad: 'Both together, one just after the other, or a trigger. Toward him is the cheap one, down is the big one. Then press the buttons it shows you.', touch: 'Both together. Toward him is the cheap one, down is the big one. Then press what it shows you.', frost: true, settle: true, rest: 50, done: (g) => started(g, 'L', 'L6', 'L2') },
  // it is a joke, and it is also true: the early ones lose to it
  { title: 'OR JUST MASH', keys: 'akakak', hint: 'Forget all that. Hit everything. It works.', touch: 'Forget all that. Hit everything. It works.', praise: 'SEE?', rest: 110, foe: 'back', done: (g, l) => { l.a += g.events.filter((e) => e.type === 'hit' && e.who === 0).length; return l.a >= 10; } },
];

export class Lesson {
  at = 0; a = 0; b = 0;
  /** Frames until the next step may begin, after one is done. */
  private warm = 0; private rest = 0; private clock = 0; private skip = false;
  get step() { return STEPS[this.at]!; }
  get over() { return this.at >= STEPS.length; }

  /** The opponent's buttons for this frame. */
  foe(g: Game): number {
    this.clock++;
    const f = g.f[1];
    if (this.over || this.rest > 0 || !this.step.foe || g.hitstop > 0) return 0;
    const gap = Math.abs(g.f[0].x - f.x);
    if (gap > (this.step.foe === 'back' ? 900 : 1150) && f.state !== 'attack') return f.facing === 1 ? RIGHT : LEFT;
    return this.step.foe === 'swing' && this.clock % 95 === 0 ? ATK : 0;
  }

  /** Look at what just happened: 'done' the frame a step is finished, 'next' when the next one begins, 'end' after the last. */
  watch(g: Game): 'done' | 'next' | 'end' | null {
    if (this.over) return null;
    for (const p of g.f) if (p.hp < ROSTER[p.char]!.hp / 2) p.hp = ROSTER[p.char]!.hp;
    // no frost until supers are the lesson: a light and a heavy close together would turn into one
    if (this.step.frost) g.f[0].meter = 3000; else if (this.at < STEPS.findIndex((s) => s.frost)) g.f[0].meter = 0;
    // while he learns what style is, it does not run out on him
    const f = g.f[0]; if (this.step?.cold && this.step.title === 'STYLE') { this.warm = f.style = Math.max(this.warm, f.style); f.calm = 0; }
    if (this.at > STEPS.findIndex((s) => s.cold)) { g.f[0].style = 1000; g.f[0].calm = 0; }
    const next = STEPS[this.at + 1], ahead = () => { if (next?.early && next.done(g, this)) this.skip = true; };
    if (this.rest > 0) {
      ahead(); if (this.step.settle && !finished(g)) return null;
      if (--this.rest > 0) return null;
      this.at += this.skip ? 2 : 1; this.skip = false; this.a = this.b = 0; return this.over ? 'end' : 'next';
    }
    if (!this.step.done(g, this)) return null;
    this.rest = this.step.rest ?? 70; this.a = this.b = 0; ahead();
    return 'done';
  }
}
