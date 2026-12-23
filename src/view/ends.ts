// What stands at the two ends of each place. Every one is built from what the place is made of: carp streamers on the river,
// a snowed-in fence on the road, a shop curtain in the market, and so on. One mesh each, and all of them share one shader.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { dice } from './brush';

/** How a part behaves: `give` when somebody leans on it, `wave` in the wind, `lit` by itself. */
interface Way { give?: number; wave?: number; lit?: number; /** The colour at its foot, when it is not one colour. */ foot?: string }
const A = -1.5, B = 1.25, LONG = B - A;

/** Collects parts. Outward is +x; the other end of the stage is the same thing mirrored. */
class Pile {
  private parts: THREE.BufferGeometry[] = [];
  add(g: THREE.BufferGeometry, color: string, way: Way = {}, at?: [number, number, number], turn?: [number, number, number]) {
    let q = g.index ? g.toNonIndexed() : g.clone();
    if (turn) q.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...turn)));
    if (at) q.translate(...at);
    for (const k of Object.keys(q.attributes)) if (k !== 'position' && k !== 'normal') q.deleteAttribute(k);
    q.computeBoundingBox(); const b = q.boundingBox!, n = q.attributes.position!.count, p = q.attributes.position!, col = new Float32Array(n * 3), how = new Float32Array(n * 3);
    const hi = new THREE.Color(color), lo = new THREE.Color(way.foot ?? color), c = new THREE.Color();
    for (let i = 0; i < n; i++) { c.copy(lo).lerp(hi, Math.min(1, (p.getY(i) - b.min.y) / Math.max(0.001, b.max.y - b.min.y))); col.set([c.r, c.g, c.b], i * 3); how.set([way.give ?? 1, way.wave ?? 0, way.lit ?? 0], i * 3); }
    q.setAttribute('color', new THREE.BufferAttribute(col, 3)); q.setAttribute('how', new THREE.BufferAttribute(how, 3)); this.parts.push(q); return this;
  }
  done() { return mergeGeometries(this.parts)!; }
}
/** A pole that is not a cylinder: it swells and narrows, leans, and its top is worn round. */
function pole(h: number, r: number, seed: number, sides = 9, knots = 0) {
  const d = dice(seed), pts: THREE.Vector2[] = [new THREE.Vector2(0.001, 0)], n = knots ? knots * 4 : 7;
  for (let i = 0; i <= n; i++) { const t = i / n, ring = knots && i % 4 === 0 ? 1.22 : knots && i % 4 === 1 ? 0.94 : 1; pts.push(new THREE.Vector2(r * (1.08 - 0.2 * t) * ring * (knots ? 1 : 0.93 + d() * 0.14), t * h)); }
  pts.push(new THREE.Vector2(r * 0.5, h * 1.012), new THREE.Vector2(0.001, h * 1.018)); return new THREE.LatheGeometry(pts, sides);
}
/** Sawn timber with its edges cut off, along z. */
function timber(w: number, h: number, long: number) {
  const b = Math.min(w, h) * 0.22, s = new THREE.Shape(); s.moveTo(-w / 2 + b, -h / 2); s.lineTo(w / 2 - b, -h / 2); s.lineTo(w / 2, -h / 2 + b); s.lineTo(w / 2, h / 2 - b); s.lineTo(w / 2 - b, h / 2); s.lineTo(-w / 2 + b, h / 2); s.lineTo(-w / 2, h / 2 - b); s.lineTo(-w / 2, -h / 2 + b);
  const g = new THREE.ExtrudeGeometry(s, { depth: long, bevelEnabled: true, bevelSize: b * 0.5, bevelThickness: b * 0.7, bevelSegments: 1, steps: 10 }); g.translate(0, 0, -long / 2); return g;
}
/** A heap of snow, or a cap of it: flat below, uneven above. */
function snow(x: number, y: number, z: number, seed: number) {
  const g = new THREE.SphereGeometry(1, 18, 10), p = g.attributes.position as THREE.BufferAttribute, d = dice(seed), a = d() * 6, b = d() * 6;
  for (let i = 0; i < p.count; i++) { const X = p.getX(i), Y = p.getY(i), Z = p.getZ(i), k = 1 + 0.12 * Math.sin(X * 4 + a) + 0.1 * Math.sin(Z * 5 + b); p.setXYZ(i, X * x * k, Math.max(-0.12, Y) * y * k, Z * z * k); }
  g.computeVertexNormals(); return g;
}
function sheet(nu: number, nv: number, f: (u: number, v: number) => [number, number, number]) {
  const g = new THREE.PlaneGeometry(1, 1, nu, nv), p = g.attributes.position as THREE.BufferAttribute, uv = g.attributes.uv!;
  for (let i = 0; i < p.count; i++) p.setXYZ(i, ...f(uv.getX(i), uv.getY(i))); g.computeVertexNormals(); return g;
}
const rope = (a: [number, number, number], b: [number, number, number], sag: number, r: number) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 9 }, (_, i) => { const k = i / 8; return new THREE.Vector3(a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k - 4 * sag * k * (1 - k), a[2] + (b[2] - a[2]) * k); })), 30, r, 7);
const flat = (g: THREE.BufferGeometry) => { const q = g.index ? g.toNonIndexed() : g; q.computeVertexNormals(); return q; };

