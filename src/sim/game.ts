// Deterministic fight logic: integers only, no clock, no Math.random, no DOM, no Three.js.
import { ATK, DIR_MEMORY, DSH, Dir, DOWN, SPC, SUP, UP, dirOf, holdsBack, holdsForward } from './input';
import { Box, CharId, Move, NEEDS, RANKS, ROSTER, STRING_BREATH, STRING_GAP, blowsAt, breather, moveLength, stringFor } from './moves';

export type State =
  | 'idle' | 'walkF' | 'walkB' | 'crouch' | 'dash' | 'backdash' | 'airdash' | 'parry' | 'prejump' | 'air' | 'land'
  | 'attack' | 'recoil' | 'hit' | 'airHit' | 'block' | 'down' | 'getup' | 'ko' | 'win';

export interface Fighter {
  char: CharId;
  x: number; y: number; vx: number; vy: number;
  facing: 1 | -1;
  hp: number; meter: number;
  state: State; frame: number;
  move: string;
  /** Blows of the current move that connected (hit or block). */
  struck: number; landed: boolean;
  stun: number; push: number;
  crouching: boolean; blocking: boolean;
  combo: number; comboDamage: number; juggle: number;
  /** He ran out of breath on them: the combo is over once they are back on their feet. */
  blown: boolean;
  /** Forward and a heavy, over and over: how many have landed with nothing else in between, and frames since the last one began. */
  drills: number; drillAge: number;
  airAttack: boolean;
  /** The one air dash of this jump is spent. */
  airDashed: boolean;
  /** The second jump of this trip is spent; air cuts since the last jump; frames a tap of up still waits to be used. */
  airJumped: boolean; airCuts: number; wantJump: number;
  /** Frames since down was held (a jump straight out of a crouch goes far higher), whether this take-off is one of those, and whether it follows someone up. */
  duck: number; high: boolean; chase: boolean;
  /** He had just left the ground when it turned into a throw: back down he goes while he winds up. */
  sink: boolean;
  /** Frames left of the somersault of a second jump. */
  tumble: number;
  /** Recent taps as a string (see Str in moves.ts) and frames since the last one. */
  taps: string; tapsAge: number;
  /** The last few big moves that landed: the same one over and over loses its bite. */
  stale: string[];
  /** The last surprise, so the next one is another. */
  drawn: string;
  /** 0 to 1000. Grows with every new thing that lands, drains when nothing does. Its rank decides how far strings run. */
  style: number;
  /** The rank when the current move began, the last few moves that earned style, and frames since any did. */
  tier: number; recent: string[]; calm: number;
  /** Frames nothing can hit them: just stood up, and time to raise a guard. Attacking gives it up. */
  safe: number;
  /** The current move was blocked. */
  stopped: boolean;
  /** Frames until the next attack may start. Moving, blocking and parrying are free. */
  cool: number;
  /** Blows added to the current move by mashing. */
  extra: number;
  /** Thrown at the floor (bounces once), and already bounced off a wall in this combo. */
  bounce: boolean; walled: boolean;
  /** The last non-neutral direction and how many frames ago it was held. */
  lastDir: Dir; dirAge: number;
  prev: number;
  /** A press of attack waiting to be used (frames left), and the direction it was made with. */
  buffer: number; bufferDir: Dir; bufferKind: number;
  /** Frames since each attack was pressed: both together is a super. */
  sinceA: number; sinceK: number;
  /** Double-tap dash: the last horizontal tap and its age. */
  tapDir: number; tapAge: number;
  /** A dash asked for a little too early: frames it is still wanted, and which way (1 toward, -1 away). */
  wantDash: number; dashWay: number;
  /** Habit counters for the memory profile (view reads and saves them). */
  habits: { [k: string]: number };
}

export interface GameEvent {
  type: 'hit' | 'block' | 'clash' | 'counter' | 'super' | 'ko' | 'whiff' | 'land' | 'round' | 'fight' | 'jump' | 'dash' | 'parry' | 'wall' | 'bounce' | 'start' | 'wait' | 'rank' | 'qte' | 'spent' | 'broke';
  who: number; x: number; y: number;
  heavy?: boolean; damage?: number; move?: string; trail?: string;
  /** The last blow of a move with several, and which way it travels. */
  last?: boolean; dir?: number;
}

export type Phase = 'intro' | 'fight' | 'ko' | 'over';

export interface Game {
  frame: number;
  hitstop: number;
  /** A super's screen freeze, and whose. */
  freeze: number; freezeOwner: number;
  /** Was the other one already on guard when the biggest ultimate began? If not, there is no more time for it. */
  warded: boolean;
  phase: Phase; phaseFrame: number;
  round: number; wins: [number, number]; timer: number;
  winner: number;
  f: [Fighter, Fighter];
  events: GameEvent[];
  seed: number;
  training: boolean;
  /** The ends of the stage do not stop the first fighter: he may walk out. */
  open: boolean;
  /** Percent of its damage a blow does to each of them. */
  take: [number, number];
  need: number;
  /** A heavy or a super with no direction held is a surprise. Off only where a test needs one certain move. */
  wild: boolean;
  /** Full aura: both are alight, every round starts with full bars, and the bars fill by themselves. */
  glow: boolean;
  /** Who gets to finish an ultimate by hand (-1 nobody, 2 both), and the keys while it runs. */
  qteFor: number; qte: Qte | null;
  /** A blow that has only just landed can still be turned aside for a moment: by whom, for how many frames, and how the two of them stood before it. */
  late: { who: number; t: number; f: [Fighter, Fighter]; x: number; y: number; damage: number } | null;
}
export interface Qte { who: number; move: string; keys: number[]; at: number; t: number; hits: number; over: boolean }
/** Frames the first key stands there before its clock runs, the stop after each one, and what each and all of them are worth.
 *  The right key counts from the moment it is on the screen. For the first few frames a wrong one is only somebody still hammering. */
const QTE_LEAD = 26, QTE_STOP = 7, QTE_SAFE = 5, QTE_HIT = 34, QTE_ALL = 60;
export const QTE_BEAT = 50;

export const STAGE_HALF = 5200;
/** How far past the end he can go when it is open. */
export const WAY_OUT = 5000;
export const MAX_METER = 3000;
/** Meter a frame in full aura: a bar about every six seconds, on top of what blows earn. */
const GLOW_GAIN = 3;
/** And how much faster they get about, and how much harder they hit, in percent. */
const GLOW_SPEED = 130, GLOW_HIT = 125, GLOW_PUSH = 135;
const swift = (g: Game, v: number) => (g.glow ? Math.trunc((v * GLOW_SPEED) / 100) : v), shove = (g: Game, v: number) => (g.glow ? Math.trunc((v * GLOW_PUSH) / 100) : v);
export const ROUND_TIME = 99;
/** Rounds to win, unless a game says otherwise (`need`). */
export const ROUNDS_TO_WIN = 2;
const GRAVITY = 7, HIT_GRAVITY = 5, PREJUMP = 3, LAND = 3, BUFFER = 12, DASH_WINDOW = 17, /** Frames that up and a cut may lie apart and still throw: a stick is slower than two keys. */ UP_LATE = 8, /** The other way round it is shorter: a cut, a jump and a cut is a string. */ CUT_LATE = 5, /** And the two attacks, and still be a super. */ BOTH_LATE = 6;
const DASH_FRAMES = 15, BACKDASH_FRAMES = 17, AIRDASH_FRAMES = 11;
/** Swing second and he runs into it: a blow that arrives in the first frames of an answer to it is parried. There is no button. */
export const PARRY_WINDOW = 8;
/** Where the two blades meet a heavy is given a little longer: it is slower to come out. */
const PARRY_HEAVY = 12;
/** Frames after it lands in which a press still turns a blow: eyes and thumbs need a quarter of a second, and nobody can react to the blow itself this fast.
 *  Only for a press that was waited with: hammering turns nothing. */
