// What happens before anybody speaks: he walks there. Each chapter opens on a place, takes its time, and only then gets
// to the talking. Data first (who moves where, and from which side it is filmed), then the small machine that plays it.
import type { Lab } from './main';
import { FOLEY } from './foley';
import { LEGEND } from '../story';
import { Picture } from './picture';
import type { Shot } from './camera';
import type { Actor } from './dummy';
import { ROSTER } from '../sim/moves';

/** One thing a fighter does during an act. Places in metres; 0 is him, 1 is the other one. */
interface Doing {
  who: 0 | 1;
  /** Walk (or stand, if both are the same) from one place to another, starting after a wait. */
  from: number; to?: number; wait?: number;
  /** Height at the start and the end: out of the water, out of the ice. */
  y?: [number, number];
  /** Something else than walking: lie there, get up, look away. */
  as?: 'lie' | 'rise' | 'away' | 'drop';
  /** Comes down from this high (metres), and lands. */ fall?: number;
  /** Metres a second, if not his usual pace. */ pace?: number;
  /** Away from the viewer, from here to there (metres): out through the gate. */ deep?: [number, number];
  /** Stands this much nearer to the viewer (metres). */ near?: number;
  /** Sneaks off to the left at this pace: two steps, stop, listen, two steps. */ tiptoe?: number;
}
export interface Act { secs: number; shot: Shot; do: Doing[]; /** The words under a picture; without any, the last ones stay. */ say?: string; /** What is heard or seen at the start of it. */ cue?: (s: Scene) => void; /** What it sounds like (see foley.ts). */ heard?: ((s: Scene) => void) | null; /** Every frame of it. */ tick?: (s: Scene, t: number) => void }

/** Seconds a fall takes. */
const FALL = 0.62;
const PACE = 1.15;   // metres a second: nobody is in a hurry
const walkFor = (secs: number, end: number): Pick<Doing, 'from' | 'to'> => ({ from: end - secs * PACE, to: end });
const walkIn = (secs: number, end: number): Pick<Doing, 'from' | 'to'> => ({ from: end + secs * PACE, to: end });
const stay = (who: 0 | 1, at: number, more: Partial<Doing> = {}): Doing => ({ who, from: at, ...more });

/** The end of every walk is where the talk begins. */
const HERE = -0.85, THERE = 0.85;

