// The way out of the training: at both ends of the stage a red arrow keeps running off the picture, with what it means written
// under it. While the left end is out of sight its sign waits, smaller, at the edge of the picture. Walking off that way is all it takes.
import * as THREE from 'three';
import { STAGE_HALF } from '../sim/game';
import { KEPT, canvas } from './brush';

const RED = '#e8261b', INK = '#07101f', SNOW = '#f4fcff', END = STAGE_HALF / 1000 + 1.3, BACK = -0.7, HIGH = 1.62;
const flat = (c: HTMLCanvasElement, w: number, h: number) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, fog: false, toneMapped: false })); m.renderOrder = 4; return m; };
/** One arrow cut out with a knife, pointing right: ink behind, a white edge, red on top. */
function arrow() {
  const [c, x] = canvas(420, 320), p = new Path2D('M36 118 L212 108 L206 40 L386 158 L214 284 L216 210 L30 204 L44 160 Z');
  x.lineJoin = 'round'; x.strokeStyle = INK; x.lineWidth = 50; x.stroke(p); x.strokeStyle = SNOW; x.lineWidth = 24; x.stroke(p); x.fillStyle = RED; x.fill(p); return c;
}
function words(c: HTMLCanvasElement) {
  const x = c.getContext('2d', KEPT)!; x.clearRect(0, 0, 900, 190); x.font = '132px "Anton"'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round';
  x.strokeStyle = INK; x.lineWidth = 30; x.strokeText('SKIP TRAINING', 450, 100, 850); x.fillStyle = SNOW; x.fillText('SKIP TRAINING', 450, 100, 850);
}
class Sign {
  readonly group = new THREE.Group(); private arrows: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>[] = [];
  constructor(readonly side: 1 | -1) {
    const c = arrow(); for (let i = 0; i < 2; i++) { const m = flat(c, 0.92, 0.7); m.rotation.y = side < 0 ? Math.PI : 0; m.material.side = THREE.DoubleSide; this.arrows.push(m); this.group.add(m); }
    const [w] = canvas(900, 190), t = flat(w, 1.75, 0.37); t.position.y = -0.52; void document.fonts.load('132px "Anton"').then(() => { words(w); t.material.map!.needsUpdate = true; }); this.group.add(t); this.group.visible = false;
  }
  /** `near`: how close he is to it, 0..1. It runs faster and grows as he comes. */
  update(t: number, near: number, calm: boolean) {
    // one shoots off as the next one arrives: there is always an arrow to be seen
    this.arrows.forEach((m, i) => { const k = calm ? (i ? 1 : 0.5) : (t * (0.75 + near * 0.35) + i * 0.5) % 1, in_ = Math.min(1, k * 4), out = Math.max(0, (k - 0.72) / 0.28); m.position.x = this.side * (-0.42 * (1 - in_) ** 2 + 0.05 * k + 0.6 * out ** 2); m.position.z = i * 0.01; m.material.opacity = in_ * (1 - out); m.scale.set(1 + 0.25 * out, 1 - 0.2 * out, 1); });
  }
}

export class Exit {
  readonly group = new THREE.Group(); private signs = [new Sign(-1), new Sign(1)]; private t = 0; private calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  constructor() { for (const s of this.signs) this.group.add(s.group); }
  /** `busy`: something else is written on the left just now, so the small sign waits. */
  update(dt: number, on: boolean, busy: boolean, x: number, cam: THREE.PerspectiveCamera) {
    this.t += dt; const away = cam.position.z - BACK, half = away * Math.tan((cam.fov * Math.PI) / 360) * cam.aspect;
    for (const s of this.signs) {
      s.group.visible = on; if (!on) continue;
      const near = Math.max(0, 1 - Math.abs(s.side * END - x) / 3.2), small = Math.min(1, half / 2.4) * 0.82 * (away / 5.7), pin = cam.position.x - half + 0.98 * small, kept = s.side < 0 && pin > -END;
      if (kept && (busy || x > STAGE_HALF / 1000)) { s.group.visible = false; continue; }
      const size = kept ? Math.min(small, 1.15) : 1.2 + near * 0.3;
      s.group.position.set(kept ? pin : s.side * END, HIGH, BACK); s.group.scale.setScalar(s.group.scale.x + (size - s.group.scale.x) * Math.min(1, dt * 9)); s.update(this.t, near, this.calm);
    }
  }
}