const PARRY_LATE = 10, PARRY_FRESH = 15;
const WAKE_SAFE = 18, PARRY_FRAMES = 24, PARRIED_STUN = 40;
/** Air cuts in a row before he has to jump again, or come down. */
/** A throw is asked for with two hands, so it is remembered for longer than a cut. */
const UP_BUFFER = 22;
/** Heavies on somebody in the air, one after another: across, up, and all the way round. */
const AIR_HEAVY = ['jKA', 'jPOP', 'jKC'];
const AIR_CUTS = 4, JUMP_WAIT = 10, DUCK_WAIT = 12;
export const TUMBLE = 24;
/** After a blocked blow: frames beyond the recoil before the attacker may swing again, and how hard he is thrown back. */
const GUARD_WAIT = 24, GUARD_THROW = 110;
/** The same drill over and over: this many in a row, and then the last one knocks them clear, and he stands there out of breath while they land on their feet. */
export const DRILL_MAX = 8;
const isDrill = (move: string) => move === '6K' || move.startsWith('RIDE'), /** Frames without one, and he has his breath back. */ DRILL_REST = 120;
const WINDED = 46, /** Frames without earning any before style runs out at full speed; until then it goes three times as slowly. */ STYLE_CALM = 180;
const JUGGLE_MAX = 12, KNOCKDOWN = 42, GETUP = 26;

function fighter(char: CharId, x: number, facing: 1 | -1): Fighter {
  return {
    char, x, y: 0, vx: 0, vy: 0, facing, hp: ROSTER[char]!.hp, meter: 0,
    state: 'idle', frame: 0, move: '', struck: 0, landed: false, stun: 0, push: 0,
    crouching: false, blocking: false, combo: 0, comboDamage: 0, juggle: 0, blown: false, drills: 0, drillAge: 0, airAttack: false, airDashed: false, airJumped: false, airCuts: 0, wantJump: 0, duck: 99, high: false, chase: false, sink: false, tumble: 0, taps: '', tapsAge: 99, stale: [], drawn: '', style: 0, tier: 0, recent: [], calm: 0, safe: 0, stopped: false, cool: 0, extra: 0, bounce: false, walled: false,
    lastDir: 'n', dirAge: 99, prev: 0, buffer: 0, bufferDir: 'n', bufferKind: 0, sinceA: 99, sinceK: 99, tapDir: 0, tapAge: 99, wantDash: 0, dashWay: 1, habits: {},
  };
}

export function createGame(p1: CharId = 'lofi', p2: CharId = 'fud', seed = 1, training = false): Game {
  return {
    frame: 0, hitstop: 0, freeze: 0, freezeOwner: -1, warded: false, phase: 'intro', phaseFrame: 0, round: 1, wins: [0, 0],
    timer: ROUND_TIME * 60, winner: -1, f: [fighter(p1, -1400, 1), fighter(p2, 1400, -1)], events: [], seed, training, open: false, take: [100, 100], need: ROUNDS_TO_WIN, wild: true, glow: false, qteFor: -1, qte: null, late: null,
  };
}

export const save = (g: Game): string => JSON.stringify(g);
export const load = (s: string): Game => JSON.parse(s) as Game;

/** A small deterministic random number in [0, n). */
export function rand(g: Game, n: number): number {
  g.seed = (Math.imul(g.seed, 1103515245) + 12345) >>> 0;
  return (g.seed >>> 16) % n;
}

/** Active frames a mashed blow adds. */
const EXTRA_FRAMES = 6;
export function moveOf(p: Fighter): Move | undefined {
  if (p.state !== 'attack') return undefined;
  const m = ROSTER[p.char]!.moves[p.move];
  if (!m || m.cost || !m.hits) return m;
  const hits = blowsAt(m.hits, p.tier);
  return hits === m.hits && !p.extra ? m : { ...m, active: Math.floor(m.active / m.hits) * hits + p.extra * EXTRA_FRAMES, hits: hits + p.extra };
}
/** 0 to 3: how warmed up they are. */
export function rankOf(p: Fighter): number { return Math.max(ROSTER[p.char]!.warm ?? 0, RANKS.filter((r) => p.style >= r).length); }
function earn(p: Fighter, n: number) { p.style = Math.max(0, Math.min(1000, p.style + n)); if (n > 0) p.calm = 0; }
/** Every hit holds the world still, heavy ones for much longer; the small cuts of a flurry only stutter it. */
const freezeFor = (m: Move, last: boolean) => ((m.hits ?? 1) > 1 && !last ? (m.cost ? 9 : 6) : m.hitstop >= 12 ? m.hitstop + 15 : m.hitstop + 5);
const free = (p: Fighter) => p.state === 'idle' || p.state === 'walkF' || p.state === 'walkB' || p.state === 'crouch' || p.state === 'parry';
const airborne = (p: Fighter) => p.state === 'air' || p.state === 'airHit' || (p.state === 'attack' && p.y > 0);

/** Moves that send them up, and can be followed by simply holding up. */
const THROWS = new Set(['8J', 'POP']);
function set(p: Fighter, s: State) { p.state = s; p.frame = 0; }

export function hurtbox(p: Fighter): Box | null {
  const def = ROSTER[p.char]!;
  if (p.state === 'down' || p.state === 'getup' || p.state === 'ko' || p.state === 'win') return null;
  const m = moveOf(p);
  if (p.safe > 0) return null;
  if (m?.invuln && p.frame >= m.invuln[0] && p.frame <= m.invuln[1]) return null;
  if (p.state === 'airHit') return p.juggle >= JUGGLE_MAX ? null : { x: -350, y: 0, w: 700, h: 900 };
  if (p.y > 0) return { x: -def.half, y: 200, w: def.half * 2, h: def.height - 400 };
  if (p.crouching) return { x: -def.half - 40, y: 0, w: def.half * 2 + 80, h: (def.height * 3) >> 2 };
  return { x: -def.half, y: 0, w: def.half * 2, h: def.height };
}

/** Is a hit at this height inside the upper-body invulnerability of an anti-air? */
function upperSafe(p: Fighter, hitY: number): boolean {
  const m = moveOf(p);
  return !!m?.upperInvuln && p.frame >= m.upperInvuln[0] && p.frame <= m.upperInvuln[1] && hitY > (ROSTER[p.char]!.height >> 1);
}

export function hitbox(p: Fighter): Box | null {
  const m = moveOf(p);
  if (!m || m.counter || m.box.w === 0) return null;
  const a = p.frame - m.startup;
  if (a < 1 || a > m.active) return null;
  if (p.struck > blowAt(p, m)) return null;
  return m.travel ? { ...m.box, x: m.box.x + m.travel * a } : m.box;
}

/** Which blow of several is out now: one per slice of the active frames. */
export function blowAt(p: Fighter, m: Move): number {
  const hits = m.hits ?? 1, slice = Math.max(1, Math.floor(m.active / hits));
  return Math.max(0, Math.min(hits - 1, Math.floor((p.frame - m.startup - 1) / slice)));
}

/** A box relative to a fighter, in stage coordinates [x0, y0, x1, y1]. */
export function world(p: Fighter, b: Box): [number, number, number, number] {
  const x0 = p.facing === 1 ? p.x + b.x : p.x - b.x - b.w;
  return [x0, p.y + b.y, x0 + b.w, p.y + b.y + b.h];
}
const overlap = (a: number[], b: number[]) => a[0]! < b[2]! && b[0]! < a[2]! && a[1]! < b[3]! && b[1]! < a[3]!;

