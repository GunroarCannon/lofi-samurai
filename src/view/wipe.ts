// Ways from one screen to the next. Each works on a picture of the old screen or on real brush strokes:
//   cut      the old picture is sliced in two and the halves fall away
//   shatter  it breaks like ice from one point
//   brush    a few big strokes cover it, then lift
//   dive     into the S of the logo, and out through it on the other side
import gsap from 'gsap';
import { P, dice, paint, canvas } from './brush';
import { S_PATH } from './logo';

export type WipeKind = 'cut' | 'shatter' | 'brush' | 'dive';
export const INK = '#040a18', DEEP = '#0c3c70', SKY = '#58bdf2', ICE = '#a9e2ff', SNOW = '#f4fcff';

interface Shard { pts: P[]; cx: number; cy: number; vx: number; vy: number; spin: number; wait: number }

export class Wipe {
  private c = document.createElement('canvas'); private x = this.c.getContext('2d')!;
  private strokes: HTMLCanvasElement[] = [];
  private running: gsap.core.Timeline | null = null; private finish: (() => void) | null = null;
  get busy() { return !!this.running; }

  constructor(private grab: () => HTMLCanvasElement) {
    this.c.className = 'wipe';
    document.body.append(this.c);
    // the strokes are painted once and reused: five hands of different weight
    const looks: [string, number, number, number][] = [[INK, 420, 3, 0.3], [DEEP, 300, 8, 0.6], [INK, 520, 13, 0.25], [ICE, 210, 21, 0.75], [INK, 470, 34, 0.35]];
    for (const [color, h, seed, dry] of looks) {
      const [k, x] = canvas(1700, h), r = dice(seed);
      paint(x, [[60, h * 0.55], [500, h * (0.42 + r() * 0.1)], [1000, h * (0.5 + r() * 0.1)], [1650, h * 0.47]], { width: h * 0.86, color, seed, dry, press: (t) => Math.min(1, 0.6 + t * 8) * (1 - Math.max(0, t - 0.86) * 3) });
      this.strokes.push(k);
    }
  }

  private size() { const k = Math.min(devicePixelRatio, 1.5); this.c.width = innerWidth * k; this.c.height = innerHeight * k; this.c.style.display = 'block'; return [this.c.width, this.c.height] as const; }

  /** Run one. `swap` changes the screen underneath at the moment nothing of it can be seen (or at once, for a picture that breaks). */
  run(kind: WipeKind, swap: () => void, at: P = [0.5, 0.5]) {
    if (this.finish) { this.running?.kill(); this.finish(); }
    let swapped = false;
    const once = () => { if (!swapped) { swapped = true; swap(); } };
    const done = () => { once(); this.running = null; this.finish = null; this.c.style.display = 'none'; };
    this.finish = done;
    const tl = this.running = gsap.timeline({ onComplete: done });
    if (kind === 'cut') this.cut(tl, once); else if (kind === 'shatter') this.shatter(tl, once, at); else if (kind === 'brush') this.brush(tl, once); else this.dive(tl, once, at);
    return tl;
  }

