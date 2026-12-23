// Lightning. A stroke is one jagged road with forks off it, thick where it starts and a hair where it ends. It is there at once, whole
// and white; then it strikes again a little to the side, thins, and is gone. Drawn as cut shapes: a dark line round a colour round a white
// core, with a soft light behind, all strokes in one mesh.
import * as THREE from 'three';

const LEVELS = 4, MAIN = 2 ** LEVELS + 1, TWIG = 2 ** 3 + 1, TWIGS = 4, POOL = 48, POINTS = MAIN + TWIGS * TWIG;
/** A jagged road from a to b as x, y pairs: halve it, push the middle aside, and again. `bow` bends all of it to one side. */
export function jag(ax: number, ay: number, bx: number, by: number, levels: number, rough = 0.2, bow = 0, r: () => number = Math.random): number[] {
  let road = [ax, ay, bx, by], push = rough;
  for (let l = 0; l < levels; l++) {
    const next: number[] = [];
    for (let i = 0; i + 3 < road.length; i += 2) {
      const x0 = road[i]!, y0 = road[i + 1]!, x1 = road[i + 2]!, y1 = road[i + 3]!, dx = x1 - x0, dy = y1 - y0;
      // never near nothing: a kink that cannot be seen is a wobble
      const side = (r() < 0.5 ? -1 : 1) * (0.35 + 0.65 * r()) * push + (l === 0 ? bow : bow * 0.24 / (l + 1)), k = 0.36 + r() * 0.28;
      next.push(x0, y0, x0 + dx * k - dy * side, y0 + dy * k + dx * side);
    }
    next.push(road[road.length - 2]!, road[road.length - 1]!); road = next; push *= 0.94;
  }
  return road;
}
interface Stroke { age: number; life: number; w: number; color: THREE.Color; dark: boolean; ax: number; ay: number; az: number; bx: number; by: number; bz: number; bow: number; again: number; roads: { p: number[]; z0: number; z1: number; w: number }[] }