export const OPENING: Record<string, Act[]> = {
  // he thaws. It cracks where he pushes, once, twice, and then there is no ice
  fud: [
    { secs: 4.4, shot: { eye: [2.0, 3.3, 7.4], eye2: [0.5, 1.35, 4.5], look: [0.1, 1.5, 0], look2: [-0.55, 1.15, 0], fov: 38, fov2: 35, secs: 4.4, ease: 'both' }, do: [stay(0, HERE), { who: 1, ...walkIn(4.4, 1.9) }], cue: (s) => { s.l.capsule.set(HERE, 1); s.drip(4.4); }, tick: (s, t) => { s.l.capsule.frost = 1 - 0.42 * Math.max(0, t - 0.8) / 3.6; } },
    { secs: 3.4, shot: { eye: [0.15, 1.42, 2.15], eye2: [-0.2, 1.46, 1.75], look: [-0.78, 1.36, 0], fov: 36, fov2: 33, roll: 0.05, roll2: -0.01, secs: 3.4, ease: 'both' }, do: [stay(0, HERE), stay(1, 1.9)], cue: (s) => { s.drip(3.4); s.knock(1.0, 0.3); s.knock(2.0, 0.58); s.knock(2.85, 0.92); }, tick: (s, t) => { s.l.capsule.frost = Math.max(0, 0.58 - 0.3 * t); } },
    { secs: 3.6, shot: { eye: [0.9, 0.62, 3.9], eye2: [1.35, 1.0, 4.3], look: [-0.55, 0.95, 0], look2: [-0.05, 1.05, 0], fov: 40, fov2: 36, secs: 3.6, ease: 'out' }, do: [stay(0, HERE, { as: 'drop' }), { who: 1, from: 1.9, to: THERE, wait: 1.9 }], cue: (s) => s.shatter() },
  ],
  // the river: a long way across, one step at a time
  blub: [
    { secs: 4.8, shot: { eye: [-4.6, 0.42, 9.8], eye2: [-3.0, 0.62, 8.8], look: [-4.4, 1.5, 0], look2: [-2.9, 1.35, 0], fov: 40, secs: 4.8, ease: 'line' }, do: [{ who: 0, ...walkFor(4.8, -3.6) }, stay(1, THERE, { y: [-4, -4] })] },
    { secs: 3.0, shot: { on: 0, eye: [1.05, 0.2, 1.75], eye2: [0.75, 0.24, 1.6], look: [0.1, 0.24, 0], fov: 36, roll: -0.03, roll2: 0.01, secs: 3.0, ease: 'line' }, do: [{ who: 0, ...walkFor(3.0, -2.2) }, stay(1, THERE, { y: [-4, -4] })] },
    { secs: 3.0, shot: { on: 0, eye: [2.7, 1.12, 1.9], eye2: [1.7, 1.3, 1.5], look: [0.05, 1.32, 0], fov: 32, fov2: 30, secs: 3.0, ease: 'line' }, do: [{ who: 0, ...walkFor(2.1, HERE) }, stay(1, THERE + 0.5, { y: [-4, -4] })] },
    { secs: 2.4, shot: { eye: [-2.6, 1.35, 2.7], eye2: [-2.3, 1.1, 3.1], look: [0.6, 0.6, 0], look2: [0.7, 1.15, 0], fov: 42, secs: 2.4 }, do: [stay(0, HERE), stay(1, THERE, { y: [-2.4, 0], wait: 0.5 })], cue: (s) => s.later(0.5, () => s.burst(THERE)) },
  ],
  // the road: something large is standing in it
  sudeng: [
    { secs: 4.8, shot: { eye: [3.4, 0.55, 8.2], eye2: [1.9, 0.8, 7.0], look: [-0.9, 1.35, 0], look2: [-0.8, 1.2, 0], fov: 34, secs: 4.8, ease: 'both' }, do: [{ who: 0, ...walkFor(4.8, -2.0) }, stay(1, THERE)] },
    { secs: 2.8, shot: { eye: [0.4, 0.35, 2.7], eye2: [0.25, 1.35, 2.5], look: [0.85, 0.35, 0], look2: [0.8, 1.5, 0], fov: 38, secs: 2.8, ease: 'both' }, do: [{ who: 0, ...walkFor(1, HERE) }, stay(1, THERE)] },
  ],
  // the ring: he has been waiting, and is good at it
  // and then the ceiling opens
  walrus: [
    { secs: 2.6, shot: { on: 1, eye: [-1.4, 0.4, 4.4], eye2: [-0.9, 1.2, 2.5], look: [0, 0.8, 0], look2: [0, 1.4, 0], fov: 38, secs: 2.6, ease: 'both' }, do: [stay(0, HERE, { y: [9, 9] }), stay(1, THERE)] },
    { secs: 2.6, shot: { eye: [0.5, 0.55, 5.4], eye2: [0.35, 0.8, 4.8], look: [-0.2, 1.5, 0], look2: [-0.1, 1.05, 0], fov: 42, fov2: 38, secs: 2.6, ease: 'out' }, do: [stay(0, HERE, { fall: 6.5 }), stay(1, THERE)], cue: (s) => { s.l.sound.ice(0.8, 0.9); for (let i = 0; i < 9; i++) s.later(i * 0.06, () => s.l.fx.emit(new s.l.THREE.Vector3(HERE + (Math.random() - 0.5) * 0.7, 4.5, 0.1), 5, new s.l.THREE.Color('#cfefff'), 1.6, 0.16, 1.1, 10, 0.5)); s.later(FALL, () => { s.l.fx.dust(new s.l.THREE.Vector3(HERE, 0.05, 0.1), 30); s.l.fx.cracks(HERE, 5); s.l.fx.ink('ring', new s.l.THREE.Vector3(HERE, 0.3, 0.2), 0.5, 3, 0, 0.45, '#dff6ff'); s.l.viewOf(0).bend(0.55); s.l.sound.quake(); s.l.sound.slam(1, 0.7); s.l.director.shake(0.9); }); } },
  ],
  // the far shore: he climbs out of the lake, and somebody in a pink helmet is waiting
  blast: [
    { secs: 2.6, shot: { eye: [-2.7, 0.7, 3.0], eye2: [-2.3, 0.95, 3.6], look: [-0.7, 0.5, 0], look2: [-0.5, 1.1, 0], fov: 42, secs: 2.6 }, do: [stay(0, HERE, { y: [-2.4, 0], wait: 0.7 }), stay(1, 2.6)], cue: (s) => { s.l.fx.cracks(HERE, 5); s.l.sound.ice(0.9, 0.7); s.later(0.7, () => s.burst(HERE)); } },
    { secs: 2.4, shot: { eye: [0.35, 0.35, 2.4], eye2: [0.25, 1.3, 2.3], look: [1.75, 0.3, 0], look2: [1.35, 1.25, 0], fov: 40, secs: 2.4, ease: 'both' }, do: [stay(0, HERE), { who: 1, from: 2.6, to: THERE, wait: 0.2 }], cue: (s) => s.drip(2.4) },
  ],
  // the cave: something huge, awake
  bear: [
    { secs: 3.8, shot: { on: 0, eye: [-2.2, 1.3, 2.4], eye2: [-1.8, 1.45, 2.0], look: [0.9, 1.1, 0], fov: 40, secs: 3.8, ease: 'line' }, do: [{ who: 0, ...walkFor(3.4, HERE) }, stay(1, THERE + 0.4)] },
    { secs: 2.4, shot: { on: 1, eye: [-1.6, 0.4, 3.4], eye2: [-1.2, 0.8, 3.2], look: [0, 0.4, 0], look2: [0, 1.7, 0], fov: 42, secs: 2.4, ease: 'both' }, do: [stay(0, HERE), stay(1, THERE)] },
  ],
  // the stairs to the gate: him again, and not green
  again: [
    { secs: 3.4, shot: { eye: [3.0, 0.5, 5.6], eye2: [2.2, 0.8, 4.6], look: [-0.4, 1.2, 0], look2: [0, 1.0, 0], fov: 38, secs: 3.4, ease: 'both' }, do: [{ who: 0, ...walkFor(3.0, HERE) }, stay(1, THERE)] },
    { secs: 1.4, shot: { on: 1, eye: [-0.9, 1.05, 1.9], eye2: [-0.75, 1.08, 1.6], look: [0, 1.0, 0], fov: 34, fov2: 31, roll: 0.05, roll2: 0, secs: 1.4 }, do: [stay(0, HERE), stay(1, THERE)], cue: (s) => s.l.sound.swing(true) },
  ],
  // the gate: he is still practising
  tryhard: [
    { secs: 4.4, shot: { eye: [2.8, 0.3, 6.2], eye2: [2.1, 0.55, 5.0], look: [0.7, 1.7, 0], look2: [0.4, 1.3, 0], fov: 42, secs: 4.4, ease: 'both' }, do: [stay(0, -7), stay(1, THERE, { as: 'away' })], cue: (s) => { for (const [i, m] of ['5J', '5JJ', '5JJJ', '6J'].entries()) s.later(0.5 + i * 0.95, () => { s.l.pose(1, m); s.l.sound.swing(i > 1); }); } },
    { secs: 3.0, shot: { on: 0, eye: [1.7, 1.2, 2.0], eye2: [1.4, 1.3, 1.6], look: [0, 1.3, 0], fov: 34, fov2: 31, secs: 3.0, ease: 'line' }, do: [{ who: 0, ...walkFor(2.5, HERE) }, stay(1, THERE, { as: 'away' })] },
    { secs: 1.6, shot: { eye: [-2.2, 1.35, 2.5], eye2: [-2.0, 1.25, 2.8], look: [0.7, 1.15, 0], fov: 38, secs: 1.6 }, do: [stay(0, HERE), stay(1, THERE)] },
  ],
  harder: [
    { secs: 3.4, shot: { on: 1, eye: [-1.9, 0.25, 3.3], eye2: [-1.1, 0.6, 2.2], look: [0, 0.7, 0], look2: [0, 1.35, 0], fov: 44, fov2: 36, roll: -0.08, roll2: 0.02, secs: 3.4, ease: 'both' }, do: [stay(0, HERE), stay(1, THERE, { as: 'rise' })], cue: (s) => { s.later(0.9, () => s.l.fx.columns('fire', THERE, 1, 4, 2.4, 2.2, 0.8)); s.later(1.0, () => { s.l.sound.quake(); s.l.director.shake(0.7); }); } },
  ],
};