/** Which special an undirected press turns into: any that can reach from here, never the same one twice running. */
function draw(g: Game, i: number, id: string): string {
  const p = g.f[i]!, def = ROSTER[p.char]!, s = def.special, far = Math.abs(g.f[1 - i]!.x - p.x);
  // up and a heavy: near enough to touch, it is a short throw instead of whatever rains down further off
  if (id === s.u && p.y === 0 && def.moves.POP && far < 1300) return 'POP';
  // up there with them a heavy is a cut like the light ones, each unlike the last, and the fourth brings them down; with down held it does so at once
  if (id === s.air && p.y > 0 && p.bufferDir !== 'd' && g.f[1 - i]!.state === 'airHit' && p.airCuts < AIR_HEAVY.length) return AIR_HEAVY[p.airCuts++]!;
  if (!g.wild || p.y > 0) return id;
  let pool: string[];
  if (id === s.n) pool = [s.n, s.f, ...(far < 1100 ? [s.d] : []), ...(far < 2300 ? [s.b] : []), ...(far > 900 ? [s.u] : [])];
  else if (id === def.supers.n) pool = [def.supers.f, def.supers.n, def.supers.d].filter((k) => def.moves[k]!.cost! <= p.meter);
  else return id;
  if (pool.length > 1) pool = pool.filter((k) => k !== p.drawn);
  return p.drawn = pool[rand(g, pool.length)] ?? id;
}

function startMove(g: Game, i: number, asked: string) {
  const p = g.f[i]!, id = draw(g, i, asked);
  const m = ROSTER[p.char]!.moves[id];
  if (!m) return;
  if (m.cost) {
    if (p.meter < m.cost) return;
    p.meter -= m.cost;
  }
  set(p, 'attack');
  p.move = id; p.struck = 0; p.landed = false; p.buffer = 0; p.extra = 0; p.stopped = false; p.safe = 0; p.tier = rankOf(p);
  if (p.y > 0) p.airAttack = true;
  else p.vx = 0;
  if (!isDrill(id)) p.drills = 0; else p.drillAge = 0;
  g.events.push({ type: 'start', who: i, x: p.x, y: p.y, move: id, dir: p.facing });
  p.habits[id] = (p.habits[id] ?? 0) + 1;
  if (m.cost && m.cost >= 3000) { const o = g.f[1 - i]!; g.warded = o.state === 'block' || (o.blocking && free(o)); }
  if (m.superFreeze) {
    g.freeze = m.superFreeze; g.freezeOwner = i;
    g.events.push({ type: 'super', who: i, x: p.x, y: p.y, move: id });
  }
}

/** Which move a press means, from what is held and remembered. */
function chooseMove(p: Fighter, kind: number, dir: Dir): string {
  const def = ROSTER[p.char]!;
  if (kind & SUP) {
    if (p.y > 0) return '';
    const can = (id: string) => (def.moves[id]!.cost ?? 0) <= p.meter;
    const want = dir === 'f' ? def.supers.f : dir === 'd' ? def.supers.d : def.supers.n;
    return can(want) ? want : can(def.supers.n) ? def.supers.n : def.supers.f;
  }
  if (kind & SPC) return p.y > 0 ? def.special.air : def.special[dir];
  return p.y > 0 ? def.air[dir] : def.ground[dir];
}

function readInput(g: Game, i: number, input: number) {
  const p = g.f[i]!;
  const pressed = input & ~p.prev;
  const dirNow = dirOf(input, p.facing);
  if (dirNow !== 'n') { p.lastDir = dirNow; p.dirAge = 0; } else p.dirAge++;
  // horizontal taps for dashing
  // the freeze of a parry does not eat into the time to answer it
  if (g.hitstop === 0 || p.taps !== 'p') p.tapsAge = Math.min(99, p.tapsAge + 1);
  const tap = (k: string) => { p.taps = (p.tapsAge > STRING_GAP ? '' : p.taps).slice(-7) + k; p.tapsAge = 0; };
  if (pressed & UP) { tap('j'); if (!free(p) && !(pressed & (ATK | SPC | SUP))) p.wantJump = JUMP_WAIT; }
  if (p.wantJump > 0 && g.hitstop === 0) p.wantJump--;
  p.duck = input & DOWN ? 0 : Math.min(99, p.duck + 1);
  if (pressed & DOWN) tap('d');
  const h = input & (4 | 8);
  const hPressed = pressed & (4 | 8);
  if (hPressed && holdsBack(input, p.facing)) tap('b');
  const twice = hPressed && p.tapDir === hPressed && p.tapAge <= DASH_WINDOW;
  if (twice || pressed & DSH) { p.wantDash = 10; p.dashWay = (twice ? holdsForward(input, p.facing) : !holdsBack(input, p.facing)) ? 1 : -1; p.tapAge = 99; }
  if (p.wantDash > 0) { if (g.hitstop === 0) p.wantDash--; if (g.hitstop === 0 && dash(g, i, p.dashWay > 0)) { tap('x'); p.wantDash = 0; } }
  if (hPressed && !twice) {
    p.tapDir = hPressed; p.tapAge = 0;
  } else p.tapAge = Math.min(99, p.tapAge + 1); // held or let go, the clock from the first tap just runs
  const buttons = pressed & (ATK | SPC | SUP);
  p.sinceA = buttons & ATK ? 0 : Math.min(99, p.sinceA + 1); p.sinceK = buttons & SPC ? 0 : Math.min(99, p.sinceK + 1);
  // with no frost for a super, two quick presses are simply two presses
  const both = p.meter >= 1000 && ((buttons & ATK && p.sinceK <= BOTH_LATE) || (buttons & SPC && p.sinceA <= BOTH_LATE));
  // light, heavy, light: the last one may be pressed long before the heavy has come round, and more than once
  const waiting = !!(buttons & ATK) && p.state === 'attack' && p.taps.replaceAll('_', '').endsWith('aka') && p.tapsAge <= STRING_GAP && rankOf(p) >= NEEDS.CROSS!;
  if (buttons & (ATK | SPC) && !both) {
    if (p.tapsAge >= STRING_BREATH && p.tapsAge <= STRING_GAP && p.taps.endsWith('a')) tap('_');
    if (waiting) p.tapsAge = 0; else tap(buttons & ATK ? 'a' : 'k');
    // mashing inside a rush: one more cut for every tap
    const m = moveOf(p);
    if (m?.mash && !p.stopped && p.extra < (p.tier > 2 ? m.mash : 2) && p.frame <= m.startup + m.active) p.extra++;
  }
  // too soon: say so, instead of swallowing the press in silence
  const upward = dirNow === 'u' && p.y === 0 && !(buttons & SUP) && !both;
  if (buttons & (ATK | SPC) && p.cool > (upward ? UP_BUFFER : BUFFER) && free(p)) g.events.push({ type: 'wait', who: i, x: p.x, y: p.y });
  if (buttons) {
    p.buffer = upward || (buttons & ATK && p.taps.replaceAll('_', '').endsWith('aka')) ? UP_BUFFER : BUFFER;
    // two thumbs land a few frames apart: the second one turns the first into a super, if there is frost for it
    p.bufferKind = both && p.meter >= 1000 ? SUP : buttons;
    p.bufferDir = dirNow !== 'n' ? dirNow : p.dirAge <= DIR_MEMORY ? p.lastDir : 'n';
  } else if (p.buffer > 0 && g.hitstop === 0) p.buffer--;
  p.prev = input;
}

/** A burst of speed, on the ground or once per jump in the air. */
function dash(g: Game, i: number, forward: boolean): boolean {
  const p = g.f[i]!, speed = swift(g, ROSTER[p.char]!.dash);
  const m = moveOf(p);
  const cancel = p.state === 'attack' && p.landed && !p.stopped && !m?.cost && p.y === 0;
  if (p.state === 'air' && !p.airDashed) {
    set(p, 'airdash'); p.airDashed = true;
    p.vx = (forward ? speed - 20 : -(speed - 50)) * p.facing; p.vy = 0;
  } else if (free(p) || cancel || (p.state === 'dash' && p.frame > 6)) {
    set(p, forward ? 'dash' : 'backdash'); p.move = ''; p.crouching = false;
    p.vx = (forward ? speed : -speed + 25) * p.facing;
  } else return false;
  g.events.push({ type: 'dash', who: i, x: p.x, y: p.y, dir: forward ? p.facing : -p.facing });
  const k = forward ? 'dash' : 'backdash';
  p.habits[k] = (p.habits[k] ?? 0) + 1;
  return true;
}

