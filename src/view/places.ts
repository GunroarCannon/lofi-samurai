// The places of the story. A place is a set of colours for the shared sky, hills, floor and light, and a few things of its own
// that stand behind the fighters. Everything is flat shader work and simple shapes, so a place costs next to nothing.
import * as THREE from 'three';
import { KEPT } from './brush';

/** What the floor is made of. */
export const FLOOR = { stone: 0, planks: 1, road: 2, canvas: 3, embers: 4, ice: 5 } as const;
export interface Place {
  sky: [string, string, string, string]; sun: [number, number]; sunTone: string;
  hills: [string, string, string]; haze: string; fog: string; mist: string;
  floor: number; tone: string; dark: string; cover: string; covered: number;
  above: [string, string, number]; key: [string, number]; fill: [string, number]; lamp: string; ash: string;
}

export const PLACES: Record<string, Place> = {
  shrine: { sky: ['#21333b', '#4d6b73', '#8cabad', '#b3ccc7'], sun: [0.34, 0.23], sunTone: '#ebf2eb', hills: ['#6d898e', '#4a646b', '#2c4148'], haze: '#93adaf', fog: '#58757c', mist: '#a9bfc0', floor: FLOOR.stone, tone: '#8c8c8c', dark: '#40434a', cover: '#bcc8cc', covered: 1, above: ['#a9c6cb', '#2b2320', 1], key: ['#e4f1ee', 2.5], fill: ['#ffe2c2', 0.75], lamp: '#ff9348', ash: '#1a2024' },
  // dawn on the water
  river: { sky: ['#1c3d5c', '#3f7ea6', '#a8d4dc', '#ffe3bd'], sun: [-0.3, 0.12], sunTone: '#fff0d2', hills: ['#7fb0c4', '#4f86a0', '#2b566e'], haze: '#b9dbe0', fog: '#6fa4b8', mist: '#cfe8ec', floor: FLOOR.planks, tone: '#8a6f58', dark: '#2b2019', cover: '#cfdde2', covered: 0.35, above: ['#bfe3f2', '#233844', 1.1], key: ['#ffe6c0', 2.6], fill: ['#cfeaff', 0.8], lamp: '#ffb066', ash: '#dff2f7' },
  // a high road at noon, hard light, blown snow
  road: { sky: ['#6f8fa8', '#a3bccb', '#d8e3e6', '#ffffff'], sun: [0.1, 0.5], sunTone: '#ffffff', hills: ['#b6c6cd', '#8299a4', '#566a74'], haze: '#dfe8ea', fog: '#a9bcc4', mist: '#edf4f5', floor: FLOOR.road, tone: '#8d7f72', dark: '#4b4038', cover: '#eef4f6', covered: 0.8, above: ['#e6f1f6', '#5a5048', 1.35], key: ['#ffffff', 2.4], fill: ['#fff2e0', 0.8], lamp: '#ffc07a', ash: '#ffffff' },
  // fight night
  ring: { sky: ['#05070f', '#0b1424', '#16283c', '#28506a'], sun: [-0.42, 0.34], sunTone: '#cfe0ef', hills: ['#14263a', '#0e1b2b', '#08111d'], haze: '#1c3348', fog: '#0f1d2c', mist: '#35566c', floor: FLOOR.canvas, tone: '#2f6f8c', dark: '#dfe9ec', cover: '#dfe9ec', covered: 0, above: ['#5f8aa6', '#0a0d14', 0.75], key: ['#d9f3ff', 3.1], fill: ['#ffcf9a', 0.85], lamp: '#ff8a3c', ash: '#8fb4c6' },
  // a street of stalls after dark
  market: { sky: ['#0d0b1f', '#251a3d', '#5a3550', '#c9785a'], sun: [0.38, 0.36], sunTone: '#ffe9cf', hills: ['#3d2c4a', '#2a1e38', '#171124'], haze: '#6a4250', fog: '#33233c', mist: '#7a5562', floor: FLOOR.stone, tone: '#7d6f72', dark: '#2a2230', cover: '#c4b8c4', covered: 0.35, above: ['#8f7fa8', '#2b1a16', 0.95], key: ['#ffd9b0', 2.5], fill: ['#ffc48a', 0.95], lamp: '#ff8a3c', ash: '#ffb878' },
  // bamboo at the end of the day
  bamboo: { sky: ['#1d3a2c', '#4f7f52', '#b9cf86', '#fff0b0'], sun: [-0.2, 0.2], sunTone: '#fff6cf', hills: ['#86a878', '#567d58', '#2f5340'], haze: '#b4cc94', fog: '#6f9470', mist: '#d2e2b4', floor: FLOOR.road, tone: '#7a6a4c', dark: '#38301f', cover: '#e6efdc', covered: 0.45, above: ['#cfe6b8', '#33301c', 1.15], key: ['#fff0b8', 2.7], fill: ['#e6ffd8', 0.75], lamp: '#ffb050', ash: '#5f8a3c' },
  // a frozen lake, no moon, green light in the sky
  lake: { sky: ['#04101c', '#0a3040', '#1f7a70', '#8cf0c4'], sun: [0.05, 0.62], sunTone: '#d8fff0', hills: ['#17495a', '#0f3344', '#08202e'], haze: '#2a7f80', fog: '#134350', mist: '#6cc4b8', floor: FLOOR.ice, tone: '#5fa9bd', dark: '#123c54', cover: '#e4f6fa', covered: 0.3, above: ['#8fe6d8', '#0a1e2a', 1], key: ['#d0fff0', 2.6], fill: ['#bfe0ff', 0.75], lamp: '#6affd0', ash: '#d8fff4' },
  // inside the ice
  cave: { sky: ['#020814', '#06182e', '#0d3558', '#1c6a9c'], sun: [0, -0.4], sunTone: '#0d3558', hills: ['#0c2f4e', '#08223a', '#051628'], haze: '#0f3d62', fog: '#0a2c4a', mist: '#3f8fc0', floor: FLOOR.ice, tone: '#3f86ad', dark: '#0a2740', cover: '#cfeefc', covered: 0.15, above: ['#7cc8f0', '#06121f', 0.95], key: ['#b4e6ff', 3.0], fill: ['#9fd0ff', 0.8], lamp: '#4fc0ff', ash: '#bfe8ff' },
  // the gate at the end of the road, burning
  gate: { sky: ['#120608', '#3a0e10', '#8a2a16', '#ffab4a'], sun: [0.24, 0.16], sunTone: '#ffd08a', hills: ['#5a1c16', '#371012', '#1b080b'], haze: '#a63a1c', fog: '#4a1612', mist: '#a34a2a', floor: FLOOR.embers, tone: '#3a302e', dark: '#120b0c', cover: '#584844', covered: 0.7, above: ['#c4664a', '#1a0a0a', 0.9], key: ['#ffb072', 2.7], fill: ['#ff9a6a', 0.7], lamp: '#ff6a24', ash: '#ff9a3c' },
};
/** Who is met where. */
export const HOME: Record<string, string> = { lofi: 'shrine', fud: 'shrine', dummy: 'shrine', blub: 'river', sudeng: 'road', walrus: 'ring', blast: 'lake', bear: 'cave', tryhard: 'gate', fomo: 'market', deep: 'lake', lava: 'bamboo', backup: 'cave', harder: 'gate' };

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

