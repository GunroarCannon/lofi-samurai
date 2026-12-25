// Blast Girl's toys, made here and not loaded: a chubby pink and white rocket with room for one, and a ray gun.
// Both are one mesh with one painted sheet each, so a phone draws them in two calls (the thing and its ink line).
import * as THREE from 'three';
import { twinTone } from './fx';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { toon } from './fighter';

const PINK = '#ff5f93', DEEP = '#e83f78', WHITE = '#fff6ee', CREAM = '#f1ddd6', DARK = '#3a1626', GOLD = '#ffd447', INK = '#2a0718';
const CELLS = [PINK, DEEP, WHITE, CREAM, DARK, GOLD] as const;
type Paint = (typeof CELLS)[number];
/** The bottom of the sheet is a row of plain colours, the rest is the skin of the rocket. */
const SHEET = 1024, ROW = 192, SKIN = SHEET - ROW;

/** Every corner of a part gets the same colour. */
function dye(g: THREE.BufferGeometry, color: Paint) {
  const n = g.attributes.position!.count, uv = new Float32Array(n * 2), u = (CELLS.indexOf(color) + 0.5) / CELLS.length, v = ROW / 2 / SHEET;
  for (let i = 0; i < n; i++) { uv[i * 2] = u; uv[i * 2 + 1] = v; }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return g;
}
const flatten = (l: THREE.BufferGeometry[]) => mergeGeometries(l.map((g) => { const o = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(o.attributes)) if (!['position', 'normal', 'uv'].includes(k)) o.deleteAttribute(k); return o; }))!;

/** "blast", in fat round strokes: no font to wait for, the same on every phone. One unit is the height of the a. */
function word(c: CanvasRenderingContext2D) {
  c.lineWidth = 0.36; c.lineCap = c.lineJoin = 'round'; c.beginPath();
  let x = 0; const line = (...p: number[]) => { c.moveTo(x + p[0]!, p[1]!); for (let i = 2; i < p.length; i += 2) c.lineTo(x + p[i]!, p[i + 1]!); }, bowl = () => { c.moveTo(x + 0.86, 0.5); c.arc(x + 0.45, 0.5, 0.41, 0, Math.PI * 2); };
  line(0.04, -0.62, 0.04, 0.9); bowl(); x += 1.32;
  line(0, -0.62, 0, 0.9); x += 0.46;
  bowl(); line(0.86, 0.1, 0.86, 0.9); x += 1.3;
  c.moveTo(x + 0.7, 0.16); c.bezierCurveTo(x + 0.5, 0.02, x + 0.04, 0.02, x + 0.05, 0.28); c.bezierCurveTo(x + 0.06, 0.54, x + 0.74, 0.42, x + 0.74, 0.7); c.bezierCurveTo(x + 0.74, 0.98, x + 0.2, 0.98, x, 0.82); x += 1.18;
  line(0.24, -0.42, 0.24, 0.72, 0.36, 0.89, 0.52, 0.89); line(0, 0.12, 0.52, 0.12);
  c.stroke(); return x + 0.52;
}

let sheet: THREE.CanvasTexture | null = null;
/** Along the rocket goes up, round it goes sideways. The belly is the seam, the glass sits over the middle. */
function painted() {
  if (sheet) return sheet;
  const el = document.createElement('canvas'); el.width = el.height = SHEET; const c = el.getContext('2d')!;
  const y = (along: number) => SKIN * (1 - along), band = (from: number, to: number, color: string) => { c.fillStyle = color; c.fillRect(0, y(to), SHEET, y(from) - y(to)); };
  band(0, 1, WHITE); band(0, 0.1, PINK); band(0.1, 0.112, DEEP); band(0.688, 1, PINK); band(0.676, 0.69, DEEP); band(0.742, 0.75, DEEP);
  // seams between the plates
  c.strokeStyle = CREAM; c.lineWidth = 5; for (const u of [0.13, 0.37, 0.63, 0.87]) { c.beginPath(); c.moveTo(u * SHEET, y(0.112)); c.lineTo(u * SHEET, y(0.676)); c.stroke(); }
  for (const s of [-1, 1]) {
    c.save(); c.translate((s < 0 ? 0.268 : 0.732) * SHEET, y(0.415)); c.rotate((-s * Math.PI) / 2); const size = 82; c.scale(size, size);
    c.strokeStyle = 'rgba(0,0,0,0)'; const long = word(c); c.translate(-long / 2, -0.02); c.strokeStyle = PINK; word(c); c.restore();
  }
  CELLS.forEach((color, i) => { c.fillStyle = color; c.fillRect((i / CELLS.length) * SHEET, SKIN, SHEET / CELLS.length + 1, ROW); });
  sheet = new THREE.CanvasTexture(el); sheet.colorSpace = THREE.SRGBColorSpace; sheet.anisotropy = 4;
  return sheet;
}