/** Up again: a second jump off the air itself, or off the ground after someone who was just hit. */
function leap(g: Game, i: number, input: number): boolean {
  const p = g.f[i]!, m = moveOf(p), struck = !!m && p.landed && !p.stopped && !m.cost && p.frame > m.startup;
  if (p.y === 0) {
    if (!struck) return false;
    set(p, 'prejump'); p.chase = true; p.high = false;
  } else {
    if (p.airJumped || !(p.state === 'air' || p.state === 'airdash' || struck)) return false;
    const o = g.f[1 - i]!, def = ROSTER[p.char]!, x = (input & 8 ? 1 : 0) - (input & 4 ? 1 : 0);
    set(p, 'air'); p.airJumped = true; p.airAttack = false; p.airDashed = false; p.airCuts = 0; p.tumble = TUMBLE;
    p.vy = Math.trunc((def.jumpV * 9) / 10); p.vx = x ? x * (def.jumpX + 14) : o.y > 0 ? toward(p, o) : 0;
    // over their head and still going: he turns round to look at them
    if (p.x !== o.x) p.facing = o.x > p.x ? 1 : -1;
    g.events.push({ type: 'jump', who: i, x: p.x, y: p.y, dir: x || p.facing });
  }
  p.wantJump = 0; p.move = ''; p.crouching = false; p.habits.jump = (p.habits.jump ?? 0) + 1;
  return true;
}
/** The speed that brings him within a sword's length of someone in the air. */
function toward(p: Fighter, o: Fighter): number {
  const gap = o.x - p.x, s = gap < 0 ? -1 : 1;
  return Math.max(-70, Math.min(70, Math.trunc((gap - 650 * s) / 14) + Math.trunc(o.vx / 2)));
}

/** A blade is on its way and near enough to matter. */
function threatened(g: Game, i: number): boolean {
  const p = g.f[i]!, o = g.f[1 - i]!, m = moveOf(o);
  return !!m && !m.counter && o.frame <= m.startup + m.active && Math.abs(o.x - p.x) < m.box.x + m.box.w + 900 + (m.advance ?? 0) * 12 + (m.travel ?? 0) * m.active;
}

function act(g: Game, i: number, input: number) {
  const p = g.f[i]!;
  const def = ROSTER[p.char]!;
  const back = holdsBack(input, p.facing), fwd = holdsForward(input, p.facing);
  p.blocking = false;
  // somebody is swinging and he holds away: whatever he was finishing can wait
  const threat = back && p.y === 0 && threatened(g, i);
  if (threat && ['dash', 'backdash', 'land', 'attack'].includes(p.state)) {
    const m = moveOf(p);
    if (!m || (!m.cost && !m.counter && (p.frame <= 3 || p.frame > m.startup + m.active + (m.recovery >> 2)))) { if (m) p.cool = Math.max(p.cool, breather(m)); set(p, 'idle'); p.move = ''; p.vx = 0; p.buffer = 0; p.taps = ''; }
  }
  // still in the rocket: round it goes, and back at them
  if (p.state === 'attack' && p.buffer > 0 && p.landed && !p.stopped && !(p.bufferKind & SUP)) {
    const m = moveOf(p)!, o = g.f[1 - i]!;
    if (m.pass) { if (p.frame > m.startup + 7 && o.state === 'airHit') { if (o.x !== p.x) p.facing = o.x > p.x ? 1 : -1; startMove(g, i, m.pass); p.taps = '';
        // they hang about where the rocket will be when it comes back, neither over it nor on the floor
        const n = moveOf(p)!.startup + 3; o.vy = Math.max(-70, Math.min(110, Math.trunc((1500 - o.y) / n) + Math.trunc((HIT_GRAVITY * n) / 2))); o.vx = Math.trunc(o.vx / 4); } return; }
  }
  // a throw that landed, and the heavy again: after them, and it is swung up there
  if (p.state === 'attack' && p.y === 0 && p.landed && !p.stopped && p.buffer > 0 && p.bufferKind & SPC && !(p.bufferKind & SUP) && (p.move === 'POP' || (p.move === def.ground.u && p.bufferDir === 'u')) && g.f[1 - i]!.state === 'airHit') {
    if (p.frame > moveOf(p)!.startup + 3 && leap(g, i, input)) { p.buffer = BUFFER; p.taps = ''; } return;
  }
  // tap strings run on from any plain cut, hit or miss; the third cut can still turn into the rush while it winds up
  if (p.buffer > 0 && p.bufferKind & SUP && p.state === 'attack' && p.y === 0 && p.frame <= BOTH_LATE + 2 && !moveOf(p)!.cost) {
    const id = chooseMove(p, SUP, p.bufferDir);
    if (id && p.meter >= def.moves[id]!.cost!) { startMove(g, i, id); p.taps = ''; return; }
  }
  if (p.buffer > 0 && p.bufferKind & (ATK | SPC) && (p.bufferKind & ATK || p.bufferDir === 'n')) {
    const s = stringFor(def, p.taps, rankOf(p)), m = moveOf(p);
    // off the ground only the strings that jump: tapping on up there is air cuts
    const next = s && s.move !== p.move && (p.y === 0 || s.keys.includes('j')) ? def.moves[s.move] : undefined;
    if (s && next) {
      // a string that connects runs straight on; one that hits nothing has to wait for the blade to come back
      const flows = !!m && !p.stopped && (p.landed || !!m.counter || p.move === '4J' || p.move === 'SWALLOW' || p.move === 'HEAVEN');
      const ready = !!m && (flows ? p.frame > m.startup : p.frame > m.startup + m.active + (m.recovery * 3) / 5);
      const cutting = !!m && !(p.y > 0 && s.keys.startsWith('kk')) && !p.stopped && !m.cost && (!m.counter || s.keys.startsWith('kk')) && p.move !== 'RUSH' && (ready || (p.move === '5JJJ' && s.move === 'RUSH' && p.frame <= m.startup));
      // in a string with a pause in it, that pause has already been the breather
      if (cutting || ((p.cool === 0 || s.keys.includes('_')) && (free(p) || p.state === 'dash' || p.state === 'prejump' || p.state === 'air' || p.state === 'airdash'))) {
        startMove(g, i, s.move);
        if (!def.strings.some((q) => q.keys !== s.keys && q.keys.startsWith(s.keys))) p.taps = '';
        return;
      }
    }
  }
  // out of a dash: jump with its speed, or cut
  if (p.state === 'dash' && p.frame >= 4) {
    if (input & UP) { const v = p.vx; set(p, 'prejump'); p.push = v >> 1; p.high = p.chase = false; return; }
    if (p.buffer > 0 && p.cool === 0) { const id = chooseMove(p, p.bufferKind, p.bufferDir); if (id && (!def.moves[id]!.cost || p.meter >= def.moves[id]!.cost!)) { startMove(g, i, id); return; } }
  }
  // up and a cut are one thing even when the two come a little apart, in either order
  if (p.state === 'air' && p.frame <= UP_LATE && p.buffer > 0 && p.bufferKind & (ATK | SPC) && !(p.bufferKind & SUP) && p.bufferDir !== 'd' && p.bufferDir !== 'n' && !p.high && !p.chase && !p.airJumped && !p.airAttack && p.cool === 0) { const id = p.bufferKind & ATK ? def.ground.u : def.special.u, y = p.y; p.y = p.vy = 0; startMove(g, i, id); p.y = y; p.sink = true; return; }
  if (p.state === 'attack' && p.y === 0 && p.frame <= CUT_LATE && p.wantJump > 0) { const { ground: q, special: s } = def, id = [q.n, q.f, q.b].includes(p.move) ? q.u : [s.n, s.f, s.b].includes(p.move) ? s.u : ''; if (id) { p.wantJump = 0; startMove(g, i, id); return; } }
  // cancels: a chain on connect, or a special / super out of any connected normal
  if (p.state === 'attack' && p.buffer > 0 && p.landed && !p.stopped) {
    const m = moveOf(p)!;
    const wanted = chooseMove(p, p.bufferKind, p.bufferDir);
    const isSpecial = (p.bufferKind & (SPC | SUP)) !== 0;
    if (m.chain && (NEEDS[m.chain] ?? 0) <= rankOf(p) && (p.bufferKind & ATK) && p.bufferDir === 'n' && p.frame > m.startup) { startMove(g, i, m.chain); return; }
    // one cut after another while both of them are off the ground
    if (p.y > 0 && p.bufferKind & ATK && wanted && !m.cost && p.airCuts < AIR_CUTS && p.frame > m.startup) { p.airCuts++; startMove(g, i, wanted); return; }
    if (isSpecial && wanted && !m.cost && p.frame > m.startup && def.moves[wanted]) { startMove(g, i, wanted); return; }
  }
  if (p.wantJump > 0 && leap(g, i, input)) return;
  // up is still held when the throw has landed: he goes after them by himself
  if (input & UP && p.state === 'attack' && p.y === 0 && p.landed && THROWS.has(p.move) && g.f[1 - i]!.state === 'airHit' && p.frame > moveOf(p)!.startup + 3 && leap(g, i, input)) return;
  if (free(p)) {
    if (p.buffer > 0 && p.cool === 0) {
      const id = chooseMove(p, p.bufferKind, p.bufferDir);
      if (id && (!def.moves[id]!.cost || p.meter >= def.moves[id]!.cost!)) { startMove(g, i, id); return; }
    }
    // up and a cut, a breath too soon after the last one: he waits for the cut, and does not hop away from it
    const soon = p.cool > 0 && p.cool < p.buffer && p.bufferDir === 'u' && !(p.bufferKind & SUP);
    if (input & UP && !soon) { set(p, 'prejump'); p.high = p.duck <= DUCK_WAIT; p.chase = false; p.habits.jump = (p.habits.jump ?? 0) + 1; return; }
    p.crouching = (input & DOWN) !== 0;
    if (p.crouching) { if (p.state !== 'crouch') set(p, 'crouch'); p.vx = 0; p.blocking = back || true; return; }
    if (fwd) { if (p.state !== 'walkF') set(p, 'walkF'); p.vx = swift(g, def.walk) * p.facing; }
    else if (back) { if (p.state !== 'walkB') set(p, 'walkB'); p.vx = threat ? 0 : -swift(g, def.back) * p.facing; p.blocking = true; }
    else { if (p.state !== 'idle' && p.state !== 'parry') set(p, 'idle'); p.vx = 0; }
    return;
  }
  if (p.state === 'air' && p.buffer > 0 && !p.airAttack && p.cool === 0) {
    const id = chooseMove(p, p.bufferKind, p.bufferDir);
    if (id && def.moves[id]) startMove(g, i, id);
  }
  if (p.state === 'block') p.blocking = true;
}

