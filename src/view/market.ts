// The night market: six stalls, six trades, and the street behind them. All of it is shaped here and painted here, on one sheet of
// paper that every surface takes its piece from, so the whole street is a handful of draw calls.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { KEPT, dice } from './brush';

const INK = '#1a1016', CELL = 512;
type Cell = 'plank' | 'beam' | 'crate' | 'red' | 'blue' | 'gold' | 'green' | 'tiles' | 'house' | 'skin' | 'weave' | 'glaze' | 'fish' | 'banners' | 'noren' | 'plain';
const AT: Cell[] = ['plank', 'beam', 'crate', 'red', 'blue', 'gold', 'green', 'tiles', 'house', 'skin', 'weave', 'glaze', 'fish', 'banners', 'noren', 'plain'];

let sheet: THREE.Texture | null = null;
/** The sheet: four by four pieces, each painted to its own edge. */
function painted() {
  if (sheet) return sheet;
  const c = document.createElement('canvas'); c.width = c.height = CELL * 4; const x = c.getContext('2d', KEPT)!, r = dice(41), N = CELL;
  const cell = (name: Cell, paint: () => void) => { const i = AT.indexOf(name); x.save(); x.translate((i % 4) * N, (i >> 2) * N); x.beginPath(); x.rect(0, 0, N, N); x.clip(); paint(); x.restore(); };
  const fill = (color: string, a = 0, b = 0, w = N, h = N) => { x.fillStyle = color; x.fillRect(a, b, w, h); };
  /** A line by hand: it swells, and it never runs quite straight. */
  const stroke = (color: string, w: number, ...p: [number, number][]) => {
    x.strokeStyle = color; x.lineCap = x.lineJoin = 'round';
    for (let i = 1; i < p.length; i++) { const [a, b] = p[i - 1]!, [d, e] = p[i]!, n = Math.max(2, Math.hypot(d - a, e - b) / 40); let u = a, v = b; for (let k = 1; k <= n; k++) { const t = k / n, s = a + (d - a) * t + (r() - 0.5) * w * 0.5, q = b + (e - b) * t + (r() - 0.5) * w * 0.5; x.lineWidth = w * (0.65 + r() * 0.6); x.beginPath(); x.moveTo(u, v); x.lineTo(s, q); x.stroke(); u = s; v = q; } }
  };
  /** Dry brush along x: the grain of everything. */
  const grain = (color: string, n: number, a: number, b: number, w: number, h: number, fat = 3) => { x.globalAlpha = 0.5; for (let i = 0; i < n; i++) { const y = b + r() * h, s = a + r() * w * 0.8, l = w * (0.1 + r() * 0.5); stroke(color, 1 + r() * fat, [s, y], [Math.min(a + w, s + l), y + (r() - 0.5) * 8]); } x.globalAlpha = 1; };
  cell('plank', () => { for (let i = 0; i < 4; i++) { const y = i * 128; fill(['#8a5c3c', '#7a4f34', '#966644', '#815539'][i]!, 0, y, N, 128); grain('#5a3725', 16, 0, y + 8, N, 112); grain('#b98560', 9, 0, y + 6, N, 60, 2); fill('#b98259', 0, y, N, 7); stroke(INK, 8, [0, y + 126], [N, y + 126]); for (const k of [22, N - 22]) { x.fillStyle = INK; x.beginPath(); x.arc(k, y + 62 + r() * 8, 6, 0, 7); x.fill(); } if (r() < 0.8) { const k = 90 + r() * 330; for (let q = 0; q < 3; q++) { x.strokeStyle = '#54321f'; x.lineWidth = 3; x.beginPath(); x.ellipse(k, y + 64, 9 + q * 12, 5 + q * 7, 0, 0, 7); x.stroke(); } } } });
  cell('beam', () => { fill('#6b442d'); grain('#40271a', 46, 0, 0, N, N, 5); grain('#9a6a48', 22, 0, 0, N, N * 0.4, 4); stroke(INK, 12, [0, 4], [N, 4]); stroke(INK, 12, [0, N - 4], [N, N - 4]); });
  cell('crate', () => { fill('#2a1a14'); for (let i = 0; i < 4; i++) { const y = 26 + i * 122; fill(['#b98a5a', '#a97a4d', '#c29362', '#b08253'][i]!, 0, y, N, 100); grain('#7d5636', 14, 0, y + 6, N, 90); fill('#dcb283', 0, y, N, 6); stroke(INK, 6, [0, y + 100], [N, y + 100]); } for (const k of [0, N - 66]) { fill('#946741', k, 0, 66, N); grain('#6a4529', 10, k + 4, 0, 58, N, 2); stroke(INK, 7, [k + (k ? 0 : 66), 0], [k + (k ? 0 : 66), N]); for (let i = 0; i < 4; i++) { x.fillStyle = INK; x.beginPath(); x.arc(k + 33, 76 + i * 122, 7, 0, 7); x.fill(); } }
    // the stamp of the house: a coin with a square hole
    x.globalAlpha = 0.75; x.strokeStyle = '#a3261c'; x.lineWidth = 15; x.beginPath(); x.arc(N / 2, N / 2 + 6, 84, 0, 7); x.stroke(); x.lineWidth = 12; x.strokeRect(N / 2 - 27, N / 2 - 21, 54, 54); x.globalAlpha = 1; });
  const awning = (name: Cell, a: string, b: string, shade: string) => cell(name, () => { for (let i = 0; i < 8; i++) { const w = N / 8; fill(i % 2 ? '#f0e3c8' : a, i * w, 0, w + 1, N); x.globalAlpha = 0.55; fill(i % 2 ? '#fff7e2' : b, i * w + 5, 0, w * 0.26, N); x.globalAlpha = 0.35; fill(i % 2 ? '#c2a98a' : shade, i * w + w * 0.68, 0, w * 0.32, N); x.globalAlpha = 1; }
    for (let i = 0; i < 26; i++) { x.globalAlpha = 0.16; const k = r() * N; stroke('#3a1c1c', 3 + r() * 5, [k, r() * N * 0.6], [k + (r() - 0.5) * 20, N * (0.7 + r() * 0.3)]); } x.globalAlpha = 1; });
  awning('red', '#c23a2a', '#e8604a', '#7a1a1a'); awning('blue', '#25598c', '#4a8cc2', '#132c52'); awning('gold', '#d9922c', '#f5bd57', '#8c4e14'); awning('green', '#3a7a58', '#66a97e', '#1c4434');
  cell('tiles', () => { fill('#232338'); for (let q = 0; q < 8; q++) for (let k = -1; k < 9; k++) { const a = k * 64 + (q % 2) * 32, b = q * 64, t = ['#474c6c', '#3e4260', '#525779', '#393c58'][Math.floor(r() * 4)]!; x.fillStyle = INK; x.beginPath(); x.moveTo(a, b - 10); x.lineTo(a + 64, b - 10); x.lineTo(a + 64, b + 40); x.quadraticCurveTo(a + 32, b + 84, a, b + 40); x.fill(); x.fillStyle = t; x.beginPath(); x.moveTo(a + 4, b - 10); x.lineTo(a + 60, b - 10); x.lineTo(a + 60, b + 36); x.quadraticCurveTo(a + 32, b + 74, a + 4, b + 36); x.fill(); x.strokeStyle = '#8f97b8'; x.lineWidth = 4; x.beginPath(); x.moveTo(a + 10, b + 38); x.quadraticCurveTo(a + 32, b + 66, a + 54, b + 38); x.stroke(); } });
  cell('house', () => { fill('#5c4550'); grain('#49353f', 30, 0, 0, N, N, 14); grain('#755a66', 14, 0, 0, N, 200, 10);
    // shoji with the light on inside, and somebody walking past it
    const win = (a: number, b: number, w: number, h: number, nx: number, ny: number) => { const l = x.createLinearGradient(0, b, 0, b + h); l.addColorStop(0, '#ffe2a0'); l.addColorStop(1, '#f08f3c'); x.fillStyle = l; x.fillRect(a, b, w, h); for (let i = 0; i <= nx; i++) stroke(INK, i % nx ? 6 : 14, [a + (w * i) / nx, b], [a + (w * i) / nx, b + h]); for (let i = 0; i <= ny; i++) stroke(INK, i % ny ? 6 : 14, [a, b + (h * i) / ny], [a + w, b + (h * i) / ny]); };
    win(52, 70, 180, 170, 4, 3); x.fillStyle = 'rgba(70,24,18,.72)'; x.beginPath(); x.ellipse(150, 160, 20, 24, 0, 0, 7); x.fill(); x.beginPath(); x.moveTo(108, 234); x.quadraticCurveTo(150, 170, 194, 234); x.fill(); win(290, 70, 170, 170, 4, 3); win(290, 330, 170, 176, 3, 4);
    // slats of a sliding door
    fill('#33202a', 48, 326, 188, N); for (let i = 0; i < 9; i++) { fill('#6f4a38', 56 + i * 20, 330, 11, N); stroke(INK, 3, [68 + i * 20, 330], [68 + i * 20, N]); }
    for (const y of [22, 284]) { fill('#3a2420', 0, y, N, 30); grain('#6a4636', 8, 0, y, N, 24, 3); stroke(INK, 6, [0, y + 30], [N, y + 30]); } for (const k of [0, 246, N - 24]) { fill('#3a2420', k, 0, 26, N); stroke(INK, 5, [k + 26, 0], [k + 26, N]); } });
  cell('skin', () => { const l = x.createLinearGradient(0, 0, 0, N); l.addColorStop(0, '#ffffff'); l.addColorStop(0.45, '#f1f1f1'); l.addColorStop(0.75, '#b5a5b0'); l.addColorStop(1, '#6d5a6c'); x.fillStyle = l; x.fillRect(0, 0, N, N); for (let i = 0; i < 260; i++) { x.globalAlpha = 0.12; x.fillStyle = r() < 0.5 ? '#5a3040' : '#fff'; x.beginPath(); x.arc(r() * N, r() * N, 2 + r() * 5, 0, 7); x.fill(); } x.globalAlpha = 0.95; x.fillStyle = '#fff'; x.beginPath(); x.ellipse(N * 0.62, 130, 34, 46, 0.4, 0, 7); x.ellipse(N * 0.12, 130, 34, 46, 0.4, 0, 7); x.fill(); x.globalAlpha = 1; });
  cell('weave', () => { fill('#6e4a28'); for (let q = 0; q < 16; q++) for (let k = 0; k < 16; k++) { const a = k * 32, b = q * 32, up = (q + k) % 2; x.fillStyle = up ? '#d9ae6c' : '#b78848'; x.beginPath(); x.roundRect(a + 2, b + 3, 29, 26, 8); x.fill(); x.fillStyle = up ? '#f0cf94' : '#cf9f5c'; x.fillRect(a + 6, b + 6, 21, 5); } });
  cell('glaze', () => { const l = x.createLinearGradient(0, 0, N, 0); l.addColorStop(0, '#d8d2cf'); l.addColorStop(0.3, '#ffffff'); l.addColorStop(0.62, '#e4dedb'); l.addColorStop(1, '#8d8490'); x.fillStyle = l; x.fillRect(0, 0, N, N); for (let k = 0; k < 8; k++) { x.strokeStyle = '#2b4a80'; x.lineWidth = 9; x.beginPath(); x.arc(k * 64 + 32, 270, 25, Math.PI, 0); x.stroke(); x.lineWidth = 6; x.beginPath(); x.arc(k * 64 + 32, 270, 13, Math.PI, 0); x.stroke(); } for (const y of [196, 286, 306]) stroke('#2b4a80', 9, [0, y], [N, y]); });
  cell('fish', () => { const l = x.createLinearGradient(0, 0, 0, N); l.addColorStop(0, '#2d5d86'); l.addColorStop(0.42, '#6fa9c6'); l.addColorStop(0.55, '#e6f2f2'); l.addColorStop(1, '#ffffff'); x.fillStyle = l; x.fillRect(0, 0, N, N); x.strokeStyle = 'rgba(20,50,80,.4)'; x.lineWidth = 4; for (let q = 0; q < 6; q++) for (let k = 0; k < 13; k++) { x.beginPath(); x.arc(k * 40 + (q % 2) * 20, 60 + q * 36, 20, 0.2, Math.PI - 0.2); x.stroke(); } });
  // four tall flags side by side: a coin, candles going up, a wave, a fish
  cell('banners', () => { [['#b32a22', '#f5e6c6'], ['#f0e2c4', '#1f1a26'], ['#1f4f80', '#f0f6fa'], ['#d08a24', '#1f1a26']].forEach(([a, b], i) => { x.save(); x.translate(i * 128, 0); x.beginPath(); x.rect(0, 0, 128, N); x.clip(); fill(a!, 0, 0, 128, N); grain(b!, 7, 0, 0, 128, N, 2); fill(b!, 0, 0, 128, 14); fill(b!, 0, N - 20, 128, 8); x.fillStyle = x.strokeStyle = b!; x.lineCap = 'round';
    if (i === 0) for (const y of [120, 262, 404]) { x.lineWidth = 15; x.beginPath(); x.arc(64, y, 40, 0, 7); x.stroke(); x.fillRect(50, y - 14, 28, 28); }
    if (i === 1) [[34, 380, 70], [64, 300, 90], [94, 180, 120], [40, 120, 0]].forEach(([k, y, h], n) => { if (!h) return; x.fillStyle = n === 1 ? '#c5382a' : '#2f7d55'; x.fillRect(k! - 12, y!, 24, h!); x.fillRect(k! - 3, y! - 26, 6, h! + 52); });
    if (i === 2) for (const y of [110, 230, 350, 470]) for (let q = 0; q < 3; q++) { x.lineWidth = 9; x.beginPath(); x.arc(64, y, 54 - q * 18, Math.PI, 0); x.stroke(); }
    if (i === 3) for (const y of [150, 350]) { x.beginPath(); x.ellipse(64, y, 28, 66, 0, 0, 7); x.fill(); x.beginPath(); x.moveTo(64, y + 48); x.lineTo(28, y + 104); x.lineTo(100, y + 104); x.fill(); x.fillStyle = a!; x.beginPath(); x.arc(74, y - 36, 7, 0, 7); x.fill(); x.lineWidth = 6; x.strokeStyle = a!; for (const q of [-6, 14, 34]) { x.beginPath(); x.arc(64, y + q, 18, 0.3, 2.84); x.stroke(); } x.fillStyle = b!; }
    x.restore(); }); });
  // a shop curtain in four strips with the crest of the house across them
  cell('noren', () => { fill('#1d3f68'); grain('#2f6296', 22, 0, 0, N, N, 9); x.strokeStyle = '#f2ead6'; x.lineWidth = 26; x.beginPath(); x.arc(N / 2, 236, 118, 0, 7); x.stroke(); x.fillStyle = '#f2ead6'; for (let i = 0; i < 3; i++) { x.save(); x.translate(N / 2, 236); x.rotate((i * Math.PI * 2) / 3); x.beginPath(); x.ellipse(0, -48, 25, 44, 0, 0, 7); x.fill(); x.restore(); } fill('#f2ead6', 0, N - 40, N, 10); for (const k of [128, 256, 384]) { x.clearRect(k - 4, 70 + r() * 20, 8, N); stroke(INK, 4, [k - 6, 90], [k - 6, N]); stroke(INK, 4, [k + 6, 90], [k + 6, N]); } });
  cell('plain', () => { const l = x.createLinearGradient(0, 0, 0, N); l.addColorStop(0, '#ffffff'); l.addColorStop(1, '#b9adb8'); x.fillStyle = l; x.fillRect(0, 0, N, N); grain('#8a7a86', 26, 0, 0, N, N, 7); });
  sheet = new THREE.CanvasTexture(c); sheet.colorSpace = THREE.SRGBColorSpace; sheet.anisotropy = 4; return sheet;
}

