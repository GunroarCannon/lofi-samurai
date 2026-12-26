// The logo, after the owner's sketch, painted by hand: every letter is strokes of a loaded brush, none of it is a font.
// LOFI is written small in the dark, one great S is painted round it and stamped down, AMURAI is cut in beside its blade.
import gsap from 'gsap';
import { P, at, canvas, dice, paint } from './brush';

const INK = '#040a18', SNOW = '#f4fcff', ICE = '#a9e2ff';
/** Pressure through keys [when, how hard]. */
const keys = (...k: [number, number][]) => (t: number) => { let i = 0; while (i < k.length - 2 && t > k[i + 1]![0]) i++; const [a, p] = k[i]!, [b, q] = k[i + 1]!, u = Math.max(0, Math.min(1, (t - a) / (b - a))); return p + (q - p) * u * u * (3 - 2 * u); };

/** The S on a 1000 x 1000 sheet: lands as a point, swells into a head big enough to hold a word, thins at the waist, and leaves as a blade. */
const S: P[] = [[968, 300], [872, 176], [690, 112], [460, 118], [246, 176], [146, 306], [214, 436], [420, 508], [648, 572], [806, 668], [812, 800], [650, 890], [400, 900], [30, 742]];
const S_PRESS = keys([0, 0.04], [0.1, 0.5], [0.26, 1.12], [0.42, 0.94], [0.55, 0.56], [0.72, 0.92], [0.86, 0.62], [1, 0.02]);
/** The outline of that S, for the way out of the title. */
export const S_PATH = 'M968 300 C868 128 716 6 470 8 C240 12 40 130 26 316 C16 486 160 566 392 612 L640 668 L700 716 C706 772 620 806 440 806 L30 742 C200 950 420 1020 640 992 C860 964 930 830 916 690 C900 560 780 500 640 470 L420 412 L300 340 C360 262 560 232 740 246 Z';