function physics(g: Game, i: number, input: number) {
  const p = g.f[i]!;
  const def = ROSTER[p.char]!;
  p.frame++;
  // full aura: a blow is taken back in two thirds of the time
  if (g.glow && p.state === 'attack') { const m = moveOf(p); if (m && p.frame > m.startup + m.active + 2 && p.frame % 3 === 0) p.frame++; }
  if (p.cool > 0) p.cool--;
  if (p.safe > 0) p.safe--;
  if (p.tumble > 0) p.tumble = p.state === 'air' ? p.tumble - 1 : 0;
  switch (p.state) {
    case 'prejump':
      if (p.frame >= PREJUMP) {
        const x = holdsForward(input, p.facing) ? 1 : holdsBack(input, p.facing) ? -1 : 0;
        set(p, 'air'); p.vy = p.high ? (def.jumpV * 3) >> 1 : def.jumpV; p.vx = x * swift(g, def.jumpX) * p.facing; p.airAttack = false; p.airDashed = false; p.airJumped = false; p.airCuts = 0;
        if (p.chase && !x) p.vx = toward(p, g.f[1 - i]!);
        g.events.push({ type: 'jump', who: i, x: p.x, y: 0, heavy: p.high });
      }
      break;
    case 'dash':
      if (p.frame > 6) p.vx = (p.vx * 13) >> 4;
      if (p.frame >= DASH_FRAMES) { set(p, 'idle'); p.vx = 0; }
      break;
    case 'backdash':
      if (p.frame > 5) p.vx = (p.vx * 3) >> 2;
      if (p.frame >= BACKDASH_FRAMES) { set(p, 'idle'); p.vx = 0; }
      break;
    case 'airdash':
      p.vy = 0;
      if (p.frame >= AIRDASH_FRAMES) { set(p, 'air'); p.vx = p.vx >> 1; }
      break;
    case 'parry':
      p.vx = 0;
      if (p.frame >= PARRY_FRAMES) set(p, 'idle');
      break;
    case 'attack': {
      const m = moveOf(p)!;
      const a = p.frame - m.startup;
      // the step forward happens with the cut, all at once: nobody glides through a wind-up or a recovery
      const surge = Math.min(4, m.startup), travel = m.startup + Math.min(m.active, 10);
      if (p.y === 0 && m.advance && (m.hits ?? 1) > 1) p.vx = p.frame > m.startup && p.frame <= m.startup + m.active ? m.advance * p.facing : 0;
      else if (p.y === 0 && m.advance && p.frame > m.startup - surge && p.frame <= travel) p.vx = Math.trunc((m.advance * travel) / (surge + travel - m.startup)) * p.facing;
      else if (p.y === 0) p.vx >>= 1, p.vx === -1 && (p.vx = 0);
      if (a === 1 && m.dive) { p.vx = m.dive.vx * p.facing; p.vy = m.dive.vy; }
      if (a === 1 && m.hop) p.vy = m.hop;
      if (a === 1 && p.move === '4K') p.vy = 34;
      if (a === 1 && p.struck === 0) g.events.push({ type: 'whiff', who: i, x: p.x, y: p.y, move: p.move, trail: m.trail });
      if (p.frame >= moveLength(m) && p.y === 0) { set(p, p.stopped ? 'recoil' : 'idle'); p.stun = 18; p.move = ''; p.cool = breather(m); }
      else if (p.frame >= moveLength(m) && p.y > 0) { set(p, 'air'); p.move = ''; }
      break;
    }
    case 'recoil':
      if (p.y === 0) p.vx = 0;
      if (--p.stun <= 0) { p.move = ''; p.stopped = false; set(p, p.y > 0 ? 'air' : 'idle'); if (p.y > 0) p.airAttack = true; }
      break;
    case 'hit': case 'block':
      p.vx = 0;
      if (--p.stun <= 0) { const crouch = p.crouching; set(p, crouch ? 'crouch' : 'idle'); if (!crouch) endCombo(g, i); }
      break;
    case 'down':
      p.vx = (p.vx * 3) >> 2;
      if (p.frame >= KNOCKDOWN && p.hp > 0) set(p, 'getup');
      break;
    case 'getup':
      if (p.frame >= GETUP) { set(p, 'idle'); p.safe = WAKE_SAFE; endCombo(g, i); }
      break;
    case 'land':
      p.vx = 0;
      if (p.frame >= LAND) set(p, 'idle');
      break;
  }
  // gravity and the floor
  if (p.sink) { p.vy = 0; p.y = p.state === 'attack' && p.frame < moveOf(p)!.startup && p.y > 60 ? p.y >> 1 : 0; if (p.y === 0) p.sink = false; }
  else if (p.state !== 'airdash' && (p.y > 0 || p.vy > 0)) {
    p.y += p.vy;
    p.vy -= p.state === 'airHit' ? HIT_GRAVITY : GRAVITY;
    if (p.y <= 0) {
      p.y = 0; p.vy = 0;
      if (p.state === 'airHit' && p.bounce) {
        p.bounce = false; p.y = 1; p.vy = 74; p.vx = p.vx >> 1; g.hitstop = Math.max(g.hitstop, 7);
        g.events.push({ type: 'bounce', who: i, x: p.x, y: 0, heavy: true });
      } else if (p.state === 'airHit' || (p.state === 'ko')) { if (p.state === 'airHit') set(p, p.hp > 0 ? 'down' : 'ko'); g.events.push({ type: 'land', who: i, x: p.x, y: 0, heavy: true }); }
      else if (p.state === 'air' || p.state === 'attack') {
        if (p.state === 'attack') { p.cool = breather(moveOf(p)!); p.move = ''; }
        set(p, 'land'); g.events.push({ type: 'land', who: i, x: p.x, y: 0 });
        // back on his feet after somebody ran out of breath on him
        if (g.f[1 - i]!.blown) endCombo(g, i);
      }
      p.airAttack = false; p.airJumped = false; p.airCuts = 0; p.tumble = 0;
    }
  }
  p.x += p.vx + p.push;
  p.push = Math.trunc((p.push * 3) / 4);
}