/** The market has nobody in it to fight: he only walks through. */
export const MARKET: Act[] = [{ secs: 4.6, shot: { eye: [-4.4, 1.15, 5.6], eye2: [-0.6, 1.1, 5.0], look: [-4.6, 1.15, 0], look2: [-0.9, 1.1, 0], fov: 36, secs: 4.6, ease: 'line' }, do: [{ who: 0, ...walkFor(4.6, HERE) }, stay(1, 40)] }];
/** He was standing on it. */
export const SINKING: Act[] = [
  { secs: 2.0, shot: { eye: [0.9, 1.2, 4.0], eye2: [0.5, 1.1, 3.2], look: [-0.5, 1.0, 0], fov: 38, secs: 2.0, ease: 'both' }, do: [stay(0, HERE), stay(1, 40)], cue: (s) => { for (const [i, at] of [0.35, 0.95, 1.5].entries()) s.later(at, () => { s.l.fx.cracks(HERE, 2.5 + i * 1.6); s.l.sound.ice(0.5 + i * 0.25, 1.2 - i * 0.2); s.l.director.shake(0.15 + i * 0.12); }); } },
  { secs: 1.9, shot: { eye: [0.5, 1.1, 3.6], eye2: [0.3, 0.8, 3.9], look: [-0.6, 0.8, 0], look2: [-0.7, 0.3, 0], fov: 40, secs: 1.9, ease: 'out' }, do: [stay(0, HERE, { y: [0, -3.4], wait: 0.12 }), stay(1, 40)], cue: (s) => { s.burst(HERE); s.l.sound.ice(1, 0.7); s.l.fx.frost(new s.l.THREE.Vector3(HERE, 0.4, 0.3), 40); } },
];

