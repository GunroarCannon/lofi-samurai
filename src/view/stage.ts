// The shrine before snow, in the light between day and night: pale fog, dark shapes, a few warm lanterns, mist, falling snow, mountains under a big moon.
// Built for speed: the sky, mountains, ground, mist and snow are a handful of shader draws; props are Meshy models.
import * as THREE from 'three';
import { KEPT } from './brush';
import { Column } from './fx';
import { FLOOR, PLACES, furnish } from './places';
import type { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

export const FOG = new THREE.Color('#58757c');
const HORIZON = new THREE.Color('#93adaf');

function glowTexture(inner: string, outer: string): THREE.Texture {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const x = c.getContext('2d', KEPT)!;
  const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, inner); g.addColorStop(0.25, outer); g.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Cloud noise worked out once and read from a picture: five octaves for the price of one look-up. It repeats every 16 units. */
const uN = { value: (() => {
  const size = 512, period = 16, out = new Uint8Array(size * size * 4), lattice = new Map<number, Float32Array>();
  const grid = (cells: number) => { let g = lattice.get(cells); if (!g) { g = Float32Array.from({ length: cells * cells }, () => Math.random()); lattice.set(cells, g); } return g; };
  const at = (g: Float32Array, n: number, x: number, y: number) => { const i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, u = a * a * (3 - 2 * a), v = b * b * (3 - 2 * b), q = (p: number, r: number) => g[((r % n) + n) % n * n + ((p % n) + n) % n]!; return (q(i, j) * (1 - u) + q(i + 1, j) * u) * (1 - v) + (q(i, j + 1) * (1 - u) + q(i + 1, j + 1) * u) * v; };
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    let f = 0, amp = 0.5;
    for (let o = 0; o < 5; o++) { const n = period << o; f += amp * at(grid(n), n, (x / size) * n, (y / size) * n); amp *= 0.5; }
    const i = (y * size + x) * 4; out[i] = f * 255; out[i + 1] = at(grid(period), period, (x / size) * period, (y / size) * period) * 255; out[i + 3] = 255;
  }
  const t = new THREE.DataTexture(out, size, size); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
  return t;
})() };
const NOISE = /* glsl */ `
  uniform sampler2D uN;
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) { return texture2D(uN, p / 16.0).g; }
  float fbm(vec2 p) { return texture2D(uN, p / 16.0).r; }
`;

