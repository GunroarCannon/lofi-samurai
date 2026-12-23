// Everything that happens on the stage when steel meets something: brushed slashes, ink impacts, ice that grows out of the
// ground, giant spirit blades, lightning, frozen after-images, and words that stand behind the fighters.
// All pooled: nothing is built during a fight.
import * as THREE from 'three';
import { KEPT } from './brush';
import type { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

const NOISE = /* glsl */ `
  float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
  float fbm(vec2 p) { return noise(p) * 0.5 + noise(p * 2.1 + 7.0) * 0.28 + noise(p * 4.3 + 3.0) * 0.22; }`;

export const outBack = (t: number, s = 1.9) => { const k = Math.min(1, Math.max(0, t)) - 1; return 1 + (s + 1) * k ** 3 + s * k ** 2; };
const outExpo = (t: number) => (t >= 1 ? 1 : 1 - 2 ** (-10 * Math.max(0, t)));
const inCubic = (t: number) => Math.min(1, Math.max(0, t)) ** 3;

// ---------------------------------------------------------------- the blade's stroke
const SAMPLES = 14, SMOOTH = 7, POINTS = (SAMPLES - 1) * SMOOTH + 1;
function spline(out: THREE.Vector3, p: THREE.Vector3[], last: number, at: number) {
  const i = Math.min(last - 1, Math.floor(at)), t = at - i;
  const a = p[Math.max(0, i - 1)]!, b = p[i]!, c = p[i + 1]!, d = p[Math.min(last, i + 2)]!;
  const f = (w: number, x: number, y: number, z: number) => 0.5 * (2 * x + (y - w) * t + (2 * w - 5 * x + 4 * y - z) * t * t + (3 * x - w - 3 * y + z) * t ** 3);
  return out.set(f(a.x, b.x, c.x, d.x), f(a.y, b.y, c.y, d.y), f(a.z, b.z, c.z, d.z));
}
const edgeA = new THREE.Vector3(), edgeB = new THREE.Vector3();

/** A ribbon between the blade's base and tip, laid like one stroke of a wet brush: dark belly, coloured body, white edge. */
export class SlashTrail {
  readonly mesh: THREE.Mesh;
  private base = Array.from({ length: SAMPLES }, () => new THREE.Vector3());
  private tip = Array.from({ length: SAMPLES }, () => new THREE.Vector3());
  private count = 0; private life = 0;
  private geo = new THREE.BufferGeometry();
  private mat: THREE.ShaderMaterial;
  /** How far past the real blade the stroke reaches: specials swing far bigger than the steel. */
  reach = 0.2;

  constructor(color: string) {
    this.geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(POINTS * 6), 3));
    this.geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(POINTS * 4), 2));
    const idx: number[] = [];
    for (let i = 0; i < POINTS - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    this.geo.setIndex(idx);
    this.mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide,
      uniforms: { uColor: { value: new THREE.Color(color) }, uLife: { value: 0 }, uSeed: { value: 0 } },
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `varying vec2 vUv; uniform vec3 uColor; uniform float uLife, uSeed; ${NOISE}
        void main() {
          float age = vUv.x, v = vUv.y;
          // the inner edge climbs toward the tip as the stroke ages, and hairs run dry one by one
          float hair = noise(vec2(v * 17.0 + uSeed, age * 1.6)), fine = noise(vec2(v * 61.0 + uSeed, age * 2.5));
          float inner = pow(age, 0.8) * 0.92 + (1.0 - uLife) * 0.7;
          float body = smoothstep(inner - 0.05, inner + 0.16, v + (hair - 0.5) * 0.22);
          float dry = smoothstep(0.0, 0.2, 1.02 - age * 0.9 - (1.0 - uLife) - fine * 0.4 * age);
          float a = body * dry;
          float white = smoothstep(0.72 + age * 0.2, 0.86 + age * 0.12, v + (hair - 0.5) * 0.12), belly = smoothstep(0.24, 0.0, v - inner);
          vec3 c = mix(uColor, vec3(0.01, 0.04, 0.14), belly * 0.85);
          c = mix(c, vec3(1.0), white);
          gl_FragColor = vec4(c, a * mix(0.86, 1.0, white));
          #include <colorspace_fragment>
        }`,
    });
    this.mesh = new THREE.Mesh(this.geo, this.mat);
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 8; this.mesh.visible = false;
  }

  /** Take the stroke off the stage at once. */
  wipe() { this.life = 0; this.count = 0; this.mesh.visible = false; }
  tint(color: string) { (this.mat.uniforms.uColor!.value as THREE.Color).set(color); }

  /** Record the blade while `live`; afterwards the stroke dries out. */
  update(dt: number, base: THREE.Vector3, tip: THREE.Vector3, live: boolean) {
    if (live) {
      if (this.life < 1) { this.count = 0; this.mat.uniforms.uSeed!.value = Math.random() * 100; }
      this.life = 1;
      for (let i = SAMPLES - 1; i > 0; i--) { this.base[i]!.copy(this.base[i - 1]!); this.tip[i]!.copy(this.tip[i - 1]!); }
      this.base[0]!.copy(base); this.tip[0]!.copy(tip).lerp(base, -this.reach);
      this.count = Math.min(SAMPLES, this.count + 1);
    } else this.life = Math.max(0, this.life - dt * 4.5);
    this.mat.uniforms.uLife!.value = this.life;
    this.mesh.visible = this.life > 0 && this.count > 2;
    if (!this.mesh.visible) return;
    const pos = this.geo.attributes.position as THREE.BufferAttribute, uv = this.geo.attributes.uv as THREE.BufferAttribute, last = this.count - 1;
    for (let i = 0; i < POINTS; i++) {
      const u = i / (POINTS - 1);
      spline(edgeA, this.base, last, u * last); spline(edgeB, this.tip, last, u * last);
      pos.setXYZ(i * 2, edgeA.x, edgeA.y, edgeA.z); pos.setXYZ(i * 2 + 1, edgeB.x, edgeB.y, edgeB.z);
      uv.setXY(i * 2, u, 0); uv.setXY(i * 2 + 1, u, 1);
    }
    pos.needsUpdate = true; uv.needsUpdate = true;
  }
}

