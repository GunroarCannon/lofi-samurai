// The camera as a character: it follows the fight, flinches from blows, and cuts to written shots on the big moments.
// Shots run on real time, so they keep drifting while the fight itself is frozen.
import * as THREE from 'three';

/** Places are [toward the opponent, up, toward the viewer] in metres from the fighter the shot is about. */
export interface Shot {
  /** Everything in it matters: on a tall screen it stands further off. */
  all?: boolean;
  eye: [number, number, number]; look: [number, number, number];
  /** Where it drifts to by the end. */
  eye2?: [number, number, number]; look2?: [number, number, number];
  fov?: number; fov2?: number; roll?: number; roll2?: number;
  secs: number;
  /** out: arrives fast and settles. in: gathers speed. both. */
  ease?: 'out' | 'in' | 'both' | 'line';
  /** Places count from this fighter's feet, and go where they go. */
  on?: 0 | 1;
  /** Places count from the fighter's face, wherever it is right now, not from their feet. */
  face?: boolean;
  /** Glide from wherever the camera is instead of cutting. */
  glide?: boolean;
  /** Both fighters stay in this one, whatever its numbers say. */
  pair?: boolean;
  /** One long move instead of a line from here to there: it goes through all of these without a corner. */
  path?: Key[];
}
/** Where the camera is at one moment (seconds) of a long move. */
export interface Key { t: number; eye: [number, number, number]; look: [number, number, number]; fov?: number; roll?: number }
/** Between the keys it neither stops nor turns a corner; at both ends it comes to rest. */
function along(path: Key[], t: number) {
  const all = path.map((k) => [...k.eye, ...k.look, k.fov ?? 38, k.roll ?? 0]), n = path.length - 1; let i = 0; while (i < n - 1 && path[i + 1]!.t <= t) i++;
  const a = path[i]!.t, d = path[i + 1]!.t - a, u = Math.max(0, Math.min(1, (t - a) / d)), way = (k: number, q: number) => (k <= 0 || k >= n ? 0 : (all[k + 1]![q]! - all[k - 1]![q]!) / (path[k + 1]!.t - path[k - 1]!.t));
  const v = all[i]!.map((p, q) => (2 * u ** 3 - 3 * u * u + 1) * p + (u ** 3 - 2 * u * u + u) * d * way(i, q) + (3 * u * u - 2 * u ** 3) * all[i + 1]![q]! + (u ** 3 - u * u) * d * way(i + 1, q));
  return { eye: v.slice(0, 3), look: v.slice(3, 6), fov: v[6]!, roll: v[7]! };
}
const EASE = { out: (t: number) => 1 - (1 - t) ** 3, in: (t: number) => t ** 3, both: (t: number) => t * t * (3 - 2 * t), line: (t: number) => t };

/** A critically damped spring solved exactly: it can neither ring nor blow up, whatever the frame rate. */
class Spring {
  x = 0; v = 0;
  constructor(private w: number) {}
  step(dt: number) { const e = Math.exp(-this.w * dt), b = this.v + this.w * this.x; this.x = (this.x + b * dt) * e; this.v = (this.v - this.w * b * dt) * e; return this.x; }
}

export interface Follow { x: number; y: number; z: number; lookY: number; rate: number; fov?: number }

export class Director {
  private pos = new THREE.Vector3(0, 1.2, 7); private look = new THREE.Vector3(0, 1, 0);
  private fov = 34; private roll = 0;
  private shots: Shot[] = []; private t = 0; private ax = 0; private dir = 1; private began = false;
  private from = { pos: new THREE.Vector3(), look: new THREE.Vector3(), fov: 34, roll: 0 };
  private back = 0;
  private trauma = 0; private phase = Math.random() * 10;
  private kx = new Spring(11); private ky = new Spring(11); private kz = new Spring(9); private kr = new Spring(10); private kf = new Spring(8); private yaw = new Spring(6);
  /** Shown a little less if the player's system asks for less motion. */
  calm = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0.3 : 1;