/** Eight people cut out of black paper with light on their shoulders: hats, topknots, raised fists. */
let cutouts: THREE.Texture | null = null;
function people() {
  if (cutouts) return cutouts;
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const x = c.getContext('2d', KEPT)!;
  for (let i = 0; i < 8; i++) {
    x.save(); x.translate((i % 4) * 256, (i >> 2) * 256); x.beginPath(); x.rect(2, 2, 252, 252); x.clip();
    const lean = [0, 5, -4, 7, -6, 3, 0, -5][i]!, wide = [84, 74, 88, 78, 70, 92, 80, 96][i]!, head = [31, 28, 30, 31, 29, 33, 28, 34][i]!, hx = 128 + lean, hy = 104, limb = (pts: [number, number][], w: number) => { x.lineWidth = w; x.lineCap = x.lineJoin = 'round'; x.beginPath(); pts.forEach((p, k) => (k ? x.lineTo(...p) : x.moveTo(...p))); x.stroke(); };
    // twice: once a little higher in the light colour, then the black over it, which leaves a lit edge
    for (const [dy, ink] of [[-4, '#6fb2d4'], [2, '#070d18']] as const) {
      x.fillStyle = x.strokeStyle = ink; x.save(); x.translate(dy < 0 ? 2.5 : 0, dy);
      x.beginPath(); x.moveTo(128 - wide, 262); x.bezierCurveTo(128 - wide, 190, 128 - wide * 0.82, 166, 128 - 34, 154); x.quadraticCurveTo(hx - 15, 148, hx - 15, 128); x.lineTo(hx + 15, 128); x.quadraticCurveTo(hx + 15, 148, 128 + 34, 154); x.bezierCurveTo(128 + wide * 0.82, 166, 128 + wide, 190, 128 + wide, 262); x.fill();
      x.beginPath(); x.ellipse(hx, hy, head * 0.86, head * 1.12, 0, 0, 7); x.fill();
      if (i === 0) { x.beginPath(); x.ellipse(hx + 3, hy - head * 1.32, 10, 13, 0.3, 0, 7); x.fill(); }
      if (i === 1) { x.beginPath(); x.moveTo(hx - 62, hy - 6); x.quadraticCurveTo(hx, hy - 30, hx + 62, hy - 6); x.lineTo(hx + 4, hy - 58); x.lineTo(hx - 4, hy - 58); x.fill(); }
      if (i === 2) { limb([[66, 182], [38, 118], [54, 52]], 25); limb([[190, 182], [222, 122], [206, 48]], 25); for (const [a, b] of [[54, 46], [206, 42]] as const) { x.beginPath(); x.arc(a, b, 16, 0, 7); x.fill(); } }
      if (i === 3) { limb([[188, 184], [214, 128], [196, 56]], 26); x.beginPath(); x.arc(195, 46, 18, 0, 7); x.fill(); }
      if (i === 4) { x.beginPath(); x.moveTo(hx - 30, hy - 14); x.quadraticCurveTo(hx, hy - 52, hx + 30, hy - 14); x.quadraticCurveTo(hx + 44, 150, hx + 38, 196); x.lineTo(hx - 38, 196); x.quadraticCurveTo(hx - 44, 150, hx - 30, hy - 14); x.fill(); }
      if (i === 5) { x.beginPath(); x.ellipse(hx, hy - 16, head * 0.95, head * 0.8, 0, Math.PI, 0); x.fill(); x.fillRect(hx - 2, hy - 20, 52, 9); }
      if (i === 6) { limb([[70, 186], [44, 140], [62, 92]], 22); x.beginPath(); x.moveTo(62, 96); x.arc(62, 90, 48, -2.5, -0.5); x.fill(); }
      if (i === 7) for (const s of [-1, 1]) { x.beginPath(); x.ellipse(hx + s * 24, hy - head, 14, 16, s * 0.5, 0, 7); x.fill(); }
      x.restore();
    }
    x.restore();
  }
  cutouts = new THREE.CanvasTexture(c); cutouts.colorSpace = THREE.SRGBColorSpace; cutouts.generateMipmaps = true; cutouts.minFilter = THREE.LinearMipmapLinearFilter; return cutouts;
}
/** Rows of them, each moving to their own beat. */
function crowd(rows: { z: number; y: number; n: number; wide: number; size: number }[], time: { value: number }, haze: string, wild: number) {
  const all = rows.flatMap((r, k) => Array.from({ length: r.n }, (_, i) => ({ x: ((i + 0.5) / r.n - 0.5) * r.wide + Math.sin(i * 12.9 + k * 4) * 0.3, y: r.y + 0.09 * Math.sin(i * 7.7 + k), z: r.z + 0.1 * Math.sin(i * 3.1), s: r.size * (0.92 + 0.16 * Math.abs(Math.sin(i * 5.3 + k * 2))), cell: (i * 5 + k * 3 + ((i * i) % 3)) % 8, far: rows.length > 1 ? k / (rows.length - 1) : 0 })));
  // back rows first: the paper has soft edges
  all.sort((a, b) => a.z - b.z);
  const geo = new THREE.PlaneGeometry(1, 1); geo.translate(0, 0.5, 0); geo.setAttribute('who', new THREE.InstancedBufferAttribute(Float32Array.from(all.flatMap((p, i) => [p.cell, i * 2.399, p.far, i % 2])), 4));
  const m = new THREE.InstancedMesh(geo, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { uMap: { value: people() }, uTime: time, uHaze: { value: new THREE.Color(haze) }, uWild: { value: wild } },
    vertexShader: 'attribute vec4 who; uniform float uTime, uWild; varying vec2 vUv; varying float vFar; void main() { vec2 q = vec2(who.w > 0.5 ? 1.0 - uv.x : uv.x, uv.y); vUv = (vec2(mod(who.x, 4.0), 1.0 - floor(who.x / 4.0)) + q * 0.98 + 0.01) / vec2(4.0, 2.0); vFar = who.z; vec3 p = position; float b = uTime * (3.0 + mod(who.y, 1.7)) + who.y; p.y += max(0.0, sin(b)) * 0.07 * uWild; p.x += sin(b * 0.5) * 0.05 * uWild * p.y; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(p, 1.0); }',
    fragmentShader: 'uniform sampler2D uMap; uniform vec3 uHaze; varying vec2 vUv; varying float vFar; void main() { vec4 t = texture2D(uMap, vUv); if (t.a < 0.04) discard; gl_FragColor = vec4(mix(t.rgb, uHaze, vFar * 0.62), t.a);\n#include <colorspace_fragment>\n}',
  }), all.length), q = new THREE.Matrix4();
  all.forEach((p, i) => { q.makeScale(p.s, p.s, 1); q.setPosition(p.x, p.y, p.z); m.setMatrixAt(i, q); }); m.frustumCulled = false; m.renderOrder = 2;
  return m;
}
let halo: THREE.Texture | null = null;
function glow(x: number, y: number, z: number, size: number, color: string, strength = 0.8) {
  if (!halo) { const c = document.createElement('canvas'); c.width = c.height = 64; const k = c.getContext('2d', KEPT)!, r = k.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, '#fff'); r.addColorStop(0.3, 'rgba(255,255,255,.45)'); r.addColorStop(1, 'rgba(255,255,255,0)'); k.fillStyle = r; k.fillRect(0, 0, 64, 64); halo = new THREE.CanvasTexture(c); }
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: halo, color, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: strength, fog: false })); s.position.set(x, y, z); s.scale.setScalar(size); s.renderOrder = 4; return s;
}

