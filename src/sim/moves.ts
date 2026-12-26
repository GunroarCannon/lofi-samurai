// Moves are data. 1000 units = 1 m, 60 frames = 1 s. All numbers are starting values to tune.
import type { Dir } from './input';

/** A rectangle relative to the fighter's feet: x is forward from the body centre, y is up. */
export interface Box { x: number; y: number; w: number; h: number }

export type Level = 'high' | 'mid' | 'low' | 'overhead';
/** Which slash trail the view draws for the move. */
export type Trail = 'h' | 'rise' | 'low' | 'thrust' | 'slam' | 'back' | 'spin' | 'none';

export interface Move {
  /** Clip slot the view plays (Mixamo slot names in tools/mixamo/swords.json). */
  clip: string;
  startup: number; active: number; recovery: number;
  damage: number; hitstun: number; blockstun: number; hitstop: number;
  /** Speed the defender is pushed away with, on hit and on block (units per frame, decays). */
  push: number;
  box: Box; level: Level; trail: Trail;
  /** Forward speed while winding up and striking; negative steps back. */
  advance?: number;
  /** A shot: the box flies forward this far every active frame. It is gone when the move is, or when she is hit. */
  travel?: number;
  /** Air moves: velocity set at the first active frame. */
  dive?: { vx: number; vy: number };
  /** On hit the defender flies: a launcher, or the end of a chain. */
  launch?: { vx: number; vy: number };
  knockdown?: boolean;
  /** Frames (from the first frame of the move) with no hurtbox. */
  invuln?: [number, number];
  /** Frames where only the upper body is untouchable (anti-airs). */
  upperInvuln?: [number, number];
  /** Pressing attack again during these frames goes to this move (only when this one connected or was blocked). */
  chain?: string;
  /** Once it has connected, any attack goes on to this one, turned toward them again (the rocket coming back for more). */
  pass?: string;
  /** Counter stance: a hit taken in the active frames is parried and answered. */
  counter?: { riposte: number };
  /** Meter cost (1000 = one bar). */
  cost?: number;
  /** A super: the screen freezes for its owner first. */
  superFreeze?: number;
  /** Several blows: active frames are split in this many hits. All but the last hold the opponent in place. */
  hits?: number;
  /** Damage of the last blow of several. */
  finish?: number;
  /** Every extra press of attack while it runs adds a blow, up to this many. */
  mash?: number;
  /** The opponent bounces off the floor once. */
  bounce?: boolean;
  /** Which stage effect the view plays with it (ice wall, spirit blade...). */
  fx?: string;
  /** Ends the move in the air (rising slashes): sets this vertical speed at the first active frame. */
  hop?: number;
}

export interface FighterDef {
  id: string; name: string;
  /** Standing hurtbox height and half width. */
  height: number; half: number;
  walk: number; back: number; dash: number; jumpV: number; jumpX: number;
  hp: number;
  /** Clip playback speed multiplier for shared clips: heavy fighters are slower. */
  tempo: number;
  ground: Record<Dir, string>;
  air: Record<Dir, string>;
  special: Record<Dir, string> & { air: string };
  /** Both attacks at once, by direction. The one that is held but not paid for falls back to a cheaper one. */
  supers: { n: string; f: string; d: string };
  /** Names of everything that is not a string. */
  names: Record<string, string>;
  strings: Str[];
  moves: Record<string, Move>;
  /** Never colder than this rank of style. */
  warm?: number;
  /** What the CPU likes to do from far away, for those who can. */
  far?: string[];
}

/**
 * A string of taps. a light attack, k heavy attack, _ a short wait, j up, d down, b back, x dash, p a parry (he swung just after the other one).
 * The third quick tap winds up for a moment before it cuts: a fourth tap in that moment turns it into the rush.
 */
export interface Str { keys: string; move: string; name: string; note: string }

/**
 * Style decides how long a string may run. Cold hands give one cut or two; the third cut, the crossing ones and the turns
 * come at the first rank, the rush and the big one at the second. Same buttons: the fight opens up by itself.
 */
export const NEEDS: Record<string, number> = { '5JJJ': 1, CROSS: 1, KK: 1, MOON: 1, RUSH: 1, KKK: 2, HEAVEN: 1, METEOR: 1 };
/** Style (0 to 1000) at which each rank begins. */
export const RANKS = [250, 550, 850] as const;
/** Several blows in one move: how many of them come out at a rank. Supers are paid for and always whole. */
export const blowsAt = (hits: number, rank: number) => Math.min(hits, [1, 2, 4, 99][rank]!);

