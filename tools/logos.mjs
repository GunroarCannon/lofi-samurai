// The logo in several versions, painted with the game's own brush and fighters. Nothing here is drawn anywhere else.
// Usage: node tools/logos.mjs [outDir]   (default launch/logos, which git ignores; the dev server must be running on 5193)
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { stop } from './check/stop.mjs';

const out = process.argv[2] ?? 'launch/logos';
const exe = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe'].find(existsSync);
if (!exe) throw new Error('no Chrome or Edge found');
mkdirSync(out, { recursive: true });
const profile = mkdtempSync(join(tmpdir(), 'lofi-shot-'));
const p = spawn(exe, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--no-first-run', '--no-default-browser-check', '--mute-audio', '--use-angle=d3d11', '--ignore-gpu-blocklist', '--window-size=2000,2000', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
const end = (code) => { stop(profile); process.exit(code); };
process.on('uncaughtException', (e) => { console.error(e.message); end(1); });
setTimeout(() => { console.error('gave up after 90 s'); end(1); }, 90000);
const port = await new Promise((ok) => { let s = ''; p.stderr.on('data', (d) => { s += d; const m = /ws:\/\/127\.0\.0\.1:(\d+)/.exec(s); if (m) ok(m[1]); }); });
const ws = new WebSocket((await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((t) => t.type === 'page').webSocketDebuggerUrl); await new Promise((ok) => { ws.onopen = ok; });
let id = 0; const waiting = new Map(); ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id) { waiting.get(d.id)?.(d.result ?? { error: d.error }); waiting.delete(d.id); } };
const send = (method, params = {}) => new Promise((ok) => { waiting.set(++id, ok); ws.send(JSON.stringify({ id, method, params })); });
const run = async (expression) => { const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? 'page error'); return r.result?.value; };
await send('Page.enable'); await send('Emulation.setDeviceMetricsOverride', { width: 2000, height: 2000, deviceScaleFactor: 1, mobile: false });
await send('Page.navigate', { url: 'http://localhost:5193/dev' });
for (let i = 0; i < 200 && !(await run('!!window.__lofi && window.__lofi.mode === "lab"').catch(() => false)); i++) await new Promise((r) => setTimeout(r, 200));

