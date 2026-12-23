// What stands behind the menus: a cold mountain morning in a few close blues, painted with the same brush as everything else.
// Tone on tone, so words and figures always read in front of it.
import * as THREE from 'three';
import { P, canvas, dice, paint } from './brush';

const W = 1920, H = 1080;

function picture() {
  const [c, x] = canvas(W, H), r = dice(41);
  const sky = x.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#3fa9e6'); sky.addColorStop(0.55, '#63c3f5'); sky.addColorStop(1, '#8ad4f9');
  x.fillStyle = sky; x.fillRect(0, 0, W, H);
  // wide dry strokes of weather, each its own length and weight
  for (let i = 0; i < 9; i++) { const y = 60 + i * 74 + (r() - 0.5) * 70, from = -200 + r() * 700, len = 700 + r() * 1300, d = (r() - 0.6) * 90; x.globalAlpha = 0.16 + r() * 0.2; paint(x, [[from, y], [from + len * 0.4, y + d * 0.3], [from + len, y + d]], { width: 34 + r() ** 2 * 120, color: r() > 0.4 ? '#a8e0fb' : '#2f97d8', seed: 200 + i, dry: 0.8 }); }
  x.globalAlpha = 1;
  // the sun behind the hero, laid down with a few passes of a wide brush
  x.save(); x.beginPath();
  for (let i = 0; i <= 70; i++) { const a = (i / 70) * Math.PI * 2, k = 330 + 12 * Math.sin(a * 3 + 1) + 7 * Math.sin(a * 7.3) + (r() - 0.5) * 6; x.lineTo(1290 + Math.cos(a) * k, 400 + Math.sin(a) * k); }
  x.clip();
  for (let i = 0; i < 6; i++) { const y = 110 + i * 116, d = i % 2 ? 1 : -1; paint(x, [[1290 - d * 420, y + 26], [1290, y - 10], [1290 + d * 420, y + 8]], { width: 150 + r() * 40, color: '#a5dffb', seed: 60 + i, dry: 0.3 }); }
  x.restore();
  // ranges, nearer ones darker, every ridge different
  const range = (base: number, high: number, color: string, seed: number) => {
    const q = dice(seed), pts: P[] = [[-40, base]]; let px = -40;
    while (px < W + 80) { px += 60 + q() ** 1.5 * 260; pts.push([px, base - high * (0.2 + q() * 0.8)]); px += 50 + q() * 190; pts.push([px, base - high * q() * 0.35]); }
    x.fillStyle = color; x.beginPath(); x.moveTo(-40, H + 20);
    pts.forEach((p, i) => { const b = pts[Math.max(0, i - 1)]!; x.quadraticCurveTo((b[0] + p[0]) / 2 + (q() - 0.5) * 50, (b[1] + p[1]) / 2 - q() * 26, p[0], p[1]); });
    x.lineTo(W + 80, H + 20); x.fill();
    for (const p of pts) if (q() > 0.45) { x.globalAlpha = 0.35; paint(x, [[p[0], p[1] + 4], [p[0] + 24, p[1] + 50], [p[0] + 74 + q() * 60, p[1] + 110 + q() * 60]], { width: 16 + q() * 26, color: '#c4ebfd', seed: 300 + Math.round(p[0]), dry: 0.85 }); x.globalAlpha = 1; }
  };
  range(820, 330, '#55b5ea', 5);
  // the gate, far off on the left
  const gate = (gx: number, gy: number, s: number, color: string) => { const st = (pts: P[], w: number, seed: number) => paint(x, pts.map(([a, b]) => [gx + a * s, gy + b * s] as P), { width: w * s, color, seed, dry: 0.12, press: (t) => 0.86 + 0.14 * Math.sin(t * 8) }); st([[-70, 0], [-62, -110], [-56, -214]], 20, 1); st([[70, 0], [63, -110], [56, -214]], 20, 2); st([[-122, -226], [-60, -212], [0, -208], [60, -212], [126, -230]], 22, 3); st([[-84, -168], [0, -166], [86, -169]], 13, 4); };
  gate(560, 860, 1.25, '#3b9cd6');
  range(960, 250, '#3493cf', 11);
  range(1080, 190, '#1f76b4', 23);
  for (let i = 0; i < 6; i++) { const y = 800 + i * 50, g = x.createLinearGradient(0, y - 50, 0, y + 50); g.addColorStop(0, 'rgba(190,232,252,0)'); g.addColorStop(0.5, `rgba(190,232,252,${0.12 + r() * 0.14})`); g.addColorStop(1, 'rgba(190,232,252,0)'); x.fillStyle = g; x.fillRect(0, y - 50, W, 100); }
  return c;
}

export class Backdrop {
  readonly mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  constructor() {
    const t = new THREE.CanvasTexture(picture()); t.colorSpace = THREE.SRGBColorSpace;
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: t, toneMapped: false, fog: false, depthWrite: false }));
    this.mesh.renderOrder = -20; this.mesh.frustumCulled = false; this.mesh.visible = false;
  }
  /** `dull`: the colours of a lost fight. */
  show(on: boolean, dull = false) { this.mesh.visible = on; this.mesh.material.color.set(dull ? '#9aa9bd' : '#ffffff'); }
  /** Fill the frame whatever its shape, a little larger than needed so a shaking camera never shows an edge. */
  follow(cam: THREE.PerspectiveCamera) {
    if (!this.mesh.visible) return;
    const d = 9, h = 2 * d * Math.tan((cam.fov * Math.PI) / 360) * 1.08, w = h * cam.aspect, k = Math.max(w / W, h / H);
    this.mesh.quaternion.copy(cam.quaternion); this.mesh.position.set(0, 0, -d).applyQuaternion(cam.quaternion).add(cam.position); this.mesh.scale.set(W * k, H * k, 1);
  }
}