const cuts = (s: Scene, i: number, from = 0.5) => { for (const [k, m] of ['5J', '5JJ', '5JJJ', '6J'].entries()) s.later(from + k * 1.0, () => { s.l.pose(i, m); s.l.sound.swing(k > 1); }); };
/** Before anything, in black shapes on plain paper: what happened, one line under every picture. */
export const PROLOGUE: Act[] = [
  { secs: 4.6, say: LEGEND[0], shot: { eye: [0.7, 1.0, 7.4], eye2: [0.6, 1.0, 6.6], look: [0.55, 0.95, 0], fov: 34, secs: 4.6, ease: 'both' }, do: [stay(0, HERE), stay(1, 2.0, { as: 'away' })], cue: (s) => { s.l.picture.set(false, null); s.l.capsule.set(HERE, 0.25); s.l.pillow.put(HERE - 0.1, 1.5, -0.32, 0, 0.15, 1.35); cuts(s, 1); } },
  { secs: 2.8, shot: { eye: [0.3, 1.0, 5.6], look: [0, 0.95, 0], fov: 34, secs: 2.8, ease: 'both' }, do: [stay(0, HERE), { who: 1, from: 2.0, to: 0.42, wait: 0.1 }], cue: (s) => { s.later(1.65, () => { s.l.pose(1, '5J'); s.l.sound.swing(true); }); s.knock(1.95, 0.8); s.later(2.3, () => { s.l.sound.ice(0.8, 0.9); s.l.pillow.clear(); }); } },
  { secs: 2.6, shot: { eye: [0.3, 1.0, 5.6], eye2: [0.5, 1.0, 6.4], look: [0, 0.95, 0], look2: [0.4, 0.95, 0], fov: 34, secs: 2.6, ease: 'both' }, do: [stay(0, HERE), { who: 1, from: 0.42, to: 7.2, wait: 0.2, pace: 2.6 }], cue: (s) => { s.l.capsule.crack = 0; }, tick: (s) => s.carry(1) },
  { secs: 4.8, say: LEGEND[1], shot: { eye: [-0.85, 1.05, 5.2], eye2: [-0.85, 1.08, 4.4], look: [-0.85, 1.0, 0], fov: 34, secs: 4.8, ease: 'both' }, do: [stay(0, HERE), stay(1, 40)], cue: (s) => { s.l.pillow.clear(); s.l.capsule.set(HERE, 0.25); }, tick: (s, t) => { s.l.capsule.frost = 0.25 + 0.5 * Math.min(1, t / 4); } },
  { secs: 4.6, say: LEGEND[2], shot: { eye: [-0.8, 1.05, 5.0], eye2: [-0.8, 1.0, 5.6], look: [-0.8, 0.98, 0], fov: 34, secs: 4.6, ease: 'both' }, do: [stay(0, HERE), stay(1, 40)], cue: (s) => { s.l.capsule.set(HERE, 0.6); s.knock(0.8, 0.3); s.knock(1.7, 0.6); s.knock(2.4, 0.95); s.later(2.9, () => s.shatter()); } },
  { secs: 4.2, say: LEGEND[3], shot: { eye: [0.3, 1.0, 4.9], eye2: [0.1, 1.0, 4.4], look: [0, 0.95, 0], fov: 34, secs: 4.2, ease: 'both' }, do: [stay(0, 0), stay(1, 40)], cue: (s) => { s.l.capsule.clear(); s.l.picture.set(false, [0.9, 1.9, 1.7]); s.later(0.5, () => { s.l.pose(0, '8J', 9); s.l.sound.play('steel', { vol: 0.7, rate: 1.3 }); }); } },
  // one of them small, the other one near
  { secs: 5.0, say: LEGEND[4], shot: { eye: [0.4, 1.0, 6.6], eye2: [0.4, 1.0, 6.0], look: [0.3, 0.95, 0], fov: 34, secs: 5.0, ease: 'both' }, do: [stay(0, -1.5), stay(1, 1.7, { near: 2.2 })], cue: (s) => { s.l.picture.set(false, null); cuts(s, 1, 0.4); } },
  { secs: 5.0, say: LEGEND[5], shot: { eye: [0.9, 1.0, 9.0], eye2: [0.6, 1.0, 8.2], look: [0.8, 1.15, 0], look2: [0.6, 1.12, 0], fov: 36, secs: 5.0, ease: 'both' }, do: [{ who: 0, from: -5.4, to: -2.6 }, stay(1, 40)], cue: (s) => { s.l.picture.set(false, null); (['fud', 'blub', 'sudeng', 'walrus', 'blast', 'bear'] as const).filter((c) => s.l.views.has(c + 0)).forEach((c, i) => { s.l.picture.invite(c, s.l.views.get(c + 0)!, -1.25 + i * 1.14); s.later(0.3 + i * 0.35, () => s.l.sound.slam(0.6, 1.1 - i * 0.08)); }); } },
];
/** After the last fight, on paper again: he sleeps at last, and everybody he hired goes past him on tiptoe. Lofi goes last. */
export const ENDING: Act[] = [
  { secs: 22, shot: { eye: [0.7, 1.15, 9.0], eye2: [-0.1, 0.95, 8.4], look: [0.6, 0.95, 0], look2: [-0.2, 0.8, 0], fov: 36, secs: 22, ease: 'both' }, do: [stay(0, 12.6, { tiptoe: 0.95 }), stay(1, 0.9, { as: 'lie' })], cue: (s) => {
    s.l.picture.set(true, [1.1, 1.9, 2.3]);
    // the biggest ones try the hardest
    ([['fud', 0.25], ['blast', 0.3], ['walrus', 0.7], ['blub', 0.4], ['sudeng', 1], ['bear', 0.85]] as const).filter(([c]) => s.l.views.has(c + 0)).forEach(([c, low], i) => s.l.picture.invite(c, s.l.views.get(c + 0)!, 2.6 + i * 1.6, 0.95, 0, low));
  }, tick: (s) => { (s.l.viewOf(1) as Actor & { shut?: boolean }).shut = true; s.carry(0); } },
  { secs: 600, shot: { eye: [-0.1, 0.95, 8.4], look: [-0.2, 0.8, 0], fov: 36, secs: 600, ease: 'line' }, do: [stay(0, -40), stay(1, 0.9, { as: 'lie' })], cue: (s) => s.l.pillow.clear(), tick: (s) => { (s.l.viewOf(1) as Actor & { shut?: boolean }).shut = true; } },
];