/** The moves at the end of the tap strings: the same shapes for everyone, scaled to the fighter's strength and reach. */
function STRINGS(power: number, shorter: number): Record<string, Move> {
  const d = (n: number) => Math.round(n * power), w = (n: number) => n - shorter;
  return {
    // a a a a: a storm of cuts; mash for more
    RUSH: { clip: '5J', startup: 5, active: 30, recovery: 24, damage: d(12), finish: d(58), hitstun: 24, blockstun: 14, hitstop: 14, push: 16, box: { x: 0, y: 200, w: w(1450), h: 1300 }, level: 'mid', trail: 'spin', advance: 9, hits: 5, mash: 5, launch: { vx: 58, vy: 48 }, knockdown: true, fx: 'rush' },
    // a a _ a: hold the breath, then drop everything
    LATE: { clip: '5JJJ', startup: 13, active: 4, recovery: 24, damage: d(120), hitstun: 34, blockstun: 20, hitstop: 18, push: 16, box: { x: 100, y: 0, w: w(1400), h: 1900 }, level: 'overhead', trail: 'slam', advance: 20, launch: { vx: 14, vy: -60 }, bounce: true, knockdown: true, fx: 'quake' },
    // a j a: cut your way up with them
    SWALLOW: { clip: '8J', startup: 5, active: 7, recovery: 16, damage: d(70), hitstun: 34, blockstun: 14, hitstop: 11, push: 6, box: { x: -100, y: 300, w: w(1250), h: 1700 }, level: 'mid', trail: 'rise', hop: 124, advance: 16, launch: { vx: 18, vy: 132 }, fx: 'pillar' },
    // a j a a: and bring them down
    MOON: { clip: 'jJ', startup: 9, active: 20, recovery: 22, damage: d(110), hitstun: 34, blockstun: 18, hitstop: 18, push: 16, box: { x: -300, y: -700, w: w(1500), h: 1900 }, level: 'overhead', trail: 'slam', dive: { vx: 34, vy: -120 }, launch: { vx: 26, vy: -110 }, bounce: true, knockdown: true, fx: 'quake' },
    // a j j a: up, up again, and through them
    HEAVEN: { clip: '8J', startup: 5, active: 10, recovery: 18, damage: d(85), hitstun: 34, blockstun: 14, hitstop: 14, push: 6, box: { x: -300, y: -300, w: w(1500), h: 2500 }, level: 'mid', trail: 'rise', hop: 150, launch: { vx: 14, vy: 158 }, fx: 'pillar' },
    // a j j a a: all the way back down
    METEOR: { clip: 'jJ', startup: 10, active: 30, recovery: 24, damage: d(135), hitstun: 34, blockstun: 18, hitstop: 22, push: 16, box: { x: -400, y: -900, w: w(1700), h: 2500 }, level: 'overhead', trail: 'slam', dive: { vx: 26, vy: -190 }, launch: { vx: 22, vy: -170 }, bounce: true, knockdown: true, fx: 'quake' },
    // a d a: spikes out of the ground
    ROOT: { clip: '2J', startup: 12, active: 6, recovery: 24, damage: d(95), hitstun: 34, blockstun: 16, hitstop: 14, push: 12, box: { x: 100, y: 0, w: w(2500), h: 800 }, level: 'low', trail: 'low', advance: 6, launch: { vx: 8, vy: 92 }, knockdown: true, fx: 'spikes' },
    // b a a: step out, sheathe, one line across the whole screen
    IAI: { clip: '6J', startup: 16, active: 5, recovery: 26, damage: d(135), hitstun: 36, blockstun: 20, hitstop: 22, push: 20, box: { x: -200, y: 500, w: w(2600), h: 700 }, level: 'mid', trail: 'thrust', advance: 130, invuln: [10, 21], launch: { vx: 40, vy: 56 }, knockdown: true, fx: 'cut' },
    // parry, then a
    REPLY: { clip: '4J', startup: 4, active: 5, recovery: 18, damage: d(140), hitstun: 40, blockstun: 20, hitstop: 24, push: 24, box: { x: 0, y: 200, w: w(1600), h: 1300 }, level: 'mid', trail: 'h', advance: 60, launch: { vx: 60, vy: 60 }, knockdown: true, fx: 'cut' },
    // a k a: one cut down, one cut up, crossing on them
    CROSS: { clip: '5J', startup: 8, active: 12, recovery: 18, damage: d(50), finish: d(75), hitstun: 28, blockstun: 16, hitstop: 14, push: 8, box: { x: 0, y: 200, w: w(1400), h: 1400 }, level: 'mid', trail: 'spin', advance: 16, hits: 2, launch: { vx: 34, vy: 62 }, knockdown: true, fx: 'cross' },
    // k k: turn all the way round and swing again
    KK: { clip: 'K', startup: 11, active: 5, recovery: 20, damage: d(75), hitstun: 28, blockstun: 16, hitstop: 13, push: 22, box: { x: -300, y: 300, w: w(1700), h: 1000 }, level: 'mid', trail: 'spin', advance: 40, fx: 'whirl' },
    // k k k: the big one
    KKK: { clip: '5JJJ', startup: 17, active: 5, recovery: 28, damage: d(130), hitstun: 40, blockstun: 22, hitstop: 20, push: 24, box: { x: 0, y: 0, w: w(2100), h: 2000 }, level: 'overhead', trail: 'slam', advance: 26, launch: { vx: 30, vy: 84 }, knockdown: true, fx: 'giant' },
    // dash, k: under everything
    SLIDE: { clip: '2J', startup: 6, active: 12, recovery: 18, damage: d(80), hitstun: 28, blockstun: 12, hitstop: 13, push: 10, box: { x: -100, y: 0, w: w(1100), h: 420 }, level: 'low', trail: 'low', advance: 96, launch: { vx: 12, vy: 72 }, knockdown: true, fx: 'slide' },
  };
}

function named(...n: string[]): Str[] {
  return [
    { keys: 'aaa', move: '5JJJ', name: n[0]!, note: 'Launches. Needs one mark of style.' },
    { keys: 'aaaa', move: 'RUSH', name: n[1]!, note: 'One mark. Keep tapping for more hits.' },
    { keys: 'aa_a', move: 'LATE', name: n[2]!, note: 'Pause before the third tap. Floor bounce.' },
    { keys: 'aja', move: 'SWALLOW', name: n[3]!, note: 'Carries both into the air.' },
    { keys: 'ajaa', move: 'MOON', name: n[4]!, note: 'Air slam after the rise. One mark.' },
    { keys: 'ajja', move: 'HEAVEN', name: n[13]!, note: 'Jump twice, then cut. One mark.' },
    { keys: 'ajjaa', move: 'METEOR', name: n[14]!, note: 'Straight down from the top. One mark.' },
    { keys: 'ada', move: 'ROOT', name: n[5]!, note: 'Long range. Hits low.' },
    { keys: 'baa', move: 'IAI', name: n[6]!, note: 'Step back, then cut across the screen.' },
    { keys: 'xa', move: '6K', name: n[7]!, note: 'Attack out of a dash.' },
    { keys: 'pa', move: 'REPLY', name: n[8]!, note: 'Swing just after they do, then again. Heaviest single hit.' },
    { keys: 'aka', move: 'CROSS', name: n[9]!, note: 'Down, then up. One mark.' },
    { keys: 'kk', move: 'KK', name: n[10]!, note: 'Full turn. One mark.' },
    { keys: 'kkk', move: 'KKK', name: n[11]!, note: 'Slow. Huge. Hits high. Two marks.' },
    { keys: 'xk', move: 'SLIDE', name: n[12]!, note: 'Heavy out of a dash. Hits low.' },
  ];
}