  private cut(tl: gsap.core.Timeline, swap: () => void) {
    const old = this.grab(), [w, h] = this.size(), x = this.x, s = { line: 0, part: 0, thin: 1 };
    const a: P = [-w * 0.05, h * 0.78], b: P = [w * 1.05, h * 0.2];
    const half = (up: boolean) => { x.beginPath(); x.moveTo(...a); x.quadraticCurveTo(w * 0.52, h * 0.455, ...b); if (up) { x.lineTo(w * 1.1, -h); x.lineTo(-w * 0.1, -h); } else { x.lineTo(w * 1.1, h * 2); x.lineTo(-w * 0.1, h * 2); } x.closePath(); };
    const draw = () => {
      x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, w, h);
      for (const up of [true, false]) {
        const q = up ? -1 : 1;
        x.save();
        x.translate(q * w * 0.34 * s.part, q * h * 0.9 * s.part); x.translate(w / 2, h / 2); x.rotate(q * 0.09 * s.part); x.translate(-w / 2, -h / 2);
        half(up); x.clip(); x.drawImage(old, 0, 0, w, h);
        x.restore();
      }
      if (s.thin > 0.01) {
        // the light of the blade: hair, belly, hair
        x.fillStyle = '#fff';
        const e = s.line, px = a[0] + (b[0] - a[0]) * e, wide = h * 0.028 * s.thin;
        x.beginPath(); x.moveTo(...a); x.quadraticCurveTo(px * 0.5, h * 0.6 - wide, px, a[1] + (b[1] - a[1]) * e); x.quadraticCurveTo(px * 0.55, h * 0.6 + wide * 0.4, ...a); x.fill();
      }
    };
    draw(); swap();
    tl.to(s, { line: 1, duration: 0.13, ease: 'power4.in', onUpdate: draw })
      .to(s, { part: 0.035, duration: 0.09, ease: 'power2.out', onUpdate: draw })
      .to(s, { part: 1.25, thin: 0, duration: 0.5, ease: 'power3.in', onUpdate: draw });
  }

  private shatter(tl: gsap.core.Timeline, swap: () => void, at: P) {
    const old = this.grab(), [w, h] = this.size(), x = this.x, r = dice(Date.now() & 0xffff), cx = at[0] * w, cy = at[1] * h, big = Math.hypot(w, h);
    // rings of splinters round the point: angles and radii all uneven, small near the blow and large far from it
    const spokes = 15, angles = Array.from({ length: spokes }, (_, i) => ((i + (r() - 0.5) * 0.85) / spokes) * Math.PI * 2).sort((p, q) => p - q), radii = [0, 0.07, 0.19, 0.42, 1.1];
    const grid = radii.map((d) => angles.map((g) => { const k = d * big * (d === 1.1 || d === 0 ? 1 : 0.65 + r() * 0.7); return [cx + Math.cos(g) * k, cy + Math.sin(g) * k] as P; }));
    const shards: Shard[] = [];
    for (let i = 0; i < radii.length - 1; i++) for (let j = 0; j < spokes; j++) {
      const j2 = (j + 1) % spokes, pts = [grid[i]![j]!, grid[i + 1]![j]!, grid[i + 1]![j2]!, grid[i]![j2]!];
      const mx = pts.reduce((s, p) => s + p[0], 0) / 4, my = pts.reduce((s, p) => s + p[1], 0) / 4, d = Math.hypot(mx - cx, my - cy) || 1, push = (0.35 + r() * 0.9) * h;
      shards.push({ pts, cx: mx, cy: my, vx: ((mx - cx) / d) * push, vy: ((my - cy) / d) * push * 0.7 - h * 0.15, spin: (r() - 0.5) * 5, wait: (d / big) * 0.35 + r() * 0.05 });
    }
    const s = { t: 0 };
    const draw = () => {
      x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, w, h);
      for (const q of shards) {
        const t = Math.max(0, s.t - q.wait), k = Math.max(0, 1 - t * 0.7);
        if (t > 1.4) continue;
        x.save();
        x.translate(q.cx + q.vx * t, q.cy + q.vy * t + h * 1.7 * t * t); x.rotate(q.spin * t); x.scale(k, k); x.translate(-q.cx, -q.cy);
        x.beginPath(); q.pts.forEach((p, i) => (i ? x.lineTo(...p) : x.moveTo(...p))); x.closePath();
        x.save(); x.clip(); x.drawImage(old, 0, 0, w, h); x.restore();
        x.strokeStyle = 'rgba(235,250,255,.85)'; x.lineWidth = 1 + (q.wait * 9); x.stroke();
        x.restore();
      }
    };
    draw(); swap();
    tl.to(s, { t: 0.05, duration: 0.14, ease: 'none', onUpdate: draw }).to(s, { t: 1.5, duration: 0.85, ease: 'power1.in', onUpdate: draw });
  }

  private brush(tl: gsap.core.Timeline, swap: () => void) {
    const [w, h] = this.size(), x = this.x, lanes = this.strokes.map((c, i) => ({ c, in: 0, out: 0, y: [0.2, 0.55, 0.52, 0.36, 0.86][i]!, tall: [0.72, 0.5, 0.86, 0.3, 0.74][i]!, dir: i % 2 ? -1 : 1 }));
    const draw = () => {
      x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, w, h);
      x.translate(w / 2, h / 2); x.rotate(-0.13);
      const L = w * 1.35;
      for (const l of lanes) {
        if (l.in <= 0 || l.out >= 1) continue;
        const from = -L / 2 + L * l.out, to = -L / 2 + L * l.in;
        x.save(); x.scale(l.dir, 1);
        x.beginPath(); x.rect(from, -h * 2, to - from, h * 4); x.clip();
        x.drawImage(l.c, -L / 2, (l.y - 0.5) * h * 1.25 - (l.tall * h * 1.1) / 2, L, l.tall * h * 1.1);
        x.restore();
      }
    };
    lanes.forEach((l, i) => tl.to(l, { in: 1, duration: 0.3, ease: 'power3.inOut', onUpdate: draw }, i * 0.055));
    tl.add(swap, 0.55);
    lanes.forEach((l, i) => tl.to(l, { out: 1, duration: 0.36, ease: 'power3.inOut', onUpdate: draw }, 0.62 + i * 0.05));
  }

  private dive(tl: gsap.core.Timeline, swap: () => void, at: P) {
    const [w, h] = this.size(), x = this.x, s = { fill: 0.02, hole: 0, turn: 0 }, path = new Path2D(S_PATH), k = Math.max(w, h) / 1000;
    const shape = (size: number, turn: number, px: number, py: number) => { x.setTransform(1, 0, 0, 1, 0, 0); x.translate(px, py); x.rotate(turn); x.scale(size * k, size * k); x.translate(-330, -260); x.fill(path); };
    const draw = () => {
      x.setTransform(1, 0, 0, 1, 0, 0); x.globalCompositeOperation = 'source-over'; x.clearRect(0, 0, w, h);
      x.fillStyle = INK; if (s.fill > 0.4) shape((s.fill - 0.4) * 1.3, s.turn, at[0] * w, at[1] * h);
      x.fillStyle = SNOW; shape(s.fill, s.turn, at[0] * w, at[1] * h);
      if (s.fill > 13) { x.setTransform(1, 0, 0, 1, 0, 0); x.fillRect(0, 0, w, h); }
      if (s.hole > 0) { x.globalCompositeOperation = 'destination-out'; shape(s.hole, 0.35 - s.hole * 0.02, w * 0.5, h * 0.5); if (s.hole > 13) { x.setTransform(1, 0, 0, 1, 0, 0); x.fillRect(0, 0, w, h); } }
    };
    tl.to(s, { fill: 14, turn: -0.2, duration: 0.55, ease: 'power3.in', onUpdate: draw }).add(swap).to(s, { hole: 14, duration: 0.6, ease: 'power3.in', onUpdate: draw }, '+=0.05');
  }
}