const T = new THREE.Object3D();
/** Collects pieces and makes one mesh of them. */
class Heap {
  private solid: THREE.BufferGeometry[] = []; private cloth: THREE.BufferGeometry[] = [];
  add(geo: THREE.BufferGeometry, cell: Cell, at: [number, number, number], { tint = '#ffffff', turn = [0, 0, 0], size = 1, part = [0, 0, 1, 1], cloth = false }: { tint?: string; turn?: [number, number, number]; size?: number | [number, number, number]; /** Which piece of the cell: left, top, width, height. */ part?: [number, number, number, number]; cloth?: boolean } = {}) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone(); T.position.set(...at); T.rotation.set(...turn); if (typeof size === 'number') T.scale.setScalar(size); else T.scale.set(...size); T.updateMatrix(); g.applyMatrix4(T.matrix);
    const i = AT.indexOf(cell), uv = g.getAttribute('uv') as THREE.BufferAttribute, n = uv.count, c = new THREE.Color(tint), color = new Float32Array(n * 3), e = 0.006;
    for (let k = 0; k < n; k++) { const u = part[0] + THREE.MathUtils.clamp(uv.getX(k), e, 1 - e) * part[2], v = part[1] + (1 - THREE.MathUtils.clamp(uv.getY(k), e, 1 - e)) * part[3]; uv.setXY(k, ((i % 4) + u) / 4, 1 - ((i >> 2) + v) / 4); color.set([c.r, c.g, c.b], k * 3); }
    g.setAttribute('color', new THREE.BufferAttribute(color, 3)); for (const name of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(name)) g.deleteAttribute(name); (cloth ? this.cloth : this.solid).push(g); return this;
  }
  meshes() {
    const map = painted(), out: THREE.Mesh[] = [];
    if (this.solid.length) out.push(new THREE.Mesh(mergeGeometries(this.solid)!, new THREE.MeshLambertMaterial({ map, vertexColors: true })));
    if (this.cloth.length) out.push(new THREE.Mesh(mergeGeometries(this.cloth)!, new THREE.MeshLambertMaterial({ map, vertexColors: true, side: THREE.DoubleSide, alphaTest: 0.5 })));
    for (const g of [...this.solid, ...this.cloth]) g.dispose(); return out;
  }
}

