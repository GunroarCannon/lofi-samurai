// The water Blub rides: one wave that rolls in place under him, curls ahead of him when he charges and sinks away when he
// jumps. A grid bent in the shader, drawn in flat bands like the rest of the game, with a torn edge of foam.
import * as THREE from 'three';

export class Wave {
  readonly mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  private lift = 1; private lean = 0; private phase = Math.random() * 9;
  constructor(color: string) {
    const g = new THREE.PlaneGeometry(1, 1, 56, 26);
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      transparent: true, side: THREE.DoubleSide, depthWrite: true,
      uniforms: { uT: { value: 0 }, uLift: { value: 1 }, uLean: { value: 0 }, uColor: { value: new THREE.Color(color) }, uInk: { value: 0 } },
      vertexShader: /* glsl */ `
        uniform float uT, uLift, uLean; varying vec2 vUv; varying float vH; varying vec3 vN;
        // x runs along the way he faces, from the tail of the wave to its crest; z across it
        vec3 at(vec2 p) {
          float x = p.x, z = p.y * 2.0, across = pow(max(0.0, 1.0 - z * z), 0.6);
          float hump = exp(-pow((x - 0.08) * 2.5, 2.0)) * 0.52 + exp(-pow((x + 0.33) * 4.2, 2.0)) * 0.16;
          float roll = 0.05 * sin(x * 11.0 - uT * 5.2) + 0.03 * sin(x * 19.0 - uT * 8.0 + z * 3.0) + 0.025 * sin(z * 7.0 + uT * 3.1);
          float h = (hump + roll) * across * uLift;
          // the crest leans over in front, more so in a charge
          float curl = smoothstep(0.2, 0.52, h) * (0.16 + uLean * 0.42);
          return vec3(x * 3.3 + curl * across, max(0.012, h), z * 0.92 * (0.55 + 0.45 * across));
        }
        void main() {
          vUv = uv; vec2 p = position.xy; vec3 a = at(p), b = at(p + vec2(0.012, 0.0)), c = at(p + vec2(0.0, 0.012));
          vH = a.y; vN = normalize(normalMatrix * normalize(cross(c - a, b - a)));
          gl_Position = projectionMatrix * modelViewMatrix * vec4(a, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform float uT, uLift, uInk; uniform vec3 uColor; varying vec2 vUv; varying float vH; varying vec3 vN;
        float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
        void main() {
          // seen from above it is a leaf: thin at the tail, full under him, round in front, and the sea has bitten pieces out of it
          vec2 q = vUv * 2.0 - 1.0; float wide = sqrt(max(0.0, 1.0 - q.x * q.x)) * mix(0.5, 1.0, smoothstep(-0.9, 0.15, q.x)), edge = (wide - abs(q.y)) * 0.5;
          float flow = noise(vec2(vUv.x * 13.0 - uT * 2.6, vUv.y * 6.0)) * 0.6 + noise(vec2(vUv.x * 29.0 - uT * 4.4, vUv.y * 13.0)) * 0.4;
          float bite = noise(vec2(vUv.x * 7.0 - uT * 1.9, q.y > 0.0 ? 3.0 : 9.0)) * 0.62 + noise(vec2(vUv.x * 17.0 - uT * 3.6, q.y > 0.0 ? 5.0 : 1.0)) * 0.38;
          float gone = smoothstep(0.0, 0.03, edge - 0.03 - bite * 0.2 - flow * 0.05);
          if (gone * uLift < 0.05) discard;
          float light = abs(vN.y) * 0.6 + abs(vN.z) * 0.5;
          vec3 deep = uColor * vec3(0.12, 0.3, 0.42), mid = uColor * vec3(0.5, 0.78, 0.9), pale = mix(uColor, vec3(1.0), 0.45);
          vec3 c = mix(deep, mid, smoothstep(0.42, 0.46, light + flow * 0.22)); c = mix(c, pale, smoothstep(0.78, 0.82, light + flow * 0.2));
          float foam = max(smoothstep(0.36, 0.42, vH + (flow - 0.5) * 0.34), smoothstep(0.1, 0.05, edge - 0.03 - bite * 0.2 + (flow - 0.5) * 0.08));
          foam = max(foam, smoothstep(0.76, 0.79, noise(vec2(vUv.x * 21.0 - uT * 3.4, vUv.y * 5.0))));
          c = mix(c, vec3(0.95, 0.99, 1.0), foam); c = mix(c, vec3(0.0015, 0.004, 0.012), uInk);
          gl_FragColor = vec4(c, gone * 0.96);
          #include <colorspace_fragment>
        }`,
    }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 1;
  }
  /** `speed` along the way he faces (m/s), `high` how far off the ground he is (m). */
  update(dt: number, x: number, facing: number, speed: number, high: number, ink: number) {
    const k = 1 - Math.exp(-dt * 7);
    this.phase += dt * (0.8 + Math.abs(speed) * 0.14);
    this.lift += ((high < 0 ? Math.max(0, 1 + high * 0.8) : Math.max(0, 1 - high * 1.1)) - this.lift) * k; this.lean += (THREE.MathUtils.clamp(speed / 9, -0.3, 1) - this.lean) * k;
    const u = this.mesh.material.uniforms; u.uT!.value = this.phase; u.uLift!.value = this.lift; u.uLean!.value = this.lean; u.uInk!.value = ink;
    this.mesh.position.set(x, 0.01, 0); this.mesh.scale.set(facing, 1, 1);
    // he is still under the water: nothing shows until he comes up
    if (high < -1.2) { this.lift = 0; this.mesh.scale.setScalar(1e-4); }
  }
}
