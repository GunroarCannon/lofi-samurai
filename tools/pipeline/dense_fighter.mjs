// The body Mixamo rigged was cut down to 30,000 triangles, and the cut went straight across the borders of the texture:
// that is where the chips and slits came from. This goes back to the full Meshy model, thins it gently with its seams
// kept whole, and lays the rigged body's bone weights on it. The skeleton and every motion stay exactly as they are.
// Usage: node tools/pipeline/dense_fighter.mjs <name> [triangles] [spread]
//   reads assets/source/<name>_meshy.glb and assets/work/<name>/raw.glb, writes assets/work/<name>/dense.glb
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';

const name = process.argv[2], WANT = Number(process.argv[3] ?? 110000);
await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready, MeshoptSimplifier.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
const full = await io.read(`assets/source/${name}_meshy.glb`), doc = await io.read(`assets/work/${name}/raw.glb`);
const say = (...a) => console.log(`[dense] ${name}:`, ...a);

// ---- the full model: every part, where its node puts it
const P = [], U = [], I = []; let image = null;
for (const node of full.getRoot().listNodes()) {
  const mesh = node.getMesh(); if (!mesh) continue; const m = node.getWorldMatrix();
  for (const prim of mesh.listPrimitives()) {
    const p = prim.getAttribute('POSITION'), u = prim.getAttribute('TEXCOORD_0'), at = P.length / 3; image ??= prim.getMaterial()?.getBaseColorTexture();
    for (let i = 0; i < p.getCount(); i++) { const [x, y, z] = p.getElement(i, []); P.push(m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14]); U.push(...u.getElement(i, [])); }
    const idx = prim.getIndices(); for (let i = 0; i < idx.getCount(); i++) I.push(idx.getScalar(i) + at);
  }
}
const src = Float32Array.from(P), uvs = Float32Array.from(U);
// the texture's borders are held on to; a triangle may move, but never take its neighbour's paint
const [thin, error] = MeshoptSimplifier.simplifyWithAttributes(Uint32Array.from(I), src, 3, uvs, 2, [1.5, 1.5], null, WANT * 3, 0.02, []);
const names = new Map(), pos = [], uv = [], index = Array.from(thin, (i) => { let n = names.get(i); if (n === undefined) { n = names.size; names.set(i, n); pos.push(src[i * 3], src[i * 3 + 1], src[i * 3 + 2]); uv.push(uvs[i * 2], uvs[i * 2 + 1]); } return n; });
const N = pos.length / 3;
say(`${I.length / 3} -> ${index.length / 3} triangles, ${N} corners, error ${error.toFixed(5)}`);

