// What stands round somebody who has trained for three hundred years: a flame with no heat in it, drawn in two flat tones behind
// the body, and a ring of air turning on the ground under his feet.
import * as THREE from 'three';

const NOISE = 'float ah(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); } float an(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(ah(i), ah(i + vec2(1, 0)), f.x), mix(ah(i + vec2(0, 1)), ah(i + vec2(1, 1)), f.x), f.y); }';
export class Aura {
  readonly group = new THREE.Group();
  private u: { uT: { value: number }; uLean: { value: number }; uOn: { value: number }; uTone: { value: THREE.Color }; uEdge: { value: THREE.Color }; uTip: { value: number }; uWide: { value: THREE.Vector2 } }; private ring: THREE.Mesh;
  private flame: THREE.Mesh; private at = new THREE.Vector3(); private up = 0; private lastY = 0;
  /** `girth`: half the width of the body at the belt. */
  constructor(tone: string, private height: number, private girth = 0.26) {
    this.u = { uT: { value: Math.random() * 9 }, uLean: { value: 0 }, uOn: { value: 1 }, uTone: { value: new THREE.Color(tone) }, uEdge: { value: new THREE.Color(tone).lerp(new THREE.Color('#fff3cf'), 0.62) }, uTip: { value: 0 }, uWide: { value: new THREE.Vector2(girth * 2 + 1.9, girth) } };
    const flame = new THREE.Mesh(new THREE.PlaneGeometry(girth * 2 + 1.9, height * 1.62), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: this.u, vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: /* glsl */ `varying vec2 vUv; uniform vec2 uWide; uniform float uT, uLean, uOn, uTip; uniform vec3 uTone, uEdge; ${NOISE}
        void main() {
          // it starts at the body and streams away from wherever he is going
          float y = vUv.y, x = (vUv.x - 0.5) * uWide.x + (uLean * y * y + uTip * (y - 0.42)) * 0.95;
          // the air shakes more the higher it is
          x += (an(vec2(y * 4.0 - uT * 2.6, uT * 0.4)) - 0.5) * 0.42 * y;
          // long tongues that climb fast and tear off at the top: the higher, the fewer of them are left
          float side = abs(x) / (uWide.y + 0.36 - 0.12 * y), warp = an(vec2(x * 2.6 - 4.0, y * 1.5 - uT * 1.5)) - 0.5;
          float tall = an(vec2((x + warp * 0.3) * 6.5, y * 1.5 - uT * 2.5)), fine = an(vec2((x + warp * 0.2) * 15.0 + 3.0, y * 3.4 - uT * 4.6)), n = tall * 0.68 + fine * 0.32;
          float d = 1.02 - side * side * 0.95 - y * 1.12 + (n - 0.5) * (0.7 + 1.5 * y); d = d * smoothstep(-0.03, 0.12, y) - 1.15 * smoothstep(0.66, 1.0, y);
          if (d < 0.0) discard;
          // four flat tones, thin at the outside and hot against the body
          float k = step(0.13, d) + step(0.34, d) + step(0.62, d);
          vec3 c = mix(uTone * 0.82, uEdge, k * 0.3); float a = (0.2 + 0.2 * k) * (0.55 + 0.45 * smoothstep(0.0, 0.05, d));
          gl_FragColor = vec4(c, a * uOn);
          #include <colorspace_fragment>
        }` }));
    flame.position.set(0, height * 0.24, -0.3); this.flame = flame; flame.renderOrder = 2; flame.frustumCulled = false;
    this.ring = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 2.1), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: this.u, vertexShader: 'varying vec2 vP; void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `varying vec2 vP; uniform float uT, uOn; uniform vec3 uTone; ${NOISE} void main() { float r = length(vP), a = atan(vP.y, vP.x), s = an(vec2(cos(a + uT * 1.7 + r * 3.0) * 2.4, sin(a + uT * 1.7 + r * 3.0) * 2.4 + r * 3.0)); float k = step(0.56, s) * step(0.42, r) * step(r, 0.98); if (k < 0.5) discard; gl_FragColor = vec4(mix(uTone, vec3(1.0, 0.86, 0.6), step(0.68, s)), 0.62 * uOn);\n#include <colorspace_fragment>\n}` }));
    this.ring.rotation.x = -Math.PI / 2; this.ring.renderOrder = 1; this.ring.frustumCulled = false; this.group.add(flame, this.ring);
  }
  tint(tone: string) { this.u.uTone.value.set(tone); this.u.uEdge.value.set(tone).lerp(new THREE.Color('#fff3cf'), 0.62); }
  /**
   * `lean`: metres a second along the screen. `hips`: where the middle of the body is, in the space this hangs in, and `tip`: how far
   * the body leans on the screen. The flame goes wherever the body goes, up, down and over; the ring stays on the ground.
   */
  update(dt: number, yaw: number, y: number, lean: number, on: number, hips?: THREE.Vector3, tip = 0) {
    if (hips) this.at.copy(hips); else this.at.set(0, this.height * 0.48, 0);
    const high = y + this.at.y, climb = dt > 0 ? (high - this.lastY) / dt : 0; this.lastY = high; if (dt > 0) this.up += (Math.max(-6, Math.min(6, climb)) - this.up) * Math.min(1, dt * 8);
    this.u.uTip.value += (Math.max(-0.7, Math.min(0.7, tip)) - this.u.uTip.value) * Math.min(1, dt * 14);
    // going up it is drawn out under him, coming down it stands taller over him
    this.flame.scale.y = 1 + Math.abs(this.up) * 0.05; this.flame.position.y = this.height * 0.24 - this.up * 0.05 * this.height;
    const u = this.u; u.uT.value += dt; u.uLean.value += (Math.max(-1, Math.min(1, lean * 0.3)) - u.uLean.value) * Math.min(1, dt * 6); u.uOn.value += (on - u.uOn.value) * Math.min(1, dt * 9 || 1);
    this.group.visible = u.uOn.value > 0.03; this.group.rotation.y = -yaw; this.group.position.copy(this.at); this.ring.position.y = 0.02 - y - this.at.y; const s = Math.max(0.3, 1 - y / (this.height * 2)); const w = s * (0.74 + this.girth); this.ring.scale.set(w, w * 0.62, 1);
  }
}
