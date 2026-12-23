// Electricity round a word: jagged threads that jump from one edge to another a dozen times a second, for as long as the word is lit.
const NS = 'http://www.w3.org/2000/svg';
/** Hangs the threads on `host` (which must be positioned). `on` is asked every time; they go away with the element. */
export function crackle(host: HTMLElement, on: () => boolean, tones = ['#ffffff', '#ffd23c', '#ff7a1c']) {
  const s = document.createElementNS(NS, 'svg'); s.setAttribute('class', 'crackle'); s.setAttribute('aria-hidden', 'true'); const p = Array.from({ length: 6 }, (_, i) => { const e = document.createElementNS(NS, 'path'); e.setAttribute('stroke', tones[i % tones.length]!); s.append(e); return e; }); host.append(s);
  const r = Math.random; let t = 0;
  const tick = () => {
    if (!host.isConnected) { if (t++ > 3) return clearInterval(timer); return; } t = 0;
    const live = on(); s.style.display = live ? '' : 'none'; if (!live) return;
    const w = host.offsetWidth, h = host.offsetHeight, m = h * 0.34; if (!w) return; s.setAttribute('viewBox', `${-m} ${-m} ${w + m * 2} ${h + m * 2}`); s.style.cssText = `left:${-m}px;top:${-m}px;width:${w + m * 2}px;height:${h + m * 2}px`;
    for (const e of p) {
      if (r() < 0.35) { e.setAttribute('d', ''); continue; }
      // along an edge, and now and then right across
      const across = r() < 0.2, y0 = across ? -m * 0.5 : r() < 0.5 ? 0 : h, x0 = r() * w * 0.8, x1 = Math.min(w + m, x0 + w * (0.12 + r() * 0.4)), y1 = across ? h + m * 0.5 : y0 + (r() - 0.5) * m, n = 5 + Math.floor(r() * 5); let d = `M${x0} ${y0}`;
      for (let i = 1; i <= n; i++) { const k = i / n, j = (i < n ? 1 : 0.3) * m * 0.9; d += `L${(x0 + (x1 - x0) * k + (r() - 0.5) * j).toFixed(1)} ${(y0 + (y1 - y0) * k + (r() - 0.5) * j).toFixed(1)}`; if (r() < 0.25 && i < n) d += `l${((r() - 0.3) * m).toFixed(1)} ${((r() - 0.5) * m * 1.5).toFixed(1)}M${(x0 + (x1 - x0) * k).toFixed(1)} ${(y0 + (y1 - y0) * k).toFixed(1)}`; }
      e.setAttribute('d', d); e.setAttribute('stroke-width', (h * (0.018 + r() * 0.04)).toFixed(1));
    }
  }, timer = setInterval(tick, 75); tick();
}
