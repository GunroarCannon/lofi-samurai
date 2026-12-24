// A loaded brush for flat canvases: pressure that swells and lifts, bristles that run dry at their own time.
// Nothing here repeats at a fixed step: no two edges match.
export type P = [number, number];

/** Small repeatable random numbers, so a painted shape is the same every time it is asked for. */
export function dice(seed: number) {
  let s = (seed * 2654435761) >>> 0 || 1;
  return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
}

export const at = (p: P[], t: number): P => {
  const n = p.length - 1, i = Math.min(n - 1, Math.floor(t * n)), k = t * n - i;
  const a = p[Math.max(0, i - 1)]!, b = p[i]!, c = p[i + 1]!, d = p[Math.min(n, i + 2)]!;
  const f = (w: number, x: number, y: number, z: number) => 0.5 * (2 * x + (y - w) * k + (2 * w - 5 * x + 4 * y - z) * k * k + (3 * x - w - 3 * y + z) * k ** 3);
  return [f(a[0], b[0], c[0], d[0]), f(a[1], b[1], c[1], d[1])];
};

export interface Stroke {
  width: number; color: string; seed?: number;
  /** Pressure along the stroke, 0..1 in and out. */
  press?: (t: number) => number;
  /** How early the ink runs out: 0 never, 1 almost at once. */
  dry?: number;
  /** How much of the stroke is laid so far. */
  upTo?: number;
}

/** Lands heavy, leans in, and flicks off the paper. */
export const PRESS = (t: number) => Math.min(1, 0.55 + t * 6) * (0.86 + 0.18 * Math.sin(t * 5.1 + 0.6)) * (1 - Math.max(0, t - 0.72) / 0.28 * 0.72);

