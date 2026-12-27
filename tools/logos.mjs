// The logo in several versions, painted with the game's own brush and fighters. Nothing here is drawn anywhere else.
// Usage: node tools/logos.mjs [outDir] [which]   (default launch/logos, which git ignores; the dev server must be running on 5193)
// `which` picks some of the ten with Lofi in them by name, as a pattern: `node tools/logos.mjs launch/logos "sun|scroll"`. Without it everything is made.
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

const names = await run(`(${async (which) => {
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
  if (!which) {
  all.wordmark_transparent = word();
  { const [c, x] = flat(N, N, '#12407a', INK); put(x, stamp(true), N / 2, N / 2, N * 0.82, N * 0.82); all.square_1_stamp_night = c; }
  { const [c, x] = flat(N, N, '#c9efff', '#6cc4f5'); put(x, stamp(true, INK, SNOW), N / 2, N / 2, N * 0.82, N * 0.82); all.square_2_stamp_ice = c; }
  { const [c, x] = flat(N, N, '#fbfdff', '#dcebf4'); x.drawImage(await image(enso(N * 1.08, RED, 3)), -N * 0.04, -N * 0.04); put(x, stamp(false, INK, SNOW), N * 0.5, N * 0.5, N * 0.62, N * 0.62); all.square_3_red_circle = c; }
  { const [c, x] = flat(N, N, '#12407a', INK); put(x, stamp(true), N * 0.5, N * 0.38, N * 0.72, N * 0.62); put(x, amurai(), N * 0.5, N * 0.81, N * 0.88, N * 0.3); all.square_4_stacked = c; }
  { const [c, x] = sheet(N); x.drawImage(face(0, N, N, 1.5, [0.5, 0.36], 0.5, '#1a78c2'), 0, 0); shade(x, N, N, 0.5); put(x, word(), N * 0.5, N * 0.8, N * 0.92, N * 0.36, -0.05); all.square_5_lofi = c; }
  { const [c, x] = sheet(N), a = face(0, N, N, 1.7, [0.3, 0.37], 0.62, '#1a78c2'), b = face(1, N, N, 1.7, [0.7, 0.37], -0.62, '#c22a12'); x.drawImage(a, 0, 0); x.save(); x.beginPath(); x.moveTo(N * 0.6, 0); x.lineTo(N, 0); x.lineTo(N, N); x.lineTo(N * 0.4, N); x.closePath(); x.clip(); x.drawImage(b, 0, 0); x.restore(); paint(x, [[N * 0.61, -60], [N * 0.53, N * 0.4], [N * 0.46, N * 0.7], [N * 0.39, N + 60]], { width: 70, color: SNOW, seed: 12, dry: 0.2, press: () => 0.8 }); shade(x, N, N, 0.52); put(x, word(), N * 0.5, N * 0.81, N * 0.92, N * 0.36, -0.05); all.square_6_versus = c; }
  { const W = 1920, H = 1080, [c, x] = flat(W, H, '#12407a', INK); put(x, word(), W / 2, H / 2, W * 0.84, H * 0.8, -0.05); all.wide_1_night = c; }
  { const W = 1920, H = 1080, [c, x] = sheet(W, H); x.drawImage(face(0, W, H, 1.6, [0.72, 0.42], 0.5, '#1a78c2'), 0, 0); const g = x.createLinearGradient(0, 0, W * 0.75, 0); g.addColorStop(0, 'rgba(4,10,24,.9)'); g.addColorStop(1, 'rgba(4,10,24,0)'); x.fillStyle = g; x.fillRect(0, 0, W, H); put(x, word(), W * 0.27, H * 0.74, W * 0.47, H * 0.6, -0.07); all.wide_2_lofi = c; }
  }
  // ---- ten more, with Lofi himself cut out of the game: `ink` a black shape, `print` flat colour and dots, `lit` as in a fight, `poster` black and one blue
  const { PRINT } = await import('/src/view/print.ts'), T = L.THREE, PAPER = '#eef6fb', GOLD = '#f2a51e';
  const cut = (o) => {
    L.game = createGame('lofi', 'tryhard', 5, true); L.showOnly([0]); const v = L.viewOf(0), p = L.game.f[0]; p.x = 0; p.facing = 1;
    if (o.move) Object.assign(p, { state: 'attack', move: o.move, frame: o.frame });
    v.poster(o.style === 'poster' ? 1 : 0); for (let n = 0; n < 24; n++) v.sync(p, 0.05, false);
    v.ghosts.clear(); v.ink(o.style === 'ink' ? 1 : 0, 0, true); if (o.turn !== undefined) v.turnFace(o.turn); L.scene.updateMatrixWorld(true);
    const mine = new Set(), hid = []; v.root.traverse((q) => mine.add(q));
    L.scene.traverse((q) => { if (!mine.has(q) && q.visible && (q.isMesh || q.isPoints || q.isSprite || q.isLine)) { hid.push(q); q.layers.disable(0); } });
    const mid = new T.Vector3(...(o.look ?? [0, 0.95, 0])), az = o.az ?? 0, el = o.el ?? 0, d = o.d, cam = new T.PerspectiveCamera(o.fov ?? 30, 1, 0.05, 900);
    if (o.head) { v.skull(mid); mid.add(new T.Vector3(...o.head)); }
    cam.position.set(mid.x + Math.sin(az) * Math.cos(el) * d, mid.y + Math.sin(el) * d, mid.z + Math.cos(az) * Math.cos(el) * d); cam.lookAt(mid);
    const R = L.renderer, bg = L.scene.background, fog = L.scene.fog; L.scene.fog = null; if (o.style === 'print') { PRINT.uPrint.value = 1; PRINT.uDot.value = R.domElement.height / 92; }
    // seen on black and on white: the difference is what lets the page through
    const on = (tone) => { L.scene.background = new T.Color(tone); R.render(L.scene, cam); const [c, x] = sheet(2000); x.drawImage(R.domElement, 0, 0, 2000, 2000); return [c, x]; };
    const [c, x] = on('#000000'), a = x.getImageData(0, 0, 2000, 2000), w = on('#ffffff')[1].getImageData(0, 0, 2000, 2000).data, k = a.data;
    for (let i = 0; i < k.length; i += 4) { const m = Math.max(0, Math.min(1, 1 - (w[i] + w[i + 1] + w[i + 2] - k[i] - k[i + 1] - k[i + 2]) / 765)); if (m > 0) for (let j = 0; j < 3; j++) k[i + j] = Math.min(255, k[i + j] / m); k[i + 3] = m * 255; }
    x.putImageData(a, 0, 0); PRINT.uPrint.value = 0; v.poster(0); v.ink(0, 0, true); L.scene.background = bg; L.scene.fog = fog; for (const q of hid) q.layers.enable(0);
    return o.whole ? c : trim(c);
  };
  /** The name in one line, in any two inks. */
  const name = (main, inner, drops = true) => { const [c, x] = sheet(2560 + M * 2, 1300 + M * 2); if (drops) x.drawImage(tint(spray, main), -60, 0); x.drawImage(tint(get('canvas.s'), main), M - 60, M); x.drawImage(tint(get('canvas.lofi'), inner), M, M + 110); const [d, y] = sheet(c.width, c.height); letters(y, M, M + 110); x.drawImage(tint(d, main), 0, 0); return trim(c); };
  const rest = (color) => tint(amurai(), color);
  /** The letters after the S, one by one. */
  const each = (color) => [...root.querySelectorAll('.ch')].map((e) => tint(trim(e.firstChild), color));
  const disc = (x, cx, cy, r, color, seed) => { x.fillStyle = color; x.beginPath(); for (let i = 0; i <= 400; i++) { const a = i / 400 * Math.PI * 2, q = r * (1 + 0.004 * Math.sin(a * 3 + seed) + 0.0015 * Math.sin(a * 7 + seed * 2)); x.lineTo(cx + Math.cos(a) * q, cy + Math.sin(a) * q); } x.fill(); };
  const slash = (x, pts, width, color, seed, dry = 0.45) => paint(x, pts.map(([a, b]) => [a * N, b * N]), { width, color, seed, dry });
  const [ring, rx] = sheet(1600); rx.drawImage(await image(enso(1600, '#000', 3)), 0, 0, 1600, 1600);
  const ten = {
    lofi_01_red_sun() { const [c, x] = flat(N, N, '#fbfdff', '#dbe9f2'); disc(x, N * 0.52, N * 0.38, N * 0.34, RED, 1); put(x, cut({ move: '8J', frame: 9, style: 'ink', d: 4.9, look: [0.2, 1.2, 0] }), N * 0.5, N * 0.36, N * 0.8, N * 0.66); put(x, name(INK, SNOW), N * 0.5, N * 0.84, N * 0.78, N * 0.27, -0.05); return c; },
    lofi_02_black_cut() { const [c, x] = flat(N, N, '#3aa0e8', '#0f62ad'); slash(x, [[-0.05, 0.2], [0.3, 0.3], [0.7, 0.5], [1.06, 0.78]], 620, SNOW, 21, 0.4); put(x, cut({ move: '5K', frame: 18, style: 'ink', d: 5.4, look: [0.5, 0.95, 0] }), N * 0.5, N * 0.36, N * 0.92, N * 0.66); put(x, name(SNOW, INK), N * 0.5, N * 0.84, N * 0.8, N * 0.28, -0.05); return c; },
    lofi_03_black_profile() { const [c, x] = flat(N, N, '#fbfdff', '#dbe9f2'); x.drawImage(tint(ring, RED), N * 0.02, -N * 0.06, N * 0.96, N * 0.96); x.drawImage(cut({ style: 'ink', head: [0, -0.2, 0], d: 2.5, turn: 1.45, whole: true }), 0, 0, N, N); slash(x, [[-0.06, 0.9], [0.3, 0.86], [0.7, 0.84], [1.08, 0.78]], 760, INK, 31, 0.3); slash(x, [[-0.06, 1.0], [0.3, 0.99], [0.7, 0.97], [1.1, 0.95]], 420, INK, 12, 0.05); put(x, name(SNOW, INK), N * 0.5, N * 0.84, N * 0.84, N * 0.28, -0.05); return c; },
    lofi_04_profile_pic() { const [c, x] = sheet(N); x.drawImage(face(0, N, N, 1.2, [0.5, 0.46], 0.45, '#c22a12'), 0, 0); return c; },
    lofi_05_shoulders_up() { const [c, x] = flat(N, N, GOLD, '#e07f10'); slash(x, [[-0.05, 0.62], [0.3, 0.5], [0.7, 0.36], [1.05, 0.12]], 760, INK, 8, 0.35); x.drawImage(cut({ style: 'print', head: [0, -0.09, 0], d: 1.95, turn: -0.7, whole: true }), 0, 0, N, N); shade(x, N, N, 0.6); put(x, name(SNOW, INK), N * 0.5, N * 0.83, N * 0.9, N * 0.32, -0.05); return c; },
    lofi_06_sword_pose() { const [c, x] = flat(N, N, '#e2432b', '#a81c0e'); x.drawImage(tint(ring, INK), N * 0.04, -N * 0.1, N * 0.92, N * 0.92); put(x, cut({ move: '5K', frame: 18, style: 'print', d: 5.2, az: 0.5, el: -0.12, look: [0.4, 0.95, 0] }), N * 0.5, N * 0.36, N * 0.92, N * 0.66); put(x, name(SNOW, INK), N * 0.5, N * 0.84, N * 0.8, N * 0.28, -0.05); return c; },
    lofi_07_night_moon() { const [c, x] = flat(N, N, '#134a8c', INK); disc(x, N * 0.62, N * 0.36, N * 0.3, '#dff3ff', 4); put(x, cut({ move: '5JJJ', frame: 14, style: 'poster', d: 5.4, az: 0.25, el: -0.1, look: [0.4, 0.8, 0] }), N * 0.5, N * 0.37, N * 0.94, N * 0.64); put(x, name(SNOW, INK), N * 0.5, N * 0.84, N * 0.8, N * 0.28, -0.05); return c; },
    lofi_08_name_only() { const [c, x] = flat(N, N, '#e2432b', '#b01f10'); slash(x, [[-0.06, 0.86], [0.3, 0.72], [0.66, 0.6], [1.06, 0.34]], 520, INK, 14, 0.4); put(x, stamp(true, SNOW, INK), N * 0.36, N * 0.36, N * 0.62, N * 0.64, -0.06); put(x, rest(SNOW), N * 0.53, N * 0.76, N * 0.9, N * 0.36, -0.14); return c; },
    lofi_09_hat_and_eyes() { const [c, x] = flat(N, N, '#2f97dd', '#0f5da6'); const at = { head: [0, -0.02, 0], d: 1.75, turn: 0.25, whole: true }, dark = cut({ ...at, style: 'ink' }), lit = cut({ ...at, style: 'print' }); x.drawImage(dark, 0, 0, N, N);
      // only what is white or black in his eyes comes through the dark
      const [e, y] = sheet(N); y.beginPath(); for (const eye of [[[850, 948], [925, 922], [1035, 922], [1046, 985], [1025, 1034], [960, 1034], [895, 1000]], [[1080, 985], [1115, 922], [1222, 922], [1250, 985], [1212, 1034], [1135, 1034]]]) { eye.forEach(([a, b], i) => (i ? y.lineTo(a, b) : y.moveTo(a, b))); y.closePath(); } y.clip(); y.drawImage(lit, 0, 0);
      const g = y.getImageData(0, 0, N, N), q = g.data; for (let i = 0; i < q.length; i += 4) if (q[i + 3]) { const hi = Math.max(q[i], q[i + 1], q[i + 2]), lo = Math.min(q[i], q[i + 1], q[i + 2]); q[i + 3] *= 1 - Math.max(0, Math.min(1, (hi - lo - 30) / 40)); } y.putImageData(g, 0, 0);
      x.drawImage(e, 0, 0); return c; },
    lofi_10_scroll() { const [c, x] = flat(N, N, '#fbfdff', '#dbe9f2'); x.fillStyle = RED; x.fillRect(N * 0.66, 0, N * 0.34, N); paint(x, [[N * 0.66, -60], [N * 0.67, N * 0.4], [N * 0.655, N * 0.7], [N * 0.665, N + 60]], { width: 90, color: RED, seed: 5, dry: 0.3, press: () => 0.9 }); put(x, cut({ style: 'ink', d: 4.9, look: [0, 1.1, 0] }), N * 0.385, N * 0.5, N * 0.73, N * 0.93); put(x, stamp(false, SNOW, INK), N * 0.83, N * 0.17, N * 0.28, N * 0.28); each(SNOW).forEach((l, i) => put(x, l, N * (0.83 + (i % 2 ? 0.012 : -0.012)), N * (0.375 + i * 0.107), N * 0.2, N * 0.1, (i % 2 ? 1 : -1) * 0.05)); return c; },
  };
  // the owner's three in the colours of the game (ice blue, snow, lantern red, night), four ways each, and him in nothing but black
  const BLACK = '#000', BLUE = '#1f86d6', ICEBG = ['#4fb2f2', '#1267b4'], REDBG = ['#e8452c', '#b3200f'], SNOWBG = ['#fbfdff', '#cfe6ff'], NIGHT = ['#17467f', '#0b1020'], kept = {};
  // laid down a few times a hair apart: no light comes through the straw of the hat
  const black = (k, o) => kept[k] ??= (() => { const t = tint(cut({ ...o, style: 'ink' }), BLACK), [c, x] = sheet(t.width, t.height); for (const [a, b] of [[0, 0], [4, 0], [-4, 0], [0, 4], [0, -4], [3, 3], [-3, 3], [3, -3], [-3, -3]]) x.drawImage(t, a, b); return c; })();
  const raised = () => black('raised', { move: '8J', frame: 9, d: 4.9, look: [0.2, 1.2, 0] }), lunge = () => black('lunge', { move: '5K', frame: 18, d: 5.4, look: [0.5, 0.95, 0] });
  const side = () => black('side', { head: [0, -0.2, 0], d: 2.5, turn: 1.45, whole: true }), bust = () => black('bust', { head: [0, -0.09, 0], d: 1.95, turn: -1.3, whole: true });
  const sun = (bg, ball, main, inner, low = false) => () => { const [c, x] = flat(N, N, ...bg); disc(x, N * 0.51, N * 0.37, N * 0.35, ball, 1); if (low) put(x, lunge(), N * 0.5, N * 0.39, N * 0.9, N * 0.6); else put(x, raised(), N * 0.5, N * 0.36, N * 0.8, N * 0.66); put(x, name(main, inner), N * 0.5, N * 0.85, N * 0.8, N * 0.27, -0.05); return c; };
  const profile = (bg, round, inner, full = false) => () => { const [c, x] = flat(N, N, ...bg); if (full) disc(x, N * 0.5, N * 0.4, N * 0.38, round, 2); else x.drawImage(tint(ring, round), N * 0.02, -N * 0.06, N * 0.96, N * 0.96); x.drawImage(side(), 0, 0, N, N); slash(x, [[-0.06, 0.9], [0.3, 0.86], [0.7, 0.84], [1.08, 0.78]], 760, BLACK, 31, 0.3); slash(x, [[-0.06, 1.0], [0.3, 0.99], [0.7, 0.97], [1.1, 0.95]], 420, BLACK, 12, 0.05); put(x, name(SNOW, inner), N * 0.5, N * 0.84, N * 0.84, N * 0.28, -0.05); return c; };
  const shoulders = (bg, mark, inner, full = false) => () => { const [c, x] = flat(N, N, ...bg); if (full) disc(x, N * 0.5, N * 0.4, N * 0.4, mark, 3); else slash(x, [[-0.05, 0.56], [0.3, 0.45], [0.7, 0.32], [1.05, 0.08]], 700, mark, 8, 0.35); x.drawImage(bust(), 0, 0, N, N); shade(x, N, N, 0.6, '0,0,0'); put(x, name(SNOW, inner), N * 0.5, N * 0.83, N * 0.88, N * 0.3, -0.05); return c; };
  Object.assign(ten, {
    theme_1_sun_a_ice: sun(ICEBG, RED, SNOW, BLACK), theme_1_sun_b_night: sun(NIGHT, '#cfe6ff', SNOW, BLACK), theme_1_sun_c_red: sun(REDBG, SNOW, SNOW, BLACK), theme_1_sun_d_lunge: sun(SNOWBG, BLUE, BLACK, SNOW, true),
    theme_2_profile_a_ice: profile(ICEBG, SNOW, RED), theme_2_profile_b_red: profile(REDBG, SNOW, BLACK), theme_2_profile_c_snow: profile(SNOWBG, BLUE, BLACK), theme_2_profile_d_moon: profile(NIGHT, '#cfe6ff', BLACK, true),
    theme_3_shoulders_a_ice: shoulders(ICEBG, RED, BLACK), theme_3_shoulders_b_red: shoulders(REDBG, SNOW, BLACK), theme_3_shoulders_c_snow: shoulders(SNOWBG, BLUE, BLACK), theme_3_shoulders_d_sun: shoulders(ICEBG, RED, BLACK, true),
  });
  for (const [k, f] of Object.entries(ten)) if (new RegExp(which).test(k)) all[k] = f();
  return Object.keys(all);
}})(${JSON.stringify(process.argv[3] ?? '')})`);
for (const n of names) { const s = await run(`window.__logos[${JSON.stringify(n)}].toDataURL('image/png')`); writeFileSync(join(out, `${n}.png`), Buffer.from(s.split(',')[1], 'base64')); console.log(n); }
end(0);
