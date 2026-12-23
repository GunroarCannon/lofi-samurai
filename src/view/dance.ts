// Dances that no motion file has: written down as numbers on a beat, and laid on the bones here. Hips lead, the chest answers,
// the head comes last; the feet stay where they are planted and the knees work out the rest. She keeps the gun in her hand.
import * as THREE from 'three';

type V3 = [number, number, number];
/** One moment of a dance. Lengths are in legs, angles in radians. +X is her left, +Z is where she faces. */
interface Step {
  /** Pelvis: moved, and turned (pitch forward, yaw to her left, roll lifts the left side). */
  hip: V3; tip: V3;
  /** The chest and the head, counted from what they stand on. */
  chest: V3; head: V3;
  /** Upper arm and forearm, left and right: which way each points, seen from the chest. */
  lu: V3; lf: V3; ru: V3; rf: V3;
  /** Feet: out from under the hip, forward, and how far the heel is up. */
  l: V3; r: V3;
  /** Left hand on the hip: it stays on the outside of it wherever the hip goes. 0 or 1. */
  hand: number;
  /** The whole of her, on the spot. */
  turn: number;
}
const TAU = Math.PI * 2, BPM = 118, sin = (b: number) => Math.sin(b * TAU), mix = (a: number, b: number, k: number) => a + (b - a) * k;
const ease = (k: number) => { const t = Math.min(1, Math.max(0, k)); return t * t * (3 - 2 * t); };
/** Side to side, one side a beat: it arrives early and then sits there. */
const pop = (b: number) => Math.tanh(3 * Math.sin(b * Math.PI + 0.35)) * (1 + 0.12 * Math.sin(b * TAU));
/** Down on every beat. */
const bob = (b: number) => 0.5 + 0.5 * Math.cos(b * TAU);
const HAND_ON_HIP: { u: V3; f: V3 } = { u: [0.72, -0.62, -0.34], f: [-0.72, -0.5, 0.42] };
const other = (v: V3): V3 => [-v[0], v[1], v[2]];
// (the helmet is wide: a raised arm goes out before it goes up)
const UP: { u: V3; f: V3 } = { u: [-0.98, 0.06, 0.18], f: [-0.62, 0.86, 0.2] };

/** What every hip does when it goes to one side `s` (-1 to 1, + is her left): that leg is straight, the other heel is up. */
const swing = (s: number, big = 1): Pick<Step, 'hip' | 'tip' | 'chest' | 'head' | 'l' | 'r'> => ({
  hip: [0.225 * s * big, -0.08 - 0.06 * Math.abs(s), 0], tip: [0, 0.18 * s * big, 0.35 * s * big], chest: [-0.05, -0.26 * s * big, -0.54 * s * big], head: [0, 0.12 * s, 0.24 * s * big],
  l: [0.07, 0.02, Math.max(0, -s) * 0.6 * big], r: [0.07, 0.02, Math.max(0, s) * 0.6 * big],
});