/** A piece of timber: its edges are cut off, so the light finds them, and no two are straight. */
const timber = new Map<string, THREE.BufferGeometry>();
function beam(w: number, h: number, d: number) {
  const key = `${w.toFixed(2)},${h.toFixed(2)},${d.toFixed(2)}`; let g = timber.get(key); if (g) return g;
  const b = Math.min(w, h, d) * 0.18, s = new THREE.Shape(); s.moveTo(-w / 2 + b, -h / 2); s.lineTo(w / 2 - b, -h / 2); s.lineTo(w / 2, -h / 2 + b); s.lineTo(w / 2, h / 2 - b); s.lineTo(w / 2 - b, h / 2); s.lineTo(-w / 2 + b, h / 2); s.lineTo(-w / 2, h / 2 - b); s.lineTo(-w / 2, -h / 2 + b);
  g = new THREE.ExtrudeGeometry(s, { depth: d - b * 2, bevelEnabled: true, bevelSize: b * 0.6, bevelThickness: b, bevelSegments: 1 }); g.translate(0, 0, -(d - b * 2) / 2);
  // the grain runs along the longest side
  const p = g.getAttribute('position'), n = g.getAttribute('normal'), uv = g.getAttribute('uv') as THREE.BufferAttribute, tall = h > w && h > d;
  for (let i = 0; i < p.count; i++) { const X = p.getX(i) / w + 0.5, Y = p.getY(i) / h + 0.5, Z = p.getZ(i) / d + 0.5, side = Math.abs(n.getX(i)) > 0.7, top = Math.abs(n.getY(i)) > 0.7; if (tall) uv.setXY(i, Y, side ? Z : X); else uv.setXY(i, side ? Z : X, top ? Z : Y); }
  timber.set(key, g); return g;
}
/** A sheet of cloth bent by a rule: u across, v down. */
function cloth(nu: number, nv: number, f: (u: number, v: number) => [number, number, number]) {
  const g = new THREE.PlaneGeometry(1, 1, nu, nv), p = g.getAttribute('position') as THREE.BufferAttribute, uv = g.getAttribute('uv');
  for (let i = 0; i < p.count; i++) p.setXYZ(i, ...f(uv.getX(i), 1 - uv.getY(i))); g.computeVertexNormals(); return g;
}
const turned = (...p: [number, number][]) => new THREE.LatheGeometry(p.map(([a, b]) => new THREE.Vector2(a, b)), 14);

