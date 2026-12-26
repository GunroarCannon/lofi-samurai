// What comes out of an open hand: a bright ball that flies, and a beam as wide as a door. Three flat tones and a hot core,
// like everything else here; the sim says where they are, this only draws them.
import * as THREE from 'three';

const flat = (color: string, opacity = 1, back = false) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, toneMapped: false, side: back ? THREE.BackSide : THREE.FrontSide });

/** Everything in the colour of whoever fired it: the tint itself, a pale one and a dark one made from it. */
const dyer = (group: THREE.Group, first: string) => { let now = first; return (tint: string) => {
  if (tint === now) return; now = tint; const c = new THREE.Color(tint), own = (m: THREE.MeshBasicMaterial): string => (m.userData.role ??= `#${m.color.getHexString()}` === first ? 'tint' : m.color.r + m.color.g + m.color.b < 0.4 ? 'dark' : m.color.g < 0.8 ? 'pale' : 'white');
  group.traverse((o) => { const m = (o as THREE.Mesh).material as THREE.MeshBasicMaterial | undefined; if (!m) return; const role = own(m); if (role === 'tint') m.color.copy(c); else if (role === 'dark') m.color.copy(c).multiplyScalar(0.06); else if (role === 'pale') m.color.copy(c).lerp(new THREE.Color('#ffffff'), 0.5); });
}; };

/** One ball. Inside out: white core, tint, a thin dark line, and a tail that points where it came from. */
export class Shot {
  readonly group = new THREE.Group(); on = false;
  private tail: THREE.Mesh; private wisp: THREE.Mesh; private shell: THREE.Mesh; private t = 0;
  readonly dye: (tint: string) => void;
  constructor(tint: string) {
    this.dye = dyer(this.group, tint); const ball = new THREE.IcosahedronGeometry(0.5, 3), cone = new THREE.ConeGeometry(0.42, 1, 18, 1, true); cone.translate(0, 0.5, 0); cone.rotateZ(Math.PI / 2);
    const mk = (g: THREE.BufferGeometry, m: THREE.Material, s: number, order: number) => { const o = new THREE.Mesh(g, m); o.scale.setScalar(s); o.renderOrder = order; o.frustumCulled = false; this.group.add(o); return o; };
    this.wisp = mk(cone, flat(tint, 0.4), 1.15, 5); this.tail = mk(cone, flat('#ffd0ea', 0.75), 0.7, 6);
    mk(ball, flat('#3a0820', 1, true), 1.12, 5); this.shell = mk(ball, flat(tint), 1, 6); mk(ball, flat('#fff4fb'), 0.62, 7);
    this.group.visible = false;
  }
  /** `tail`: how much of the tail is out already; it has none while it is still in the barrel. */
  put(x: number, y: number, dir: number, size: number, dt: number, z = 0.12, tail = 1) {
    this.on = this.group.visible = true; this.t += dt; const beat = 1 + 0.1 * Math.sin(this.t * 60);
    this.group.position.set(x, y, z); this.group.scale.set(size * dir, size, size); this.shell.scale.setScalar(beat);
    this.wisp.scale.set(tail * 3.1 + Math.sin(this.t * 47) * 0.4, 1.1, 1.1); this.tail.scale.set(tail * 2.0 + Math.sin(this.t * 61) * 0.3, 0.68, 0.68);
  }
  clear() { this.on = this.group.visible = false; }
}

/** The beam of the big one. */
export class Ray {
  readonly group = new THREE.Group(); private t = 0; private skins: THREE.Mesh[] = []; private rings: THREE.Mesh[] = []; private caps: THREE.Mesh[] = [];
  readonly dye: (tint: string) => void;
  constructor(tint: string) {
    this.dye = dyer(this.group, tint); const tube = new THREE.CylinderGeometry(0.5, 0.5, 1, 22, 1, true); tube.rotateZ(Math.PI / 2); tube.translate(0.5, 0, 0); const ball = new THREE.IcosahedronGeometry(0.5, 4);
    for (const [color, r, back, o] of [['#3a0820', 1.1, true, 1], [tint, 1, false, 0.9], ['#ffa6d6', 0.7, false, 1], ['#ffffff', 0.42, false, 1]] as const) { const m = new THREE.Mesh(tube, flat(color, o, back)); m.userData.r = r; const cap = new THREE.Mesh(ball, m.material); cap.renderOrder = 6 + this.skins.length; cap.frustumCulled = false; this.caps.push(cap); this.group.add(cap); m.renderOrder = 6 + this.skins.length; m.frustumCulled = false; this.skins.push(m); this.group.add(m); }
    for (let i = 0; i < 3; i++) { const g = new THREE.TorusGeometry(0.62, 0.05, 8, 28); g.rotateY(Math.PI / 2); const m = new THREE.Mesh(g, flat(i % 2 ? '#ffffff' : tint, 0.9)); m.renderOrder = 10; m.frustumCulled = false; this.rings.push(m); this.group.add(m); }
    this.group.visible = false;
  }
  /** `k`: how far through it is, 0 to 1. It opens fast and closes to a thread. */
  put(x: number, y: number, dir: number, wide: number, k: number, dt: number, z = 0.1) {
    this.group.visible = true; this.t += dt; const open = Math.min(1, k * 9) * Math.min(1, (1 - k) * 7);
    this.group.position.set(x + dir * 0.42 * wide * open, y, z); this.group.scale.set(dir, 1, 1);
    // a round end where it leaves the barrel
    this.skins.forEach((m, i) => { const r = wide * m.userData.r * open * (1 + 0.07 * Math.sin(this.t * 70 + m.userData.r * 9)); m.scale.set(11 * Math.min(1, k * 14), r, r); this.caps[i]!.scale.set(r * 0.8, r, r); });
    this.rings.forEach((m, i) => { const u = (this.t * 2.2 + i / 3) % 1; m.position.x = u * 6; m.scale.setScalar(wide * open * (0.9 + u)); });
  }
  clear() { this.group.visible = false; }
}