  /** Everyone who has to stay in the picture: middle, height off the ground, half width, height (metres). */
  both: (() => { x: number; y: number; half: number; tall: number }[] | null) | null = null;
  private keepIn = 1;
  /** Shots of one fighter or of a face leave the other one out on purpose. */
  private hold(pos: THREE.Vector3, look: THREE.Vector3, fov: number, dt: number, pair: boolean) {
    this.keepIn += ((pair ? 1 : 0) - this.keepIn) * (pair ? 1 : 1 - Math.exp(-dt * 20));
    const all = pair ? this.both?.() : null; if (!all?.length) return;
    const t = Math.tan((fov * Math.PI) / 360), left = Math.min(...all.map((p) => p.x - p.half)) - 0.28, right = Math.max(...all.map((p) => p.x + p.half)) + 0.28, top = Math.max(...all.map((p) => p.y + p.tall * 0.86 + Math.min(0.75, p.y * 0.5)));
    // far enough back for both of them, then slid until neither is outside
    const far = Math.min(11, Math.max((right - left) / 2 / (t * this.cam.aspect * 0.96), (top - 0.2) / 2 / (t * 0.98)));
    if (pos.z - look.z < far) pos.z = look.z + far;
    const w = (pos.z - look.z) * t * this.cam.aspect * 0.96, h = (pos.z - look.z) * t * 0.98, to = Math.min(left + w, Math.max(right - w, look.x)), d = to - look.x;
    look.x += d; pos.x += d;
    const up = Math.max(0, top - (look.y + h)); look.y += up; pos.y += up * 0.7;
  }
  /** Where a fighter stands (metres). */
  whereIs: ((i: 0 | 1) => number) | null = null;
  /** Where the face of the fighter being filmed is. */
  faceAt: (() => THREE.Vector3) | null = null;

  constructor(private cam: THREE.PerspectiveCamera) {}

  /** Plain fighting: the camera stays beside it. No cuts to other angles, no tilting, only a small nudge. */
  plain = false;
  get busy() { return this.shots.length > 0; }

  /** Run these shots one after another, about a fighter at x (metres) who faces dir. */
  play(shots: Shot[], x: number, dir: number) {
    if (this.plain) return;
    this.shots = [...shots]; this.t = 0; this.ax = x; this.dir = dir; this.began = false;
  }
  stop() { if (this.shots.length) { this.shots = []; this.back = 0.35; } }

  shake(v: number) { this.trauma = Math.min(1, Math.max(this.trauma, this.plain ? Math.min(0.42, v * 0.6) : v)); }
  /** Knock the camera: sideways (metres), in toward the fight, a tilt, a change of lens. All spring back. */
  kick({ x = 0, y = 0, z = 0, roll = 0, fov = 0, yaw = 0 }) {
    const k = this.calm * (this.plain ? 0.3 : 1); if (this.plain) roll = fov = yaw = 0;
    this.kx.x += x * k; this.ky.x += y * k; this.kz.x += z * k; this.kr.x += roll * k; this.kf.x += fov * k; this.yaw.x += yaw * k;
  }

  /** Jump straight to a place (screen changes). */
  snap(f: Follow) { this.pos.set(f.x, f.y, f.z); this.look.set(f.x, f.lookY, 0); this.fov = f.fov ?? 34; this.roll = 0; this.back = 0; this.shots = []; }