/** Things to sell, and to put them in. Each is a shape of its own, not a ball. */
const SHAPE = {
  // a hollow at the stalk, a little flat below
  fruit: () => turned([0.001, 0], [0.55, 0.05], [0.9, 0.35], [1, 0.85], [0.86, 1.4], [0.5, 1.68], [0.18, 1.66], [0.001, 1.52]),
  melon: () => { const g = new THREE.SphereGeometry(1, 18, 12), p = g.getAttribute('position') as THREE.BufferAttribute; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), k = 1 + 0.06 * Math.cos(a * 8); p.setXYZ(i, p.getX(i) * k, p.getY(i) * 0.86, p.getZ(i) * k); } g.computeVertexNormals(); g.translate(0, 0.86, 0); return g; },
  leaf: () => cloth(4, 1, (u, v) => [u, 0.18 * Math.sin(u * 3), (v - 0.5) * 0.6 * Math.sin(Math.max(0.02, u) * Math.PI)]),
  radish: () => turned([0.001, -2.2], [0.12, -1.5], [0.42, -0.5], [0.55, 0.15], [0.42, 0.45], [0.001, 0.5]),
  jar: () => turned([0.001, 0], [0.42, 0], [0.5, 0.1], [0.86, 0.7], [0.92, 1.15], [0.66, 1.62], [0.4, 1.78], [0.4, 1.98], [0.52, 2.06], [0.44, 2.06], [0.32, 1.9]),
  bottle: () => turned([0.001, 0], [0.4, 0], [0.56, 0.2], [0.58, 0.9], [0.42, 1.3], [0.17, 1.6], [0.15, 2.1], [0.24, 2.18], [0.12, 2.18]),
  bowl: () => turned([0.001, 0], [0.34, 0], [0.34, 0.12], [0.75, 0.36], [1, 0.78], [0.92, 0.78], [0.62, 0.42], [0.001, 0.26]),
  basket: () => turned([0.001, 0], [0.74, 0], [0.88, 0.3], [1, 0.8], [1.07, 0.84], [1.07, 0.94], [0.93, 0.94], [0.84, 0.72], [0.001, 0.68]),
  barrel: () => turned([0.001, 0], [0.8, 0], [0.96, 0.5], [1, 0.95], [0.96, 1.4], [0.8, 1.9], [0.72, 1.9], [0.72, 1.8], [0.001, 1.8]),
  hoop: () => new THREE.TorusGeometry(1, 0.05, 6, 20).rotateX(Math.PI / 2),
  sack: () => { const g = turned([0.001, 0], [0.8, 0.02], [1, 0.3], [0.98, 0.9], [0.74, 1.35], [0.34, 1.55], [0.3, 1.66], [0.52, 1.9], [0.38, 1.88], [0.001, 1.7]), p = g.getAttribute('position') as THREE.BufferAttribute; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), k = 1 + 0.07 * Math.sin(a * 5 + p.getY(i) * 3); p.setXYZ(i, p.getX(i) * k, p.getY(i), p.getZ(i) * k); } g.computeVertexNormals(); return g; },
  steamer: () => turned([0.001, 0], [0.96, 0], [1, 0.05], [1, 0.42], [0.9, 0.44], [0.9, 0.36], [0.001, 0.36]),
  lid: () => turned([1.02, 0], [1.02, 0.1], [0.7, 0.32], [0.18, 0.44], [0.16, 0.54], [0.001, 0.56]),
  bun: () => turned([0.001, 0], [0.8, 0], [1, 0.3], [0.8, 0.72], [0.3, 0.95], [0.1, 1.05], [0.001, 1]),
  fish: () => { const g = new THREE.SphereGeometry(1, 16, 10); g.rotateZ(Math.PI / 2); const p = g.getAttribute('position') as THREE.BufferAttribute, uv = g.getAttribute('uv') as THREE.BufferAttribute; for (let i = 0; i < p.count; i++) { const X = p.getX(i), k = Math.pow(Math.max(0, 1 - ((X + 0.15) / 1.18) ** 2), 0.6); uv.setXY(i, X * 0.5 + 0.5, p.getY(i) * 0.5 + 0.5); p.setXYZ(i, X * 1.5, p.getY(i) * 0.46 * (0.35 + 0.65 * k), p.getZ(i) * 0.26); } g.computeVertexNormals(); return g; },
  tail: () => { const s = new THREE.Shape(); s.moveTo(0, 0.12); s.quadraticCurveTo(0.35, 0.2, 0.7, 0.58); s.quadraticCurveTo(0.5, 0, 0.7, -0.58); s.quadraticCurveTo(0.35, -0.2, 0, -0.12); return new THREE.ExtrudeGeometry(s, { depth: 0.06, bevelEnabled: false }); },
  roll: () => new THREE.CylinderGeometry(1, 1, 1, 14).rotateX(Math.PI / 2),
  /** Paper on bamboo ribs. */
  umbrella: () => { const g = new THREE.ConeGeometry(1, 0.42, 16, 3, true), p = g.getAttribute('position') as THREE.BufferAttribute; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), q = Math.hypot(p.getX(i), p.getZ(i)); p.setY(i, p.getY(i) + 0.12 * q * (1 - q) - 0.05 * q * Math.abs(Math.sin(a * 4))); } g.computeVertexNormals(); return g; },
  fan: () => cloth(16, 2, (u, v) => { const a = (u - 0.5) * 2.5, q = 0.28 + (1 - v) * 0.72; return [Math.sin(a) * q, Math.cos(a) * q, Math.floor(u * 16) % 2 ? 0.03 : 0]; }),
  mask: () => { const g = new THREE.SphereGeometry(1, 14, 10, 0, Math.PI), p = g.getAttribute('position') as THREE.BufferAttribute; for (let i = 0; i < p.count; i++) { const y = p.getY(i); p.setXYZ(i, p.getX(i) * (0.74 + 0.16 * y), y, p.getZ(i) * 0.42 + (Math.abs(p.getX(i)) < 0.2 && y > -0.35 && y < 0.1 ? 0.1 : 0)); } g.computeVertexNormals(); return g; },
};
const made = new Map<string, THREE.BufferGeometry>();
const shape = (n: keyof typeof SHAPE) => { let g = made.get(n); if (!g) { g = SHAPE[n](); made.set(n, g); } return g; };

