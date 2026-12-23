// The bear is a bear market. Red candles are slapped down with a wet brush, and a line paints itself across the air, down, down, and
// through the floor. Everything here is brush strokes: each one is laid from one end to the other, has an ink edge and hairs that run
// dry, and is painted again a few times a second, so it is never still.
import * as THREE from 'three';

const RED = ['#ff5440', '#d81f1f', '#ff8a6a'], GREEN = ['#4fe08a', '#1f9f58', '#a8ffc6'];
/** One stroke: from here to there, how wide, when it is laid (0 to 1 of the whole picture), a slab with torn ends or a flick that thins out. */
interface Dab { a: [number, number]; b: [number, number]; w: number; from: number; to: number; color: string; slab?: boolean; seed: number; z?: number }

const material = () => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uDraw: { value: 1 }, uGone: { value: 0 }, uSeed: { value: 0 } },
  vertexShader: 'attribute vec4 aHow; attribute vec3 aCol; varying vec2 vUv; varying vec4 vHow; varying vec3 vCol; void main() { vUv = uv; vHow = aHow; vCol = aCol; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  // vHow: when it is laid, whether it is a slab (in the sign of the third), how long it is for its width, its own seed
  fragmentShader: `varying vec2 vUv; varying vec4 vHow; varying vec3 vCol; uniform float uDraw, uGone, uSeed;
    float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
    void main() {
      float slab = step(0.0, vHow.z), along = abs(vHow.z), u = vUv.x, v = vUv.y * 2.0 - 1.0, s = vHow.w + uSeed, laid = clamp((uDraw - vHow.x) / (vHow.y - vHow.x), 0.0, 1.0);
      float hair = noise(vec2(v * 8.0 + s, u * 1.4 + s)), fine = noise(vec2(v * 34.0 + s * 3.0, u * along * 0.9 + s)), side = noise(vec2(u * along * 1.3 + s, v > 0.0 ? 3.0 : 9.0));
      float press = mix(min(1.0, 0.5 + u * 6.0) * (1.0 - smoothstep(0.62, 1.0, u) * 0.66), 1.0, slab), wide = press * (0.72 + 0.2 * side);
      // how deep inside the wet part this is, measured in half widths
      float d = wide - abs(v) + (hair - 0.5) * 0.14;
      d = min(d, (u - 0.015) * along - hair * 0.45); d = min(d, (laid * 1.0 - u) * along - hair * mix(0.5, 0.8, slab) - fine * 0.25);
      if (d <= 0.0 || laid <= 0.0) discard;
      float run = smoothstep(mix(0.45, 0.6, slab), 1.0, u) * mix(0.62, 0.42, slab); if (fine * 0.8 + hair * 0.3 < run) discard;
      if (fine * 0.55 + hair * 0.45 < uGone * 1.05) discard;
      // ink outside, colour, a wet dark side, and one dry lick of white
      float tone = v + (hair - 0.5) * 0.9; vec3 c = mix(vCol, vCol * vec3(0.5, 0.26, 0.4), smoothstep(0.34, 0.46, tone) * 0.85); c = mix(c, min(vec3(1.0), vCol * 1.25 + 0.1), smoothstep(-0.2, -0.32, tone) * 0.7);
      c = mix(c, vec3(1.0, 0.95, 0.9), smoothstep(0.1, 0.05, abs(v + 0.4 + (hair - 0.5) * 0.12)) * step(0.1, u) * step(u, 0.8) * step(0.42, fine));
      gl_FragColor = vec4(mix(vec3(0.03, 0.008, 0.03), c, smoothstep(0.13, 0.19, d)), smoothstep(0.0, 0.05, d));
      #include <colorspace_fragment>
    }` });