/** One hand on the hip, the gun in the air, and the hips say no. */
function hips(b: number): Step {
  const s = pop(b), w = sin(b / 2 + 0.1);
  return { ...swing(s, 1.15), lu: HAND_ON_HIP.u, lf: HAND_ON_HIP.f, ru: UP.u, rf: [UP.f[0] + 0.3 * w, UP.f[1], UP.f[2] + 0.1], hand: 1, turn: 0.12 * sin(b / 8) };
}
/** Shoulders, twice a beat: down in front, and back up again. */
function shimmy(b: number): Step {
  const s = sin(b * 2), low = 0.5 - 0.5 * Math.cos((b / 4) * TAU), side = pop(b / 2) * 0.5, k = swing(side, 0.8);
  return { ...k, hip: [k.hip[0], -0.12 - 0.14 * low, -0.1 * low], tip: [0.3 * low, 0, k.tip[2]], chest: [0.16 * low - 0.12, 0.36 * s, 0.13 * s - 0.2 * side], head: [-0.4 * low, -0.3 * s, 0.14 * side],
    lu: [0.86, -0.42 + 0.12 * s, 0.24], lf: [0.25, 0.3 + 0.12 * s, 0.95], ru: [-0.86, -0.42 - 0.12 * s, 0.24], rf: [-0.25, 0.3 - 0.12 * s, 0.95], hand: 0, turn: 0 };
}
/** To the ceiling, to the floor, and the hip goes the other way. */
function disco(b: number): Step {
  const s = pop(b), k = 0.5 + 0.5 * Math.max(-1, Math.min(1, s)), mixed = (hi: V3, lo: V3): V3 => [mix(lo[0], hi[0], k), mix(lo[1], hi[1], k), mix(lo[2], hi[2], k) + 0.35 * (1 - Math.abs(s))];
  return { ...swing(s, 1.25), ru: mixed([-0.96, 0.24, 0.14], [-0.12, -0.72, 0.68]), rf: mixed([-0.72, 0.72, 0.12], [0.42, -0.66, 0.62]), lu: HAND_ON_HIP.u, lf: HAND_ON_HIP.f, hand: 1, turn: 0.18 * s };
}
/** Round once, stop dead with a hip out, and blow the smoke off the gun. */
function spin(b: number): Step {
  const go = ease(b / 2), s = b < 2 ? 0.25 * sin(b / 2) : 1 - 0.1 * bob(b), k = swing(s, 1.25), up = ease((b - 1.7) / 0.5), nod = b > 3 ? bob(b * 0.5) * 0.12 : 0;
  const m = (a: V3, c: V3): V3 => [mix(a[0], c[0], up), mix(a[1], c[1], up), mix(a[2], c[2], up)];
  return { ...k, l: [k.l[0] - 0.1 * (1 - up), k.l[1], b < 2 ? 0.5 : k.l[2]], r: [k.r[0] - 0.1 * (1 - up), k.r[1], b < 2 ? 0.5 : k.r[2]], head: [0.1 * up + nod, -0.22 * up, k.head[2]],
    ru: m([-0.96, 0.16, 0.12], [-0.42, -0.9, 0.12]), rf: m([-0.5, 0.86, 0.16], [0.06, 0.84, 0.56]), lu: m([0.96, 0.16, 0.12], HAND_ON_HIP.u), lf: m([0.5, 0.86, 0.16], HAND_ON_HIP.f), hand: up, turn: go * TAU };
}
/** Beats, and what happens in them. The routine starts over when it is through. */
const ROUTINE: [number, (b: number) => Step][] = [[8, hips], [4, shimmy], [8, disco], [8, spin]];
const LONG = ROUTINE.reduce((n, [k]) => n + k, 0);
/** Where to come in: the start, the points, or straight to the spin. */
export const ENTRANCES = [0, 12, 20, 8] as const;

const blend = (a: Step, b: Step, k: number): Step => Object.fromEntries((Object.keys(a) as (keyof Step)[]).map((key) => { const p = a[key], q = b[key]; return [key, typeof p === 'number' ? mix(p % TAU, (q as number) % TAU, k) : p.map((v, i) => mix(v, (q as V3)[i]!, k))]; })) as unknown as Step;
function routine(beat: number): Step {
  let b = beat % LONG, i = 0; while (b >= ROUTINE[i]![0]) { b -= ROUTINE[i]![0]; i++; }
  const here = ROUTINE[i]![1](b), before = ROUTINE[(i + ROUTINE.length - 1) % ROUTINE.length]!;
  // half a beat to get out of the last one
  return b < 0.5 && beat > 0.5 ? blend(before[1](before[0] + b), here, ease(b / 0.5)) : here;
}
/** Hip Check. `k`: -1 wound up, 0 on its way, 1 there. `side`: which hip the rival is on. */
function check(k: number, side: number): Step {
  const s = k * side, w = swing(s, 1), arm: V3 = [0.8, 0.45 + 0.2 * k, 0.25];
  return { ...w, hip: [(k > 0 ? 0.42 : 0.2) * s, -0.16 - 0.06 * k, 0], tip: [0.1, 0, 0.34 * s], chest: [0.05, -0.2 * s, -0.7 * s], head: [0, side * 0.75, 0.3 * s], lu: arm, lf: [0.2, 0.9, 0.35], ru: other(arm), rf: [-0.2, 0.9, 0.35], l: [0.16, 0, w.l[2]], r: [0.16, 0, w.r[2]], hand: 0, turn: -side * (Math.PI / 2 - 0.35) };
}

const q = new THREE.Quaternion(), e = new THREE.Euler(), m4 = new THREE.Matrix4(), X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3();
/** A turn that carries +Y along `dir` and +Z toward `pole`. */
const frame = (dir: THREE.Vector3, pole: THREE.Vector3, out: THREE.Quaternion) => { Y.copy(dir).normalize(); Z.copy(pole).addScaledVector(Y, -pole.dot(Y)).normalize(); X.crossVectors(Y, Z); return out.setFromRotationMatrix(m4.makeBasis(X, Y, Z)); };
const angles = (v: V3, share = 1) => new THREE.Quaternion().setFromEuler(e.set(v[0] * share, v[1] * share, v[2] * share, 'YXZ'));
interface Rest { bone: THREE.Bone; at: THREE.Vector3; turn: THREE.Quaternion; up: THREE.Quaternion }

