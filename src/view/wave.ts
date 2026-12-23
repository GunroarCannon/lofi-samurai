// The water Blub rides: a breaker, drawn after the old woodcuts. A long back climbs behind him, the crest rolls over in front of him
// and hangs there in fingers of foam, and it throws spray the whole time. It is one sheet bent round a profile in the shader, printed in
// three flat blues with an ink line round the foam. A charge pulls it forward and makes it taller; when he jumps it falls flat.
import * as THREE from 'three';

const NOISE = `float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }`;
const DROPS = 64;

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
        uniform float uT, uLift, uLean; varying vec2 vP; varying float vH; varying vec3 vN; varying vec3 vE; varying vec4 vC; varying float vX; ${NOISE}
        // s runs over the wave: up the back (0 to .5), over the crest and round the curl (to .74), down the hollow face to the ground (1)
        vec3 at(vec2 p) {
          // past the edge it falls straight to the ground: the wave is a body of water, not a sheet
          float s = p.x, z = clamp(p.y / 0.8, -1.0, 1.0), fall = smoothstep(0.8, 1.0, abs(p.y)) * (1.0 - smoothstep(0.5, 0.56, s)), side = sqrt(max(0.0, 1.0 - z * z * 0.9)), charge = max(0.0, uLean);
          float swell = 0.07 * sin(z * 4.0 + uT * 1.7) + 0.05 * sin(z * 9.0 - uT * 2.6);
          float H = uLift * (0.86 + 0.32 * charge + swell) * (0.2 + 0.8 * pow(side, 0.55)), r = 0.36 * H * (1.0 + 0.2 * charge), top = 0.5 + 0.3 * charge + 0.16 * side;
          vec2 q; vC = vec4(top + 0.2, H * 0.4, 0.5 + 0.1 * charge, H * 0.42);
          if (s < 0.5) { float k = s / 0.5; q = vec2(mix(-1.55 - 0.6 * charge, top, k), H * (pow(k, 1.7) + 0.2 * sin(k * 3.1416) * k) + 0.06 * uLift * side * sin(k * 13.0 - uT * 5.0 + z * 2.0) * (1.0 - k)); }
          else if (s < 0.74) { float k = (s - 0.5) / 0.24, a = mix(1.5708, -0.95, k); q = vec2(top, H - r) + vec2(cos(a) * r * 1.45, sin(a) * r);
            // the lip hangs down in fingers, long ones and short ones, and they never keep still
            float claw = smoothstep(0.55, 1.0, k) * (noise(vec2(z * 6.5, uT * 1.3)) * 0.7 + noise(vec2(z * 15.0, uT * 2.4)) * 0.5); q += vec2(0.1, -0.24) * claw * H; }
          else { float k = (s - 0.74) / 0.26, claw = noise(vec2(z * 6.5, uT * 1.3)) * 0.7 + noise(vec2(z * 15.0, uT * 2.4)) * 0.5; vec2 a = vec2(top + cos(-0.95) * r * 1.45, H - r + sin(-0.95) * r) + vec2(0.1, -0.24) * claw * H, b = vec2(top - 0.34, H * 0.3), c = vec2(top + 0.62 + 0.2 * charge, 0.0); q = mix(mix(a, b, k), mix(b, c, k), k); }
          return vec3(q.x, max(0.006, q.y * (1.0 - fall)), (z * 0.72 + 0.1 * sign(z) * fall) * (0.8 + 0.2 * smoothstep(0.0, 0.5, s)));
        }
        void main() {
          vP = vec2(position.x + 0.5, position.y * 2.0); vec3 b = at(vP + vec2(0.006, 0.0)), c = at(vP + vec2(0.0, 0.02)), a = at(vP); vX = a.x;
          vH = a.y; vN = normalize(normalMatrix * normalize(cross(c - a, b - a) + vec3(1e-5))); vec4 e = modelViewMatrix * vec4(a, 1.0); vE = e.xyz; gl_Position = projectionMatrix * e;
        }`,
      fragmentShader: /* glsl */ `
        uniform float uT, uLift, uInk; uniform vec3 uColor; varying vec2 vP; varying float vH; varying vec3 vN; varying vec3 vE; varying vec4 vC; varying float vX; ${NOISE}
        void main() {
          float s = vP.x, z = vP.y;
          // torn at the tail and where it runs out on the ground
          float tail = s - 0.03 - 0.13 * noise(vec2(z * 6.0, uT * 0.9)), hem = (1.0 - abs(z)) - 0.05 * noise(vec2(s * 14.0 - uT * 2.0, 3.0));
          if (min(tail, hem) < 0.0 || uLift < 0.05) discard;
          vec3 n = normalize(vN); if (dot(n, vE) > 0.0) n = -n; float light = dot(n, normalize(vec3(0.25, 0.75, 0.5)));
          // seen from the side it is hollow under the crest
          float wall = step(0.8, abs(z)) * step(s, 0.56), bowl = length((vec2(vX, vH) - vC.xy) / vC.zw) - 1.0 + 0.1 * sin(vH * 14.0 + uT * 3.0); bool tube = wall > 0.5 && bowl < 0.0; if (tube && z > 0.0) discard;
          vec3 deep = uColor * vec3(0.07, 0.17, 0.34), mid = uColor * vec3(0.3, 0.55, 0.78), pale = mix(uColor, vec3(0.75, 0.93, 1.0), 0.5);
          // currents: a few broad ribbons that swim up the back, split and close again, never a ruled line
          float warp = noise(vec2(z * 2.2 + 4.0, s * 3.2 - uT * 0.55)) * 2.2 + noise(vec2(z * 5.0, s * 7.0 - uT * 0.9)) * 0.7, run = z * 3.1 + warp, line = abs(fract(run) - 0.5) * 2.0, wide = 0.2 + 0.55 * noise(vec2(floor(run) * 3.7, s * 5.0 - uT * 1.3));
          float back = step(s, 0.52), hollow = step(0.735, s); vec3 c = mix(deep, mid, max(step(line, wide), step(0.62, light) * back)); c = mix(c, pale, max(step(line, wide * 0.38) * step(0.1, s), step(0.86, light) * back * step(0.35, s)) * (1.0 - hollow * 0.6)); c = mix(c, deep, hollow * step(0.55, line));
          // foam: thick along the lip and full of holes, thrown back down the wave in tongues, boiling where it meets the ground
          float cells = noise(vec2(s * 15.0 - uT * 1.9, z * 7.0)) * 0.62 + noise(vec2(s * 34.0 - uT * 3.2, z * 17.0)) * 0.38, tongue = 0.1 + 0.2 * noise(vec2(z * 5.5, uT * 0.8)) + 0.12 * noise(vec2(z * 13.0, uT * 1.4));
          float lip = s > 0.665 ? 1.0 - smoothstep(0.03, 0.11, s - 0.665) : 1.0 - smoothstep(tongue * 0.35, tongue, 0.665 - s), ground = 1.0 - smoothstep(0.0, 0.14, vH), torn = 1.0 - smoothstep(0.0, 0.08, tail * 0.7);
          float f = max(max(lip * 1.12, ground * 0.95), max(torn * 1.05, wall * (1.0 - smoothstep(0.03, 0.2, bowl)) * 1.05)) + (cells - 0.5) * 1.15 - 0.55;
          if (tube) { f = -1.0; c = deep * 0.8; }
          float edge = 0.045 + 0.02 * length(vE) * 0.2;
          c = mix(c, vec3(0.004, 0.02, 0.06), step(-edge, f)); c = mix(c, mix(mix(uColor, vec3(0.75, 0.9, 1.0), 0.55), vec3(0.97, 0.995, 1.0), step(0.4, light * 0.45 + cells * 0.62 + f * 0.1)), step(0.0, f));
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
    const rate = this.lift > 0.3 ? 26 + Math.abs(speed) * 9 + rising * 26 : 0; let due = rate * dt + Math.random(); const charge = Math.max(0, this.lean), H = this.lift * (0.8 + 0.3 * charge), o = this.dummy;
    this.drops.forEach((d, i) => {
      d.age += dt;
      if (d.age > d.life && due >= 1 && dt > 0) { due--; const z = (Math.random() * 2 - 1) * 0.72, side = Math.sqrt(1 - z * z); d.x = 0.75 + 0.3 * charge + Math.random() * 0.35; d.y = H * (0.45 + 0.55 * side) * (0.75 + Math.random() * 0.3); d.z = z * 0.8; d.vx = 0.5 + Math.random() * 1.3 + speed * 0.12; d.vy = 0.9 + Math.random() * 1.9 + charge * 1.2; d.vz = (Math.random() - 0.5) * 1.1; d.size = 0.014 + Math.random() ** 2.5 * 0.062; d.age = 0; d.life = 0.35 + Math.random() * 0.5; }
      d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt; d.vy -= 7.5 * dt; const left = d.age < d.life && d.y > 0 ? Math.min(1, (d.life - d.age) * 5) : 0;
      o.position.set(d.x, d.y, d.z); o.rotation.set(d.age * 5 + i, i, 0); o.scale.set(d.size * left, d.size * left * (1 + Math.abs(d.vy) * 0.25), d.size * left); o.updateMatrix(); this.spray.setMatrixAt(i, o.matrix);
    });
    this.spray.instanceMatrix.needsUpdate = true;
  }
}