  update(dt: number, f: Follow, narrow: number) {
    const s = this.shots[0];
    if (s) {
      if (!this.began) { this.began = true; this.from.pos.copy(this.pos); this.from.look.copy(this.look); this.from.fov = this.fov; this.from.roll = this.roll; }
      this.t += dt;
      const t = Math.min(1, this.t / s.secs), k = EASE[s.ease ?? 'out'](t), mix = (a: number, b: number | undefined) => a + ((b ?? a) - a) * k;
      const e2 = s.eye2 ?? s.eye, l2 = s.look2 ?? s.look;
      const wide = 1 + (narrow - 1) * (s.all ? 0.8 : 0.6), f = s.face && this.faceAt ? this.faceAt() : null, ax = f ? f.x : s.on !== undefined && this.whereIs ? this.whereIs(s.on) : this.ax, ay = f ? f.y : 0, az = f ? f.z : 0;
      const px = ax + mix(s.eye[0], e2[0]) * this.dir, py = Math.max(0.16, ay + mix(s.eye[1], e2[1])), pz = az + mix(s.eye[2], e2[2]) * wide;
      const lx = ax + mix(s.look[0], l2[0]) * this.dir, ly = ay + mix(s.look[1], l2[1]), lz = az + mix(s.look[2], l2[2]);
      const fov = mix(s.fov ?? 34, s.fov2 ?? s.fov ?? 34), roll = mix(s.roll ?? 0, s.roll2 ?? s.roll ?? 0) * this.dir * this.calm;
      if (s.path) { const q = along(s.path, this.t); this.pos.set(this.ax + q.eye[0]! * this.dir, Math.max(0.16, q.eye[1]!), q.eye[2]! * wide); this.look.set(this.ax + q.look[0]! * this.dir, q.look[1]!, q.look[2]!); this.fov = q.fov; this.roll = q.roll * this.calm; }
      else if (s.glide) {
        const g = EASE.out(Math.min(1, this.t / Math.min(s.secs, 0.28)));
        this.pos.copy(this.from.pos).lerp(new THREE.Vector3(px, py, pz), g); this.look.copy(this.from.look).lerp(new THREE.Vector3(lx, ly, lz), g);
        this.fov = this.from.fov + (fov - this.from.fov) * g; this.roll = this.from.roll + (roll - this.from.roll) * g;
      } else { this.pos.set(px, py, pz); this.look.set(lx, ly, lz); this.fov = fov; this.roll = roll; }
      if (this.t >= s.secs) { this.shots.shift(); this.t = 0; this.began = false; if (!this.shots.length) this.back = 0.4; }
    } else {
      // back to the fight: quick at first, then easing into the follow
      this.back = Math.max(0, this.back - dt);
      const k = 1 - Math.exp(-dt * (this.back > 0 ? 13 : f.rate)), kf = 1 - Math.exp(-dt * 9);
      this.pos.x += (f.x - this.pos.x) * k; this.pos.y += (f.y - this.pos.y) * k; this.pos.z += (f.z - this.pos.z) * k;
      this.look.x += (f.x - this.look.x) * k; this.look.y += (f.lookY - this.look.y) * k; this.look.z += (0 - this.look.z) * k;
      this.fov += ((f.fov ?? 34) - this.fov) * kf; this.roll += (0 - this.roll) * kf;
    }
    const at = new THREE.Vector3().copy(this.pos), to = new THREE.Vector3().copy(this.look);
    this.hold(at, to, this.fov, dt, s ? !!s.pair : true);
    // shake is the square of what is left of the blow, on uneven waves
    this.trauma = Math.max(0, this.trauma - dt * 1.7); this.phase += dt;
    const q = this.trauma ** 2 * this.calm, p = this.phase;
    const sx = q * 0.2 * (Math.sin(p * 71) + Math.sin(p * 113 + 1)), sy = q * 0.16 * (Math.sin(p * 83 + 2) + Math.sin(p * 127)), sr = q * 0.035 * Math.sin(p * 59);
    const kx = THREE.MathUtils.clamp(this.kx.step(dt), -0.3, 0.3), ky = this.ky.step(dt), kz = Math.max(-0.9, this.kz.step(dt)), kr = this.kr.step(dt), kf = this.kf.step(dt), yaw = this.yaw.step(dt);
    const dx = at.x - to.x, dz = at.z - to.z + kz, c = Math.cos(yaw), n = Math.sin(yaw);
    this.cam.position.set(to.x + dx * c + dz * n + kx + sx, Math.max(0.12, at.y + ky + sy), to.z - dx * n + dz * c);
    this.cam.lookAt(to.x + kx * 0.4 + sx * 0.4, to.y + ky * 0.4 + sy * 0.4, to.z);
    this.cam.rotateZ(this.roll + kr + sr);
    const fov = Math.max(12, Math.min(80, this.fov + kf));
    if (Math.abs(this.cam.fov - fov) > 0.01) { this.cam.fov = fov; this.cam.updateProjectionMatrix(); }
  }
}