/** A stall: legs, counter, a slanted tray for the goods, a shelf behind, a cloth that sags between its poles. */
function stall(h: Heap, x: number, z: number, i: number, r: () => number) {
  const w = 2.9, roof = (['blue', 'gold', 'red', 'green', 'blue', 'red'] as Cell[])[i]!, tiled = i === 1 || i === 4, top = 2.75;
  // the counter: a frame, planks set back in it, and a cloth thrown over
  h.add(beam(w - 0.16, 0.7, 0.72), 'plank', [x, 0.42, z], { tint: '#b99a90' }).add(beam(w + 0.16, 0.09, 1.08), 'plank', [x, 0.86, z], { part: [0, 0, 1, 0.24] }).add(beam(w, 0.1, 0.1), 'beam', [x, 0.1, z + 0.4]);
  for (const s of [-1, 1]) { h.add(beam(0.12, 0.84, 0.12), 'beam', [x + s * (w / 2 - 0.05), 0.42, z + 0.4]).add(beam(0.11, top, 0.11), 'beam', [x + s * (w / 2 + 0.02), top / 2, z + 0.5], { turn: [0, 0, s * 0.012] }).add(beam(0.11, top + 0.45, 0.11), 'beam', [x + s * (w / 2 + 0.02), top / 2 + 0.22, z - 0.55]).add(beam(0.07, 0.6, 0.07), 'beam', [x + s * (w / 2 - 0.19), top - 0.32, z + 0.5], { turn: [0, 0, s * -0.75] }); }
  h.add(beam(w + 0.3, 0.1, 0.1), 'beam', [x, top - 0.1, z + 0.5]).add(beam(w + 0.3, 0.1, 0.1), 'beam', [x, top + 0.36, z - 0.55]);
  // shelf at the back
  h.add(beam(w - 0.1, 0.06, 0.32), 'plank', [x, 1.62, z - 0.5], { part: [0, 0.25, 1, 0.24] });
  if (tiled) {
    for (const s of [1, -1]) h.add(cloth(12, 6, (u, v) => [(u - 0.5) * (w + 0.9), 0.62 - v * 0.62 + 0.13 * v * v + 0.09 * Math.abs(u * 2 - 1) ** 3 * v, s * v * 1.05]), 'tiles', [x, top + 0.02, z], { part: [0, 0, 1, 0.5], cloth: true });
    h.add(new THREE.CylinderGeometry(0.1, 0.1, w + 0.95, 10).rotateZ(Math.PI / 2), 'beam', [x, top + 0.68, z], { tint: '#6a6c94' }); for (const s of [-1, 1]) h.add(shape('bun'), 'plain', [x + s * (w / 2 + 0.5), top + 0.68, z], { tint: '#565a80', size: 0.17, turn: [0, 0, -s * 1.4] });
    h.add(cloth(20, 4, (u, v) => [(u - 0.5) * (w - 0.1), -v * 0.62, 0.05 * Math.sin(u * 19 + i) * v]), i === 1 ? 'noren' : roof, [x, top - 0.14, z + 0.56], { cloth: true });
  } else {
    const sag = (u: number) => 0.09 * Math.sin(u * Math.PI) + 0.03 * Math.sin(u * 9 + i);
    h.add(cloth(24, 8, (u, v) => [(u - 0.5) * (w + 0.55), top + 0.5 - v * 0.62 - 0.16 * Math.sin(v * Math.PI) * (0.5 + 0.5 * Math.sin(u * Math.PI)) - sag(u) * v, z - 0.66 + v * 1.86]), roof, [x, 0, 0], { cloth: true, part: [0, 0, 1, 0.7] });
    // the hem hangs in scallops
    h.add(cloth(48, 3, (u, v) => [(u - 0.5) * (w + 0.55), top - 0.12 - sag(u) - v * (0.2 + 0.1 * Math.abs(Math.sin(u * Math.PI * 8))), z + 1.2 + 0.03 * Math.sin(u * 23) * v]), roof, [x, 0, 0], { cloth: true, part: [0, 0.7, 1, 0.3] });
  }
  h.add(cloth(22, 5, (u, v) => { const a = (u - 0.5) * 1.5; return [a + 0.03 * Math.sin(v * 5), 0.93 - Math.max(0, v - 0.2) * 0.72, z + 0.1 + Math.min(1, v / 0.2) * 0.47 + 0.035 * Math.sin(u * 21 + i) * v]; }), i % 2 ? 'red' : 'noren', [x + (i % 3 - 1) * 0.5, 0, 0], { cloth: true });

  const y = 0.92, F = z + 0.18;
  /** A tray tilted to the street, heaped. */
  const tray = (a: number, wide: number, put: (px: number, py: number, pz: number, k: number) => void, rows = 4, each = 4) => {
    h.add(beam(wide, 0.13, 0.05), 'crate', [a, y + 0.07, F + 0.33], { part: [0.14, 0.05, 0.72, 0.2] }).add(beam(wide, 0.05, 0.72), 'crate', [a, y + 0.13, F], { turn: [0.3, 0, 0], part: [0, 0.05, 1, 0.2] }).add(beam(wide, 0.3, 0.05), 'crate', [a, y + 0.24, F - 0.34], { part: [0.14, 0.05, 0.72, 0.2] }); for (const s of [-1, 1]) h.add(beam(0.05, 0.16, 0.74), 'crate', [a + (s * wide) / 2, y + 0.2, F], { turn: [0.3, 0, 0], part: [0, 0.05, 1, 0.2] });
    for (let q = 0; q < rows; q++) for (let k = 0; k < each; k++) put(a + ((k + 0.5 + (q % 2) * 0.4 - 0.2) / each - 0.5) * (wide - 0.08) + (r() - 0.5) * 0.02, y + 0.06 + (q / rows) * 0.24 + (r() < 0.3 ? 0.07 : 0), F + 0.26 - (q / rows) * 0.62, q * each + k);
  };
  const fruit = (tints: string[], size: number, leaf = 0.4) => (a: number, b: number, c: number) => { const s = size * (0.9 + r() * 0.22), t = tints[Math.floor(r() * tints.length)]!; h.add(shape('fruit'), 'skin', [a, b, c], { tint: t, size: s, turn: [r() * 0.5 - 0.1, r() * 6, (r() - 0.5) * 0.5] }); if (r() < leaf) h.add(shape('leaf'), 'plain', [a, b + s * 1.55, c], { tint: '#4f9a4c', size: s * 0.9, turn: [0, r() * 6, 0.3], cloth: true }); };
  const jars = (n: number, tints: string[], kind: 'jar' | 'bottle' = 'jar') => { for (let k = 0; k < n; k++) h.add(shape(kind), 'glaze', [x - w / 2 + 0.3 + (k * (w - 0.6)) / (n - 1) + (r() - 0.5) * 0.05, 1.65, z - 0.5], { tint: tints[k % tints.length]!, size: 0.12 + r() * 0.05, turn: [0, r() * 6, 0] }); };
  if (i === 0) { tray(x - 0.95, 0.88, fruit(['#f08a30', '#f6a23c', '#e87722'], 0.085)); tray(x, 0.88, fruit(['#d8362e', '#c22a30', '#e65a3a'], 0.082)); tray(x + 0.95, 0.88, fruit(['#9bc24a', '#b8d058', '#7fae40'], 0.08)); jars(7, ['#c9854a', '#a8603c', '#d8a45c']); }
  if (i === 1) {
    // fish on ice, laid out like tiles
    tray(x - 0.6, 1.55, (a, b, c, k) => { h.add(shape('fish'), 'fish', [a, b + 0.1, c], { size: 0.17, turn: [-0.85, 0.12 + (r() - 0.5) * 0.2, 0.25], tint: k % 5 === 2 ? '#ffb0a0' : '#ffffff' }).add(shape('tail'), 'fish', [a + 0.22, b + 0.15, c - 0.03], { size: 0.17, turn: [-0.85, 0.12, 0.25], tint: k % 5 === 2 ? '#e88a80' : '#b6d2e2' }); }, 3, 4);
    for (let k = 0; k < 40; k++) h.add(new THREE.OctahedronGeometry(0.05), 'plain', [x - 1.33 + r() * 1.5, y + 0.1 + r() * 0.03, F + 0.28 - r() * 0.2], { tint: r() < 0.5 ? '#d6f2ff' : '#a9d8ee', turn: [r() * 3, r() * 3, 0] });
    for (let k = 0; k < 3; k++) { h.add(shape('bowl'), 'glaze', [x + 0.52 + k * 0.36, y, F + 0.12 - (k % 2) * 0.24], { size: 0.17 }); for (let q = 0; q < 5; q++) h.add(shape('bun'), 'skin', [x + 0.52 + k * 0.36 + Math.cos(q * 1.25) * 0.07, y + 0.08, F + 0.12 - (k % 2) * 0.24 + Math.sin(q * 1.25) * 0.07], { size: 0.045, tint: ['#e86a4a', '#f0e6d0', '#d8a84a'][k]! }); }
    for (let k = 0; k < 6; k++) h.add(shape('fish'), 'fish', [x - 1.05 + k * 0.42, 2.0, z - 0.42], { size: [0.15, 0.17, 0.15], turn: [0, 0, 1.57 + (r() - 0.5) * 0.15], tint: '#e8c8a0' }).add(shape('tail'), 'fish', [x - 1.05 + k * 0.42, 2.2, z - 0.43], { size: 0.13, turn: [0, 0, 1.57], tint: '#c89a70' });
  }
  if (i === 2) {
    // pots, from the biggest to the smallest, and bowls stacked in between
    const glaze = ['#6fa8c8', '#e8dcc4', '#c86a44', '#4f7f6a', '#e8dcc4', '#8a6ab0'];
    for (let k = 0; k < 6; k++) h.add(shape(k % 3 === 1 ? 'bottle' : 'jar'), 'glaze', [x - 1.2 + k * 0.48, y, F - 0.16 + (r() - 0.5) * 0.06], { tint: glaze[k]!, size: [0.25, 0.23, 0.2, 0.24, 0.25, 0.19][k]!, turn: [0, r() * 6, 0] });
    for (let k = 0; k < 5; k++) for (let q = 0; q < 2 + (k % 3); q++) h.add(shape('bowl'), 'glaze', [x - 1.0 + k * 0.5, y + q * 0.045, F + 0.24], { tint: glaze[(k + 3) % 6]!, size: 0.13, turn: [0, r(), (r() - 0.5) * 0.08] }); jars(8, glaze);
  }
  if (i === 3) {
    // bolts of cloth: a stack of rolls, more standing behind
    const dye = ['#c8402e', '#2c6fa8', '#e8c258', '#5a9a78', '#b8527a', '#efe2cc', '#6a4a9a'];
    for (let q = 0; q < 3; q++) for (let k = 0; k < 8 - q; k++) h.add(shape('roll'), k % 3 === 1 ? 'red' : 'plain', [x - 1.18 + q * 0.16 + k * 0.33, y + 0.15 + q * 0.27, F + (r() - 0.5) * 0.08], { tint: dye[(k * 2 + q * 3) % 7]!, size: [0.155, 0.155, 0.74], part: k % 3 === 1 ? [0, 0, 1, 0.5] : [0, 0, 1, 1] }).add(new THREE.TorusGeometry(0.08, 0.012, 5, 14), 'plain', [x - 1.18 + q * 0.16 + k * 0.33, y + 0.15 + q * 0.27, F + 0.38], { tint: '#efe2cc' });
    for (let k = 0; k < 4; k++) h.add(cloth(8, 5, (u, v) => [(u - 0.5) * 0.5, -v * 0.8, 0.05 * Math.sin(u * 14 + k) * (0.4 + v)]), 'plain', [x - 1.02 + k * 0.68, 2.62, z - 0.46], { tint: dye[(k * 3 + 1) % 7]!, cloth: true });
  }
  if (i === 4) {
    // dumplings: towers of steamers, a tray of buns
    for (let k = 0; k < 3; k++) { const n = [4, 2, 3][k]!, a = x - 1.05 + k * 0.62; for (let q = 0; q < n; q++) h.add(shape('steamer'), 'weave', [a, y + q * 0.125, F - 0.08], { size: 0.29, turn: [0, r() * 6, 0], tint: q % 2 ? '#f2dcb8' : '#ffffff' }); if (k !== 1) h.add(shape('lid'), 'weave', [a, y + n * 0.125, F - 0.08], { size: 0.29 }); else for (let q = 0; q < 7; q++) h.add(shape('bun'), 'plain', [a + (q ? Math.cos(q * 1.047) * 0.16 : 0), y + n * 0.125 - 0.02, F - 0.08 + (q ? Math.sin(q * 1.047) * 0.16 : 0)], { size: 0.075, tint: '#fff2de' }); }
    tray(x + 0.98, 0.8, (a, b, c) => { h.add(shape('bun'), 'plain', [a, b, c], { size: 0.09, tint: r() < 0.25 ? '#f6c4b8' : '#fff2de' }); }, 3, 4); jars(6, ['#e8dcc4', '#c86a44', '#6fa8c8'], 'bottle');
  }
  if (i === 5) {
    // umbrellas, fans and masks
    [['#d8402e', -0.95], ['#e8b84a', 0], ['#3f7fb0', 0.95]].forEach(([t, a], k) => { h.add(shape('umbrella'), 'plain', [x + (a as number), 1.42, F + 0.12], { tint: t as string, size: 0.5, turn: [1.12, 0, (k - 1) * 0.25], cloth: true }); for (let q = 0; q < 3; q++) h.add(new THREE.TorusGeometry(0.5 * (0.3 + q * 0.3), 0.009, 4, 28), 'plain', [x + (a as number), 1.45 - q * 0.035, F + 0.24 - q * 0.075], { tint: '#fff4dc', turn: [-0.45, 0, 0] }); });
    for (let k = 0; k < 6; k++) h.add(shape('fan'), 'plain', [x - 1.2 + k * 0.48, 1.68, z - 0.4], { tint: ['#efe2cc', '#c8402e', '#e8c258', '#2c6fa8', '#efe2cc', '#b8527a'][k]!, size: 0.3, turn: [0, 0, (r() - 0.5) * 0.2], cloth: true });
    for (let k = 0; k < 5; k++) { const a = x - 1.0 + k * 0.5, t = ['#f6efe2', '#c22a22', '#f6efe2', '#3a6a9a', '#c22a22'][k]!; h.add(shape('mask'), 'plain', [a, 2.38, z + 0.42], { tint: t, size: 0.16 }); for (const s of [-1, 1]) { h.add(shape('bun'), 'plain', [a + s * 0.055, 2.4, z + 0.485], { tint: INK, size: [0.03, 0.02, 0.016] }).add(new THREE.ConeGeometry(0.035, 0.11, 6), 'plain', [a + s * 0.08, 2.55, z + 0.42], { tint: k % 2 ? '#f0c860' : t, turn: [0, 0, -s * 0.3] }); } h.add(beam(0.1, 0.022, 0.02), 'plain', [a, 2.31, z + 0.49], { tint: k % 2 ? '#f6efe2' : '#a3261c' }); }
  }
  // what stands at its feet: never the same twice
  const side = i % 2 ? 1 : -1, foot = z + 0.95;
  if (i % 3 === 0) { h.add(beam(0.62, 0.44, 0.5), 'crate', [x + side * 1.05, 0.22, foot], { turn: [0, side * 0.2, 0] }).add(beam(0.56, 0.4, 0.46), 'crate', [x + side * 1.0, 0.64, foot - 0.04], { turn: [0, -side * 0.14, 0] }); h.add(shape('basket'), 'weave', [x - side * 0.6, 0, foot + 0.05], { size: 0.34 }); for (let k = 0; k < 7; k++) h.add(shape('radish'), 'skin', [x - side * 0.6 + Math.cos(k) * 0.16, 0.4 + (k % 2) * 0.05, foot + 0.05 + Math.sin(k) * 0.14], { tint: '#fff4ea', size: 0.11, turn: [2.6 + r() * 0.5, r() * 6, 0.4] }).add(shape('leaf'), 'plain', [x - side * 0.6 + Math.cos(k) * 0.2, 0.48, foot + 0.05 + Math.sin(k) * 0.18], { tint: '#5aa050', size: 0.26, turn: [0, k * 1.1, 0.9], cloth: true }); }
  if (i % 3 === 1) { for (let k = 0; k < 2; k++) { const a = x + side * (1.1 - k * 0.62), s = 0.27 - k * 0.03; h.add(shape('barrel'), 'plank', [a, 0, foot], { size: s, part: [0, 0, 1, 1] }); for (const q of [0.42, 1.5]) h.add(shape('hoop'), 'plain', [a, s * q, foot], { size: s * 0.98, tint: '#5a4a52' }); } h.add(shape('sack'), 'plain', [x - side * 0.8, 0, foot], { size: 0.27, tint: '#e6d2ac' }); }
  if (i % 3 === 2) { h.add(shape('sack'), 'plain', [x + side * 1.0, 0, foot - 0.02], { size: 0.3, tint: '#e6d2ac' }).add(shape('sack'), 'plain', [x + side * 0.5, 0, foot + 0.08], { size: 0.24, tint: '#c9a878' }); for (let k = 0; k < 3; k++) h.add(shape('melon'), 'skin', [x - side * 0.75 + [0, 0.42, 0.2][k]!, k === 2 ? 0.3 : 0, foot + (k === 2 ? 0.02 : 0)], { tint: ['#5a9a4a', '#4a8a44', '#6aaa52'][k]!, size: 0.21, turn: [0, k, k * 0.2] }); }
}

