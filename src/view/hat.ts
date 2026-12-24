// A straw hat that sits on the head until something hits hard enough: then it sails off, flutters down and lies where it fell.
// A helmet does the same, but it is heavy: it flies in an arc, bounces, rolls, and ends up on its rim.
import * as THREE from 'three';

const UP = new THREE.Vector3(0, 1, 0), FAR = new THREE.Vector3(0, 0, 1);

export class Hat {
  /** The middle of the brim is the origin; everything is in metres. */
  readonly body = new THREE.Group();
  /** Off the head: in the air or on the floor. */
  loose = false;
  private lying = false; private bounced = false; private age = 0;
  private v = new THREE.Vector3(); private spin = 0; private tumble = 0; private lean = new THREE.Vector3();
  private seat = new THREE.Vector3(); private set = new THREE.Quaternion(); private size = 1;
  private half = 0; private hops = 0;
  /** How far the brim reaches from its middle, and how high the crown stands over it, in metres. */
  private wide = 0; private tall = 0;
  private q = new THREE.Quaternion(); private u = new THREE.Vector3();
  /** When it touches the floor. */
  onLand: (x: number, z: number) => void = () => {};

  /** `at`: the middle of the brim in the world while the model stands in its rest pose, facing +Z. `back` tips the front up. */
  constructor(model: THREE.Object3D, width: number, private head: THREE.Object3D, at: THREE.Vector3, back: number, outline: string, readonly hard = false) {
    const box = new THREE.Box3().setFromObject(model);
    model.scale.multiplyScalar(width / (box.max.x - box.min.x));
    this.wide = width / 2; this.tall = ((box.max.y - box.min.y) * width) / (box.max.x - box.min.x);
    this.body.add(model);
    // a helmet turns round its own middle, not round its rim
    if (hard) { this.half = ((box.max.y - box.min.y) * width) / (box.max.x - box.min.x) / 2; model.position.y -= this.half; }
    const solid: THREE.Mesh[] = [];
    model.traverse((o) => { if ((o as THREE.Mesh).isMesh) solid.push(o as THREE.Mesh); });
    for (const m of solid) {
      m.frustumCulled = false; m.geometry.computeBoundingSphere();
      const ink = new THREE.MeshBasicMaterial({ color: outline, side: THREE.BackSide }), thick = (m.geometry.boundingSphere!.radius * 0.014).toFixed(5);
      ink.customProgramCacheKey = () => `hatline${thick}`;
      ink.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\ntransformed += normalize(normal) * ${thick};`); };
      const line = new THREE.Mesh(m.geometry, ink); line.frustumCulled = false; m.add(line);
    }
    this.seat.copy(head.worldToLocal(at.clone().add(new THREE.Vector3(0, this.half, 0))));
    this.set.copy(head.getWorldQuaternion(new THREE.Quaternion()).invert()).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -back));
    this.size = 1 / head.getWorldScale(new THREE.Vector3()).x;
    this.wear();
  }

  wear() { this.loose = this.lying = this.bounced = false; this.hops = 0; this.head.add(this.body); this.body.position.copy(this.seat); this.body.quaternion.copy(this.set); this.body.scale.setScalar(this.size); }

  /** Cloth cannot go through straw: pushes a point in the world down until it is inside the crown or below the brim, `thick` away from it. */
  under(p: THREE.Vector3, thick: number) {
    if (this.loose) return;
    const e = this.body.matrixWorld.elements, l = Math.hypot(e[4]!, e[5]!, e[6]!) || 1, ux = e[4]! / l, uy = e[5]! / l, uz = e[6]! / l, dx = p.x - e[12]!, dy = p.y - e[13]!, dz = p.z - e[14]!;
    const high = dx * ux + dy * uy + dz * uz, far = Math.hypot(dx - ux * high, dy - uy * high, dz - uz * high), over = high - (this.tall * Math.max(0, 1 - far / this.wide) - thick);
    if (over > 0) { p.x -= ux * over; p.y -= uy * over; p.z -= uz * over; }
  }

  /** Off it goes, along `dir`, into `stage`. */
  knock(stage: THREE.Object3D, dir: number, power = 1) {
    if (this.loose) return false;
    stage.attach(this.body); this.body.scale.setScalar(1);
    this.loose = true; this.age = 0;
    this.v.set(dir * (1.5 + Math.random() * 1.1) * power, 4.3 + Math.random() * 0.9, -0.9 - Math.random() * 0.4);
    this.spin = dir * (13 + Math.random() * 5); this.tumble = -dir * (5 + Math.random() * 4);
    if (this.hard) { this.v.set(dir * (2.1 + Math.random() * 0.9) * power, 4.6 + Math.random() * 0.8, 0.25 + Math.random() * 0.5); this.spin = dir * (3 + Math.random() * 4); this.tumble = -dir * (9 + Math.random() * 5); }
    this.lean.set((Math.random() - 0.5) * 0.24, 1, 0.1 + Math.random() * 0.1).normalize();
    return true;
  }

  private roll(dt: number) {
    const b = this.body, low = this.lying ? this.half : this.half * 1.15;
    if (this.lying) {
      // rocks to a stop on its rim
      this.u.copy(UP).applyQuaternion(b.quaternion); this.lean.lerp(UP, 1 - Math.exp(-dt * 5));
      b.quaternion.premultiply(this.q.setFromUnitVectors(this.u, this.lean.normalize()).slerp(new THREE.Quaternion(), Math.exp(-dt * 11)));
      this.v.x *= Math.exp(-dt * 4); b.position.x += this.v.x * dt; b.position.y += (low - b.position.y) * Math.min(1, dt * 12); return;
    }
    this.v.y -= 15 * dt; b.position.addScaledVector(this.v, dt);
    b.quaternion.premultiply(this.q.setFromAxisAngle(FAR, this.tumble * dt)).multiply(this.q.setFromAxisAngle(UP, this.spin * dt));
    if (b.position.y > low || this.v.y > 0) return;
    b.position.y = low; this.hops++; this.onLand(b.position.x, b.position.z);
    this.v.y *= -0.46; this.v.x *= 0.68; this.v.z *= 0.5; this.spin *= 0.6; this.tumble = -this.v.x * 3.4;
    if (this.hops > 3 || this.v.y < 0.7) { this.lying = true; this.lean.set(this.v.x > 0 ? 0.5 : -0.5, 1, 0.25).normalize(); }
  }

  update(dt: number) {
    if (!this.loose || dt <= 0) return;
    if (this.hard) { this.roll(dt); return; }
    const b = this.body, falling = this.v.y < 0;
    this.age += dt;
    // toward level: a wide brim rides the air flat, and lies flat on the floor
    const level = this.lying ? 9 : falling ? 2.6 : 0;
    if (level) {
      this.u.copy(UP).applyQuaternion(b.quaternion);
      b.quaternion.premultiply(this.q.setFromUnitVectors(this.u, this.lying ? this.lean : UP).slerp(new THREE.Quaternion(), Math.exp(-dt * level)));
    }
    this.spin *= Math.exp(-dt * (this.lying ? 7 : 0.5)); this.tumble *= Math.exp(-dt * (falling ? 3.5 : 0.8));
    b.quaternion.multiply(this.q.setFromAxisAngle(UP, this.spin * dt)).premultiply(this.q.setFromAxisAngle(FAR, this.lying ? 0 : this.tumble * dt));
    if (this.lying) { this.v.x *= Math.exp(-dt * 6); b.position.x += this.v.x * dt; return; }
    // up like anything thrown, down like a leaf
    this.v.y -= 10 * dt; if (this.v.y < -1.7) this.v.y += (-1.7 - this.v.y) * Math.min(1, dt * 7);
    this.v.x *= Math.exp(-dt * 0.8); this.v.z *= Math.exp(-dt * 1.4);
    b.position.addScaledVector(this.v, dt);
    if (falling) b.position.x += Math.cos(this.age * 5.2) * 0.55 * dt;
    if (b.position.y > 0.03 || !falling) return;
    b.position.y = 0.03; this.onLand(b.position.x, b.position.z);
    if (this.bounced) this.lying = true; else { this.bounced = true; this.v.y = 1.15; this.spin *= 0.6; }
  }
}
