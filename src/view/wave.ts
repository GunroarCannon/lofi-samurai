// The water Blub rides. A body of water, closed all round: it rises out of the ground behind him, rolls forward over its own foot and
// falls. Light goes through it where it is thin, the sky lies on its back, currents run up it, and it tears into foam at the lip and
// where it meets the ground. A charge pulls it forward and makes it taller; when he jumps it falls flat.
import * as THREE from 'three';

/** A phone draws the same water with fewer small ripples. */
const FINE = typeof matchMedia === 'undefined' || !matchMedia('(pointer: coarse)').matches;
const NOISE = /* glsl */ `float h2(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
  ${FINE ? 'float fbm(vec2 p) { return noise(p) * 0.52 + noise(p * 2.03 + 7.1) * 0.27 + noise(p * 4.1 + 3.7) * 0.14 + noise(p * 8.3 + 1.3) * 0.07; }' : 'float fbm(vec2 p) { return noise(p) * 0.6 + noise(p * 2.03 + 7.1) * 0.4; }'}
  // foam is a net: thick threads round holes of every size
  float lace(vec2 p) { vec2 i = floor(p), f = fract(p); float a = 9.0, b = 9.0; for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 g = vec2(float(x), float(y)), o = vec2(h2(i + g), h2(i + g + 17.3)), r = g + o - f; float d = dot(r, r); if (d < a) { b = a; a = d; } else if (d < b) b = d; } return 1.0 - smoothstep(0.02, 0.26, sqrt(b) - sqrt(a)); }`;
const DROPS = 90, PUFFS = 14;