/** A house of two floors, closer to a drawing than a building: painted wall, a roof whose corners turn up, a smaller roof over the door. */
function house(h: Heap, x: number, z: number, w: number, tall: number, tint: string) {
  const n = Math.max(1, Math.round(w / 4.6)); for (let k = 0; k < n; k++) h.add(new THREE.PlaneGeometry(w / n, tall), 'house', [x - w / 2 + ((k + 0.5) * w) / n, tall / 2, z], { tint, size: [k % 2 ? -1 : 1, 1, 1], cloth: true });
  const roof = (y: number, wide: number, deep: number, rise: number) => { const reps = Math.ceil(wide / 5); for (let k = 0; k < reps; k++) { const a = k / reps, b = 1 / reps; h.add(cloth(8, 7, (u, v) => { const q = (a + u * b) * 2 - 1; return [q * (wide / 2) * (0.86 + 0.14 * v), rise * (1 - v) ** 1.5 + 0.3 * Math.abs(q) ** 4 * v, v * deep]; }), 'tiles', [x, y, z - 0.25], { tint, cloth: true }); } h.add(beam(wide * 0.9, 0.28, 0.34), 'beam', [x, y + rise, z - 0.25], { tint: '#6a6c94' }).add(beam(wide, 0.09, 0.09), 'beam', [x, y - 0.03, z + deep - 0.26], { tint }); };
  roof(tall - 0.1, w + 1.5, 1.7, 1.7); roof(tall * 0.47, w + 0.7, 1.05, 0.5);
}

