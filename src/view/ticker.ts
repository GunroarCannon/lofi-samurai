// The bear is a bear market. Red candles come down on people, and a line draws itself across the air, down, down, and through the
// floor. Shapes made here, in flat colours with an ink edge like everything else that is thrown about in a fight.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const RED = ['#ff5a48', '#e02a24', '#8f0f16'], GREEN = ['#7ff0a4', '#2fbf6c', '#0f6a3e'], INK = '#17060a';
/** One candle, a unit tall: a thick body on a thin wick, lighter to the left and dark to the right. */
function candleShape(tones: string[]) {
  const parts: THREE.BufferGeometry[] = [], add = (w: number, y0: number, y1: number, d: number, ink = false) => {
    const g = new THREE.BoxGeometry(w, y1 - y0, d); g.translate(0, (y0 + y1) / 2, 0); const n = g.getAttribute('normal'), c = new Float32Array(n.count * 3), q = new THREE.Color();
    // an inside-out box a little bigger is the ink line
    if (ink) { const i = g.index!; for (let k = 0; k < i.count; k += 3) { const a = i.getX(k); i.setX(k, i.getX(k + 1)); i.setX(k + 1, a); } }
    for (let k = 0; k < n.count; k++) { q.set(ink ? INK : n.getX(k) > 0.5 || n.getY(k) < -0.5 ? tones[2]! : n.getX(k) < -0.5 || n.getY(k) > 0.5 ? tones[0]! : tones[1]!); c.set([q.r, q.g, q.b], k * 3); }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.deleteAttribute('uv'); parts.push(g);
  };
  const e = 0.018; add(0.045, 0, 1, 0.045); add(0.045 + e * 2, -e, 1 + e, 0.045 + e * 2, true); add(0.24, 0.17, 0.86, 0.2); add(0.24 + e * 2, 0.17 - e, 0.86 + e, 0.2 + e * 2, true);
  const shine = new THREE.BoxGeometry(0.035, 0.5, 0.004); shine.translate(-0.075, 0.55, 0.102); shine.deleteAttribute('uv'); const w = new THREE.Color(tones[0]!).lerp(new THREE.Color('#fff'), 0.55), c = new Float32Array(shine.getAttribute('normal').count * 3); for (let k = 0; k < c.length; k += 3) c.set([w.r, w.g, w.b], k); shine.setAttribute('color', new THREE.BufferAttribute(c, 3)); parts.push(shine);
  return mergeGeometries(parts)!;
}
let red: THREE.BufferGeometry | null = null, green: THREE.BufferGeometry | null = null, paint: THREE.Material | null = null;
const stuff = () => (paint ??= new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }));
/** For the giant ones: a single red candle. */
export const candleModel = () => { const m = new THREE.Mesh((red ??= candleShape(RED)), stuff()); m.scale.set(0.6, 1, 0.6); return m; };