const MAKE: Record<string, () => THREE.BufferGeometry> = {
  // carp streamers, mouths open to the wind, over a mooring line
  river() {
    const h = new Pile();
    for (const [i, z] of [A, B].entries()) { h.add(pole(2.15, 0.055, 3 + i, 9, 6), '#c9a55e', { foot: '#7d5f36', give: 0 }, [0, 0, z]); h.add(new THREE.TorusGeometry(0.075, 0.022, 6, 12), '#e8dcc0', { give: 0 }, [0, 0.6, z], [Math.PI / 2, 0, 0]); }
    h.add(rope([0, 0.62, A], [0, 0.62, B], 0.08, 0.03), '#d9c594'); h.add(rope([0, 2.06, A], [0, 2.06, B], 0.03, 0.016), '#efe6d2', { give: 0.4 });
    ([['#e8472f', '#fff1e2'], ['#2a62b8', '#eaf6ff'], ['#f0a02c', '#fff4d8'], ['#27303f', '#dfe9f2']] as const).forEach(([dark, pale], i) => {
      const z = A + (LONG * (i + 0.5)) / 4, y = 1.9 - (i % 2) * 0.34, L = 0.95 - (i % 2) * 0.16, fat = (t: number) => 0.125 * (0.72 + 0.5 * Math.sin(Math.min(1, t * 1.25 + 0.12) * Math.PI)) * (1 - t * 0.35);
      // the body in bands of scales, each a ring of its own colour, each looser than the one before
      for (let k = 0; k < 7; k++) { const t0 = k / 7, t1 = (k + 1.12) / 7; h.add(sheet(16, 2, (u, v) => { const t = t0 + (t1 - t0) * v, r = fat(t) * (1 + 0.09 * v), a = u * Math.PI * 2; return [t * L, y + Math.sin(a) * r - 0.1 * t * t, z + Math.cos(a) * r * 0.8]; }), k === 0 ? pale : k % 2 ? dark : new THREE.Color(dark).lerp(new THREE.Color(pale), 0.38).getStyle(), { wave: 0.25 + t0 * 1.1, lit: 0.1 }); }
      for (const s of [-1, 1]) h.add(sheet(5, 3, (u, v) => [L * (0.96 + u * 0.27), y - 0.1 + s * u * 0.17 + (v - 0.5) * 0.1 * (1 + u), z]), dark, { wave: 1.6, lit: 0.1 });
      for (const s of [-1, 1]) { h.add(new THREE.SphereGeometry(0.036, 10, 7).scale(1, 1, 0.35), '#ffffff', { wave: 0.3, lit: 0.25 }, [L * 0.09, y + 0.035, z + s * 0.092]); h.add(new THREE.SphereGeometry(0.019, 8, 6).scale(1, 1, 0.4), '#10131c', { wave: 0.3 }, [L * 0.09, y + 0.035, z + s * 0.106]); }
    }); return h.done();
  },
  // the road goes on, but nobody has cleared it
  road() {
    const h = new Pile(), d = dice(11);
    for (const [i, z] of [A, -0.2, B].entries()) { h.add(pole(1.15, 0.085, 20 + i, 7), '#8a6547', { foot: '#54402f', give: 0.1 }, [0, 0, z], [0, 0, (d() - 0.5) * 0.12]); h.add(snow(0.14, 0.1, 0.14, 40 + i), '#ffffff', { foot: '#b9d3e4', give: 0.1, lit: 0.12 }, [0, 1.14, z]); }
    h.add(timber(0.05, 0.15, LONG + 0.3), '#9b7453', { foot: '#6b4f3a' }, [-0.07, 0.86, (A + B) / 2], [0.03, 0, 0]); h.add(timber(0.05, 0.14, LONG + 0.3), '#8d6849', { foot: '#5d4533' }, [-0.07, 0.42, (A + B) / 2], [-0.04, 0, 0]);
    h.add(timber(0.045, 0.12, 1.45), '#a37b58', { foot: '#6b4f3a' }, [-0.11, 0.64, -0.85], [0.36, 0, 0]); h.add(timber(0.045, 0.12, 1.5), '#a37b58', { foot: '#6b4f3a' }, [-0.11, 0.64, 0.52], [-0.34, 0, 0]);
    for (let i = 0; i < 6; i++) h.add(snow(0.085, 0.07 + d() * 0.05, 0.2 + d() * 0.13, 60 + i), '#ffffff', { foot: '#bcd6e6', lit: 0.12 }, [-0.07, 0.94, A + 0.2 + (i * (LONG - 0.4)) / 5]);
    for (let i = 0; i < 6; i++) h.add(snow(0.42 + d() * 0.3, 0.2 + d() * 0.26, 0.46 + d() * 0.2, 80 + i), '#ffffff', { foot: '#a9c8dc', give: 0, lit: 0.1 }, [0.28 + d() * 0.3, 0, A + (i * LONG) / 5]);
    return h.done();
  },
  // a shop curtain, and a lamp on each post
  market() {
    const h = new Pile();
    for (const [i, z] of [A, B].entries()) {
      h.add(pole(2.0, 0.06, 5 + i, 8), '#6e3b2b', { foot: '#35201f', give: 0 }, [0, 0, z]);
      const lamp = new THREE.LatheGeometry([[0.03, 0], [0.075, 0.015], [0.12, 0.07], [0.108, 0.09], [0.135, 0.15], [0.122, 0.17], [0.135, 0.19], [0.12, 0.255], [0.075, 0.31], [0.03, 0.325]].map(([a, b]) => new THREE.Vector2(a, b)), 14);
      h.add(lamp, '#ff5a3a', { foot: '#ffb04a', wave: 0.3, lit: 1.5, give: 0.2 }, [-0.2, 1.36, z]); h.add(rope([0, 1.92, z], [-0.2, 1.68, z], 0.02, 0.01), '#20151a', { give: 0.2 });
    }
    h.add(timber(0.07, 0.09, LONG + 0.5), '#7b4530', { give: 0.15 }, [0, 1.82, (A + B) / 2]);
    for (let i = 0; i < 5; i++) {
      const w = LONG / 5, z0 = A + w * i + 0.02, low = 0.72 - 0.05 * Math.sin(i * 2.2), hang = (u: number, v: number, out = 0): [number, number, number] => [0.05 * Math.sin(u * 5 + i) * (1 - v) + out, low + (1.8 - low) * v, z0 + (w - 0.04) * u];
      h.add(sheet(6, 12, (u, v) => hang(u, v)), i % 2 ? '#b8322c' : '#23366f', { foot: i % 2 ? '#7d1c22' : '#141f49', wave: 0.75, give: 1.2, lit: 0.12 });
      // a white crest on each, on both faces
      for (const s of [-1, 1]) h.add(sheet(14, 1, (u, v) => { const a = u * Math.PI * 2, r = 0.13 + 0.05 * v; const [x, y, z] = hang(0.5 + (Math.cos(a) * r) / w, 0.52 + (Math.sin(a) * r) / 1.08, s * 0.008); return [x, y, z]; }), '#f7ead2', { wave: 0.75, give: 1.2, lit: 0.2 });
    } return h.done();
  },
  // green cane tied with black cord, leaves still on it
  bamboo() {
    const h = new Pile(), d = dice(31);
    for (let i = 0; i < 9; i++) { const z = A + (LONG * i) / 8, tall = 1.25 + d() * 0.75, back = i % 2 ? 0.05 : -0.05, tilt = (d() - 0.5) * 0.1;
      h.add(pole(tall, 0.043 + d() * 0.012, 100 + i, 8, 5), ['#9cc25a', '#7fae4a', '#b5cc6e'][i % 3]!, { foot: '#4c7a37', wave: 0.12 }, [back, 0, z], [tilt, 0, (d() - 0.5) * 0.08]);
      for (let k = 0; k < 4; k++) { const a = d() * 6.3, L = 0.24 + d() * 0.16, y = tall * (0.78 + d() * 0.24); h.add(sheet(5, 1, (u, v) => [back + Math.cos(a) * u * L, y + 0.06 * Math.sin(u * 3) - 0.1 * u * u + (v - 0.5) * 0.06 * Math.sin(Math.max(0.03, u) * Math.PI), z + Math.sin(a) * u * L]), k % 2 ? '#a8d560' : '#5f9a3e', { wave: 1.1, lit: 0.1 }); } }
    for (const y of [0.42, 0.96]) { h.add(pole(LONG + 0.24, 0.038, 7 + y, 8, 7), '#c3cf78', {}, [0, y, A - 0.12], [Math.PI / 2, 0, 0]); for (let i = 0; i < 9; i += 1) for (const s of [-1, 1]) h.add(new THREE.TorusGeometry(0.068, 0.013, 5, 10), '#1c2416', {}, [0, y, A + (LONG * i) / 8], [0, Math.PI / 2, s * 0.7]); }
    return h.done();
  },
  // where the lake broke: plates of it standing on end
  lake() {
    const h = new Pile(), d = dice(47);
    for (let i = 0; i < 15; i++) {
      const z = A + (LONG * i) / 14, tall = 0.5 + d() ** 1.4 * 1.35, w = 0.2 + d() * 0.24, s = new THREE.Shape(); s.moveTo(-w, -0.1); s.lineTo(w * 0.9, -0.1); s.lineTo(w * (0.75 + d() * 0.3), tall * (0.35 + d() * 0.2)); s.lineTo(w * (0.1 + d() * 0.4), tall); s.lineTo(-w * (0.3 + d() * 0.3), tall * (0.72 + d() * 0.2)); s.lineTo(-w * 1.05, tall * 0.4);
      const g = new THREE.ExtrudeGeometry(s, { depth: 0.07 + d() * 0.06, bevelEnabled: true, bevelSize: 0.025, bevelThickness: 0.03, bevelSegments: 1 });
      h.add(flat(g), i % 3 ? '#e9fffb' : '#ffffff', { foot: i % 2 ? '#1f8f96' : '#2b6f9c', give: 0.22, lit: 0.42 }, [(d() - 0.3) * 0.34, 0, z], [(d() - 0.5) * 0.5, Math.PI / 2 + (d() - 0.5) * 1.1, -0.16 - d() * 0.3]);
    } return h.done();
  },
  // iron, hung between two teeth of the rock, and what grows there glows
  cave() {
    const h = new Pile(), d = dice(59);
    for (const [i, z] of [A, B].entries()) { const p = [[0.34, 0], [0.27, 0.22], [0.29, 0.34], [0.2, 0.62], [0.21, 0.74], [0.12, 1.12], [0.12, 1.24], [0.045, 1.62], [0.001, 1.74]].map(([a, b]) => new THREE.Vector2(a! * (0.92 + d() * 0.16), b!)); h.add(flat(new THREE.LatheGeometry(p, 8)), '#7fa9c8', { foot: '#1b3650', give: 0 }, [0, 0, z], [0, i, 0]);
      for (let k = 0; k < 7; k++) { const a = d() * 6.3, L = 0.22 + d() * 0.42, c = flat(new THREE.CylinderGeometry(0.03, 0.055, L, 6)); c.translate(0, L / 2, 0); const tip = flat(new THREE.ConeGeometry(0.03, 0.08, 6)); tip.translate(0, L + 0.04, 0); for (const g of [c, tip]) h.add(g, '#c9f6ff', { foot: '#2f86ff', lit: 0.9, give: 0 }, [Math.cos(a) * 0.24, 0, z + Math.sin(a) * 0.24], [Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5]); } }
    for (const [y, sag] of [[1.3, 0.2], [0.78, 0.17]] as const) { const n = 25; for (let i = 0; i < n; i++) { const k = (i + 0.5) / n, slope = (-4 * sag * (1 - 2 * k)) / LONG, g = new THREE.TorusGeometry(0.062, 0.018, 6, 12); g.scale(1.35, 0.8, 1); g.rotateX(i % 2 ? Math.PI / 2 : 0); h.add(g, i % 3 ? '#8794a3' : '#a9b5c1', { foot: '#3b4654' }, [0, y - 4 * sag * k * (1 - k), A + LONG * k], [0, -Math.PI / 2, 0].map((v, q) => (q === 0 ? Math.atan(-slope) : v)) as [number, number, number]); } }
    return h.done();
  },
  // sharpened logs, still burning
  gate() {
    const h = new Pile(), d = dice(73);
    h.add(pole(LONG + 0.3, 0.1, 9, 8), '#4a322b', { foot: '#1a1011', give: 0.6 }, [0, 0.62, A - 0.15], [Math.PI / 2, 0, 0]);
    for (let i = 0; i < 11; i++) {
      const z = A + (LONG * i) / 10, s = i % 2 ? 1 : -1, L = 1.5 + d() * 0.3, tilt = s * (0.62 + d() * 0.12), foot = -Math.sin(tilt) * -0.66, set = (g: THREE.BufferGeometry, c: string, w: Way) => h.add(g, c, w, [foot, 0, z], [0, 0, tilt]);
      set(pole(L, 0.062, 200 + i, 7), '#5a3a30', { foot: '#140c0d', give: 0.6 }); const tip = new THREE.ConeGeometry(0.056, 0.3, 7); tip.translate(0, L + 0.13, 0); set(flat(tip), '#ffd07a', { foot: '#ff4a12', lit: 1.7, give: 0.6 });
      for (let k = 0; k < 3; k++) { const f = 0.16 + d() * 0.24, a = d() * 3; const tongue = sheet(3, 5, (u, v) => [(u - 0.5) * 0.13 * (1 - v) * (1 + v) * Math.cos(a), v * f, (u - 0.5) * 0.13 * (1 - v) * (1 + v) * Math.sin(a)]); const at = L * (0.62 + k * 0.17); h.add(tongue, '#ffe08a', { foot: '#ff5a14', lit: 2, wave: 0.7, give: 0.6 }, [foot - Math.sin(tilt) * at, Math.cos(tilt) * at, z + (k - 1) * 0.04]); }
    }
    for (const z of [A + 0.35, 0, B - 0.35]) h.add(rope([-0.11, 0.5, z], [0.11, 0.76, z], -0.03, 0.022), '#8a6a4a', { give: 0.6 });
    return h.done();
  },
};
export const HAS_END = Object.keys(MAKE);