interface Mark { pts: P[]; w: number; press?: (t: number) => number }
const down = keys([0, 0.7], [0.12, 1.05], [0.6, 0.86], [1, 0.05]), flick = keys([0, 0.35], [0.2, 1], [0.7, 0.8], [1, 0.04]), swell = keys([0, 0.1], [0.3, 0.9], [0.7, 1], [1, 0.12]);
/** Letters on sheets of their own, legs that run long and end in points, as drawn in the sketch. */
const LETTERS: Record<string, { w: number; h: number; marks: Mark[] }> = {
  A: { w: 330, h: 520, marks: [{ pts: [[196, 40], [150, 190], [92, 350], [22, 478]], w: 66, press: down }, { pts: [[184, 52], [226, 190], [262, 320], [318, 452]], w: 74, press: down }, { pts: [[70, 330], [160, 300], [292, 296]], w: 44, press: flick }] },
  // the two strokes in the middle are one: down into the valley and up out of it without lifting the brush
  M: { w: 440, h: 520, marks: [{ pts: [[76, 60], [70, 210], [48, 360], [14, 500]], w: 68, press: down }, { pts: [[60, 62], [112, 150], [164, 246], [212, 338], [262, 238], [314, 142], [370, 48]], w: 62, press: keys([0, 0.75], [0.25, 0.95], [0.5, 1.12], [0.75, 0.85], [1, 0.7]) }, { pts: [[366, 46], [380, 180], [394, 306], [432, 440]], w: 78, press: down }] },
  U: { w: 350, h: 520, marks: [{ pts: [[60, 60], [46, 210], [66, 350], [160, 402], [262, 340], [296, 200], [318, 34]], w: 70, press: keys([0, 0.8], [0.2, 1.05], [0.5, 0.75], [0.75, 0.95], [1, 0.1]) }] },
  R: { w: 360, h: 560, marks: [{ pts: [[84, 50], [78, 200], [60, 380], [30, 540]], w: 72, press: down }, { pts: [[62, 78], [190, 40], [292, 106], [250, 200], [96, 254]], w: 60, press: keys([0, 0.4], [0.3, 1], [0.7, 0.85], [1, 0.15]) }, { pts: [[120, 246], [214, 330], [346, 476]], w: 78, press: down }] },
  I: { w: 190, h: 640, marks: [{ pts: [[104, 30], [96, 220], [86, 430], [40, 630]], w: 84, press: down }, { pts: [[24, 70], [96, 52], [176, 60]], w: 40, press: flick }] },
  // for names painted like AMURAI
  W: { w: 470, h: 520, marks: [{ pts: [[30, 30], [66, 180], [104, 320], [142, 446], [196, 300], [240, 130]], w: 68, press: keys([0, 0.6], [0.2, 1.05], [0.55, 1], [1, 0.5]) }, { pts: [[236, 126], [270, 290], [310, 440], [372, 260], [466, -30]], w: 68, press: keys([0, 0.6], [0.3, 1.05], [0.5, 1.1], [1, 0.04]) }] },
  Q: { w: 360, h: 520, marks: [{ pts: [[214, 40], [84, 110], [40, 260], [104, 408], [226, 398], [316, 262], [290, 112], [170, 30]], w: 70, press: keys([0, 0.4], [0.25, 1.1], [0.55, 0.8], [0.75, 1], [1, 0.1]) }] },
  D: { w: 370, h: 560, marks: [{ pts: [[84, 50], [80, 190], [66, 330], [40, 470]], w: 72, press: down }, { pts: [[24, 80], [170, 40], [312, 130], [330, 270], [220, 400], [30, 474]], w: 68, press: keys([0, 0.3], [0.3, 0.95], [0.6, 1.1], [1, 0.04]) }] },
  N: { w: 390, h: 600, marks: [{ pts: [[76, 60], [72, 210], [54, 350], [16, 510]], w: 68, press: down }, { pts: [[58, 50], [150, 190], [240, 330], [324, 452]], w: 74, press: keys([0, 0.6], [0.3, 1.1], [1, 0.6]) }, { pts: [[346, -20], [340, 140], [330, 300], [322, 456]], w: 62, press: keys([0, 0.05], [0.4, 0.9], [1, 0.7]) }] },
  T: { w: 380, h: 660, marks: [{ pts: [[196, 60], [188, 230], [176, 420], [120, 640]], w: 80, press: down }, { pts: [[10, 96], [130, 62], [260, 56], [420, 10]], w: 58, press: flick }] },
  L: { w: 190, h: 250, marks: [{ pts: [[50, 16], [40, 120], [34, 214]], w: 34, press: down }, { pts: [[32, 206], [96, 208], [170, 186]], w: 32, press: flick }] },
  O: { w: 200, h: 250, marks: [{ pts: [[112, 28], [42, 66], [30, 160], [94, 220], [164, 160], [158, 62], [96, 24]], w: 32, press: keys([0, 0.5], [0.3, 1], [0.7, 0.8], [1, 0.2]) }] },
  F: { w: 170, h: 250, marks: [{ pts: [[44, 26], [40, 120], [22, 238]], w: 34, press: down }, { pts: [[34, 34], [92, 26], [160, 14]], w: 30, press: flick }, { pts: [[38, 118], [84, 112], [132, 102]], w: 26, press: flick }] },
  i: { w: 80, h: 250, marks: [{ pts: [[44, 20], [40, 120], [26, 236]], w: 36, press: down }] },
};

function letter(ch: string, seed: number, body: string, edge = 0) {
  const l = LETTERS[ch]!, pad = 40, [c, x] = canvas(l.w + pad * 2, l.h + pad * 2);
  x.translate(pad, pad);
  if (edge) l.marks.forEach((m, i) => paint(x, m.pts, { width: m.w + edge, color: INK, seed: seed + i, press: m.press, dry: 0.12 }));
  l.marks.forEach((m, i) => paint(x, m.pts, { width: m.w, color: body, seed: seed + i, press: m.press, dry: 0.3 }));
  return c;
}

