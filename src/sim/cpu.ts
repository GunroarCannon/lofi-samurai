// The computer player: reads the game, answers with one input mask a frame. Deterministic (uses the game's seed).
import { Game, moveOf, rand, rankOf } from './game';
import { ATK, DOWN, DSH, LEFT, RIGHT, SPC, SUP, UP } from './input';
import { CharId, NEEDS, ROSTER } from './moves';

export interface CpuBrain {
  /** 0 (sleepy) to 10 (try-hard). */
  level: number;
  /** Frames left on the current plan, and the plan's held input. */
  hold: number; plan: number;
  /** Inputs lined up, one a frame: a tap string being played. */
  queue: number[];
  /** Moves of the player to counter first (a memory profile); count by move id. */
  counters: { [move: string]: number };
  /** Sees everything, wastes nothing: no idle moments, and every opening is taken all the way. */
  master?: boolean;
  /** Rolled once for every combo: does it know where this one goes? */
  flow?: boolean; /** Frames until its fingers can press the next thing of a route. */ rest?: number;
  /** Fight the way someone else does: how often they use each move. A ghost has this. */
  style?: { [move: string]: number };
}

export const newBrain = (level = 4, counters: { [m: string]: number } = {}, style?: { [m: string]: number }): CpuBrain => ({ level, hold: 0, plan: 0, queue: [], counters, style });

const toward = (dir: 1 | -1) => (dir === 1 ? RIGHT : LEFT);

/** The button presses that make a move come out, one mask a frame: taps a few frames apart, as fingers do them. */
export function presses(char: CharId, move: string, facing: 1 | -1, keys?: string): number[] {
  const fwd = toward(facing), back = toward(-facing as 1 | -1);
  const string = keys ?? ROSTER[char]!.strings.find((q) => q.move === move)?.keys;
  const out: number[] = [];
  if (string) {
    for (const k of string) {
      if (k === '_') { for (let i = 0; i < 14; i++) out.push(0); continue; }
      const bit = k === 'a' ? ATK : k === 'k' ? SPC : k === 'j' ? UP : k === 'd' ? DOWN : k === 'b' ? back : k === 'x' ? DSH : 0;
      // the direction stays held under the next attack where the string wants the plain cut's sibling
      out.push(bit, bit, 0, 0, 0, 0, 0);
    }
    return out;
  }
  const dir: Record<string, number> = { '6': fwd, '4': back, '8': UP, '2': DOWN, '5': 0 };
  if (move === '5JJ') return [ATK, ATK, 0, 0, 0, 0, 0, ATK, 0];
  if (move === 'L') return [SUP, 0];
  if (move === 'L6') return [SUP | fwd, 0];
  if (move === 'L2') return [SUP | DOWN, 0];
  if (move === 'POP') return [UP | SPC, UP, 0];
  if (move === 'jK') return [UP, UP, 0, 0, 0, 0, 0, 0, 0, 0, 0, SPC, 0];
  const d = dir[move[0]!];
  if (d !== undefined) return [d | (move.endsWith('K') ? SPC : ATK), d, 0];
  if (move === 'dash') return [DSH, 0];
  if (move === 'backdash') return [back, back | DSH, 0];
  return [ATK, 0];
}

/** What to throw out up close: a tap string, a plain cut or a special, weighted by the style being copied. */
function chooseAttack(g: Game, me: number, b: CpuBrain): string {
  const p = g.f[me]!, def = ROSTER[p.char]!, rank = rankOf(p);
  if (b.style) {
    const known = Object.entries(b.style).filter(([id, n]) => n > 0 && def.moves[id] && !id.startsWith('j') && id !== '5JJ' && p.meter >= (def.moves[id]!.cost ?? 0));
    let left = rand(g, Math.max(1, known.reduce((s, [, n]) => s + n, 0)));
    for (const [id, n] of known) { left -= n; if (left < 0) return id; }
  }
  const r = rand(g, 100), keen = b.level * 3;
  if (r < 14 + keen) { const s = def.strings[rand(g, def.strings.length)]!; if (!s.keys.startsWith('p') && (NEEDS[s.move] ?? 0) <= rank) return s.move; }
  if (r < 44) return '5J';
  if (r < 53) return '2J';
  if (r < 64) return '6J';
  // up they go: everything good happens in the air
  if (r < 84) return '8J';
  return (['5K', '2K', '4K', '8K', '6K', 'jK'] as const)[rand(g, 6)]!;
}

