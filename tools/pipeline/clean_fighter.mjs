// Cel shading needs clean input. This takes a packed fighter (raw.glb) and
//  -  repaints stray flecks: a few triangles that took a colour from somewhere else on the sheet;
//  0. stitches the skin: Meshy bodies are islands whose borders do not quite meet, and the ink shell shows through the slits;
//  1. grows the texture's colours past the UV seams, so the dark atlas background cannot bleed into the model;
//  2. relaxes the small facets the shrinking left behind, without shrinking the body;
//  3. averages normals over every vertex at the same position, so the light falls in smooth bands without cracks.
// then packs it for the web, all in memory (webp at 1024, meshopt).
// Usage: node tools/pipeline/clean_fighter.mjs <in.glb> <out.glb> [dense]
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { meshopt, prune, resample, textureCompress } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import sharp from 'sharp';

const [src, dst, kind] = process.argv.slice(2);
/** A body from dense_fighter.mjs has whole seams and its own paint: nothing to stitch or mend, only light to smooth. */
const DENSE = kind === 'dense';
await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
const doc = await io.read(src);

const tall = (pos) => { const lo = pos.getMinNormalized([]), hi = pos.getMaxNormalized([]); return Math.max(...hi.map((v, k) => v - lo[k])); };
/** A small patch whose colour matches nothing it touches is given the colour of the skin round it. */
async function mend(prim) {
  const tex = prim.getMaterial()?.getBaseColorTexture(); if (!tex) return;
  const { data, info } = await sharp(tex.getImage()).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const pos = prim.getAttribute('POSITION'), uv = prim.getAttribute('TEXCOORD_0'), I = Array.from(prim.getIndices().getArray()), T = I.length / 3, names = new Map(), id = [];
  for (let i = 0; i < pos.getCount(); i++) { const k = pos.getElement(i, []).map((v) => v.toFixed(4)).join(); if (!names.has(k)) names.set(k, names.size); id.push(names.get(k)); }
  const uvs = (t) => [0, 1, 2].map((k) => uv.getElement(I[t * 3 + k], []));
  const pick = (u, v) => { const o = (Math.max(0, Math.min(info.height - 1, Math.floor(v * info.height))) * info.width + Math.max(0, Math.min(info.width - 1, Math.floor(u * info.width)))) * 3; return [data[o], data[o + 1], data[o + 2]]; };
  const mid = (t, w = [1 / 3, 1 / 3, 1 / 3]) => uvs(t).reduce((s, q, k) => [s[0] + q[0] * w[k], s[1] + q[1] * w[k]], [0, 0]);
  const tone = Array.from({ length: T }, (_, t) => { const c = [[1 / 3, 1 / 3, 1 / 3], [0.6, 0.2, 0.2], [0.2, 0.6, 0.2], [0.2, 0.2, 0.6]].map((w) => pick(...mid(t, w))); return [0, 1, 2].map((k) => c.reduce((s, q) => s + q[k], 0) / 4); });
  const edges = new Map(), touch = Array.from({ length: T }, () => []);
  for (let t = 0; t < T; t++) for (let q = 0; q < 3; q++) { const a = id[I[t * 3 + q]], b = id[I[t * 3 + (q + 1) % 3]], k = a < b ? `${a},${b}` : `${b},${a}`; const o = edges.get(k); if (o === undefined) edges.set(k, t); else { touch[t].push(o); touch[o].push(t); } }
  const far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), seen = new Uint8Array(T), fresh = [];
  for (let t = 0; t < T; t++) {
    if (seen[t]) continue;
    const patch = [t]; seen[t] = 1;
    for (let q = 0; q < patch.length && patch.length < 400; q++) for (const o of touch[patch[q]]) if (!seen[o] && far(tone[o], tone[patch[q]]) < 38) { seen[o] = 1; patch.push(o); }
    if (patch.length > 10) continue;
    const mine = new Set(patch), about = patch.flatMap((p) => touch[p]).filter((o) => !mine.has(o)); if (about.length < 2) continue;
    // all of what surrounds it must agree, and the eyes are left alone
    const c = tone[about[0]], own = tone[t]; if (about.filter((o) => far(tone[o], c) > 45).length > about.length * 0.2 || far(own, c) < 60 || c[0] + c[1] + c[2] < 90) continue;
    const good = mid(about[0]); for (const p of patch) fresh.push([p, good]);
  }
  // holes: walk round every small opening and close it with a fan, in the colour of the skin beside it
  const open = new Map(), lids = [];
  for (let t = 0; t < T; t++) for (let q = 0; q < 3; q++) { const a = id[I[t * 3 + q]], b = id[I[t * 3 + (q + 1) % 3]]; if (a === b) continue; const k = a < b ? `${a},${b}` : `${b},${a}`, e = open.get(k); if (e) e.n++; else open.set(k, { n: 1, a, b, t, va: I[t * 3 + q], vb: I[t * 3 + (q + 1) % 3] }); }
  const from = new Map(), rims = [...open.values()].filter((e) => e.n === 1), gaps = rims.length, used = new Set();
  for (const e of rims) for (const v of [e.a, e.b]) (from.get(v) ?? from.set(v, []).get(v)).push(e);
  // the shortest way round from one end of an edge to its other end: some corners belong to two holes
  const round = (first) => {
    let front = [[first.a, []]]; const been = new Set([first.a]);
    for (let depth = 0; depth < 16 && front.length; depth++) {
      const next = [];
      for (const [v, path] of front) for (const e of from.get(v)) { if (e === first || used.has(e)) continue; const o = e.a === v ? e.b : e.a; if (o === first.b) return [...path, e]; if (been.has(o)) continue; been.add(o); next.push([o, [...path, e]]); }
      front = next;
    }
    return null;
  };
  for (const first of rims) {
    if (used.has(first)) continue;
    const path = round(first); if (!path || path.length < 2) continue;
    const corners = [first.vb, first.va]; let v = first.a;
    for (const e of path.slice(0, -1)) { const onward = e.a === v; corners.push(onward ? e.vb : e.va); v = onward ? e.b : e.a; }
    const p = corners.map((i) => pos.getElement(i, [])); if (Math.max(...p.map((q) => far(q, p[0]))) > 0.06 * tall(pos)) continue;
    const loop = [first, ...path]; for (const e of loop) used.add(e);
    const sum = loop.map((o) => loop.reduce((s, y) => s + far(tone[o.t], tone[y.t]), 0)), at = mid(loop[sum.indexOf(Math.min(...sum))].t);
    for (let k = 1; k + 1 < corners.length; k++) lids.push([[corners[0], corners[k], corners[k + 1]], at]);
  }
  console.log(`[mend] ${gaps} open edges, ${lids.length} triangles to close the small holes`);
  if (!fresh.length && !lids.length) return;
  // the mended triangles get corners of their own, all on one spot of the good colour
  const n0 = pos.getCount();
  for (const sem of prim.listSemantics()) {
    const a = prim.getAttribute(sem), size = a.getElementSize(), old = a.getArray(), out = new old.constructor(old.length + (fresh.length + lids.length) * 3 * size); out.set(old);
    fresh.forEach(([t], f) => { for (let k = 0; k < 3; k++) for (let e = 0; e < size; e++) out[(n0 + f * 3 + k) * size + e] = old[I[t * 3 + k] * size + e]; }); lids.forEach(([v], f) => { for (let k = 0; k < 3; k++) for (let e = 0; e < size; e++) out[(n0 + (fresh.length + f) * 3 + k) * size + e] = old[v[k] * size + e]; }); a.setArray(out);
  }
  fresh.forEach(([t, [u, v]], f) => { for (let k = 0; k < 3; k++) { uv.setElement(n0 + f * 3 + k, [u + (k === 1 ? 5e-4 : 0), v + (k === 2 ? 5e-4 : 0)]); I[t * 3 + k] = n0 + f * 3 + k; } });
  lids.forEach(([, [u, v]], f) => { for (let k = 0; k < 3; k++) { const i = n0 + (fresh.length + f) * 3 + k; uv.setElement(i, [u + (k === 1 ? 5e-4 : 0), v + (k === 2 ? 5e-4 : 0)]); I.push(i); } });
  prim.getIndices().setArray(new Uint32Array(I));
  console.log(`[mend] ${fresh.length} stray triangles repainted`);
}

