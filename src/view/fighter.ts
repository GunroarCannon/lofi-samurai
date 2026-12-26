// One fighter on screen: the Mixamo-rigged model, toon shaded with an ink outline, its weapon in the right fist,
// clips timed to the sim's frames, and Lofi's headband ropes. Reads the sim; never writes it.
import * as THREE from 'three';
import type { GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import type { Fighter as SimFighter } from '../sim/game';
import { ROSTER } from '../sim/moves';
import { TUMBLE, moveOf } from '../sim/game';
import { PRINT, PRINT_INK, PRINT_MAP, PRINT_PARS } from './print';
import { Ghosts, twinTone } from './fx';
import { Wave } from './wave';
import { FIRE_FACE, FIRE_PARS, FIRE_VERT, FireUniforms, Fuel, Own, flameShell } from './blaze';
import { Hair } from './hair';
import { Hat } from './hat';
import { Aura } from './aura';
import { MUZZLE, Ride, blasterModel } from './toys';
import { Dancer } from './dance';
import { Bandana, TAIL_BEND, TAIL_PARS, TailSpec } from './rope';

export type Element = 'ice' | 'gold' | 'water' | 'fire' | 'blast' | 'earth';
export interface Look {
  element: Element;
  /** Size of the head in metres, so a close shot always holds all of it. */
  head: number;
  /** The weapon that answers as a giant in specials, when the hands are empty. */
  spirit?: string;
  /** No legs: rides a wave this high (metres). */
  hover?: number;
  /** Does not touch the ground: hangs this high (metres) in an aura, and glides instead of walking. */
  float?: number;
  /** Ink outline and rim colours, and the slash trail tint. */
  outline: string; rim: string; trail: string;
  weapon?: { file: string; length: number; /** Which way it points while nothing is being cut (ahead, up, out to their right): a long shaft would go through the body otherwise. */ carry?: [number, number, number]; /** In its own colours, whatever the body is painted. */ plain?: boolean };
  /** The model's own headband tails (measured on its mesh), to be moved by the wind. */
  tails?: TailSpec[];
  /** Whose model this is, when it is not their own: a second form. */
  body?: string;
  /** Repainted: how far every colour turns (radians), how strong it is, how bright, and the tint of what has no colour. */
  paint?: { turn: number; sat: number; value: number; grey: [number, number, number] };
  /** Smooth, round skin: light rolls off it. The hard steps of the others would break into stains on every small bump. */
  soft?: boolean;
  /** Strikes with weight, not with an edge. */
  blunt?: boolean;
  /** Cannot stand still (see dance.ts). */
  dances?: boolean;
  /** A ray gun in the right fist: it points where the arm does. */
  gun?: boolean;
  /** Nothing in the hands: no trail behind them. */
  fists?: boolean;
  /** Can catch fire from head to foot in the middle of a fight (see blaze.ts). */
  fuel?: Fuel;
  /** Worn on the head: how wide, how far under the top of the head the brim sits, and how far it is tipped back. */
  hat?: { file: string; width: number; under: number; back: number; /** A helmet: heavy, and it bounces and rolls where straw would sail. */ hard?: boolean };
  /** Stands in the flame of their own power, with both feet on the ground. */
  aura?: boolean;
  /** On fire, all the time. */
  burning?: boolean;
  /** The motions they stand and walk in (walking back is the walk played backwards), and how far they lean into it. */
  idle?: string; walk?: string; stoop?: number;
}

const LOFI_TAILS: TailSpec[] = [
  { base: [-0.165, 0.196, -0.03], tip: [-0.33, 0.243, -0.068], radius: 0.052 },
  { base: [-0.165, 0.158, -0.02], tip: [-0.32, 0.094, -0.034], radius: 0.052 },
];

export const LOOKS: Record<string, Look> = {
  lofi: { element: 'ice', fuel: 'ice', head: 0.46, outline: '#0d1430', rim: '#8fd3ff', trail: '#4fb9ff', weapon: { file: 'katana', length: 1.05 }, tails: LOFI_TAILS, hat: { file: 'kasa', width: 0.8, under: 0.17, back: 0.24 }, idle: 'idle~breathing-idle', walk: 'walkF~walking-forward' },
  tryhard: { element: 'fire', fuel: 'fire', head: 0.46, outline: '#0a0306', rim: '#ff8a4a', trail: '#ff4a1c', weapon: { file: 'katana', length: 1.08 }, idle: 'idle~breathing-idle', walk: 'walkF~walking-forward', stoop: 0.12, float: 0.17 },
  blub: { element: 'water', soft: true, head: 0.78, outline: '#04121f', rim: '#a9e6ff', trail: '#2f9dff', weapon: { file: 'trident', length: 1.75, carry: [-0.45, 0.85, 0.2] }, hover: 0.36 },
  sudeng: { element: 'water', head: 0.74, outline: '#070d18', rim: '#bfe2ff', trail: '#35b0ff', weapon: { file: 'hammer', length: 1.45 }, blunt: true },
  walrus: { element: 'water', head: 0.62, outline: '#06151a', rim: '#c9fff2', trail: '#22d3b6', spirit: 'glove', blunt: true, fists: true },
  bear: { element: 'earth', head: 0.8, outline: '#170a06', rim: '#ffd9a8', trail: '#ff9d3c', spirit: 'candle', blunt: true, fists: true },
  blast: { element: 'blast', head: 0.66, outline: '#2a0718', rim: '#ffc4e4', trail: '#ff4fa8', spirit: 'rocket', blunt: true, fists: true, gun: true, dances: true, hat: { file: 'helmet', width: 0.7, under: 0.312, back: 0.2, hard: true }, idle: 'idle~breathing-idle', walk: 'walkF~walking-forward' },
  dummy: { element: 'gold', head: 0.5, outline: '#140a08', rim: '#ffe3c0', trail: '#ff4a3a' },
  fud: { element: 'gold', head: 0.5, outline: '#0b1022', rim: '#ffe3a8', trail: '#ffb52e', weapon: { file: 'cane', length: 0.92 } },
};
const form = (of: string, more: Partial<Look>): Look => ({ ...LOOKS[of]!, body: of, ...more });
Object.assign(LOOKS, {
  fomo: form('fud', { aura: true, weapon: { file: 'candle', length: 1.35, plain: true }, blunt: true, outline: '#04140c', rim: '#c8ffb0', trail: '#3be07a', paint: { turn: 1.9, sat: 1.15, value: 0.95, grey: [0.62, 1.0, 0.7] } }),
  deep: form('blub', { outline: '#0a0216', rim: '#ff9df0', trail: '#9a5cff', paint: { turn: 1.05, sat: 1.1, value: 0.5, grey: [0.5, 0.36, 0.8] } }),
  lava: form('sudeng', { element: 'fire', outline: '#120302', rim: '#ffb060', trail: '#ff6a1c', paint: { turn: 2.6, sat: 1.35, value: 0.62, grey: [0.62, 0.24, 0.16] } }),
  backup: form('walrus', { outline: '#0a0a12', rim: '#ffffff', trail: '#cfe4ff', paint: { turn: 0, sat: 0.12, value: 0.9, grey: [0.78, 0.92, 1.1] } }),
  // not another man: the same one, alight
  harder: form('tryhard', { outline: '#2a0500', rim: '#ff9a30', trail: '#ffa02a', burning: true, paint: { turn: 0.16, sat: 1.3, value: 1.35, grey: [0.9, 0.42, 0.26] } }),
} satisfies Record<string, Look>);

/** Two of the same: the second one is in other colours. */
export const isTwin = (f: readonly { char: string }[], i: number) => i === 1 && f[0]!.char === f[1]!.char;
/** The colour of everything this side does. */
export const toneOf = (f: readonly { char: string }[], i: number) => { const c = LOOKS[f[i]!.char]!.trail; return isTwin(f, i) ? twinTone(c) : c; };
/** Whose skin (2), or skin and fur (3), stays as it is in the second colours. */
const BORN: Record<string, number> = { blast: 2, fud: 3 };

/** Where the strike lands inside a clip, as a fraction of its length, for moves not listed in STRIKES. */
const IMPACT = 0.42;

/** `sweep` plays a whole stretch of the clip (fractions of its length) across the active frames: the flurries. */
/** `yaw`, `flip` and `roll` turn the whole body that many times through the cut: a pirouette, a somersault, a drill. */
interface Strike { clip: string; at: number; reverse?: boolean; pitch?: number; sweep?: [number, number]; yaw?: number; flip?: number; roll?: number }
const THRUST: Strike = { clip: '8J~upward-weapon-thrust', at: 0.36, pitch: 0.34 };
const RISE: Strike = { clip: 'L~great-sword-downward-slash', at: 0.53, reverse: true };
/**
 * Which clip each move plays and when its blade reaches the opponent. `at` was measured on the clips (the blade tip's
 * speed and forward reach), not guessed. `reverse` plays a downward cut backwards as a rising one; `pitch` leans the body in.
 */
const STRIKES: Record<string, Strike> = {
  '5J': { clip: '5J~sword-and-shield-cross-slash', at: 0.5 },
  '5JJ': { clip: '5J~inward-slashing-with-a-sword-standing-stable', at: 0.55, yaw: -1 },
  '5JJJ': { clip: 'L~great-sword-downward-slash', at: 0.54, pitch: 0.2 },
  '6J': THRUST, '8J': RISE,
  '6K': { ...THRUST, pitch: 1.05, roll: 3 },
  '2K': { ...RISE, flip: -1 },
  j8J: { ...RISE, flip: -1 },
  '4K': { clip: 'K~left-to-right-spin-attack-with-axe', at: 0.35, yaw: 1 },
  '8K': { clip: '8J~upward-weapon-thrust', at: 0.33, pitch: -0.5 },
  jK: { clip: 'jJ~great-sword-jump-attack-from-run', at: 0.55, pitch: 0.35, flip: 1 },
  CROSS: { clip: '5J~great-sword-combo-slash', at: 0.45, sweep: [0.42, 0.8] },
  KK: { clip: 'K~great-sword-high-spin-attack-from-run', at: 0.62, yaw: 1 },
  KKK: { clip: 'K~heavy-weapon-swing', at: 0.5, pitch: 0.2 },
  SLIDE: { clip: '2J~great-sword-low-slide-attack-from-run', at: 0.61, pitch: -0.42 },
  L6: { clip: 'K~left-to-right-spin-attack-with-axe', at: 0.35, sweep: [0.22, 0.5], yaw: 3 },
  L2: { clip: '5J~great-sword-combo-slash', at: 0.3, sweep: [0.05, 0.92], yaw: 2 },
  '2J': { clip: '2J~great-sword-low-slide-attack-from-run', at: 0.61, pitch: 0.12 },
  '4J': { clip: 'L~left-to-right-spin-attack-with-axe', at: 0.4 },
  j5J: { clip: 'jJ~sword-and-shield-jump-attack', at: 0.51 },
  j6J: { clip: 'jJ~great-sword-jump-attack-from-run', at: 0.53, pitch: 0.25 },
  j2J: { clip: 'jJ~great-sword-jump-attack-from-run', at: 0.55, pitch: 0.5 },
  j4J: { clip: 'K~left-to-right-spin-attack-with-axe', at: 0.35, yaw: 1 },
  '5K': { clip: 'K~great-sword-high-spin-attack-from-run', at: 0.61 },
  L: { clip: '5J~great-sword-combo-slash', at: 0.3, sweep: [0.12, 0.9] },
  RUSH: { clip: '5J~great-sword-combo-slash', at: 0.3, sweep: [0.16, 0.84] },
  LATE: { clip: '5JJJ~great-sword-power-slash', at: 0.45, pitch: 0.18, flip: 1 },
  SWALLOW: { ...RISE, yaw: 2 },
  HEAVEN: { ...RISE, yaw: 1 },
  METEOR: { clip: 'jJ~great-sword-jump-attack-from-run', at: 0.56, pitch: 0.35, flip: 1 },
  MOON: { clip: 'jJ~great-sword-jump-attack-from-run', at: 0.56, pitch: 0.2, flip: 2 },
  ROOT: { clip: '2J~great-sword-low-slash', at: 0.51, pitch: 0.2 },
  IAI: { clip: '5J~inward-slashing-with-a-sword-standing-stable', at: 0.55, pitch: 0.5 },
  REPLY: { clip: '5J~sword-and-shield-cross-slash', at: 0.5, yaw: 1, pitch: 0.12 },
};
/** Fud's own answers where the same button is a different move. */
const FUD_STRIKES: Record<string, Strike | null> = {
  '5K': null, '2K': { clip: '2J~great-sword-low-slash', at: 0.51, yaw: 1 },
  '5J': { clip: '6J~forward-stab-attack-with-torch', at: 0.36 },
  '5JJ': { clip: '5J~sword-and-shield-cross-slash', at: 0.5, yaw: 1 },
  '5JJJ': { clip: 'jJ~mutant-jump-attack-to-idle', at: 0.13, pitch: 0.2 },
  '6J': { clip: '6J~forward-stab-attack-with-torch', at: 0.36, pitch: 0.35 },
  '4J': { clip: 'K~left-to-right-spin-attack-with-axe', at: 0.35 },
  '8K': { ...THRUST, pitch: -1.1, roll: 2 },
  RUSH: { clip: '5J~great-sword-combo-slash', at: 0.3, sweep: [0.2, 0.55], yaw: 2 },
  KK: { clip: 'L~left-to-right-spin-attack-with-axe', at: 0.4, yaw: 2 },
  KKK: { clip: 'jJ~mutant-jump-attack-to-idle', at: 0.13, flip: 1 },
  IAI: { ...THRUST, pitch: 0.7 },
  L6: { ...THRUST, pitch: 0.95, roll: 4 },
};
/** A hippo with a sledgehammer: everything is a big swing. */
const HAMMER_STRIKES: Record<string, Strike> = {
  '5J': { clip: '5JJJ~great-sword-power-slash', at: 0.45 }, '5JJ': { clip: 'K~left-to-right-spin-attack-with-axe', at: 0.35 }, '5JJJ': { clip: 'K~heavy-weapon-swing', at: 0.5, pitch: 0.15 },
  '6J': { clip: '2J~great-sword-low-slash', at: 0.51, pitch: 0.2 }, '4J': { clip: 'L~great-sword-downward-slash', at: 0.54 }, '5K': { clip: 'K~heavy-weapon-swing', at: 0.5, pitch: 0.3 },
  '6K': { ...THRUST, pitch: 0.5 }, RUSH: { clip: '5J~great-sword-combo-slash', at: 0.3, sweep: [0.16, 0.6], yaw: 1 }, SWALLOW: RISE, MOON: { clip: 'jJ~great-sword-jump-attack-from-run', at: 0.56, flip: 1 }, jK: { clip: 'jJ~great-sword-jump-attack-from-run', at: 0.56, pitch: 0.9 },
};
/** A boxer: jabs, crosses, hooks and uppercuts. The times were measured on the clips: when the arm is out. */
const FIST_STRIKES: Record<string, Strike> = {
  '5J': { clip: 'fist~lead-jab', at: 0.15 }, '5JJ': { clip: 'fist~cross', at: 0.5 }, '5JJJ': { clip: 'fist~hook-punch', at: 0.646, pitch: 0.12 }, '6J': { clip: 'fist~punching', at: 0.581, pitch: 0.2 },
  '4J': { clip: 'fist~lead-jab', at: 0.85 }, '8J': { clip: 'fist~uppercut', at: 0.225 }, '2J': { clip: 'fist~mma-kick', at: 0.244 }, '5K': { clip: 'fist~hook-punch', at: 0.4, yaw: 1 }, '6K': { clip: 'fist~cross', at: 0.5, pitch: 0.4 },
  '2K': { clip: 'fist~uppercut', at: 0.4, yaw: -1 }, '4K': { clip: 'fist~lead-jab', at: 0.3, pitch: -0.2 }, '8K': { clip: 'fist~headbutt', at: 0.635 }, jK: { clip: 'fist~flying-knee-punch-combo', at: 0.562, pitch: 0.6 },
  j5J: { clip: 'fist~punching', at: 0.226 }, j6J: { clip: 'fist~flying-knee-punch-combo', at: 0.225 }, j8J: { clip: 'fist~uppercut', at: 0.225, flip: -1 }, j2J: { clip: 'jJ~mutant-jump-attack-to-idle', at: 0.13, pitch: 0.3 }, j4J: { clip: 'fist~hurricane-kick', at: 0.473 },
  RUSH: { clip: 'fist~punch-to-elbow-combo', at: 0.08, sweep: [0.005, 0.25] }, CROSS: { clip: 'fist~elbow-uppercut-combo', at: 0.164, sweep: [0.05, 0.3] }, LATE: { clip: 'fist~hook-punch', at: 0.646, pitch: 0.3 }, SWALLOW: { clip: 'fist~uppercut', at: 0.4, yaw: 1 },
  HEAVEN: { clip: 'fist~uppercut', at: 0.4, yaw: 1 }, METEOR: { clip: 'jJ~mutant-jump-attack-to-idle', at: 0.13, pitch: 0.3, flip: 1 }, MOON: { clip: 'fist~flying-knee-punch-combo', at: 0.487, flip: 1 }, ROOT: { clip: 'jJ~mutant-jump-attack-to-idle', at: 0.13, pitch: 0.3 }, IAI: { clip: 'fist~cross', at: 0.5, pitch: 0.5 }, REPLY: { clip: 'fist~uppercut', at: 0.225, yaw: 1 },
  KK: { clip: 'fist~hook-punch', at: 0.292, yaw: 1 }, KKK: { clip: 'fist~hook-punch', at: 0.646, yaw: 1, pitch: 0.15 }, SLIDE: { clip: 'fist~mma-kick', at: 0.244, pitch: -0.4 },
  L6: { clip: 'fist~cross', at: 0.5, pitch: 0.3 }, L: { clip: 'fist~flying-knee-punch-combo', at: 0.4, sweep: [0.18, 0.92] }, L2: { clip: 'fist~punch-to-elbow-combo', at: 0.08, sweep: [0.005, 0.25], yaw: 1 },
};
/** Blasts leave an open hand: the arm goes out and stays there while the shot is on its way. Up close she boxes and kicks. */
const PALM: Strike = { clip: 'fist~cross', at: 0.5, sweep: [0.49, 0.56] };
/** Hands on the wheel. */
const SIT: Strike = { clip: 'idle~breathing-idle', at: 0.2 };
const BLAST_STRIKES: Record<string, Strike> = { ...FIST_STRIKES,
  '5K': PALM, IAI: { ...PALM, pitch: 0.12 }, '4K': { ...PALM, pitch: -0.3 }, '5JJJ': { ...PALM, pitch: 0.18 }, '6J': { clip: 'fist~mma-kick', at: 0.244 }, '4J': { clip: 'fist~hurricane-kick', at: 0.473 }, KK: { clip: 'idle~breathing-idle', at: 0.2 }, '8K': { clip: 'fist~uppercut', at: 0.225, sweep: [0.21, 0.27] },
  REPLY: { ...PALM, pitch: -0.1 }, '6K': SIT, '2K': SIT, HEAVEN: SIT, METEOR: SIT, L6: { ...PALM, sweep: [0.48, 0.57] }, L: { ...PALM, sweep: [0.49, 0.53], pitch: -0.1 }, L2: { clip: 'fist~uppercut', at: 0.225, sweep: [0.21, 0.27], yaw: 1 },
};
/** Paws from above. Nothing he does is quick, and most of it ends at the floor. */
const PAWS: Strike = { clip: 'jJ~mutant-jump-attack-to-idle', at: 0.13, pitch: 0.3 };
const BEAR_STRIKES: Record<string, Strike> = { ...FIST_STRIKES, '5K': PAWS, LATE: PAWS, KKK: { ...PAWS, pitch: 0.45 }, '5J': { clip: 'fist~hook-punch', at: 0.292 }, '5JJ': { clip: 'fist~hook-punch', at: 0.646 }, '2J': PAWS, SLIDE: { ...PAWS, pitch: 0.9 }, jK: { ...PAWS, pitch: 0.6 } };
/** Three points on a long shaft: nearly everything is a thrust. */
const STAB: Strike = { clip: '6J~forward-stab-attack-with-torch', at: 0.36 };
const FORK_STRIKES: Record<string, Strike> = {
  '5J': STAB, '5JJ': THRUST, '5JJJ': { ...STAB, pitch: 0.3, roll: 1 }, '6J': { ...STAB, pitch: 0.4 }, '4J': { ...STAB, pitch: -0.15 }, '8J': { ...THRUST, pitch: -0.5 }, '2J': { clip: '2J~great-sword-low-slash', at: 0.51 },
  '5K': { clip: 'K~great-sword-high-spin-attack-from-run', at: 0.62, yaw: 1 }, '6K': { ...STAB, pitch: 1.2, roll: 3 }, '2K': { ...THRUST, pitch: -0.7, yaw: 2 }, '8K': { ...THRUST, pitch: -0.6 },
  RUSH: { ...STAB, pitch: 0.15 }, CROSS: { ...STAB, pitch: 0.25 }, SWALLOW: { ...THRUST, pitch: -0.5, yaw: 1 }, HEAVEN: { ...THRUST, pitch: -0.9, yaw: 1 }, MOON: { clip: 'jJ~great-sword-jump-attack-from-run', at: 0.56, pitch: 0.5, flip: 1 }, LATE: { clip: 'L~great-sword-downward-slash', at: 0.54, pitch: 0.2 },
  IAI: { ...THRUST, pitch: 0.7 }, REPLY: { ...STAB, yaw: 1, pitch: 0.2 }, KK: { clip: 'K~left-to-right-spin-attack-with-axe', at: 0.35, yaw: 2 }, KKK: { clip: '5JJJ~great-sword-power-slash', at: 0.45, flip: 1 }, SLIDE: { ...STAB, pitch: 1.0 }, L6: { ...STAB, pitch: 1.0, roll: 4 },
};
/** Heavies in the air are swung like the light ones. */
const SAME: Record<string, string> = { jKA: 'j5J', jPOP: 'j8J', jKC: 'j4J' };
const OWN: Record<string, Record<string, Strike | null>> = { fud: FUD_STRIKES, dummy: FUD_STRIKES, sudeng: HAMMER_STRIKES, walrus: FIST_STRIKES, bear: BEAR_STRIKES, blast: BLAST_STRIKES, blub: FORK_STRIKES,
  // second forms: the few buttons that do something else
  fomo: { ...FUD_STRIKES, '5K': { ...THRUST, pitch: 0.6, roll: 2 } }, deep: { ...FORK_STRIKES, '5K': FORK_STRIKES['8K']!, '8K': { clip: '2J~great-sword-low-slash', at: 0.51, pitch: 0.2 } },
  lava: { ...HAMMER_STRIKES, '5K': { clip: 'L~great-sword-downward-slash', at: 0.54, pitch: 0.3 } }, backup: { ...FIST_STRIKES, '4K': FIST_STRIKES.IAI! }, harder: { '5K': { clip: 'K~great-sword-high-spin-attack-from-run', at: 0.62, yaw: 2 } } };
/** Seconds a body takes to flow out of what it was doing into this. A cut has to be there when the blade is. */
/** How somebody walks who is not in a fight. */
export const GAIT = 'walkF~walking-forward';
const FLOW: Partial<Record<SimFighter['state'], number>> = { idle: 0.26, walkF: 0.2, walkB: 0.18, crouch: 0.14, dash: 0.09, backdash: 0.1, airdash: 0.1, parry: 0.05, prejump: 0.06, air: 0.2, land: 0.09, recoil: 0.07, hit: 0.05, airHit: 0.08, block: 0.06, down: 0.1, getup: 0.16, ko: 0.1, win: 0.4 };
/** The far ends of the body arrive a little after the middle. */
const LATE: [RegExp, number][] = [[/Hand|Foot|Toe/, 1.35], [/ForeArm|Head|Neck|Leg/, 1.15], [/Hips|Spine/, 0.85]];
interface Joint { bone: THREE.Bone; raw: THREE.Quaternion; shown: THREE.Quaternion; off: THREE.Quaternion; late: number }
/** Clips whose ankles have been put right: both of the same fighter share them. */
const FLAT = new WeakSet<THREE.AnimationClip>();
const STILL = new THREE.Quaternion(), OUT = new THREE.Vector3(0, 0, 1), ABOVE = new THREE.Vector3(0, 1, 0), SCALE = new THREE.Vector3();

const ramp = (filter: THREE.MagnificationTextureFilter) => {
  const t = new THREE.DataTexture(new Uint8Array([70, 70, 70, 255, 160, 160, 160, 255, 255, 255, 255, 255]), 3, 1);
  t.minFilter = t.magFilter = filter;
  t.needsUpdate = true;
  return t;
};
const gradient = ramp(THREE.NearestFilter), rolled = ramp(THREE.LinearFilter);

export function toon(src: THREE.Material, rim: THREE.Color, paint: Look['paint'] = undefined, tails: Record<string, { value: unknown }> | null = null, fire: FireUniforms | null = null, fuel: Fuel = 'fire', own?: Own): THREE.MeshToonMaterial {
  const s = src as THREE.MeshStandardMaterial;
  // both sides: where a seam in the skin opens a hair, the far wall shows instead of the ink shell
  const m = new THREE.MeshToonMaterial({ side: THREE.DoubleSide, map: s.map ?? null, color: s.color ?? new THREE.Color('#fff'), gradientMap: gradient });
  // the two looks compile to different programs; three.js would otherwise share the first one
  m.customProgramCacheKey = () => `toon${paint ? JSON.stringify(paint) : ''}${tails ? '-tails' : ''}${fire ? `-${fuel}${own ? JSON.stringify(own) : ''}` : ''}`;
  m.userData.flash = { value: 0 };
  m.userData.rim = { value: rim };
  m.userData.ink = { value: 0 };
  m.userData.poster = { value: 0 };
  m.userData.twin = { value: 0 };
  m.onBeforeCompile = (sh) => {
    if (tails) { Object.assign(sh.uniforms, tails); sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\n${TAIL_PARS}`).replace('#include <skinning_vertex>', `#include <skinning_vertex>\n${TAIL_BEND}`); }
    sh.uniforms.uFlash = m.userData.flash;
    sh.uniforms.uRim = m.userData.rim;
    sh.uniforms.uInk = m.userData.ink;
    sh.uniforms.uPoster = m.userData.poster;
    sh.uniforms.uTwin = m.userData.twin; Object.assign(sh.uniforms, PRINT);
    const f = (n: number) => n.toFixed(4);
    if (paint) sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
      { vec3 o = diffuseColor.rgb; float hi = max(o.r, max(o.g, o.b)), sat = (hi - min(o.r, min(o.g, o.b))) / max(hi, 0.001), l = dot(o, vec3(0.333));
        vec3 k = vec3(0.57735); float c = ${f(Math.cos(paint.turn))}, s = ${f(Math.sin(paint.turn))};
        vec3 t = max(vec3(0.0), o * c + cross(k, o) * s + k * dot(k, o) * (1.0 - c)); t = max(vec3(0.0), mix(vec3(l), t, ${f(paint.sat)}));
        diffuseColor.rgb = min(vec3(1.0), mix(l * vec3(${paint.grey.map(f).join(', ')}) * 1.1, t, smoothstep(0.14, 0.42, sat)) * ${f(paint.value)}); }`);
    if (fire) {
      Object.assign(sh.uniforms, fire);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vBind;').replace('#include <begin_vertex>', `#include <begin_vertex>\n${FIRE_VERT}`);
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\n${FIRE_PARS}`).replace('#include <map_fragment>', '#include <map_fragment>\n vec3 fireSrc = diffuseColor.rgb;');
    }
    // two of the same: the second one wears the other colours
    sh.fragmentShader = sh.fragmentShader.replace('#include <alphatest_fragment>', `#include <alphatest_fragment>
      if (uTwin > 0.5) { vec3 o = diffuseColor.rgb; float hi = max(o.r, max(o.g, o.b)), sat = (hi - min(o.r, min(o.g, o.b))) / max(hi, 0.001), l = dot(o, vec3(0.333)); vec3 t = mix(l * vec3(0.5, 0.56, 0.74), o.brg * 1.15, smoothstep(0.3, 0.6, sat));
        // (people keep the skin they were born with, measured on their pictures: warm, bright, never a loud colour; and the whites of their eyes and teeth)
        float born = uTwin > 1.5 ? smoothstep(1.03, 1.1, o.r / max(o.g, 0.001)) * smoothstep(0.86, 0.96, o.g / max(o.b, 0.001)) * smoothstep(0.34, 0.42, o.g / max(o.r, 0.001)) * smoothstep(0.36, 0.5, o.r) * (1.0 - smoothstep(0.86, 0.95, sat)) : 0.0;
        ${fire ? 'if (uTwin > 1.5 && vBind.y > 0.5 && vBind.z > 0.06) born = max(born, 1.0 - smoothstep(0.24, 0.34, sat));' : ''}
        // (brown fur is fur, however dark)
        if (uTwin > 2.5) born = max(born, smoothstep(0.24, 0.3, o.g / max(o.r, 0.001)) * step(o.b * 1.5, o.g) * step(o.g, o.r));${fire ? ' if (uTwin > 2.5 && vBind.y > 0.62) born = 1.0;' : ''} diffuseColor.rgb = mix(t, o, born); }`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uFlash, uInk, uPoster, uTwin; uniform vec3 uRim;' + PRINT_PARS)
      .replace('#include <map_fragment>', PRINT_MAP)
      .replace('#include <opaque_fragment>', `
        float rimTerm = pow(1.0 - clamp(abs(dot(normalize(vNormal), normalize(vViewPosition))), 0.0, 1.0), 3.0);
        outgoingLight += uRim * smoothstep(0.35, 0.7, rimTerm) * 0.55;
        // the poster: near black, one deep blue where light rakes the cloth, and white hair
        float lum = dot(diffuseColor.rgb, vec3(0.3, 0.6, 0.1)), key = dot(normalize(vNormal), normalize(vec3(0.55, 0.6, 0.55)));
        vec3 printed = mix(vec3(0.0015, 0.004, 0.012), vec3(0.008, 0.045, 0.13), smoothstep(0.42, 0.46, key + lum * 0.12));
        printed = mix(printed, vec3(0.9, 1.35, 1.6), smoothstep(0.34, 0.4, lum) * smoothstep(0.76, 0.8, key + lum * 0.1));
        printed += vec3(0.25, 0.7, 1.1) * smoothstep(0.55, 0.62, rimTerm);
        ${fire ? FIRE_FACE(fuel, own) : ''}
        ${PRINT_INK}
        outgoingLight = mix(outgoingLight, printed, uPoster);
        outgoingLight = mix(outgoingLight, vec3(1.6), uFlash);
        outgoingLight = mix(outgoingLight, vec3(0.0015, 0.004, 0.012), uInk);
        #include <opaque_fragment>`);
  };
  return m;
}

function outlineMaterial(color: string, thickness: number, tails: Record<string, { value: unknown }> | null): THREE.MeshBasicMaterial {
  const m = new THREE.MeshBasicMaterial({ color, side: THREE.BackSide, polygonOffset: true, polygonOffsetFactor: 1.5, polygonOffsetUnits: 6 });
  m.customProgramCacheKey = () => `line${thickness.toFixed(5)}${tails ? 'tails' : ''}`;
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uPrint = PRINT.uPrint; sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uPrint;');
    if (tails) { Object.assign(sh.uniforms, tails); sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\n${TAIL_PARS}`); }
    sh.vertexShader = sh.vertexShader.replace('#include <skinning_vertex>', `#include <skinning_vertex>\n// (some skeletons count in centimetres)\ntransformed += normalize(objectNormal) * (0.98 / length(modelMatrix[0].xyz)) * ${thickness.toFixed(5)} * (1.0 + uPrint * 0.9);${tails ? TAIL_BEND : ''}`);
    // the line lies 3 cm deeper than it is drawn: round the body it shows as before, but it cannot come up through a fold in the cloth
    sh.vertexShader = sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n{ vec4 deep = projectionMatrix * (mvPosition - vec4(0.0, 0.0, 0.03, 0.0)); gl_Position.z = deep.z / deep.w * gl_Position.w; }');
  };
  return m;
}

/** Which way the fish's tail turns to lie behind him instead of beside him. */
const TAIL_TURN = 1;

export class FighterView {
  readonly root = new THREE.Group();
  /** Turns round the middle of the body (spins, flips, drills); everything else hangs inside it. */
  private pivot = new THREE.Group(); private inner = new THREE.Group();
  private model: THREE.Object3D;
  private mixer: THREE.AnimationMixer;
  private actions = new Map<string, THREE.AnimationAction>();
  private lengths = new Map<string, number>();
  private current: THREE.AnimationAction | null = null;
  private currentKey = '';
  /** What every bone shows, what its clip says, and the difference left over from the last thing he did, melting away. */
  private joints: Joint[] = []; private hipsRaw = new THREE.Vector3(); private hipsShown = new THREE.Vector3(); private hipsOff = new THREE.Vector3();
  private flowT = 1; private flowD = 0.1; private doing = ''; private lastFrame = 0; private pull = 0;
  private materials: THREE.MeshToonMaterial[] = []; private steel: THREE.MeshToonMaterial[] = [];
  /** How the head sits when the body faces the viewer, to know later where the face points. */
  private headRest = new THREE.Quaternion();
  private bones = new Map<string, THREE.Bone>();
  readonly weapon = new THREE.Group(); private grip = new THREE.Quaternion(); private carried = 0;
  /** Sitting in something that flies: where, and how small (see toys.ts). */
  seat: Ride | null = null;
  /** Dance instead of standing there. A number says where in the routine to come in. */
  dancing: number | null = null; private dancer: Dancer | null = null;
  /** World positions of the blade's base and tip this frame (for the slash trail). */
  readonly bladeBase = new THREE.Vector3();
  readonly bladeTip = new THREE.Vector3();
  tails: Bandana | null = null;
  hat: Hat | null = null;
  /** Locks of hair that move by themselves. */
  hair: Hair | null = null;
  /** How far the fire has climbed: 0 none, 1 all of him. */
  blaze = 0;
  private fire: FireUniforms = { uBlaze: { value: 0 }, uFireT: { value: 0 }, uShut: { value: 0 } };
  /** Asleep: eyes closed. */
  shut = false; private flames: THREE.Object3D[] = [];
  /** The water under someone without legs. */
  wave: Wave | null = null;
  private aura: Aura | null = null; private aloft = 0; /** A black shape on paper has no aura to hang in: there he stands and walks like anybody. */ grounded = false; /** How much of the model's height is the floating, taken off again before the feet are measured. */ private raised = 0;
  /** Stands in the flame, whoever it is. */
  lit = false; /** Black against the sky, and still burning round the edges. */ halo = false;
  /** Looks this way (radians) whatever the fight says: for scenes. */
  heading: number | null = null; private lastD = 0;
  private swim: { bone: THREE.Bone; rest: THREE.Quaternion; frame: THREE.Quaternion }[] = []; private stroke = 0;
  private bend3: Record<string, { value: unknown }> = {};
  /** Lab only: play this clip instead of what the fight says. */
  preview: string | null = null;
  clipNames() { return [...this.actions.keys()]; }
  /** Walks with this clip instead of the usual one. */ gait: string | null = null;
  /** On his feet, whoever he is: nobody hovers up to somebody. */ afoot = false;
  /** Turned head over heels this far (radians), by a scene. */ whirl = 0;
  /** Steps toward the viewer (metres) on the poster screens. */
  depth = 0;
  /** After-images: call stamp() on a dash or a special. */
  ghosts: Ghosts;
  private flash = 0;
  private inkV = 0; private posterV = 0;
  /** Squash (below 1) and stretch (above 1), sprung back to rest. */
  private squash = 1; private squashV = 0;
  /** Distance walked: the feet are driven by the ground covered, so they never skate. */
  private walked = 0; private pace = new Map<string, number>();
  /** Ground covered from the start of a walk to each fortieth of it. A step is not even: the legs are always exactly as far as he is. */
  private roads = new Map<string, number[]>();
  /** Walks through a scene: the whole body goes where he is going, not half turned to the viewer. */
  stroll = false;
  /** A scatter of skin points, to find the lowest one when the body lies down. */
  private skin: { mesh: THREE.SkinnedMesh; index: number[] }[] = [];
  private lastX = 0; private lastY = 0;
  /** Where in each walking clip (0..1) a foot comes down, played forwards and backwards; and whether one just did. */
  private falls = new Map<string, { on: number[]; back: number[] }>(); private phase = -1; private phaseKey = ''; private fell = false;
  /** Did a foot come down since the last time this was asked? */
  footfall() { const f = this.fell; this.fell = false; return f; }
  private yaw = 0;
  /** Foot bones, and how high the lowest one sits when the model stands: clips that float or sink are shifted back to it. */
  private feet: THREE.Bone[] = [];
  private toes: THREE.Bone[] = [];
  private footRest = 0; private groundFix = 0; private standY = 0;
  /** Animation clock for looping clips: stops in hitstop so impacts freeze the whole pose. */
  private clock = 0;
  readonly look: Look;
  readonly height: number;

  constructor(gltf: GLTF, readonly char: string, private clips: Record<string, { frames: number; loop: boolean; slot: string }>) {
    this.look = LOOKS[char] ?? LOOKS.lofi!;
    this.model = SkeletonUtils.clone(gltf.scene);
    this.root.add(this.pivot); this.pivot.add(this.inner); this.inner.add(this.model);
    const rim = new THREE.Color(this.look.rim), tails = this.look.tails ? this.bend3 : null;
    let radius = 1;
    // whoever has no fire of their own burns in the colour of their blade
    const own = (mesh: THREE.Mesh): Own | undefined => { if (this.look.fuel) return undefined; const g = mesh.geometry; g.computeBoundingBox(); const b = g.boundingBox!; return { tone: this.look.trail, lo: b.min.y, hi: b.max.y, body: this.look.body ?? char, form: !!this.look.paint }; };
    this.model.traverse((o) => {
      if ((o as THREE.Bone).isBone) this.bones.set(o.name, o as THREE.Bone);
      const mesh = o as THREE.SkinnedMesh;
      if (!mesh.isMesh) return;
      mesh.frustumCulled = false;
      const mats = (Array.isArray(mesh.material) ? mesh.material : [mesh.material]).map((m) => toon(m, rim, this.look.paint, tails, this.fire, this.look.fuel ?? 'own', own(mesh)));
      if (this.look.soft) for (const m of mats) m.gradientMap = rolled;
      this.materials.push(...mats);
      mesh.material = mats.length === 1 ? mats[0]! : mats;
      mesh.geometry.computeBoundingSphere();
      radius = mesh.geometry.boundingSphere!.radius;
    });
    // the ink line: the same skinned mesh, a touch larger, inside out
    const meshes: THREE.SkinnedMesh[] = [];
    this.model.traverse((o) => { if ((o as THREE.SkinnedMesh).isSkinnedMesh) meshes.push(o as THREE.SkinnedMesh); });
    for (const mesh of meshes) {
      const line = new THREE.SkinnedMesh(mesh.geometry, outlineMaterial(this.look.outline, radius * 0.006, tails));
      line.position.copy(mesh.position); line.quaternion.copy(mesh.quaternion); line.scale.copy(mesh.scale);
      line.bind(mesh.skeleton, mesh.bindMatrix);
      line.frustumCulled = false;
      mesh.parent!.add(line);
    }
    for (const mesh of meshes) for (const m of flameShell(radius, this.fire, this.look.fuel ?? 'own', own(mesh))) {
      const f = new THREE.SkinnedMesh(mesh.geometry, m);
      f.position.copy(mesh.position); f.quaternion.copy(mesh.quaternion); f.scale.copy(mesh.scale); f.bind(mesh.skeleton, mesh.bindMatrix);
      f.frustumCulled = false; f.visible = false; mesh.parent!.add(f); this.flames.push(f);
    }
    this.ghosts = new Ghosts(meshes, this.look.trail);
    for (const mesh of meshes) { const n = mesh.geometry.attributes.position!.count; this.skin.push({ mesh, index: Array.from({ length: Math.min(n, 260) }, (_, i) => Math.floor((i * n) / Math.min(n, 260))) }); }
    // size to the fighter's height
    // (the skeleton's world matrices must be current first, or the skinned bounds are nonsense)
    this.model.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(this.model);
    this.height = ROSTER[char]!.height / 1000;
    this.model.scale.multiplyScalar(this.height / (box.max.y - box.min.y));
    this.model.position.y = -box.min.y * this.model.scale.y;
    this.pivot.position.y = this.height * 0.5; this.inner.position.y = -this.height * 0.5;

    this.mixer = new THREE.AnimationMixer(this.model);
    this.root.updateMatrixWorld(true);
    this.standY = this.model.position.y;
    if (this.look.dances) this.dancer = new Dancer(this.bones, this.model);
    this.bones.get('Head')?.getWorldQuaternion(this.headRest);
    this.feet = [...this.bones].filter(([n]) => /Foot|Toe/.test(n)).map(([, b]) => b);
    this.toes = this.look.float ? [...this.bones].filter(([n]) => /Foot$/.test(n)).map(([, b]) => b) : [];
    this.footRest = this.feet.length ? this.lowestFoot() : 0;
    // a tail instead of legs: remember how each of its bones lies, so it can swim from there
    for (let i = 0; this.bones.has(`Tail${i}`); i++) { const b = this.bones.get(`Tail${i}`)!; this.swim.push({ bone: b, rest: b.quaternion.clone(), frame: b.parent!.getWorldQuaternion(new THREE.Quaternion()) }); }
    if (this.bones.has('Hair0_0')) this.hair = new Hair(this.bones, this.bones.get('Head')!);
    if (this.look.hover) { this.wave = new Wave(this.look.trail); this.wave.mesh.visible = false; }
    for (const clip of gltf.animations) {
      this.inPlace(clip);
      const action = this.mixer.clipAction(clip);
      action.play();
      action.weight = 0;
      action.paused = true;
      this.actions.set(clip.name, action);
      this.lengths.set(clip.name, clip.duration);
    }
    this.flatFeet(gltf.animations);
    for (const slot of new Set(['walkF', 'walkB', 'dash', GAIT, this.look.walk ?? 'walkF'])) this.measurePace(slot);
    for (const [n, bone] of this.bones) if (!/^(Tail|Hair)/.test(n)) this.joints.push({ bone, raw: bone.quaternion.clone(), shown: bone.quaternion.clone(), off: new THREE.Quaternion(), late: LATE.find(([r]) => r.test(n))?.[1] ?? 1 });
    const hips = this.bones.get('Hips'); if (hips) { this.hipsRaw.copy(hips.position); this.hipsShown.copy(hips.position); }
    this.play('idle');
  }

  /**
   * The clips were made on somebody whose ankle sits higher over his toes. On a flat-footed body the same angles lift the heel, and he stands on his toes.
   * How far off the sole is when he just stands there is taken out of the ankle in every clip; the toes, which were right, keep lying as they lay.
   */
  private flatFeet(clips: THREE.AnimationClip[]) {
    const idle = this.actions.get('idle'); if (!idle || this.look.float || clips.some((c) => FLAT.has(c))) return;
    for (const c of clips) FLAT.add(c);
    const Q = () => new THREE.Quaternion(), rest = [...this.bones.values()].map((b) => [b, b.position.clone(), b.quaternion.clone(), b.scale.clone()] as const);
    const feet = ['Left', 'Right'].filter((s) => this.bones.has(`${s}Foot`)).map((s) => { const b = this.bones.get(`${s}Foot`)!; return { s, b, built: b.getWorldQuaternion(Q()) }; });
    idle.weight = 1; idle.time = 0; this.mixer.update(0); this.root.updateMatrixWorld(true);
    const fixes = feet.map(({ s, b, built }) => {
      const now = b.getWorldQuaternion(Q()), off = now.clone().multiply(built.invert()), ahead = new THREE.Vector3(0, 0, 1).applyQuaternion(off), tip = -Math.asin(Math.max(-1, Math.min(1, ahead.y)));
      const level = Q().setFromUnitVectors(ABOVE.clone().applyQuaternion(off), ABOVE);
      return { s, tip, turn: now.clone().invert().multiply(level).multiply(now) };
    });
    idle.weight = 0; this.mixer.update(0);
    for (const [b, p, q, k] of rest) { b.position.copy(p); b.quaternion.copy(q); b.scale.copy(k); }
    this.root.updateMatrixWorld(true);
    // the same clip under two names keeps its numbers in one place: once is enough
    const q = Q(), done = new Set<ArrayLike<number>>();
    for (const { s, tip, turn } of fixes) {
      if (tip < 0.2) continue;
      const back = turn.clone().invert();
      for (const c of clips) for (const t of c.tracks) {
        const foot = t.name === `${s}Foot.quaternion`; if (!foot && t.name !== `${s}ToeBase.quaternion` || done.has(t.values)) continue;
        done.add(t.values);
        for (let i = 0; i < t.values.length; i += 4) { q.fromArray(t.values, i); if (foot) q.multiply(turn); else q.premultiply(back); q.toArray(t.values, i); }
      }
    }
  }

  /** Metres of ground a travelling clip covers in a second, read from its planted foot. */
  private measurePace(key: string) {
    const action = this.actions.get(key), L = this.lengths.get(key);
    if (!action || !L) return;
    // the rest pose is needed again right after this (the weapon is fitted to it), so every bone is put back
    const rest = [...this.bones.values()].map((b) => [b, b.position.clone(), b.quaternion.clone(), b.scale.clone()] as const);
    action.weight = 1;
    const at: number[][] = [], n = 40, v = new THREE.Vector3(), low0 = this.feet.map((b) => b.getWorldPosition(v).y), soles: [number, number][][] = [];
    for (let i = 0; i <= n; i++) {
      action.time = (i / n) * L * 0.999; this.mixer.update(0); this.root.updateMatrixWorld(true);
      at.push(this.feet.filter((b) => /Foot$/.test(b.name)).flatMap((b) => { b.getWorldPosition(v); return [v.y, v.z]; }));
      soles.push(this.feet.map((b, k): [number, number] => { b.getWorldPosition(v); return [v.y - low0[k]!, v.z]; }));
    }
    action.weight = 0; this.mixer.update(0);
    for (const [b, p, q, s] of rest) { b.position.copy(p); b.quaternion.copy(q); b.scale.copy(s); }
    this.root.updateMatrixWorld(true);
    // whatever part of a foot carries him, heel first and toes last: how far it goes back in each fortieth of the clip
    if (!this.feet.length) return;
    // a part is down when it is near the lowest it ever gets in this clip, whatever the shape of the foot; low and going back is a step forwards
    const parts = this.feet.map((_, k) => { const ys = soles.map((q) => q[k]![0]), lo = Math.min(...ys); return { lo, mid: (lo + Math.max(...ys)) / 2 }; });
    let lean = 0; for (let i = 0; i < n; i++) parts.forEach((f, k) => { lean += (soles[i]![k]![1] - soles[i + 1]![k]![1]) * (soles[i]![k]![0] < f.mid ? 1 : -1); });
    const way = Math.sign(lean) || 1, went = Array.from({ length: n }, (_, i) => { const a = soles[i]!, b = soles[i + 1]!, high = (q: number) => a[q]![0] + b[q]![0] - 2 * parts[q]!.lo; let k = 0; for (let q = 1; q < a.length; q++) if (high(q) < high(k)) k = q; return (a[k]![1] - b[k]![1]) * way; });
    // the usual step sets the pace; no stretch of the clip may be rushed through or dragged out. Only its first moment, in which it stands still, is passed over
    const steps = went.filter((d) => d > 1e-4).sort((a, b) => a - b), mean = steps[steps.length >> 1] ?? 0.01, road = [0];
    // each step is evened out with its neighbours, round the loop and past that first moment
    const kept = went.slice(1).map((d) => Math.max(mean * 0.7, Math.min(mean * 1.5, d))), m = kept.length;
    went.forEach((_, i) => road.push(road.at(-1)! + (i ? [-2, -1, 0, 1, 2].reduce((q, o) => q + kept[(i - 1 + o + m) % m]!, 0) / 5 : mean * 0.12)));
    this.roads.set(key, road); this.pace.set(key, Math.max(0.5, road[n]! / L));
    // a foot is down while it is in the lowest quarter of its own travel
    const on: number[] = [], back: number[] = [];
    for (let f = 0; f < at[0]!.length; f += 2) {
      const ys = at.slice(0, n).map((q) => q[f]!), lo = Math.min(...ys), line = lo + (Math.max(...ys) - lo) * 0.25;
      for (let i = 0; i < n; i++) { const a = ys[i]!, b = ys[(i + 1) % n]!; if (a > line && b <= line) on.push(((i + (a - line) / (a - b)) / n) % 1); else if (a <= line && b > line) back.push(((i + (line - a) / (b - a)) / n) % 1); }
    }
    this.falls.set(key, { on, back });
  }

  /** Height of the lowest point of the skin right now. */
  private lowestSkin() {
    let y = Infinity;
    const v = new THREE.Vector3();
    for (const { mesh, index } of this.skin) for (const i of index) y = Math.min(y, mesh.localToWorld(mesh.getVertexPosition(i, v)).y);
    return y;
  }

  /** Squash flat (below 1) or stretch tall (above 1); it springs back by itself. */
  /** How level her gun is held, 0 to 1. */
  private level = 0;
  bend(v: number) { this.squash = v; this.squashV = 0; }

  private lowestFoot() {
    let y = Infinity;
    for (const b of this.feet) y = Math.min(y, b.matrixWorld.elements[13]!);
    return y;
  }

  /** The sim moves the fighter: drop the clip's own travel so it plays on the spot. */
  private inPlace(clip: THREE.AnimationClip) {
    const slot = this.clips[clip.name]?.slot ?? clip.name;
    const keepHeight = !['jump', 'airborne', 'jJ', 'airHit'].includes(slot);
    // on planted feet the hips may sway (holding them still would make the feet slide); only the travel comes out
    const planted = ['idle', 'crouch', 'crouchBlock', 'block', 'hit', 'hitHeavy', 'land'].includes(slot);
    const hips = clip.tracks.find((t) => t.name === 'Hips.position');
    const bone = this.bones.get('Hips');
    if (!hips || !bone?.parent) return;
    this.model.updateMatrixWorld(true);
    const toModel = new THREE.Matrix4().copy(this.model.matrixWorld).invert().multiply(bone.parent.matrixWorld);
    const back = toModel.clone().invert();
    const v = new THREE.Vector3(), first = new THREE.Vector3().fromArray(hips.values, 0).applyMatrix4(toModel);
    const end = new THREE.Vector3().fromArray(hips.values, hips.values.length - 3).applyMatrix4(toModel).sub(first);
    for (let i = 0; i < hips.values.length; i += 3) {
      v.fromArray(hips.values, i).applyMatrix4(toModel);
      const u = i / Math.max(1, hips.values.length - 3);
      if (planted) { v.x -= end.x * u; v.z -= end.z * u; } else { v.x = first.x; v.z = first.z; }
      if (!keepHeight) v.y = first.y;
      v.applyMatrix4(back).toArray(hips.values, i);
    }
  }

  async arm(loader: { loadAsync(url: string): Promise<GLTF> }, base: string) {
    const w = this.look.weapon;
    if (w) {
      try {
        const g = await loader.loadAsync(`${base}weapons/${w.file}.glb`);
        const mesh = g.scene;
        const rim = new THREE.Color(this.look.rim);
        mesh.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { const t = toon(m.material as THREE.Material, rim, w.plain ? undefined : this.look.paint); m.material = t; this.steel.push(t); } });
        // weapons come out of the pipeline with the grip at the origin and the blade along +Y, 1 m long
        mesh.scale.setScalar(w.length);
        this.weapon.add(mesh);
      } catch { /* no weapon file yet: fight bare-handed */ }
    }
    if (this.look.gun) { const g = blasterModel(); this.steel.push(g.material); this.weapon.add(g.model); }
    this.gripWeapon();
    const h = this.look.hat, head = this.bones.get('Head');
    if (h && head) {
      try {
        const model = (await loader.loadAsync(`${base}props/${h.file}.glb`)).scene, rim = new THREE.Color(this.look.rim);
        model.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { const b = new THREE.Box3().setFromBufferAttribute(m.geometry.attributes.position as THREE.BufferAttribute), t = this.look.fuel ? toon(m.material as THREE.Material, rim) : toon(m.material as THREE.Material, rim, undefined, null, this.fire, 'own', { tone: this.look.trail, lo: b.min.y - (b.max.y - b.min.y) * 9, hi: b.max.y, body: this.look.body ?? this.char }); m.material = t; this.materials.push(t); } });
        this.root.updateMatrixWorld(true);
        this.hat = new Hat(model, h.width, head, new THREE.Vector3(0, this.height - h.under, this.skull().z), h.back, this.look.outline, h.hard);
      } catch { /* bareheaded */ }
    }
    if (this.look.tails) this.findTails();
  }

  /** Put the weapon in the right fist: through the hollow, blade pointing forward when the arm is out in the T-pose. */
  private gripWeapon() {
    const hand = this.bones.get('RightHand'), knuckle = this.bones.get('RightHandMiddle1') ?? this.bones.get('RightHandIndex1');
    if (!hand) return;
    // the model still stands in its rest T-pose here: no clip has been applied yet. (Not skeleton.pose(): with
    // quantized meshes the bind matrices carry the mesh's scale and it would shrink the hips.)
    this.root.updateMatrixWorld(true);
    const handPos = hand.getWorldPosition(new THREE.Vector3());
    const fist = knuckle ? knuckle.getWorldPosition(new THREE.Vector3()).lerp(handPos, 0.35) : handPos;
    // in the bind pose the character faces +Z; a sword held in a fist with the arm out points forward
    const worldRot = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1));
    // a gun points along the arm instead, with its top where the thumb is
    if (this.look.gun) { const arm = this.bones.get('RightForeArm')!.getWorldPosition(new THREE.Vector3()), y = handPos.clone().sub(arm).normalize(), z = new THREE.Vector3(0, 0, 1).addScaledVector(y, -y.z).normalize(); worldRot.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3().crossVectors(y, z), y, z)); }
    const handRot = hand.getWorldQuaternion(new THREE.Quaternion());
    hand.add(this.weapon);
    this.weapon.position.copy(hand.worldToLocal(fist.clone()));
    this.weapon.quaternion.copy(handRot.invert().multiply(worldRot)); this.grip.copy(this.weapon.quaternion);
    // weapons are sized in metres, whatever scale the armature carries
    this.weapon.scale.setScalar(1 / hand.getWorldScale(new THREE.Vector3()).x);
  }

  /** The two tails on the model's own headband: marked on the mesh once, then bent by the wind in the shader. */
  private findTails() {
    const head = this.bones.get('Head'), body = this.skin[0]?.mesh;
    if (!head || !body) return;
    this.root.updateMatrixWorld(true);
    this.tails = new Bandana(head, body, this.look.tails!);
    Object.assign(this.bend3, this.tails.uniforms);
  }

  /** Turn the whole body on the spot until the face looks `turn` radians to the right of the viewer. For stills only: the next sync puts it back. */
  turnFace(turn: number) {
    const head = this.bones.get('Head'); if (!head) { this.root.rotation.y = turn; this.root.updateMatrixWorld(true); return; }
    const f = new THREE.Vector3(0, 0, 1).applyQuaternion(head.getWorldQuaternion(new THREE.Quaternion()).multiply(this.headRest.clone().invert()));
    this.root.rotation.y += turn - Math.atan2(f.x, f.z); this.root.updateMatrixWorld(true);
  }

  private play(key: string) {
    if (key === this.currentKey) return;
    const next = this.actions.get(key);
    if (!next) return;
    if (this.current) this.current.weight = 0;
    this.current = next; this.currentKey = key; next.weight = 1;
  }

  /**
   * One clip plays at a time, and whatever the body was doing when it changed is carried over and melts away: no two
   * clips are ever averaged into a limp in-between, and the same clip can start again without a jump.
   */
  private flow(what: string, secs: number, dt: number) {
    const hips = this.bones.get('Hips');
    // the mixer only writes what changed since last time, so it must find its own numbers here, not ours
    for (const j of this.joints) j.bone.quaternion.copy(j.raw);
    hips?.position.copy(this.hipsRaw);
    this.mixer.update(0);
    for (const j of this.joints) j.raw.copy(j.bone.quaternion);
    if (hips) this.hipsRaw.copy(hips.position);
    if (what !== this.doing) {
      if (this.doing && secs > 0) { for (const j of this.joints) j.off.copy(j.shown).multiply(STILL.copy(j.raw).invert()); this.hipsOff.copy(this.hipsShown).sub(this.hipsRaw); this.flowT = 0; this.flowD = secs; } else this.flowT = 9;
      this.doing = what;
    }
    this.flowT += dt;
    const left = (late: number) => { const t = Math.min(1, this.flowT / (this.flowD * late)); return 1 - t * t * t * (t * (t * 6 - 15) + 10); };
    for (const j of this.joints) { const k = left(j.late); if (k > 0) j.bone.quaternion.copy(STILL.identity().slerp(j.off, k).multiply(j.raw)); j.shown.copy(j.bone.quaternion); }
    if (hips) { hips.position.addScaledVector(this.hipsOff, left(1)); this.hipsShown.copy(hips.position); }
  }

  private has = (k: string) => this.actions.has(k);
  private pick(...keys: string[]) { return keys.find((k) => this.has(k)) ?? 'idle'; }

  /** Lay the sim's state onto the model. `frozen` holds the pose (hitstop). */
  sync(p: SimFighter, dt: number, frozen: boolean, cloth = false) {
    const def = ROSTER[p.char]!;
    if (!frozen) this.clock += dt;
    const x = p.x / 1000, y = p.y / 1000;
    this.root.position.set(x, y, this.depth);
    // turn to face the opponent, angled a little toward the camera
    const gone = Math.hypot(x - this.lastX, this.depth - this.lastD), along = this.stroll && p.state === 'walkF' && gone > 1e-4 && gone < 0.5;
    const target = along ? Math.atan2(x - this.lastX, this.depth - this.lastD) : this.heading ?? (p.facing === 1 ? Math.PI / 2 - 0.32 : -Math.PI / 2 + 0.32);
    this.yaw += (target - this.yaw) * Math.min(1, dt * (this.stroll ? 8 : 18));
    this.root.rotation.set(0, this.yaw, 0);

    if (!frozen) this.walked += Math.min(0.5, Math.hypot(x - this.lastX, this.depth - this.lastD)); this.lastD = this.depth;
    const stride = (k: string, back = false) => {
      const road = this.roads.get(k); if (!road) return this.walked / 1.4 / def.tempo;
      const n = road.length - 1, T = road[n]!, m = this.walked % T, d = back ? T - m : m; let i = 0; while (i < n - 1 && road[i + 1]! < d) i++;
      return (((i + (d - road[i]!) / (road[i + 1]! - road[i]!)) / n) * (this.lengths.get(k) ?? 1)) / def.tempo;
    };
    let key = 'idle', time = 0, fade = this.stroll && p.state === 'idle' ? 0.3 : FLOW[p.state] ?? 0.1, lean = 0, yaw = 0, flip = 0, roll = 0;
    const sec = p.frame / 60;
    const len = (k: string) => this.lengths.get(k) ?? 1;
    switch (p.state) {
      case 'idle': key = this.pick(this.look.idle ?? 'idle', 'idle'); time = this.clock * (this.look.stoop ? 1.5 : 1); lean = this.look.stoop ?? 0; break;
      // on guard they walk; running is what a dash is for
      case 'walkF': lean = this.look.stoop ?? 0; key = this.pick(this.gait ?? this.look.walk ?? 'walkF', 'walkF'); time = stride(key); break;
      // a blade is coming: the guard is up the moment they hold away, not when it lands
      case 'walkB': if (p.blocking && p.vx === 0) { key = this.pick('block'); time = len(key) * 0.4; break; } if (this.look.walk && this.has(this.look.walk)) { key = this.look.walk; time = stride(key, true); lean = (this.look.stoop ?? 0) * 0.5; break; } key = this.pick('walkB', 'walkF'); time = stride(key); break;
      case 'crouch': key = p.blocking ? this.pick('crouchBlock', 'crouch') : this.pick('crouch'); time = sec; break;
      case 'dash': key = this.pick('dash', 'walkF'); time = Math.min(sec * 2.6, stride(key)); lean = 0.42; break;
      case 'backdash': key = this.pick('backdash', 'walkB'); time = sec / (17 / 60) * len(this.pick('backdash', 'walkB')); break;
      case 'airdash': key = this.pick('airborne', 'jump'); time = 0.1; lean = p.vx * p.facing > 0 ? 0.95 : -0.5; break;
      case 'parry': key = this.pick('block'); time = Math.min(len(key) * 0.4, sec * 2); lean = -0.12; break;
      case 'prejump': key = this.pick('jump'); time = len('jump') * 0.25; break;
      case 'air': key = this.pick('airborne', 'jump'); time = key === 'jump' ? len('jump') * 0.5 : sec; lean = 0.12 * Math.max(-1, Math.min(1, p.vy / 120)); if (p.tumble > 0) { const t = 1 - p.tumble / TUMBLE; flip = (p.vx * p.facing < 0 ? -1 : 1) * (1 - (1 - t) ** 2) * Math.PI * 2; } break;
      // the blade came back off a guard: thrown open, arms wide, until he has it under control again
      case 'recoil': key = this.pick('hitHeavy~receiving-a-big-hit-from-a-straight-punch', 'hitHeavy', 'hit'); time = Math.min(len(key) * 0.45, sec * 1.7); lean = -0.34 * Math.min(1, p.stun / 14); break;
      case 'land': key = this.pick('land', 'idle'); time = len(key) * 0.55 + sec; break;
      case 'attack': {
        const m = moveOf(p);
        if (!m) break;
        // whatever the move was going to look like: whoever is in the cockpit sits
        const own = this.seat ? SIT : OWN[p.char]?.[SAME[p.move] ?? p.move];
        const turn = Math.min(1, Math.max(0, (p.frame - m.startup * 0.25) / (m.startup * 0.75 + Math.min(m.active, 40) + m.recovery * 0.3))), eased = turn * turn * (3 - 2 * turn) * Math.PI * 2;
        const s = own === undefined ? STRIKES[SAME[p.move] ?? p.move] : own;
        key = s && this.has(s.clip) ? s.clip : this.pick(m.clip, '5J');
        const L = len(key), hit = L * (s?.at ?? IMPACT), way = s?.reverse ? -1 : 1;
        const room = s?.reverse ? [L - hit, hit] : [hit, L - hit];
        // only the stretch around the strike is played: a short wind-up that snaps into the first active frame,
        // then the follow-through at close to the clip's own pace
        const before = Math.min(room[0]!, (m.startup / 60) * 2.6), after = Math.min(room[1]!, ((m.active + m.recovery) / 60) * 1.25);
        if (p.frame <= m.startup) time = hit - way * before * (1 - (p.frame / Math.max(1, m.startup)) ** 1.8);
        else {
          const since = p.frame - m.startup;
          if (s?.sweep) {
            const k = Math.min(1, since / m.active);
            time = since <= m.active ? L * (s.sweep[0] + (s.sweep[1] - s.sweep[0]) * k) : L * Math.min(0.99, s.sweep[1] + (0.12 * (since - m.active)) / m.recovery);
          } else if ((m.hits ?? 1) > 1 && since <= m.active) {
            // a flurry: swing back and forth through the strike, once per blow
            const beat = (since / m.active) * m.hits!;
            time = hit + (Math.abs(((beat + 1) % 2) - 1) - 0.5) * L * 0.2;
          } else time = hit + way * after * Math.min(1, since / (m.active + m.recovery));
        }
        // once round is enough, and a clip that turns by itself is not turned again
        const once = (n = 0) => (/spin|hurricane/.test(key) ? 0 : Math.max(-1, Math.min(1, n))) * eased;
        yaw = once(s?.yaw); flip = once(s?.flip); roll = once(s?.roll);
        lean = (s?.pitch ?? 0) * Math.min(1, p.frame / Math.max(1, m.startup)) * (1 - Math.max(0, p.frame - m.startup - m.active) / Math.max(1, m.recovery));
        fade = Math.min(0.12, m.startup / 60);
        break;
      }
      case 'hit': key = p.stun > 18 ? this.pick('hitHeavy', 'hit') : this.pick('hit'); time = Math.min(len(key), sec * 1.5); break;
      case 'block': key = p.crouching ? this.pick('crouchBlock', 'block') : this.pick('block'); time = len(key) * 0.4; break;
      case 'airHit': key = this.pick('airHit', 'hitHeavy'); time = Math.min(len(key) * 0.6, sec * 0.9); break;
      case 'down': key = this.pick('down', 'ko'); time = Math.min(len(key), len(key) * 0.55 + sec); break;
      case 'getup': key = this.pick('getup'); time = (p.frame / 26) * len(key); break;
      case 'ko': key = this.pick('ko', 'down'); time = Math.min(len(key) - 0.01, sec * 0.9); break;
      case 'win': key = this.pick('win', 'taunt'); time = Math.min(len(key) - 0.01, sec); break;
    }
    // no steps for somebody whose feet are off the ground: he leans into it and is carried there
    if (this.look.float && !this.grounded && (p.state === 'walkF' || (p.state === 'walkB' && p.vx !== 0))) { key = this.pick(this.look.idle ?? 'idle', 'idle'); time = this.clock * 1.5; lean = p.state === 'walkF' ? 0.36 : -0.2; }
    if (this.preview && this.has(this.preview)) { key = this.preview; time = this.clock % len(key); lean = 0; }
    this.play(key);
    if (this.current) {
      const L = len(key);
      const loop = this.clips[key]?.loop ?? false;
      this.current.time = loop ? (time * def.tempo) % L : Math.min(L - 1e-3, Math.max(0, time));
    }
    // the sound of a step belongs to the foot, not to a clock
    const steps = p.state === 'walkF' || p.state === 'walkB' ? this.falls.get(key) : undefined;
    if (steps && this.current && !frozen) {
      const now = this.current.time / len(key), was = this.phase; let gone = now - was; if (gone > 0.5) gone -= 1; else if (gone < -0.5) gone += 1;
      if (this.phaseKey === key && was >= 0 && Math.abs(gone) < 0.3) { const past = (m: number) => { const d = gone > 0 ? (m - was + 1) % 1 : (was - m + 1) % 1; return d > 0 && d <= Math.abs(gone); }; if ((gone > 0 ? steps.on : steps.back).some(past)) this.fell = true; }
      this.phase = now; this.phaseKey = key;
    } else if (!frozen) this.phase = -1;
    // the same thing started over (a second cut with the same clip) is a new thing
    if (['attack', 'hit', 'airHit', 'block'].includes(p.state) && p.frame < this.lastFrame) this.doing += '!';
    this.lastFrame = p.frame;
    this.flow(p.state === 'attack' ? `${p.move}${key}` : key, fade, frozen && !cloth ? 0 : dt);
    if (this.dancer) {
      const d = this.dancer, m = p.state === 'attack' ? moveOf(p) : null; let turn = 0, front = 0;
      if (m?.fx === 'bump') {
        // the wind-up goes the wrong way first
        const f = p.frame, s = m.startup, k = f < s ? -Math.sin(Math.min(1, f / (s * 0.75)) * Math.PI * 0.5) * (f < s * 0.75 ? 1 : 1 - ((f - s * 0.75) / (s * 0.25)) * 1.4) : 1 - 0.5 * Math.max(0, (f - s - m.active) / m.recovery), w = Math.min(1, f / 5, Math.max(0, (s + m.active + m.recovery - f) / 9));
        turn = d.bump(k, p.facing, w);
      } else { if (this.dancing !== null && this.dancing >= 0) d.enter(this.dancing); turn = d.dance(this.dancing !== null, frozen ? 0 : dt); front = d.weight; }
      if (front > 0) lean = 0;
      // a dance is for whoever is watching
      this.root.rotation.y = this.yaw * (1 - 0.72 * front) + turn;
    }
    // weight: the body hangs back when he sets off and tips on when he stops
    if (!frozen) { const v = p.y === 0 && p.state !== 'attack' ? (p.vx * p.facing) / 50 : 0; lean += Math.max(-0.16, Math.min(0.16, (this.pull - v) * -0.1)); this.pull += (v - this.pull) * Math.min(1, dt * 7); }
    if (this.whirl) flip = this.whirl;
    if (this.preview) yaw = flip = roll = 0;
    if (this.swim.length && !frozen) {
      // one smooth wave from the hips to the fin; faster water, faster strokes, and it curls up behind in the air
      const speed = Math.abs(x - this.lastX) / Math.max(dt, 1e-3), lift = THREE.MathUtils.clamp(p.y / 900, 0, 1);
      this.stroke += dt * (2.6 + Math.min(7, speed) * 0.75);
      const up = new THREE.Vector3(0, 1, 0), across = new THREE.Vector3(1, 0, 0), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), n = this.swim.length;
      this.swim.forEach((t, i) => {
        const u = (i + 1) / n, beat = Math.sin(this.stroke - i * 0.72) * (0.05 + 0.13 * u);
        q1.setFromAxisAngle(across, beat + lift * 0.16 + 0.05).multiply(q2.setFromAxisAngle(up, (Math.PI / 2 / n) * TAIL_TURN));
        // the turn is meant in the body's axes; the bone lives in its parent's
        q2.copy(t.frame).invert().multiply(q1).multiply(t.frame).multiply(t.rest); t.bone.quaternion.slerp(q2, 1 - Math.exp(-dt * 16));
      });
    }
    if (!frozen) this.model.rotation.x += (lean - this.model.rotation.x) * Math.min(1, dt * 22);

    // turns go round the hips, wherever the clip has them now; a drill goes round the spine
    this.pivot.quaternion.identity(); this.pivot.position.set(0, 0, 0); this.inner.position.set(0, 0, 0);
    const turning = Math.abs(flip) + Math.abs(yaw) + Math.abs(roll) > 1e-3, hips = this.bones.get('Hips');
    if (turning && hips) {
      this.root.updateMatrixWorld(true);
      const c = this.inner.worldToLocal(hips.getWorldPosition(new THREE.Vector3())), spine = this.inner.worldToLocal(this.face()).sub(c).normalize(), q = new THREE.Quaternion();
      this.pivot.quaternion.setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw).multiply(q.setFromAxisAngle(new THREE.Vector3(1, 0, 0), flip)).multiply(q.setFromAxisAngle(spine, roll));
      this.pivot.position.copy(c); this.inner.position.copy(c).negate();
      // upside down on the ground the head needs the room the feet had
      if (p.y === 0) this.pivot.position.y += ((1 - Math.cos(flip)) / 2) * this.height * 0.28;
    }

    this.fire.uBlaze.value = this.blaze; this.fire.uShut.value = this.shut ? 1 : 0; this.fire.uFireT.value += dt; for (const f of this.flames) f.visible = this.blaze > 0.02;
    if (!frozen) this.hat?.update(dt);
    // impact flash
    this.flash = Math.max(0, this.flash - dt * 6);
    for (const m of this.materials) m.userData.flash.value = this.flash;
    // squash and stretch on a stiff spring; it keeps moving through a freeze so impacts stay alive
    for (let left = Math.min(dt || 0, 0.05); left > 0; left -= 0.008) { const h = Math.min(0.008, left); this.squashV += ((1 - this.squash) * 620 - this.squashV * 26) * h; this.squash += this.squashV * h; }
    const wide = 1 / Math.sqrt(Math.max(0.4, this.squash));
    this.root.scale.set(wide, this.squash, wide);

    this.model.position.y -= this.raised; this.raised = 0;
    this.root.updateMatrixWorld(true);
    if (!frozen) {
      const lying = ['down', 'getup', 'ko'].includes(p.state) && p.y === 0;
      const standing = this.feet.length > 0 && p.y === 0 && !lying && !['airHit', 'dash', 'backdash'].includes(p.state);
      // a body on the floor touches it with whatever part is lowest, not with its feet
      const off = lying ? -(this.lowestSkin() - this.groundFix) : standing ? this.footRest + (this.dancer?.air ?? 0) * this.model.getWorldScale(SCALE).y - (this.lowestFoot() - this.groundFix) : 0;
      // in the middle of a somersault the feet are nowhere near the floor, and must not be pulled to it
      if (!(turning && Math.abs(flip) + Math.abs(roll) > 1e-3)) {
      const next = this.groundFix + (Math.max(-1.2, Math.min(0.6, off)) - this.groundFix) * Math.min(1, dt * (lying ? 40 : 25));
      this.groundFix = next;
      }
      this.model.position.y = this.standY + this.groundFix + (this.look.hover && !lying ? this.look.hover + 0.035 * Math.sin(this.clock * 2.3) : 0);
      this.root.updateMatrixWorld(true);
    }
    this.bothDown(p, dt, frozen);
    if (this.look.float) {
      const down = ['down', 'getup', 'ko', 'airHit', 'hit'].includes(p.state), want = down || this.grounded || p.y > 0 ? 0 : p.state === 'attack' || p.state === 'crouch' ? 0.4 : 1;
      if (this.grounded) this.aloft = 0; else if (!frozen) this.aloft += (want - this.aloft) * Math.min(1, dt * 7);
      const c = this.clock, k = this.aloft; this.raised = this.look.float * k + 0.045 * k * Math.sin(c * 1.9); this.model.position.y += this.raised;
      // nobody stands on air: one knee is drawn up, the other leg trails, both drift, and at speed they stream out behind
      const go = dt > 0 && !frozen ? THREE.MathUtils.clamp(((x - this.lastX) / dt) * p.facing, -5, 9) : this.glide; this.glide += (go - this.glide) * Math.min(1, dt * 6);
      const s = this.glide * 0.085 * k, a = 0.09 * Math.sin(c * 1.9 + 0.7) * k, b = 0.09 * Math.sin(c * 1.9 + 2.4) * k, drawn = k * Math.max(0.15, 1 - Math.abs(this.glide) * 0.16);
      this.swing('LeftUpLeg', -0.72 * drawn + s + a); this.swing('LeftLeg', 1.12 * drawn + Math.abs(s) * 0.5 + a); this.swing('RightUpLeg', -0.06 * drawn + s * 1.15 + b); this.swing('RightLeg', 0.42 * drawn + Math.abs(s) * 0.7 - b);
      // toes hang when nothing is under them
      for (const t of this.toes) t.rotateX(0.62 * k);
      this.root.updateMatrixWorld(true);
    }
    if (!this.aura && (this.lit || this.look.aura || this.look.float)) { this.aura = new Aura(this.tone, this.height, this.girth()); this.root.add(this.aura.group); }
    if (this.aura) this.burnRound(p, x, y, dt, frozen, !!(this.lit || this.look.aura || this.look.float));
    this.weapon.visible = !this.seat;
    if (this.seat) {
      // in the cockpit: small, tipped with it, and looking a little more our way
      const s = this.seat, k = s.k, one = 1 + (s.size - 1) * k;
      this.root.position.x += s.x * k; this.root.position.y += (s.y - this.groundFix * one) * k; this.root.scale.multiplyScalar(one);
      this.root.quaternion.setFromAxisAngle(OUT, s.tilt * k).multiply(STILL.setFromAxisAngle(ABOVE, this.yaw - p.facing * 0.45 * k)); this.root.updateMatrixWorld(true);
    }
    if (this.hair) { this.bones.get('Head')!.updateWorldMatrix(true, false); this.hair.update(frozen && !cloth ? 0 : dt); }
    const carry = this.look.weapon?.carry;
    if (carry) {
      if (!frozen) this.carried += ((['idle', 'walkF', 'walkB', 'crouch', 'land', 'block', 'prejump'].includes(p.state) && !this.seat ? 1 : 0) - this.carried) * Math.min(1, dt * 14);
      this.weapon.quaternion.copy(this.grip);
      if (this.carried > 0.01) {
        const s = Math.sin(this.yaw), c = Math.cos(this.yaw), way = new THREE.Vector3(carry[0] * s - carry[2] * c, carry[1], carry[0] * c + carry[2] * s).normalize();
        this.weapon.quaternion.slerp(this.weapon.parent!.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(new THREE.Quaternion().setFromUnitVectors(ABOVE, way)), this.carried);
      }
    }
    // a gun that goes off is level, whatever the arm is doing: what comes out of it flies straight
    if (this.look.gun) {
      const m = moveOf(p), fires = !!m && ['shot', 'laser', 'auto', 'missile', 'boom'].includes(m.fx ?? '') && p.frame > m.startup - 6 && p.frame <= m.startup + m.active + 4;
      if (!frozen || fires) this.level += ((fires ? 1 : 0) - this.level) * Math.min(1, Math.max(dt, 1 / 60) * 26);
      this.weapon.quaternion.copy(this.grip);
      if (this.level > 0.01) {
        const y = new THREE.Vector3(p.facing, 0, 0), z = new THREE.Vector3(0, 1, 0), way = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3().crossVectors(y, z), y, z));
        this.weapon.quaternion.slerp(this.weapon.parent!.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(way), this.level);
      }
    }
    this.weapon.updateMatrixWorld(true);
    // empty hands cut a shorter stroke than steel
    const long = this.look.weapon ? this.look.weapon.length : this.look.gun ? MUZZLE : 0.42;
    this.bladeBase.set(0, this.look.weapon ? 0.18 : -0.12, 0).applyMatrix4(this.weapon.matrixWorld);
    this.bladeTip.set(0, long, /* the barrel sits on top of the fist */ this.look.gun ? 0.1 : 0).applyMatrix4(this.weapon.matrixWorld);

    if (this.tails) {
      if (Math.abs(x - this.lastX) > 1) this.tails.settle();
      const vel = new THREE.Vector3((x - this.lastX) / Math.max(dt, 1e-3), (y - this.lastY) / Math.max(dt, 1e-3), 0);
      this.tails.update(frozen && !cloth ? 0 : dt, vel, p.facing, this.bladeBase, this.bladeTip, this.hat);
    }
    this.wave?.update(frozen ? 0 : dt, x, p.facing, dt > 0 ? THREE.MathUtils.clamp(((x - this.lastX) / dt) * p.facing, -12, 14) : 0, y, this.inkV, this.depth);
    this.lastX = x; this.lastY = y;
    this.ghosts.update(dt);
  }

  /** Print the fighter as on the poster: black, one blue, white hair (0 lit .. 1 printed). */
  poster(v: number) { this.posterV = v; }

  /** Turn the fighter into a black silhouette (0 lit .. 1 ink). The weapon stays lit in a fight and goes black with `all`. */
  /** The other colours, when both sides are the same fighter. */
  private second = false;
  get tone() { return this.second ? twinTone(this.look.trail) : this.look.trail; }
  /** The second of two of the same: body, fire, after-images, water and flame in the other colours. */
  twin(on: boolean) {
    if (on === this.second) return; this.second = on;
    const n = on ? BORN[this.look.body ?? this.char] ?? 1 : 0, tone = this.tone, rim = on ? twinTone(this.look.rim) : this.look.rim;
    for (const m of [...this.materials, ...(this.look.gun ? this.steel : [])]) { m.userData.twin.value = n; if (this.materials.includes(m)) m.userData.rim.value.set(rim); }
    for (const f of this.flames) { const c = ((f as THREE.Mesh).material as THREE.MeshBasicMaterial).color; if (on) c.setRGB(c.b, c.r, c.g); else c.setRGB(c.g, c.b, c.r); }
    this.ghosts.tint(tone); this.wave?.tint(tone); this.aura?.tint(tone);
  }
  ink(target: number, dt: number, all = false) {
    this.inkV = dt > 0 && target < this.inkV ? Math.max(target, this.inkV - dt * 8) : target;
    for (const m of this.steel) m.userData.ink.value = all ? this.inkV : 0;
    for (const m of this.materials) { m.userData.ink.value = this.inkV; m.userData.poster.value = this.posterV; }
  }

  hitFlash(strength = 0.85) { this.flash = strength; }

  /** Where lightning can jump from and to: the ends of him, and the places in between. */
  joint(name: 'Head' | 'LeftHand' | 'RightHand' | 'LeftArm' | 'RightArm' | 'LeftForeArm' | 'RightForeArm' | 'LeftLeg' | 'RightLeg' | 'LeftFoot' | 'RightFoot' | 'Spine2' | 'Hips', out = new THREE.Vector3()) { const b = this.bones.get(name); return b ? b.getWorldPosition(out) : null; }
  /** The middle of the head, wherever the head is. */
  skull(out = new THREE.Vector3()) { const a = this.bones.get('Head'), b = this.bones.get('HeadTop_End'); if (!a || !b) return this.face(out); a.getWorldPosition(out); return out.lerp(b.getWorldPosition(new THREE.Vector3()), 0.42); }
  /** World point of the head, for close shots and portraits. */
  face(out = new THREE.Vector3()) { return (this.bones.get('Head') ?? this.root).getWorldPosition(out); }

  /** World point near the chest, for sparks and the camera. */
  private glide = 0;
  /** Half the width of the body at the belt, in metres, from the model as it was made. */
  private girth() {
    const m = this.skin[0]?.mesh; if (!m) return 0.26;
    const a = m.geometry.attributes.position!, xs: number[] = []; m.geometry.computeBoundingBox(); const b = m.geometry.boundingBox!, tall = b.max.y - b.min.y;
    for (let i = 0; i < a.count; i += 3) { const k = (a.getY(i) - b.min.y) / tall; if (k > 0.32 && k < 0.48) xs.push(Math.abs(a.getX(i))); }
    xs.sort((p, q) => p - q); return Math.min(0.42, (xs[Math.floor(xs.length * 0.95)] ?? 0.13) / tall) * this.height;
  }
  /** Turn a bone about the line through both hips: plus is back, minus is forward and up. */
  private swing(name: string, angle: number) {
    const b = this.bones.get(name); if (!b?.parent) return;
    const from = b.parent.getWorldQuaternion(new THREE.Quaternion()).invert(), axis = new THREE.Vector3(1, 0, 0).applyQuaternion(this.model.getWorldQuaternion(new THREE.Quaternion())).applyQuaternion(from);
    b.quaternion.premultiply(from.setFromAxisAngle(axis, angle)); b.updateMatrixWorld(true);
  }
  /** Ground that is not level: each leg bends until its foot is as far off the ground under it as it was off level ground, which was put `at` this height. */
  plant(under: (x: number) => number, at: number) {
    for (const side of ['Left', 'Right']) { const foot = this.bones.get(`${side}Foot`); if (foot) this.reach(side, under(foot.getWorldPosition(new THREE.Vector3()).x) - at); }
  }
  /** Whoever stands, stands on both feet: hips wider or legs shorter than the clip was made for would leave the far one hanging. */
  private stood = 0;
  private bothDown(p: SimFighter, dt: number, frozen: boolean) {
    const on = !this.look.float && !this.dancer?.air && !this.seat && p.y === 0 && ['idle', 'block', 'crouch', 'land'].includes(p.state);
    if (!frozen) this.stood += ((on ? 1 : 0) - this.stood) * Math.min(1, dt * 14);
    if (this.stood < 0.02 || this.feet.length < 2 || p.y > 0) return;
    const toes = ['Left', 'Right'].map((s) => ({ s, b: this.bones.get(`${s}ToeBase`) ?? this.bones.get(`${s}Foot`)! })), floor = Math.min(...toes.map((t) => t.b.matrixWorld.elements[13]!));
    for (const { s, b } of toes) { const hangs = b.matrixWorld.elements[13]! - floor; if (hangs > 0.004) this.reach(s, -hangs * this.stood * Math.max(0, Math.min(1, (0.24 - hangs) / 0.1))); }
  }
  /** Bends one leg so that its foot comes `dy` higher or lower. */
  private reach(side: string, dy: number) {
    const aim = (b: THREE.Bone, from: THREE.Vector3, to: THREE.Vector3) => { const q = new THREE.Quaternion().setFromUnitVectors(from.normalize(), to.normalize()).multiply(b.getWorldQuaternion(new THREE.Quaternion())); b.quaternion.copy(b.parent!.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(q)); b.updateMatrixWorld(true); };
    {
      const up = this.bones.get(`${side}UpLeg`), leg = this.bones.get(`${side}Leg`), foot = this.bones.get(`${side}Foot`); if (!up || !leg || !foot || Math.abs(dy) < 1e-3) return;
      const H = up.getWorldPosition(new THREE.Vector3()), K = leg.getWorldPosition(new THREE.Vector3()), A = foot.getWorldPosition(new THREE.Vector3());
      const a = K.distanceTo(H), b = A.distanceTo(K), way = A.clone().setY(A.y + dy).sub(H), d = Math.min((a + b) * 0.999, Math.max(Math.abs(a - b) * 1.01, way.length())), dir = way.normalize(), knee = K.clone().sub(H), out = knee.clone().addScaledVector(dir, -knee.dot(dir));
      if (out.lengthSq() < 1e-5) out.set(Math.sin(this.yaw), 0, Math.cos(this.yaw)); out.normalize();
      const c = Math.max(-1, Math.min(1, (a * a + d * d - b * b) / (2 * a * d))), to = H.clone().addScaledVector(dir, d), sole = foot.getWorldQuaternion(new THREE.Quaternion());
      aim(up, knee, dir.clone().multiplyScalar(c).addScaledVector(out, Math.sqrt(1 - c * c)));
      leg.getWorldPosition(K); aim(leg, foot.getWorldPosition(A).sub(K), to.sub(K));
      // the sole stays as level as it was
      foot.quaternion.copy(leg.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(sole)); foot.updateMatrixWorld(true);
    }
  }
  /** The flame stands where the hips are and leans the way the body does. */
  private burnRound(p: SimFighter, x: number, y: number, dt: number, frozen: boolean, on: boolean) {
    const hips = this.bones.get('Hips'), top = this.bones.get('Head'); let at: THREE.Vector3 | undefined, tip = 0;
    if (hips && top) { const h = hips.getWorldPosition(new THREE.Vector3()), t = top.getWorldPosition(new THREE.Vector3()).sub(h); tip = t.x / Math.max(0.25, Math.abs(t.y)); at = this.root.worldToLocal(h); }
    this.aura!.update(frozen ? 0 : dt, this.root.rotation.y, y, dt > 0 ? (x - this.lastX) / dt : 0, !on || this.seat || (this.inkV > 0.4 && !this.halo) || this.posterV > 0 || p.state === 'ko' || p.state === 'down' ? 0 : 1, at, -tip);
  }
  chest(out = new THREE.Vector3()) { return (this.bones.get('Spine2') ?? this.root).getWorldPosition(out); }
}