/** How sure it is of its juggles, in percent: beginners never plan one, from about 3 it starts to happen, and at the top it always does. */
const FLOW = (level: number) => Math.max(0, Math.min(100, Math.round((level - 2) * 15)));

/**
 * A combo that goes somewhere: two cuts, up and a heavy to throw them, after them, cut and cut, up again, cut and cut, and down with them.
 * Says what to press now, or null when this is not such a moment. Nothing here that a player could not press.
 */
function route(g: Game, me: number, b: CpuBrain): number | null {
  const p = g.f[me]!, o = g.f[1 - me]!, m = moveOf(p), up = o.state === 'airHit';
  if (p.combo === 0) { b.flow = undefined; b.rest = 0; return null; }
  if (b.style || p.stopped || m?.cost) return null;
  b.flow ??= rand(g, 100) < (b.master ? 100 : FLOW(b.level));
  if (!b.flow || (o.state !== 'hit' && !up)) return null;
  // the blow is still being felt: hands off, whatever had been planned is over
  b.queue = []; b.hold = 0;
  if (g.hitstop > 0) { b.rest = 0; return 0; }
  if (b.rest) { b.rest--; return 0; }
  const dist = Math.abs(o.x - p.x), tap = (bits: number, wait = 4) => { b.rest = wait; return bits; };
  if (p.state === 'prejump') return 0;
  if (p.y > 0) {
    if (!up) return null;
    const cut = p.state === 'air' ? !p.airAttack && p.cool === 0 : !!m && p.landed && p.frame > m.startup;
    if (!cut && p.state === 'attack') return 0;
    // too far below them to reach: up once more, as soon as he stops rising
    if (o.y - p.y > 1000) return !p.airJumped && p.vy < 40 ? tap(UP) : 0;
    if (dist > 1500 || p.y - o.y > 1000) return null;
    if (!cut || p.airCuts >= 3) return !p.airJumped && o.juggle < 9 && o.y > p.y - 150 ? tap(UP) : cut ? tap(SPC | DOWN) : null;
    return tap(p.airCuts === 1 && o.vy < 0 ? UP | SPC : ATK);
  }
  if (!m) return null;
  if (!p.landed || p.frame <= m.startup) return 0;
  // frost to spend, and they cannot get out of it
  if (b.master && !up && p.meter >= 2000 && p.move !== '5J' && rand(g, 3) === 0) return tap(SUP | (p.meter >= 3000 ? DOWN : 0));
  if (up) return THROWN.has(p.move) ? (p.frame > m.startup + 1 ? tap(UP) : 0) : m.fx ? null : tap(SPC);
  if (p.move === '5J') return tap(ATK);
  return dist < 1300 && ['5JJ', '6J', '2J', '4J'].includes(p.move) ? tap(UP | SPC) : null;
}
/** After these they hang in front of you, and you go after them. */
const THROWN = new Set(['8J', 'POP', 'SLIDE', 'ROOT', 'SWALLOW']);

