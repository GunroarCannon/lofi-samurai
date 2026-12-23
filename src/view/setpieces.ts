// Things that only the story needs: the ice he slept in, and the pillow. Built here, no pictures and no models.
import * as THREE from 'three';

const HIGH = 2.3, WIDE = 0.92, DEEP = 0.74;
/** How wide the ice is at a height, 0 to 1. */
const shape = (t: number) => Math.min(1, 0.8 + t * 1.1) * (t > 0.62 ? Math.sqrt(Math.max(0, 1 - ((t - 0.62) / 0.385) ** 2.4)) : 1);
const jit = (a: number, b: number) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };

/** A tall capsule of ice with somebody in it. Frost hides him, thaws off, the ice cracks, and then it is gone. */
export class Capsule {
  readonly group = new THREE.Group();
  /** Seconds since it was set up, and whether it has burst. */
  age = 0; open = false;
  /** 1: frosted over, nobody can be seen. 0: clear. */
  frost = 1; crack = 0;
  private u = { uT: { value: 0 }, uFrost: { value: 1 }, uCrack: { value: 0 }, uHit: { value: 0 } };
  private shell: THREE.Mesh[] = []; private bits: THREE.InstancedMesh; private fly: { p: THREE.Vector3; v: THREE.Vector3; e: THREE.Euler; w: THREE.Vector3; s: number }[] = [];