function endCombo(g: Game, i: number) {
  const other = g.f[1 - i]!;
  g.f[i]!.juggle = 0; g.f[i]!.walled = false; g.f[i]!.bounce = false;
  other.combo = 0; other.comboDamage = 0; other.blown = false;
}

function separate(g: Game) {
  const [a, b] = g.f;
  // face each other when free to turn
  for (const [p, q] of [[a, b], [b, a]] as const) {
    if ((free(p) || p.state === 'land') && p.y === 0 && p.x !== q.x) p.facing = q.x > p.x ? 1 : -1;
  }
  // pushboxes: fighters on the ground never overlap
  const wa = ROSTER[a.char]!.half, wb = ROSTER[b.char]!.half;
  const gap = Math.abs(a.x - b.x), need = wa + wb;
  if (gap < need && Math.abs(a.y - b.y) < 900) {
    // whoever is moving gives way: a fighter standing still is never shoved along the floor
    const over = need - gap, s = a.x < b.x || (a.x === b.x && a.facing === 1) ? 1 : -1;
    const ma = Math.abs(a.vx) + a.y > 0, mb = Math.abs(b.vx) + b.y > 0;
    const pa = ma === mb ? (over + 1) >> 1 : ma ? over : 0;
    a.x -= pa * s; b.x += (over - pa) * s;
  }
  // the ends of the stage, where the ropes hang: the only thing that stops anyone from backing away
  for (const [i, p] of g.f.entries()) {
    // sent flying into the edge of the stage: once per combo they come back off it
    if (p.state === 'airHit' && !p.walled && Math.abs(p.x) >= STAGE_HALF && Math.abs(p.vx) >= 20 && Math.sign(p.vx) === Math.sign(p.x)) {
      p.walled = true; p.vx = -Math.trunc(p.vx / 2); p.vy = 66; g.hitstop = Math.max(g.hitstop, 10);
      g.events.push({ type: 'wall', who: i, x: p.x, y: p.y + 600, heavy: true, dir: Math.sign(p.vx) });
    }
    let end = STAGE_HALF;
    // open ends are walked through on purpose: a jump, a dash or a swing stops at the edge, so nobody falls out of the training by accident
    if (g.open && i === 0) { const out = p.vx * Math.sign(p.x); end = p.state === 'walkF' || p.state === 'walkB' || out <= 0 ? STAGE_HALF + WAY_OUT : Math.max(STAGE_HALF, Math.abs(p.x) - out); }
    p.x = Math.max(-end, Math.min(end, p.x));
  }
}

/** Damage after combo scaling: full for two hits, then 10% less a hit, never below 20%. */
export function scaled(damage: number, combo: number): number {
  const pct = Math.max(20, 100 - Math.max(0, combo - 1) * 10);
  return Math.max(1, Math.trunc((damage * pct) / 100));
}

/** Percent of its damage a big move still does: full, then less each time it is among the last four that landed. */
export const freshness = (p: Fighter, m: Move) => (m.fx && !m.cost ? [100, 72, 52, 38, 30][p.stale.filter((id) => id === p.move).length]! : 100);

function gain(p: Fighter, n: number) { p.meter = Math.min(MAX_METER, p.meter + n); }

/** Is `d` just answering a swing that began before his own? Nobody parries an ultimate, or with one, or something thrown from afar. */
function parries(d: Fighter, a: Fighter, m: Move, met = false): boolean {
  const own = moveOf(d);
  return !!own && !own.cost && (!own.counter || d.frame <= own.startup) && !m.cost && !m.travel && (d.y === 0 || (!!own.hop && !d.airAttack)) && d.struck === 0 && d.frame <= (met && (own.fx || Object.values(ROSTER[d.char]!.special).includes(d.move)) ? PARRY_HEAVY : PARRY_WINDOW) && d.frame < a.frame;
}

function blocks(g: Game, d: Fighter, m: Move): boolean {
  if (m.cost && m.cost >= 3000 && !g.warded) return false;
  if (!d.blocking || d.y > 0) return false;
  if (d.state !== 'block' && !free(d)) return false;
  // holding away stops everything; ducking only fails against what comes from above
  return !(m.level === 'overhead' && d.crouching);
}

function resolveHits(g: Game) {
  const boxes = g.f.map((p) => { const b = hitbox(p); return b ? world(p, b) : null; });
  const hurts = g.f.map((p) => { const b = hurtbox(p); return b ? world(p, b) : null; });
  // a clash: both blades meet on the same frame
  // (unless one of them has only just swung, light or heavy: that is an answer, and a parry)
  const late = boxes[0] && boxes[1] && overlap(boxes[0], boxes[1]) ? g.f.findIndex((d, i) => parries(d, g.f[1 - i]!, moveOf(g.f[1 - i]!)!, true)) : -1;
  if (late >= 0) { const a = 1 - late, b = boxes[a]!, h = hurts[late] ?? b; strike(g, a, moveOf(g.f[a]!)!, b, h, (Math.max(b[1]!, h[1]!) + Math.min(b[3]!, h[3]!)) >> 1, true); return; }
  if (boxes[0] && boxes[1] && overlap(boxes[0], boxes[1])) {
    for (const [i, p] of g.f.entries()) {
      p.struck = blowAt(p, moveOf(p)!) + 1; p.landed = true; p.push = -60 * p.facing; gain(p, 120);
      p.frame = Math.max(p.frame, moveOf(p)!.startup + moveOf(p)!.active);
      void i;
    }
    const x = (boxes[0][0] + boxes[0][2] + boxes[1][0] + boxes[1][2]) >> 2;
    g.events.push({ type: 'clash', who: 0, x, y: (boxes[0][1] + boxes[0][3]) >> 1, heavy: true });
    g.hitstop = 34; for (const p of g.f) earn(p, 50);
    return;
  }
  const results: (() => void)[] = [];
  for (let i = 0; i < 2; i++) {
    const a = g.f[i]!, d = g.f[1 - i]!;
    const box = boxes[i], hurt = hurts[1 - i];
    if (!box || !hurt || !overlap(box, hurt)) continue;
    const m = moveOf(a)!;
    const hitY = (Math.max(box[1], hurt[1]) + Math.min(box[3], hurt[3])) >> 1;
    if (upperSafe(d, hitY)) continue;
    results.push(() => strike(g, i, m, box, hurt, hitY));
  }
  // whoever has just been parried does not land his own on the same frame
  for (const r of results) { r(); if (g.events.at(-1)?.type === 'parry') break; }
}