const LOFI: FighterDef = {
  id: 'lofi', name: 'LOFI', height: 1750, half: 260,
  walk: 50, back: 40, dash: 205, jumpV: 126, jumpX: 50, hp: 1000, tempo: 1,
  ground: { n: '5J', f: '6J', b: '4J', u: '8J', d: '2J' },
  air: { n: 'j5J', f: 'j6J', b: 'j4J', u: 'j8J', d: 'j2J' },
  special: { n: '5K', f: '6K', d: '2K', b: '4K', u: '8K', air: 'jK' },
  supers: { n: 'L', f: 'L6', d: 'L2' },
  names: { '5K': 'Frost Slash', '6K': 'Ice Drill', '2K': 'Rising Frost', '4K': 'Cold Wake', '8K': 'Hail', jK: 'Icefall', L: 'Destiny Strike', L6: 'Blizzard', L2: 'Ice Age' },
  strings: named('Fang', 'Hundred Cuts', 'Avalanche', 'Rising Cut', 'Skyfall', 'Ice Root', 'Iai', 'Glacier Dash', 'Payback', 'Crosscut', 'Turnover', 'Headsman', 'Black Ice', 'Cloud Cutter', 'Avalanche Day'),
  moves: {
    '5J': { clip: '5J', startup: 6, active: 3, recovery: 10, damage: 45, hitstun: 17, blockstun: 12, hitstop: 8, push: 14, box: { x: 150, y: 700, w: 900, h: 600 }, level: 'high', trail: 'h', advance: 6, chain: '5JJ' },
    '5JJ': { clip: '5J', startup: 6, active: 3, recovery: 12, damage: 50, hitstun: 18, blockstun: 12, hitstop: 8, push: 16, box: { x: 150, y: 600, w: 950, h: 700 }, level: 'high', trail: 'h', advance: 10, chain: '5JJJ' },
    '5JJJ': { clip: '5JJJ', startup: 14, active: 4, recovery: 20, damage: 95, hitstun: 26, blockstun: 16, hitstop: 14, push: 30, box: { x: 150, y: 200, w: 1500, h: 1300 }, level: 'mid', trail: 'slam', advance: 24, launch: { vx: 44, vy: 58 }, knockdown: true, fx: 'fang' },
    '6J': { clip: '6J', startup: 11, active: 4, recovery: 18, damage: 80, hitstun: 22, blockstun: 14, hitstop: 11, push: 26, box: { x: 200, y: 800, w: 1250, h: 350 }, level: 'mid', trail: 'thrust', advance: 46 },
    '8J': { clip: '8J', startup: 7, active: 5, recovery: 24, damage: 70, hitstun: 24, blockstun: 12, hitstop: 10, push: 8, box: { x: 0, y: 700, w: 1150, h: 1500 }, level: 'mid', trail: 'rise', upperInvuln: [1, 12], launch: { vx: 10, vy: 126 } },
    '2J': { clip: '2J', startup: 9, active: 3, recovery: 20, damage: 60, hitstun: 22, blockstun: 12, hitstop: 9, push: 20, box: { x: 100, y: 0, w: 1100, h: 350 }, level: 'low', trail: 'low', advance: 8, knockdown: true },
    '4J': { clip: '4J', startup: 8, active: 3, recovery: 12, damage: 50, hitstun: 16, blockstun: 12, hitstop: 8, push: 18, box: { x: 100, y: 600, w: 900, h: 700 }, level: 'high', trail: 'back', advance: -40 },
    'j5J': { clip: 'jJ', startup: 6, active: 5, recovery: 10, damage: 55, hitstun: 18, blockstun: 12, hitstop: 9, push: 14, box: { x: 50, y: -150, w: 1050, h: 1350 }, level: 'overhead', trail: 'h' },
    'j6J': { clip: 'jJ', startup: 8, active: 8, recovery: 12, damage: 65, hitstun: 20, blockstun: 13, hitstop: 10, push: 16, box: { x: 100, y: -200, w: 900, h: 900 }, level: 'overhead', trail: 'slam', dive: { vx: 55, vy: -70 } },
    'j8J': { clip: 'jJ', startup: 6, active: 5, recovery: 12, damage: 55, hitstun: 20, blockstun: 12, hitstop: 9, push: 10, box: { x: -200, y: 700, w: 1000, h: 900 }, level: 'mid', trail: 'rise', launch: { vx: 12, vy: 98 } },
    'j2J': { clip: 'jJ', startup: 10, active: 10, recovery: 14, damage: 75, hitstun: 22, blockstun: 14, hitstop: 12, push: 12, box: { x: -250, y: -300, w: 700, h: 700 }, level: 'overhead', trail: 'slam', dive: { vx: 0, vy: -140 }, knockdown: true },
    'j4J': { clip: 'jJ', startup: 6, active: 5, recovery: 10, damage: 50, hitstun: 18, blockstun: 12, hitstop: 9, push: 14, box: { x: -1000, y: 200, w: 950, h: 800 }, level: 'overhead', trail: 'back' },
    // Frost Slash: a long wide arc of cold
    '5K': { clip: 'K', startup: 16, active: 6, recovery: 26, damage: 90, hitstun: 30, blockstun: 18, hitstop: 12, push: 34, box: { x: 200, y: 300, w: 1700, h: 1100 }, level: 'mid', trail: 'spin', advance: 10, knockdown: true, launch: { vx: 40, vy: 52 }, fx: 'wall' },
    // Glacier Dash: a dashing cut that passes most of the screen
    '6K': { clip: '6J', startup: 12, active: 10, recovery: 24, damage: 85, hitstun: 26, blockstun: 16, hitstop: 12, push: 20, box: { x: 0, y: 300, w: 900, h: 1100 }, level: 'mid', trail: 'thrust', advance: 95, invuln: [4, 14], fx: 'cut' },
    // Rising Frost: invulnerable anti-air
    '2K': { clip: '8J', startup: 5, active: 8, recovery: 34, damage: 100, hitstun: 30, blockstun: 16, hitstop: 13, push: 10, box: { x: -100, y: 600, w: 1000, h: 1700 }, level: 'mid', trail: 'rise', invuln: [1, 10], hop: 100, launch: { vx: 14, vy: 126 }, fx: 'pillar' },
    // Cold Wake: a leap back that leaves a blade of cold where he stood
    '4K': { clip: 'K', startup: 9, active: 6, recovery: 18, damage: 80, hitstun: 26, blockstun: 16, hitstop: 12, push: 26, box: { x: 200, y: 200, w: 2100, h: 900 }, level: 'mid', trail: 'back', advance: -90, invuln: [1, 8], launch: { vx: 30, vy: 40 }, knockdown: true, fx: 'wake' },
    // Hail: the sword points up and the sky answers, a sword's length away
    '8K': { clip: '8J', startup: 18, active: 18, recovery: 20, damage: 32, finish: 60, hitstun: 26, blockstun: 16, hitstop: 12, push: 4, box: { x: 900, y: 0, w: 1900, h: 2600 }, level: 'overhead', trail: 'rise', hits: 3, launch: { vx: 12, vy: 60 }, knockdown: true, fx: 'hail' },
    // Icefall: straight down out of a jump, spikes where he lands
    jK: { clip: 'jJ', startup: 7, active: 16, recovery: 16, damage: 90, hitstun: 30, blockstun: 16, hitstop: 14, push: 16, box: { x: -300, y: -500, w: 1200, h: 1200 }, level: 'overhead', trail: 'slam', dive: { vx: 46, vy: -150 }, launch: { vx: 22, vy: 70 }, knockdown: true, fx: 'dive' },
    // Blizzard: one bar. A storm that runs along the ground
    L6: { clip: 'K', startup: 12, active: 30, recovery: 24, damage: 26, finish: 80, hitstun: 40, blockstun: 20, hitstop: 14, push: 10, box: { x: 200, y: 0, w: 3600, h: 1700 }, level: 'mid', trail: 'spin', hits: 5, invuln: [1, 14], cost: 1000, superFreeze: 40, launch: { vx: 50, vy: 56 }, knockdown: true, fx: 'blizzard' },
    // Ice Age: three bars. Everything stops, he does not
    L2: { clip: 'L', startup: 12, active: 56, recovery: 46, damage: 40, finish: 260, hitstun: 70, blockstun: 26, hitstop: 24, push: 2, box: { x: -400, y: 0, w: 4200, h: 2600 }, level: 'mid', trail: 'spin', hits: 7, invuln: [1, 70], cost: 3000, superFreeze: 90, launch: { vx: 58, vy: 96 }, knockdown: true, fx: 'iceage' },
    // Destiny Strike: blue lightning, two bars
    'L': { clip: 'L', startup: 10, active: 40, recovery: 44, damage: 40, finish: 190, hitstun: 60, blockstun: 24, hitstop: 20, push: 6, box: { x: 0, y: 0, w: 2600, h: 2000 }, level: 'mid', trail: 'spin', advance: 14, invuln: [1, 50], cost: 2000, superFreeze: 74, launch: { vx: 52, vy: 84 }, knockdown: true, hits: 5, fx: 'destiny' },
    ...STRINGS(1, 0),
  },
};