/** Everything a place owns beyond the shared stage. `copy(name)` hands out one of the loaded props. */
export function furnish(name: string, noise: { value: THREE.Texture }, time: { value: number }, copy: (prop: string, height: number, x: number, z: number, turn?: number) => THREE.Object3D | null, flame: (x: number, y: number, z: number, w: number, h: number) => THREE.Object3D): THREE.Group {
  const g = new THREE.Group(), put = (o: THREE.Object3D | null) => { if (o) g.add(o); return o; };
  const wood = new THREE.MeshLambertMaterial({ color: '#5a4334' }), rope = new THREE.MeshLambertMaterial({ color: '#c9b48a' });
  const post = (x: number, z: number, h: number, r: number, mat: THREE.Material, y = 0) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.86, r, h, 9), mat); m.position.set(x, y + h / 2, z); m.rotation.z = (Math.sin(x * 7.1) * 0.035); g.add(m); return m; };
  const line = (a: THREE.Vector3, b: THREE.Vector3, sag: number, r: number, mat: THREE.Material) => { const c = new THREE.CatmullRomCurve3(Array.from({ length: 9 }, (_, i) => a.clone().lerp(b, i / 8).add(V(0, -4 * sag * (i / 8) * (1 - i / 8), 0)))); g.add(new THREE.Mesh(new THREE.TubeGeometry(c, 24, r, 6), mat)); };
  if (name === 'river') {
    const water = new THREE.Mesh(new THREE.PlaneGeometry(160, 70), new THREE.ShaderMaterial({
      uniforms: { uN: noise, uTime: time }, vertexShader: 'varying vec3 vW; void main() { vW = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0); }',
      fragmentShader: `varying vec3 vW; uniform sampler2D uN; uniform float uTime;
        void main() {
          vec2 p = vec2(vW.x * 0.35, vW.z * 1.1); float a = texture2D(uN, p / 16.0 + vec2(uTime * 0.012, uTime * 0.006)).r, b = texture2D(uN, p / 9.0 - vec2(uTime * 0.016, 0.0)).g, far = clamp((-vW.z - 2.0) / 42.0, 0.0, 1.0);
          vec3 c = mix(vec3(0.10, 0.27, 0.37), vec3(0.66, 0.84, 0.87), pow(far, 0.6)); float r = a * 0.6 + b * 0.5;
          c = mix(c, vec3(0.05, 0.17, 0.27), smoothstep(0.42, 0.36, r) * (1.0 - far * 0.7)); c = mix(c, vec3(0.90, 0.97, 0.96), smoothstep(0.66, 0.7, r));
          // the sun lies on the water in broken pieces
          c = mix(c, vec3(1.0, 0.93, 0.78), smoothstep(0.52, 0.62, r + 0.16) * smoothstep(5.0, 0.0, abs(vW.x + 7.0 - vW.z * 0.12)) * 0.85);
          gl_FragColor = vec4(c, 1.0);
        }`,
    }));
    water.rotation.x = -Math.PI / 2; water.position.set(0, -0.32, -37.6); g.add(water);
    const xs = [-7.6, -5.1, -2.7, -0.2, 2.4, 4.7, 7.3]; xs.forEach((x, i) => { post(x, -2.35, 1.05 + (i % 3) * 0.12, 0.1, wood, -0.3); if (i) line(V(xs[i - 1]!, 0.66 + ((i - 1) % 3) * 0.1, -2.35), V(x, 0.66 + (i % 3) * 0.1, -2.35), 0.16, 0.028, rope); });
    put(copy('torii', 7.4, 3.2, -19)); for (const [x, z, h] of [[-15, -26, 9], [-19, -30, 11], [20, -30, 10], [15, -33, 9]] as const) put(copy('pine', h, x, z, x));
    for (const [x, z] of [[-4.3, -2.7], [5.9, -2.75]] as const) put(copy('stonelantern', 1.7, x, z, x));
  } else if (name === 'road') {
    const boulder = (x: number, y: number, z: number, r: number, seed: number) => {
      const geo = new THREE.IcosahedronGeometry(1, 3), p = geo.attributes.position!, v = new THREE.Vector3(), col = new Float32Array(p.count * 3);
      for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const n = 1 + 0.2 * Math.sin(v.x * 3.1 + seed) * Math.cos(v.z * 2.7 + seed * 2) + 0.12 * Math.sin(v.y * 5.3 + seed * 3) + 0.06 * Math.sin((v.x + v.z) * 9 + seed); v.multiplyScalar(n); p.setXYZ(i, v.x * 1.25, v.y * 0.8, v.z); }
      geo.computeVertexNormals(); const n = geo.attributes.normal!, a = new THREE.Color('#6c6660'), b = new THREE.Color('#f1f6f8');
      for (let i = 0; i < p.count; i++) (n.getY(i) + 0.12 * Math.sin(p.getX(i) * 9) > 0.46 ? b : a).toArray(col, i * 3);
      geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true })); m.scale.setScalar(r); m.position.set(x, y, z); m.rotation.y = seed; g.add(m);
    };
    for (const [x, y, z, r, s] of [[-7.4, 0.5, -4.2, 1.9, 1.2], [-5.2, 0.2, -3.4, 0.75, 4.1], [7.0, 0.7, -4.8, 2.3, 2.6], [4.9, 0.2, -3.5, 0.6, 7.3], [-1.6, 0.4, -9, 1.5, 5.5], [11.5, 1.6, -10, 4.2, 3.3], [-13, 1.8, -11, 4.8, 8.1]] as const) boulder(x, y, z, r, s);
    for (const [x, z, h] of [[-9.5, -8, 7.5], [9.6, -8.6, 8.5], [-4.6, -14, 8], [5.4, -15, 9], [0.8, -18, 7]] as const) put(copy('pine', h, x, z, x * 0.7));
    // the sign that says the road is closed, and what the hammer did to the fence
    for (const [x, t] of [[1.7, 0.08], [2.9, -0.22]] as const) post(x, -3.1, 1.5, 0.07, wood).rotation.z = t;
    const board = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.42, 0.07), new THREE.MeshLambertMaterial({ color: '#8a6a4c' })); board.position.set(2.25, 1.22, -3.02); board.rotation.z = -0.13; g.add(board);
    const red = new THREE.MeshLambertMaterial({ color: '#b2432e' }); for (const a of [0.78, -0.78]) { const s = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.09, 0.02), red); s.position.set(2.25, 1.22, -2.975); s.rotation.z = a - 0.13; g.add(s); }
  } else if (name === 'ring') {
    const pad = [new THREE.MeshLambertMaterial({ color: '#d8482f' }), new THREE.MeshLambertMaterial({ color: '#2f8fd8' })], steel = new THREE.MeshLambertMaterial({ color: '#b9c6cf' }), ropes = ['#e9eef2', '#d8482f', '#e9eef2'].map((c) => new THREE.MeshLambertMaterial({ color: c }));
    // a square ring: four square posts, ropes pulled straight along the back and down both sides, a skirt round the edge
    const box = (w: number, h: number, d: number, x: number, y: number, z: number, mat: THREE.Material) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); g.add(m); return m; };
    const X = 5.7, back = -2.5, front = 2.9, rope3 = [0.62, 1.06, 1.5];
    for (const [x, z, p] of [[-X, back, 0], [X, back, 1], [-X, front, 1], [X, front, 0]] as const) { box(0.2, 1.95, 0.2, x, 0.975, z, steel); for (const y of rope3) box(0.36, 0.3, 0.36, x, y, z, pad[p]!); }
    ropes.forEach((m, i) => { const y = rope3[i]!; box(X * 2, 0.07, 0.07, 0, y, back, m); });
    for (const x of [-3.1, 0, 3.1]) box(0.06, 0.95, 0.05, x, 1.06, back, ropes[0]!);
    const skirt = new THREE.MeshLambertMaterial({ color: '#1b4a66' }), trim = new THREE.MeshLambertMaterial({ color: '#e9eef2' });
    box(X * 2 + 0.9, 0.09, 0.12, 0, 0.02, back - 0.42, trim); for (const x of [-X - 0.45, X + 0.45]) { box(0.12, 0.09, front - back + 0.9, x, 0.02, (front + back) / 2, trim); box(0.06, 0.8, front - back + 0.9, x + Math.sign(x) * 0.08, -0.4, (front + back) / 2, skirt); }
    // the crowd: they stand lower than the ring, row behind row up into the smoke
    g.add(crowd([{ z: -4.3, y: -0.35, n: 13, wide: 17, size: 1.75 }, { z: -5.5, y: 0.1, n: 17, wide: 21, size: 1.75 }, { z: -6.9, y: 0.62, n: 20, wide: 25, size: 1.75 }, { z: -8.4, y: 1.2, n: 24, wide: 30, size: 1.75 }, { z: -10, y: 1.85, n: 28, wide: 35, size: 1.75 }], time, '#2f6480', 1));
    // light standing in the smoke
    for (const [x, t] of [[-4.6, 0.24], [0, 0], [4.6, -0.24]] as const) { const c = new THREE.Mesh(new THREE.ConeGeometry(2.6, 9, 28, 1, true), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'varying vec2 vUv; void main() { float a = pow(vUv.y, 1.6) * 0.17; gl_FragColor = vec4(vec3(0.62, 0.84, 0.95) * a, 1.0); }' })); c.position.set(x, 4.5, -3.6); c.rotation.z = t; c.renderOrder = 4; g.add(c); }
    for (const x of [-9.4, 9.4]) put(copy('stonelantern', 2.1, x, -4.4, x));
  } else if (name === 'market') {
    const cloth = ['#c8402e', '#2c6fa8', '#e0a63a', '#3d8a68', '#b8527a', '#c8402e'].map((c) => new THREE.MeshLambertMaterial({ color: c, side: THREE.DoubleSide })), pale = new THREE.MeshLambertMaterial({ color: '#efe2cc', side: THREE.DoubleSide }), dark = new THREE.MeshLambertMaterial({ color: '#3a2a26' });
    const box = (w: number, h: number, d: number, x: number, y: number, z: number, mat: THREE.Material, rx = 0) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); m.rotation.x = rx; g.add(m); return m; };
    const fruit = [new THREE.MeshLambertMaterial({ color: '#3f9a56' }), new THREE.MeshLambertMaterial({ color: '#ff8a4a' }), new THREE.MeshLambertMaterial({ color: '#e2444e' })], ball = new THREE.SphereGeometry(0.13, 10, 8);
    [[-8.8, -5.0], [-5.1, -5.4], [-1.5, -5.7], [2.2, -5.6], [5.9, -5.2], [9.6, -5.0]].forEach(([x, z], i) => {
      const w = 2.9, c = cloth[i]!;
      box(w, 0.85, 0.9, x!, 0.42, z!, dark); box(w + 0.1, 0.07, 1.05, x!, 0.88, z!, wood);
      for (const s of [-1, 1]) box(0.09, 2.6, 0.09, x! + s * (w / 2 - 0.05), 1.3, z! + 0.42, wood);
      // the awning is strips of two cloths with a hanging edge
      for (let k = 0; k < 6; k++) { const m = k % 2 ? pale : c, q = x! - w / 2 + (k + 0.5) * (w / 6) ; box(w / 6, 0.03, 1.55, q, 2.55, z! + 0.32, m, 0.42); box(w / 6 - 0.03, 0.26 + (k % 3) * 0.03, 0.02, q, 2.12, z! + 1.02, m); }
      for (let k = 0; k < 13; k++) { const m = new THREE.Mesh(ball, fruit[(i + (k > 8 ? 1 : 0)) % 3]!); m.position.set(x! - 1.1 + (k % 9) * 0.27 + (k > 8 ? 0.13 : 0), 1.03 + (k > 8 ? 0.2 : 0), z! + 0.2); m.scale.setScalar(i % 3 ? 1 : 1.35); g.add(m); }
      const l = put(copy('paperlantern', 0.62, x! - 0.9, z! + 1.05, i)); if (l) l.position.y = 1.5; g.add(glow(x! - 0.9, 1.8, z! + 1.1, 2.4, '#ff8a3c', 0.75), glow(x!, 1.4, z! - 0.2, 3.6, '#ff9a4c', 0.5));
      // a tall banner between stalls
      if (i % 2) { post(x! + 1.85, z! + 0.7, 4.2, 0.05, wood); const f = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 2.5), c); f.position.set(x! + 2.2, 2.75, z! + 0.7); g.add(f); const mark = new THREE.Mesh(new THREE.CircleGeometry(0.18, 20), pale); mark.position.set(x! + 2.2, 3.3, z! + 0.72); g.add(mark); }
    });
    for (const [a, b, n] of [[V(-12, 5.6, -7), V(0.5, 5.0, -7.4), 7], [V(-0.5, 5.2, -7.6), V(12, 5.7, -7), 7]] as const) { line(a, b, 1.1, 0.02, dark); for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, p = a.clone().lerp(b, t).add(V(0, -4.4 * t * (1 - t), 0)), o = put(copy('paperlantern', 0.72, p.x, p.z, i)); if (o) o.position.y = p.y - 0.72; g.add(glow(p.x, p.y - 0.36, p.z + 0.2, 2.1, '#ff7a30', 0.7)); } }
    // the buyers, on the far side of the stalls
    g.add(crowd([{ z: -6.4, y: 0.15, n: 13, wide: 25, size: 1.85 }, { z: -8.6, y: 0.1, n: 15, wide: 28, size: 2.1 }], time, '#6a4250', 0.4));
    // roofs behind them
    for (const [x, z, w, h] of [[-13, -13, 9, 5], [-3, -15, 10, 6.4], [8, -14, 9, 5.4], [18, -16, 10, 6.6]] as const) { box(w, h, 4, x, h / 2, z, dark); const r = new THREE.Mesh(new THREE.ConeGeometry(w * 0.82, 2.4, 4), new THREE.MeshLambertMaterial({ color: '#2a2436' })); r.rotation.y = Math.PI / 4; r.scale.z = 0.6; r.position.set(x, h + 1.1, z); g.add(r); for (const k of [-0.28, 0, 0.28]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.2), new THREE.MeshBasicMaterial({ color: '#ffb868' })); m.position.set(x + k * w, h * 0.62, z + 2.02); g.add(m); } }
  } else if (name === 'bamboo') {
    const c = document.createElement('canvas'); c.width = 32; c.height = 128; const k = c.getContext('2d', KEPT)!; const s = k.createLinearGradient(0, 0, 32, 0); s.addColorStop(0, '#4c7a34'); s.addColorStop(0.45, '#a9cf62'); s.addColorStop(1, '#3f6a2e'); k.fillStyle = s; k.fillRect(0, 0, 32, 128); k.fillStyle = '#e6f2b0'; k.fillRect(0, 0, 32, 7); k.fillStyle = '#2c4a1f'; k.fillRect(0, 7, 32, 6);
    const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.wrapS = map.wrapT = THREE.RepeatWrapping; map.repeat.set(1, 18);
    const n = 170, stalk = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.085, 0.11, 13, 8, 1, true), new THREE.MeshLambertMaterial({ map }), n), leafGeo = new THREE.BufferGeometry(), q = new THREE.Matrix4(), e = new THREE.Euler(), tint = new THREE.Color(), r = (i: number, a: number) => { const v = Math.sin(i * a) * 43758.5; return v - Math.floor(v); };
    leafGeo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0.11, -0.34, 0.03, -0.09, -0.36, 0, 0.02, -1.05, 0.05], 3)); leafGeo.setIndex([0, 2, 1, 1, 2, 3]); leafGeo.computeVertexNormals();
    const leaves = new THREE.InstancedMesh(leafGeo, new THREE.MeshLambertMaterial({ color: '#ffffff', side: THREE.DoubleSide }), 1300);
    for (let i = 0; i < n; i++) {
      const z = -3.1 - r(i, 12.99) ** 1.3 * 17, x = (r(i, 78.23) - 0.5) * (18 - z * 1.7), lean = (r(i, 3.17) - 0.5) * 0.14, fat = 0.75 + r(i, 9.1) * 0.8;
      q.makeRotationFromEuler(e.set(0, r(i, 5.5) * 6, lean)); q.scale(V(fat, 1, fat)); q.setPosition(x, 6.2, z); stalk.setMatrixAt(i, q); stalk.setColorAt(i, tint.setHSL(0.22 + r(i, 2.2) * 0.07, 0.35, 0.62 + r(i, 8.8) * 0.28));
    }
    for (let i = 0; i < 1300; i++) { const z = -2.7 - r(i, 4.71) * 13, x = (r(i, 6.13) - 0.5) * (17 - z * 1.7), y = 3.1 + r(i, 7.77) * 4.6 - z * 0.05; q.makeRotationFromEuler(e.set((r(i, 1.3) - 0.5) * 0.8, r(i, 2.9) * 6.3, (r(i, 3.3) - 0.5) * 2.1)); q.scale(V(1.25, 0.9, 1)); q.setPosition(x, y, z); leaves.setMatrixAt(i, q); leaves.setColorAt(i, tint.setHSL(0.21 + r(i, 9.9) * 0.1, 0.5, 0.26 + r(i, 1.7) * 0.3)); }
    g.add(stalk, leaves);
    // light coming down between them
    for (const [x, t, w] of [[-5.5, 0.32, 1.1], [-1.2, 0.3, 1.7], [3.6, 0.34, 0.9], [6.8, 0.3, 1.4]] as const) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, 13), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'varying vec2 vUv; void main() { float a = smoothstep(0.0, 0.3, vUv.x) * smoothstep(1.0, 0.6, vUv.x) * smoothstep(0.0, 0.5, vUv.y) * 0.2; gl_FragColor = vec4(vec3(1.0, 0.95, 0.65) * a, 1.0); }' })); m.position.set(x, 4.4, -4.6); m.rotation.z = -t; m.renderOrder = 4; g.add(m); }
    for (const [x, z] of [[-4.7, -3.0], [4.4, -3.1]] as const) { put(copy('stonelantern', 1.8, x, z, x)); g.add(glow(x, 1.2, z + 0.2, 1.7, '#ff9a40', 0.8)); }
    // a rope fence somebody has walked through
    for (const x of [-7.6, -5.9, 5.6, 7.4]) post(x, -2.6, 0.95, 0.06, wood); line(V(-7.6, 0.78, -2.6), V(-5.9, 0.78, -2.6), 0.12, 0.024, rope); line(V(5.6, 0.78, -2.6), V(7.4, 0.78, -2.6), 0.12, 0.024, rope); line(V(-5.9, 0.78, -2.6), V(-4.9, 0.03, -2.2), 0.05, 0.024, rope);
  } else if (name === 'lake' || name === 'cave') {
    const inside = name === 'cave', ice = new THREE.MeshLambertMaterial({ color: inside ? '#6fb8de' : '#a5dcea', flatShading: true }), snow = new THREE.MeshLambertMaterial({ color: '#eefaff', flatShading: true });
    const slab = (x: number, z: number, w: number, h: number, t: number) => { const geo = new THREE.BoxGeometry(w, h, 0.5 + w * 0.2, 3, 2, 1), p = geo.attributes.position!; for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) + 0.16 * Math.sin(p.getY(i) * 5 + x * 3), p.getY(i) * (1 + 0.2 * Math.sin(p.getX(i) * 4 + x)), p.getZ(i)); geo.computeVertexNormals(); const m = new THREE.Mesh(geo, ice); m.position.set(x, h * 0.3, z); m.rotation.set(0.1, x, t); g.add(m); };
    for (const [x, z, w, h, t] of [[-7.5, -3.6, 1.9, 1.6, 0.35], [-6.0, -3.1, 1.0, 0.9, -0.3], [-3.0, -3.5, 1.1, 0.5, 0.2], [5.2, -3.4, 1.3, 1.1, -0.4], [7.2, -4.0, 2.3, 2.0, 0.28], [0.8, -4.6, 1.3, 0.5, -0.12]] as const) slab(x, z, w, h, t);
    if (inside) {
      const spike = (x: number, y: number, z: number, r: number, h: number, up: boolean) => { const geo = new THREE.ConeGeometry(r, h, 7, 4), p = geo.attributes.position!; for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) + 0.13 * r * Math.sin(p.getY(i) * 3 + x)); geo.computeVertexNormals(); const m = new THREE.Mesh(geo, (Math.abs(x * 7) | 0) % 4 ? ice : snow); m.position.set(x, up ? h / 2 - 0.1 : y - h / 2, z); if (!up) m.rotation.x = Math.PI; g.add(m); };
      for (let i = 0; i < 46; i++) { const a = Math.sin(i * 12.9898) * 43758.5, r = a - Math.floor(a), z = -3.4 - r * 10; spike(-13 + (i / 45) * 26 + Math.sin(i * 7) * 0.4, 5.1 + r * 2.8, z, 0.14 + 0.3 * r, 0.9 + 2.6 * Math.abs(Math.sin(i * 3.7)), false); }
      for (const [x, z, r, h] of [[-9.5, -6, 1.3, 7.5], [-5.4, -8, 0.8, 4.2], [8.8, -6.4, 1.4, 8], [4.9, -8.6, 0.9, 5], [0.4, -11, 1.5, 7]] as const) { spike(x, 0, z, r, h, true); spike(x + 0.2, 8.6, z, r, 5.2, false); }
      // whoever did not wake up
      const block = new THREE.MeshPhongMaterial({ color: '#8fd6f6', transparent: true, opacity: 0.42, shininess: 90, flatShading: true, depthWrite: false }), who = crowd([{ z: -5.4, y: 0, n: 3, wide: 9.6, size: 1.9 }], time, '#0f3d62', 0); g.add(who);
      for (const x of [-3.2, 0, 3.2]) { const m = new THREE.Mesh(new THREE.BoxGeometry(1.75, 2.5, 1.2, 2, 3, 2), block); m.position.set(x + Math.sin(x) * 0.1, 1.2, -5.3); m.rotation.y = x * 0.1; m.renderOrder = 3; g.add(m); }
      for (const [x, y, z, k] of [[-6.5, 2, -7, 7], [6.5, 2.4, -7.5, 8], [0, 3.6, -11, 13]] as const) g.add(glow(x, y, z, k, '#3fb4ff', 0.42));
      const wall = new THREE.Mesh(new THREE.PlaneGeometry(90, 40), new THREE.ShaderMaterial({ uniforms: { uN: noise }, vertexShader: 'varying vec2 vP; void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'varying vec2 vP; uniform sampler2D uN; void main() { float a = texture2D(uN, vec2(vP.x * 0.02, vP.y * 0.006)).r, b = texture2D(uN, vP * 0.03).g; vec3 c = mix(vec3(0.02, 0.09, 0.17), vec3(0.08, 0.32, 0.5), smoothstep(0.38, 0.44, a)); c = mix(c, vec3(0.25, 0.62, 0.82), smoothstep(0.56, 0.6, a + (b - 0.5) * 0.12)); gl_FragColor = vec4(mix(c, vec3(0.02, 0.06, 0.12), smoothstep(4.0, 15.0, abs(vP.y + 8.0))), 1.0); }' })); wall.position.set(0, 12, -17); g.add(wall);
    } else {
      put(copy('torii', 6.6, -3.4, -13))?.rotateZ(0.09); for (const [x, z, h] of [[-13, -13, 8], [-17, -17, 10], [12, -12, 8], [16, -16, 10], [9, -20, 9], [-8, -21, 9]] as const) put(copy('pine', h, x, z, x));
      // the light in the sky: curtains that never hold still
      const sky = new THREE.Mesh(new THREE.PlaneGeometry(230, 62), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uN: noise, uTime: time }, vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: `varying vec2 vUv; uniform sampler2D uN; uniform float uTime;
        float veil(float seed, float y0) { float w = texture2D(uN, vec2(vUv.x * 0.32 + seed, uTime * 0.0035 + seed)).r * 0.5 + 0.06 * sin(vUv.x * 21.0 + uTime * 0.22 + seed * 9.0); float d = vUv.y - y0 - w; float ray = 0.45 + 0.55 * texture2D(uN, vec2(vUv.x * 2.6 + seed + uTime * 0.004, 0.3)).g; return smoothstep(-0.015, 0.02, d) * exp(-max(d, 0.0) * 6.5) * ray; }
        void main() { float a = veil(0.1, 0.12), b = veil(0.57, 0.26); vec3 c = vec3(0.2, 1.0, 0.62) * a + vec3(0.25, 0.7, 1.0) * b * 0.7; gl_FragColor = vec4(c * 0.75 * smoothstep(0.0, 0.12, vUv.x) * smoothstep(1.0, 0.88, vUv.x), 1.0); }` })); sky.position.set(0, 40, -135); sky.renderOrder = -8.5; g.add(sky);
    }
  } else if (name === 'gate') {
    put(copy('torii', 8.6, 0, -8.6)); put(copy('torii', 6.4, 0, -17));
    for (const [x, y, z, w, h] of [[-3.35, 0, -8.3, 1.8, 4.6], [3.35, 0, -8.3, 1.9, 5.2], [-2.2, 6.6, -8.4, 1.6, 2.4], [0.7, 6.9, -8.4, 2.1, 2.9], [3.1, 6.7, -8.4, 1.5, 2.1], [-7.4, -0.1, -5.6, 1.5, 2.2], [7.9, -0.1, -6.2, 1.9, 2.8], [-11, 0, -9, 2.4, 4], [12, 0, -10, 2.8, 4.6]] as const) g.add(flame(x, y, z, w, h));
    for (const [x, z] of [[-4.9, -3.3], [4.9, -3.3]] as const) put(copy('stonelantern', 1.9, x, z, x));
  }
  return g;
}