/** After the last word he goes on, past the one who lost, and the camera lets him go. */
export const LEAVING: Act[] = [
  { secs: 1.7, shot: { on: 1, eye: [-1.5, 1.15, 2.6], eye2: [-1.3, 1.2, 2.4], look: [-0.1, 1.05, 0], fov: 38, secs: 1.7, ease: 'both' }, do: [{ who: 0, from: HERE, to: HERE + 1.7 * PACE }, stay(1, THERE)] },
  { secs: 3.4, shot: { eye: [0.2, 0.7, 5.2], eye2: [0.8, 1.7, 7.4], look: [1.2, 1.1, 0], look2: [3.0, 1.5, 0], fov: 38, secs: 3.4, ease: 'both' }, do: [{ who: 0, from: HERE + 1.7 * PACE, to: HERE + 5.1 * PACE }, stay(1, THERE)] },
];

for (const [name, acts] of Object.entries({ ...OPENING, market: MARKET, sinking: SINKING, prologue: PROLOGUE, ending: ENDING, leaving: LEAVING })) FOLEY[name]?.forEach((heard, i) => { if (acts[i]) acts[i]!.heard = heard; });

export class Scene {
  /** Louder shoes. */
  loud = 1;
  private at = -1; private t = 0; private cues: { left: number; run: () => void }[] = [];
  over = false; private beds = new Set<string>();
  /** How far each of them has stepped off the line, and where that was. */
  private off = [0, 0]; private seen = [0, 0];
  constructor(readonly l: Lab, private acts: Act[], private then: () => void) { this.next(); }
  /** Something that goes on as long as this picture does: a fire, the wind. */
  bed(file: string, vol: number, rate = 1, cut = 18000) { this.beds.add(file); this.l.sound.loop(`scene:${file}`, file, vol, rate, cut); }
  /** Nothing of it goes on after it. */
  quiet(but = new Set<string>()) { for (const f of this.beds) if (!but.has(f)) { this.l.sound.loop(`scene:${f}`, f, 0); this.beds.delete(f); } }
  later(left: number, run: () => void) { this.cues.push({ left, run }); }