const FUD: FighterDef = {
  id: 'fud', name: 'FUD', height: 1500, half: 260,
  walk: 46, back: 37, dash: 188, jumpV: 119, jumpX: 45, hp: 1080, tempo: 1.08,
  ground: { n: '5J', f: '6J', b: '4J', u: '8J', d: '2J' },
  air: { n: 'j5J', f: 'j6J', b: 'j4J', u: 'j8J', d: 'j2J' },
  special: { n: '5K', f: '6K', d: '2K', b: '4K', u: '8K', air: 'jK' },
  supers: { n: 'L', f: 'L6', d: 'L2' },
  names: { '5K': 'Fearless', '6K': 'Cane Drill', '2K': 'Paper Hands', '4K': 'Stop Loss', '8K': 'Moon', jK: 'Crash Dive', L: 'Fud Storm', L6: 'Margin Call', L2: 'Liquidation' },
  strings: named('Bad News', 'Panic Sell', 'Crash', 'Pump', 'Dump', 'Rug Pull', 'Short Squeeze', 'Market Order', 'Payback', 'Double Cross', 'Turnover', 'Wipeout', 'Trip Wire', 'To The Moon', 'Black Monday'),
  moves: {
    '5J': { clip: '5J', startup: 5, active: 3, recovery: 10, damage: 40, hitstun: 16, blockstun: 12, hitstop: 8, push: 14, box: { x: 150, y: 600, w: 800, h: 500 }, level: 'high', trail: 'h', advance: 6, chain: '5JJ' },
    '5JJ': { clip: '5J', startup: 6, active: 3, recovery: 12, damage: 45, hitstun: 17, blockstun: 12, hitstop: 8, push: 16, box: { x: 150, y: 500, w: 850, h: 600 }, level: 'high', trail: 'h', advance: 8, chain: '5JJJ' },
    '5JJJ': { clip: '5JJJ', startup: 14, active: 4, recovery: 20, damage: 85, hitstun: 24, blockstun: 16, hitstop: 13, push: 30, box: { x: 150, y: 200, w: 1350, h: 1200 }, level: 'mid', trail: 'slam', advance: 22, knockdown: true, launch: { vx: 42, vy: 55 }, fx: 'fang' },
    '6J': { clip: '6J', startup: 10, active: 4, recovery: 18, damage: 70, hitstun: 22, blockstun: 14, hitstop: 10, push: 24, box: { x: 200, y: 650, w: 1100, h: 300 }, level: 'mid', trail: 'thrust', advance: 40 },
    '8J': { clip: '8J', startup: 8, active: 5, recovery: 24, damage: 65, hitstun: 24, blockstun: 12, hitstop: 10, push: 8, box: { x: 0, y: 700, w: 1000, h: 1200 }, level: 'mid', trail: 'rise', upperInvuln: [1, 12], launch: { vx: 10, vy: 122 } },
    '2J': { clip: '2J', startup: 8, active: 3, recovery: 18, damage: 55, hitstun: 20, blockstun: 12, hitstop: 9, push: 18, box: { x: 100, y: 0, w: 1000, h: 300 }, level: 'low', trail: 'low', advance: 6, knockdown: true },
    '4J': { clip: '4J', startup: 8, active: 3, recovery: 12, damage: 45, hitstun: 16, blockstun: 12, hitstop: 8, push: 18, box: { x: 100, y: 500, w: 800, h: 600 }, level: 'high', trail: 'back', advance: -40 },
    'j5J': { clip: 'jJ', startup: 6, active: 5, recovery: 10, damage: 50, hitstun: 18, blockstun: 12, hitstop: 9, push: 14, box: { x: 50, y: -150, w: 950, h: 1250 }, level: 'overhead', trail: 'h' },
    'j6J': { clip: 'jJ', startup: 8, active: 8, recovery: 12, damage: 60, hitstun: 20, blockstun: 13, hitstop: 10, push: 16, box: { x: 100, y: -200, w: 800, h: 800 }, level: 'overhead', trail: 'slam', dive: { vx: 50, vy: -70 } },
    'j8J': { clip: 'jJ', startup: 6, active: 5, recovery: 12, damage: 50, hitstun: 20, blockstun: 12, hitstop: 9, push: 10, box: { x: -200, y: 600, w: 900, h: 800 }, level: 'mid', trail: 'rise', launch: { vx: 12, vy: 98 } },
    'j2J': { clip: 'jJ', startup: 10, active: 10, recovery: 14, damage: 70, hitstun: 22, blockstun: 14, hitstop: 12, push: 12, box: { x: -250, y: -300, w: 650, h: 650 }, level: 'overhead', trail: 'slam', dive: { vx: 0, vy: -140 }, knockdown: true },
    'j4J': { clip: 'jJ', startup: 6, active: 5, recovery: 10, damage: 45, hitstun: 18, blockstun: 12, hitstop: 9, push: 14, box: { x: -900, y: 200, w: 850, h: 700 }, level: 'overhead', trail: 'back' },
    // Fearless: he plants the cane and waits. Hit him in the window and he parries and answers.
    '5K': { clip: 'block', startup: 4, active: 26, recovery: 16, damage: 0, hitstun: 0, blockstun: 0, hitstop: 0, push: 0, box: { x: 0, y: 0, w: 0, h: 0 }, level: 'mid', trail: 'none', counter: { riposte: 110 } },
    // Market Order: a long lunging cane thrust
    '6K': { clip: '6J', startup: 14, active: 6, recovery: 26, damage: 90, hitstun: 26, blockstun: 16, hitstop: 12, push: 34, box: { x: 200, y: 600, w: 1500, h: 400 }, level: 'mid', trail: 'thrust', advance: 80, knockdown: true, launch: { vx: 40, vy: 44 }, fx: 'cut' },
    // Paper Hands: a quick low cane trip, safe if spaced
    '2K': { clip: '2J', startup: 10, active: 4, recovery: 18, damage: 70, hitstun: 26, blockstun: 12, hitstop: 10, push: 26, box: { x: 150, y: 0, w: 1300, h: 300 }, level: 'low', trail: 'low', advance: 20, knockdown: true },
    // Stop Loss: out, and a cane where he stood
    '4K': { clip: 'K', startup: 8, active: 5, recovery: 18, damage: 75, hitstun: 26, blockstun: 16, hitstop: 12, push: 28, box: { x: 200, y: 200, w: 1900, h: 900 }, level: 'mid', trail: 'back', advance: -95, invuln: [1, 8], launch: { vx: 32, vy: 38 }, knockdown: true, fx: 'wake' },
    // Moon: straight up, and it takes you along
    '8K': { clip: '8J', startup: 7, active: 10, recovery: 30, damage: 95, hitstun: 34, blockstun: 16, hitstop: 14, push: 8, box: { x: -200, y: 200, w: 1300, h: 2400 }, level: 'mid', trail: 'rise', invuln: [1, 9], hop: 112, launch: { vx: 10, vy: 138 }, knockdown: true, fx: 'pillar' },
    // Crash Dive
    jK: { clip: 'jJ', startup: 6, active: 16, recovery: 16, damage: 85, hitstun: 30, blockstun: 16, hitstop: 14, push: 16, box: { x: -300, y: -500, w: 1200, h: 1200 }, level: 'overhead', trail: 'slam', dive: { vx: 70, vy: -110 }, launch: { vx: 26, vy: 64 }, knockdown: true, fx: 'dive' },
    // Margin Call: one bar. A charge that does not stop at the first hit
    L6: { clip: 'K', startup: 10, active: 24, recovery: 26, damage: 30, finish: 85, hitstun: 40, blockstun: 20, hitstop: 14, push: 12, box: { x: 0, y: 200, w: 1500, h: 1300 }, level: 'mid', trail: 'thrust', hits: 4, advance: 74, invuln: [1, 20], cost: 1000, superFreeze: 40, launch: { vx: 60, vy: 54 }, knockdown: true, fx: 'charge' },
    // Liquidation: three bars
    L2: { clip: 'L', startup: 12, active: 60, recovery: 46, damage: 36, finish: 250, hitstun: 70, blockstun: 26, hitstop: 24, push: 2, box: { x: -400, y: 0, w: 4200, h: 2600 }, level: 'mid', trail: 'slam', hits: 6, invuln: [1, 74], cost: 3000, superFreeze: 90, launch: { vx: 54, vy: 92 }, knockdown: true, fx: 'liquidate' },
    // FUD Storm: a flurry of cane blows
    'L': { clip: 'L', startup: 10, active: 48, recovery: 40, damage: 32, finish: 170, hitstun: 60, blockstun: 24, hitstop: 16, push: 6, box: { x: 0, y: 0, w: 2400, h: 1900 }, level: 'mid', trail: 'spin', advance: 12, invuln: [1, 58], cost: 2000, superFreeze: 74, knockdown: true, launch: { vx: 48, vy: 80 }, hits: 6, fx: 'storm' },
    ...STRINGS(1.04, 40),
  },
};