// ---- where it lies in the rigged body's own space: one of 24 ways to turn a box, then the boxes are laid on each other
const prim = doc.getRoot().listMeshes().flatMap((m) => m.listPrimitives()).sort((a, b) => b.getIndices().getCount() - a.getIndices().getCount())[0];
const rp = prim.getAttribute('POSITION'), R = Float32Array.from({ length: rp.getCount() * 3 }, () => 0), RI = prim.getIndices().getArray(), RN = rp.getCount();
for (let i = 0; i < RN; i++) R.set(rp.getElement(i, []), i * 3);
const box = (a) => { const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let i = 0; i < a.length; i += 3) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], a[i + k]); hi[k] = Math.max(hi[k], a[i + k]); } return { lo, hi, size: hi.map((h, k) => h - lo[k]), mid: hi.map((h, k) => (h + lo[k]) / 2) }; };
const rb = box(R), tall = Math.max(...rb.size), cell = tall / 90;
const grid = new Map(), key = (x, y, z) => (x + 512) * 1048576 + (y + 512) * 1024 + z + 512;
for (let i = 0; i < RN; i++) { const k = key(...[0, 1, 2].map((q) => Math.floor(R[i * 3 + q] / cell))); (grid.get(k) ?? grid.set(k, []).get(k)).push(i); }
/** The rigged corners near a place, looking further out until there are some. */
function near(x, y, z, most = 24) {
  const c = [x, y, z].map((v) => Math.floor(v / cell)); let out = [];
  for (let r = 0; r < most; r++) {
    for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) for (let d = -r; d <= r; d++) if (Math.max(Math.abs(a), Math.abs(b), Math.abs(d)) === r) { const g = grid.get(key(c[0] + a, c[1] + b, c[2] + d)); if (g) out = out.concat(g); }
    if (out.length && r > 0) break;
  }
  return out;
}
let best = null;
for (const perm of [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]]) for (let s = 0; s < 8; s++) {
  const sign = [s & 1 ? -1 : 1, s & 2 ? -1 : 1, s & 4 ? -1 : 1], odd = (perm[0] !== 0 && perm[1] !== 1 && perm[2] !== 2) || perm.join() === '0,1,2' ? 1 : -1;
  if (odd * sign[0] * sign[1] * sign[2] < 0) continue; // a mirror image is another body
  const turned = (i) => perm.map((q, k) => pos[i * 3 + q] * sign[k]), b = box(Float32Array.from({ length: N * 3 }, (_, i) => pos[Math.floor(i / 3) * 3 + perm[i % 3]] * sign[i % 3]));
  const scale = rb.size.map((v, k) => v / b.size[k]), k = scale.reduce((a, v) => a + v, 0) / 3; if (scale.some((v) => Math.abs(v / k - 1) > 0.04)) continue;
  let sum = 0, n = 0;
  for (let i = 0; i < N; i += Math.ceil(N / 900)) { const q = turned(i).map((v, a) => (v - b.mid[a]) * scale[a] + rb.mid[a]), l = near(...q); let d = tall; for (const j of l) d = Math.min(d, Math.hypot(R[j * 3] - q[0], R[j * 3 + 1] - q[1], R[j * 3 + 2] - q[2])); sum += d; n++; }
  if (!best || sum / n < best.off) best = { off: sum / n, perm, sign, scale, mid: b.mid };
}
if (!best) throw new Error('the two bodies do not match');
say(`laid over the rigged body, on average ${((best.off / tall) * 100).toFixed(2)}% of its height away; scale ${best.scale.map((v) => v.toFixed(4)).join(' ')}`);
if (best.off / tall > 0.012) throw new Error('too far apart: this is not the same body');
const Q = new Float32Array(N * 3); for (let i = 0; i < N; i++) for (let k = 0; k < 3; k++) Q[i * 3 + k] = (pos[i * 3 + best.perm[k]] * best.sign[k] - best.mid[k]) * best.scale[k] + rb.mid[k];