/** Parried: the attacker reels, and the answer is free. */
function turned(g: Game, i: number, x: number, y: number, damage = 0) {
  const a = g.f[i]!, d = g.f[1 - i]!;
  a.move = ''; a.y = 0; a.vy = 0; a.vx = 0; set(a, 'hit'); a.stun = PARRIED_STUN; a.push = -90 * a.facing; a.crouching = false;
  set(d, 'parry'); d.y = d.vy = 0; d.move = ''; d.taps = 'p'; d.tapsAge = 0; d.buffer = 0; d.cool = 0; d.vx = 0; d.habits.parry = (d.habits.parry ?? 0) + 1;
  gain(d, 450); earn(d, 200); earn(a, -80);
  g.hitstop = 38; g.late = null;
  g.events.push({ type: 'parry', who: 1 - i, x, y, heavy: true, move: a.move, damage });
}
/** The moment after a blow: was that a press, just in time? Then it never landed. */
function turnLate(g: Game, inputs: [number, number]): boolean {
  const l = g.late!, d = g.f[l.who]!, a = g.f[1 - l.who]!;
  if (g.phase !== 'fight' || d.hp <= 0 || a.state !== 'attack' || !['hit', 'airHit'].includes(d.state)) { g.late = null; return false; }
  if (!(inputs[l.who]! & ~d.prev & (ATK | SPC))) { if (--l.t <= 0) g.late = null; return false; }
  g.f.forEach((p, k) => { Object.assign(p, l.f[k as 0 | 1], { prev: inputs[k]! }); });
  turned(g, 1 - l.who, l.x, l.y, l.damage); return true;
}

function strike(g: Game, i: number, m: Move, box: number[], hurt: number[], hitY: number, met = false) {
  const a = g.f[i]!, d = g.f[1 - i]!;
  const x = (Math.max(box[0]!, hurt[0]!) + Math.min(box[2]!, hurt[2]!)) >> 1;
  const drill = isDrill(a.move), spent = drill && a.drills + 1 >= DRILL_MAX;
  const last = spent || blowAt(a, m) >= (m.hits ?? 1) - 1;
  // the end of an ultimate is in his hands: the world waits for the right keys
  if (last && (m.cost ?? 0) >= 2000 && (g.qteFor === i || g.qteFor === 2) && !g.qte && a.combo > 0 && !blocks(g, d, m)) {
    const n = m.cost! >= 3000 ? 5 : 3; g.qte = { who: i, move: a.move, keys: Array.from({ length: n }, () => (rand(g, 2) ? ATK : SPC)), at: 0, t: -QTE_LEAD, hits: 0, over: false };
    g.events.push({ type: 'qte', who: i, x: d.x, y: d.y, move: 'start' }); return;
  }
  const bonus = g.qte && g.qte.hits === g.qte.keys.length ? QTE_ALL : 0; g.qte = null;
  a.struck = blowAt(a, m) + 1; a.landed = true;
  const dm = moveOf(d);
  // he swung first, the other one a moment later: the blow stops dead, the attacker reels, and the answer is free
  if (parries(d, a, m, met)) {
    turned(g, i, x, hitY); return;
  }
  // Fud's counter stance: parried, and answered
  if (dm?.counter && d.frame > dm.startup && d.frame <= dm.startup + dm.active) {
    d.move = ''; set(d, 'attack'); d.move = '5JJJ'; d.frame = ROSTER[d.char]!.moves['5JJJ']!.startup;
    d.struck = 0; d.landed = true;
    a.hp = Math.max(0, a.hp - dm.counter.riposte);
    set(a, 'airHit'); a.vy = 60; a.vx = -26 * a.facing; a.y = Math.max(a.y, 1); a.juggle = JUGGLE_MAX - 2;
    d.combo = 1; d.comboDamage = dm.counter.riposte;
    gain(d, 300); earn(d, 160); earn(a, -80);
    g.hitstop = 28;
    g.events.push({ type: 'counter', who: 1 - i, x, y: hitY, heavy: true, damage: dm.counter.riposte });
    return;
  }
  if (blocks(g, d, m)) {
    // a guard costs nothing and ends it: whatever was coming next does not, the attacker is thrown back a step, and his blade stays down
    // long enough for the other one to answer or walk away. Hammering on a guard gets nobody anywhere
    const big = !!m.fx || !!m.cost;
    a.stopped = true; a.taps = ''; a.buffer = 0;
    set(d, 'block'); d.stun = m.blockstun; d.push = (m.push * a.facing) >> 1; d.cool = 0;
    gain(a, 40); gain(d, 60); earn(a, -40); earn(d, 20);
    g.hitstop = Math.max(g.hitstop, big ? 16 : 10);
    g.events.push({ type: 'block', who: i, x, y: hitY, move: a.move, heavy: big, dir: a.facing });
    if (!m.cost) { set(a, 'recoil'); a.stun = m.blockstun + (big ? 24 : 15); a.vx = 0; a.cool = a.stun + GUARD_WAIT; a.push = -GUARD_THROW * a.facing; a.extra = 0; if (a.y > 0) { a.vx = -20 * a.facing; a.vy = Math.min(a.vy, 20); } }
    d.habits.blocked = (d.habits.blocked ?? 0) + 1;
    return;
  }
  // one of its blows is home: the rest cannot be stopped
  if (m.cost && m.cost >= 3000) g.warded = false;
  const ready = !m.cost && !m.travel && !spent && a.y === 0 && d.y === 0 && a.combo === 0 && a.struck === 1 && (free(d) || d.state === 'dash') && d.cool <= PARRY_LATE && d.sinceA > PARRY_FRESH && d.sinceK > PARRY_FRESH;
  const before = ready ? JSON.parse(JSON.stringify(g.f)) as [Fighter, Fighter] : null;
  a.combo++; a.blown = spent; a.drills = spent || !drill ? 0 : a.drills + 1;
  const dmg = scaled(Math.max(1, Math.trunc(((last && m.finish ? m.finish : m.damage) * freshness(a, m) * (g.glow ? GLOW_HIT : 100) * g.take[1 - i]!) / 1000000)), a.combo) + bonus;
  if (last && m.fx) a.stale = [...a.stale, a.move].slice(-4);
  a.comboDamage += dmg;
  d.hp = Math.max(0, d.hp - dmg);
  g.late = before && d.hp > 0 ? { who: 1 - i, t: PARRY_LATE, f: before, x, y: hitY, damage: dmg } : null;
  gain(a, 60 + (dmg >> 1)); gain(d, 40);
  // something new is worth three times the same thing again
  const worth = !last ? 14 : m.cost ? 160 : m.fx ? 130 : 70;
  earn(a, (a.recent.includes(a.move) ? Math.trunc(worth / 3) : worth) + Math.min(40, a.combo * 5));
  if (last) { a.recent = [...a.recent, a.move].slice(-3); earn(d, m.fx || m.cost ? -70 : -35); }
  g.hitstop = Math.max(g.hitstop, freezeFor(m, last));
  const heavy = last && (m.hitstop >= 12 || !!m.launch);
  g.events.push({ type: 'hit', who: i, x, y: hitY, heavy, last, damage: dmg, move: a.move, trail: m.trail, dir: a.facing });
  // caught in the middle of a super: that is the end of it, and everybody should know
  if (d.state === 'attack' && dm?.cost) g.events.push({ type: 'broke', who: i, x, y: hitY, move: d.move, heavy: dm.cost >= 2000, dir: a.facing });
  d.habits.hitBy = (d.habits.hitBy ?? 0) + 1;
  if (d.hp <= 0) {
    set(d, 'ko'); d.vy = 92; d.vx = 52 * a.facing; d.y = Math.max(d.y, 1);
    g.events.push({ type: 'ko', who: i, x: d.x, y: d.y, heavy: true });
    g.hitstop = 60;
    return;
  }
  if (spent) {
    // they turn over in the air, land on their feet and are free; he is not
    d.juggle = 0; d.walled = d.bounce = false; a.taps = ''; a.buffer = 0; a.extra = 0; a.stopped = false; set(a, 'recoil'); a.move = ''; a.stun = WINDED; a.cool = WINDED + 8; a.vx = 0; a.push = -30 * a.facing;
    set(d, 'air'); d.move = ''; d.y = Math.max(d.y, 1); d.vy = 74; d.vx = 40 * a.facing; d.tumble = TUMBLE; d.airAttack = true; d.airJumped = d.airDashed = true; d.safe = 34; d.stun = 0; d.crouching = false; d.buffer = 0; d.cool = 0;
    g.events.push({ type: 'spent', who: i, x: a.x, y: a.y, dir: a.facing });
    return;
  }
  const inAir = d.y > 0 || d.state === 'airHit';
  if (!last) {
    // held in the storm until its last blow
    if (inAir) { set(d, 'airHit'); d.vy = 22; d.vx = 0; d.y = Math.max(d.y, 1); }
    else { set(d, 'hit'); d.stun = 26; d.push = m.push * a.facing; }
    return;
  }
  // both off the ground: a plain cut holds the two of them up there, a little lower each time
  if (inAir && a.y > 0 && !m.dive && !m.fx && !m.hop) {
    const up = m.launch ? m.launch.vy : 46;
    set(d, 'airHit'); d.bounce = false; d.juggle++;
    d.vy = Math.max(24, up - d.juggle * 2); d.vx = 12 * a.facing; d.y = Math.max(d.y, 1);
    a.vy = m.launch ? 74 : 58; a.vx = Math.trunc((d.x - a.x - 600 * a.facing) / 16) + 12 * a.facing;
    return;
  }
  if (m.launch || inAir) {
    set(d, 'airHit');
    const l = m.launch ?? { vx: 14, vy: 36 };
    // hitstun shrinks with the juggle: each air hit lifts less
    const lift = l.vy < 0 ? l.vy : Math.max(20, l.vy - d.juggle * 6);
    d.bounce = !!m.bounce;
    if (m.bounce && d.y < 200) d.y = 200;
    d.vy = lift; d.vx = l.vx * a.facing; d.y = Math.max(d.y, 1);
    d.juggle += inAir ? 2 : 1;
  } else if (m.knockdown && a.combo >= 1 && m.level === 'low') {
    set(d, 'airHit'); d.vy = 30; d.vx = 8 * a.facing; d.y = 1; d.juggle = JUGGLE_MAX - 3;
  } else {
    set(d, 'hit'); d.stun = Math.max(8, m.hitstun - Math.max(0, a.combo - 3) * 2);
    d.push = shove(g, m.push) * a.facing;
  }
}