export interface Dressing { put: (o: THREE.Object3D | null) => THREE.Object3D | null; copy: (prop: string, height: number, x: number, z: number, turn?: number) => THREE.Object3D | null; glow: (x: number, y: number, z: number, size: number, color: string, strength?: number) => THREE.Object3D; line: (a: THREE.Vector3, b: THREE.Vector3, sag: number, r: number, mat: THREE.Material) => void }
export const STALLS: [number, number][] = [[-8.8, -5.0], [-5.1, -5.4], [-1.5, -5.7], [2.2, -5.6], [5.9, -5.2], [9.6, -5.0]];
export function market(g: THREE.Group, { put, copy, glow, line }: Dressing) {
  const r = dice(23), h = new Heap(), dark = new THREE.MeshLambertMaterial({ color: '#3a2a26' }), V = (a: number, b: number, c: number) => new THREE.Vector3(a, b, c);
  STALLS.forEach(([x, z], i) => {
    stall(h, x, z, i, r);
    const l = put(copy('paperlantern', 0.6, x + (i % 2 ? 1.0 : -1.0), z + 0.86, i)); if (l) l.position.y = 1.72; const a = x + (i % 2 ? 1.0 : -1.0);
    g.add(glow(a, 2.0, z + 0.95, 2.2, '#ff8a3c', 0.6), glow(x, 1.5, z - 0.1, 3.4, '#ff9a4c', 0.38));
    // a flag on a bamboo pole between them, bent by the wind
    if (i < 5) { const b = x + 1.85, q = z + 0.55, high = 4.3 + (i % 2) * 0.3; h.add(new THREE.CylinderGeometry(0.035, 0.05, high, 8), 'beam', [b, high / 2, q], { tint: '#c8b070', turn: [0, 0, (i % 2 ? 1 : -1) * 0.015] }).add(new THREE.CylinderGeometry(0.02, 0.02, 0.72, 6).rotateZ(Math.PI / 2), 'beam', [b + 0.32, high - 0.12, q], { tint: '#c8b070' }).add(cloth(6, 16, (u, v) => [u * 0.62 + 0.05 * Math.sin(v * 5 + i), -v * 2.35, 0.09 * Math.sin(v * 6 + u * 2 + i) * v]), 'banners', [b + 0.03, high - 0.14, q], { part: [(i % 4) / 4 + 0.004, 0, 0.242, 1], cloth: true }); }
  });
  for (const [a, b, n] of [[V(-12, 5.6, -7), V(0.5, 5.0, -7.4), 7], [V(-0.5, 5.2, -7.6), V(12, 5.7, -7), 7]] as const) { line(a, b, 1.1, 0.02, dark); for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, p = a.clone().lerp(b, t).add(V(0, -4.4 * t * (1 - t), 0)), o = put(copy('paperlantern', 0.72, p.x, p.z, i)); if (o) o.position.y = p.y - 0.72; g.add(glow(p.x, p.y - 0.36, p.z + 0.2, 2.1, '#ff7a30', 0.6)); } }
  for (const [x, z, w, tall, t] of [[-14.5, -11.4, 9, 5.6, '#b8a0b0'], [-4.6, -12.2, 9.2, 6.6, '#d8bcc4'], [5.2, -11.8, 9, 5.8, '#c4a8b8'], [15, -11.6, 9.4, 6.8, '#b098ac']] as const) house(h, x, z, w, tall, t);
  for (const x of [-15.6, -6.0, 3.8, 14.0]) g.add(glow(x, 4.4, -11, 6.5, '#ff9a4c', 0.28));
  for (const m of h.meshes()) g.add(m);
}