// ---- which way every corner looks, so a thigh never takes the weights of the other thigh
function normals(p, idx, n) {
  const out = new Float64Array(n * 3);
  for (let t = 0; t < idx.length; t += 3) { const [a, b, c] = [idx[t] * 3, idx[t + 1] * 3, idx[t + 2] * 3], u = [0, 1, 2].map((k) => p[b + k] - p[a + k]), v = [0, 1, 2].map((k) => p[c + k] - p[a + k]), w = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; for (const i of [a, b, c]) for (let k = 0; k < 3; k++) out[i + k] += w[k]; }
  for (let i = 0; i < n; i++) { const l = Math.hypot(out[i * 3], out[i * 3 + 1], out[i * 3 + 2]) || 1; for (let k = 0; k < 3; k++) out[i * 3 + k] /= l; }
  return out;
}
const QN = normals(Q, index, N), RNor = normals(R, RI, RN), RJ = prim.getAttribute('JOINTS_0'), RW = prim.getAttribute('WEIGHTS_0'), at = Array.from({ length: RN }, () => []);
for (let t = 0; t < RI.length; t += 3) for (let k = 0; k < 3; k++) at[RI[t + k]].push(t);
/** The nearest point of a triangle: how much of each corner it is, and how far. */
function onto(p, a, b, c) {
  const s = (x, y) => [x[0] - y[0], x[1] - y[1], x[2] - y[2]], d = (x, y) => x[0] * y[0] + x[1] * y[1] + x[2] * y[2], ab = s(b, a), ac = s(c, a), ap = s(p, a), d1 = d(ab, ap), d2 = d(ac, ap);
  if (d1 <= 0 && d2 <= 0) return [1, 0, 0];
  const bp = s(p, b), d3 = d(ab, bp), d4 = d(ac, bp); if (d3 >= 0 && d4 <= d3) return [0, 1, 0];
  const vc = d1 * d4 - d3 * d2; if (vc <= 0 && d1 >= 0 && d3 <= 0) { const v = d1 / (d1 - d3 || 1); return [1 - v, v, 0]; }
  const cp = s(p, c), d5 = d(ab, cp), d6 = d(ac, cp); if (d6 >= 0 && d5 <= d6) return [0, 0, 1];
  const vb = d5 * d2 - d1 * d6; if (vb <= 0 && d2 >= 0 && d6 <= 0) { const w = d2 / (d2 - d6 || 1); return [1 - w, 0, w]; }
  const va = d3 * d6 - d5 * d4; if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) { const w = (d4 - d3) / (d4 - d3 + d5 - d6 || 1); return [0, 1 - w, w]; }
  const k = 1 / (va + vb + vc || 1); return [1 - (vb + vc) * k, vb * k, vc * k];
}
const joints = new Uint16Array(N * 4), weights = new Float32Array(N * 4), corner = (i) => [R[i * 3], R[i * 3 + 1], R[i * 3 + 2]]; let worst = 0;
for (let i = 0; i < N; i++) {
  const p = [Q[i * 3], Q[i * 3 + 1], Q[i * 3 + 2]], tris = new Set(); for (const j of near(...p)) for (const t of at[j]) tris.add(t);
  let hit = null;
  for (const strict of [true, false]) {
    for (const t of tris) {
      const v = [RI[t], RI[t + 1], RI[t + 2]]; if (strict && v.reduce((s, q) => s + RNor[q * 3] * QN[i * 3] + RNor[q * 3 + 1] * QN[i * 3 + 1] + RNor[q * 3 + 2] * QN[i * 3 + 2], 0) < 0.3) continue;
      const [a, b, c] = v.map(corner), w = onto(p, a, b, c), d = Math.hypot(...[0, 1, 2].map((k) => a[k] * w[0] + b[k] * w[1] + c[k] * w[2] - p[k])); if (!hit || d < hit.d) hit = { d, v, w };
    }
    if (hit) break;
  }
  worst = Math.max(worst, hit.d); const mix = new Map();
  hit.v.forEach((q, k) => { const j = RJ.getElement(q, []), w = RW.getElement(q, []); j.forEach((b, e) => mix.set(b, (mix.get(b) ?? 0) + w[e] * hit.w[k])); });
  const top = [...mix].sort((a, b) => b[1] - a[1]).slice(0, 4), sum = top.reduce((s, [, w]) => s + w, 0) || 1; top.forEach(([b, w], e) => { joints[i * 4 + e] = b; weights[i * 4 + e] = w / sum; });
}
say(`weights laid on; the furthest corner took them from ${((worst / tall) * 100).toFixed(2)}% away`);