// ---------------------------------------------------------------- flat ink shapes that face the camera
type Shape = 'splash' | 'ring' | 'slash' | 'puff' | 'crescent';
const SHAPE: Record<Shape, number> = { splash: 0, ring: 1, slash: 2, puff: 3, crescent: 4 };
const inkMaterial = () => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide,
  uniforms: { uShape: { value: 0 }, uAge: { value: 0 }, uSeed: { value: 0 }, uColor: { value: new THREE.Color('#fff') } },
  vertexShader: 'varying vec2 vUv; void main() { vUv = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `varying vec2 vUv; uniform float uShape, uAge, uSeed; uniform vec3 uColor; ${NOISE}
    float h1(float n) { return fract(sin(n * 78.233 + uSeed) * 43758.5453); }
    // three layers from one distance: ink outside, colour, white heart
    vec4 layers(float d) { float a = smoothstep(0.0, 0.03, d); vec3 c = mix(vec3(0.008, 0.02, 0.07), uColor, smoothstep(0.05, 0.075, d)); c = mix(c, vec3(1.0), smoothstep(0.13, 0.17, d)); return vec4(c, a); }
    void main() {
      vec2 p = vUv; float r = length(p), a = atan(p.y, p.x), t = uAge; vec4 o = vec4(0.0);
      if (uShape < 0.5) {
        // a burst of strokes: most short, a few that shoot far out, all of different weight; they leave from the middle outwards
        float d = -1.0, hole = smoothstep(0.35, 1.0, t) * 0.8;
        for (int k = 0; k < 15; k++) {
          float f = float(k), one = h1(f), two = h1(f + 31.0), ang = f * 2.39996 + one * 1.1, len = (0.24 + 0.74 * pow(two, 2.6)) * min(1.0, 0.5 + t * 5.0);
          vec2 q = vec2(cos(ang) * p.x + sin(ang) * p.y, -sin(ang) * p.x + cos(ang) * p.y);
          q.y += (one - 0.5) * 0.25 * q.x * q.x;
          float s = q.x / len, w = (0.035 + 0.13 * one * one) * (1.0 - t * 0.8);
          float shape = w * sqrt(max(0.0, s)) * (1.0 - s) * 2.4 - abs(q.y);
          d = max(d, (s > 0.0 && s < 1.0) ? shape - hole * w * step(s, hole * 1.1) * 4.0 : -1.0);
        }
        d = max(d, (0.17 * (1.0 - t * 1.7) - r) * 0.9);
        o = layers(d * 2.6);
      } else if (uShape < 1.5) {
        // a ring dragged round once by a dry brush
        float rad = 0.25 + 0.66 * (1.0 - pow(1.0 - t, 3.0)), n = fbm(vec2(a * 1.6 + uSeed, uSeed)) , w = (0.05 + 0.1 * n) * (1.0 - t) * (0.45 + 0.6 * abs(sin(a * 0.5 + uSeed)));
        float d = abs(w) - abs(r - rad - (n - 0.5) * 0.06);
        d -= step(0.62 - t * 0.35, noise(vec2(a * 5.0 + uSeed, r * 34.0))) * 0.09 * t;
        o = layers(d * 2.6);
      } else if (uShape < 2.5) {
        // one line, thin as a hair at both ends, swollen where it met something
        float grow = min(1.0, t * 7.0), w = 0.17 * pow(max(0.0, 1.0 - pow(abs(p.x) / grow, 1.6)), 1.5) * (1.0 - smoothstep(0.3, 1.0, t)) * (0.8 + 0.5 * noise(vec2(p.x * 4.0 + uSeed, 0.0)));
        o = layers((w - abs(p.y + 0.06 * sin(p.x * 2.2 + uSeed) * p.x)) * 1.9);
      } else if (uShape < 3.5) {
        // snow kicked up: lumps that swell, then break apart from inside
        float d = -1.0;
        for (int k = 0; k < 8; k++) { float f = float(k), one = h1(f), two = h1(f + 11.0); vec2 c = vec2((one - 0.5) * 1.5, -0.55 + two * 0.7 * t) * (0.4 + 0.6 * t); float rad = (0.12 + 0.2 * two) * (0.5 + t) * (1.0 - t * 0.35); d = max(d, rad - length(p - c)); }
        d -= smoothstep(0.25, 1.0, t) * fbm(p * 5.0 + uSeed) * 0.55;
        o = vec4(mix(uColor, vec3(1.0), smoothstep(0.03, 0.08, d)), smoothstep(0.0, 0.03, d) * 0.92);
      } else {
        // a flying crescent of cold
        float d1 = length(p) - 0.9, d2 = length(p + vec2(0.34 - 0.1 * t, 0.0)) - 0.86, d = min(-d1, d2) + (noise(vec2(a * 6.0, r * 9.0 - t * 14.0)) - 0.5) * 0.1;
        o = layers((d - t * t * 0.22) * 1.4);
      }
      if (o.a < 0.01) discard;
      gl_FragColor = o;
      #include <colorspace_fragment>
    }`,
});
interface Ink { mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>; age: number; life: number; delay: number; vx: number; angle: number; sx: number; sy: number; flat: boolean }

// ---------------------------------------------------------------- see-through things: spirit blades and after-images
function spectral(color: string, skinned: boolean): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.FrontSide,
    uniforms: { uColor: { value: new THREE.Color(color) }, uFade: { value: 1 }, uTime: { value: 0 }, uSolid: { value: 0.34 } },
    vertexShader: skinned
      ? `#include <common>\n#include <skinning_pars_vertex>\nvarying vec3 vN, vV, vP;
        void main() {
          #include <beginnormal_vertex>
          #include <skinbase_vertex>
          #include <skinnormal_vertex>
          #include <defaultnormal_vertex>
          #include <begin_vertex>
          #include <skinning_vertex>
          #include <project_vertex>
          vN = normalize(transformedNormal); vV = -mvPosition.xyz; vP = (modelMatrix * vec4(transformed, 1.0)).xyz;
        }`
      : 'varying vec3 vN, vV, vP; void main() { vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = -mv.xyz; vP = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * mv; }',
    fragmentShader: `varying vec3 vN, vV, vP; uniform vec3 uColor; uniform float uFade, uTime, uSolid; ${NOISE}
      void main() {
        float f = 1.0 - abs(dot(normalize(vN), normalize(vV)));
        float n = fbm(vP.xy * 3.1 + vec2(0.0, -uTime * 1.3));
        float gone = smoothstep(uFade - 0.12, uFade + 0.06, n * 0.92 + 0.04);
        float edge = smoothstep(0.5, 0.74, f), lip = smoothstep(uFade - 0.3, uFade, n) * step(uFade, 0.98);
        vec3 c = mix(uColor * (0.5 + 0.6 * n), vec3(0.94, 1.0, 1.0), max(edge, lip * 0.8));
        gl_FragColor = vec4(c, (uSolid + (1.0 - uSolid) * max(edge, lip)) * (1.0 - gone) * min(1.0, uFade * 3.0));
        #include <colorspace_fragment>
      }`,
  });
}

/** Where a spirit weapon is during its life (0..1): place, angle in the fight's plane, size. */
export interface Flight { /** Colour of the spirit. */ tint?: string; from: [number, number, number]; to: [number, number, number]; spin: [number, number]; size: number; life: number; delay?: number; /** Part of the life spent travelling; then it stands where it struck. */ hit?: number }
interface Spirit { o: THREE.Group; mat: THREE.ShaderMaterial | null; age: number; f: Flight | null; landed: boolean; onLand?: () => void }

interface Ghost { meshes: { mesh: THREE.SkinnedMesh; from: THREE.SkinnedMesh }[]; mat: THREE.ShaderMaterial; age: number; life: number }
/** Frozen copies of a fighter's pose: the same mesh with its bones stopped. */
export class Ghosts {
  readonly group = new THREE.Group();
  private pool: Ghost[] = [];
  private next = 0;
  constructor(sources: THREE.SkinnedMesh[], color: string, n = 6) {
    for (let i = 0; i < n; i++) {
      const mat = spectral(color, true);
      mat.uniforms.uSolid!.value = 0.42;
      const meshes = sources.map((from) => {
        const mesh = new THREE.SkinnedMesh(from.geometry, mat);
        const sk = new THREE.Skeleton(from.skeleton.bones, from.skeleton.boneInverses);
        sk.computeBoneTexture();
        sk.update = () => {};
        mesh.bind(sk, from.bindMatrix.clone());
        mesh.frustumCulled = false; mesh.renderOrder = 4; mesh.visible = false;
        this.group.add(mesh);
        return { mesh, from };
      });
      this.pool.push({ meshes, mat, age: 1, life: 1 });
    }
  }
  stamp(life = 0.3) {
    const g = this.pool[this.next = (this.next + 1) % this.pool.length]!;
    g.age = 0; g.life = life;
    for (const { mesh, from } of g.meshes) {
      const a = mesh.skeleton, b = from.skeleton;
      b.update();
      for (let i = 0; i < b.bones.length * 16; i++) a.boneMatrices![i] = b.boneMatrices![i]!;
      a.boneTexture!.needsUpdate = true;
      mesh.visible = true;
    }
  }
  /** Show them all once while loading, so their shader is ready. */
  warm(on: boolean) { for (const g of this.pool) for (const m of g.meshes) m.mesh.visible = on; }
  update(dt: number) {
    for (const g of this.pool) {
      if (g.age >= g.life) continue;
      g.age += dt;
      g.mat.uniforms.uFade!.value = Math.max(0, 0.9 * (1 - g.age / g.life));
      if (g.age >= g.life) for (const m of g.meshes) m.mesh.visible = false;
    }
  }
}

// ---------------------------------------------------------------- lightning
const BOLT = 16;
class Bolt {
  readonly mesh: THREE.Mesh;
  private pos = new Float32Array(BOLT * 6); private uv = new Float32Array(BOLT * 4);
  private mat: THREE.ShaderMaterial;
  private age = 1; private life = 1; private a = new THREE.Vector3(); private b = new THREE.Vector3(); private w = 0.1; private redraw = 0;
  constructor() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(this.uv, 2));
    const idx: number[] = [];
    for (let i = 0; i < BOLT - 1; i++) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
    g.setIndex(idx);
    this.mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uColor: { value: new THREE.Color('#6fd0ff') }, uA: { value: 1 }, uDark: { value: 0 } },
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'varying vec2 vUv; uniform vec3 uColor; uniform float uA, uDark; void main() { float d = 1.0 - abs(vUv.y * 2.0 - 1.0); float core = smoothstep(0.72, 0.86, d), glow = pow(d, 3.0) * 0.55; vec3 c = mix(mix(uColor, vec3(1.0), core), vec3(0.004, 0.01, 0.03), uDark); gl_FragColor = vec4(c, max(core, glow * (1.0 - uDark)) * uA);\n#include <colorspace_fragment>\n}',
    });
    this.mesh = new THREE.Mesh(g, this.mat);
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 9; this.mesh.visible = false;
  }
  get busy() { return this.age < this.life; }
  strike(a: THREE.Vector3, b: THREE.Vector3, w: number, life: number, color: string, dark = false) { this.mat.uniforms.uDark!.value = dark ? 1 : 0; this.a.copy(a); this.b.copy(b); this.w = w; this.life = life; this.age = 0; this.redraw = 0; (this.mat.uniforms.uColor!.value as THREE.Color).set(color); this.mesh.visible = true; }
  update(dt: number) {
    if (this.age >= this.life) return;
    this.age += dt; this.redraw -= dt;
    const t = this.age / this.life;
    this.mesh.visible = t < 1;
    this.mat.uniforms.uA!.value = t < 0.35 ? 1 : 1 - (t - 0.35) / 0.65;
    if (this.redraw > 0) return;
    this.redraw = 0.05;
    const dx = this.b.x - this.a.x, dy = this.b.y - this.a.y, len = Math.hypot(dx, dy) || 1, nx = -dy / len, ny = dx / len;
    let drift = 0;
    for (let i = 0; i < BOLT; i++) {
      const u = i / (BOLT - 1);
      drift = drift * 0.55 + (Math.random() - 0.5) * len * (Math.random() < 0.3 ? 0.17 : 0.06);
      const off = drift * Math.sin(u * Math.PI) ** 0.5, w = this.w * 1.5 * (0.45 + 0.7 * Math.random()) * (1 - u * 0.75) * (1 - t * 0.5);
      const x = this.a.x + dx * u + nx * off, y = this.a.y + dy * u + ny * off, z = this.a.z + (this.b.z - this.a.z) * u;
      this.pos.set([x + nx * w, y + ny * w, z, x - nx * w, y - ny * w, z], i * 6); this.uv.set([u, 0, u, 1], i * 4);
    }
    this.mesh.geometry.attributes.position!.needsUpdate = true; this.mesh.geometry.attributes.uv!.needsUpdate = true;
  }
}


/** What a super does to the world: the shrine sinks into darkness and something moves in it. */
class Void {
  readonly mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  private want = 0; private v = 0; private left = 0;
  constructor() {
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(60, 30), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { uA: { value: 0 }, uT: { value: 0 }, uTint: { value: new THREE.Color('#2f9dff') } },
      vertexShader: 'varying vec2 vP; void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `varying vec2 vP; uniform float uA, uT; uniform vec3 uTint; ${NOISE}
        void main() {
          vec2 p = vP * 0.32; float r = length(vP * vec2(0.16, 0.24)), a = atan(vP.y, vP.x);
          float smoke = fbm(p + vec2(uT * 0.5, -uT * 0.9) + fbm(p * 1.7 - uT * 0.4) * 1.6);
          float rays = pow(max(0.0, fbm(vec2(a * 2.6 + uT * 0.12, r * 0.6 - uT * 1.1))), 3.0) * 2.4;
          vec3 c = vec3(0.004, 0.008, 0.022) + uTint * smoothstep(0.42, 0.95, smoke) * 0.42 * (1.2 - 0.5 * r) + uTint * rays * smoothstep(1.9, 0.2, r);
          gl_FragColor = vec4(max(c, 0.0), uA * 0.96);
          #include <colorspace_fragment>
        }`,
    }));
    this.mesh.position.set(0, 3, -2.3); this.mesh.renderOrder = 2; this.mesh.visible = false;
  }
  fall(seconds: number, tint: string) { this.left = Math.max(this.left, seconds); this.want = 1; (this.mesh.material.uniforms.uTint!.value as THREE.Color).set(tint); }
  lift() { this.left = 0; }
  update(dt: number, x: number) {
    this.left -= dt; if (this.left <= 0) this.want = 0;
    this.v += (this.want - this.v) * (1 - Math.exp(-dt * (this.want ? 16 : 5)));
    this.mesh.visible = this.v > 0.01; this.mesh.position.x = x;
    this.mesh.material.uniforms.uA!.value = this.v; this.mesh.material.uniforms.uT!.value += dt;
  }
}


/** Fire or water standing up out of the ground: one torn tongue each, three flat tones, never two alike. */
export class Column {
  readonly mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  age = 9; delay = 0; life = 1; private w = 1; private h = 1;
  constructor() {
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uT: { value: 0 }, uA: { value: 0 }, uFire: { value: 1 }, uSeed: { value: 0 } },
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `varying vec2 vUv; uniform float uT, uA, uFire, uSeed; ${NOISE}
        void main() {
          // the card is larger than the water on every side, so nothing ever reaches its edge
          float y = vUv.y * 1.2, up = uT * mix(3.4, 2.3, uFire), across = (vUv.x - 0.5) * 1.6;
          float sway = (noise(vec2(y * 2.4 - up * 0.7, uSeed)) - 0.5) * 0.5 * y;
          float x = across * 2.0 + sway, n = noise(vec2(across * 5.0 + uSeed, y * 3.2 - up * 1.6)) * 0.6 + noise(vec2(across * 11.0 + uSeed, y * 7.0 - up * 3.1)) * 0.4;
          // fire narrows to licking points; water stands thick and breaks open at the top
          float wide = mix((0.5 + 0.34 * smoothstep(0.5, 0.86, y)) * sqrt(max(0.0, 1.0 - pow(min(1.0, y / 1.04), 5.0))), 0.86 * pow(max(0.0, 1.0 - y), 0.62), uFire);
          float d = wide - abs(x) + (n - 0.5) * mix(0.42, 0.62, uFire) * (0.3 + y) - (1.0 - uA) * (0.9 + y) - smoothstep(0.98, 1.17, y) * 0.5 - smoothstep(1.3, 1.58, abs(across * 2.0)) * 0.6;
          if (d < 0.0) discard;
          vec3 c = uFire > 0.5
            ? mix(mix(vec3(0.42, 0.02, 0.01), vec3(1.0, 0.2, 0.02), smoothstep(0.07, 0.1, d)), mix(vec3(1.0, 0.56, 0.08), vec3(1.0, 0.95, 0.62), smoothstep(0.46, 0.5, d)), smoothstep(0.25, 0.29, d))
            : mix(mix(vec3(0.9, 0.98, 1.0), vec3(0.03, 0.22, 0.5), smoothstep(0.05, 0.09, d)), mix(vec3(0.1, 0.5, 0.82), vec3(0.72, 0.93, 1.0), smoothstep(0.6, 0.64, d + n * 0.25)), smoothstep(0.2, 0.25, d));
          gl_FragColor = vec4(c, 1.0);
          #include <colorspace_fragment>
        }`,
    }));
    this.mesh.renderOrder = 6; this.mesh.visible = false; this.mesh.frustumCulled = false;
  }
  /** Stand here and burn for good (part of a place, not of a move). */
  steady(x: number, y: number, z: number, w: number, h: number) { this.mesh.position.set(x, y, z); this.mesh.scale.set(w * 1.6, h * 1.2, 1); this.mesh.visible = true; const u = this.mesh.material.uniforms; u.uFire!.value = 1; u.uA!.value = 1; u.uSeed!.value = x * 3.7 + z; }
  tick(dt: number) { this.mesh.material.uniforms.uT!.value += dt * 0.6; }
  rise(fire: boolean, x: number, z: number, w: number, h: number, life: number, delay: number) { this.mesh.position.set(x, -0.04, z); this.w = w; this.h = h; this.life = life; this.delay = delay; this.age = 0; const u = this.mesh.material.uniforms; u.uFire!.value = fire ? 1 : 0; u.uSeed!.value = Math.random() * 40; u.uT!.value = Math.random() * 5; }
  update(dt: number, cam: THREE.Camera) {
    if (this.age >= this.life) return;
    if (this.delay > 0) { this.delay -= dt; return; }
    this.age += dt; const t = Math.min(1, this.age / this.life), u = this.mesh.material.uniforms;
    this.mesh.visible = t < 1; u.uT!.value += dt; u.uA!.value = t < 0.6 ? 1 : 1 - (t - 0.6) / 0.4;
    const up = outBack(t / 0.22, 2.2); this.mesh.scale.set(this.w * 1.6 * (0.7 + 0.3 * up), Math.max(0.01, this.h * 1.2 * up), 1);
    this.mesh.rotation.y = Math.atan2(cam.position.x - this.mesh.position.x, cam.position.z - this.mesh.position.z);
  }
}

/** A pillar of light from the ground up, torn at the edges, sparks climbing in it. */
class Beam {
  readonly mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  age = 9; life = 1; private w = 1;
  constructor() {
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 14), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uA: { value: 0 }, uT: { value: 0 }, uTint: { value: new THREE.Color() } },
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `varying vec2 vUv; uniform float uA, uT; uniform vec3 uTint; ${NOISE}
        void main() {
          float y = vUv.y * 14.0, x = abs(vUv.x * 2.0 - 1.0), tear = fbm(vec2(vUv.x * 3.0, y * 0.5 - uT * 9.0)), thin = fbm(vec2(vUv.x * 11.0, y * 0.22 - uT * 14.0));
          float body = smoothstep(0.62, 0.1, x + (tear - 0.45) * 0.55), core = smoothstep(0.3, 0.04, x + (tear - 0.5) * 0.2), wisps = smoothstep(0.58, 0.8, thin) * smoothstep(1.0, 0.3, x);
          vec3 c = uTint * (body * 0.95 + wisps * 0.9 + pow(max(0.0, 1.0 - x), 2.0) * 0.35) + vec3(1.0) * core * 1.1;
          gl_FragColor = vec4(c * uA, 1.0);
          #include <colorspace_fragment>
        }`,
    }));
    this.mesh.position.y = 6.9; this.mesh.renderOrder = 7; this.mesh.visible = false;
  }
  fire(x: number, z: number, w: number, life: number, tint: string) { this.mesh.position.x = x; this.mesh.position.z = z; this.w = w; this.life = life; this.age = 0; (this.mesh.material.uniforms.uTint!.value as THREE.Color).set(tint); this.mesh.visible = true; }
  update(dt: number) {
    if (this.age >= this.life) return;
    this.age += dt; const t = this.age / this.life;
    this.mesh.visible = t < 1; this.mesh.scale.x = this.w * (t < 0.12 ? outBack(t / 0.12, 3) : 1 - inCubic((t - 0.12) / 0.88) * 0.85);
    this.mesh.material.uniforms.uA!.value = t < 0.7 ? 1 : 1 - (t - 0.7) / 0.3; this.mesh.material.uniforms.uT!.value += dt;
  }
}

// ---------------------------------------------------------------- words standing on the stage
/** A huge word or number that stands behind the fighters. It arrives with a punch and leaves by growing. */
export class StageWord {
  readonly mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  private c = document.createElement('canvas'); private tex: THREE.CanvasTexture;
  private age = 9; private life = 0; private size = 1; private turn = 0; private text = ''; private alpha = 0.5;
  constructor() {
    this.c.width = 1024; this.c.height = 512;
    this.tex = new THREE.CanvasTexture(this.c); this.tex.colorSpace = THREE.SRGBColorSpace;
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 1), new THREE.MeshBasicMaterial({ map: this.tex, transparent: true, depthWrite: false, fog: false, toneMapped: false }));
    this.mesh.renderOrder = 3; this.mesh.visible = false;
  }
  show(text: string, at: THREE.Vector3, size: number, life: number, { font = 'Anton', turn = 0, alpha = 0.5, color = '#dff5ff' } = {}) {
    if (text !== this.text) {
      const x = this.c.getContext('2d', KEPT)!;
      x.clearRect(0, 0, 1024, 512);
      let px = 380;
      x.font = `${px}px "${font}"`;
      const w = x.measureText(text).width;
      if (w > 980) { px *= 980 / w; x.font = `${px}px "${font}"`; }
      x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = color;
      x.fillText(text, 512, 270);
      this.tex.needsUpdate = true; this.text = text;
    }
    this.mesh.position.copy(at); this.size = size; this.turn = turn; this.life = life; this.alpha = alpha; this.age = 0;
    this.mesh.visible = true;
  }
  get up() { return this.age < this.life; }
  keep() { if (this.age > 0.2 && this.age < this.life) this.age = Math.min(this.age, 0.2); }
  drop() { this.age = Math.max(this.age, this.life - 0.2); }
  update(dt: number) {
    if (!this.mesh.visible) return;
    this.age += dt;
    const out = Math.max(0, (this.age - this.life + 0.2) / 0.2);
    const s = this.size * (this.age < 0.18 ? 2.1 - 1.1 * outBack(this.age / 0.18, 1.2) : 1) * (1 + inCubic(out) * 0.5);
    this.mesh.scale.set(s, s, 1);
    this.mesh.rotation.z = this.turn * outExpo(this.age / 0.25);
    this.mesh.material.opacity = this.alpha * Math.min(1, this.age / 0.05) * (1 - out);
    if (out >= 1) this.mesh.visible = false;
  }
}

// ----------------------------------------------------------------
const PARTICLES = 520, CRYSTALS = 48;
interface Crystal { age: number; delay: number; hold: number; x: number; z: number; h: number; w: number; tilt: number; turn: number; broke: boolean }
const UP = new THREE.Vector3(0, 1, 0);

export class Effects {
  readonly group = new THREE.Group();
  private inks: Ink[] = [];
  private bolts = Array.from({ length: 34 }, () => new Bolt());
  private void = new Void(); private cols = Array.from({ length: 26 }, () => new Column()); private beams = [new Beam(), new Beam(), new Beam()];
  /** A real light that blows and supers throw on the fighters. */
  readonly light = new THREE.PointLight('#8fd4ff', 0, 9, 1.4); private lightRate = 6;
  private pPos = new Float32Array(PARTICLES * 3); private pVel = new Float32Array(PARTICLES * 3); private pLife = new Float32Array(PARTICLES);
  private pCol = new Float32Array(PARTICLES * 3); private pSize = new Float32Array(PARTICLES); private pGrav = new Float32Array(PARTICLES); private pTurn = new Float32Array(PARTICLES);
  private next = 0; private points: THREE.Points;
  private ice: THREE.InstancedMesh | null = null; private crystals: Crystal[] = [];
  private spirits = new Map<string, Spirit[]>();
  private crack: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>; private crackAge = 9;
  private flare: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>; private flareLife = 0;
  private time = 0; private later: { at: number; run: () => void }[] = [];
  /** Told when ice breaks, so the sound lands with it. */
  onBreak: ((n: number) => void) | null = null;

  constructor() {
    const quad = new THREE.PlaneGeometry(1, 1);
    for (let i = 0; i < 22; i++) {
      const mesh = new THREE.Mesh(quad, inkMaterial());
      mesh.visible = false; mesh.renderOrder = 20 + (i % 4);
      this.group.add(mesh);
      this.inks.push({ mesh, age: 1, life: 1, delay: 0, vx: 0, angle: 0, sx: 1, sy: 1, flat: false });
    }
    for (const b of this.bolts) this.group.add(b.mesh);
    for (const c of this.cols) this.group.add(c.mesh);
    this.group.add(this.void.mesh, ...this.beams.map((b) => b.mesh), this.light);
    // the horizontal streak a lens gives when two blades meet
    this.flare = new THREE.Mesh(quad, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, uniforms: { uA: { value: 0 } },
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'varying vec2 vUv; uniform float uA; void main() { float x = abs(vUv.x), y = abs(vUv.y); float s = pow(max(0.0, 1.0 - x), 2.2) * exp(-y * 26.0 / (0.3 + uA)) + exp(-length(vUv * vec2(9.0, 1.3)) * 5.0) * 0.9; gl_FragColor = vec4(mix(vec3(0.25, 0.6, 1.0), vec3(1.0), min(1.0, s)) * s * uA * 1.6, 1.0); }',
    }));
    this.flare.renderOrder = 26; this.flare.visible = false;
    this.group.add(this.flare);
    // ice that cracks across the flagstones
    this.crack = new THREE.Mesh(quad, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { uT: { value: 0 }, uFade: { value: 1 }, uSeed: { value: 0 }, uColor: { value: new THREE.Color('#8fdcff') } },
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `varying vec2 vUv; uniform float uT, uFade, uSeed; uniform vec3 uColor; ${NOISE}
        void main() {
          float r = length(vUv), a = atan(vUv.y, vUv.x), reach = uT * (0.55 + 0.45 * noise(vec2(a * 2.2 + uSeed, uSeed)));
          float vein = 1.0; for (int k = 0; k < 2; k++) { float n = 5.0 + float(k) * 6.0; float c = a / 6.2831853 * n + fbm(vUv * (3.0 + float(k) * 3.0) + uSeed) * 1.7; vein = min(vein, abs(fract(c) - 0.5) * r / n * 8.0); }
          float line = smoothstep(0.055 * (1.1 - r), 0.0, vein) * step(r, reach), sheet = smoothstep(reach, reach - 0.3, r) * (0.16 + 0.24 * fbm(vUv * 9.0 + uSeed));
          float al = max(line, sheet) * uFade;
          if (al < 0.01) discard;
          gl_FragColor = vec4(mix(uColor, vec3(1.0), line), al);
          #include <colorspace_fragment>
        }`,
    }));
    this.crack.rotation.x = -Math.PI / 2; this.crack.position.y = 0.02; this.crack.renderOrder = 1; this.crack.visible = false;
    this.group.add(this.crack);

    const geo = new THREE.BufferGeometry();
    for (const [n, a, k] of [['position', this.pPos, 3], ['color', this.pCol, 3], ['size', this.pSize, 1], ['turn', this.pTurn, 1]] as const) geo.setAttribute(n, new THREE.BufferAttribute(a, k));
    this.points = new THREE.Points(geo, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, vertexColors: true, uniforms: { uPx: { value: Math.min(devicePixelRatio, 2) } },
      vertexShader: 'attribute float size, turn; varying vec3 vC; varying float vT; uniform float uPx; void main() { vC = color; vT = turn; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = size * uPx * 300.0 / -mv.z; }',
      // splinters, not dots: long thin slivers, each at its own angle
      fragmentShader: 'varying vec3 vC; varying float vT; void main() { vec2 p = gl_PointCoord - 0.5; float c = cos(vT), s = sin(vT); p = vec2(c * p.x + s * p.y, -s * p.x + c * p.y); float w = 0.05 + 0.13 * fract(vT * 7.3); float d = w * (1.0 - abs(p.x) * 2.1) - abs(p.y); if (d < 0.0) discard; gl_FragColor = vec4(mix(vC, vec3(1.0), smoothstep(0.02, 0.05, d)), 1.0);\n#include <colorspace_fragment>\n}',
    }));
    this.points.frustumCulled = false; this.points.renderOrder = 19;
    this.group.add(this.points);
  }

  /** The ice crystal (from Once Upon a Brawl) and the weapons that come back as spirits. */
  async load(loader: GLTFLoader, base: string, weapons: string[]) {
    try {
      const src = (await loader.loadAsync(`${base}fx/ice_crystal.glb`)).scene;
      src.updateMatrixWorld(true);
      const mesh = src.getObjectByProperty('isMesh', true) as THREE.Mesh;
      const p = mesh.geometry.attributes.position!, n = mesh.geometry.attributes.normal!, v = new THREE.Vector3(), nm = new THREE.Matrix3().getNormalMatrix(mesh.matrixWorld);
      const pos = new Float32Array(p.count * 3), nor = new Float32Array(p.count * 3), box = new THREE.Box3();
      for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(mesh.matrixWorld).toArray(pos, i * 3); box.expandByPoint(v); v.fromBufferAttribute(n, i).applyMatrix3(nm).normalize().toArray(nor, i * 3); }
      const h = box.max.y - box.min.y, cx = (box.max.x + box.min.x) / 2, cz = (box.max.z + box.min.z) / 2;
      for (let i = 0; i < pos.length; i += 3) { pos[i] = (pos[i]! - cx) / h; pos[i + 1] = (pos[i + 1]! - box.min.y) / h; pos[i + 2] = (pos[i + 2]! - cz) / h; }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setIndex(mesh.geometry.index);
      this.ice = new THREE.InstancedMesh(g, new THREE.ShaderMaterial({
        uniforms: { uRed: { value: 0 } },
        vertexShader: 'varying vec3 vN, vV, vP; void main() { vec4 w = instanceMatrix * vec4(position, 1.0); vec4 mv = modelViewMatrix * w; vN = normalize(normalMatrix * mat3(instanceMatrix) * normal); vV = -mv.xyz; vP = position; gl_Position = projectionMatrix * mv; }',
        fragmentShader: `varying vec3 vN, vV, vP; uniform float uRed; ${NOISE}
          void main() {
            vec3 n = normalize(vN), v = normalize(vV); float f = 1.0 - abs(dot(n, v)), l = dot(n, normalize(vec3(-0.5, 0.8, 0.45)));
            vec3 c = mix(vec3(0.02, 0.12, 0.34), vec3(0.16, 0.52, 0.86), smoothstep(-0.25, 0.05, l)); c = mix(c, vec3(0.62, 0.9, 1.0), smoothstep(0.42, 0.5, l + noise(vP.xy * 9.0) * 0.12));
            c = mix(c, vec3(1.0), max(smoothstep(0.62, 0.72, f), smoothstep(0.86, 0.95, vP.y)));
            gl_FragColor = vec4(mix(c, vec3(c.b, c.r * 0.55, c.r * 0.6), uRed), 1.0);
            #include <colorspace_fragment>
          }`,
      }), CRYSTALS);
      this.ice.frustumCulled = false;
      const zero = new THREE.Matrix4().makeScale(0, 0, 0);
      for (let i = 0; i < CRYSTALS; i++) { this.ice.setMatrixAt(i, zero); this.crystals.push({ age: 9, delay: 0, hold: 0, x: 0, z: 0, h: 0, w: 0, tilt: 0, turn: 0, broke: true }); }
      this.group.add(this.ice);
    } catch { /* fight without ice */ }
    for (const [name, color, count] of weapons.map((w) => [w, w === 'katana' ? '#5cc8ff' : w === 'cane' ? '#ffc860' : w === 'glove' ? '#7ff0dc' : '#4fd8ff', w === 'katana' || w === 'cane' ? 9 : 7] as const)) {
      try {
        const src = (await loader.loadAsync(`${base}weapons/${name}.glb`)).scene;
        this.spirits.set(name, Array.from({ length: count }, () => {
          const mat = spectral(color, false); mat.uniforms.uSolid!.value = 0.82; const o = new THREE.Group(), m = src.clone(true);
          m.traverse((q) => { if ((q as THREE.Mesh).isMesh) { (q as THREE.Mesh).material = mat; q.renderOrder = 7; q.frustumCulled = false; } });
          o.add(m); o.visible = false; this.group.add(o);
          return { o, mat, age: 0, f: null, landed: false };
        }));
      } catch { /* no spirit for this one */ }
    }
  }

  /** A giant that is not see-through: it keeps its own colours, and is gone by shrinking. */
  solid(name: string, make: () => THREE.Object3D, count: number) {
    this.spirits.set(name, Array.from({ length: count }, () => { const o = new THREE.Group(); o.add(make()); o.visible = false; this.group.add(o); return { o, mat: null, age: 0, f: null, landed: false }; }));
  }

  /** Everything drawn once off screen while loading, so no shader is built in the middle of a fight. */
  warm(on: boolean) {
    for (const i of this.inks) i.mesh.visible = on;
    for (const b of [...this.bolts, ...this.beams, ...this.cols, this.void]) b.mesh.visible = on;
    for (const l of this.spirits.values()) for (const s of l) s.o.visible = on;
    this.crack.visible = this.flare.visible = on;
  }

  after(delay: number, run: () => void) { this.later.push({ at: this.time + delay, run }); }

  emit(at: THREE.Vector3, n: number, color: THREE.Color, speed: number, size: number, life: number, grav = 9, spread = 1, dx = 0, dy = 0) {
    for (let k = 0; k < n; k++) {
      const i = this.next = (this.next + 1) % PARTICLES, a = Math.random() * Math.PI * 2, b = (Math.random() - 0.5) * Math.PI * spread, v = speed * (0.25 + Math.random() ** 2 * 1.3);
      const vx = Math.cos(a) * Math.cos(b) * v + dx * v, vy = Math.sin(b) * v + speed * 0.2 + dy * v;
      this.pPos.set([at.x, at.y, at.z], i * 3); this.pVel.set([vx, vy, Math.sin(a) * Math.cos(b) * v * 0.5], i * 3);
      this.pLife[i] = life * (0.5 + Math.random() * 0.8); this.pCol.set([color.r, color.g, color.b], i * 3);
      this.pSize[i] = size * (0.35 + Math.random() ** 2 * 1.9); this.pGrav[i] = grav; this.pTurn[i] = -Math.atan2(vy, vx);
    }
  }

  /** Put one ink shape on the stage. */
  ink(shape: Shape, at: THREE.Vector3, sx: number, sy: number, angle: number, life: number, color: string, { delay = 0, vx = 0, flat = false } = {}) {
    const s = this.inks.reduce((a, b) => (b.age / b.life > a.age / a.life ? b : a));
    s.mesh.position.copy(at); s.age = 0; s.life = life; s.delay = delay; s.vx = vx; s.angle = angle; s.sx = sx; s.sy = sy; s.flat = flat;
    const u = s.mesh.material.uniforms;
    u.uShape!.value = SHAPE[shape]; u.uSeed!.value = Math.random() * 50; (u.uColor!.value as THREE.Color).set(color); u.uAge!.value = 0;
    s.mesh.visible = delay <= 0;
  }

  hit(at: THREE.Vector3, tint: string, heavy: boolean, facing: number, trail = 'h', blunt = false) {
    this.glow(at, tint, heavy ? 26 : 9, heavy ? 7 : 12);
    const lean = { h: 0.25, rise: 1.15, low: -0.15, thrust: 0, slam: -0.95, back: -0.3, spin: 0.5, none: 0 }[trail] ?? 0.2, c = new THREE.Color(tint);
    const angle = (lean + (Math.random() - 0.5) * 0.3) * facing + (facing < 0 ? Math.PI : 0);
    const big = heavy ? 1.35 + Math.random() * 0.4 : 0.75 + Math.random() * 0.3;
    this.ink('splash', at, big * 1.5, big, angle, heavy ? 0.42 : 0.24, tint);
    if (!blunt) this.ink('slash', at, heavy ? 5.6 : 2.6, heavy ? 0.95 : 0.6, angle, heavy ? 0.3 : 0.18, tint);
    // no edge: the air is knocked out of them in rings
    else { this.ink('ring', at, heavy ? 1.5 : 0.8, heavy ? 1.5 : 0.8, 0, 0.2, '#ffffff'); if (heavy) { this.ink('ring', at, 4.2, 4.2, 2, 0.45, tint, { delay: 0.04 }); this.ink('puff', at, 2.6 * facing, 1.8, 0, 0.5, '#e6f6ff', { vx: facing * 4 }); } }
    if (heavy) this.ink('ring', at, 2.7, 2.7, Math.random() * 6, 0.36, tint);
    this.emit(at, heavy ? 40 : 16, c, heavy ? 9 : 6, heavy ? 0.24 : 0.16, 0.5, 7, 1, facing * 0.9, 0.3);
    this.emit(at, heavy ? 14 : 5, new THREE.Color('#ffffff'), heavy ? 13 : 8, 0.18, 0.28, 0, 0.8, facing * 0.5, 0);
  }
  /** A blow stopped on a guard: a hard plate of light between them, and sparks thrown back at whoever swung. */
  block(at: THREE.Vector3, dir = 1, big = false) {
    const k = big ? 1.5 : 1; this.glow(at, '#ffffff', big ? 30 : 18, 9);
    this.ink('crescent', at.clone().setX(at.x + dir * 0.12), -dir * 0.8 * k, 1.9 * k, 0, 0.3, '#ffffff'); this.ink('ring', at, 1.5 * k, 2.3 * k, 0.2, 0.32, '#9fdcff', { delay: 0.03 }); this.ink('splash', at, 0.9 * k, 0.9 * k, 3, 0.2, '#ffffff');
    this.emit(at, big ? 44 : 26, new THREE.Color('#ffe9b8'), big ? 11 : 8, 0.17, 0.42, 9, 0.9, -dir * 1.1, 0.35); this.emit(at, 10, new THREE.Color('#ffffff'), 12, 0.2, 0.2, 0, 0.6, -dir * 0.8, 0.1);
  }
  clash(at: THREE.Vector3, color: string) {
    this.glow(at, '#ffffff', 34, 5); this.storm(at, 5, 1.6, color, 0.3);
    this.ink('slash', at, 9, 1.7, 0.7, 0.5, color); this.ink('slash', at, 9, 1.7, -0.7, 0.5, color); this.ink('splash', at, 2.6, 2.6, Math.random() * 6, 0.5, color); this.ink('ring', at, 4.6, 4.6, 0, 0.6, color);
    this.emit(at, 70, new THREE.Color('#ffffff'), 13, 0.2, 0.7, 4, 1.4);
    this.flare.position.copy(at); this.flareLife = 1;
  }
  parry(at: THREE.Vector3, color: string) {
    this.glow(at, '#ffffff', 40, 5); this.storm(at, 6, 1.3, color, 0.3);
    this.ink('ring', at, 2.1, 2.1, 0, 0.34, color); this.ink('ring', at, 5.4, 5.4, 2, 0.7, '#ffffff', { delay: 0.05 }); this.ink('splash', at, 1.9, 1.9, 1, 0.34, color);
    this.emit(at, 60, new THREE.Color(color), 11, 0.24, 0.8, 1, 2); this.flare.position.copy(at); this.flareLife = 1;
  }
  dust(at: THREE.Vector3, n = 10, dir = 0) {
    const w = 0.7 + n * 0.045;
    this.ink('puff', at.clone().setY(0.2 + w * 0.12), w * (dir ? -dir : 1) * 1.5, w, 0, 0.32 + n * 0.008, '#a9cdea');
    this.emit(at, n, new THREE.Color('#d6eeff'), 2.6, 0.12, 0.5, 7, 0.3, -dir * 0.6, 0.6);
  }
  frost(at: THREE.Vector3, n = 24) { this.emit(at, n, new THREE.Color('#8fe0ff'), 4.5, 0.2, 0.9, -0.5, 1.6); }

  cracks(x: number, size: number) { this.crack.position.x = x; this.crack.scale.set(size, size * 0.62, 1); this.crack.material.uniforms.uSeed!.value = Math.random() * 40; this.crackAge = 0; this.crack.visible = true; }

  /** Ice out of the ground: `n` spikes from x going `dir`, each bigger or smaller than the last. */
  spikes(x: number, dir: number, n: number, reach: number, tall: number, hold = 0.45, gap = 0.028) {
    for (let k = 0; k < n; k++) {
      const c = this.crystals.reduce((a, b) => (b.age - b.delay - b.hold > a.age - a.delay - a.hold ? b : a), this.crystals[0]!);
      if (!c) return;
      const u = n > 1 ? k / (n - 1) : 0.5, swell = (k % 5 === 2 ? 0.4 : 1) * (0.45 + 0.75 * Math.sin(Math.PI * Math.min(1, u * 0.8 + 0.2)) * (0.6 + Math.random() * 0.7));
      c.age = 0; c.delay = k * gap; c.hold = hold + Math.random() * 0.12; c.broke = false;
      c.x = x + dir * reach * (u + (Math.random() - 0.5) * 0.08); c.z = k % 5 === 2 ? 0.45 + Math.random() * 0.25 : -0.45 - Math.random() * 0.75; c.h = tall * swell; c.w = c.h * (0.5 + Math.random() * 0.35);
      c.tilt = -dir * (0.2 + Math.random() * 0.45); c.turn = Math.random() * 6;
    }
  }

  /** The same as spikes, in fire or in water. */
  columns(kind: 'fire' | 'water', x: number, dir: number, n: number, reach: number, tall: number, hold = 0.5, gap = 0.04) {
    const fire = kind === 'fire', tint = new THREE.Color(fire ? '#ff8a2a' : '#a9e6ff');
    for (let k = 0; k < n; k++) {
      const c = this.cols.reduce((a, b) => (b.age / b.life > a.age / a.life ? b : a)), u = n > 1 ? k / (n - 1) : 0.5, h = tall * (0.45 + 0.8 * Math.sin(Math.PI * Math.min(1, u * 0.8 + 0.2)) * (0.55 + Math.random() * 0.6));
      const at = x + dir * reach * (u + (Math.random() - 0.5) * 0.1);
      c.rise(fire, at, k % 5 === 2 ? 0.4 : -0.3 - Math.random() * 0.7, h * (fire ? 0.62 : 0.42) * (0.8 + Math.random() * 0.5), h, hold + 0.25 + Math.random() * 0.15, k * gap);
      if (k % 2 === 0) this.after(k * gap, () => this.emit(new THREE.Vector3(at, 0.2, 0), 6, tint, fire ? 4 : 5, 0.14, 0.8, fire ? -2 : 11, 0.9, 0, 0.9));
    }
    this.glow(new THREE.Vector3(x + dir * reach * 0.4, 0.5, 0), fire ? '#ff7a22' : '#7fd4ff', fire ? 34 : 12, 3);
  }

  /** Send a giant see-through weapon across the stage. */
  spirit(weapon: string, f: Flight, onLand?: () => void) {
    const l = this.spirits.get(weapon), s = l?.find((q) => !q.f) ?? l?.[0];
    if (!s) return;
    if (f.tint && s.mat) (s.mat.uniforms.uColor!.value as THREE.Color).set(f.tint);
    s.f = f; s.age = -(f.delay ?? 0); s.landed = false; s.onLand = onLand; s.o.visible = false;
  }
  bolt(a: THREE.Vector3, b: THREE.Vector3, w = 0.16, life = 0.32, color = '#6fd0ff', dark = false) { (this.bolts.find((q) => !q.busy) ?? this.bolts[0]!).strike(a, b, w, life, color, dark); }
  /** Light thrown on everything near: it jumps up and dies away. */
  glow(at: THREE.Vector3, color: string, power: number, rate = 6) { this.light.position.set(at.x, at.y + 0.2, at.z + 1.1); this.light.color.set(color); this.light.intensity = Math.max(this.light.intensity, power); this.lightRate = rate; }
  /** The shrine goes dark behind the fighters. */
  darken(seconds: number, tint: string) { this.void.fall(seconds, tint); }
  lift() { this.void.lift(); }
  beam(x: number, w: number, life: number, tint: string, z = -0.25) { (this.beams.find((b) => b.age >= b.life) ?? this.beams[0]!).fire(x, z, w, life, tint); this.glow(this.v.set(x, 1.2, 0), tint, 60, 1 / life); }
  /** Lightning in every direction from one place: thin branches off thin branches, some of it black. */
  storm(at: THREE.Vector3, arms: number, reach: number, color: string, life = 0.4) {
    for (let k = 0; k < arms; k++) {
      const a = (k / arms) * Math.PI * 2 + (Math.random() - 0.5) * 0.9, r = reach * (0.45 + Math.random() * 0.8), end = new THREE.Vector3(at.x + Math.cos(a) * r * 1.5, Math.max(0.05, at.y + Math.sin(a) * r), at.z + (Math.random() - 0.6) * 1.2), dark = k % 4 === 3;
      this.bolt(at, end, dark ? 0.03 : 0.028 + Math.random() * 0.045, life * (0.6 + Math.random() * 0.8), color, dark);
      const mid = at.clone().lerp(end, 0.35 + Math.random() * 0.35);
      for (let b = 0; b < 2; b++) { const c = a + (b ? 1 : -1) * (0.35 + Math.random() * 0.8), q = r * (0.25 + Math.random() * 0.4); this.bolt(mid, new THREE.Vector3(mid.x + Math.cos(c) * q * 1.4, Math.max(0.05, mid.y + Math.sin(c) * q), mid.z), dark ? 0.016 : 0.014 + Math.random() * 0.02, life * (0.5 + Math.random() * 0.7), color, dark); }
    }
    this.emit(at, 30, new THREE.Color(color), 12, 0.16, 0.8, 1, 2);
  }
  /** Recolour the ice for whoever calls it. */
  iceTint(shadow: boolean) { if (this.ice) (this.ice.material as THREE.ShaderMaterial).uniforms.uRed!.value = shadow ? 1 : 0; }

  private m = new THREE.Matrix4(); private q = new THREE.Quaternion(); private e = new THREE.Euler(); private v = new THREE.Vector3(); private s = new THREE.Vector3();
  update(dt: number, camera: THREE.Camera) {
    this.time += dt;
    for (const l of this.later) if (l.at <= this.time) { l.at = Infinity; l.run(); }
    this.later = this.later.filter((l) => l.at !== Infinity);
    for (const s of this.inks) {
      if (s.age >= s.life) continue;
      if (s.delay > 0) { s.delay -= dt; s.mesh.visible = s.delay <= 0; continue; }
      s.age += dt;
      const t = Math.min(1, s.age / s.life);
      s.mesh.visible = t < 1;
      s.mesh.material.uniforms.uAge!.value = t;
      s.mesh.position.x += s.vx * dt;
      s.mesh.scale.set(s.sx, s.sy, 1);
      if (!s.flat) s.mesh.quaternion.copy(camera.quaternion); else s.mesh.quaternion.identity();
      s.mesh.rotateZ(s.angle);
    }
    for (const b of this.bolts) b.update(dt);
    for (const b of this.beams) b.update(dt);
    for (const c of this.cols) c.update(dt, camera);
    this.void.update(dt, camera.position.x);
    this.light.intensity *= Math.exp(-dt * this.lightRate); if (this.light.intensity < 0.05) this.light.intensity = 0;
    this.flareLife = Math.max(0, this.flareLife - dt * 1.7);
    this.flare.visible = this.flareLife > 0;
    if (this.flare.visible) { this.flare.quaternion.copy(camera.quaternion); const far = Math.min(1, this.flare.position.distanceTo(camera.position) / 6); this.flare.scale.set(20 * far * (0.5 + this.flareLife * 0.5), 1.5 * far, 1); this.flare.material.uniforms.uA!.value = this.flareLife; }
    if (this.crackAge < 1.7) {
      this.crackAge += dt;
      const u = this.crack.material.uniforms; u.uT!.value = outExpo(this.crackAge / 0.35); u.uFade!.value = 1 - inCubic(this.crackAge / 1.7);
      this.crack.visible = this.crackAge < 1.7;
    }
    if (this.ice) {
      let broke = 0, any = false;
      for (const [i, c] of this.crystals.entries()) {
        if (c.age > c.delay + c.hold + 0.3) continue;
        any = true; c.age += dt;
        const t = c.age - c.delay, up = t <= 0 ? 0 : t < c.hold ? outBack(t / 0.13, 2.4) : Math.max(0, 1 - (t - c.hold) / 0.1);
        if (t >= c.hold && !c.broke) { c.broke = true; broke++; this.emit(this.v.set(c.x, c.h * 0.45, c.z), 7, new THREE.Color('#9fe4ff'), 5, 0.3, 0.6, 12, 1); }
        this.q.setFromEuler(this.e.set(0, c.turn, c.tilt));
        this.m.compose(this.v.set(c.x, -0.05, c.z), this.q, this.s.set(c.w * (t < c.hold ? 1 : up), Math.max(0.0001, c.h * up), c.w * (t < c.hold ? 1 : up)));
        this.ice.setMatrixAt(i, this.m);
      }
      this.ice.visible = any;
      if (any) this.ice.instanceMatrix.needsUpdate = true;
      if (broke) this.onBreak?.(broke);
    }
    for (const l of this.spirits.values()) for (const s of l) {
      const f = s.f;
      if (!f) continue;
      s.age += dt;
      if (s.age < 0) continue;
      const t = s.age / f.life, hit = f.hit ?? 0.35, k = inCubic(t / hit) * 0.55 + outExpo(t / hit) * 0.45;
      if (t >= 1) { s.f = null; s.o.visible = false; continue; }
      s.o.visible = true;
      s.o.position.set(f.from[0] + (f.to[0] - f.from[0]) * k, f.from[1] + (f.to[1] - f.from[1]) * k, f.from[2] + (f.to[2] - f.from[2]) * k);
      s.o.quaternion.setFromAxisAngle(this.v.set(0, 0, 1), f.spin[0] + (f.spin[1] - f.spin[0]) * k);
      s.o.rotateOnAxis(UP, 0.5);
      s.o.scale.setScalar(f.size * Math.min(1, 0.2 + t * 9));
      if (!s.mat) { if (t > 0.72) s.o.scale.setScalar(f.size * Math.max(0.001, 1 - ((t - 0.72) / 0.28) ** 2)); if (!s.landed && t >= hit) { s.landed = true; s.onLand?.(); } continue; }
      s.mat.uniforms.uTime!.value = this.time;
      s.mat.uniforms.uFade!.value = t < 0.12 ? 0.25 + t * 6 : t < 0.7 ? 1 : 1 - (t - 0.7) / 0.3;
      if (!s.landed && t >= hit) { s.landed = true; s.onLand?.(); }
    }
    for (let i = 0; i < PARTICLES; i++) {
      if (this.pLife[i]! <= 0) { this.pSize[i] = 0; continue; }
      this.pLife[i]! -= dt;
      const k = i * 3;
      this.pVel[k + 1]! -= this.pGrav[i]! * dt;
      const drag = Math.exp(-dt * 2.4);
      this.pVel[k]! *= drag; this.pVel[k + 1]! *= Math.exp(-dt * 1.2); this.pVel[k + 2]! *= drag;
      this.pPos[k]! += this.pVel[k]! * dt; this.pPos[k + 1]! += this.pVel[k + 1]! * dt; this.pPos[k + 2]! += this.pVel[k + 2]! * dt;
      if (this.pPos[k + 1]! < 0.02) { this.pPos[k + 1] = 0.02; this.pVel[k + 1]! *= -0.3; }
      this.pTurn[i] = -Math.atan2(this.pVel[k + 1]!, this.pVel[k]!);
      if (this.pLife[i]! < 0.15) this.pSize[i]! *= Math.exp(-dt * 12);
    }
    for (const a of ['position', 'size', 'color', 'turn']) this.points.geometry.attributes[a]!.needsUpdate = true;
  }

  clear() {
    for (const s of this.inks) { s.age = s.life; s.mesh.visible = false; }
    for (const l of this.spirits.values()) for (const s of l) { s.f = null; s.o.visible = false; }
    this.pLife.fill(0); this.later = []; this.void.lift(); this.light.intensity = 0; for (const b of [...this.beams, ...this.cols]) { b.age = b.life; b.mesh.visible = false; }
  }
}
