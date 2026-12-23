// The two ends of the stage. A rope with folded paper hangs across the way on two posts: this is as far as anyone goes back. It
// lights up as somebody comes near, bows out when they lean on it, and throws a little dust. In the ring it is the ring's own ropes,
// and every other place has something of its own there (see ends.ts).
import * as THREE from 'three';
import { STAGE_HALF } from '../sim/game';
import { HAS_END, PlaceEnd } from './ends';

/** Where the ropes hang (metres from the middle). */
export const ROPE = STAGE_HALF / 1000 + 0.5;
interface Kind { z: [number, number]; ropes: [number, string, number][]; papers: boolean }
const SHRINE: Kind = { z: [-1.5, 1.25], ropes: [[1.18, '#d8c79a', 0.05], [0.62, '#d8c79a', 0.035]], papers: true };
const RING: Kind = { z: [-2.5, 2.9], ropes: [[0.62, '#e9eef2', 0.035], [1.06, '#d8482f', 0.035], [1.5, '#e9eef2', 0.035]], papers: false };

class End {
  readonly group = new THREE.Group(); private u = { uPush: { value: 0 }, uAt: { value: 0 }, uSag: { value: 0 }, uGlow: { value: 0 } }; private papers: { mesh: THREE.Mesh; z: number }[] = []; private v = 0; private lean = 0; private glow = 0; private paperMat: THREE.MeshBasicMaterial;
  constructor(readonly side: 1 | -1, private kind: Kind) {
    const [a, b] = kind.z, long = b - a; this.group.position.x = side * ROPE; this.u.uSag.value = kind.papers ? 0.1 : 0;
    for (const [y, color, r] of kind.ropes) {
      const g = new THREE.CylinderGeometry(r, r, long, 8, 40); g.rotateX(Math.PI / 2); g.translate(0, y, (a + b) / 2);
      const m = new THREE.MeshLambertMaterial({ color });
      m.onBeforeCompile = (s) => { Object.assign(s.uniforms, this.u); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uPush, uSag; varying float vZ;').replace('#include <begin_vertex>', `#include <begin_vertex>\nfloat k = (position.z - ${a.toFixed(3)}) / ${long.toFixed(3)}, bow = 4.0 * k * (1.0 - k); transformed.x += uPush * bow; transformed.y -= uSag * bow; vZ = position.z;`); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uGlow; varying float vZ;').replace('#include <opaque_fragment>', `${kind.papers ? 'outgoingLight *= 0.72 + 0.28 * step(0.45, fract(vZ * 11.0));' : ''} outgoingLight += vec3(0.75, 0.9, 1.0) * uGlow * 0.6;\n#include <opaque_fragment>`); };
      m.customProgramCacheKey = () => `edge${kind.papers}${a}${b}`; const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; this.group.add(mesh);
    }
    this.paperMat = new THREE.MeshBasicMaterial({ color: '#dfe9ee', side: THREE.DoubleSide });
    if (!kind.papers) return;
    const wood = new THREE.MeshLambertMaterial({ color: '#6a4632' }), cap = new THREE.MeshLambertMaterial({ color: '#b2432e' });
    for (const z of [a, b]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.1, 1.55, 9), wood), c = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.115, 0.16, 9), cap); p.position.set(0, 0.775, z); c.position.set(0, 1.5, z); this.group.add(p, c); }
    // folded paper: four steps down, each a little to the side. Turned to the viewer, or nobody would see it
    const sh = new THREE.Shape(); let x = -0.05, y = 0; sh.moveTo(x, y); for (let i = 0; i < 4; i++) { x += i % 2 ? -0.06 : 0.06; sh.lineTo(x - 0.0, y - 0.02); y -= 0.1; sh.lineTo(x, y); } sh.lineTo(x + 0.1, y); for (let i = 3; i >= 0; i--) { y += 0.1; sh.lineTo(x + 0.1, y); x -= i % 2 ? -0.06 : 0.06; sh.lineTo(x + 0.1, y); }
    for (let i = 0; i < 5; i++) { const z = a + (long * (i + 0.5)) / 5, m = new THREE.Mesh(new THREE.ShapeGeometry(sh), this.paperMat); m.scale.setScalar(1.15); this.group.add(m); this.papers.push({ mesh: m, z }); }
  }
  /** `near` 0..1: how close somebody is. `press`: leaning on it now. */
  update(dt: number, near: number, press: boolean, t: number) {
    const to = press ? 0.3 : 0; this.v += ((to - this.lean) * 210 - this.v * 11) * dt; this.lean += this.v * dt; this.glow += ((press ? 1 : near * 0.35) - this.glow) * Math.min(1, dt * 12);
    this.u.uPush.value = this.lean * this.side; this.u.uGlow.value = this.glow; this.paperMat.color.set('#c6d3da').lerp(WHITE, this.glow); const [a, b] = this.kind.z;
    for (const p of this.papers) { const k = (p.z - a) / (b - a), bow = 4 * k * (1 - k); p.mesh.position.set(this.lean * this.side * bow, 1.16 - 0.1 * bow, p.z); p.mesh.rotation.z = Math.sin(t * 2.1 + p.z * 3) * 0.09 - this.v * this.side * 0.1; p.mesh.rotation.y = 0.35 * this.side; }
  }
}
const WHITE = new THREE.Color('#ffffff');

export class Edges {
  readonly group = new THREE.Group(); private ends: Record<string, (End | PlaceEnd)[]>; private t = 0; private was = [false, false];
  constructor() { const two = (k: Kind) => [new End(-1, k), new End(1, k)]; this.ends = { shrine: two(SHRINE), ring: two(RING) }; for (const p of HAS_END) this.ends[p] = [new PlaceEnd(-1, p, ROPE), new PlaceEnd(1, p, ROPE)]; for (const e of Object.values(this.ends).flat()) this.group.add(e.group); }
  /** Who stands where (metres), and whether they are pressing against an end. Calls back when somebody runs into one. */
  update(dt: number, place: string, fight: boolean, who: { x: number; out: boolean }[], bump: (side: 1 | -1) => void) {
    this.t += dt; const ring = place === 'ring', here = this.ends[place] ? place : 'shrine';
    for (const [name, two] of Object.entries(this.ends)) two.forEach((e, i) => {
      e.group.visible = name === here && (ring || fight); if (!e.group.visible) return;
      const mine = who.filter((w) => Math.sign(w.x) === e.side), near = fight ? Math.max(0, ...mine.map((w) => 1 - (ROPE - Math.abs(w.x)) / 2.2)) : 0, press = fight && mine.some((w) => w.out && Math.abs(w.x) >= STAGE_HALF / 1000 - 0.002);
      if (press && !this.was[i]) bump(e.side); this.was[i] = press; e.update(dt, Math.min(1, near), press, this.t);
    });
  }
}