/** Strokes, one over the other, as one mesh. */
function strokes(list: Dab[], g = new THREE.BufferGeometry()) {
  const n = list.length, pos = new Float32Array(n * 12), uv = new Float32Array(n * 8), how = new Float32Array(n * 16), col = new Float32Array(n * 12), idx: number[] = [], q = new THREE.Color();
  list.forEach((d, i) => {
    const dx = d.b[0] - d.a[0], dy = d.b[1] - d.a[1], l = Math.hypot(dx, dy) || 1e-3, nx = (-dy / l) * d.w / 2, ny = (dx / l) * d.w / 2, z = d.z ?? i * 0.002; q.set(d.color);
    [[d.a, 1, 0, 1], [d.a, -1, 0, 0], [d.b, 1, 1, 1], [d.b, -1, 1, 0]].forEach((row, k) => { const [p, s, u, v] = row as [[number, number], number, number, number], o = i * 4 + k; pos.set([p[0] + nx * s, p[1] + ny * s, z], o * 3); uv.set([u, v], o * 2); how.set([d.from, d.to, (d.slab ? 1 : -1) * (l / (d.w / 2)), d.seed], o * 4); col.set([q.r, q.g, q.b], o * 3); });
    idx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 1, i * 4 + 3, i * 4 + 2);
  });
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('aHow', new THREE.BufferAttribute(how, 4)); g.setAttribute('aCol', new THREE.BufferAttribute(col, 3)); g.setIndex(idx); return g;
}
/** A candle a unit tall: the wick in one flick, the body in two slaps that do not quite cover each other. Red is painted down, green up. */
function candle(up: boolean, seed: number) {
  const [main, deep, light] = (up ? GREEN : RED) as [string, string, string], way = (a: [number, number], b: [number, number]) => (up ? { a: b, b: a } : { a, b }), lean = (seed % 3 - 1) * 0.014;
  return strokes([
    { ...way([lean, 1.04], [-lean, -0.04]), w: 0.105, from: 0, to: 0.5, color: deep, seed },
    { ...way([0.05, 0.9], [0.035 - lean, 0.13]), w: 0.31, from: 0.12, to: 0.72, color: deep, slab: true, seed: seed + 3 },
    { ...way([-0.035 + lean, 0.87], [-0.03, 0.18]), w: 0.29, from: 0.3, to: 1, color: main, slab: true, seed: seed + 7 },
    { ...way([-0.2, 0.62], [-0.23, 0.34]), w: 0.05, from: 0.6, to: 1, color: light, seed: seed + 11 },
  ]);
}
const VARIETY = 4; let reds: THREE.BufferGeometry[] = [], greens: THREE.BufferGeometry[] = [];
const shapes = () => { if (!reds.length) { reds = Array.from({ length: VARIETY }, (_, i) => candle(false, 5 + i * 13)); greens = Array.from({ length: VARIETY }, (_, i) => candle(true, 9 + i * 13)); } };
/** For the giant ones: a single red candle. */
export const candleModel = () => { shapes(); const m = new THREE.Mesh(reds[0]!, material()); m.scale.set(0.95, 1, 1); m.frustumCulled = false; m.onBeforeRender = () => { (m.material as THREE.ShaderMaterial).uniforms.uSeed!.value = Math.floor(performance.now() / 110) * 1.7 % 40; }; return m; };