/**
 * Every swing is a commitment. On top of the numbers above: a slower return to guard, and then a breather before the
 * next attack may start (you can already move, block and parry in it). Bigger moves pay more. Strings that connect skip
 * it, which is why hitting beats hammering the button.
 */
const isBig = (m: Move) => !!m.fx || !!m.cost;
export const breather = (m: Move) => (m.cost ? 40 : isBig(m) ? 30 : 16);
for (const f of [LOFI, FUD]) for (const m of Object.values(f.moves)) if (!m.cost && !m.counter) m.recovery += isBig(m) ? 8 : 5;

/** Lofi's rival: the same school of sword, faster feet, and everything he does is on fire. */
const TRYHARD: FighterDef = { ...LOFI, id: 'tryhard', name: 'TRY-HARD', walk: 56, dash: 222, hp: 1000,
  names: { '5K': 'Firewall', '6K': 'Fire Drill', '2K': 'Flare Up', '4K': 'No Rest', '8K': 'Ash Rain', jK: 'Crash Landing', L: 'No Chill', L6: 'Burnout', L2: 'Over-Leveraged' },
  strings: named('Flare', 'Grindset', 'Backdraft', 'Flash Point', 'Meteor', 'Eruption', 'Red Line', 'Fire Drill', 'Payback', 'Cross Burn', 'Wildfire', 'Overwork', 'Slow Burn', 'Afterburner', 'Impact') };

/** The same shapes in another body: stronger or lighter, sooner or later, longer or shorter. */
function remix(from: FighterDef, k: { hurt: number; start: number; back: number; reach: number; go: number; tall: number }): Record<string, Move> {
  return Object.fromEntries(Object.entries(from.moves).map(([id, m]) => [id, {
    ...m, startup: Math.max(4, m.startup + (m.cost ? 0 : k.start)), recovery: Math.max(8, m.recovery + k.back), damage: Math.round(m.damage * k.hurt), ...(m.finish ? { finish: Math.round(m.finish * k.hurt) } : {}),
    ...(m.advance ? { advance: Math.round(m.advance * k.go) } : {}), box: { ...m.box, w: Math.max(500, m.box.w + k.reach), h: Math.round(m.box.h * k.tall) },
  }]));
}