const names = await run(`(${async () => {
  const L = window.__lofi, { Logo, logoHtml } = await import('/src/view/logo.ts'), { paint, enso } = await import('/src/view/brush.ts');
  await Promise.all(['lofi', 'tryhard'].map((c) => L.ensure(c))); L.stop();
  const INK = '#040a18', SNOW = '#f4fcff', ICE = '#a9e2ff', RED = '#d8331c';
  const sheet = (w, h = w) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
  const image = (src) => new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.src = src; });
  /** Only what is painted, without the empty margin. */
  const trim = (c) => { const { width: w, height: h } = c, d = c.getContext('2d').getImageData(0, 0, w, h).data; let a = w, b = h, e = 0, f = 0; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3] > 24) { a = Math.min(a, x); e = Math.max(e, x); b = Math.min(b, y); f = Math.max(f, y); } const [o, x] = sheet(e - a + 1, f - b + 1); x.drawImage(c, -a, -b); return o; };
  const tint = (c, color) => { const [o, x] = sheet(c.width, c.height); x.drawImage(c, 0, 0); x.globalCompositeOperation = 'source-in'; x.fillStyle = color; x.fillRect(0, 0, o.width, o.height); return o; };
  const root = document.createElement('div'); root.innerHTML = logoHtml(); new Logo(root).whole();
  const get = (q) => root.querySelector(q), M = 160, { dice } = await import('/src/view/brush.ts');
  // the same drops as in logo.ts on a larger sheet, so none is cut off at the edge
  const spray = (() => { const [c, d] = sheet(1160 + M * 2, 1240 + M * 2), r = dice(9); d.fillStyle = SNOW; d.translate(M + 60, M + 110); for (let i = 0; i < 90; i++) { const a = r() * 6.283, far = 330 + r() ** 0.6 * 250, q = 2 + r() ** 5 * 34; d.save(); d.translate(480 + Math.cos(a) * far * 1.02, 500 + Math.sin(a) * far * 0.95); d.rotate(a); d.beginPath(); d.ellipse(0, 0, q * (1.2 + r() * 2), q * 0.7, 0, 0, 6.3); d.fill(); d.restore(); } return c; })();
  const letters = (x, dx, dy) => { for (const e of root.querySelectorAll('.ch')) { const c = e.firstChild, w = parseFloat(e.style.width) / 100 * 2560, k = w / c.width, h = c.height * k; x.save(); x.translate(dx + parseFloat(e.style.left) / 100 * 2560 + w / 2, dy + parseFloat(e.style.top) / 100 * 1060 + h / 2); x.rotate(parseFloat(e.style.rotate) * Math.PI / 180); x.drawImage(c, -w / 2, -h / 2, w, h); x.restore(); } };
  const stamp = (drops, color = null, word = null) => { const [c, x] = sheet(1160 + M * 2, 1240 + M * 2); if (drops) x.drawImage(color ? tint(spray, color) : spray, 0, 0); const s = get('canvas.s'); x.drawImage(color ? tint(s, color) : s, M, M); const l = get('canvas.lofi'); x.drawImage(word ? tint(l, word) : l, M + 60, M + 110); return trim(c); };
  let whole = null; const word = () => { if (whole) return whole; const [c, x] = sheet(2560 + M * 2, 1300 + M * 2); x.drawImage(spray, -60, 0); x.drawImage(get('canvas.s'), M - 60, M); x.drawImage(get('canvas.lofi'), M, M + 110); letters(x, M, M + 110); return whole = trim(c); };
  const amurai = () => { const [c, x] = sheet(2900, 1100); letters(x, -760, 100); return trim(c); };
  /** Put a picture in a box, as large as fits, its middle at (cx, cy). */
  const put = (x, c, cx, cy, w, h = 1e9, turn = 0) => { const k = Math.min(w / c.width, h / c.height); x.save(); x.translate(cx, cy); x.rotate(turn); x.drawImage(c, -c.width * k / 2, -c.height * k / 2, c.width * k, c.height * k); x.restore(); };
  const flat = (w, h, a, b) => { const [c, x] = sheet(w, h), g = x.createRadialGradient(w * 0.5, h * 0.42, 0, w * 0.5, h * 0.5, Math.max(w, h) * 0.72); g.addColorStop(0, a); g.addColorStop(1, b); x.fillStyle = g; x.fillRect(0, 0, w, h); return [c, x]; };
  const { createGame } = await import('/src/sim/game.ts');
  const face = (i, w, h, room, at, turn, ink) => { L.game = createGame('lofi', 'tryhard', 5, true); return L.still(i, w, h, room, at, turn, ink); };
  const shade = (x, w, h, from, color = '4,10,24') => { const g = x.createLinearGradient(0, h * from, 0, h); g.addColorStop(0, `rgba(${color},0)`); g.addColorStop(0.55, `rgba(${color},.82)`); g.addColorStop(1, `rgba(${color},.96)`); x.fillStyle = g; x.fillRect(0, 0, w, h); };
  const all = window.__logos = {}, N = 2000;
  all.wordmark_transparent = word();
  { const [c, x] = flat(N, N, '#12407a', INK); put(x, stamp(true), N / 2, N / 2, N * 0.82, N * 0.82); all.square_1_stamp_night = c; }
  { const [c, x] = flat(N, N, '#c9efff', '#6cc4f5'); put(x, stamp(true, INK, SNOW), N / 2, N / 2, N * 0.82, N * 0.82); all.square_2_stamp_ice = c; }
  { const [c, x] = flat(N, N, '#fbfdff', '#dcebf4'); x.drawImage(await image(enso(N * 1.08, RED, 3)), -N * 0.04, -N * 0.04); put(x, stamp(false, INK, SNOW), N * 0.5, N * 0.5, N * 0.62, N * 0.62); all.square_3_red_circle = c; }
  { const [c, x] = flat(N, N, '#12407a', INK); put(x, stamp(true), N * 0.5, N * 0.38, N * 0.72, N * 0.62); put(x, amurai(), N * 0.5, N * 0.81, N * 0.88, N * 0.3); all.square_4_stacked = c; }
  { const [c, x] = sheet(N); x.drawImage(face(0, N, N, 1.5, [0.5, 0.36], 0.5, '#1a78c2'), 0, 0); shade(x, N, N, 0.5); put(x, word(), N * 0.5, N * 0.8, N * 0.92, N * 0.36, -0.05); all.square_5_lofi = c; }
  { const [c, x] = sheet(N), a = face(0, N, N, 1.7, [0.3, 0.37], 0.62, '#1a78c2'), b = face(1, N, N, 1.7, [0.7, 0.37], -0.62, '#c22a12'); x.drawImage(a, 0, 0); x.save(); x.beginPath(); x.moveTo(N * 0.6, 0); x.lineTo(N, 0); x.lineTo(N, N); x.lineTo(N * 0.4, N); x.closePath(); x.clip(); x.drawImage(b, 0, 0); x.restore(); paint(x, [[N * 0.61, -60], [N * 0.53, N * 0.4], [N * 0.46, N * 0.7], [N * 0.39, N + 60]], { width: 70, color: SNOW, seed: 12, dry: 0.2, press: () => 0.8 }); shade(x, N, N, 0.52); put(x, word(), N * 0.5, N * 0.81, N * 0.92, N * 0.36, -0.05); all.square_6_versus = c; }
  { const W = 1920, H = 1080, [c, x] = flat(W, H, '#12407a', INK); put(x, word(), W / 2, H / 2, W * 0.84, H * 0.8, -0.05); all.wide_1_night = c; }
  { const W = 1920, H = 1080, [c, x] = sheet(W, H); x.drawImage(face(0, W, H, 1.6, [0.72, 0.42], 0.5, '#1a78c2'), 0, 0); const g = x.createLinearGradient(0, 0, W * 0.75, 0); g.addColorStop(0, 'rgba(4,10,24,.9)'); g.addColorStop(1, 'rgba(4,10,24,0)'); x.fillStyle = g; x.fillRect(0, 0, W, H); put(x, word(), W * 0.27, H * 0.74, W * 0.47, H * 0.6, -0.07); all.wide_2_lofi = c; }
  return Object.keys(all);
}})()`);
for (const n of names) { const s = await run(`window.__logos[${JSON.stringify(n)}].toDataURL('image/png')`); writeFileSync(join(out, `${n}.png`), Buffer.from(s.split(',')[1], 'base64')); console.log(n); }
end(0);