export function paint(x: CanvasRenderingContext2D, pts: P[], s: Stroke) {
  const r = dice(s.seed ?? 7), press = s.press ?? PRESS, dry = s.dry ?? 0.5, end = s.upTo ?? 1;
  if (end <= 0) return;
  const steps = 64, hairs = Math.max(10, Math.min(70, Math.round(s.width / 2.2)));
  const line = Array.from({ length: steps + 1 }, (_, i) => at(pts, i / steps));
  const normal = line.map((_, i) => { const a = line[Math.max(0, i - 1)]!, b = line[Math.min(steps, i + 1)]!, l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l] as P; });
  x.save();
  x.strokeStyle = s.color; x.lineCap = 'round'; x.lineJoin = 'round';
  // the wet belly of the stroke, then the hairs round it
  x.fillStyle = s.color;
  const solidEnd = Math.min(end, 1 - dry * 0.45), n = Math.max(2, Math.floor(steps * solidEnd));
  const wob = Array.from({ length: 6 }, () => r() * 6);
  // a place on the stroke: `t` along it, `v` across it (-1..1 is the wet width)
  const spot = (t: number, v: number): P => {
    const f = Math.max(0, Math.min(steps, t * steps)), i = Math.min(steps - 1, Math.floor(f)), k = f - i, a = line[i]!, b = line[i + 1]!, c = normal[i]!, d = normal[i + 1]!, j = v > 0 ? 0 : 1;
    const w = v * s.width * 0.5 * press(t) * (0.8 + 0.09 * Math.sin(t * 9 + wob[j]!) + 0.07 * Math.sin(t * 23 + wob[j + 2]!));
    return [a[0] + (b[0] - a[0]) * k + (c[0] + (d[0] - c[0]) * k) * w, a[1] + (b[1] - a[1]) * k + (c[1] + (d[1] - c[1]) * k) * w];
  };
  // The wet part never stops on a line: it breaks into tongues, each its own width and length, with gaps of its own depth between them.
  const e = dice((s.seed ?? 7) * 31 + 5), stop = n / steps;
  const torn = (start: number, from: number, to: number, base: number, back: number, out: number) => {
    let v = from, was = start; const way = Math.sign(to - from);
    while ((to - v) * way > 0.001) {
      let next = v + way * (0.05 + e() ** 2 * 0.3); if ((to - next) * way < 0.05) next = to;
      const mid = v + (next - v) * (0.3 + e() * 0.4), tip = base + out * (e() ** 1.6 * 1.25 - 0.3) * (1 - 0.45 * mid * mid), gap = next === to ? base - back * 0.5 : base - back * e();
      // laid point by point along the stroke, so a tongue bends with a ring instead of cutting across it
      const run = (t0: number, v0: number, t1: number, v1: number, tc: number, vc: number) => { const m = Math.max(3, Math.ceil(Math.abs(t1 - t0) * steps)); for (let i = 1; i <= m; i++) { const k = i / m, q = 1 - k; x.lineTo(...spot(q * q * t0 + 2 * q * k * tc + k * k * t1, q * q * v0 + 2 * q * k * vc + k * k * v1)); } };
      run(was, v, tip, mid, (was + tip) / 2, v + (mid - v) * 0.2); run(tip, mid, gap, next, (gap + tip) / 2, next - (next - mid) * 0.2);
      v = next; was = gap;
    }
  };
  const back = Math.min(stop * 0.5, 0.03 + dry * 0.34), out = Math.min(end - stop + 0.02, 0.03 + dry * 0.4), root = Math.max(0, stop - back * 0.5), foot = Math.min(0.03, stop * 0.2);
  x.beginPath(); x.moveTo(...spot(foot, 1));
  for (let i = Math.ceil(foot * steps); i / steps < root; i++) x.lineTo(...spot(i / steps, 1));
  x.lineTo(...spot(root, 1)); torn(root, 1, -1, stop, back, out);
  for (let i = Math.floor(root * steps); i / steps > foot; i--) x.lineTo(...spot(i / steps, -1));
  x.lineTo(...spot(foot, -1)); torn(foot, -1, 1, foot * 0.6, -foot * 0.8, -foot);
  x.closePath(); x.fill();
  for (let h = 0; h < hairs; h++) {
    const off = (r() * 2 - 1) * 0.5, from = Math.floor(r() * r() * 5), runs = Math.min(end, 1 - dry * r() * 0.55), phase = r() * 9;
    x.lineWidth = 0.6 + r() * r() * s.width * 0.07;
    x.globalAlpha = 0.55 + r() * 0.45;
    x.beginPath();
    // every hair starts, skips and stops at its own places, not on steps shared with the rest
    let pen = false; const own = e();
    for (let i = from; i + own <= steps * runs; i++) {
      const t = (i + own) / steps, w = s.width * press(t) * (off * 1.12 + 0.012 * Math.sin(t * 14 + phase));
      // where the brush is dry the hair skips the paper now and then
      const lift = t > runs - 0.3 * dry && Math.sin(t * 61 + phase * 7) > 0.55 - (t - runs + 0.3) * 1.5;
      const a = line[i]!, b = line[Math.min(steps, i + 1)]!, px = a[0] + (b[0] - a[0]) * own + normal[i]![0] * w, py = a[1] + (b[1] - a[1]) * own + normal[i]![1] * w;
      if (!pen || lift) { x.moveTo(px, py); pen = true; } else x.lineTo(px, py);
    }
    x.stroke();
  }
  x.restore();
}