/** BLUB: a muscular fish on a wave, with a trident. Quick, long thrusts, light blows. */
const BLUB: FighterDef = { ...LOFI, id: 'blub', name: 'BLUB', height: 1850, half: 270, walk: 62, back: 54, dash: 236, jumpV: 132, jumpX: 58, hp: 930, tempo: 1.12,
  names: { '5K': 'Tidal Wall', '6K': 'Torpedo', '2K': 'Geyser', '4K': 'Backwash', '8K': 'Downpour', jK: 'Cannonball', L: 'King Tide', L6: 'Riptide', L2: 'The Deep' },
  strings: named('Splash', 'Hundred Forks', 'Undertow', 'Breach', 'Plunge', 'Whirlpool', 'Slipstream', 'Torpedo', 'Payback', 'Fork Lift', 'Spin Cycle', 'Big Wave', 'Bottom Feeder', 'Flying Fish', 'Belly Flop'),
  moves: remix(LOFI, { hurt: 0.9, start: -1, back: -4, reach: 180, go: 1.15, tall: 1 }) };

/** SUDENG: a hippo with a hammer. Slow to start, terrible to be under. */
const SUDENG: FighterDef = { ...LOFI, id: 'sudeng', name: 'SUDENG', height: 2050, half: 380, walk: 36, back: 28, dash: 158, jumpV: 112, jumpX: 36, hp: 1240, tempo: 0.9,
  names: { '5K': 'Ground Pound', '6K': 'Stampede', '2K': 'Up Yours', '4K': 'Sit Down', '8K': 'Rainmaker', jK: 'Belly Flop', L: 'Moo Deng', L6: 'Mud Slide', L2: 'Extinction' },
  strings: named('Stomp', 'Temper', 'Flatten', 'Uproot', 'Crater', 'Sinkhole', 'Wrecking Ball', 'Stampede', 'Payback', 'Left Right', 'Roundhouse', 'Demolition', 'Leg Sweep', 'When Hippos Fly', 'Extinction Event'),
  moves: remix(LOFI, { hurt: 1.14, start: 3, back: 7, reach: 200, go: 0.85, tall: 1.15 }) };

/** WALRUS: a champion in boxing gloves. He remembers how you fight. */
const WALRUS: FighterDef = { ...LOFI, id: 'walrus', name: 'WALRUS', height: 1900, half: 330, walk: 46, back: 42, dash: 196, jumpV: 120, jumpX: 42, hp: 1080, tempo: 1,
  names: { '5K': 'Haymaker', '6K': 'Straight Right', '2K': 'Uppercut', '4K': 'Lean Back', '8K': 'Blob Rain', jK: 'Dive Punch', L: 'Store and Retrieve', L6: 'Body Blow', L2: 'Total Recall' },
  strings: named('Hook', 'Flurry', 'Overhand', 'Lift Off', 'Slam Dunk', 'Low Blow', 'Pull Counter', 'Straight Right', 'I Saw That', 'Cross', 'Spinning Back Fist', 'Knockout', 'Slip Under', 'Rocket Punch', 'Elbow Drop'),
  moves: remix(LOFI, { hurt: 1, start: 0, back: 0, reach: -100, go: 1.08, tall: 1 }) };

/** BLAST GIRL: she keeps you out with blasts, and has fists and boots for whoever gets in. Light on her feet, easy to hurt. */
const BLAST: FighterDef = { ...LOFI, id: 'blast', name: 'BLAST GIRL', height: 1620, half: 240, walk: 55, back: 50, dash: 216, jumpV: 128, jumpX: 54, hp: 1040, tempo: 1.08, far: ['5K', '5K', '4K', '8K'],
  names: { '5K': 'Blaster', '6K': 'Rocket Ride', RIDE2: 'And Again', RIDE3: 'Loop The Loop', RIDE4: 'Barrel Roll', RIDE5: 'Final Approach', RIDE6: 'Crash Landing', '2K': 'Lift Off', '4K': 'Recoil', '8K': 'Pink Rain', jK: 'Boot Drop', L: 'Big Pink Laser', L6: 'Full Auto', L2: 'Overkill' },
  strings: named('Point Blank', 'Button Masher', 'Delayed Fuse', 'Blast Off', 'Touchdown', 'Landmine', 'Special Delivery', 'Rocket Ride', 'Return Fire', 'Double Tap', 'Hip Check', 'Big Bang', 'Slide Tackle', 'Second Stage', 'Re-entry') };
BLAST.moves = { ...remix(LOFI, { hurt: 0.96, start: 0, back: -1, reach: -60, go: 1.1, tall: 0.95 }),
  // Blaster: an open palm, and something pink on its way
  '5K': { clip: 'K', startup: 15, active: 24, recovery: 22, damage: 74, hitstun: 26, blockstun: 15, hitstop: 10, push: 26, box: { x: 250, y: 750, w: 450, h: 420 }, level: 'mid', trail: 'none', travel: 150, launch: { vx: 40, vy: 44 }, knockdown: true, fx: 'shot' },
  // Recoil: the shot throws her back
  '4K': { clip: 'K', startup: 10, active: 18, recovery: 24, damage: 62, hitstun: 24, blockstun: 14, hitstop: 10, push: 24, box: { x: 250, y: 650, w: 420, h: 420 }, level: 'mid', trail: 'none', travel: 150, advance: -62, invuln: [1, 8], launch: { vx: 34, vy: 38 }, knockdown: true, fx: 'shot' },
  // Pink Rain: up it goes, down it comes
  '8K': { ...LOFI.moves['8K']!, startup: 20, damage: 26, finish: 50, box: { x: 900, y: 0, w: 1700, h: 2600 }, trail: 'none', fx: 'rain' },
  // Special Delivery: a step back, then a small rocket right across the screen
  IAI: { clip: '6J', startup: 20, active: 22, recovery: 30, damage: 112, hitstun: 34, blockstun: 18, hitstop: 18, push: 22, box: { x: 250, y: 600, w: 620, h: 640 }, level: 'mid', trail: 'none', travel: 190, launch: { vx: 46, vy: 58 }, knockdown: true, fx: 'missile' },
  // Rocket Ride: in she gets, and through them
  '6K': { ...LOFI.moves['6K']!, startup: 12, active: 14, recovery: 22, damage: 96, invuln: [3, 22], box: { x: 0, y: 250, w: 1500, h: 1000 }, trail: 'none', advance: 112, launch: { vx: 26, vy: 92 }, knockdown: true, pass: 'RIDE2', fx: 'ride' },
  // and as long as somebody keeps pressing, the rocket turns round and comes back for them
  ...Object.fromEntries([2, 3, 4, 5].map((n): [string, Move] => [`RIDE${n}`, { clip: 'K', startup: 11, active: 13, recovery: 20, damage: 26, hitstun: 30, blockstun: 14, hitstop: 8, push: 10, box: { x: -350, y: 200, w: 1850, h: 2900 }, level: 'mid', trail: 'none', advance: 104, invuln: [1, 24], launch: { vx: 8, vy: 100 + n * 8 }, knockdown: true, pass: `RIDE${n + 1}`, fx: 'ride' }])),
  RIDE6: { clip: 'K', startup: 16, active: 12, recovery: 30, damage: 84, hitstun: 40, blockstun: 18, hitstop: 20, push: 16, box: { x: -400, y: 0, w: 2000, h: 3100 }, level: 'mid', trail: 'none', advance: 92, invuln: [1, 28], launch: { vx: 22, vy: -90 }, knockdown: true, fx: 'ride' },
  // Lift Off: the rocket comes up out of the floor with her in it, and takes them along
  '2K': { ...LOFI.moves['2K']!, damage: 88, box: { x: -150, y: 300, w: 1000, h: 1900 }, trail: 'none', hop: 118, fx: 'ride' },
  // Second Stage: straight up with them on the nose. Re-entry: and straight back down
  HEAVEN: { ...LOFI.moves.HEAVEN!, damage: 75, trail: 'none', fx: 'ride' },
  METEOR: { ...LOFI.moves.METEOR!, damage: 119, trail: 'none', fx: 'ride' },
  // Hip Check: excuse me
  KK: { ...LOFI.moves.KK!, damage: 72, box: { x: -100, y: 200, w: 1300, h: 1100 }, trail: 'none', advance: 52, launch: { vx: 62, vy: 40 }, knockdown: true, fx: 'bump' },
  // Point Blank: the hand is already on them when it goes off
  '5JJJ': { ...LOFI.moves['5JJJ']!, damage: 84, box: { x: 100, y: 300, w: 1350, h: 1100 }, trail: 'none', fx: 'boom' },
  // Full Auto: one bar. Both hands
  L6: { ...LOFI.moves.L6!, active: 40, hits: 8, damage: 14, finish: 72, box: { x: 200, y: 200, w: 3800, h: 1500 }, trail: 'none', fx: 'auto' },
  // Big Pink Laser: two bars
  L: { ...LOFI.moves.L!, damage: 36, finish: 176, advance: undefined, box: { x: 100, y: 200, w: 4000, h: 1500 }, trail: 'none', fx: 'laser' },
  // Overkill: three bars, from everywhere at once
  L2: { ...LOFI.moves.L2!, damage: 37, finish: 240, trail: 'none', fx: 'overkill' } };

