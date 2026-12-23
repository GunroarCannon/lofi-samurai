// Electricity round a word: short forked strokes that run along its edge in bursts, with a rest between. Cut shapes, thick at the root and
// a hair at the end, the same lightning the fighters have.
import { jag } from './arcs';

const NS = 'http://www.w3.org/2000/svg';
/** The outline of a stroke that gets thinner along the way. */
function blade(p: number[], w: number) {
  const m = p.length / 2, a: string[] = [], b: string[] = [];
  for (let i = 0; i < m; i++) { const x0 = p[Math.max(0, i - 1) * 2]!, y0 = p[Math.max(0, i - 1) * 2 + 1]!, x1 = p[Math.min(m - 1, i + 1) * 2]!, y1 = p[Math.min(m - 1, i + 1) * 2 + 1]!, d = Math.hypot(x1 - x0, y1 - y0) || 1, h = w * 0.5 * (i === m - 1 ? 0 : 1 - (i / m) * 0.75) * (i ? 1 : 0.3), nx = (-(y1 - y0) / d) * h, ny = ((x1 - x0) / d) * h; a.push(`${(p[i * 2]! + nx).toFixed(1)} ${(p[i * 2 + 1]! + ny).toFixed(1)}`); b.unshift(`${(p[i * 2]! - nx).toFixed(1)} ${(p[i * 2 + 1]! - ny).toFixed(1)}`); }
  return `M${a.concat(b).join('L')}Z`;
}
/** Hangs the strokes on `host` (which must be positioned). `on` is asked every time; they go away with the element. `tones`: line round it, colour, core. */
export function crackle(host: HTMLElement, on: () => boolean, tones = ['#1a0603', '#ff8a1c', '#fffbe8']) {
  const s = document.createElementNS(NS, 'svg'); s.setAttribute('class', 'crackle'); s.setAttribute('aria-hidden', 'true');
  const layers = tones.map((c) => { const e = document.createElementNS(NS, 'path'); e.setAttribute('fill', c); s.append(e); return e; }); host.append(s);
  const r = Math.random; let gone = 0, rest = 0, burst = 0, live: { p: number[]; w: number; t: number }[] = [], at = 0;
  const tick = () => {
    if (!host.isConnected) { if (gone++ > 3) clearInterval(timer); return; } gone = 0;
    const lit = on(); s.style.display = lit ? '' : 'none'; if (!lit) return;
    const w = host.offsetWidth, h = host.offsetHeight, m = h * 0.5; if (!w) return; s.setAttribute('viewBox', `${-m} ${-m} ${w + m * 2} ${h + m * 2}`); s.style.cssText = `left:${-m}px;top:${-m}px;width:${w + m * 2}px;height:${h + m * 2}px`;
    live = live.filter((q) => (q.t += 0.3) < 1);
    if (rest-- <= 0) {
      if (burst <= 0) { burst = 2 + Math.floor(r() * 4); at = r(); }
      // round the edge, each one starting near the end of the last
      const round = (k: number): [number, number] => { const q = ((k % 1) + 1) % 1 * 2 * (w + h); return q < w ? [q, 0] : q < w + h ? [w, q - w] : q < w * 2 + h ? [w * 2 + h - q, h] : [0, 2 * (w + h) - q]; };
      const go = (0.09 + r() * 0.13) * (r() < 0.5 ? -1 : 1), [x0, y0] = round(at), [x1, y1] = round(at += go), p = jag(x0, y0, x1, y1, 3, 0.2, 0.12 * Math.sign(go)), size = h * (0.13 + r() * 0.1); live.push({ p, w: size, t: 0 });
      const k = 2 + Math.floor(r() * 4), cx = p[k * 2]! - w / 2, cy = p[k * 2 + 1]! - h / 2, d = Math.hypot(cx / w, cy / h) || 1; live.push({ p: jag(p[k * 2]!, p[k * 2 + 1]!, p[k * 2]! + (cx / w / d) * m * (0.6 + r() * 0.8) + (r() - 0.5) * m, p[k * 2 + 1]! + (cy / h / d) * m * (0.5 + r() * 0.5), 2, 0.22), w: size * 0.6, t: 0.1 });
      if (--burst <= 0) rest = 3 + Math.floor(r() * 9);
    }
    layers.forEach((e, i) => e.setAttribute('d', live.map((q) => blade(q.p, q.w * (1 - q.t * 0.6) * [1.7, 1, 0.42][i]! + (i ? 0 : h * 0.02))).join('')));
  }, timer = setInterval(tick, 55); tick();
}