/** The ten digits as the brush goes: each one or two strokes, in a box one high and .9 wide. */
const DIGITS: P[][][] = [
  [[[0.5, 0.07], [0.2, 0.2], [0.12, 0.56], [0.3, 0.9], [0.62, 0.88], [0.8, 0.5], [0.68, 0.14], [0.44, 0.08]]],
  [[[0.24, 0.27], [0.42, 0.14], [0.54, 0.05]], [[0.55, 0.05], [0.51, 0.4], [0.5, 0.7], [0.45, 0.97]]],
  [[[0.14, 0.28], [0.32, 0.08], [0.62, 0.08], [0.72, 0.3], [0.5, 0.58], [0.12, 0.9]], [[0.12, 0.89], [0.4, 0.84], [0.68, 0.93], [0.9, 0.86]]],
  [[[0.14, 0.14], [0.46, 0.04], [0.72, 0.18], [0.58, 0.4], [0.32, 0.47]], [[0.34, 0.46], [0.68, 0.5], [0.8, 0.7], [0.56, 0.93], [0.1, 0.9]]],
  [[[0.5, 0.05], [0.3, 0.34], [0.08, 0.64], [0.5, 0.63], [0.92, 0.59]], [[0.66, 0.34], [0.63, 0.65], [0.6, 0.99]]],
  [[[0.84, 0.08], [0.55, 0.11], [0.26, 0.12]], [[0.27, 0.12], [0.2, 0.46], [0.52, 0.4], [0.8, 0.58], [0.68, 0.87], [0.1, 0.92]]],
  [[[0.68, 0.05], [0.34, 0.3], [0.16, 0.66], [0.34, 0.94], [0.68, 0.88], [0.76, 0.64], [0.5, 0.52], [0.2, 0.7]]],
  [[[0.08, 0.16], [0.45, 0.1], [0.86, 0.1]], [[0.86, 0.1], [0.62, 0.4], [0.46, 0.7], [0.38, 0.98]]],
  [[[0.7, 0.2], [0.46, 0.05], [0.22, 0.22], [0.46, 0.46], [0.76, 0.7], [0.5, 0.94], [0.16, 0.76], [0.42, 0.48], [0.7, 0.22]]],
  [[[0.74, 0.26], [0.46, 0.06], [0.18, 0.28], [0.42, 0.5], [0.72, 0.3]], [[0.75, 0.22], [0.7, 0.6], [0.42, 0.97]]],
];
/** A whole number painted by hand. Returns the picture and how wide it is for its height. */
export function numeral(n: string, size: number, color: string): { url: string; wide: number } {
  const step = 0.82, wide = 0.96 + step * (n.length - 1) + 0.3, [c, x] = canvas(size * wide, size * 1.2);
  [...n].forEach((d, i) => (DIGITS[Number(d)] ?? []).forEach((s, k) => paint(x, s.map(([a, b]): P => [(a + i * step + 0.15) * size, (b + 0.1) * size]), { width: size * 0.2, color, seed: 11 + Number(d) * 7 + k * 3 + i, dry: 0.42, press: (t) => 0.72 + 0.4 * Math.sin(Math.min(1, t * 1.7) * 2.4) - 0.34 * Math.max(0, t - 0.7) / 0.3 })));
  return { url: c.toDataURL(), wide: wide / 1.2 };
}

/** Pictures that become textures live in main memory: a canvas on the graphics chip is wiped when the chip resets, and an empty one draws as solid black. */
export const KEPT: CanvasRenderingContext2DSettings = { willReadFrequently: true };
export function canvas(w: number, h: number) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h));
  return [c, c.getContext('2d', KEPT)!] as const;
}

/** A single brushed bar, as a picture for CSS (background or mask). */
export function swipe(w: number, h: number, seed: number, color = '#000', dry = 0.35, bow = 0.12): string {
  const [c, x] = canvas(w, h);
  paint(x, [[h * 0.3, h * (0.5 + bow)], [w * 0.35, h * 0.5], [w * 0.7, h * (0.5 - bow * 0.4)], [w - h * 0.25, h * (0.5 + bow * 0.5)]], { width: h * 0.86, color, seed, dry });
  return c.toDataURL();
}

/** One circle in one breath: heavy where it lands, dry where it leaves, never quite closed. */
export function enso(size: number, color: string, seed = 3): string {
  const [c, x] = canvas(size, size), m = size / 2, r = size * 0.38;
  const pts: P[] = Array.from({ length: 15 }, (_, i) => { const a = -Math.PI / 2 + 0.12 + (i / 14) * Math.PI * 1.94, k = r * (1 + 0.035 * Math.sin(i * 1.9)); return [m + Math.cos(a) * k, m + Math.sin(a) * k * 0.98]; });
  paint(x, pts, { width: size * 0.15, color, seed, dry: 0.75, press: (t) => 0.62 + 0.5 * Math.sin(Math.min(1, t * 1.5) * Math.PI * 0.8) * (1 - t * 0.55) });
  return c.toDataURL();
}