export class Wave {
  readonly mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  private lift = 1; private lean = 0; private phase = Math.random() * 9;
  private spray: THREE.InstancedMesh<THREE.BufferGeometry, THREE.ShaderMaterial>; private drops = Array.from({ length: DROPS }, () => ({ x: 0, y: -9, z: 0, vx: 0, vy: 0, vz: 0, size: 0, age: 9, life: 1 }));
  private puffs: THREE.InstancedMesh<THREE.BufferGeometry, THREE.ShaderMaterial>; private mist = Array.from({ length: PUFFS }, () => ({ x: 0, y: 0, z: 0, vx: 0, size: 0, age: 9, life: 1 }));
  private foot: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>; private dummy = new THREE.Object3D();
  constructor(color: string) {
    const [deep, body, thin] = Wave.tones(color);
    // his blue, but as water has it: dark and green where it is deep, almost glass where it is thin
    const u = { uT: { value: 0 }, uLift: { value: 1 }, uLean: { value: 0 }, uInk: { value: 0 }, uCut: { value: 0 }, uDeep: { value: deep }, uBody: { value: body }, uThin: { value: thin } };
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1, 120, 48), new THREE.ShaderMaterial({
      transparent: true, side: THREE.DoubleSide, depthWrite: true, uniforms: u,
      vertexShader: /* glsl */ `
        uniform float uT, uLift, uLean; varying vec2 vP; varying float vH, vTop; varying vec3 vN, vE, vW; ${NOISE}
        // one slice of it, along the way he goes: up the back (s to .5), over the crest, round the lip (.68), back under it and down to the ground (1)
        vec2 slice(float s, float H, float over) {
          float lip = 0.5 + 0.28 * over; vec2 a, b, c, d; float k;
          if (s < 0.5) { k = s / 0.5; float e = k * k * (3.0 - 2.0 * k); return vec2(mix(-1.5 - 0.6 * over, 0.2 + 0.16 * over, k), H * mix(e, pow(k, 1.9), 0.6)); }
          if (s < 0.68) { k = (s - 0.5) / 0.18; float t = k * 1.75; return vec2(0.2 + 0.16 * over + sin(t) * lip, H * (1.0 - 0.27 * (1.0 - cos(t)))); }
          k = (s - 0.68) / 0.32; a = vec2(0.2 + 0.16 * over + sin(1.75) * lip, H * (1.0 - 0.27 * (1.0 - cos(1.75)))); b = a + vec2(-0.46, -0.02 * H); c = vec2(-0.12 + 0.1 * over, H * 0.05); d = vec2(0.8 + 0.25 * over, 0.0);
          return mix(mix(mix(a, b, k), mix(b, c, k), k), mix(mix(b, c, k), mix(c, d, k), k), k);
        }
        vec3 at(vec2 p) {
          float z = clamp(p.y, -1.0, 1.0), side = sqrt(max(0.0, 1.0 - z * z)), over = max(0.0, uLean), s = p.x;
          // the crest is never level: shoulders rise and sink along it
          float swell = 0.1 * sin(z * 3.1 + uT * 1.5) + 0.07 * sin(z * 6.7 - uT * 2.3);
          float H = uLift * (0.9 + 0.36 * over + swell * side); vec2 q = slice(s, H, over);
          // every slice is a smaller copy of the middle one, so the ends run out to nothing
          float w = pow(side, 0.5); q = vec2(mix(-0.1, q.x, 0.3 + 0.7 * w), q.y * w);
          vec3 v = vec3(q.x, q.y, z * (0.86 - 0.12 * smoothstep(0.0, 0.7, s) + 0.1 * sin(s * 5.0 + uT)));
          // water piles up and runs: lumps that travel up the back and over
          float run = uT * 1.15, lump = fbm(vec2(s * 5.5 - run, z * 2.3 + 0.35 * sin(s * 7.0 - run))) - 0.5, lipK = smoothstep(0.5, 0.68, s) * (1.0 - smoothstep(0.72, 0.9, s));
          v.y += lump * (0.2 + 0.16 * over) * w * uLift * smoothstep(0.0, 0.2, s) * (1.0 - 0.7 * smoothstep(0.7, 1.0, s)); v.x += lump * 0.1 * w;
          // the lip comes down in fingers
          float claw = noise(vec2(z * 5.5, uT * 1.1)) * 0.65 + noise(vec2(z * 12.0 + 4.0, uT * 2.0)) * 0.45; v.xy += vec2(0.13, -0.26) * claw * lipK * H * w;
          v.y = max(0.004, v.y); return v;
        }
        void main() {
          vP = vec2(position.x + 0.5, position.y * 2.0); vec3 a = at(vP), b = at(vP + vec2(0.008, 0.0)), c = at(vP + vec2(0.0, 0.03 * (vP.y > 0.0 ? -1.0 : 1.0))); if (vP.y > 0.0) c = a * 2.0 - c;
          vH = a.y; vTop = a.y / max(0.05, uLift * 0.95); vN = normalize(normalMatrix * (cross(c - a, b - a) + vec3(0.0, 1e-5, 0.0))); vec4 e = modelViewMatrix * vec4(a, 1.0); vE = e.xyz; vW = a; gl_Position = projectionMatrix * e;
        }`,
      fragmentShader: /* glsl */ `
        uniform float uT, uLift, uInk, uCut; uniform vec3 uDeep, uBody, uThin; varying vec2 vP; varying float vH, vTop; varying vec3 vN, vE, vW; ${NOISE}
        float skin(vec2 q) { return fbm(vec2(q.x * 7.0 - uT * 2.1, q.y * 3.2)) + 0.45 * noise(vec2(q.x * 26.0 - uT * 4.4, q.y * 9.0)); }
        void main() {
          if (uLift < 0.05) discard;
          float s = vP.x, z = vP.y, edge = 1.0 - abs(z);
          // small water on the big water: bend the normal by the slope of the ripples
          vec3 V = normalize(-vE), N = normalize(vN); if (dot(N, V) < 0.0) N = -N; float e0 = skin(vec2(s, z)), ex = skin(vec2(s + 0.012, z)) - e0, ez = skin(vec2(s, z + 0.02)) - e0;
          vec3 tx = normalize(dFdx(vE)), ty = normalize(dFdy(vE)); N = normalize(N - (tx * ex + ty * ez) * 2.6);
          vec3 L = normalize(vec3(0.35, 0.8, 0.45)), H = normalize(L + V), up = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz); float nv = max(0.0, dot(N, V)), nl = dot(N, L), fres = 0.03 + 0.97 * pow(1.0 - nv, 4.0);
          // how much water is behind this point: little at the crest and the edges, much at the root
          float thick = clamp(1.05 - vTop * 0.75 - (1.0 - smoothstep(0.0, 0.3, edge)) * 0.35 + (nv - 0.5) * 0.35, 0.0, 1.0), hollow = smoothstep(0.7, 0.8, s) * (1.0 - smoothstep(0.9, 1.0, s));
          vec3 c = mix(uThin, uBody, smoothstep(0.05, 0.5, thick)); c = mix(c, uDeep, smoothstep(0.36, 0.95, thick)); c *= 0.62 + 0.5 * smoothstep(-0.5, 0.9, nl); c = mix(c, uDeep * 0.75, hollow * 0.75);
          // sun through the back of the crest
          c += uThin * 0.5 * smoothstep(0.5, 1.0, vTop) * pow(1.0 - abs(nl), 1.5) * (1.0 - hollow);
          // currents drawn out along the way it runs, soft, light over dark
          float stream = fbm(vec2(s * 3.0 - uT * 0.9, (vW.y * 1.1 + vW.z) * 6.0 + 1.2 * noise(vec2(s * 4.0 - uT * 0.7, z * 2.0)))); c = mix(c, uThin, smoothstep(0.56, 0.8, stream) * 0.5 * (1.0 - hollow)); c = mix(c, uDeep, smoothstep(0.46, 0.22, stream) * 0.35);
          // the sky on it, and the sun
          vec3 R = reflect(-V, N); vec3 sky = mix(vec3(0.32, 0.47, 0.56), vec3(0.86, 0.95, 0.98), smoothstep(-0.1, 0.8, dot(R, up))); c = mix(c, sky, fres * 0.5);
          float glint = pow(max(0.0, dot(N, H)), 140.0) * 1.6 + pow(max(0.0, dot(N, H)), 26.0) * 0.16; c += vec3(1.0, 0.99, 0.94) * glint * (1.0 - hollow);
          // foam: a net that rides on the water, closed at the lip and round the foot, torn to threads down the back
          vec2 fp = vec2(s * 13.0 - uT * 2.0, vW.z * 5.0 + vW.y * 3.4) + 0.5 * vec2(noise(vec2(s * 9.0, z * 4.0 + uT)), noise(vec2(s * 9.0 + 5.0, z * 4.0 - uT)));
          float net = lace(fp) * 0.7 + ${FINE ? 'lace(fp * 2.3 + 3.0) * 0.4' : 'noise(fp * 3.0) * 0.4'}, big = fbm(vec2(s * 6.0 - uT * 1.1, vW.z * 3.0 + vW.y * 1.8 + 2.0));
          float lip = smoothstep(0.5, 0.63, s + 0.1 * (big - 0.5)) * (1.0 - smoothstep(0.7, 0.755, s + 0.05 * (big - 0.5))), trail = smoothstep(0.16, 0.6, s) * (1.0 - smoothstep(0.6, 0.68, s)) * smoothstep(0.44, 0.72, big), foot = 1.0 - smoothstep(0.0, 0.07 + 0.16 * big * big, vH), rim = (1.0 - smoothstep(0.0, 0.05, edge)) * smoothstep(0.3, 0.6, s);
          float cover = max(max(lip * 1.15, trail * 0.62), max(foot * 0.95, rim * 0.6)), f = smoothstep(0.42, 0.78, cover * 0.85 + net * 0.42 * step(0.02, cover) + (big - 0.5) * 0.3);
          float lump = fbm(vec2(s * 22.0 - uT * 2.4, vW.z * 9.0 + vW.y * 7.0)); vec3 white = mix(uThin * 0.75 + 0.08, vec3(0.96, 0.99, 1.0), smoothstep(-0.25, 0.75, nl + (lump - 0.5) * 1.5)); c = mix(c, white, f);
          float a = mix(mix(0.72, 0.95, smoothstep(0.1, 0.8, thick)) + fres * 0.2, 1.0, f); a *= smoothstep(0.0, 0.05, s - 0.02 * net) * smoothstep(0.0, 0.05, vH + f * 0.05 - 0.004);
          if (a < 0.02) discard;
          // printed: black like everything else, and the foam and the currents left out of the block, so the paper shows
          vec3 block = mix(vec3(0.0015, 0.004, 0.012), vec3(0.69, 0.716, 0.687), uCut * max(smoothstep(0.52, 0.6, f), smoothstep(0.6, 0.63, stream) * (1.0 - smoothstep(0.66, 0.7, stream)) * (1.0 - hollow)));
          gl_FragColor = vec4(mix(c, block, uInk), mix(min(1.0, a), 1.0, uInk));
          #include <colorspace_fragment>
        }`,
    }));
    // thin water running out over the ground, with foam on it that turns
    this.foot = new THREE.Mesh(new THREE.PlaneGeometry(5.4, 3), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: u,
      vertexShader: 'varying vec2 vP; void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform float uT, uLift, uLean, uInk; uniform vec3 uBody, uThin; varying vec2 vP; ${NOISE} void main() {
        vec2 q = vec2((vP.x + 0.25) / (2.25 + 0.25 * uLean), vP.y / 1.25); float r = length(q), n = fbm(vec2(vP.x * 2.2 + uT * 1.1, vP.y * 3.0)), d = 1.0 - r - (n - 0.2) * 0.5; if (d < 0.0) discard;
        vec2 p = vec2(vP.x * 4.2 + uT * 1.9, vP.y * 6.0) + n * 1.6; float net = lace(p) * 0.75 + lace(p * 2.2) * 0.35, near = smoothstep(0.75, 0.25, r), f = smoothstep(0.45, 0.85, net * (0.55 + 0.75 * near) + (n - 0.5) * 0.5 + (1.0 - smoothstep(0.0, 0.1, d)) * 0.5);
        vec3 c = mix(mix(uThin, uBody, smoothstep(0.0, 0.5, d)), vec3(0.95, 0.99, 1.0), f); gl_FragColor = vec4(mix(c, vec3(0.0015, 0.004, 0.012), uInk), mix(0.34, 0.9, f) * smoothstep(0.0, 0.07, d) * smoothstep(0.1, 0.5, uLift));\n#include <colorspace_fragment>\n }` }));
    this.foot.rotation.x = -Math.PI / 2; this.foot.position.y = 0.004; this.foot.renderOrder = 0; this.foot.frustumCulled = false;
    // drops: little lenses, drawn as discs that face the viewer, pulled out along the way they fly
    const disc = new THREE.PlaneGeometry(1, 1), face = (fragment: string) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: u, vertexShader: 'varying vec2 vQ; varying float vA; void main() { vQ = uv * 2.0 - 1.0; vA = instanceMatrix[2][2]; mat4 m = instanceMatrix; m[2] = vec4(0.0, 0.0, 1.0, 0.0); gl_Position = projectionMatrix * modelViewMatrix * m * vec4(position, 1.0); }', fragmentShader: `uniform vec3 uBody, uThin; varying vec2 vQ; varying float vA; ${NOISE} void main() { ${fragment}\n#include <colorspace_fragment>\n }` });
    this.spray = new THREE.InstancedMesh(disc, face('float r = length(vQ); if (r > 1.0) discard; float hi = 1.0 - smoothstep(0.0, 0.42, length(vQ - vec2(-0.3, 0.36))); vec3 c = mix(mix(uThin, uBody, smoothstep(0.3, 1.0, r + vQ.y * -0.25)), vec3(1.0), max(hi, smoothstep(0.55, 0.9, vQ.y * -1.0) * 0.6)); gl_FragColor = vec4(c, vA * (1.0 - smoothstep(0.8, 1.0, r)));'), DROPS);
    this.puffs = new THREE.InstancedMesh(disc, face('float r = length(vQ), n = fbm(vQ * 1.7 + vA * 3.0); float a = (1.0 - smoothstep(0.1, 1.0, r + (n - 0.5) * 0.7)) * vA; if (a < 0.01) discard; gl_FragColor = vec4(mix(uThin, vec3(0.97, 0.99, 1.0), 0.75), a);'), PUFFS);
    for (const m of [this.spray, this.puffs]) { m.frustumCulled = false; m.renderOrder = 3; }
    this.mesh.add(this.foot, this.spray, this.puffs); this.mesh.frustumCulled = false; this.mesh.renderOrder = 1;
  }
  private static tones(color: string) {
    const hsl = { h: 0, s: 0, l: 0 }; new THREE.Color(color).getHSL(hsl); const c = (h: number, s: number, l: number) => new THREE.Color().setHSL(hsl.h - h, Math.max(s, hsl.s), l);
    return [c(0.015, 0.8, 0.13), c(0.045, 0.78, 0.33), c(0.08, 0.72, 0.6)] as const;
  }
  tint(color: string) { const u = this.mesh.material.uniforms, [a, b, c] = Wave.tones(color); u.uDeep!.value.copy(a); u.uBody!.value.copy(b); u.uThin!.value.copy(c); }
  /** In a picture of black shapes water is still water: its foam is the paper. */
  set cut(on: boolean) { this.mesh.material.uniforms.uCut!.value = on ? 1 : 0; }
  /** `speed` along the way he faces (m/s), `high` how far off the ground he is (m). */
  update(dt: number, x: number, facing: number, speed: number, high: number, ink: number, z = 0) {
    const k = 1 - Math.exp(-dt * 7), before = this.lift;
    this.phase += dt * (0.8 + Math.abs(speed) * 0.14);
    this.lift += ((high < 0 ? Math.max(0, 1 + high * 0.8) : Math.max(0, 1 - high * 1.1)) - this.lift) * k; this.lean += (THREE.MathUtils.clamp(speed / 9, -0.3, 1) - this.lean) * k;
    const u = this.mesh.material.uniforms; u.uT!.value = this.phase; u.uLift!.value = this.lift; u.uLean!.value = this.lean; u.uInk!.value = ink;
    this.mesh.position.set(x, 0.01, z); this.mesh.rotation.z = 0; this.mesh.scale.set(facing, 1, 1);
    this.throwDrops(dt, speed, Math.max(0, this.lift - before) / Math.max(dt, 1e-3)); this.spray.visible = this.puffs.visible = ink < 0.5;
    // he is still under the water: nothing shows until he comes up
    if (high < -1.2) { this.lift = 0; this.mesh.scale.setScalar(1e-4); }
  }
  /** Off the lip, forward and up; more of it the faster he goes and the moment the wave rises again. Mist hangs where it lands. */
  private throwDrops(dt: number, speed: number, rising: number) {
    const on = this.lift > 0.3, charge = Math.max(0, this.lean), H = this.lift * (0.8 + 0.34 * charge), o = this.dummy; let due = on ? (30 + Math.abs(speed) * 11 + rising * 30) * dt + Math.random() : 0, fog = on ? (5 + Math.abs(speed) * 1.6 + rising * 8) * dt + Math.random() * 0.98 : 0;
    this.drops.forEach((d, i) => {
      d.age += dt;
      if (d.age > d.life && due >= 1 && dt > 0) { due--; const z = (Math.random() * 2 - 1) * 0.8, side = Math.sqrt(1 - z * z), low = Math.random() < 0.35; d.x = low ? 0.7 + 0.3 * charge + Math.random() * 0.3 : 0.45 + 0.35 * charge + Math.random() * 0.25; d.y = low ? 0.04 : H * (0.6 + 0.4 * side) * (0.75 + Math.random() * 0.3); d.z = z * 0.75 + 0.1; d.vx = 0.4 + Math.random() * 1.3 + speed * 0.12; d.vy = (low ? 1.4 : 0.8) + Math.random() * 1.9 + charge * 1.2; d.vz = (Math.random() - 0.5) * 1.1; d.size = 0.016 + Math.random() ** 3 * 0.075; d.age = 0; d.life = 0.35 + Math.random() * 0.5; }
      d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt; d.vy -= 7.5 * dt; const left = d.age < d.life && d.y > 0 ? Math.min(1, (d.life - d.age) * 5) : 0, fast = Math.hypot(d.vx, d.vy);
      o.position.set(d.x, d.y, d.z); o.rotation.set(0, 0, Math.atan2(d.vy, d.vx)); o.scale.set(d.size * left * (1 + fast * 0.22), d.size * left, 0.95 * left); o.updateMatrix(); this.spray.setMatrixAt(i, o.matrix);
    });
    this.mist.forEach((d, i) => {
      d.age += dt; if (d.age > d.life && fog >= 1 && dt > 0) { fog--; d.x = 0.5 + 0.35 * charge + Math.random() * 0.5; d.y = 0.08 + Math.random() * 0.2; d.z = 0.2 + (Math.random() - 0.5) * 0.9; d.vx = 0.25 + Math.random() * 0.5 - speed * 0.1; d.size = 0.3 + Math.random() * 0.4; d.age = 0; d.life = 0.7 + Math.random() * 0.6; }
      d.x += d.vx * dt; d.y += 0.16 * dt; const t = Math.min(1, d.age / d.life), a = Math.sin(Math.PI * Math.sqrt(t)) * 0.42 * this.lift; o.position.set(d.x, d.y, d.z); o.rotation.set(0, 0, i); const size = d.size * (0.6 + t); o.scale.set(size, size, Math.max(1e-4, a)); o.updateMatrix(); this.puffs.setMatrixAt(i, o.matrix);
    });
    this.spray.instanceMatrix.needsUpdate = this.puffs.instanceMatrix.needsUpdate = true;
  }
}
