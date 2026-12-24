// The headband's tails. Nothing is attached: these are the model's own two tails, found on its mesh and bent in the shader.
// Each tail is a short chain of directions. Every link leans a little further into the wind than the one before it and
// takes a little longer to do it, so the bend is always one smooth curve and a change runs down the cloth like a slow wave.
// Pure view: never touches the sim.
import * as THREE from 'three';
import type { Hat } from './hat';

/** Where a stiff tail starts and ends on the model, in metres along the head bone's own axes. */
export interface TailSpec { base: [number, number, number]; tip: [number, number, number]; /** Everything within this distance of the line belongs to the tail. */ radius: number }

const LINKS = 9;
/** Shader side: attribute `aTail` is [how far along, which tail]; -1 means not a tail. */
export const TAIL_PARS = `attribute vec2 aTail; uniform vec3 uTail[${LINKS * 2}]; uniform vec3 uTailBase[2]; uniform vec3 uTailRest[2];`;
export const TAIL_BEND = `
  if (aTail.y > -0.5) {
    int k = int(aTail.y + 0.5); float s = clamp(aTail.x, 0.0, 1.0) * ${(LINKS - 1).toFixed(1)}; int i = int(min(floor(s), ${(LINKS - 2).toFixed(1)})); float f = s - float(i);
    vec3 a = uTail[k * ${LINKS} + i], b = uTail[k * ${LINKS} + i + 1], before = i > 0 ? uTail[k * ${LINKS} + i - 1] : a * 2.0 - b, after = i < ${LINKS - 2} ? uTail[k * ${LINKS} + i + 2] : b * 2.0 - a;
    vec3 at = 0.5 * (2.0 * a + (b - before) * f + (2.0 * before - 5.0 * a + 4.0 * b - after) * f * f + (3.0 * a - before - 3.0 * b + after) * f * f * f);
    vec3 way = normalize(mix(b - before, after - a, f)), rest = normalize(uTailRest[k]);
    // carry the cloth's width round with the bend, so it never pinches
    vec3 side = transformed - (uTailBase[k] + uTailRest[k] * aTail.x), axis = cross(rest, way); float c = dot(rest, way), n = length(axis);
    if (n > 1e-4) { axis /= n; side = side * c + cross(axis, side) * n + axis * dot(axis, side) * (1.0 - c); }
    transformed = at + side;
  }`;

interface Tail { base: THREE.Vector3; rest: THREE.Vector3; length: number; dirs: THREE.Vector3[]; phase: number }
const a1 = new THREE.Vector3(), a2 = new THREE.Vector3(), a3 = new THREE.Vector3(), inv = new THREE.Matrix4();

export class Bandana {
  readonly uniforms = { uTail: { value: Array.from({ length: LINKS * 2 }, () => new THREE.Vector3()) }, uTailBase: { value: [new THREE.Vector3(), new THREE.Vector3()] }, uTailRest: { value: [new THREE.Vector3(), new THREE.Vector3()] } };
  private tails: Tail[]; private time = Math.random() * 20; private fresh = true; private wind = new THREE.Vector3(); private yield = [new Array<number>(LINKS).fill(0), new Array<number>(LINKS).fill(0)];

  /** `long` stretches the model's own tails along themselves, so there is enough cloth to catch the wind. */
  constructor(private head: THREE.Object3D, private mesh: THREE.SkinnedMesh, specs: TailSpec[], private long = 1.9) {
    const k = 1 / head.getWorldScale(new THREE.Vector3()).x;
    this.tails = specs.map((s, i) => { const base = new THREE.Vector3(...s.base).multiplyScalar(k), rest = new THREE.Vector3(...s.tip).multiplyScalar(k).sub(base); return { base, rest, length: rest.length(), dirs: Array.from({ length: LINKS - 1 }, () => new THREE.Vector3(0, -1, 0)), phase: i * 1.7 }; });
    // mark the cloth: every vertex of the head that lies along one of the two lines
    const g = mesh.geometry, n = g.attributes.position!.count, mark = new Float32Array(n * 2), v = new THREE.Vector3(), bone = mesh.skeleton.bones.indexOf(head as THREE.Bone), si = g.attributes.skinIndex!, sw = g.attributes.skinWeight!;
    mesh.updateWorldMatrix(true, false); head.updateWorldMatrix(true, false);
    for (let i = 0; i < n; i++) {
      mark[i * 2 + 1] = -1;
      let w = 0; for (let q = 0; q < 4; q++) if (si.getComponent(i, q) === bone) w += sw.getComponent(i, q);
      if (w < 0.5) continue;
      head.worldToLocal(mesh.localToWorld(mesh.getVertexPosition(i, v)));
      let best = Infinity;
      this.tails.forEach((t, q) => { const along = a1.copy(v).sub(t.base).dot(t.rest) / (t.length * t.length); if (along < 0) return; const off = a2.copy(v).sub(t.base).addScaledVector(t.rest, -along).length() * (1 / k); if (off < specs[q]!.radius && off < best) { best = off; mark[i * 2] = along; mark[i * 2 + 1] = q; } });
    }
    g.setAttribute('aTail', new THREE.BufferAttribute(mark, 2));
  }