const lined = (g: THREE.BufferGeometry, material: THREE.Material, thick: number) => {
  const o = new THREE.Group(), m = new THREE.Mesh(g, material), ink = new THREE.MeshBasicMaterial({ color: INK, side: THREE.BackSide });
  ink.customProgramCacheKey = () => `toyline${thick}`;
  ink.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\ntransformed += normalize(normal) * ${thick.toFixed(5)};`); };
  const l = new THREE.Mesh(g, ink); m.frustumCulled = l.frustumCulled = false; o.add(m, l); return o;
};

/** The outside of the hull: how thick it is at each point along it. Nose at 1, tail at 0. */
const HULL: [number, number][] = [[0.0, 0.092], [0.03, 0.112], [0.1, 0.13], [0.115, 0.138], [0.22, 0.168], [0.36, 0.19], [0.5, 0.194], [0.6, 0.186], [0.68, 0.17], [0.685, 0.184], [0.7, 0.19], [0.735, 0.183], [0.75, 0.165], [0.82, 0.139], [0.89, 0.101], [0.945, 0.062], [0.98, 0.03], [0.995, 0.011], [1.0, 0.0005]];
/** Where the glass is, over the middle of the hull. */
const SEAT = 0.45, GLASS = 0.178, UPWARD = 0.166;

let hull: THREE.BufferGeometry | null = null;
function rocketShape() {
  if (hull) return hull;
  const parts: THREE.BufferGeometry[] = [], skin = new THREE.LatheGeometry(HULL.map(([y, r]) => new THREE.Vector2(r, y)), 36, Math.PI / 2);
  { const p = skin.attributes.position!, uv = skin.attributes.uv!; for (let i = 0; i < p.count; i++) uv.setXY(i, uv.getX(i), (ROW + Math.min(0.999, p.getY(i)) * SKIN) / SHEET); }
  parts.push(skin);
  const add = (g: THREE.BufferGeometry, color: Paint) => { parts.push(dye(g, color)); return g; };
  add(new THREE.CylinderGeometry(0.078, 0.1, 0.06, 24, 1, true), DARK).translate(0, 0.005, 0); add(new THREE.TorusGeometry(0.098, 0.017, 8, 28), DEEP).rotateX(Math.PI / 2).translate(0, -0.012, 0);
  add(new THREE.CircleGeometry(0.092, 24), DARK).rotateX(Math.PI / 2).translate(0, 0.0, 0);
  // rivets on the nose ring
  for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2; add(new THREE.SphereGeometry(0.0085, 7, 5), WHITE).translate(Math.cos(a) * 0.189, 0.716, Math.sin(a) * 0.189); }
  // the rim of the glass, and a pink ridge behind it
  add(new THREE.TorusGeometry(GLASS * 0.985, 0.017, 8, 36), PINK).rotateY(Math.PI / 2).scale(1, 1.16, 1).translate(-UPWARD, SEAT, 0);
  add(new THREE.CapsuleGeometry(0.05, 0.13, 5, 14), PINK).translate(-0.185, SEAT - 0.27, 0);
  // fins, swept back: one on top, one below, one on each side
  const fin = (tall: number) => { const s = new THREE.Shape(); s.moveTo(0, 0.3); s.quadraticCurveTo(tall * 0.62, 0.2, tall, 0.0); s.quadraticCurveTo(tall * 1.12, -0.09, tall * 0.92, -0.1); s.quadraticCurveTo(tall * 0.45, -0.05, 0, 0.05); s.closePath(); const g = new THREE.ExtrudeGeometry(s, { depth: 0.02, bevelEnabled: true, bevelSize: 0.013, bevelThickness: 0.013, bevelSegments: 3, curveSegments: 9 }); g.translate(0, 0, -0.01); return g; };
  add(fin(0.27), WHITE).translate(0.12, 0, 0).rotateY(Math.PI); add(fin(0.19), WHITE).translate(0.12, 0, 0);
  for (const s of [-1, 1]) {
    add(fin(0.15), WHITE).translate(0.13, 0, 0).rotateY((-s * Math.PI) / 2 + s * 0.5);
    // the engine on each side, with its own ring
    add(new THREE.CapsuleGeometry(0.048, 0.1, 6, 18), PINK).translate(0.095, 0.13, s * 0.15);
    add(new THREE.TorusGeometry(0.051, 0.011, 7, 22), DEEP).rotateX(Math.PI / 2).translate(0.095, 0.172, s * 0.15);
    add(new THREE.CylinderGeometry(0.036, 0.046, 0.045, 18), DARK).translate(0.095, 0.02, s * 0.15);
  }
  hull = flatten(parts); return hull;
}

const paint = () => (toon(new THREE.MeshStandardMaterial({ map: painted() }), new THREE.Color('#ffd9ea')));

function glass() {
  const g = new THREE.SphereGeometry(GLASS, 28, 16, 0, Math.PI * 2, 0, Math.PI / 2); g.rotateZ(Math.PI / 2); g.scale(1.12, 1.16, 1); g.translate(-UPWARD, SEAT, 0);
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false,
    vertexShader: 'varying vec3 vN, vV; void main() { vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = -mv.xyz; gl_Position = projectionMatrix * mv; }',
    // clear in the middle, a hard bright edge, and one drawn streak of light
    fragmentShader: `varying vec3 vN, vV; void main() { vec3 n = normalize(vN); float f = 1.0 - abs(dot(n, normalize(vV))), edge = smoothstep(0.6, 0.72, f), k = dot(n, normalize(vec3(-0.45, 0.62, 0.55))), streak = smoothstep(0.93, 0.945, k) * (1.0 - smoothstep(0.975, 0.985, k));
      gl_FragColor = vec4(mix(vec3(0.75, 0.9, 1.0), vec3(1.0), max(edge, streak)), 0.1 + edge * 0.6 + streak * 0.8);
      #include <colorspace_fragment>
    }` }));
  m.renderOrder = 6; m.frustumCulled = false; return m;
}

/** The rocket with nothing in it, nose along +Y, one metre long. The shape is shared by all of them; the paint is not, because two of them can be in two colours. */
export function rocketModel(line = 0.0075) { const o = lined(rocketShape(), paint(), line); o.add(glass()); return o; }

/** Up out of the hull, and what a pilot has to do to be sitting there: how far along, how far up, and how small. */
const PILOT = { along: SEAT - 0.5 - 0.02, up: -0.165, size: 0.5 };
export interface Ride { x: number; y: number; tilt: number; size: number; k: number }

/** One that flies: the sim says where, this turns it, burns, and carries whoever sits in it. */
export class Rocket {
  readonly group = new THREE.Group(); on = false; private body = rocketModel(); private fire: THREE.Mesh[] = []; private t = 0; private z = new THREE.Vector3(0, 0, 1); private q = new THREE.Quaternion();
  constructor() {
    const cone = new THREE.ConeGeometry(0.085, 1, 16, 1, true); cone.rotateX(Math.PI); cone.translate(0, -0.5, 0);
    for (const [color, r, o] of [['#ff4fa8', 1.25, 0.55], ['#ffb03a', 0.95, 0.9], ['#fffbe8', 0.55, 1]] as const) { const m = new THREE.Mesh(cone, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: o, depthWrite: false, toneMapped: false })); m.userData.r = r; m.renderOrder = 5 + this.fire.length; m.frustumCulled = false; this.fire.push(m); this.body.add(m); }
    this.group.add(this.body); this.group.visible = false;
  }
  /** In the second colours or the first, paint and flame. */
  private dyed = false;
  dye(twin: boolean) { if (twin === this.dyed) return; this.dyed = twin; this.body.traverse((o) => { const t = ((o as THREE.Mesh).material as THREE.Material | undefined)?.userData.twin; if (t) t.value = twin ? 1 : 0; }); (this.fire[0]!.material as THREE.MeshBasicMaterial).color.set(twin ? twinTone('#ff4fa8') : '#ff4fa8'); }
  /** `angle`: 0 is nose up, a quarter turn with `dir` is level flight, half a turn is straight down. */
  put(x: number, y: number, dir: number, angle: number, size: number, dt: number, burn = 1, z = 0.05) {
    this.on = this.group.visible = true; this.t += dt;
    const wag = Math.sin(this.t * 23) * 0.012, turn = -dir * angle + wag;
    // the glass is on its back whichever way it goes, tipped a little to whoever is watching
    this.q.setFromAxisAngle(this.z, turn); this.group.quaternion.copy(this.q); this.body.rotation.y = dir > 0 ? 0.24 : Math.PI - 0.24;
    this.group.position.set(x, y, z); this.group.scale.setScalar(size); this.body.position.y = -0.5;
    this.fire.forEach((m, i) => { const r = m.userData.r as number; m.visible = burn > 0.02; m.scale.set(r, burn * r * (0.34 + 0.07 * Math.sin(this.t * (61 + i * 13)) + 0.04 * Math.sin(this.t * 97)), r); });
  }
  /** Where that puts the pilot, measured from (x, y). */
  static seat(x: number, y: number, dir: number, angle: number, size: number, tall: number, k: number): Ride {
    const pitch = -dir * angle + (dir * Math.PI) / 2, c = Math.cos(pitch), s = Math.sin(pitch), ax = PILOT.along * size * dir, ay = PILOT.up * size;
    return { x: x + ax * c - ay * s, y: y + ax * s + ay * c, tilt: pitch, size: (PILOT.size * size) / tall, k };
  }
  clear() { this.on = this.group.visible = false; }
}

let gun: THREE.BufferGeometry | null = null;
/** How far in front of the fist it ends. */
export const MUZZLE = 0.57;
/** A ray gun for one fist: the grip is at the origin, it points along +Y and its top is +Z. */
export function blasterModel() {
  if (!gun) {
    const parts: THREE.BufferGeometry[] = [], add = (g: THREE.BufferGeometry, color: Paint) => { parts.push(dye(g, color)); return g; }, up = 0.085;
    const lathe = (p: [number, number][], color: Paint) => add(new THREE.LatheGeometry(p.map(([y, r]) => new THREE.Vector2(r, y)), 24), color).translate(0, 0, up);
    lathe([[-0.13, 0.0005], [-0.125, 0.03], [-0.1, 0.055], [-0.03, 0.078], [0.05, 0.084], [0.13, 0.07], [0.18, 0.052]], WHITE);
    lathe([[0.17, 0.05], [0.18, 0.06], [0.24, 0.058], [0.36, 0.05], [0.4, 0.052]], DEEP);
    lathe([[0.39, 0.052], [0.41, 0.074], [0.45, 0.086], [0.485, 0.08], [0.49, 0.062], [0.46, 0.052]], GOLD);
    add(new THREE.CircleGeometry(0.056, 20), DARK).rotateX(-Math.PI / 2).translate(0, 0.468, up);
    for (const y of [0.225, 0.285, 0.345]) add(new THREE.TorusGeometry(0.056, 0.012, 8, 24), WHITE).rotateX(Math.PI / 2).translate(0, y, up);
    add(new THREE.TorusGeometry(0.084, 0.012, 8, 26), DEEP).rotateX(Math.PI / 2).translate(0, 0.045, up);
    // the grip, the guard and the trigger
    add(new THREE.CapsuleGeometry(0.031, 0.12, 5, 14), PINK).scale(1, 1, 1.15).rotateX(Math.PI / 2 + 0.24).translate(0, -0.012, -0.03);
    add(new THREE.TorusGeometry(0.036, 0.008, 7, 18), DEEP).rotateY(Math.PI / 2).translate(0, 0.062, -0.016); add(new THREE.CapsuleGeometry(0.008, 0.026, 3, 8), DARK).rotateX(Math.PI / 2).translate(0, 0.052, -0.014);
    // a fin on top, and a bolt on each side
    const s = new THREE.Shape(); s.moveTo(0.1, 0); s.quadraticCurveTo(0.02, 0.09, -0.12, 0.1); s.quadraticCurveTo(-0.09, 0.05, -0.1, 0); s.closePath();
    add(new THREE.ExtrudeGeometry(s, { depth: 0.012, bevelEnabled: true, bevelSize: 0.007, bevelThickness: 0.007, bevelSegments: 2 }), PINK).translate(0, 0, -0.006).applyMatrix4(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(1, 0, 0))).translate(0, 0, up + 0.066);
    const b = new THREE.Shape(); ([[0.02, 0.05], [-0.045, -0.006], [-0.008, -0.006], [-0.02, -0.05], [0.045, 0.008], [0.008, 0.008]] as const).forEach(([x, y], i) => (i ? b.lineTo(x, y) : b.moveTo(x, y))); b.closePath();
    for (const side of [-1, 1]) add(new THREE.ExtrudeGeometry(b, { depth: 0.012, bevelEnabled: false }), GOLD).translate(0, 0, side > 0 ? 0.077 : -0.089).rotateX(Math.PI / 2).rotateZ(-Math.PI / 2).translate(0, 0.045, up);
    gun = flatten(parts); gun.scale(1.16, 1.16, 1.16);
  }
  // its own paint: it flashes and goes black with the one who holds it
  const m = toon(new THREE.MeshStandardMaterial({ map: painted() }), new THREE.Color('#ffd9ea'));
  return { model: lined(gun, m, 0.007), material: m };
}