/** SWORD SAINT in the hand of the logo: its big S twice, the rest cut in beside it. letter, x, y, size, turn. */
const SAINT: [string, number, number, number, number][] = [['W', 470, 130, 0.92, -3], ['Q', 892, 168, 0.84, 4], ['R', 1200, 120, 0.9, -2], ['D', 1514, 150, 0.9, 3], ['A', 2450, 150, 0.95, -2], ['I', 2760, 60, 0.86, 3], ['N', 2910, 140, 0.92, -3], ['T', 3240, 60, 0.94, 2]];
function saintWord(color: string, edge: string | null) {
  return once(`saint${color}${edge}`, 3700, 820, (x) => {
    for (const tone of edge ? [edge, color] : [color]) {
      const more = tone === edge ? 34 : 0;
      for (const [k, left] of [[0.56, 40], [0.56, 1940]] as const) { x.save(); x.translate(left, 80); x.scale(k, k * 1.12); paint(x, S, { width: 210 + more * 1.8, color: tone, seed: 5 + left, press: S_PRESS, dry: more ? 0.1 : 0.34 }); x.restore(); }
      SAINT.forEach(([ch, l, t, size, turn], i) => { x.save(); x.translate(l, t); x.rotate((turn * Math.PI) / 180); x.scale(size, size); LETTERS[ch]!.marks.forEach((m, n) => paint(x, m.pts, { width: m.w + more, color: tone, seed: 200 + i * 11 + n, press: m.press, dry: more ? 0.12 : 0.3 })); x.restore(); });
    }
  });
}

/** That name for a menu: in ink while it waits, white when it is chosen, and then in two halves for the sword to knock apart. */
export function putSaint(box: HTMLElement) {
  box.setAttribute('role', 'img'); box.setAttribute('aria-label', 'Sword Saint'); box.textContent = '';
  for (const part of ['wait', 'high', 'low']) { const from = part === 'wait' ? saintWord(INK, null) : saintWord(SNOW, INK), [c, x] = canvas(from.width / 2, from.height / 2); x.imageSmoothingQuality = 'high'; x.drawImage(from, 0, 0, c.width, c.height); c.className = part; box.append(c); }
}

/** Where things sit on the 2560 x 1060 sheet: letter, x, y (and size, turn). */
const LOFI: [string, number, number][] = [['L', 196, 28], ['O', 352, 6], ['F', 548, 18], ['i', 690, 2]];
const AMURAI: [string, number, number, number, number][] = [['A', 930, 250, 0.98, -3], ['M', 1204, 232, 0.92, 2], ['U', 1604, 250, 0.86, -2], ['R', 1862, 188, 0.94, 3], ['A', 2146, 232, 0.9, 1], ['I', 2392, 110, 0.98, -5]];

export const logoHtml = () => '<div class="logo" role="img" aria-label="Lofi Samurai"><div class="word"><canvas class="drops"></canvas><canvas class="s"></canvas><canvas class="lofi"></canvas><div class="amurai"></div></div></div>';