type Painted = THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
interface Candle { m: Painted; age: number; delay: number; life: number; x: number; z: number; tall: number; tilt: number; sky: boolean; down: boolean; seed: number; onLand?: () => void }
const POINTS = 9;
export class Ticker {
  readonly group = new THREE.Group();
  /** The brush has turned a corner of the chart: paint flies off it. */
  onTurn: ((x: number, y: number, z: number, up: boolean) => void) | null = null;
  private candles: Candle[]; private line: Painted; private head: Painted; private pts: [number, number][] = []; private age = 9; private life = 1; private lands?: () => void; private corner = 0; private clock = 0;
  constructor() {
    shapes();
    this.candles = Array.from({ length: 18 }, (_, i) => ({ m: new THREE.Mesh(reds[i % VARIETY]!, material()), age: 9, delay: 0, life: 1, x: 0, z: 0, tall: 1, tilt: 0, sky: true, down: true, seed: i * 2.3 }));
    for (const c of this.candles) { c.m.visible = false; c.m.renderOrder = 3; c.m.frustumCulled = false; this.group.add(c.m); }
    this.line = new THREE.Mesh(strokes([{ a: [0, 0], b: [1, 0], w: 0.3, from: 0, to: 1, color: RED[0]!, seed: 1 }]), material());
    this.head = new THREE.Mesh(strokes([{ a: [0.3, 0.02], b: [-0.42, 0.42], w: 0.27, from: 0, to: 0.1, color: RED[0]!, seed: 4 }, { a: [0.33, 0.03], b: [-0.42, -0.42], w: 0.27, from: 0, to: 0.1, color: RED[0]!, seed: 8 }]), material());
    this.line.renderOrder = 6; this.head.renderOrder = 7; for (const m of [this.line, this.head]) { m.visible = false; m.frustumCulled = false; this.group.add(m); }
  }
  clear() { for (const c of this.candles) { c.age = 9; c.life = 1; c.delay = 0; c.m.visible = false; } this.age = 9; this.life = 1; this.lands = undefined; this.line.visible = this.head.visible = false; }
  /** Red ones fall, green ones come up. */
  candle(x: number, tall: number, { z = -0.35, delay = 0, life = 0.7, down = true, sky = true, tilt = 0, onLand }: { z?: number; delay?: number; life?: number; down?: boolean; sky?: boolean; tilt?: number; onLand?: () => void } = {}) {
    const c = this.candles.reduce((a, b) => (b.age - b.delay - b.life > a.age - a.delay - a.life ? b : a)); Object.assign(c, { age: 0, delay, life, x, z, tall, tilt, sky, down, onLand, seed: Math.random() * 20 }); c.m.geometry = (down ? reds : greens)[Math.floor(Math.random() * VARIETY)]!; c.m.visible = false;
  }
  /** A row of them, each lower than the last. The one in the middle believes in itself. */
  fall(x: number, dir: number, n: number, reach: number, tall: number, hold = 0.5, gap = 0.04, onLand?: (x: number) => void) {
    for (let k = 0; k < n; k++) { const u = n > 1 ? k / (n - 1) : 0.5, up = n > 3 && k === n - 2, at = x + dir * reach * u; this.candle(at, tall * (up ? 0.5 : 1.12 - 0.62 * u) * (0.9 + Math.random() * 0.22), { z: -0.3 - (k % 2) * 0.25, delay: k * gap, life: hold + 0.4, down: !up, sky: !up, tilt: -dir * (Math.random() - 0.25) * 0.3, onLand: onLand && (() => onLand(at)) }); }
  }
  /** The chart: from high on this side to under the ground on that one, with a little hope on the way. `bounce` lets it up once more. */
  chart(x: number, dir: number, wide: number, high: number, life = 1, { bounce = false, z = -0.75, thick = 0.13, onLand }: { bounce?: boolean; z?: number; thick?: number; onLand?: () => void } = {}) {
    const p: [number, number][] = []; for (let k = 0; k < POINTS; k++) { const u = k / (POINTS - 1), up = k % 2 ? -0.04 : 0.24 * (1 - u * 0.5), stray = k && k < POINTS - 1 ? (Math.random() - 0.5) * 0.09 : 0; p.push([x + dir * wide * (u - 0.5 + stray * 0.4), high * ((1 - u) ** 0.85 + (k && k < POINTS - 1 ? up - 0.06 + stray : 0)) + 0.06]); }
    if (bounce) { p[POINTS - 3]![1] = 0.1; p[POINTS - 2]![1] = high * 0.62; p[POINTS - 1]![1] = high * 0.42; } this.pts = p; this.age = 0; this.corner = 0; this.life = life; this.lands = onLand; this.line.position.z = this.head.position.z = z; this.head.scale.setScalar(0.75 + thick * 2.2);
    // one stroke for every leg of it, each a little past the corner, the way a hand does it in a hurry
    const list: Dab[] = [], all = POINTS - 1; for (let k = 0; k < all; k++) { const a = p[k]!, b = p[k + 1]!, up = b[1] > a[1], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, ex = (b[0] - a[0]) / l, ey = (b[1] - a[1]) / l, w = thick * (up ? 2 : 2.9), over = w * 0.35; list.push({ a: [a[0] - ex * over, a[1] - ey * over], b: [b[0] + ex * over * 1.5, b[1] + ey * over * 1.5], w, from: k / all, to: (k + 1) / all, color: up ? GREEN[0]! : RED[0]!, seed: k * 5 + Math.random() * 9 }); }
    strokes(list, this.line.geometry);
  }
  update(dt: number) {
    this.clock += dt; const again = Math.floor(this.clock * 9) * 1.7 % 50;
    for (const c of this.candles) {
      if (c.age > c.delay + c.life) { c.m.visible = false; continue; } const was = c.age - c.delay; c.age += dt; const t = c.age - c.delay; if (t <= 0) continue;
      const fall = c.sky ? 0.13 : 0.16, k = Math.min(1, t / fall), hit = Math.max(0, t - fall), ring = Math.exp(-hit * 9), gone = Math.max(0, (t - c.life + 0.26) / 0.26), u = c.m.material.uniforms; c.m.visible = true;
      // long and thin on the way, flat when it lands, and then it rocks on its wick until it is quiet
      const tall = t < fall ? 1 + 0.55 * (c.sky ? k : 1 - k) : 1 - 0.4 * ring * Math.cos(hit * 38), rock = t < fall ? c.tilt * 2.2 * (1 - k) : c.tilt + (c.tilt >= 0 ? 1 : -1) * 0.2 * ring * Math.sin(hit * 27);
      c.m.position.set(c.x, (c.sky ? (1 - k * k) * 6 : 0) - c.tall * 0.1, c.z); c.m.rotation.z = rock + gone * gone * c.tilt; const wide = 1.35 * Math.min(c.tall, 0.5 + c.tall * 0.42); c.m.scale.set(wide * (2 - tall) ** 0.8, c.tall * tall, 1);
      u.uDraw!.value = c.sky ? 1 : Math.min(1, t / 0.2); u.uGone!.value = gone; u.uSeed!.value = c.seed + again;
      if (was < fall && t >= fall) c.onLand?.();
    }
    if (this.age < this.life) {
      this.age += dt; const draw = Math.min(1, this.age / Math.min(0.36, this.life * 0.45)), k = Math.min(POINTS - 2, Math.floor(draw * (POINTS - 1))), t = Math.min(1, draw * (POINTS - 1) - k), a = this.pts[k]!, b = this.pts[k + 1]!, gone = Math.max(0, (this.age - this.life + 0.28) / 0.28), done = Math.max(0, this.age - Math.min(0.36, this.life * 0.45)), jolt = draw >= 1 ? 0.09 * Math.exp(-done * 11) * Math.sin(done * 60) : 0;
      for (const m of [this.line, this.head]) { m.visible = this.age < this.life; m.material.uniforms.uGone!.value = gone; m.material.uniforms.uSeed!.value = again; } this.line.material.uniforms.uDraw!.value = draw; this.line.position.y = jolt;
      this.head.position.x = a[0] + (b[0] - a[0]) * t; this.head.position.y = a[1] + (b[1] - a[1]) * t + jolt; this.head.rotation.z = Math.atan2(b[1] - a[1], b[0] - a[0]);
      while (this.corner < k) { this.corner++; const c = this.pts[this.corner]!; this.onTurn?.(c[0], c[1], this.line.position.z + 0.1, this.pts[this.corner + 1]![1] > c[1]); }
      if (draw >= 1) { this.lands?.(); this.lands = undefined; }
    } else this.line.visible = this.head.visible = false;
  }
}