interface Candle { m: THREE.Mesh; age: number; delay: number; life: number; x: number; z: number; tall: number; tilt: number; sky: boolean; down: boolean; onLand?: () => void }
const POINTS = 9, MAX = 4000;
export class Ticker {
  readonly group = new THREE.Group();
  private candles: Candle[]; private line: THREE.Mesh; private under: THREE.Mesh; private head: THREE.Mesh; private pts: [number, number][] = []; private age = 9; private life = 1; private lands?: () => void;
  constructor() {
    red ??= candleShape(RED); green ??= candleShape(GREEN);
    this.candles = Array.from({ length: 18 }, () => ({ m: new THREE.Mesh(red!, stuff()), age: 9, delay: 0, life: 1, x: 0, z: 0, tall: 1, tilt: 0, sky: true, down: true }));
    for (const c of this.candles) { c.m.visible = false; c.m.renderOrder = 3; this.group.add(c.m); }
    const strip = () => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(MAX * 3), 3)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(MAX * 3), 3)); return g; };
    this.line = new THREE.Mesh(strip(), new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, side: THREE.DoubleSide, depthWrite: false, transparent: true })); this.line.frustumCulled = false; this.line.renderOrder = 6; this.line.visible = false;
    this.under = new THREE.Mesh(strip(), this.line.material as THREE.Material); this.under.frustumCulled = false; this.under.renderOrder = 5; this.under.visible = false;
    const tip = (k: number, color: string, z: number) => { const s = new THREE.Shape(); s.moveTo(0.42 * k, 0); s.lineTo(-0.16 * k, 0.3 * k); s.lineTo(-0.05 * k, 0); s.lineTo(-0.16 * k, -0.3 * k); const f = new THREE.ShapeGeometry(s); f.translate(0, 0, z); f.deleteAttribute('uv'); const q = new THREE.Color(color), c = new Float32Array(f.getAttribute('position').count * 3); for (let i = 0; i < c.length; i += 3) c.set([q.r, q.g, q.b], i); f.setAttribute('color', new THREE.BufferAttribute(c, 3)); return f; };
    this.head = new THREE.Mesh(mergeGeometries([tip(1.3, INK, 0), tip(1, RED[1]!, 0.01)])!, this.line.material as THREE.Material); this.head.renderOrder = 7; this.head.visible = false; this.head.frustumCulled = false; this.group.add(this.under, this.line, this.head);
  }
  clear() { for (const c of this.candles) { c.age = 9; c.life = 1; c.delay = 0; c.m.visible = false; } this.age = 9; this.life = 1; this.lands = undefined; this.line.visible = this.under.visible = this.head.visible = false; }
  /** Red ones fall, green ones come up. */
  candle(x: number, tall: number, { z = -0.35, delay = 0, life = 0.7, down = true, sky = true, tilt = 0, onLand }: { z?: number; delay?: number; life?: number; down?: boolean; sky?: boolean; tilt?: number; onLand?: () => void } = {}) {
    const c = this.candles.reduce((a, b) => (b.age - b.delay - b.life > a.age - a.delay - a.life ? b : a)); Object.assign(c, { age: 0, delay, life, x, z, tall, tilt, sky, down, onLand }); c.m.geometry = down ? red! : green!; c.m.visible = false;
  }
  /** A row of them, each lower than the last. The one in the middle believes in itself. */
  fall(x: number, dir: number, n: number, reach: number, tall: number, hold = 0.5, gap = 0.04, onLand?: (x: number) => void) {
    for (let k = 0; k < n; k++) { const u = n > 1 ? k / (n - 1) : 0.5, up = n > 3 && k === n - 2, at = x + dir * reach * u; this.candle(at, tall * (up ? 0.5 : 1.12 - 0.62 * u) * (0.94 + Math.random() * 0.12), { z: -0.3 - (k % 2) * 0.25, delay: k * gap, life: hold + 0.35, down: !up, sky: !up, tilt: -dir * (Math.random() - 0.3) * 0.12, onLand: onLand && (() => onLand(at)) }); }
  }
  /** The chart: from high on this side to under the ground on that one, with a little hope on the way. `bounce` lets it up once more. */
  chart(x: number, dir: number, wide: number, high: number, life = 1, { bounce = false, z = -0.75, thick = 0.13, onLand }: { bounce?: boolean; z?: number; thick?: number; onLand?: () => void } = {}) {
    const p: [number, number][] = []; for (let k = 0; k < POINTS; k++) { const u = k / (POINTS - 1), up = k % 2 ? 0 : 0.17 * (1 - u * 0.5); p.push([x + dir * wide * (u - 0.5), high * ((1 - u) ** 0.85 + (k && k < POINTS - 1 ? up - 0.06 : 0)) + 0.06]); }
    if (bounce) { p[POINTS - 3]![1] = 0.1; p[POINTS - 2]![1] = high * 0.62; p[POINTS - 1]![1] = high * 0.42; } this.pts = p; this.age = 0; this.life = life; this.lands = onLand; this.line.position.z = this.under.position.z = this.head.position.z = z;
    const q = new THREE.Color(), pen = (m: THREE.Mesh) => ({ pos: m.geometry.getAttribute('position') as THREE.BufferAttribute, col: m.geometry.getAttribute('color') as THREE.BufferAttribute, n: 0 }), top = pen(this.line), low = pen(this.under);
    // pieces short enough to be drawn one after the other: first the ink under it, then the red
    const put = (to: ReturnType<typeof pen>, a: [number, number], b: [number, number], w: number, color: string) => { const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, nx = (-dy / l) * w, ny = (dx / l) * w, ex = (dx / l) * w * 0.55, ey = (dy / l) * w * 0.55; q.set(color); for (const [X, Y] of [[a[0] - ex + nx, a[1] - ey + ny], [a[0] - ex - nx, a[1] - ey - ny], [b[0] + ex + nx, b[1] + ey + ny], [b[0] + ex + nx, b[1] + ey + ny], [a[0] - ex - nx, a[1] - ey - ny], [b[0] + ex - nx, b[1] + ey - ny]] as const) { if (to.n >= MAX) return; to.pos.setXYZ(to.n, X, Y, 0); to.col.setXYZ(to.n, q.r, q.g, q.b); to.n++; } };
    for (let k = 1; k < POINTS; k++) { const a = p[k - 1]!, b = p[k]!, up = b[1] > a[1]; for (let s = 0; s < 8; s++) { const at = (t: number): [number, number] => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], u = at(s / 8), w = at((s + 1) / 8); put(low, u, w, thick * 0.5 + 0.045, INK); put(top, u, w, thick * 0.5, up ? GREEN[1]! : RED[1]!); } }
    for (const t of [top, low]) t.pos.needsUpdate = t.col.needsUpdate = true; this.line.geometry.setDrawRange(0, 0); this.under.geometry.setDrawRange(0, 0);
  }
  update(dt: number) {
    for (const c of this.candles) {
      if (c.age > c.delay + c.life) { c.m.visible = false; continue; } const was = c.age - c.delay; c.age += dt; const t = c.age - c.delay; if (t <= 0) continue;
      const fall = c.sky ? 0.13 : 0.16, k = Math.min(1, t / fall), gone = Math.max(0, (t - c.life + 0.18) / 0.18), squash = t > fall ? 1 - 0.22 * Math.exp(-(t - fall) * 16) * Math.cos((t - fall) * 46) : 1.12; c.m.visible = true;
      // stuck in the floor by the end of its wick
      c.m.position.set(c.x, (c.sky ? (1 - k * k) * 6 : (k * (2 - k) - 1) * c.tall) - c.tall * 0.12 - gone * gone * c.tall, c.z); c.m.rotation.set(0, 0.35, c.tilt); const wide = 0.95 * Math.min(c.tall, 0.45 + c.tall * 0.42); c.m.scale.set(wide * (2 - squash), c.tall * squash, wide);
      if (was < fall && t >= fall) c.onLand?.();
    }
    if (this.age < this.life) {
      this.age += dt; const draw = Math.min(1, this.age / Math.min(0.34, this.life * 0.45)), all = (POINTS - 1) * 8, n = Math.floor(draw * all), k = Math.min(POINTS - 2, Math.floor(n / 8)), u = Math.min(1, draw * (POINTS - 1) - k), a = this.pts[k]!, b = this.pts[k + 1]!, fade = Math.min(1, (this.life - this.age) / 0.2);
      this.line.visible = this.under.visible = this.head.visible = this.age < this.life; this.line.geometry.setDrawRange(0, n * 6); this.under.geometry.setDrawRange(0, n * 6); (this.line.material as THREE.MeshBasicMaterial).opacity = Math.max(0, fade);
      this.head.position.x = a[0] + (b[0] - a[0]) * u; this.head.position.y = a[1] + (b[1] - a[1]) * u; this.head.rotation.z = Math.atan2(b[1] - a[1], b[0] - a[0]); if (draw >= 1) { this.lands?.(); this.lands = undefined; }
    } else this.line.visible = this.under.visible = this.head.visible = false;
  }
}