/** BEAR: a bear market that wants to sleep. Slow paws, long arms, and everything ends on the floor, prices first. */
const BEAR: FighterDef = { ...LOFI, id: 'bear', name: 'BEAR', height: 2300, half: 390, walk: 34, back: 27, dash: 166, jumpV: 110, jumpX: 36, hp: 1290, tempo: 0.86,
  names: { '5K': 'Through The Floor', '6K': 'Short Squeeze', '2K': 'Dead Cat Bounce', '4K': 'Bear Trap', '8K': 'Short From The Top', jK: 'Free Fall', L: 'Bear Market', L6: 'Liquidation', L2: 'Down To Zero' },
  strings: named('Red Candle', 'Heavy Selling', 'Slow Bleed', 'Stop Hunt', 'Support Broken', 'New Low', 'Long Wick', 'Short Squeeze', 'Overbought', 'Double Top', 'Head And Shoulders', 'Crypto Winter', 'Downtrend', 'Sideways Market', 'Exit Liquidity'),
  moves: remix(LOFI, { hurt: 1.16, start: 3, back: 7, reach: 120, go: 0.86, tall: 1.2 }) };
// down they go, and up they bounce
BEAR.moves['5K'] = { ...BEAR.moves['5K']!, clip: '5JJJ', damage: 108, box: { x: 0, y: 0, w: 1750, h: 2200 }, level: 'overhead', trail: 'slam', launch: { vx: 16, vy: -80 }, bounce: true, fx: 'quake' };

// ---- second forms: the same body in other colours, with another temper and a few moves of its own
/** FOMO: Fud, once prices go up. He no longer waits for you to come to him. */
const FOMO: FighterDef = { ...FUD, id: 'fomo', name: 'FOMO', walk: 58, back: 34, dash: 226, hp: 1000,
  names: { '5K': 'All In', '6K': 'Market Buy', '2K': 'Buy The Dip', '4K': 'Second Thoughts', '8K': 'To The Top', jK: 'Falling Knife', L: 'Buy High', L6: 'Margin Call', L2: 'Sell Low' },
  strings: named('Green Candle', 'Panic Buy', 'Late Entry', 'Breakout', 'Bull Trap', 'Quick Flip', 'Front Run', 'Market Buy', 'Payback', 'Golden Cross', 'Turnover', 'Whole Portfolio', 'Slippage', 'God Candle', 'Rekt') };
FOMO.moves = { ...remix(FUD, { hurt: 0.92, start: -1, back: -2, reach: 0, go: 1.2, tall: 1 }),
  '5K': { clip: '6J', startup: 13, active: 15, recovery: 30, damage: 30, finish: 62, hitstun: 26, blockstun: 16, hitstop: 12, push: 14, box: { x: 0, y: 300, w: 1350, h: 900 }, level: 'mid', trail: 'thrust', hits: 3, advance: 62, launch: { vx: 44, vy: 50 }, knockdown: true, fx: 'cut' } };

/** DEEP BLUB: what lives under the river. He rains forks. */
const DEEP: FighterDef = { ...BLUB, id: 'deep', name: 'DEEP BLUB', walk: 52, dash: 214, hp: 1010,
  names: { ...BLUB.names, '5K': 'Pressure', '8K': 'Black Water', '6K': 'Angler', L: 'Full Fathom', L6: 'Cold Current', L2: 'No Light' },
  strings: named('Bite', 'Feeding Time', 'Sinker', 'Surface', 'Dive', 'Sea Floor', 'Lure', 'Angler', 'Payback', 'Two Hooks', 'Spin Cycle', 'Anchor', 'Bottom Feeder', 'Up For Air', 'The Bends') };
DEEP.moves = { ...remix(BLUB, { hurt: 1.1, start: 1, back: 2, reach: 80, go: 0.9, tall: 1 }), '5K': { ...BLUB.moves['8K']!, damage: 30, finish: 58 }, '8K': { ...BLUB.moves.ROOT!, recovery: BLUB.moves.ROOT!.recovery + 4 } };