  constructor() {
    const rows = 9, cols = 11, pos: number[] = [], idx: number[] = [];
    for (let r = 0; r <= rows; r++) for (let c = 0; c < cols; c++) {
      const t = r / rows, a = ((c + (r % 2) * 0.5) / cols) * Math.PI * 2, k = shape(t) * (r === rows ? 0.12 : 1) * (0.93 + 0.14 * jit(r, c));
      pos.push(Math.cos(a) * WIDE * k, t * HIGH + (r && r < rows ? (jit(c, r) - 0.5) * 0.1 : 0), Math.sin(a) * DEEP * k);
    }
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { const d = (c + 1) % cols, a = r * cols + c, b = r * cols + d, e = a + cols, f = b + cols; if (r % 2) idx.push(a, e, f, a, f, b); else idx.push(a, e, b, b, e, f); }
    const top = pos.length / 3; pos.push(0, HIGH * 1.01, 0); for (let c = 0; c < cols; c++) idx.push(rows * cols + c, top, rows * cols + ((c + 1) % cols));
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx);
    for (const back of [true, false]) {
      const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, side: back ? THREE.BackSide : THREE.FrontSide, uniforms: this.u,
        vertexShader: 'varying vec3 vP, vE; void main() { vP = position; vec4 e = modelViewMatrix * vec4(position, 1.0); vE = e.xyz; gl_Position = projectionMatrix * e; }',
        fragmentShader: /* glsl */ `
          varying vec3 vP, vE; uniform float uT, uFrost, uCrack, uHit;
          vec2 h2(vec2 p) { return fract(sin(vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)))) * 43758.5453); }
          float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i).x, h2(i + vec2(1, 0)).x, f.x), mix(h2(i + vec2(0, 1)).x, h2(i + vec2(1, 1)).x, f.x), f.y); }
          // how near the border between two plates of ice
          float seam(vec2 p) { vec2 i = floor(p), f = fract(p); float a = 9.0, b = 9.0; for (int y = -1; y < 2; y++) for (int x = -1; x < 2; x++) { vec2 g = vec2(x, y); float d = length(g + h2(i + g) - f); if (d < a) { b = a; a = d; } else if (d < b) b = d; } return b - a; }
          void main() {
            vec3 n = normalize(cross(dFdx(vE), dFdy(vE))), eye = normalize(-vE); float face = abs(dot(n, eye)), lit = dot(n, normalize(vec3(0.45, 0.7, 0.55)));
            vec2 q = vec2(atan(vP.z, vP.x) * 1.15, vP.y);
            vec3 tone = lit > 0.62 ? vec3(0.86, 0.97, 1.0) : lit > 0.2 ? vec3(0.55, 0.83, 0.95) : vec3(0.27, 0.57, 0.78);
            ${back ? 'gl_FragColor = vec4(tone * 0.55, 0.5);' : `
            float a = 0.2 + 0.32 * smoothstep(0.75, 0.25, face); vec3 c = tone;
            // long pale strips, the way ice holds the light
            float strip = step(0.82, n2(vec2(vP.x * 5.0 + vP.y * 1.6, 2.0))) * step(0.3, lit); c = mix(c, vec3(1.0), strip * 0.7); a += strip * 0.22;
            // frost goes from the middle outwards, last of all at the foot
            float rime = n2(q * 3.1) * 0.55 + n2(q * 8.3) * 0.3 + n2(q * 19.0) * 0.15, keep = uFrost * 1.25 - 0.12 + 0.3 * smoothstep(0.7, 0.0, vP.y) * step(0.02, uFrost);
            float white = smoothstep(rime - 0.02, rime + 0.05, keep); c = mix(c, lit > 0.45 ? vec3(0.93, 0.985, 1.0) : lit > 0.05 ? vec3(0.74, 0.89, 0.96) : vec3(0.5, 0.71, 0.85), white); a = mix(a, 0.965, white);
            // cracks run out from where he pushes
            float far = length((vP.xy - vec2(0.1, 1.25)) * vec2(1.0, 0.8)) + 0.22 * n2(q * 4.0), line = 1.0 - smoothstep(0.02, 0.05, seam(q * 2.6)), fine = 1.0 - smoothstep(0.015, 0.04, seam(q * 6.1 + 3.0));
            float run = step(far, uCrack * 1.75), hair = step(far, uCrack * 1.35 - 0.25) * fine; line = max(line * run, hair);
            c = mix(c, vec3(1.0), line); a = max(a, line * 0.97); c += uHit * 0.5 * run;
            // its own ink line
            float ink = step(face, 0.2); c = mix(c, vec3(0.03, 0.12, 0.24), ink * 0.85); a = max(a, ink * 0.9);
            gl_FragColor = vec4(c, a);`}
            #include <colorspace_fragment>
          }`,
      })); m.renderOrder = back ? 2 : 4; m.frustumCulled = false; this.shell.push(m); this.group.add(m);
    }
    // the broken ice it stands in, which stays when the rest is gone
    const ice = new THREE.MeshLambertMaterial({ color: '#a5dcea', flatShading: true, emissive: '#16384a' });
    for (let i = 0; i < 15; i++) {
      const a = (i / 15) * Math.PI * 2 + jit(i, 1) * 0.3, front = Math.sin(a) > 0.2, h = (front ? 0.13 : 0.3) + jit(i, 2) * (front ? 0.12 : 0.42), g = new THREE.ConeGeometry(0.2 + jit(i, 3) * 0.14, h * 2, 5, 1), m = new THREE.Mesh(g, ice);
      m.position.set(Math.cos(a) * WIDE * 1.02, h * 0.55, Math.sin(a) * DEEP * 1.02); m.rotation.set(Math.sin(a) * 0.4, jit(i, 4) * 6, -Math.cos(a) * 0.4); this.group.add(m);
    }
    const pool = new THREE.Mesh(new THREE.CircleGeometry(1, 40), new THREE.MeshBasicMaterial({ color: '#8fc8dc', transparent: true, opacity: 0.4, depthWrite: false })); pool.rotation.x = -Math.PI / 2; pool.position.y = 0.014; pool.scale.set(1.55, 1.05, 1); pool.renderOrder = 1; this.group.add(pool);
    this.bits = new THREE.InstancedMesh(new THREE.TetrahedronGeometry(1, 0), new THREE.MeshLambertMaterial({ color: '#c4ecf7', flatShading: true, emissive: '#28566c' }), 64); this.bits.frustumCulled = false; this.bits.visible = false; this.group.add(this.bits);
    this.group.visible = false;
  }
  get on() { return this.group.visible; }
  /** Somebody inside cannot move. */
  get holds() { return this.group.visible && !this.open && this.age > 0.25; }
  set(x: number, frost = 1, crack = 0) { this.group.position.x = x; this.group.visible = true; this.open = false; this.age = 0; this.frost = frost; this.crack = crack; this.u.uHit.value = 0; for (const m of this.shell) m.visible = true; this.bits.visible = false; }
  clear() { this.group.visible = false; this.open = false; }
  /** One more push: the cracks run on to here. */
  hit(to: number) { this.crack = to; this.u.uHit.value = 1; }
  /** Gone, in pieces, most of them toward the viewer and up. */
  burst() {
    this.open = true; for (const m of this.shell) m.visible = false; this.bits.visible = true;
    this.fly = Array.from({ length: 64 }, (_, i) => { const a = Math.random() * 6.283, t = Math.random(), k = shape(t); return { p: new THREE.Vector3(Math.cos(a) * WIDE * k, 0.15 + t * HIGH, Math.sin(a) * DEEP * k), v: new THREE.Vector3(Math.cos(a) * (2 + Math.random() * 4), 1 + Math.random() * 4, Math.sin(a) * (1.4 + Math.random() * 2.6)), e: new THREE.Euler(Math.random() * 6, Math.random() * 6, 0), w: new THREE.Vector3((Math.random() - 0.5) * 16, (Math.random() - 0.5) * 16, 0), s: i % 6 ? 0.05 + Math.random() * 0.09 : 0.17 + Math.random() * 0.12 }; });
  }
  update(dt: number) {
    if (!this.group.visible) return;
    this.age += dt; const u = this.u; u.uT.value += dt; u.uFrost.value = this.frost; u.uHit.value = Math.max(0, u.uHit.value - dt * 4);
    // a crack runs, it does not appear
    u.uCrack.value += (this.crack - u.uCrack.value) * Math.min(1, dt * (this.crack > u.uCrack.value ? 16 : 2.4)); if (this.age < 0.05) u.uCrack.value = this.crack;
    if (!this.open) return;
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3();
    this.fly.forEach((b, i) => {
      b.v.y -= 13 * dt; b.p.addScaledVector(b.v, dt); b.e.x += b.w.x * dt; b.e.y += b.w.y * dt;
      if (b.p.y < b.s * 0.4) { b.p.y = b.s * 0.4; b.v.y = Math.abs(b.v.y) > 1 ? -b.v.y * 0.28 : 0; b.v.x *= 0.55; b.v.z *= 0.55; b.w.multiplyScalar(0.4); }
      m.compose(b.p, q.setFromEuler(b.e), s.setScalar(b.s)); this.bits.setMatrixAt(i, m);
    });
    this.bits.instanceMatrix.needsUpdate = true;
  }
}