/** A colour as the plain numbers a shader writes to the screen. */
const raw = (hex: string) => { const n = parseInt(hex.slice(1), 16); return new THREE.Vector3((n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255); };

/** How far round the hills go. */
const ARC = 4.7;
export class Stage {
  /** Where we are. */
  place = 'shrine';
  private sets: Record<string, THREE.Group> = {}; private fires: Column[] = [];
  private look = { uTop: { value: raw('#21333b') }, uMid: { value: raw('#4d6b73') }, uLow: { value: raw('#8cabad') }, uGlow: { value: raw('#b3ccc7') }, uSunAt: { value: new THREE.Vector3(0.34, 0.23, -0.92) }, uSunTone: { value: raw('#ebf2eb') }, uFloor: { value: 0 }, uTone: { value: new THREE.Color() }, uDark: { value: new THREE.Color() }, uCover: { value: new THREE.Color() }, uCovered: { value: 1 } };
  private hills: THREE.ShaderMaterial[] = []; private mistMat!: THREE.ShaderMaterial; private ashMat!: THREE.ShaderMaterial;
  private above!: THREE.HemisphereLight; private key!: THREE.DirectionalLight; private fill!: THREE.DirectionalLight;

  /** Go to one of the places in places.ts. */
  go(name: string) {
    const p = PLACES[name] ?? PLACES.shrine!; this.place = name; const l = this.look;
    l.uTop.value.copy(raw(p.sky[0])); l.uMid.value.copy(raw(p.sky[1])); l.uLow.value.copy(raw(p.sky[2])); l.uGlow.value.copy(raw(p.sky[3])); l.uSunAt.value.set(p.sun[0], p.sun[1], -0.92).normalize(); l.uSunTone.value.copy(raw(p.sunTone));
    l.uFloor.value = p.floor; l.uTone.value.set(p.tone); l.uDark.value.set(p.dark); l.uCover.value.set(p.cover); l.uCovered.value = p.covered;
    this.hills.forEach((m, i) => { (m.uniforms.uCol!.value as THREE.Color).set(p.hills[i]!); }); HORIZON.set(p.haze); FOG.set(p.fog); (this.scene.fog as THREE.FogExp2).color.set(p.fog); (this.mistMat.uniforms.uCol!.value as THREE.Color).set(p.mist); (this.ashMat.uniforms.uTone!.value as THREE.Vector3).copy(raw(p.ash));
    this.above.color.set(p.above[0]); this.above.groundColor.set(p.above[1]); this.above.intensity = p.above[2]; this.key.color.set(p.key[0]); this.key.intensity = p.key[1]; this.fill.color.set(p.fill[0]); this.fill.intensity = p.fill[1];
    for (const [k, g] of Object.entries(this.sets)) g.visible = k === name;
    for (const q of this.lanterns) if (q.light) q.light.color.set(p.lamp);
    void FLOOR;
  }
  readonly group = new THREE.Group();
  /** Snow and ash: they fall in front of the menus too. */
  readonly air = new THREE.Group();
  private time = { value: 0 };
  private lanterns: { glow: THREE.Sprite; light?: THREE.PointLight; base: number; phase: number; obj: THREE.Object3D }[] = [];
  private snow!: THREE.Points;
  /** A flash of lightning tints the sky: 0..1, decays. */
  flash = 0;
  flashColor = new THREE.Color('#9fd8ff');
  private skyMat!: THREE.ShaderMaterial;

  constructor(private scene: THREE.Scene) {
    scene.add(this.group, this.air);
    scene.fog = new THREE.FogExp2(FOG, 0.022);
    scene.background = FOG;
    this.sky();
    this.mountains();
    this.ground();
    this.mist();
    this.snowfall();
    this.ash();
    this.lights();
  }

  private sky() {
    this.skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { ...this.look, uN, uTime: this.time, uFlash: { value: 0 }, uFlashColor: { value: this.flashColor } },
      vertexShader: `varying vec3 vDir; void main() { vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position.z = gl_Position.w; }`,
      fragmentShader: `${NOISE}
        varying vec3 vDir; uniform float uTime, uFlash; uniform vec3 uFlashColor, uTop, uMid, uLow, uGlow, uSunAt, uSunTone;
        void main() {
          float h = vDir.y;
          vec3 top = uTop, mid = uMid, low = uLow, glow = uGlow;
          vec3 c = mix(low, mid, smoothstep(0.0, 0.25, h));
          c = mix(c, top, smoothstep(0.25, 0.8, h));
          c += glow * pow(max(0.0, 1.0 - abs(h) * 6.0), 3.0) * 0.35;
          // stars
          vec2 sp = vDir.xz / max(0.15, vDir.y + 0.3) * 60.0;
          float s = step(0.985, hash(floor(sp))) * smoothstep(0.02, 0.4, h) * smoothstep(0.09, 0.03, length(fract(sp) - 0.5));
          s *= 0.6 + 0.4 * sin(uTime * 2.0 + hash(floor(sp)) * 40.0);
          c += vec3(0.8, 0.9, 1.0) * s * 0.12;
          // the moon, upper left, with a soft halo
          vec3 moonDir = uSunAt;
          float d = acos(clamp(dot(vDir, moonDir), -1.0, 1.0));
          float disc = smoothstep(0.05, 0.036, d) * 0.92;
          float craters = fbm(vDir.xy * 40.0) * 0.25;
          c = mix(c, uSunTone - craters, disc);
          c += uSunTone * (exp(-d * 5.0) * 0.34 + exp(-d * 1.6) * 0.12);
          // drifting clouds
          float cl = fbm(vDir.xz / max(0.2, vDir.y + 0.25) * 1.5 + vec2(uTime * 0.01, 0.0));
          c = mix(c, uTop * 0.55 + uMid * 0.4, smoothstep(0.42, 0.7, cl) * smoothstep(0.05, 0.3, h) * 0.6);
          c += uFlashColor * uFlash * 0.5 * smoothstep(-0.1, 0.6, h);
          gl_FragColor = vec4(c, 1.0);
        }`,
    });
    const sky = new THREE.Mesh(new THREE.SphereGeometry(400, 32, 16), this.skyMat);
    sky.renderOrder = -10;
    this.group.add(sky);
  }

  /** Three ridges of mountains, bent round the place so a camera turned aside never sees where they end: deeper ones fade into the night haze. */
  private mountains() {
    const layers = [
      { z: -140, h: 46, col: '#6d898e', seed: 3.1, scale: 0.012 },
      { z: -90, h: 30, col: '#4a646b', seed: 7.7, scale: 0.02 },
      { z: -55, h: 16, col: '#2c4148', seed: 1.3, scale: 0.035 },
    ];
    for (const l of layers) {
      const mat = new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, fog: false, side: THREE.BackSide,
        uniforms: { uN, uArc: { value: -l.z * ARC }, uCol: { value: new THREE.Color(l.col) }, uSeed: { value: l.seed }, uScale: { value: l.scale }, uHaze: { value: HORIZON } },
        vertexShader: `uniform float uArc; varying vec2 vUv; varying vec3 vPos; void main() { vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * viewMatrix * w; vPos = vec3((0.5 - uv.x) * uArc, w.yz); }`,
        fragmentShader: `${NOISE}
          varying vec2 vUv; varying vec3 vPos; uniform vec3 uCol, uHaze; uniform float uSeed, uScale;
          void main() {
            float ridge = 0.35 + 0.55 * fbm(vec2(vPos.x * uScale + uSeed, uSeed));
            ridge += 0.12 * (1.0 - abs(fract(vPos.x * uScale * 2.0 + uSeed) - 0.5) * 2.0);
            if (vUv.y > ridge) discard;
            float jag = fbm(vPos.xy * uScale * 14.0) * 0.1;
            float snowCap = smoothstep(ridge - 0.13 + jag, ridge - 0.09 + jag, vUv.y) * smoothstep(0.52, 0.7, ridge);
            vec3 c = mix(uCol, uHaze * 1.25 + 0.06, snowCap * 0.5);
            c = mix(uHaze * 0.9, c, smoothstep(0.1, 0.6, vUv.y));
            gl_FragColor = vec4(c, 1.0);
            #include <colorspace_fragment>
          }`,
      });
      this.hills.push(mat);
      const m = new THREE.Mesh(new THREE.CylinderGeometry(-l.z, -l.z, l.h * 2, 72, 1, true, Math.PI - ARC / 2, ARC), mat);
      m.position.set(0, l.h - 6, 0); m.frustumCulled = false;
      m.renderOrder = -9;
      this.group.add(m);
    }
  }

  /** Snowy flagstones: tiles on the fighting strip, snow drifts away from it, warm pools under the lanterns. */
  private ground() {
    const mat = new THREE.MeshLambertMaterial({ color: '#ffffff' });
    mat.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, this.look); s.uniforms.uTime = this.time; s.uniforms.uN = uN;
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;')
        .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vW;\nuniform float uTime, uFloor, uCovered; uniform vec3 uTone, uDark, uCover;\n${NOISE}`)
        .replace('#include <color_fragment>', `#include <color_fragment>
          vec2 p = vW.xz;
          vec2 tile = p / vec2(1.1, 0.8);
          vec2 f = abs(fract(tile + vec2(step(1.0, mod(floor(tile.y), 2.0)) * 0.5, 0.0)) - 0.5);
          float grout = smoothstep(0.47, 0.5, max(f.x, f.y));
          vec3 stone = mix(uTone, uTone * 0.62, hash(floor(tile)) * 0.6 + fbm(p * 3.0) * 0.4);
          stone = mix(stone, uDark, grout);
          // planks along the pier, a rutted road, the ring's canvas, ash over coals
          if (uFloor > 0.5) {
            float row = floor(p.y / 0.34), seam = smoothstep(0.455, 0.49, abs(fract(p.y / 0.34) - 0.5)), butt = smoothstep(0.492, 0.498, abs(fract(p.x / 3.1 + hash(vec2(row, 3.0))) - 0.5));
            vec3 plank = mix(uTone, uDark, fbm(vec2(p.x * 0.9 + row * 5.0, p.y * 16.0)) * 0.75 + hash(vec2(row, 7.0)) * 0.22); plank = mix(plank, uDark * 0.4, max(seam, butt));
            vec3 rut = mix(uTone, uDark, smoothstep(0.35, 0.65, fbm(vec2(p.x * 0.55, p.y * 2.6)))) * (0.85 + 0.3 * noise(p * 6.0));
            vec3 cloth = mix(uTone, uTone * 0.72, smoothstep(0.4, 0.62, fbm(p * 1.4))); vec2 side = vec2(6.55, 3.0) - abs(p - vec2(0.0, 0.2)); float inside = min(side.x, side.y); cloth = mix(cloth, uDark, smoothstep(0.075, 0.055, abs(inside - 1.05)) * 0.85); vec2 mid = abs(p - vec2(0.0, 0.2)); cloth = mix(cloth, uDark, smoothstep(0.05, 0.03, abs(max(mid.x * 0.62, mid.y) - 0.82)) * 0.7); if (inside < 0.0) cloth = vec3(0.012, 0.02, 0.035);
            float vein = abs(fbm(p * 0.9) - 0.47), hot = smoothstep(0.03, 0.004, vein) * smoothstep(0.35, 0.6, noise(p * 0.35 + 3.0)); vec3 coal = mix(uTone, uDark, fbm(p * 2.2) * 1.1); coal = mix(coal, vec3(1.0, 0.28, 0.05) * (1.5 + 0.6 * sin(uTime * 1.7 + p.x)), hot);
            vec3 lake = mix(uTone, uDark, smoothstep(0.38, 0.6, fbm(p * vec2(0.35, 0.8)))); lake = mix(lake, uCover, max(smoothstep(0.012, 0.0, abs(fbm(p * 0.55 + 2.0) - 0.5)) * 0.9, smoothstep(0.007, 0.0, abs(fbm(p * 1.3 + 7.0) - 0.47)) * 0.5));
            stone = uFloor < 1.5 ? plank : uFloor < 2.5 ? rut : uFloor < 3.5 ? cloth : uFloor < 4.5 ? coal : lake;
          }
          float snow = uCovered * smoothstep(0.35, 0.75, fbm(p * 0.45) + abs(vW.z + 0.3) * 0.12 - 0.1);
          vec3 col = mix(stone, uCover, snow * 0.85);
          // ice sheen on the fighting strip
          col += vec3(0.2, 0.36, 0.42) * 0.12 * smoothstep(2.5, 0.0, abs(vW.z)) * (1.0 - snow);
          diffuseColor.rgb = col;`);
    };
    const g = new THREE.Mesh(new THREE.PlaneGeometry(140, 90, 1, 1), mat);
    g.rotation.x = -Math.PI / 2;
    g.position.z = -20;
    this.group.add(g);
  }

  private mist() {
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.NormalBlending,
      uniforms: { uN, uTime: this.time, uCol: { value: new THREE.Color('#a9bfc0') } },
      vertexShader: `varying vec2 vUv; varying vec3 vW; void main() { vUv = uv; vW = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0); }`,
      fragmentShader: `${NOISE}
        varying vec2 vUv; varying vec3 vW; uniform float uTime; uniform vec3 uCol;
        void main() {
          float n = fbm(vec2(vW.x * 0.12 + uTime * 0.03, vW.z * 0.2 + vUv.y * 1.5 - uTime * 0.01));
          float a = smoothstep(0.35, 0.8, n) * (1.0 - vUv.y) * smoothstep(0.0, 0.15, vUv.y) * smoothstep(0.0, 0.2, vUv.x) * smoothstep(1.0, 0.8, vUv.x);
          gl_FragColor = vec4(uCol, a * 0.62);
        }`,
    });
    this.mistMat = mat;
    for (const [z, y, w] of [[-3.5, 0.9, 40], [-8, 1.4, 60], [-15, 2.2, 90], [1.8, 0.5, 30]] as const) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, 3.2), mat);
      m.position.set(0, y, z);
      m.renderOrder = 5;
      this.group.add(m);
    }
  }

  private snowfall() {
    const n = 1400;
    const pos = new Float32Array(n * 3), seed = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 40; pos[i * 3 + 1] = Math.random() * 14; pos[i * 3 + 2] = -18 + Math.random() * 24;
      seed[i] = Math.random();
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('seed', new THREE.BufferAttribute(seed, 1));
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uTime: this.time, uPx: { value: devicePixelRatio } },
      vertexShader: `attribute float seed; uniform float uTime, uPx; varying float vA;
        void main() {
          vec3 p = position;
          p.y = mod(p.y - uTime * (0.5 + seed * 0.6), 14.0);
          p.x += sin(uTime * (0.4 + seed) + seed * 30.0) * 0.6 + uTime * 0.25;
          p.x = mod(p.x + 20.0, 40.0) - 20.0;
          vec4 mv = viewMatrix * modelMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = (2.0 + seed * 4.0) * uPx * (8.0 / -mv.z);
          vA = 0.35 + 0.65 * seed;
        }`,
      fragmentShader: `varying float vA; void main() { float d = length(gl_PointCoord - 0.5); gl_FragColor = vec4(vec3(0.85, 0.92, 1.0), smoothstep(0.5, 0.1, d) * vA * 0.8); }`,
    });
    this.snow = new THREE.Points(geo, mat);
    this.snow.frustumCulled = false;
    this.snow.renderOrder = 6;
    this.air.add(this.snow);
  }

  private lights() {
    this.above = new THREE.HemisphereLight('#a9c6cb', '#2b2320', 1.0); this.scene.add(this.above);
    // the pale sun is behind them on the right: it edges every figure, and the front stays quiet
    const moon = new THREE.DirectionalLight('#e4f1ee', 2.5);
    moon.position.set(6, 7, -5);
    this.key = moon; this.scene.add(moon);
    const front = new THREE.DirectionalLight('#ffe2c2', 0.75);
    front.position.set(-4, 3, 9);
    this.fill = front; this.scene.add(front);
  }

  /** Background props (Meshy models, optimized). Anything missing is simply skipped. */
  async props(loader: GLTFLoader, base: string) {
    const load = async (file: string) => {
      try { return (await loader.loadAsync(`${base}props/${file}.glb`)).scene; } catch { return null; }
    };
    const [torii, stone, paper, pine] = await Promise.all(['torii', 'stonelantern', 'paperlantern', 'pine'].map(load));
    // the gates are old wood here, not fresh red paint
    for (const o of [torii]) o?.traverse((m) => {
      const mat = (m as THREE.Mesh).material as THREE.Material | undefined;
      if (mat) mat.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n vec3 o = diffuseColor.rgb; float l = dot(o, vec3(0.4, 0.45, 0.15)); diffuseColor.rgb = mix(vec3(l) * vec3(0.62, 0.66, 0.68), o * 0.5, 0.3);'); };
    });
    const home = this.sets.shrine = new THREE.Group(); this.group.add(home);
    const place = (src: THREE.Object3D | null, height: number, x: number, z: number, ry = 0, into: THREE.Group | null = home) => {
      if (!src) return null;
      const o = src.clone();
      const box = new THREE.Box3().setFromObject(o);
      const s = height / Math.max(0.001, box.max.y - box.min.y);
      o.scale.setScalar(s);
      o.position.set(x, -box.min.y * s, z);
      o.rotation.y = ry;
      into?.add(o);
      return o;
    };
    place(torii, 6.4, 0, -9);
    place(torii, 5.2, 0, -17);
    for (const [x, z] of [[-4.6, -3.2], [4.6, -3.2], [-8.5, -6.5], [8.5, -6.5], [-3.2, -10], [3.2, -10]] as const) {
      const o = place(stone, 1.9, x, z, x < 0 ? 0.5 : -0.5);
      if (o) this.addGlow(x, 1.25, z + 0.2, 1.6, '#ffe9c4', '#ff8a35', 0.8);
    }
    for (const [x, z, h] of [[-11, -5, 7], [12, -6, 8], [-16, -12, 9], [17, -13, 9.5], [-7, -16, 7], [8, -18, 8]] as const) place(pine, h, x, z, x * 0.3);
    // two sagging ropes of paper lanterns, some lit and some long dead
    const ropeMat = new THREE.MeshBasicMaterial({ color: '#0a1424' });
    for (const [from, to, sag, count] of [
      [new THREE.Vector3(-11, 5.4, -5), new THREE.Vector3(3.5, 4.6, -5.6), 1.7, 8],
      [new THREE.Vector3(0.5, 5.2, -7), new THREE.Vector3(13, 5.6, -5), 1.5, 7],
    ] as const) {
      const on = (t: number) => from.clone().lerp(to, t).add(new THREE.Vector3(0, -4 * sag * t * (1 - t), 0));
      const curve = new THREE.CatmullRomCurve3(Array.from({ length: 13 }, (_, i) => on(i / 12)));
      home.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 40, 0.022, 5), ropeMat));
      for (let i = 0; i < count; i++) {
        const p = on((i + 0.6) / (count + 0.2)), tall = i % 3 === 1 ? 0.62 : 0.8;
        const o = place(paper, tall, p.x, p.z, i * 1.3);
        if (!o) continue;
        o.position.y = p.y - tall;
        if (i % 4 !== 2) this.addGlow(p.x, p.y - tall * 0.5, p.z + 0.2, 2.1, '#ffe2b8', '#ff6a24', 0.75, o);
      }
    }
    const kinds: Record<string, THREE.Object3D | null> = { torii, stonelantern: stone, paperlantern: paper, pine };
    for (const n of Object.keys(PLACES)) if (n !== 'shrine') {
      this.sets[n] = furnish(n, uN, this.time, (q, h, x, z, t = 0) => place(kinds[q] ?? null, h, x, z, t, null), (x, y, z, w, h) => { const c = new Column(); c.steady(x, y, z, w, h); this.fires.push(c); return c.mesh; });
      this.group.add(this.sets[n]!);
    }
    // two real lights for the lantern rows; everything else glows for free
    for (const x of [-4, 4]) {
      const l = new THREE.PointLight('#ff9348', 17, 13, 1.7);
      l.position.set(x, 3.6, -4.2);
      this.scene.add(l);
      this.lanterns.push({ glow: new THREE.Sprite(), light: l, base: 22, phase: x, obj: l });
    }
  }

  private addGlow(x: number, y: number, z: number, size: number, inner: string, outer: string, strength: number, obj?: THREE.Object3D) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(inner, outer), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: strength, fog: false }));
    s.position.set(x, y, z);
    s.scale.setScalar(size);
    s.renderOrder = 7;
    this.sets.shrine!.add(s);
    this.lanterns.push({ glow: s, base: strength, phase: Math.random() * 10, obj: obj ?? s });
  }

  /** Ash and torn leaves: dark specks against the pale fog. */
  private ash() {
    const n = 260, pos = new Float32Array(n * 3), seed = new Float32Array(n);
    for (let i = 0; i < n; i++) { pos.set([(Math.random() - 0.5) * 26, Math.random() * 9, -9 + Math.random() * 13], i * 3); seed[i] = Math.random(); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('seed', new THREE.BufferAttribute(seed, 1));
    this.ashMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { uTone: { value: raw('#1a2024') }, uTime: this.time, uPx: { value: Math.min(devicePixelRatio, 1.5) } },
      vertexShader: 'attribute float seed; uniform float uTime, uPx; varying float vS, vR; void main() { vec3 p = position; float t = uTime * (0.5 + seed); p.x = mod(p.x + t * 1.3 + 13.0, 26.0) - 13.0; p.y = mod(p.y - t * 0.35 + sin(t * 2.0 + seed * 40.0) * 0.25, 9.0); vec4 mv = viewMatrix * modelMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv; vS = seed; vR = t * (3.0 + seed * 4.0); gl_PointSize = (2.5 + seed * seed * 7.0) * uPx * (7.0 / -mv.z); }',
      fragmentShader: 'varying float vS, vR; uniform vec3 uTone; void main() { vec2 q = gl_PointCoord - 0.5; float c = cos(vR), s = sin(vR); q = vec2(c * q.x + s * q.y, -s * q.x + c * q.y); if (abs(q.x) + abs(q.y) * (1.5 + 3.0 * abs(sin(vR * 0.7))) > 0.42) discard; gl_FragColor = vec4(vS > 0.93 ? vec3(0.95, 0.5, 0.2) : uTone * (0.7 + 0.5 * vS), 0.85); }',
    });
    const p = new THREE.Points(geo, this.ashMat);
    p.frustumCulled = false; p.renderOrder = 6; this.air.add(p);
  }

  update(dt: number) {
    this.time.value += dt;
    const t = this.time.value;
    for (const l of this.lanterns) {
      const flicker = 0.85 + 0.1 * Math.sin(t * 9 + l.phase) + 0.05 * Math.sin(t * 23 + l.phase * 3);
      if (l.light) l.light.intensity = l.base * flicker;
      else (l.glow.material as THREE.SpriteMaterial).opacity = l.base * flicker;
      if (l.obj !== l.glow && !l.light) l.obj.rotation.z = Math.sin(t * 1.3 + l.phase) * 0.06;
    }
    if (this.place === 'gate') for (const f of this.fires) f.tick(dt);
    this.flash = Math.max(0, this.flash - dt * 3);
    this.skyMat.uniforms.uFlash!.value = this.flash;
  }
}