/** One frame of the keys at the end of an ultimate. The right one in time is a blow; anything else lets them fall. */
function finish(g: Game, inputs: [number, number]) {
  const q = g.qte!, p = g.f[q.who]!, d = g.f[1 - q.who]!, pressed = inputs[q.who]! & ~p.prev & (ATK | SPC);
  g.f.forEach((f, i) => { f.prev = inputs[i]!; f.buffer = 0; f.taps = ''; });
  q.t++;
  const say = (move: string) => g.events.push({ type: 'qte', who: q.who, x: d.x, y: d.y + 1000, move, dir: p.facing });
  if (pressed === q.keys[q.at]) {
    q.hits++; q.at++; q.t = -QTE_STOP; d.hp = Math.max(1, d.hp - QTE_HIT); p.comboDamage += QTE_HIT; p.combo++; g.hitstop = QTE_STOP;
    if (q.at >= q.keys.length) { q.over = true; say('all'); } else say('hit');
  } else if ((pressed && q.t >= QTE_SAFE) || q.t > QTE_BEAT) { q.over = true; say('miss'); }
}

/** Advance one frame. Inputs are bit masks for each player. */
export function step(g: Game, inputs: [number, number]) {
  g.events = [];
  g.frame++;
  g.phaseFrame++;
  if (g.phase === 'intro') {
    if (g.phaseFrame === 1) g.events.push({ type: 'round', who: g.round, x: 0, y: 0 });
    if (g.phaseFrame >= 100) { g.phase = 'fight'; g.phaseFrame = 0; g.events.push({ type: 'fight', who: 0, x: 0, y: 0 }); }
    for (let i = 0; i < 2; i++) { g.f[i]!.prev = inputs[i]!; }
    return;
  }
  if (g.freeze > 0) {
    // the super's owner poses; nobody else moves
    g.freeze--;
    return;
  }
  // the keys at the end of an ultimate are heard through the stop of the one before
  if (g.qte && !g.qte.over) { if (g.hitstop > 0) g.hitstop--; finish(g, inputs); return; }
  if (g.late && turnLate(g, inputs)) return;
  if (g.hitstop > 0) {
    g.hitstop--;
    // inputs still buffer during hitstop
    for (let i = 0; i < 2; i++) readInput(g, i, inputs[i]!);
    return;
  }
  if (g.qte && g.f[g.qte.who]!.state !== 'attack') g.qte = null;
  const fighting = g.phase === 'fight', ranks = g.f.map(rankOf);
  for (let i = 0; i < 2; i++) {
    const input = fighting ? inputs[i]! : 0;
    readInput(g, i, input);
    if (fighting) act(g, i, input);
    // the round is over: whoever was walking stands, nobody glides on
    else { const p = g.f[i]!; p.buffer = 0; if (free(p)) { if (p.state !== 'idle') set(p, 'idle'); p.vx = 0; p.crouching = false; } else if (p.state === 'win') p.vx = 0; }
  }
  for (let i = 0; i < 2; i++) physics(g, i, fighting ? inputs[i]! : 0);
  // whoever got free on this very frame is already guarding, if that is what is held
  if (fighting) g.f.forEach((p, i) => { if (free(p) && !p.blocking && holdsBack(inputs[i]!, p.facing)) p.blocking = true; });
  separate(g);
  if (fighting) {
    resolveHits(g);
    g.f.forEach((p, i) => {
      // style runs out all the time: slowly while blows land, fast once he stops
      if (++p.drillAge > DRILL_REST) p.drills = 0;
      if (g.glow) p.style = 1000;
      else if (p.style > 0) p.style = Math.max(0, p.style - (++p.calm > STYLE_CALM ? 1 : g.frame % 3 ? 0 : 1));
      const r = rankOf(p); if (r !== ranks[i]) g.events.push({ type: 'rank', who: i, x: p.x, y: p.y, move: String(r), heavy: r > ranks[i]! });
    });
  }
  if (g.training) for (const p of g.f) if (p.state === 'idle' && p.hp < ROSTER[p.char]!.hp) p.hp = ROSTER[p.char]!.hp, p.meter = MAX_METER;
  if (fighting && g.glow && g.hitstop === 0) for (const p of g.f) gain(p, GLOW_GAIN);
  if (fighting) {
    if (!g.training) g.timer = Math.max(0, g.timer - 1);
    const [a, b] = g.f;
    if (a.hp <= 0 || b.hp <= 0 || g.timer === 0) {
      g.phase = 'ko'; g.phaseFrame = 0;
      const w = a.hp === b.hp ? -1 : a.hp > b.hp ? 0 : 1;
      g.winner = w;
      if (w >= 0) g.wins[w as 0 | 1]++;
      if (g.timer === 0) g.events.push({ type: 'ko', who: w, x: 0, y: 0 });
    }
  } else if (g.phase === 'ko') {
    const w = g.winner;
    if (w >= 0 && g.phaseFrame > 60 && free(g.f[w]!)) { set(g.f[w]!, 'win'); g.f[w]!.vx = 0; g.f[w]!.push = 0; }
    if (g.phaseFrame >= 200) {
      if (g.wins[0] >= g.need || g.wins[1] >= g.need) { g.phase = 'over'; g.phaseFrame = 0; }
      else nextRound(g);
    }
  }
}

function nextRound(g: Game) {
  const chars = g.f.map((p) => p.char) as [CharId, CharId];
  const meters = g.f.map((p) => p.meter);
  const habits = g.f.map((p) => p.habits), style = g.f.map((p) => p.style >> 1);
  g.round++;
  g.f = [fighter(chars[0], -1400, 1), fighter(chars[1], 1400, -1)];
  g.f.forEach((p, i) => { p.meter = g.glow ? MAX_METER : meters[i]!; p.habits = habits[i]!; p.style = g.glow ? 1000 : style[i]!; });
  g.timer = ROUND_TIME * 60; g.phase = 'intro'; g.phaseFrame = 0; g.winner = -1; g.hitstop = 0; g.freeze = 0;
}

/** A plain hash of the state, for determinism tests. */
export function hash(g: Game): number {
  const s = JSON.stringify({ ...g, events: [] });
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}