/** Slower off the mark than the rest: it cannot win by going in first, so at its best it waits, turns blades aside and answers with everything it has. */
const heavySet = (char: CharId) => ROSTER[char]!.moves['5J']!.startup > ROSTER.lofi!.moves['5J']!.startup;
/** How the best one stands in front of you: just out of reach, nothing thrown away, and every mistake paid for. Between combos only. */
function duel(g: Game, me: number, b: CpuBrain): number {
  const p = g.f[me]!, o = g.f[1 - me]!, def = ROSTER[p.char]!, fwd = toward(p.facing), back = toward((-p.facing) as 1 | -1), dist = Math.abs(o.x - p.x), om = moveOf(o);
  const five = def.moves['5J']!, reach = five.box.x + five.box.w + ROSTER[o.char]!.half - 60, go = (...q: number[]) => { b.queue = q.slice(1); b.hold = 0; return q[0]!; }, keep = (plan: number, n: number) => { b.plan = plan; b.hold = n; return plan; };
  if (p.state === 'attack' || p.y > 0) return p.y > 0 && p.state === 'air' && !p.airAttack && o.y < 300 && p.vy < 0 && p.y < 900 && dist < 1100 ? go(ATK, 0) : 0;
  // on the floor, or just up: be there, and be ready
  if (o.state === 'down' || o.state === 'getup' || o.state === 'airHit' || o.safe > 0) return dist > reach + 350 ? fwd : dist < reach - 100 ? back : o.safe > 0 ? back : 0;
  const open = o.state === 'recoil' || o.state === 'hit' || (om && !om.counter && o.frame > om.startup + om.active) || o.cool > 6;
  const slow = heavySet(p.char);
  if (open && p.cool === 0) {
    if (slow && p.meter >= 2000 && dist < 1900) return go(SUP | (p.meter >= 3000 ? DOWN : 0), 0);
    if (dist < reach) return go(ATK, 0, 0);
    if (dist < 2700) return p.meter >= 1000 && dist > 1700 && rand(g, 4) === 0 ? go(SUP | fwd, 0) : go(fwd | DSH, fwd, 0, 0, 0, ATK, 0);
  }
  if (o.y > 300 && o.vy < 0 && dist < 1400 && p.cool === 0) return go(UP | ATK, UP, 0);
  if (b.hold > 0) { b.hold--; return b.plan; }
  if (p.cool > 0) return keep(back, Math.min(8, p.cool));
  if (p.meter >= 2000 && dist < 1900 && rand(g, 60) === 0) return go(SUP | (p.meter >= 3000 ? DOWN : 0), 0);
  const r = rand(g, 100);
  if (slow && dist <= reach + 450 && rand(g, 100) < 65) return keep(back, 6 + rand(g, 10));
  if (dist > reach + 450) {
    if (def.far && dist < 3900 && r < 40) { const q = presses(p.char, def.far[rand(g, def.far.length)]!, p.facing); b.queue = q.slice(1); b.hold = 0; return q[0]!; }
    if (r < 60) return keep(fwd, 6 + rand(g, 8));
    // in with a dash, and straight onto the guard
    if (r < 85) return go(fwd | DSH, 0, 0, 0, 0, 0, 0, back, back, back, back, back, back);
    return keep(back, 5 + rand(g, 6));
  }
  if (r < 38 && dist < reach) return go(ATK, 0, 0);
  if (r < 50) return go(fwd | ATK, fwd, 0);
  if (r < 58) return go(DOWN | ATK, DOWN, 0);
  if (r < 64) return go(UP | SPC, UP, 0);
  // give ground, so that they swing at nothing
  if (r < 78) return go(back | DSH, back, back, back, back, back, back, back);
  return keep(back, 6 + rand(g, 10));
}

/** A jump with something in mind: a cut on the way down, or a second jump first. */
function hop(g: Game, dir: number): number[] {
  const wait = (n: number) => Array<number>(n).fill(dir), out = [UP | dir, UP | dir, ...wait(12 + rand(g, 6))];
  if (rand(g, 3) === 0) out.push(UP | dir, dir, ...wait(12 + rand(g, 6)));
  out.push(rand(g, 4) ? ATK : SPC, 0); return out;
}

