// The water Blub rides: a breaker, drawn after the old woodcuts. A long back climbs behind him, the crest rolls over in front of him
// and hangs there in fingers of foam, and it throws spray the whole time. It is one sheet bent round a profile in the shader, printed in
// three flat blues with an ink line round the foam. A charge pulls it forward and makes it taller; when he jumps it falls flat.
import * as THREE from 'three';

const NOISE = `float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }`;
const DROPS = 46;

export class Wave {
  readonly mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  private lift = 1; private lean = 0; private phase = Math.random() * 9;
  private spray: THREE.InstancedMesh; private drops = Array.from({ length: DROPS }, () => ({ x: 0, y: -9, z: 0, vx: 0, vy: 0, vz: 0, size: 0, age: 9, life: 1 }));
  private foot: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>; private dummy = new THREE.Object3D();
  constructor(color: string) {
    const u = { uT: { value: 0 }, uLift: { value: 1 }, uLean: { value: 0 }, uColor: { value: new THREE.Color(color) }, uInk: { value: 0 } };
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1, 96, 40), new THREE.ShaderMaterial({
      transparent: true, side: THREE.DoubleSide, depthWrite: true, uniforms: u,
      vertexShader: /* glsl */ `
        uniform float uT, uLift, uLean; varying vec2 vP; varying float vH; varying vec3 vN; varying vec3 vE; ${NOISE}
        // s runs over the wave: up the back (0 to .5), over the crest and round the curl (to .74), down the hollow face to the ground (1)
        vec3 at(vec2 p) {
          float s = p.x, z = p.y, side = sqrt(max(0.0, 1.0 - z * z)), charge = max(0.0, uLean);
          float swell = 0.07 * sin(z * 4.0 + uT * 1.7) + 0.05 * sin(z * 9.0 - uT * 2.6);
          float H = uLift * (0.78 + 0.3 * charge + swell) * (0.16 + 0.84 * pow(side, 0.8)), r = 0.36 * H * (1.0 + 0.2 * charge), top = 0.5 + 0.3 * charge + 0.16 * side;
          vec2 q;
          if (s < 0.5) { float k = s / 0.5; q = vec2(mix(-1.75 - 0.5 * charge, top, k), H * pow(k, 1.9) * (1.0 + 0.32 * (1.0 - k)) + 0.05 * uLift * side * sin(k * 15.0 - uT * 5.0) * (1.0 - k)); }
          else if (s < 0.74) { float k = (s - 0.5) / 0.24, a = mix(1.5708, -0.95, k); q = vec2(top, H - r) + vec2(cos(a) * r * 1.45, sin(a) * r);
            // the lip hangs down in fingers, long ones and short ones, and they never keep still
            float claw = smoothstep(0.55, 1.0, k) * (noise(vec2(z * 6.5, uT * 1.3)) * 0.7 + noise(vec2(z * 15.0, uT * 2.4)) * 0.5); q += vec2(0.1, -0.24) * claw * H; }
          else { float k = (s - 0.74) / 0.26, claw = noise(vec2(z * 6.5, uT * 1.3)) * 0.7 + noise(vec2(z * 15.0, uT * 2.4)) * 0.5; vec2 a = vec2(top + cos(-0.95) * r * 1.45, H - r + sin(-0.95) * r) + vec2(0.1, -0.24) * claw * H, b = vec2(top - 0.34, H * 0.3), c = vec2(top + 0.62 + 0.2 * charge, 0.0); q = mix(mix(a, b, k), mix(b, c, k), k); }
          return vec3(q.x, max(0.006, q.y), z * 0.8 * (0.8 + 0.2 * smoothstep(0.0, 0.5, s)));
        }
        void main() {
          vP = vec2(position.x + 0.5, position.y * 2.0); vec3 a = at(vP), b = at(vP + vec2(0.006, 0.0)), c = at(vP + vec2(0.0, 0.02));
          vH = a.y; vN = normalize(normalMatrix * normalize(cross(c - a, b - a) + vec3(1e-5))); vec4 e = modelViewMatrix * vec4(a, 1.0); vE = e.xyz; gl_Position = projectionMatrix * e;
        }`,
      fragmentShader: /* glsl */ `
        uniform float uT, uLift, uInk; uniform vec3 uColor; varying vec2 vP; varying float vH; varying vec3 vN; varying vec3 vE; ${NOISE}
        void main() {
          float s = vP.x, z = vP.y, side = 1.0 - abs(z);
          // torn along both sides and at the tail
          float bite = noise(vec2(s * 9.0 - uT * 1.6, z > 0.0 ? 3.0 : 9.0)) * 0.6 + noise(vec2(s * 23.0 - uT * 3.0, z > 0.0 ? 5.0 : 1.0)) * 0.4, rim = side - 0.02 - bite * 0.17 * smoothstep(0.75, 0.4, s), tail = s - 0.03 - 0.13 * noise(vec2(z * 6.0, uT * 0.9));
          if (min(rim, tail) < 0.0 || uLift < 0.05) discard;
          vec3 n = normalize(vN); if (!gl_FrontFacing) n = -n; float light = dot(n, normalize(vec3(0.25, 0.75, 0.5)));
          vec3 deep = uColor * vec3(0.07, 0.17, 0.34), mid = uColor * vec3(0.3, 0.55, 0.78), pale = mix(uColor, vec3(0.75, 0.93, 1.0), 0.5);
          // lines of current run up the back, over the top and down the hollow
          float warp = noise(vec2(z * 3.0, s * 5.0 - uT * 0.7)) * 1.3, run = z * 9.0 + warp + 0.5 * sin(s * 6.0), line = abs(fract(run) - 0.5) * 2.0, thin = 0.34 + 0.3 * noise(vec2(floor(run) * 3.1, s * 6.0 - uT * 2.0));
          float hollow = step(0.735, s); vec3 c = mix(deep, mid, max(step(0.3, light) * (1.0 - hollow), step(line, thin))); c = mix(c, pale, step(line, thin * 0.42) * step(0.12, s));
          // foam: thick along the lip, breaking into holes on its way down the back, and boiling where the wave meets the ground
          float cells = noise(vec2(s * 26.0 - uT * 2.6, z * 11.0)) * 0.6 + noise(vec2(s * 52.0 - uT * 4.0, z * 24.0)) * 0.4;
          float lip = 1.0 - smoothstep(0.0, 0.17, abs(s - 0.665)), ground = 1.0 - smoothstep(0.0, 0.15, vH), torn = 1.0 - smoothstep(0.0, 0.1, min(rim, tail * 0.7));
          float f = max(max(lip * 1.45, ground * 0.95), torn * 1.05) + (cells - 0.5) * 0.95 - 0.52;
          float edge = 0.045 + 0.02 * length(vE) * 0.2;
          c = mix(c, vec3(0.004, 0.02, 0.06), step(-edge, f)); c = mix(c, mix(vec3(0.62, 0.83, 0.95), vec3(0.97, 0.995, 1.0), step(0.08, light + cells * 0.35)), step(0.0, f));
          c = mix(c, vec3(0.0015, 0.004, 0.012), uInk);
          gl_FragColor = vec4(c, 1.0);
          #include <colorspace_fragment>
        }`,
    }));
    // white water spread flat on the ground round it
    this.foot = new THREE.Mesh(new THREE.PlaneGeometry(5, 2.6), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: u,
      vertexShader: 'varying vec2 vP; void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform float uT, uLift, uLean, uInk; uniform vec3 uColor; varying vec2 vP; ${NOISE} void main() { vec2 q = vec2((vP.x + 0.2) / (2.2 + 0.2 * uLean), vP.y / 1.15); float r = length(q), n = noise(vec2(vP.x * 3.0 + uT * 2.2, vP.y * 4.0)) * 0.6 + noise(vec2(vP.x * 8.0 + uT * 4.0, vP.y * 9.0)) * 0.4, d = 1.0 - r - n * 0.45; if (d < 0.0) discard; float lace = step(0.5, noise(vec2(vP.x * 6.0 + uT * 2.6, vP.y * 8.0))); vec3 c = mix(uColor * vec3(0.3, 0.6, 0.85), vec3(0.95, 0.99, 1.0), max(lace, step(d, 0.07))); gl_FragColor = vec4(mix(c, vec3(0.0015, 0.004, 0.012), uInk), mix(0.55, 0.95, max(lace, step(d, 0.07))) * smoothstep(0.1, 0.5, uLift));\n#include <colorspace_fragment>\n }` }));
    this.foot.rotation.x = -Math.PI / 2; this.foot.position.y = 0.004; this.foot.renderOrder = 0; this.foot.frustumCulled = false;
    // spray: drops cut out of paper, white with a little of his colour
    this.spray = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshBasicMaterial({ color: '#f2fbff' }), DROPS); this.spray.frustumCulled = false;
    const tint = new THREE.Color(color); for (let i = 0; i < DROPS; i++) this.spray.setColorAt(i, new THREE.Color('#ffffff').lerp(tint, i % 3 ? 0 : 0.45));
    this.mesh.add(this.foot, this.spray); this.mesh.frustumCulled = false; this.mesh.renderOrder = 1;
  }
  /** `speed` along the way he faces (m/s), `high` how far off the ground he is (m). */
  update(dt: number, x: number, facing: number, speed: number, high: number, ink: number) {
    const k = 1 - Math.exp(-dt * 7), before = this.lift;
    this.phase += dt * (0.8 + Math.abs(speed) * 0.14);
    this.lift += ((high < 0 ? Math.max(0, 1 + high * 0.8) : Math.max(0, 1 - high * 1.1)) - this.lift) * k; this.lean += (THREE.MathUtils.clamp(speed / 9, -0.3, 1) - this.lean) * k;
    const u = this.mesh.material.uniforms; u.uT!.value = this.phase; u.uLift!.value = this.lift; u.uLean!.value = this.lean; u.uInk!.value = ink;
    this.mesh.position.set(x, 0.01, 0); this.mesh.scale.set(facing, 1, 1);
    this.throwDrops(dt, speed, Math.max(0, this.lift - before) / Math.max(dt, 1e-3)); this.spray.visible = ink < 0.5;
    // he is still under the water: nothing shows until he comes up
    if (high < -1.2) { this.lift = 0; this.mesh.scale.setScalar(1e-4); }
  }
  /** Off the lip, forward and up; more of it the faster he goes and the moment the wave rises again. */
  private throwDrops(dt: number, speed: number, rising: number) {
    const rate = this.lift > 0.3 ? 16 + Math.abs(speed) * 9 + rising * 26 : 0; let due = rate * dt + Math.random(); const charge = Math.max(0, this.lean), H = this.lift * (0.8 + 0.3 * charge), o = this.dummy;
    this.drops.forEach((d, i) => {
      d.age += dt;
      if (d.age > d.life && due >= 1 && dt > 0) { due--; const z = (Math.random() * 2 - 1) * 0.72, side = Math.sqrt(1 - z * z); d.x = 0.75 + 0.3 * charge + Math.random() * 0.35; d.y = H * (0.45 + 0.55 * side) * (0.75 + Math.random() * 0.3); d.z = z * 0.8; d.vx = 0.5 + Math.random() * 1.3 + speed * 0.12; d.vy = 0.9 + Math.random() * 1.9 + charge * 1.2; d.vz = (Math.random() - 0.5) * 1.1; d.size = 0.012 + Math.random() ** 3 * 0.05; d.age = 0; d.life = 0.35 + Math.random() * 0.5; }
      d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt; d.vy -= 7.5 * dt; const left = d.age < d.life && d.y > 0 ? Math.min(1, (d.life - d.age) * 5) : 0;
      o.position.set(d.x, d.y, d.z); o.rotation.set(d.age * 5 + i, i, 0); o.scale.set(d.size * left, d.size * left * (1 + Math.abs(d.vy) * 0.25), d.size * left); o.updateMatrix(); this.spray.setMatrixAt(i, o.matrix);
    });
    this.spray.instanceMatrix.needsUpdate = true;
  }
}