for (const mesh of doc.getRoot().listMeshes()) for (const prim of mesh.listPrimitives()) {
  const pos = prim.getAttribute('POSITION'), nor = prim.getAttribute('NORMAL'), uv = prim.getAttribute('TEXCOORD_0'), idx = prim.getIndices();
  let n = pos.getCount(), P = pos.getArray(), I = idx.getArray();

  // stitch the borders of the islands together
  if (!DENSE) {
    const J = prim.getAttribute('JOINTS_0'), W = prim.getAttribute('WEIGHTS_0');
    let lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
    for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], P[i * 3 + k]); hi[k] = Math.max(hi[k], P[i * 3 + k]); }
    const tall = Math.max(...hi.map((h, k) => h - lo[k])), reach = tall * 0.0045, fine = tall * 2e-6;
    const seen = new Map(), g = new Uint32Array(n), at = [];
    for (let i = 0; i < n; i++) { const k = [0, 1, 2].map((q) => Math.round(P[i * 3 + q] / fine)).join(); if (!seen.has(k)) { seen.set(k, at.length); at.push([P[i * 3], P[i * 3 + 1], P[i * 3 + 2]]); } g[i] = seen.get(k); }
    const borders = (id) => { const e = new Map(); for (let t = 0; t < I.length; t += 3) for (let q = 0; q < 3; q++) { const a = id(I[t + q]), b = id(I[t + (q + 1) % 3]); if (a === b) continue; const k = a < b ? a * 1e6 + b : b * 1e6 + a; e.set(k, (e.get(k) ?? 0) + 1); } return [...e].filter(([, c]) => c === 1).map(([k]) => [Math.floor(k / 1e6), k % 1e6]); };
    const open = borders((i) => g[i]), rim = new Set(open.flat()), mates = new Map();
    for (const [a, b] of open) { (mates.get(a) ?? mates.set(a, new Set()).get(a)).add(b); (mates.get(b) ?? mates.set(b, new Set()).get(b)).add(a); }
    const root = Array.from(at, (_, i) => i), find = (i) => { while (root[i] !== i) i = root[i] = root[root[i]]; return i; };
    const cellOf = (p) => p.map((v) => Math.floor(v / reach)), grid = new Map(), dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
    for (const i of rim) { const k = cellOf(at[i]).join(); (grid.get(k) ?? grid.set(k, []).get(k)).push(i); }
    const near = function* (p) { const c = cellOf(p); for (let x = -1; x < 2; x++) for (let y = -1; y < 2; y++) for (let z = -1; z < 2; z++) yield* grid.get([c[0] + x, c[1] + y, c[2] + z].join()) ?? []; };
    const pairs = [];
    for (const i of rim) for (const j of near(at[i])) if (j > i && !mates.get(i).has(j)) { const d = dist(at[i], at[j]); if (d < reach) pairs.push([d, i, j]); }
    pairs.sort((a, b) => a[0] - b[0]);
    // closest pairs first; a cluster never swallows two corners of the same border edge, that would fold a triangle flat
    const members = new Map([...rim].map((i) => [i, [i]]));
    for (const [, i, j] of pairs) { const a = find(i), b = find(j); if (a === b) continue; const A = members.get(a), B = members.get(b); if (A.some((x) => B.some((y) => mates.get(x).has(y)))) continue; root[b] = a; A.push(...B); members.delete(b); }
    const place = at.map((p) => [...p]);
    for (const [r, m] of members) if (m.length > 1) { const c = [0, 1, 2].map((k) => m.reduce((s, i) => s + at[i][k], 0) / m.length); for (const i of m) place[i] = c; void r; }
    // a border corner that faces the middle of a border edge is laid onto that edge
    const lone = [...members].filter(([, m]) => m.length === 1).map(([r]) => r), blend = new Map(), cells = new Map();
    for (const [a, b] of open) { const p = place[a], q = place[b], steps = Math.ceil(dist(p, q) / reach) + 1; for (let s = 0; s <= steps; s++) { const k = cellOf(p.map((v, x) => v + ((q[x] - v) * s) / steps)).join(); (cells.get(k) ?? cells.set(k, new Set()).get(k)).add(a * 1e6 + b); } }
    for (const i of lone) {
      const p = at[i], c = cellOf(p); let best = reach, hit = null;
      for (let x = -1; x < 2; x++) for (let y = -1; y < 2; y++) for (let z = -1; z < 2; z++) for (const key of cells.get([c[0] + x, c[1] + y, c[2] + z].join()) ?? []) {
        const a = Math.floor(key / 1e6), b = key % 1e6; if (a === i || b === i) continue;
        const A = place[a], B = place[b], ab = B.map((v, k) => v - A[k]), l = ab.reduce((s, v) => s + v * v, 0) || 1e-12, t = Math.max(0, Math.min(1, ab.reduce((s, v, k) => s + v * (p[k] - A[k]), 0) / l)), q = A.map((v, k) => v + ab[k] * t), d = dist(p, q);
        if (d < best) { best = d; hit = [a, b, t, q]; }
      }
      if (hit) { place[i] = hit[3]; blend.set(i, hit); }
    }
    // the stitched points move as one: they share the average of their bones
    const first = new Map(); for (let i = 0; i < n; i++) if (!first.has(g[i])) first.set(g[i], i);
    const bones = (i) => { const j = J.getElement(first.get(i), []), w = W.getElement(first.get(i), []); return j.map((b, k) => [b, w[k]]); };
    const mix = (parts) => { const m = new Map(); for (const [list, s] of parts) for (const [b, w] of list) m.set(b, (m.get(b) ?? 0) + w * s); const top = [...m].sort((a, b) => b[1] - a[1]).slice(0, 4), sum = top.reduce((s, [, w]) => s + w, 0) || 1; while (top.length < 4) top.push([0, 0]); return top.map(([b, w]) => [b, w / sum]); };
    const skin = new Map();
    for (const [, m] of members) if (m.length > 1) { const s = mix(m.map((i) => [bones(i), 1 / m.length])); for (const i of m) skin.set(i, s); }
    for (const [i, [a, b, t]] of blend) skin.set(i, mix([[skin.get(a) ?? bones(a), 1 - t], [skin.get(b) ?? bones(b), t]]));
    for (let i = 0; i < n; i++) { for (let k = 0; k < 3; k++) P[i * 3 + k] = place[g[i]][k]; const s = skin.get(g[i]); if (s) { J.setElement(i, s.map(([b]) => b)); W.setElement(i, s.map(([, w]) => w)); } }
    pos.setArray(P);
    const after = borders((i) => find(g[i]));
    console.log(`[stitch] open edges ${open.length} -> ${after.length} (${lone.length - blend.size} loose corners left, ${blend.size} laid onto an edge)`);
  }

  // only now do the islands touch each other, so only now can a patch be compared with what is round it
  if (!DENSE) await mend(prim); n = pos.getCount(); P = pos.getArray(); I = idx.getArray();

  // smooth normals: area weighted, shared by position
  let size = 0;
  for (const v of P) size = Math.max(size, Math.abs(v));
  const cell = size * 1e-5, groups = new Map(), group = new Uint32Array(n);
  for (let i = 0; i < n; i++) {
    const k = `${Math.round(P[i * 3] / cell)},${Math.round(P[i * 3 + 1] / cell)},${Math.round(P[i * 3 + 2] / cell)}`;
    if (!groups.has(k)) groups.set(k, groups.size);
    group[i] = groups.get(k);
  }
  // the same corner under several names moves as one; a step in and a longer step out keeps the volume (Taubin)
  const near = Array.from({ length: groups.size }, () => new Set());
  for (let t = 0; t < I.length; t += 3) for (let q = 0; q < 3; q++) { const a = group[I[t + q]], b = group[I[t + (q + 1) % 3]]; if (a !== b) { near[a].add(b); near[b].add(a); } }
  {
    let at = new Float64Array(groups.size * 3); for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) at[group[i] * 3 + k] = P[i * 3 + k];
    for (const step of [0.42, -0.44, 0.42, -0.44]) {
      const to = Float64Array.from(at);
      near.forEach((set, g) => { if (set.size < 3) return; for (let k = 0; k < 3; k++) { let m = 0; for (const o of set) m += at[o * 3 + k]; to[g * 3 + k] += (m / set.size - at[g * 3 + k]) * step; } });
      at = to;
    }
    for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) P[i * 3 + k] = at[group[i] * 3 + k];
    pos.setArray(P);
  }
  let sum = new Float64Array(groups.size * 3);
  for (let t = 0; t < I.length; t += 3) {
    const [a, b, c] = [I[t] * 3, I[t + 1] * 3, I[t + 2] * 3];
    const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2];
    const N = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
    for (const i of [I[t], I[t + 1], I[t + 2]]) for (let k = 0; k < 3; k++) sum[group[i] * 3 + k] += N[k];
  }
  // light falls on the big shapes: every corner leans toward what its neighbours say
  for (let pass = 0; pass < (DENSE ? 14 : 5); pass++) {
    for (let g = 0; g < groups.size; g++) { const l = Math.hypot(sum[g * 3], sum[g * 3 + 1], sum[g * 3 + 2]) || 1; for (let k = 0; k < 3; k++) sum[g * 3 + k] /= l; }
    const to = Float64Array.from(sum);
    near.forEach((set, g) => { for (const o of set) for (let k = 0; k < 3; k++) to[g * 3 + k] += sum[o * 3 + k]; });
    sum = to;
  }
  const out = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const g = group[i] * 3, l = Math.hypot(sum[g], sum[g + 1], sum[g + 2]) || 1;
    for (let k = 0; k < 3; k++) out[i * 3 + k] = sum[g + k] / l;
  }
  nor.setArray(out);

  // seam padding
  const tex = prim.getMaterial()?.getBaseColorTexture();
  if (!tex) continue;
  const { data, info } = await sharp(tex.getImage()).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width: w, height: h } = info, U = uv.getArray(), mask = new Uint8Array(w * h);
  for (let t = 0; t < I.length; t += 3) {
    const [ax, ay, bx, by, cx, cy] = [0, 1, 2].flatMap((k) => [U[I[t + k] * 2] * w - 0.5, U[I[t + k] * 2 + 1] * h - 0.5]);
    const area = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
    if (Math.abs(area) < 1e-9) continue;
    for (let y = Math.max(0, Math.ceil(Math.min(ay, by, cy))); y <= Math.min(h - 1, Math.max(ay, by, cy)); y++) {
      for (let x = Math.max(0, Math.ceil(Math.min(ax, bx, cx))); x <= Math.min(w - 1, Math.max(ax, bx, cx)); x++) {
        const s = ((bx - ax) * (y - ay) - (by - ay) * (x - ax)) / area, r = ((cx - bx) * (y - by) - (cy - by) * (x - bx)) / area, q = ((ax - cx) * (y - cy) - (ay - cy) * (x - cx)) / area;
        if (s >= 0 && r >= 0 && q >= 0) mask[y * w + x] = 1;
      }
    }
  }
  // chips painted into the picture: a speck unlike everything round it takes the colour of what is round it
  if (!DENSE) {
    const seen = new Uint8Array(w * h), like = (a, b) => Math.abs(data[a * 3] - data[b * 3]) + Math.abs(data[a * 3 + 1] - data[b * 3 + 1]) + Math.abs(data[a * 3 + 2] - data[b * 3 + 2]) < 54, MOST = 420; let mended = 0;
    for (let s = 0; s < w * h; s++) {
      if (!mask[s] || seen[s]) continue;
      const speck = [s], rim = []; seen[s] = 1; let big = false;
      for (let q = 0; q < speck.length; q++) { const i = speck[q], x = i % w; for (const j of [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) { if (j < 0 || j >= w * h || !mask[j] || (seen[j] && !like(i, j))) { if (j >= 0 && j < w * h && mask[j]) rim.push(j); continue; } if (seen[j]) continue; if (like(i, j)) { seen[j] = 1; speck.push(j); } else rim.push(j); } if (speck.length > MOST) big = true; }
      if (big || rim.length < 6) continue;
      const mid = [0, 1, 2].map((k) => { const v = rim.map((j) => data[j * 3 + k]).sort((a, b) => a - b); return v[v.length >> 1]; });
      const off = (i) => Math.abs(data[i * 3] - mid[0]) + Math.abs(data[i * 3 + 1] - mid[1]) + Math.abs(data[i * 3 + 2] - mid[2]);
      // the light in an eye is a speck too, but what is round it is black
      if (mid[0] + mid[1] + mid[2] < 100 || rim.filter((j) => off(j) < 70).length < rim.length * 0.6 || off(s) < 60) continue;
      for (const i of speck) for (let k = 0; k < 3; k++) data[i * 3 + k] = mid[k]; mended++;
    }
    console.log(`[mend] ${mended} specks painted over`);
  }
  // drop the outermost two texels of every island (already stained), then fill everything outside from the nearest good one
  let good = mask;
  for (let pass = 0; pass < (DENSE ? 1 : 2); pass++) {
    const next = new Uint8Array(w * h);
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const i = y * w + x; next[i] = good[i] & good[i - 1] & good[i + 1] & good[i - w] & good[i + w]; }
    good = next;
  }
  const queue = new Int32Array(w * h);
  let head = 0, tail = 0;
  for (let i = 0; i < w * h; i++) if (good[i]) queue[tail++] = i;
  const kept = tail;
  while (head < tail) {
    const i = queue[head++], x = i % w;
    for (const j of [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) {
      if (j < 0 || j >= w * h || good[j]) continue;
      good[j] = 1;
      data[j * 3] = data[i * 3]; data[j * 3 + 1] = data[i * 3 + 1]; data[j * 3 + 2] = data[i * 3 + 2];
      queue[tail++] = j;
    }
  }
  tex.setImage(await sharp(data, { raw: { width: w, height: h, channels: 3 } }).png().toBuffer()).setMimeType('image/png');
  console.log(`[clean] ${n} vertices in ${groups.size} places, texture ${w}x${h}, ${(100 * kept / (w * h)).toFixed(0)}% kept`);
}
// hair is moved by the game (src/view/hair.ts): the motions carry nothing for it
for (const an of doc.getRoot().listAnimations()) for (const c of an.listChannels()) if (/^Hair/.test(c.getTargetNode()?.getName() ?? '')) { const q = c.getSampler(); c.dispose(); if (q && !q.listParents().some((o) => o.propertyType === 'AnimationChannel')) q.dispose(); }
await doc.transform(resample(), prune(), textureCompress({ encoder: sharp, targetFormat: 'webp', quality: DENSE ? 90 : 86, resize: DENSE ? [2048, 2048] : [1024, 1024] }), meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
await io.write(dst, doc);
console.log(`[pack] ${dst}`);