const made = new Map<string, THREE.BufferGeometry>();
export class PlaceEnd {
  readonly group = new THREE.Group(); private u = { uPush: { value: 0 }, uGlow: { value: 0 }, uT: { value: 0 }, uKick: { value: 0 } }; private v = 0; private lean = 0; private glow = 0;
  constructor(readonly side: 1 | -1, place: string, x: number) {
    let g = made.get(place); if (!g) made.set(place, (g = MAKE[place]!()));
    this.group.position.x = side * x; this.group.scale.x = side;
    const m = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
    m.customProgramCacheKey = () => 'place-end';
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, this.u);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 how; uniform float uPush, uT, uKick; varying vec3 vAt; varying float vLit;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          float along = clamp((position.z - ${A.toFixed(3)}) / ${LONG.toFixed(3)}, 0.0, 1.0), bow = 4.0 * along * (1.0 - along) * smoothstep(0.0, 0.5, position.y);
          transformed.x += uPush * bow * how.x; vAt = position; vLit = how.z;
          float w = uT * 3.1 + position.z * 4.0 - position.y * 3.0 - position.x * 5.0;
          transformed += how.y * vec3(0.045 * sin(w) + uKick * 0.12, 0.03 * sin(w * 1.3 + 1.0), 0.05 * sin(w * 0.8 + 2.0));`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uGlow, uT; varying vec3 vAt; varying float vLit;')
        .replace('#include <opaque_fragment>', `
          // laid on with a brush: long streaks, and the shade in two steps like everybody else's
          float streak = sin(vAt.y * 47.0 + 3.0 * sin(vAt.z * 9.0 + vAt.x * 7.0)) * sin(vAt.z * 31.0 + 2.0 * sin(vAt.y * 11.0));
          outgoingLight *= 0.93 + 0.1 * smoothstep(-0.15, 0.25, streak);
          outgoingLight += diffuseColor.rgb * (0.1 + vLit * (0.62 + 0.12 * sin(uT * 7.0 + vAt.z * 8.0)));
          outgoingLight += (diffuseColor.rgb * 0.8 + vec3(0.004, 0.006, 0.01)) * uGlow * 0.4;
          #include <opaque_fragment>`);
    };
    const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; this.group.add(mesh);
  }
  update(dt: number, near: number, press: boolean, t: number) {
    this.v += (((press ? 0.3 : 0) - this.lean) * 210 - this.v * 11) * dt; this.lean += this.v * dt; this.glow += ((press ? 1 : near * 0.35) - this.glow) * Math.min(1, dt * 12);
    this.u.uPush.value = this.lean; this.u.uGlow.value = this.glow; this.u.uT.value = t; this.u.uKick.value = THREE.MathUtils.clamp(this.v, -2, 2);
  }
}