// ---- optional: Mixamo tears a wide body where the arm begins (spikes on the flank when the fists are up). Every corner
// leans toward what its neighbours follow, so the change from arm to body is spread over the skin instead of one row of triangles.
const SPREAD = Number(process.argv[4] ?? 0);
if (SPREAD) {
  const names = new Map(), g = Array.from({ length: N }, (_, i) => { const k = [0, 1, 2].map((q) => Math.round((Q[i * 3 + q] / tall) * 1e5)).join(); if (!names.has(k)) names.set(k, names.size); return names.get(k); });
  const B = 1 + joints.reduce((a, v) => Math.max(a, v), 0), G = names.size, near = Array.from({ length: G }, () => new Set()); let w = new Float32Array(G * B);
  for (let i = 0; i < N; i++) { w.fill(0, g[i] * B, g[i] * B + B); for (let e = 0; e < 4; e++) w[g[i] * B + joints[i * 4 + e]] += weights[i * 4 + e]; }
  for (let t = 0; t < index.length; t += 3) for (let q = 0; q < 3; q++) { const a = g[index[t + q]], b = g[index[t + (q + 1) % 3]]; if (a !== b) { near[a].add(b); near[b].add(a); } }
  for (let pass = 0; pass < SPREAD; pass++) { const to = Float32Array.from(w); near.forEach((set, a) => { if (!set.size) return; for (let b = 0; b < B; b++) { let m = 0; for (const o of set) m += w[o * B + b]; to[a * B + b] = (w[a * B + b] + m / set.size) / 2; } }); w = to; }
  for (let i = 0; i < N; i++) {
    const top = Array.from({ length: B }, (_, b) => [b, w[g[i] * B + b]]).sort((a, b) => b[1] - a[1]).slice(0, 4), sum = top.reduce((s, [, v]) => s + v, 0) || 1;
    top.forEach(([b, v], e) => { joints[i * 4 + e] = b; weights[i * 4 + e] = v / sum; });
  }
  say(`weights spread over ${SPREAD} rings of neighbours`);
}

