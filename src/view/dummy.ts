// The training dummy: one solid model on a spring. It has no bones: it rocks when it is hit, spins its arms to swing, and
// falls over like the post it is. It answers to the same calls as a fighter.
import * as THREE from 'three';
import type { GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { Fighter as SimFighter } from '../sim/game';
import { moveOf } from '../sim/game';
import { ROSTER } from '../sim/moves';
import { FighterView, LOOKS, toon } from './fighter';

/** What the game needs from anyone who stands on the stage. */
export type Actor = Pick<FighterView, 'root' | 'char' | 'height' | 'bladeBase' | 'bladeTip' | 'ghosts' | 'depth' | 'preview' | 'look' | 'sync' | 'bend' | 'hitFlash' | 'ink' | 'poster' | 'face' | 'skull' | 'chest' | 'clipNames' | 'turnFace' | 'footfall' | 'seat'>;

export class DummyView implements Actor {
  readonly root = new THREE.Group(); readonly bladeBase = new THREE.Vector3(); readonly bladeTip = new THREE.Vector3();
  readonly char = 'dummy'; readonly look = LOOKS.dummy!; readonly height = ROSTER.dummy!.height / 1000;
  depth = 0; preview: string | null = null; seat: FighterView['seat'] = null;
  private pivot = new THREE.Group(); private materials: THREE.MeshToonMaterial[] = [];
  private tilt = 0; private tiltV = 0; private side = 0; private sideV = 0; private squash = 1; private squashV = 0; private flash = 0; private yaw = 0; private inkV = 0; private posterV = 0; private was = '';
  /** After-images are for the living. */
  ghosts = { group: new THREE.Group(), stamp() {}, clear() {}, warm() {}, update() {} } satisfies Pick<FighterView['ghosts'], 'group' | 'stamp' | 'clear' | 'warm' | 'update'> as unknown as FighterView['ghosts'];

  constructor(gltf: GLTF) {
    const m = gltf.scene.clone(true), rim = new THREE.Color(this.look.rim), solid: THREE.Mesh[] = [];
    this.root.add(this.pivot); this.pivot.add(m);
    m.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(m), k = this.height / (box.max.y - box.min.y);
    m.scale.multiplyScalar(k); m.position.y = -box.min.y * k;
    m.traverse((o) => { if ((o as THREE.Mesh).isMesh) solid.push(o as THREE.Mesh); });
    for (const q of solid) {
      const t = toon(q.material as THREE.Material, rim); q.material = t; this.materials.push(t); q.frustumCulled = false;
      q.geometry.computeBoundingSphere();
      const line = new THREE.Mesh(q.geometry, new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: { uC: { value: new THREE.Color(this.look.outline) } }, vertexShader: `void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position + normal * ${(q.geometry.boundingSphere!.radius * 0.006).toFixed(6)}, 1.0); }`, fragmentShader: 'uniform vec3 uC; void main() { gl_FragColor = vec4(uC, 1.0);\n#include <colorspace_fragment>\n}' }));
      line.frustumCulled = false; q.add(line);
    }
  }
  clipNames(): string[] { return []; }
  footfall() { return false; }

  sync(p: SimFighter, dt: number, frozen: boolean) {
    const m = moveOf(p);
    this.root.position.set(p.x / 1000, p.y / 1000, this.depth);
    this.yaw += ((p.facing === 1 ? Math.PI / 2 - 0.5 : -Math.PI / 2 + 0.5) - this.yaw) * Math.min(1, dt * 14);
    // each new blow gives the post a shove; the spring in its base does the rest
    if (p.state !== this.was && (p.state === 'hit' || p.state === 'airHit' || p.state === 'ko')) { this.tiltV -= p.state === 'hit' ? 6 : 10; this.sideV += (Math.random() - 0.5) * 5; }
    this.was = p.state;
    const down = p.state === 'down' || p.state === 'ko' ? Math.min(1, p.frame / 14) : p.state === 'getup' ? 1 - p.frame / 26 : 0, tumble = p.y > 0 && (p.state === 'airHit' || p.state === 'ko');
    if (!frozen) for (let left = Math.min(dt, 0.05); left > 0; left -= 0.008) {
      const h = Math.min(0.008, left);
      this.tiltV += (-this.tilt * 170 - this.tiltV * 5.5) * h; this.tilt += this.tiltV * h; this.sideV += (-this.side * 150 - this.sideV * 5) * h; this.side += this.sideV * h;
      this.squashV += ((1 - this.squash) * 620 - this.squashV * 26) * h; this.squash += this.squashV * h;
    }
    // it winds back a little, then whips its arms all the way round
    const swing = m ? Math.min(1, p.frame / (m.startup + m.active + m.recovery * 0.4)) : 0, spin = m ? (swing < 0.3 ? -swing * 1.4 : -0.42 + ((swing - 0.3) / 0.7) ** 0.7 * (Math.PI * 2 + 0.42)) : 0;
    const wide = 1 / Math.sqrt(Math.max(0.4, this.squash));
    this.root.scale.set(wide, this.squash, wide); this.root.rotation.y = this.yaw;
    this.pivot.rotation.set(this.tilt * 0.5 - down * 1.48 - (tumble ? Math.min(1.2, p.frame * 0.05) : 0), spin, this.side * 0.4);
    this.pivot.position.y = down * 0.18;
    this.flash = Math.max(0, this.flash - dt * 6);
    for (const q of this.materials) { q.userData.flash.value = this.flash; q.userData.ink.value = this.inkV; q.userData.poster.value = this.posterV; }
    this.root.updateMatrixWorld(true);
    // the arm is what cuts the air
    this.bladeBase.set(0.2, this.height * 0.66, 0).applyMatrix4(this.pivot.matrixWorld); this.bladeTip.set(0.75, this.height * 0.66, 0).applyMatrix4(this.pivot.matrixWorld);
  }
  bend(v: number) { this.squash = v; this.squashV = 0; }
  hitFlash(s = 0.85) { this.flash = s; }
  ink(t: number) { this.inkV = t; }
  poster(v: number) { this.posterV = v; }
  face(out = new THREE.Vector3()) { return out.set(0, this.height * 0.84, 0).applyMatrix4(this.pivot.matrixWorld); }
  skull(out = new THREE.Vector3()) { return this.face(out); }
  turnFace(turn: number) { this.root.rotation.y = turn; this.root.updateMatrixWorld(true); }
  chest(out = new THREE.Vector3()) { return out.set(0, this.height * 0.6, 0).applyMatrix4(this.pivot.matrixWorld); }
}