  private next() {
    if (++this.at >= this.acts.length) { this.end(); return; }
    const a = this.acts[this.at]!; this.t = 0; this.loud = 1; this.cues.length = 0;
    const all = this.acts === PROLOGUE || this.acts === ENDING;
    this.l.director.play([{ ...a.shot, all }, { ...a.shot, all, eye: a.shot.eye2 ?? a.shot.eye, look: a.shot.look2 ?? a.shot.look, fov: a.shot.fov2 ?? a.shot.fov, roll: a.shot.roll2 ?? a.shot.roll, secs: 99 }], 0, 1);
    this.l.picture.dismiss(); if (a.say) this.l.hud.tale(a.say);
    // what goes on into the next picture is not begun again
    const old = this.beds; this.beds = new Set(); a.cue?.(this); a.heard?.(this); for (const f of old) if (!this.beds.has(f)) this.l.sound.loop(`scene:${f}`, f, 0); a.tick?.(this, 0); this.place(0);
  }
  private end() { if (this.over) return; this.over = true; this.quiet(); if (this.l.capsule.on && !this.l.capsule.open) this.l.capsule.clear();
    // nobody speaks after these two: who sank stays down, and who walked off stays where he is, until the next picture covers it
    if (this.acts === SINKING || this.acts === LEAVING) { this.then(); return; }
    for (const i of [0, 1]) this.l.viewOf(i).depth = 0; const f = this.l.game.f; f.forEach((p, i) => { p.y = 0; p.vx = 0; p.state = 'idle'; p.facing = i ? -1 : 1; }); this.then(); }
  /** Straight to the talking; where a story is being told, only to its next line. */
  skip() { while (this.acts[this.at]!.say && this.at + 1 < this.acts.length && !this.acts[this.at + 1]!.say) this.at++; if (this.acts[this.at]!.say || this.acts === PROLOGUE) { if (this.t > 0.25 || this.at) this.next(); } else this.end(); }

