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

/** A jump with something in mind: a cut on the way down, or a second jump first. */
function hop(g: Game, dir: number): number[] {
  const wait = (n: number) => Array<number>(n).fill(dir), out = [UP | dir, UP | dir, ...wait(12 + rand(g, 6))];
  if (rand(g, 3) === 0) out.push(UP | dir, dir, ...wait(12 + rand(g, 6)));
  out.push(rand(g, 4) ? ATK : SPC, 0); return out;
}

export function cpuInput(g: Game, me: number, b: CpuBrain): number {
  const p = g.f[me]!, o = g.f[1 - me]!;
  if (g.phase !== 'fight') { b.queue.length = 0; return 0; }
  const dist = Math.abs(o.x - p.x);
  // it can read a blade in the air whatever it was planning, and swing into it a moment later: one chance per swing
  const seen = moveOf(o);
  if (seen && !seen.counter && dist < 2600 + (seen.travel ?? 0) * 10 && o.frame === seen.startup - 4 && p.y === 0 && p.cool === 0 && !seen.cost && p.state !== 'attack' && rand(g, 100) < Math.max(0, b.level - 3) * 3 + ((b.counters[o.move] ?? 0) > 5 ? b.level : 0)) { b.queue = [0, 0]; b.hold = 0; return ATK; }
  // or get its guard up, whatever it was doing: again one chance per swing
  if (seen && !seen.counter && dist < 2400 + (seen.advance ?? 0) * 8 + (seen.travel ?? 0) * 10 && o.frame === 3 && p.y === 0 && p.state !== 'attack' && rand(g, 100) < Math.min(88, 10 + b.level * 9 + ((b.counters[o.move] ?? 0) > 5 ? 10 : 0))) {
    const away = toward((-p.facing) as 1 | -1);
    b.queue = []; b.plan = seen.level === 'low' ? DOWN | away : away; b.hold = seen.startup + seen.active + 6;
    return b.plan;
  }
  // somebody it just threw up in the air: go after them, and keep cutting while both are up there
  if (g.hitstop === 0 && o.state === 'airHit' && p.state === 'attack' && p.y === 0 && p.landed && !p.stopped && o.vy > 60 && p.frame === moveOf(p)!.startup + 2 && rand(g, 100) < 78 + b.level * 3) { b.queue = [0]; b.hold = 0; return UP; }
  if (g.hitstop === 0 && p.y > 0 && o.y > 0 && o.state === 'airHit' && (p.state === 'air' || (p.state === 'attack' && p.landed)) && dist < 1500 && rand(g, 100) < 46 + b.level * 4) {
    b.hold = 0; b.queue = [0, 0];
    if (o.y - p.y > 800) return p.airJumped ? 0 : UP;
    if (p.y - o.y < 900) return o.juggle > 5 || p.airCuts > 3 ? SPC : ATK;
  }
  if (b.queue.length) return b.queue.shift()!;
  const fwd = toward(p.facing), back = toward((-p.facing) as 1 | -1);
  const om = moveOf(o);
  const skill = b.level;
  // a parry that worked: take the free answer
  if (p.taps.endsWith('p') && p.tapsAge < 20 && g.hitstop === 0) { b.queue = [0]; return ATK; }
  // still under fire: keep the guard up until the blade has gone by
  if (om && !om.counter && p.y === 0 && (p.state === 'block' || p.blocking) && o.frame <= om.startup + om.active && dist < 3000 + (om.travel ?? 0) * 10) return om.level === 'low' ? DOWN | back : back;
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