  /** `vel` is the fighter's velocity (m/s), `facing` the way they look: the cloth always trails behind the head. */
  /** `hilt` and `point` are the blade in his hand: the cloth gives way to it and always lies behind it. */
  update(dt: number, vel: THREE.Vector3, facing: number, hilt?: THREE.Vector3, point?: THREE.Vector3, hat?: Hat | null) {
    this.time += dt;
    this.head.updateWorldMatrix(true, false); if (hat && !hat.loose) hat.body.updateWorldMatrix(false, false);
    const h = this.head.matrixWorld, t = this.time;
    // the air they feel: a mild wind at their back, and their own speed, both taken up gradually
    a3.set(-facing * (1.0 + 0.25 * Math.sin(t * 0.7)) - THREE.MathUtils.clamp(vel.x, -9, 9) * 0.22, 0.05 - THREE.MathUtils.clamp(vel.y, -9, 9) * 0.16, 0);
    this.wind.lerp(a3, this.fresh ? 1 : 1 - Math.exp(-dt * 3.2));
    inv.copy(this.mesh.matrixWorld).invert();
    this.tails.forEach((tail, q) => {
      const rest = a1.copy(tail.rest).transformDirection(h), scale = a2.setFromMatrixScale(h).x, step = (tail.length * scale * this.long) / (LINKS - 1);
      const base = a2.copy(tail.base).applyMatrix4(h), at = base.clone();
      this.uniforms.uTailBase.value[q]!.copy(base).applyMatrix4(inv);
      this.uniforms.uTailRest.value[q]!.copy(rest).multiplyScalar(tail.length * scale).add(base).applyMatrix4(inv).sub(this.uniforms.uTailBase.value[q]!);
      this.uniforms.uTail.value[q * LINKS]!.copy(this.uniforms.uTailBase.value[q]!);
      tail.dirs.forEach((d, i) => {
        const u = (i + 1) / (LINKS - 1), give = 0.92 * u * u * (3 - 2 * u);
        // a slow swell that travels from the knot to the end, wider toward the end
        const swell = Math.sin(t * 1.9 - u * 2.6 + tail.phase);
        a3.copy(this.wind); a3.y += -0.5 + swell * 0.34 * u; a3.z += 0.16 + Math.cos(t * 1.4 - u * 2.1 + tail.phase) * 0.22 * u; a3.normalize();
        a3.multiplyScalar(give).addScaledVector(rest, 1 - give).normalize();
        d.lerp(a3, this.fresh ? 1 : 1 - Math.exp(-dt * (13 - 8.5 * u))).normalize();
        at.addScaledVector(d, step); hat?.under(at, 0.07);
        a3.copy(at);
        if (hilt && point) {
          // how near the blade passes in the picture, and how far behind it the cloth has to be
          const bx = point.x - hilt.x, by = point.y - hilt.y, f = THREE.MathUtils.clamp(((at.x - hilt.x) * bx + (at.y - hilt.y) * by) / Math.max(1e-4, bx * bx + by * by), -0.35, 1);
          const near = 1 - THREE.MathUtils.smoothstep(Math.hypot(at.x - hilt.x - bx * f, at.y - hilt.y - by * f), 0.05, 0.3), behind = hilt.z + (point.z - hilt.z) * f - 0.13;
          const want = Math.max(0, at.z - behind) * near * THREE.MathUtils.smoothstep(u, 0.05, 0.5); this.yield[q]![i] = THREE.MathUtils.lerp(this.yield[q]![i]!, want, this.fresh ? 1 : 1 - Math.exp(-dt * 14)); a3.z -= this.yield[q]![i]!;
        }
        this.uniforms.uTail.value[q * LINKS + i + 1]!.copy(a3).applyMatrix4(inv);
      });
    });
    this.fresh = false;
  }
  /** After a jump to another place: hang as if it had always been there. */
  settle() { this.fresh = true; }
}