// ---- hair: only the loose end of a lock moves. The first third of every chain belongs to the skull, and near anything that
// is not hair by its colour (a cheek, a neck, a collar) a lock holds still, however close it lies: skin is never pulled along.
const bonesOf = doc.getRoot().listSkins()[0], bone = bonesOf.listJoints().map((j) => j.getName().replace(/^mixamorig:?/, '')), HEAD = bone.indexOf('Head');
if (bone.includes('Hair0_0')) {
  const { default: sharp } = await import('sharp'), { data, info } = await sharp(Buffer.from(image.getImage())).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const hair = (i) => {
    const x = Math.floor((((uv[i * 2] % 1) + 1) % 1) * info.width) % info.width, y = Math.floor((((uv[i * 2 + 1] % 1) + 1) % 1) * info.height) % info.height, o = (y * info.width + x) * info.channels, [r, g, b] = [data[o] / 255, data[o + 1] / 255, data[o + 2] / 255];
    const hi = Math.max(r, g, b), lo = Math.min(r, g, b), h = hi === lo ? 0 : hi === r ? (((g - b) / (hi - lo) + 6) % 6) / 6 : hi === g ? ((b - r) / (hi - lo) + 2) / 6 : ((r - g) / (hi - lo) + 4) / 6;
    return h >= 0.02 && h <= 0.13 && (hi ? (hi - lo) / hi : 0) >= 0.62;
  };
  // how far along the skin the nearest thing is that is not hair; corners in the same place are one
  const same = new Map(), g = Array.from({ length: N }, (_, i) => { const k = [0, 1, 2].map((q) => Math.round((Q[i * 3 + q] / tall) * 1e5)).join(); if (!same.has(k)) same.set(k, same.size); return same.get(k); }), G = same.size;
  const place = new Float32Array(G * 3), yes = new Uint16Array(G), no = new Uint16Array(G), links = Array.from({ length: G }, () => new Set());
  for (let i = 0; i < N; i++) { for (let k = 0; k < 3; k++) place[g[i] * 3 + k] = Q[i * 3 + k]; if (hair(i)) yes[g[i]]++; else no[g[i]]++; }
  for (let t = 0; t < index.length; t += 3) for (let q = 0; q < 3; q++) { const a = g[index[t + q]], b = g[index[t + (q + 1) % 3]]; if (a !== b) { links[a].add(b); links[b].add(a); } }
  const gap = (a, b) => Math.hypot(...[0, 1, 2].map((k) => place[a * 3 + k] - place[b * 3 + k])), far = new Float32Array(G).fill(1e9), FADE = 0.03 * tall, heap = [];
  // a stray dark fleck inside a lock is still hair: only a patch of other colour counts
  const skin = Array.from({ length: G }, (_, a) => no[a] > 0 && [...links[a]].filter((b) => no[b] > 0).length >= links[a].size * 0.5);
  skin.forEach((is, a) => { if (is) { far[a] = 0; heap.push(a); } });
  for (let at = 0; at < heap.length; at++) { const a = heap[at]; for (const b of links[a]) { const d = far[a] + gap(a, b); if (d < far[b] - 1e-6 && d < FADE * 1.5) { far[b] = d; heap.push(b); } } }
  // where every chain lies in the rest pose
  const { Matrix4, Vector3 } = await import('three'), ibm = bonesOf.getInverseBindMatrices(), rest = (n) => new Matrix4().fromArray(ibm.getElement(bone.indexOf(n), [])).invert(), chains = [];
  for (let k = 0; bone.includes(`Hair${k}_0`); k++) { const m = [0, 1, 2].map((j) => rest(`Hair${k}_${j}`)), p = m.map((x) => new Vector3().setFromMatrixPosition(x)); p.push(p[2].clone().add(new Vector3().setFromMatrixColumn(m[2], 1).normalize().multiplyScalar(p[1].distanceTo(p[2])))); chains.push(p); }
  const ease = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, at3 = new Vector3(), d3 = new Vector3(); let moved = 0, held = 0;
  for (let i = 0; i < N; i++) {
    const share = new Map(); let all = 0; for (let e = 0; e < 4; e++) { const m = /^Hair(\d+)_/.exec(bone[joints[i * 4 + e]] ?? ''); if (m && weights[i * 4 + e] > 0) { share.set(+m[1], (share.get(+m[1]) ?? 0) + weights[i * 4 + e]); all += weights[i * 4 + e]; } }
    if (!all) continue;
    const loose = ease(0.15, 1, far[g[i]] / FADE), mix = new Map(); let sum = 0;
    for (const [k, w] of share) {
      at3.set(Q[i * 3], Q[i * 3 + 1], Q[i * 3 + 2]); let along = 0, near = 1e9; const c = chains[k];
      for (let j = 0; j < 3; j++) { d3.subVectors(c[j + 1], c[j]); const u = Math.min(1, Math.max(0, at3.clone().sub(c[j]).dot(d3) / d3.lengthSq())), d = at3.distanceTo(c[j].clone().addScaledVector(d3, u)); if (d < near) { near = d; along = j + u; } }
      const go = ease(1.05, 2.3, along) * loose * (w / all), tip = ease(1.7, 2.7, along); if (go < 0.004) continue;
      mix.set(bone.indexOf(`Hair${k}_1`), go * (1 - tip)); mix.set(bone.indexOf(`Hair${k}_2`), go * tip); sum += go;
    }
    if (sum > 0.004) moved++; else held++;
    const list = [[HEAD, 1 - sum], ...[...mix].sort((a, b) => b[1] - a[1])].slice(0, 4), total = list.reduce((s, [, w]) => s + w, 0);
    for (let e = 0; e < 4; e++) { joints[i * 4 + e] = list[e]?.[0] ?? HEAD; weights[i * 4 + e] = (list[e]?.[1] ?? 0) / total; }
  }
  say(`hair: ${chains.length} locks, ${moved} corners at the ends move, ${held} now hold still with the skull`);
}

// ---- into the rigged file, in place of the old skin
const buffer = doc.getRoot().listBuffers()[0], put = (type, array) => doc.createAccessor().setType(type).setArray(array).setBuffer(buffer);
for (const s of prim.listSemantics()) prim.setAttribute(s, null);
prim.setAttribute('POSITION', put('VEC3', Q)).setAttribute('NORMAL', put('VEC3', Float32Array.from(QN))).setAttribute('TEXCOORD_0', put('VEC2', Float32Array.from(uv))).setAttribute('JOINTS_0', put('VEC4', joints)).setAttribute('WEIGHTS_0', put('VEC4', weights)).setIndices(put('SCALAR', Uint32Array.from(index)));
prim.getMaterial().getBaseColorTexture().setImage(image.getImage()).setMimeType(image.getMimeType());
await io.write(`assets/work/${name}/dense.glb`, doc);