/** What is painted once and shown many times. The animation only uncovers it: a brush of seventy hairs is too slow to paint sixty times a second. */
const done = new Map<string, HTMLCanvasElement>();
function once(name: string, w: number, h: number, draw: (x: CanvasRenderingContext2D) => void) { let c = done.get(name); if (!c) { const [k, x] = canvas(w, h); draw(x); done.set(name, c = k); } return c; }
const MARKS = LOFI.flatMap(([ch, x, y], i) => LETTERS[ch]!.marks.map((m, k) => ({ x, y, m, seed: 60 + i * 7 + k })));
const small = (color: string) => once(`lofi${color}`, 1040, 420, (x) => { for (const k of MARKS) { x.save(); x.translate(k.x, k.y); paint(x, k.m.pts, { width: k.m.w, color, seed: k.seed, press: k.m.press, dry: 0.2 }); x.restore(); } });
// the brush swells past the line it follows: the sheet has a wide margin so nothing is cut off
const great = () => once('s', 1160, 1240, (x) => { x.translate(60, 110); paint(x, S.map(([a, b]) => [a + 18, b + 24] as P), { width: 318, color: INK, seed: 5, press: S_PRESS, dry: 0.3 }); paint(x, S, { width: 300, color: SNOW, seed: 5, press: S_PRESS, dry: 0.34 }); });
const cast = (i: number) => { const ch = AMURAI[i]![0], l = LETTERS[ch]!; return once(`${ch}${i}`, l.w + 80, l.h + 80, (x) => x.drawImage(letter(ch, 100 + i * 11, SNOW, 30), 0, 0)); };
/** Paints all of it, before anybody looks. */
export function inkLogo() { small(ICE); small(INK); great(); AMURAI.forEach((_, i) => cast(i)); saintWord(INK, null); saintWord(SNOW, INK); }
/** Lays down where the brush has been: `lanes` strokes side by side that end at different places, so the wet end is torn and not cut. */
function uncover(x: CanvasRenderingContext2D, pts: P[], width: number, t: number, lanes: number) {
  const n = 40, line = Array.from({ length: n + 1 }, (_, i) => at(pts, i / n)); x.lineCap = 'round'; x.lineJoin = 'round'; x.strokeStyle = '#000'; x.lineWidth = lanes > 1 ? (width / lanes) * 1.7 : width;
  for (let l = 0; l < lanes; l++) {
    const side = lanes > 1 ? (l / (lanes - 1) - 0.5) * width : 0, end = Math.max(0, t >= 1 ? 1 : t - ((l * 5) % 7) * 0.011) * n; x.beginPath();
    for (let i = 0; i <= Math.ceil(end); i++) {
      const k = Math.min(i, end), f = Math.min(n - 1, Math.floor(k)), a = line[f]!, b = line[f + 1]!, u = k - f, len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const px = a[0] + (b[0] - a[0]) * u - ((b[1] - a[1]) / len) * side, py = a[1] + (b[1] - a[1]) * u + ((b[0] - a[0]) / len) * side; if (i) x.lineTo(px, py); else x.moveTo(px, py);
    }
    x.stroke();
  }
}

/** Shows the logo and says when to do it. */
export class Logo {
  private s: CanvasRenderingContext2D; private lofi: CanvasRenderingContext2D;

  constructor(private root: HTMLElement) {
    const get = (c: string, w: number, h: number) => { const k = root.querySelector<HTMLCanvasElement>(`canvas.${c}`)!; k.width = w; k.height = h; return k.getContext('2d')!; };
    this.s = get('s', 1160, 1240); this.lofi = get('lofi', 1040, 420);
    // drops thrown off by the stamp: many tiny, a few fat, none round
    const d = get('drops', 1160, 1240), r = dice(9); d.fillStyle = SNOW; d.translate(60, 110);
    for (let i = 0; i < 90; i++) { const a = r() * 6.283, far = 330 + r() ** 0.6 * 250, q = 2 + r() ** 5 * 34; d.save(); d.translate(480 + Math.cos(a) * far * 1.02, 500 + Math.sin(a) * far * 0.95); d.rotate(a); d.beginPath(); d.ellipse(0, 0, q * (1.2 + r() * 2), q * 0.7, 0, 0, 6.3); d.fill(); d.restore(); }
    const box = root.querySelector('.amurai')!;
    AMURAI.forEach(([, x, y, size, turn], i) => {
      const from = cast(i), [c, k] = canvas(from.width, from.height), e = document.createElement('div'); k.drawImage(from, 0, 0); e.className = 'ch';
      e.style.cssText = `left:${((x - 40) / 2560) * 100}%;top:${((y - 40) / 1060) * 100}%;width:${((c.width * size) / 2560) * 100}%;rotate:${turn}deg`;
      e.append(c); box.append(e);
    });
  }