/** The super: his eyes, then a giant at his back, then the one who is about to receive it. Timed to the freeze (74 frames). */
export const SUPER_SHOTS = (h: number): Shot[] => [
  { face: true, eye: [1.05, 0.05, 1.3], eye2: [0.9, 0.1, 1.1], look: [0.04, 0.02, 0], look2: [0.04, 0.04, 0], fov: 38, fov2: 31, roll: -0.18, roll2: -0.08, secs: 0.45 },
  { eye: [1.9, 0.22, 2.3], eye2: [1.5, 0.3, 2.9], look: [-0.1, h * 0.8, 0], look2: [0, h * 1.15, 0], fov: 50, fov2: 62, roll: 0.2, roll2: 0.1, secs: 0.46 },
  { eye: [-1.3, h * 1.05, 2.0], eye2: [-1.7, h * 1.15, 3.0], look: [1.4, 0.9, 0], look2: [1.6, 0.9, 0], fov: 46, fov2: 40, roll: -0.06, roll2: 0, secs: 0.36 },
];

/** A heavy blow seen close while the world holds still: three ways in, about the point of contact. */
export const BLOW_SHOTS: ((y: number) => Shot)[] = [
  (y) => ({ eye: [-0.9, y - 0.35, 3.3], eye2: [-0.7, y - 0.25, 2.8], look: [0.1, y, 0], fov: 38, fov2: 33, roll: 0.13, roll2: 0.09, secs: 0.38, pair: true }),
  (y) => ({ eye: [1.2, y + 0.25, 3.4], eye2: [0.9, y + 0.15, 2.9], look: [-0.1, y - 0.05, 0], fov: 36, fov2: 31, roll: -0.12, roll2: -0.16, secs: 0.38, pair: true }),
  (y) => ({ eye: [0.1, 0.25, 3.2], eye2: [0, 0.3, 2.7], look: [0, y + 0.1, 0], fov: 46, fov2: 40, roll: 0.07, roll2: 0.02, secs: 0.38, pair: true }),
];
export const PARRY_SHOT = (y: number): Shot[] => [{ eye: [0.75, y - 0.35, 2.5], eye2: [0.6, y - 0.25, 2.1], look: [0.45, y, 0], fov: 38, fov2: 32, roll: -0.15, roll2: -0.05, secs: 0.5, pair: true }];
/** The last blow, three times, from three sides. */
export const KO_SHOTS = (y: number): Shot[] => [
  { eye: [-0.8, y - 0.2, 1.9], eye2: [-0.7, y - 0.15, 1.7], look: [0.1, y, 0], fov: 34, roll: 0.16, secs: 0.26 },
  { eye: [1.6, 0.2, 1.7], eye2: [1.5, 0.2, 1.55], look: [0.1, y + 0.1, 0], fov: 46, roll: -0.18, secs: 0.26 },
  { eye: [0.2, y + 0.7, 4.4], eye2: [0.4, y + 0.6, 4.9], look: [0.3, 0.9, 0], fov: 38, roll: 0.03, roll2: 0, secs: 0.5, pair: true },
];
/** Up to the winner: from the boots, round to the face, and stay there. */
/** For somebody who will not stand still: all of them, and round a little. */
export const DANCE_SHOTS = (h: number): Shot[] => [
  { eye: [1.5, 0.25, 2.6], eye2: [0.8, 0.5, 3.2], look: [0, h * 0.45, 0], look2: [0, h * 0.5, 0], fov: 48, fov2: 42, roll: 0.12, roll2: 0.02, secs: 0.6, glide: true, ease: 'both' },
  { eye: [0.8, 0.5, 3.2], eye2: [-0.5, 0.75, 2.9], look: [0, h * 0.5, 0], fov: 42, fov2: 40, roll: 0.02, roll2: -0.04, secs: 5, ease: 'both' },
];
export const WIN_SHOTS = (h: number): Shot[] => [
  { eye: [1.5, 0.25, 2.6], eye2: [1.1, 0.5, 2.2], look: [0, h * 0.45, 0], look2: [0, h * 0.7, 0], fov: 48, fov2: 40, roll: 0.12, roll2: 0.05, secs: 0.6, glide: true, ease: 'both' },
  { face: true, glide: true, eye: [0.8, -0.02, 1.7], eye2: [0.7, 0.08, 1.35], look: [0, 0.06, 0], fov: 36, fov2: 31, roll: 0.02, roll2: -0.08, secs: 0.7, ease: 'both' },
  { face: true, eye: [0.7, 0.08, 1.35], eye2: [0.6, 0.1, 1.2], look: [0, 0.06, 0], fov: 31, fov2: 29, roll: -0.08, roll2: -0.05, secs: 6 },
];
