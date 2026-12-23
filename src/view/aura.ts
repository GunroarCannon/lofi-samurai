// What stands round somebody who has trained for three hundred years: a flame with no heat in it, drawn in two flat tones behind
// the body, and a ring of air turning on the ground under his feet.
import * as THREE from 'three';

const NOISE = 'float ah(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); } float an(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(ah(i), ah(i + vec2(1, 0)), f.x), mix(ah(i + vec2(0, 1)), ah(i + vec2(1, 1)), f.x), f.y); }';
export class Aura {
  readonly group = new THREE.Group();
  private u: { uT: { value: number }; uLean: { value: number }; uOn: { value: number }; uTone: { value: THREE.Color } }; private ring: THREE.Mesh;
  constructor(tone: string, private height: number) {
    this.u = { uT: { value: Math.random() * 9 }, uLean: { value: 0 }, uOn: { value: 1 }, uTone: { value: new THREE.Color(tone) } };
    const flame = new THREE.Mesh(new THREE.PlaneGeometry(2.2, height * 1.62), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: this.u, vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: /* glsl */ `varying vec2 vUv; uniform float uT, uLean, uOn; uniform vec3 uTone; ${NOISE}
        void main() {
          float y = vUv.y, x = (vUv.x - 0.5) * 2.2 + uLean * y * y * 0.75;
          // the air shakes more the higher it is
          x += (an(vec2(y * 5.0 - uT * 2.6, uT * 0.4)) - 0.5) * 0.34 * y;
          // close round the legs, widest at the shoulders, and nothing left of it at the very top
          float wide = 0.56 * smoothstep(-0.03, 0.2, y) * pow(max(0.0, 1.0 - y), 0.55);
          // tongues: long and thin, climbing
          float n = an(vec2(x * 6.5, y * 2.6 - uT * 1.9)) * 0.66 + an(vec2(x * 14.0 + 3.0, y * 5.5 - uT * 3.4)) * 0.34;
          float d = wide - abs(x) - (1.0 - n) * (0.1 + 0.62 * y * y) + 0.05;
          if (d < 0.0) discard;
          float edge = step(d, 0.022 + 0.02 * (1.0 - y)), inner = step(0.13, d);
          vec3 c = mix(uTone, vec3(1.0, 0.8, 0.45), edge); float a = mix(0.42, 0.85, edge); a = mix(a, 0.12, inner);
          gl_FragColor = vec4(c, a * uOn);
          #include <colorspace_fragment>
        }` }));
    flame.position.set(0, height * 0.72, -0.3); flame.renderOrder = 2; flame.frustumCulled = false;
    this.ring = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 2.1), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: this.u, vertexShader: 'varying vec2 vP; void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `varying vec2 vP; uniform float uT, uOn; uniform vec3 uTone; ${NOISE} void main() { float r = length(vP), a = atan(vP.y, vP.x), s = an(vec2(cos(a + uT * 1.7 + r * 3.0) * 2.4, sin(a + uT * 1.7 + r * 3.0) * 2.4 + r * 3.0)); float k = step(0.56, s) * step(0.42, r) * step(r, 0.98); if (k < 0.5) discard; gl_FragColor = vec4(mix(uTone, vec3(1.0, 0.86, 0.6), step(0.68, s)), 0.62 * uOn);\n#include <colorspace_fragment>\n}` }));
    this.ring.rotation.x = -Math.PI / 2; this.ring.renderOrder = 1; this.ring.frustumCulled = false; this.group.add(flame, this.ring);
  }
  /** `lean`: metres a second along the screen. The ring stays on the ground while he goes up. */
  update(dt: number, yaw: number, y: number, lean: number, on: number) {
    const u = this.u; u.uT.value += dt; u.uLean.value += (Math.max(-1, Math.min(1, lean * 0.3)) - u.uLean.value) * Math.min(1, dt * 6); u.uOn.value += (on - u.uOn.value) * Math.min(1, dt * 9 || 1);
    this.group.visible = u.uOn.value > 0.03; this.group.rotation.y = -yaw; this.ring.position.y = 0.02 - y; const s = Math.max(0.3, 1 - y / (this.height * 2)); this.ring.scale.set(s, s * 0.62, 1);
  }
}