  /** LOFI, stroke by stroke: t runs over all of it. */
  private write(t: number, color = ICE) {
    const x = this.lofi, on = t * MARKS.length; x.clearRect(0, 0, 1040, 420); if (t <= 0) return;
    if (t < 1) { MARKS.forEach((k, i) => { const up = Math.min(1, on - i); if (up <= 0) return; x.save(); x.translate(k.x, k.y); uncover(x, k.m.pts, k.m.w * 1.5, up, 1); x.restore(); }); x.globalCompositeOperation = 'source-in'; }
    x.drawImage(small(color), 0, 0); x.globalCompositeOperation = 'source-over';
  }
  private brush(t: number) {
    const x = this.s; x.clearRect(0, 0, 1160, 1240); if (t <= 0) return;
    if (t < 1) { x.save(); x.translate(66, 118); uncover(x, S, 330, t, 7); x.restore(); x.globalCompositeOperation = 'source-in'; }
    x.drawImage(great(), 0, 0); x.globalCompositeOperation = 'source-over';
  }

  /** All of it at once, for the corner of a page. */
  whole() { this.brush(1); this.write(1, INK); return this; }

  opening(on: { pen: () => void; brush: () => void; stamp: () => void; letter: (i: number) => void }) {
    const q = gsap.utils.selector(this.root), word = q('.word'), p = { w: 0, s: 0 }, tl = gsap.timeline({ defaults: { ease: 'power3.out' } });
    let inked = false;
    gsap.set(q('.ch'), { opacity: 0 }); gsap.set(q('.drops'), { opacity: 0 }); this.write(0); this.brush(0);
    // so close that LOFI is all there is
    gsap.set(word, { transformOrigin: '18% 22%', scale: 2.05, xPercent: 26, yPercent: 14, rotation: 0 });
    tl.to(p, { w: 1, duration: 1.05, ease: 'none', onUpdate: () => { if (!inked) this.write(p.w); } }, 0.3);
    for (let i = 0; i < 7; i++) tl.add(on.pen, 0.3 + i * 0.15);
    // the S comes round it in one breath
    tl.addLabel('paint', 1.55).add(on.brush, 'paint')
      .to(p, { s: 1, duration: 0.6, ease: 'power2.inOut', onUpdate: () => { this.brush(p.s); if (p.s > 0.3 && !inked) { inked = true; this.write(1, INK); } } }, 'paint')
      .to(word, { scale: 1.5, xPercent: 13, yPercent: 6, rotation: 3, duration: 0.62, ease: 'power2.inOut' }, 'paint')
      // lifted off the paper, held for a moment, and stamped
      .to(word, { scale: 1.9, rotation: -4, duration: 0.24, ease: 'power2.out' }, 'paint+=0.72')
      .addLabel('stamp', 'paint+=1.04')
      .to(word, { scale: 1, xPercent: 0, yPercent: 0, rotation: 0, duration: 0.15, ease: 'power4.in' }, 'stamp')
      .add(on.stamp, 'stamp+=0.15')
      .fromTo(q('.drops'), { opacity: 1, scale: 0.5 }, { opacity: 1, scale: 1, duration: 0.22, ease: 'expo.out', immediateRender: false }, 'stamp+=0.15')
      .fromTo(q('canvas.s'), { scale: 1.09 }, { scale: 1, duration: 0.3, ease: 'elastic.out(1.2, 0.4)', immediateRender: false }, 'stamp+=0.15')
      .addLabel('cut', 'stamp+=0.75');
    const from = [[-60, -110, 40], [30, 130, -50], [0, -150, 25], [110, 90, 70], [-20, 150, -35], [190, -60, 90]];
    q('.ch').forEach((c, i) => {
      const [x, y, r] = from[i]!;
      tl.add(() => on.letter(i), `cut+=${0.24 + i * 0.08}`).fromTo(c, { xPercent: x, yPercent: y, rotation: r, scale: i % 2 ? 2.6 : 0.3, opacity: 0 }, { xPercent: 0, yPercent: 0, rotation: 0, scale: 1, opacity: 1, duration: 0.26, ease: 'power4.in' }, `cut+=${i * 0.08}`);
    });
    return tl;
  }
}