  /** Water runs off it. */
  drip(secs: number) { for (let t = 0.2; t < secs; t += 0.16) this.later(t, () => { const { l } = this, a = Math.random() * 6.28; l.fx.emit(new l.THREE.Vector3(l.capsule.group.position.x + Math.cos(a) * 0.9, 0.3 + Math.random() * 1.7, 0.2 + Math.abs(Math.sin(a)) * 0.6), 1, new l.THREE.Color('#dff6ff'), 0.2, 0.06, 0.7, 7, 0.2, 0, -0.4); }); }
  /** A push from inside, or a blow from outside: the crack runs on to here. */
  knock(at: number, to: number) { this.later(at, () => { const { l } = this; l.capsule.hit(to); l.sound.ice(0.5 + to * 0.5, 1.2 - to * 0.4); l.sound.slam(0.4 + to * 0.4, 1.1); l.director.shake(0.2 + to * 0.4); l.fx.frost(new l.THREE.Vector3(HERE + 0.2, 1.25, 0.8), 8 + Math.round(to * 14)); }); }
  /** And out. */
  shatter() { const { l } = this; l.capsule.burst(); l.sound.ice(1, 0.7); l.sound.quake(); l.sound.slam(1, 0.7); l.director.shake(1); l.post.lines(0.7, 0.8); l.fx.frost(new l.THREE.Vector3(HERE, 1.2, 0.5), 46); l.fx.emit(new l.THREE.Vector3(HERE, 0.6, 0.3), 40, new l.THREE.Color('#dff6ff'), 5, 0.14, 0.9, 10, 1.3, 0, 0.8); l.fx.cracks(HERE, 6); }
  /** The pillow under one arm, or under a head. */
  carry(i: number) { const { l } = this, p = l.game.f[i as 0 | 1]!, c = l.viewOf(i).chest(new l.THREE.Vector3()); l.pillow.put(c.x + p.facing * 0.26, c.y - 0.06, c.z + 0.1, 0.1, p.facing * 0.9, 0.25); }
  asleep(i: number) { const { l } = this; (l.viewOf(i) as Actor & { shut?: boolean }).shut = true; const h = l.viewOf(i).skull(new l.THREE.Vector3()); l.pillow.put(h.x, 0.085, h.z, -Math.PI / 2 + 0.12, 0, 0.2); }

  /** Water, or ice, thrown up where someone comes through. */
  burst(x: number) {
    const { l } = this; l.fx.columns('water', x, 1, 3, 1.4, 2.4, 0.6); l.fx.emit(new l.THREE.Vector3(x, 0.3, 0), 60, new l.THREE.Color('#cfefff'), 6, 0.2, 0.9, 9, 1.4, 0, 1);
    l.sound.quake(); l.sound.swish(1, 0.2); l.director.shake(0.5);
  }

  update(dt: number) {
    if (this.over) return;
    this.t += dt;
    for (const c of [...this.cues]) if ((c.left -= dt) <= 0) { this.cues.splice(this.cues.indexOf(c), 1); c.run(); }
    if (this.t >= this.acts[this.at]!.secs) { this.next(); return; }
    this.acts[this.at]!.tick?.(this, this.t); this.place(dt);
  }