/** HOT MUD: Sudeng, awake, before breakfast. */
const LAVA: FighterDef = { ...SUDENG, id: 'lava', name: 'HOT MUD', walk: 44, dash: 182, hp: 1150,
  names: { ...SUDENG.names, '5K': 'Wrong Side Of Bed', '2K': 'Heartburn', '8K': 'Morning Rain', L: 'No Breakfast', L6: 'Hot Mud', L2: 'Core Temperature' },
  strings: named('Grumble', 'Tantrum', 'Alarm Clock', 'Boil Over', 'Crater', 'Hot Spring', 'Wrecking Ball', 'Stampede', 'Payback', 'Left Right', 'Roundhouse', 'Volcano', 'Stubbed Toe', 'Lava Dome', 'Landslide') };
LAVA.moves = { ...remix(SUDENG, { hurt: 0.88, start: -1, back: -2, reach: -60, go: 1.15, tall: 1 }), '5K': { ...SUDENG.moves.ROOT!, box: { x: 0, y: 0, w: 2500, h: 1100 }, level: 'mid' } };

/** BACKUP: a copy of Walrus, kept somewhere safe. It remembers losing. */
const BACKUP: FighterDef = { ...WALRUS, id: 'backup', name: 'BACKUP', walk: 52, dash: 212, hp: 980,
  names: { ...WALRUS.names, '5K': 'Copy', '6K': 'Paste', '2K': 'Restore', '4K': 'Undo', '8K': 'Bit Rot', L: 'Redundancy', L6: 'Overwrite', L2: 'Full Restore' },
  strings: named('Diff', 'Bulk Upload', 'Checksum', 'Lift Off', 'Hard Reset', 'Corrupt Sector', 'Rollback', 'Paste', 'I Saw That Too', 'Merge', 'Revision', 'Delete All', 'Slip Under', 'To The Cloud', 'Crash Report') };
BACKUP.moves = { ...remix(WALRUS, { hurt: 0.94, start: -1, back: 0, reach: 0, go: 1.1, tall: 1 }), '4K': { ...WALRUS.moves.IAI!, recovery: WALRUS.moves.IAI!.recovery + 4 } };

/** TRY-HARDER: he has stopped holding back, and says so. Never cold. */
const HARDER: FighterDef = { ...TRYHARD, id: 'harder', name: 'TRY-HARDER', walk: 60, dash: 232, hp: 1040, warm: 1,
  names: { ...TRYHARD.names, '5K': 'White Heat', '6K': 'Double Shift', '4K': 'No Weekend', '8K': 'Overtime', L: 'Personal Best', L6: 'Second Wind', L2: 'Three Hundred Years' },
  strings: named('One More', 'Ten Thousand Hours', 'Last Rep', 'Next Level', 'Cooldown', 'Homework', 'Early Start', 'Double Shift', 'Payback', 'Extra Credit', 'Night Shift', 'Life Work', 'Leg Day', 'Personal Record', 'Burnout Landing') };
HARDER.moves = { ...remix(LOFI, { hurt: 0.98, start: 0, back: -2, reach: 40, go: 1.08, tall: 1 }), '5K': { ...LOFI.moves.KK!, hits: 3, active: 15, damage: 32, finish: 60, launch: { vx: 40, vy: 56 }, knockdown: true } };

/** The training dummy: a post with a bad quarter behind it. */
const DUMMY: FighterDef = { ...FUD, id: 'dummy', name: 'DUMMY', height: 1800, half: 260, walk: 40, hp: 1000 };

export const ROSTER: Record<string, FighterDef> = { lofi: LOFI, fud: FUD, blub: BLUB, sudeng: SUDENG, walrus: WALRUS, tryhard: TRYHARD, blast: BLAST, bear: BEAR, fomo: FOMO, deep: DEEP, lava: LAVA, backup: BACKUP, harder: HARDER, dummy: DUMMY };
/** Up and a heavy, up close: a short throw. Lower than up and a light, sooner over, and it hurts more. And the same again with both of them in the air. */
const POPS: Record<string, string> = { lofi: 'Cold Snap', blub: 'Splash Out', sudeng: 'Heave', walrus: 'Short Hook', tryhard: 'Kindling', blast: 'Pop', bear: 'Small Rally', lava: 'Hiccup', backup: 'Quick Save', harder: 'Warm-up' };
for (const f of Object.values(ROSTER)) {
  const up = f.moves['8J']!, over = f.moves.j8J!;
  if (f.moves[f.special.u]!.box.x >= 600) { f.moves.POP = { ...up, startup: up.startup + 1, recovery: up.recovery - 4, damage: Math.round(up.damage * 1.25), hitstun: 28, blockstun: 15, hitstop: 13, box: { x: -100, y: 250, w: up.box.w + 350, h: 1900 }, launch: { vx: 12, vy: 100 }, knockdown: true }; f.names = { ...f.names, POP: POPS[f.id] ?? 'Pop' }; }
  // whoever jumps after somebody still has his thumb on up: the first cut has to reach them beside him too, not only over his head
  f.moves.j8J = { ...over, box: { x: -200, y: -100, w: over.box.w + 100, h: over.box.h + 800 } };
  f.moves.jPOP = { ...over, startup: over.startup + 1, damage: Math.round(over.damage * 1.25), hitstop: 12, box: { x: -250, y: -100, w: over.box.w + 300, h: over.box.h + 900 }, launch: { vx: 12, vy: 84 } };
  // the other two heavies up there: a wide one across, and one that goes all the way round
  const flat = f.moves.j5J!, air = { x: -250, y: -300, w: flat.box.w + 350, h: flat.box.h + 700 };
  f.moves.jKA = { ...flat, startup: flat.startup + 1, damage: Math.round(flat.damage * 1.25), hitstop: 12, box: air };
  f.moves.jKC = { ...flat, startup: flat.startup + 2, damage: Math.round(flat.damage * 1.4), hitstop: 14, trail: 'spin', box: { ...air, x: -600, w: air.w + 400 } };
}
/** Everybody jumps like it is a film. */
for (const f of Object.values(ROSTER)) f.jumpV = Math.round(f.jumpV * 1.26);
/** Frames of the longest wait between two taps of a string, and how long a wait counts as a breath (_). */
export const STRING_GAP = 48, STRING_BREATH = 17;

/** The string these taps end in, of those this rank of style allows: the longest one wins. */
export function stringFor(def: FighterDef, taps: string, rank = 3): Str | undefined {
  let best: Str | undefined;
  for (const s of def.strings) if ((NEEDS[s.move] ?? 0) <= rank && (taps.endsWith(s.keys) || (s.keys.includes('k') && taps.replaceAll('_', '').endsWith(s.keys))) && (!best || s.keys.length > best.keys.length)) best = s;
  return best;
}

export type CharId = keyof typeof ROSTER;

export const moveLength = (m: Move) => m.startup + m.active + m.recovery;
