// Locks of hair. Every one is a chain of three bones (Hair<lock>_0..2, made by tools/pipeline/fit_fighter.py) whose tips are
// pulled back to where they belong by a spring, and arrive late. Pure view: never touches the sim.
import * as THREE from 'three';

interface Link { bone: THREE.Object3D; rest: THREE.Quaternion; length: number; tip: THREE.Vector3; v: THREE.Vector3 }
const UP = new THREE.Vector3(0, 1, 0);
/** How stiff each link is, how far it may bend away from where it belongs (radians). The first one is the root: it is the skull's. */
const STIFF = [420, 250, 150], BEND = [0.0001, 0.5, 0.8];
const p = new THREE.Vector3(), way = new THREE.Vector3(), aim = new THREE.Vector3(), f = new THREE.Vector3(), out = new THREE.Vector3(), mid = new THREE.Vector3();
const pq = new THREE.Quaternion(), rq = new THREE.Quaternion(), q = new THREE.Quaternion(), hq = new THREE.Quaternion(), s = new THREE.Vector3();

export class Hair {
  private locks: Link[][] = []; private fresh = true; private was = new THREE.Vector3(); private time = Math.random() * 9;

  constructor(bones: Map<string, THREE.Bone>, private head: THREE.Object3D) {
    for (let k = 0; bones.has(`Hair${k}_0`); k++) {
      const chain = [0, 1, 2].map((j) => bones.get(`Hair${k}_${j}`)!);
      this.locks.push(chain.map((bone, j) => ({ bone, rest: bone.quaternion.clone(), length: (chain[j + 1] ?? bone).position.length(), tip: new THREE.Vector3(), v: new THREE.Vector3() })));
    }
  }
  /** After a jump to another place: hang as if it had always been there. */
  settle() { this.fresh = true; }

  /** The head's matrix must be up to date. With dt 0 (a frozen moment) every lock keeps the shape it has. */
  update(dt: number) {
    if (!this.locks.length) return;
    this.head.matrixWorld.decompose(mid, hq, s); const size = s.x;
    if (mid.distanceTo(this.was) > 0.9) this.fresh = true;
    this.was.copy(mid); if (dt <= 0 && !this.fresh) return;
    this.time += dt;
    const n = this.fresh ? 1 : Math.max(1, Math.ceil(dt / 0.009)), h = this.fresh ? 0 : dt / n;
    this.locks.forEach((lock, k) => {
      pq.copy(hq); p.copy(lock[0]!.bone.position).multiplyScalar(size).applyQuaternion(hq).add(mid);
      out.set(p.x - mid.x, 0, p.z - mid.z).normalize();
      lock.forEach((l, j) => {
        const long = l.length * size; rq.copy(pq).multiply(l.rest); aim.copy(UP).applyQuaternion(rq);
        if (this.fresh) { l.tip.copy(p).addScaledVector(aim, long); l.v.set(0, 0, 0); }
        // a breath of wind, a little different for every lock
        const gust = Math.sin(this.time * 1.7 + k * 1.3) * 0.5 + Math.sin(this.time * 2.9 + k * 0.7) * 0.3;
        for (let i = 0; i < n && h > 0; i++) {
          f.copy(p).addScaledVector(aim, long).sub(l.tip).multiplyScalar(STIFF[j]!).addScaledVector(l.v, -13); f.x += gust * 0.9 * j; f.z += gust * 0.5 * j;
          l.v.addScaledVector(f, h); l.tip.addScaledVector(l.v, h);
        }
        way.copy(l.tip).sub(p).normalize();
        // never into the face or the neck
        const into = way.dot(out) - aim.dot(out); if (into < -0.05) way.addScaledVector(out, -0.05 - into).normalize();
        const bent = Math.acos(Math.max(-1, Math.min(1, way.dot(aim)))); if (bent > BEND[j]!) way.lerp(aim, 1 - BEND[j]! / bent).normalize();
        l.tip.copy(p).addScaledVector(way, long);
        q.setFromUnitVectors(aim, way).multiply(rq); l.bone.quaternion.copy(pq.invert().multiply(q)); pq.copy(q); p.copy(l.tip);
      });
    });
    this.fresh = false;
    for (const lock of this.locks) lock[0]!.bone.updateMatrixWorld(true);
  }
}