export class Dancer {
  /** How much of her is dancing, 0 to 1. */
  weight = 0; private beat = 0; private rest = new Map<string, Rest>(); private toHips = new THREE.Matrix4(); private leg = 1; private known = false;

  /** While the model still stands in its rest pose, arms out, facing +Z. */
  constructor(bones: Map<string, THREE.Bone>, model: THREE.Object3D) {
    model.updateWorldMatrix(true, true); const inv = model.matrixWorld.clone().invert(), m = new THREE.Matrix4(), s = new THREE.Vector3();
    for (const n of ['Hips', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head', ...['Left', 'Right'].flatMap((k) => ['Shoulder', 'Arm', 'ForeArm', 'Hand', 'UpLeg', 'Leg', 'Foot'].map((p) => k + p))]) {
      const bone = bones.get(n); if (!bone) return;
      const r: Rest = { bone, at: new THREE.Vector3(), turn: new THREE.Quaternion(), up: new THREE.Quaternion() };
      m.multiplyMatrices(inv, bone.matrixWorld).decompose(r.at, r.turn, s); m.multiplyMatrices(inv, bone.parent!.matrixWorld).decompose(s, r.up, new THREE.Vector3()); this.rest.set(n, r);
    }
    this.toHips.multiplyMatrices(inv, bones.get('Hips')!.parent!.matrixWorld).invert();
    this.leg = this.at('LeftUpLeg').y - this.at('LeftFoot').y; this.known = true;
  }
  private at(n: string) { return this.rest.get(n)!.at; }

  /** Start from one of the entrances, if she is not already at it. */
  enter(which: number) { if (this.weight < 0.02) this.beat = ENTRANCES[which % ENTRANCES.length]!; }
  /** On with the music. Gives back how far she has turned on the spot. */
  dance(on: boolean, dt: number) {
    if (!this.known) return 0;
    this.weight = Math.min(1, Math.max(0, this.weight + dt * (on ? 4.5 : -6))); if (this.weight <= 0) return 0;
    this.beat += (dt * BPM) / 60; const s = routine(this.beat); this.lay(s, ease(this.weight)); return this.weight >= 1 || on ? s.turn : 0;
  }
  /** The one that hurts. */
  bump(k: number, side: number, weight: number) { if (!this.known) return 0; const s = check(k, side); this.lay(s, weight); return s.turn * weight; }

  /** Put a step on the bones, over whatever they were doing. */
  private lay(s: Step, w: number) {
    const L = this.leg, turned = new Map<string, THREE.Quaternion>();
    const set = (n: string, parent: THREE.Quaternion, now: THREE.Quaternion) => {
      const r = this.rest.get(n)!; turned.set(n, now);
      // parent's turn, then the rest pose between them, undone; what is left belongs to this bone
      r.bone.quaternion.slerp(q.copy(parent).multiply(r.up).invert().multiply(now).multiply(r.turn), w);
    };
    const none = new THREE.Quaternion(), pelvis = angles(s.tip), hip = this.at('Hips').clone().add(new THREE.Vector3(...s.hip).multiplyScalar(L)), hipsBone = this.rest.get('Hips')!.bone;
    hipsBone.position.lerp(hip.clone().applyMatrix4(this.toHips), w); set('Hips', none, pelvis);
    let up = pelvis; for (const n of ['Spine', 'Spine1', 'Spine2']) { const now = up.clone().multiply(angles(s.chest, 1 / 3)); set(n, up, now); up = now; }
    const chest = up, lu = new THREE.Vector3(...s.lu).applyQuaternion(chest).normalize(), lf = new THREE.Vector3(...s.lf).applyQuaternion(chest).normalize();
    if (s.hand > 0) {
      // the wrist belongs beside the hip, the fist rests against it, and the elbow has to follow
      const p = hip.clone(); for (const [a, b] of [['Hips', 'Spine'], ['Spine', 'Spine1'], ['Spine1', 'Spine2'], ['Spine2', 'LeftArm']] as const) p.add(this.at(b).clone().sub(this.at(a)).applyQuaternion(turned.get(a)!));
      const a = this.at('LeftArm').distanceTo(this.at('LeftForeArm')), b = this.at('LeftForeArm').distanceTo(this.at('LeftHand')), way = new THREE.Vector3(0.44, 0.2, 0.05).multiplyScalar(L).applyQuaternion(pelvis).add(hip).sub(p), far = Math.min(way.length(), (a + b) * 0.99), dir = way.clone().normalize();
      const out = new THREE.Vector3(1, 0.1, -0.55); out.addScaledVector(dir, -out.dot(dir)).normalize(); const c = Math.min(1, Math.max(-1, (a * a + far * far - b * b) / (2 * a * far))), arm = dir.clone().multiplyScalar(c).addScaledVector(out, Math.sqrt(1 - c * c));
      lu.lerp(arm, s.hand); lf.lerp(dir.multiplyScalar(far).addScaledVector(arm, -a).normalize(), s.hand);
    }
    for (const n of ['Neck', 'Head']) { const now = up.clone().multiply(angles(s.head, 0.5)); set(n, up, now); up = now; }
    for (const [side, x, u, f, foot] of [['Left', 1, lu, lf, s.l], ['Right', -1, new THREE.Vector3(...s.ru).applyQuaternion(chest), new THREE.Vector3(...s.rf).applyQuaternion(chest), s.r]] as const) {
      // the shoulder goes a little way with a raised arm
      const lift = chest.clone().multiply(angles([0, 0, x * Math.max(-0.1, u.y) * 0.22])); set(side + 'Shoulder', chest, lift);
      this.limb(side + 'Arm', side + 'ForeArm', side + 'Hand', lift, u, f, new THREE.Vector3(0, 0, 1), set);
      // the foot is planted; find the knee between it and the hip
      const top = this.at(side + 'UpLeg').clone().sub(this.at('Hips')).applyQuaternion(pelvis).add(hip), heel = foot[2], ankle = this.at(side + 'Foot').clone(); ankle.x = this.at(side + 'UpLeg').x + x * foot[0] * L; ankle.z += foot[1] * L + heel * 0.06 * L; ankle.y += Math.sin(heel) * 0.17 * L;
      const a = this.at(side + 'UpLeg').distanceTo(this.at(side + 'Leg')), b = this.at(side + 'Leg').distanceTo(this.at(side + 'Foot')), d = ankle.clone().sub(top), far = Math.min(d.length(), (a + b) * 0.998), dir = d.normalize(), out = new THREE.Vector3(x * 0.32, 0, 1); out.addScaledVector(dir, -out.dot(dir)).normalize();
      const c = Math.min(1, Math.max(-1, (a * a + far * far - b * b) / (2 * a * far))), thigh = dir.clone().multiplyScalar(c).addScaledVector(out, Math.sqrt(1 - c * c)), shin = top.clone().addScaledVector(dir, far).sub(top.clone().addScaledVector(thigh, a));
      this.limb(side + 'UpLeg', side + 'Leg', side + 'Foot', pelvis, thigh, shin, out, set, true);
      set(side + 'Foot', turned.get(side + 'Leg')!, angles([heel, x * 0.22, 0]));
    }
  }
  /** Two bones that point where they are told, with the joint between them bending the only way it can. */
  private limb(one: string, two: string, end: string, parent: THREE.Quaternion, u: THREE.Vector3, f: THREE.Vector3, pole: THREE.Vector3, set: (n: string, p: THREE.Quaternion, now: THREE.Quaternion) => void, knee = false) {
    const ru = this.at(two).clone().sub(this.at(one)), rf = this.at(end).clone().sub(this.at(two)), rest = new THREE.Quaternion(), now = new THREE.Quaternion(), front = new THREE.Vector3(0, 0, 1); u.normalize(); f.normalize();
    // an elbow folds toward where the forearm goes; a knee points the other way
    const p = knee ? pole.clone() : f.clone().addScaledVector(u, -f.dot(u)); if (p.lengthSq() < 0.02) p.copy(pole).addScaledVector(u, -pole.dot(u)); p.normalize();
    const a = frame(u, p, now).multiply(frame(ru, front, rest).invert()).clone(); set(one, parent, a);
    const sinT = f.dot(p), p2 = p.clone().multiplyScalar(f.dot(u)).addScaledVector(u, -sinT); if (p2.lengthSq() < 0.02) p2.copy(p);
    const b = frame(f, p2, now).multiply(frame(rf, front, rest).invert()).clone(); set(two, a, b);
  }
}