/** It was a good pillow. */
export class Pillow {
  readonly mesh: THREE.Mesh;
  constructor() {
    const n = 16, pos: number[] = [], idx: number[] = [];
    for (const side of [1, -1]) for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) {
      const u = (i / n) * 2 - 1, v = (j / n) * 2 - 1, fat = Math.sqrt(Math.max(0, (1 - u ** 4) * (1 - v ** 4)));
      // the corners stick out, the sides are drawn in, and there is a hollow where a head was
      pos.push(u * 0.3 * (0.88 + 0.14 * v * v), v * 0.21 * (0.86 + 0.18 * u * u), side * (0.004 + 0.105 * fat - 0.03 * Math.exp(-(u * u + v * v) * 5) + 0.006 * Math.sin(u * 9 + v * 5) * fat));
    }
    const w = n + 1; for (const s of [0, 1]) for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = s * w * w + j * w + i; if (s) idx.push(a, a + w, a + 1, a + 1, a + w, a + w + 1); else idx.push(a, a + 1, a + w, a + 1, a + w + 1, a + w); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    const ramp = new THREE.DataTexture(new Uint8Array([150, 205, 255]), 3, 1, THREE.RedFormat); ramp.minFilter = ramp.magFilter = THREE.NearestFilter; ramp.needsUpdate = true;
    this.mesh = new THREE.Mesh(g, new THREE.MeshToonMaterial({ color: '#f4f1e8', gradientMap: ramp }));
    const line = new THREE.Mesh(g, new THREE.ShaderMaterial({ side: THREE.BackSide, vertexShader: 'void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position + normal * 0.011 + normalize(vec3(position.xy, 0.0001)) * 0.008, 1.0); }', fragmentShader: 'void main() { gl_FragColor = vec4(0.02, 0.03, 0.06, 1.0); }' }));
    this.mesh.add(line); this.mesh.visible = false; this.mesh.frustumCulled = line.frustumCulled = false;
  }
  put(x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) { this.mesh.visible = true; this.mesh.position.set(x, y, z); this.mesh.rotation.set(rx, ry, rz); }
  clear() { this.mesh.visible = false; }
}