/** A blade that takes this long can be seen coming. Turning a quicker one is a guess, for a computer as for anybody. */
export const SEEN = 11;
export function cpuInput(g: Game, me: number, b: CpuBrain): number {
  const p = g.f[me]!, o = g.f[1 - me]!;
  if (g.phase !== 'fight') { b.queue.length = 0; return 0; }
  // turning a blow that has already landed is for people
  if (g.late?.who === me) return 0;
  const dist = Math.abs(o.x - p.x);
  // it can read a blade in the air whatever it was planning, and swing into it a moment later: one chance per swing
  const seen = moveOf(o);
  if (seen && !seen.counter && dist < 2600 + (seen.travel ?? 0) * 10 && o.frame === seen.startup - 4 && p.y === 0 && p.cool === 0 && !seen.cost && p.state !== 'attack' && rand(g, 100) * (seen.startup < SEEN ? 4 : 1) < (b.master ? (heavySet(p.char) ? 60 : 34) : Math.max(0, b.level - 3) * 3) + ((b.counters[o.move] ?? 0) > 5 ? b.level : 0)) { b.queue = [0, 0]; b.hold = 0; return ATK; }
  // or get its guard up, whatever it was doing: again one chance per swing
  if (seen && !seen.counter && dist < 2400 + (seen.advance ?? 0) * 8 + (seen.travel ?? 0) * 10 && o.frame === 3 && p.y === 0 && p.state !== 'attack' && rand(g, 100) < Math.min(b.master ? (heavySet(p.char) ? 99 : 94) : 88, 10 + b.level * 9 + ((b.counters[o.move] ?? 0) > 5 ? 10 : 0))) {
    const away = toward((-p.facing) as 1 | -1);
    b.queue = []; b.plan = seen.level === 'low' ? DOWN | away : away; b.hold = seen.startup + seen.active + 6;
    return b.plan;
  }
  { const r = route(g, me, b); if (r !== null) return r; }
  // somebody it just threw up in the air: go after them, and keep cutting while both are up there
  if (g.hitstop === 0 && o.state === 'airHit' && p.state === 'attack' && p.y === 0 && p.landed && !p.stopped && o.vy > 60 && p.frame === moveOf(p)!.startup + 2 && rand(g, 100) < 78 + b.level * 3) { b.queue = [0]; b.hold = 0; return UP; }
  if (g.hitstop === 0 && p.y > 0 && o.y > 0 && o.state === 'airHit' && (p.state === 'air' || (p.state === 'attack' && p.landed)) && dist < 1500 && rand(g, 100) < 46 + b.level * 4) {
    b.hold = 0; b.queue = [0, 0];
    if (o.y - p.y > 800) return p.airJumped ? 0 : UP;
    if (p.y - o.y < 900) return o.juggle > 5 || p.airCuts > 3 ? SPC | DOWN : ATK;
  }
  if (b.queue.length) return b.queue.shift()!;
  const fwd = toward(p.facing), back = toward((-p.facing) as 1 | -1);
  const om = moveOf(o);
  const skill = b.level;
  // a parry that worked: take the free answer
  if (p.taps.endsWith('p') && p.tapsAge < 20 && g.hitstop === 0) { b.queue = [0]; return ATK; }
  // still under fire: keep the guard up until the blade has gone by
  if (om && !om.counter && p.y === 0 && (p.state === 'block' || p.blocking) && o.frame <= om.startup + om.active && dist < 3000 + (om.travel ?? 0) * 10) return om.level === 'low' ? DOWN | back : back;
  if (b.master) return duel(g, me, b);
  // they swung and are not back yet: that is the moment to hit them
  const open = o.state === 'recoil' || (om && !om.counter && o.frame > om.startup + om.active) || o.cool > 8;
  if (open && p.cool === 0 && b.hold < 100 && p.y === 0 && p.state !== 'attack' && p.state !== 'hit' && dist < 2600 && rand(g, 100) < 1 + ((skill * skill) >> 1)) {
    b.hold = 0;
    b.queue = dist > 1500 ? [fwd | DSH, 0, 0, 0, ATK, 0] : presses(p.char, ([['5JJ', 'SWALLOW', 'LATE', '6J'], ['5JJJ', 'CROSS', 'LATE', 'SWALLOW'], ['5JJJ', 'CROSS', 'RUSH', 'SWALLOW']] as const)[Math.min(2, rankOf(p))]![rand(g, 4)]!, p.facing);
    return b.queue.shift()!;
  }
  // keep holding a plan for a while: humans commit too
  if (b.hold > 0) {
    b.hold--;
    return b.hold % 2 === 0 ? b.plan : b.plan & ~(ATK | SPC | SUP | DSH);
  }
  // they jump in: anti-air
  if (o.y > 400 && o.y < 1700 && o.vy < 0 && dist < 1500 && rand(g, 10) < 1 + skill * 0.7) {
    b.queue = presses(p.char, rand(g, 3) === 0 ? '2K' : '8J', p.facing);
    return b.queue.shift()!;
  }
  if (p.meter >= 1000 && dist < 2000 && rand(g, (p.meter >= 3000 ? 20 : p.meter >= 2000 ? 45 : 160) * (skill < 6 ? Math.ceil(7 - skill) : 1)) === 0) { b.queue = [0]; return SUP | (p.meter >= 3000 ? DOWN : p.meter < 2000 ? fwd : 0); }
  const reach = ROSTER[p.char]!.moves['5J']!.box.x + ROSTER[p.char]!.moves['5J']!.box.w + 200;
  if (dist > reach + 500) {
    // a slow one stands and looks first
    if (rand(g, 14) < 7 - skill) { b.plan = 0; b.hold = 14 + rand(g, 16); return b.plan; }
    // somebody with a blaster has no reason to walk over there
    const far = ROSTER[p.char]!.far;
    if (far && p.cool === 0 && dist < 3900 && rand(g, 100) < 20 + skill * 2) { b.queue = presses(p.char, far[rand(g, far.length)]!, p.facing); b.hold = 6 + rand(g, 10); b.plan = 0; return b.queue.shift()!; }
    // close in: dash, walk or jump
    const r = rand(g, 20);
    if (r < 6) { b.queue = hop(g, fwd); return b.queue.shift()!; }
    if (r < 10) { b.queue = rand(g, 3) === 0 ? presses(p.char, '6K', p.facing) : [0, 0, 0, 0, 0, 0]; return fwd | DSH; }
    b.plan = fwd; b.hold = 6 + rand(g, 10);
    return b.plan;
  }
  // it cannot swing again yet: use the time to move or guard, as people do
  // on the way down with a jump to spare: sometimes it uses it, and lands somewhere else
  if (p.state === 'air' && !p.airJumped && p.vy < -10 && p.y > 500 && rand(g, 100) < 3) { b.queue = [0]; return UP | (rand(g, 3) ? fwd : back); }
  if (p.cool > 4) { b.plan = rand(g, 3) ? back : 0; b.hold = Math.min(p.cool, 10); return b.plan; }
  // in range: attack, give ground, or breathe
  const r = rand(g, 100);
  const keen = Math.min(80, 16 + skill * 8);
  if (r < keen) {
    b.queue = presses(p.char, chooseAttack(g, me, b), p.facing);
    b.hold = Math.max(0, Math.floor(8 - skill)); b.plan = 0;
    return b.queue.shift()!;
  }
  const rest = 100 - keen, s = ((r - keen) * 100) / rest;
  if (s < 35) { b.plan = back; b.hold = 8 + rand(g, 12); return b.plan; }
  if (s < 45) { b.queue = [0, 0, 0, 0]; return back | DSH; }
  if (s < 72) { b.queue = hop(g, s < 63 ? fwd : back); return b.queue.shift()!; }
  b.plan = 0; b.hold = Math.max(2, Math.floor(34 - skill * 4));
  return b.plan;
}