export class Arcs {
  readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private strokes: Stroke[] = Array.from({ length: POOL }, () => ({ age: 1, life: 0, w: 0, color: new THREE.Color(), dark: false, ax: 0, ay: 0, az: 0, bx: 0, by: 0, bz: 0, bow: 0, again: 0, roads: [] }));
  private pos = new Float32Array(POOL * POINTS * 4 * 2 * 3); private tone = new Float32Array(POOL * POINTS * 4 * 2 * 4); private soft = new Float32Array(POOL * POINTS * 4 * 2 * 2); private index = new Uint32Array(POOL * POINTS * 4 * 6);
  constructor() {
    const g = new THREE.BufferGeometry(); for (const [n, a, k] of [['position', this.pos, 3], ['tone', this.tone, 4], ['soft', this.soft, 2]] as const) g.setAttribute(n, new THREE.BufferAttribute(a, k).setUsage(THREE.DynamicDrawUsage));
    g.setIndex(new THREE.BufferAttribute(this.index, 1).setUsage(THREE.DynamicDrawUsage)); g.setDrawRange(0, 0);
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide,
      vertexShader: 'attribute vec4 tone; attribute vec2 soft; varying vec4 vTone; varying vec2 vSoft; void main() { vTone = tone; vSoft = soft; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'varying vec4 vTone; varying vec2 vSoft; void main() { float d = 1.0 - abs(vSoft.x); gl_FragColor = vec4(vTone.rgb, vTone.a * mix(smoothstep(0.0, 0.18, d), d * d, vSoft.y));\n#include <colorspace_fragment>\n}' }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 9; this.mesh.visible = false;
  }
  /** `w`: metres across at the root. `forks`: 0 none .. 1 many. `bow`: how far it swings out to one side. */
  strike(a: THREE.Vector3, b: THREE.Vector3, w = 0.06, life = 0.2, color = '#6fd0ff', { dark = false, forks = 0.7, bow = 0 } = {}) {
    let s = this.strokes[0]!; for (const q of this.strokes) { if (q.age >= q.life) { s = q; break; } if (q.age / q.life > s.age / s.life) s = q; }
    Object.assign(s, { age: 0, life, w, dark, ax: a.x, ay: a.y, az: a.z, bx: b.x, by: b.y, bz: b.z, bow, again: 0.045 + Math.random() * 0.03 }); s.color.set(color); this.draw(s, forks);
  }
  private draw(s: Stroke, forks: number) {
    const main = jag(s.ax, s.ay, s.bx, s.by, LEVELS, 0.17, s.bow), len = Math.hypot(s.bx - s.ax, s.by - s.ay); s.roads = [{ p: main, z0: s.az, z1: s.bz, w: 1 }];
    for (let k = 0; k < TWIGS; k++) {
      if (Math.random() > forks) continue; const i = 2 + Math.floor(Math.random() * (MAIN - 6)), u = i / (MAIN - 1), x = main[i * 2]!, y = main[i * 2 + 1]!, dx = main[i * 2 + 2]! - x, dy = main[i * 2 + 3]! - y, d = Math.hypot(dx, dy) || 1;
      const turn = (Math.random() < 0.5 ? -1 : 1) * (0.45 + Math.random() * 0.6), c = Math.cos(turn), n = Math.sin(turn), far = len * (0.16 + Math.random() * 0.26) * (1.1 - u * 0.5), z = s.az + (s.bz - s.az) * u;
      s.roads.push({ p: jag(x, y, x + ((dx * c - dy * n) / d) * far, Math.max(0.02, y + ((dx * n + dy * c) / d) * far), 3, 0.2), z0: z, z1: z, w: 0.55 * (1 - u * 0.4) });
    }
  }
  clear() { for (const s of this.strokes) s.age = s.life; this.mesh.visible = false; this.mesh.geometry.setDrawRange(0, 0); }
  update(dt: number) {
    let v = 0, n = 0, live = false;
    for (const s of this.strokes) { if (s.age >= s.life) continue; s.age += dt; if (s.age >= s.life) continue; live = true; s.again -= dt; if (s.again <= 0 && s.age < s.life * 0.7) { s.again = 0.05 + Math.random() * 0.05; this.draw(s, 0.45); } }
    this.mesh.visible = live; if (!live) return;
    // light, line, colour, core: each layer of every stroke before the next layer, so that they melt together where they cross
    for (let layer = 0; layer < 4; layer++) for (const s of this.strokes) {
      if (s.age >= s.life || (s.dark && layer !== 1)) continue;
      const t = s.age / s.life, thick = s.w * (t < 0.25 ? 1.25 : 1.25 * (1 - (t - 0.25) / 0.75) ** 0.8), wide = layer === 0 ? thick * 5 + 0.1 : layer === 1 ? thick * (s.dark ? 0.8 : 1) + 0.014 : layer === 2 ? thick : thick * 0.52;
      const c = s.color, a = layer === 0 ? 0.5 * (1 - t) : layer === 1 ? 0.75 : 1, cr = layer === 1 ? 0.004 : layer === 3 ? 1 : c.r, cg = layer === 1 ? 0.012 : layer === 3 ? 1 : c.g, cb = layer === 1 ? 0.05 : layer === 3 ? 1 : c.b;
      for (const road of s.roads) {
        const p = road.p, m = p.length / 2;
        for (let i = 0; i < m; i++) {
          const x = p[i * 2]!, y = p[i * 2 + 1]!, x0 = p[Math.max(0, i - 1) * 2]!, y0 = p[Math.max(0, i - 1) * 2 + 1]!, x1 = p[Math.min(m - 1, i + 1) * 2]!, y1 = p[Math.min(m - 1, i + 1) * 2 + 1]!, d = Math.hypot(x1 - x0, y1 - y0) || 1, u = i / (m - 1);
          // the ends are points; in between it swells and pinches
          const h = 0.5 * wide * road.w * (1 - u * 0.8) * (road.w === 1 && i === 0 ? 0.3 : 1) * (0.72 + 0.5 * Math.abs(Math.sin(i * 2.7 + s.ax * 9))) * (i === m - 1 ? 0.05 : 1), nx = (-(y1 - y0) / d) * h, ny = ((x1 - x0) / d) * h, z = road.z0 + (road.z1 - road.z0) * u + layer * 0.002;
          for (const e of [1, -1]) { this.pos.set([x + nx * e, y + ny * e, z], v * 3); this.tone.set([cr, cg, cb, a], v * 4); this.soft.set([e, layer === 0 ? 1 : 0], v * 2); v++; }
          if (i < m - 1) { const q = v - 2; this.index.set([q, q + 1, q + 2, q + 1, q + 3, q + 2], n); n += 6; }
        }
      }
    }
    const g = this.mesh.geometry; g.setDrawRange(0, n);
    for (const [name, k] of [['position', 3], ['tone', 4], ['soft', 2]] as const) { const at = g.getAttribute(name) as THREE.BufferAttribute; at.clearUpdateRanges(); at.addUpdateRange(0, v * k); at.needsUpdate = true; } g.index!.clearUpdateRanges(); g.index!.addUpdateRange(0, n); g.index!.needsUpdate = true;
  }
}