  private place(dt: number) {
    const a = this.acts[this.at]!, { l } = this;
    for (const d of a.do) {
      const p = l.game.f[d.who], to = d.to ?? d.from, way = Math.abs(to - d.from), need = way / (d.pace ?? PACE), t = Math.max(0, this.t - (d.wait ?? 0));
      const k = way ? Math.min(1, t / need) : 1, x = d.from + (to - d.from) * k;
      p.x = Math.round(x * 1000); p.facing = way > 0 ? (to > d.from ? 1 : -1) : (d.who ? -1 : 1) * (d.as === 'away' ? -1 : 1) as 1 | -1;
      const walking = way > 0 && k < 1 && t > 0;
      p.vx = walking ? Math.round(((d.pace ?? PACE) * 1000) / 60) * p.facing : 0; p.state = walking ? 'walkF' : 'idle'; p.blocking = false;
      if (d.y) { const q = Math.min(1, t / 0.7), up = 1 - (1 - q) ** 3; p.y = Math.round((d.y[0] + (d.y[1] - d.y[0]) * up) * 1000); }
      else p.y = 0;
      if (d.fall) { const q = Math.min(1, t / FALL); p.y = Math.round(d.fall * (1 - q * q) * 1000); p.state = q < 1 ? 'air' : t < FALL + 0.9 ? 'crouch' : 'idle'; p.vy = -90; }
      if (d.as === 'lie') { p.state = 'down'; p.frame = 200; p.vx = 0; }
      // slowly: first nothing, then all of him
      if (d.as === 'rise') { const q = Math.max(0, this.t - 0.7) / 1.9; if (q < 1) { p.state = 'getup'; p.frame = q * 25.9; } }
      // lands low, and takes his time to stand up straight
      if (d.as === 'drop' && this.t < 1.5) p.state = 'crouch';
      const v = l.viewOf(d.who) as Actor & { heading?: number | null };
      if (d.deep) { const n = Math.min(1, t / Math.max(0.01, (Math.abs(d.deep[1] - d.deep[0])) / (d.pace ?? PACE))); v.depth = d.deep[0] + (d.deep[1] - d.deep[0]) * n; if (n < 1 && t > 0) { p.state = 'walkF'; p.vx = 19; } v.heading = d.deep[1] < d.deep[0] ? Math.PI : 0; }
      else v.depth = d.near ?? (d.tiptoe ? -0.75 : this.aside(d.who, d.from, to, way * k)); (v as { stroll?: boolean }).stroll = true;
      if (d.tiptoe) { p.x = Math.round((d.from - Picture.tiptoe(this.t, d.tiptoe)) * 1000); p.facing = -1; if (Picture.moving(this.t)) { p.state = 'walkF'; p.vx = -20; } (v as { sneak?: number }).sneak = 0.35; }
    }
  }
  /** Whoever walks past somebody goes round them, on the side of the viewer: nobody passes through anybody. Once off the line he keeps to it and
   *  just walks on: nobody sensible goes back to a line that only he can see. Who stops before he gets there never leaves it. */
  private aside(who: 0 | 1, from: number, to: number, done: number) {
    const f = this.l.game.f, p = f[who], o = f[1 - who as 0 | 1]!, x = p.x / 1000, there = o.x / 1000;
    if (Math.abs(x - this.seen[who]!) > 0.4) this.off[who] = 0; this.seen[who] = x;
    if (Math.abs(p.y - o.y) > 1500 || (from - there) * (to - there) >= 0) return this.off[who]!;
    const room = (ROSTER[p.char]!.half + ROSTER[o.char]!.half) / 1000 + 0.3, k = Math.max(0, Math.min(1, (room + 0.75 - Math.abs(x - there)) / 0.75)), t = Math.min(1, done / 0.8);
    return (this.off[who] = Math.max(this.off[who]!, k * k * (3 - 2 * k) * room * t * t * (3 - 2 * t)));
  }
  /** A foot comes down on whatever is there. */
  foot(i: number) {
    const { l } = this, p = l.game.f[i as 0 | 1]!, x = p.x / 1000, char = String(p.char), pan = Math.max(-0.6, Math.min(0.6, x / 6)), wet = l.stage.place === 'river', at = new l.THREE.Vector3(x + 0.12, 0.06, 0.1 + l.viewOf(i).depth);
    // on tiptoe it is only the floor that talks
    const soft = this.acts === ENDING, size = ROSTER[char]!.half / 260;
    if (wet) { l.sound.step(false, pan, 0.55, size, char === 'lofi'); l.sound.play('splash', { vol: 0.16, rate: 1.4, pan }); l.fx.emit(at, 12, new l.THREE.Color('#dff6ff'), 2.2, 0.09, 0.45, 9, 1.2, 0.2, 0.5); l.fx.ink('ring', at, 0.7, 0.16, 0, 0.5, '#dff6ff'); }
    else { for (let i = 0; i < this.loud; i++) l.sound.step(this.loud > 1, pan, soft ? 0.18 : 0.75, size, char === 'lofi' && !soft); l.fx.dust(at, ROSTER[char]!.half > 300 ? 7 : 3); }
  }
}
