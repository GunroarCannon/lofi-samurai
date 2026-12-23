// Films the running game, picture by picture, with its sound. The game's clock is turned by hand: it waits for every picture, and the
// sound is worked out on the same clock, so the film is smooth and in step however slow or busy the computer is.
// Usage: node tools/film.mjs <out.mp4> <steps.json> [path] [width] [height] [phone]     FPS=60 for sixty pictures a second (30 otherwise), DPR=2 for two pixels to the point, ONLY=lofi,fud to load no other fighters
// steps, all times on the film's clock: { "until": "expression", "max": s } { "js": "..." } { "wait": ms } { "key": "KeyJ", "ms": 60 }
//   { "skip": ms } lets time pass off the record, picture and sound
//   { "tap": [x, y] } { "swipe": [x, y, x2, y2] } { "roll": 60 } starts the film (the longest it may get, in seconds); it ends with the steps.
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { stop } from './check/stop.mjs';

const [out, file, path = '/', width = '1920', height = '1080', phone = ''] = process.argv.slice(2), W = +width, H = +height, FPS = Number(process.env.FPS ?? 30), every = 60 / FPS, kept = [];
const exe = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe'].find(existsSync);
if (!exe) throw new Error('no Chrome or Edge found');
const steps = JSON.parse(readFileSync(file, 'utf8')), sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Put in before anything of the page runs: its clocks, and an audio device that only moves when told. */
const CLOCK = (() => {
  const real = { now: performance.now.bind(performance), date: Date.now.bind(Date), raf: requestAnimationFrame.bind(window), set: setTimeout.bind(window) };
  let on = false, t = 0, day = 0, id = 1e6, off = null, k = 0, woke = null, sound = null; const pics = new Map(), jobs = new Map(), clock = () => (on ? t : real.now());
  performance.now = clock; Date.now = () => (on ? day + t : real.date());
  window.requestAnimationFrame = (f) => { const n = ++id; pics.set(n, f); if (!on) real.raf((at) => { if (on || !pics.has(n)) return; pics.delete(n); f(at); }); return n; };
  window.cancelAnimationFrame = (n) => { pics.delete(n); };
  const plan = (f, ms, again, args) => { const n = ++id, j = { f: () => f(...args), at: clock() + (ms || 0), again: again ? Math.max(1, ms || 0) : 0 }; jobs.set(n, j); const arm = (w) => real.set(() => { if (on || jobs.get(n) !== j) return; if (j.again) { j.at += j.again; arm(j.again); } else jobs.delete(n); j.f(); }, w); if (!on) arm(ms || 0); return n; };
  window.setTimeout = (f, ms, ...a) => plan(f, ms, false, a); window.setInterval = (f, ms, ...a) => plan(f, ms, true, a); window.clearTimeout = window.clearInterval = (n) => { jobs.delete(n); };
  // no sound before the film: everything played earlier would pile up on its first moment
  window.AudioContext = function () { if (!off) throw new Error('not yet'); return off; };
  const next = () => new Promise((ok) => { woke = ok; });
  const css = () => { for (const a of document.getAnimations()) { if (!a.byHand) { a.byHand = true; a.pause(); } const last = a.effect?.getComputedTiming().endTime ?? 0, to = Number(a.currentTime ?? 0) + 1000 / 60; if (Number.isFinite(last) && to >= last) a.finish(); else a.currentTime = to; } };
  window.__film = {
    async roll(secs) {
      t = real.now(); day = real.date() - t; on = true;
      off = new OfflineAudioContext(2, 48000 * secs, 48000); const go = off.resume.bind(off); this.go = go;
      Object.defineProperties(off, { resume: { value: async () => {} }, close: { value: async () => {} }, state: { get: () => 'running' }, halt: { value: off.suspend.bind(off) } }); Object.defineProperty(off, 'suspend', { value: async () => {} });
      __lofi.sound.unlock(); let was = -1; for (let i = 0; i < 40; i++) { await new Promise((r) => real.set(r, 500)); const n = __lofi.sound.names.length; if (n && n === was) break; was = n; }
      const first = next(); void off.halt(0).then(() => woke()); sound = off.startRendering(); await first; return `${was} sounds ready`;
    },
    async turn(n) {
      for (let i = 0; i < n; i++) {
        k++; const w = next(); void off.halt(k / 60).then(() => woke()); this.go(); await w;
        t += 1000 / 60;
        for (const [m, j] of [...jobs]) if (j.at <= t && jobs.has(m)) { if (j.again) j.at += j.again; else jobs.delete(m); try { j.f(); } catch (e) { console.error(e); } }
        const now = [...pics]; pics.clear(); for (const [, f] of now) try { f(t); } catch (e) { console.error(e); }
        css();
        await Promise.resolve();
      }
      return k;
    },
    /** `kept`: the stretches of steps that were filmed, [from, to]. */
    async cut(url, kept) { this.go(); const b = await sound, l = b.getChannelData(0), r = b.getChannelData(1), n = kept.reduce((a, [f, u]) => a + (u - f) * 800, 0), s = new Int16Array(n * 2); let i = 0; for (const [f, u] of kept) for (let j = f * 800; j < u * 800; j++, i++) { s[i * 2] = Math.max(-1, Math.min(1, l[j])) * 32767; s[i * 2 + 1] = Math.max(-1, Math.min(1, r[j])) * 32767; } await fetch(url, { method: 'POST', body: s.buffer }); return n; },
  };
}).toString();

const profile = mkdtempSync(join(tmpdir(), 'lofi-shot-'));
const p = spawn(exe, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--no-first-run', '--no-default-browser-check', '--mute-audio', '--autoplay-policy=no-user-gesture-required', '--disable-component-update', '--disable-features=OptimizationHints,OptimizationGuideModelDownloading,OptimizationTargetPrediction,OptimizationGuideOnDeviceModel', '--disable-background-networking', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--use-angle=d3d11', '--ignore-gpu-blocklist', `--window-size=${W},${H}`, 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
const end = (code) => { stop(profile); process.exit(code); };
process.on('uncaughtException', (e) => { console.error(e.stack); end(1); });
const port = await new Promise((ok) => { let s = ''; p.stderr.on('data', (d) => { s += d; const m = /ws:\/\/127\.0\.0\.1:(\d+)/.exec(s); if (m) ok(m[1]); }); });
const ws = new WebSocket((await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((t) => t.type === 'page').webSocketDebuggerUrl); await new Promise((ok) => { ws.onopen = ok; });
let id = 0; const waiting = new Map();
ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id) { waiting.get(d.id)?.(d.result ?? { error: d.error }); waiting.delete(d.id); } if (d.method === 'Runtime.exceptionThrown') console.log('PAGE ERROR', d.params.exceptionDetails.exception?.description ?? d.params.exceptionDetails.text); if (d.method === 'Runtime.consoleAPICalled' && d.params.type === 'error') console.log('console.error', d.params.args.map((a) => a.value ?? a.description).join(' ').slice(0, 300)); };
const send = (method, params = {}) => new Promise((ok) => { waiting.set(++id, ok); ws.send(JSON.stringify({ id, method, params })); });
const run = async (expression) => { const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true, userGesture: true }); return r.exceptionDetails ? `ERROR ${r.exceptionDetails.exception?.description}` : r.result?.value; };
await send('Runtime.enable'); await send('Page.enable'); await send('Page.addScriptToEvaluateOnNewDocument', { source: `(${CLOCK})()` });
await send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: Number(process.env.DPR ?? 1), mobile: !!phone }); await send('Emulation.setFocusEmulationEnabled', { enabled: true });
if (phone) { await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 }); await send('Emulation.setEmulatedMedia', { features: [{ name: 'pointer', value: 'coarse' }, { name: 'hover', value: 'none' }] }); }
// the game fetches everybody in the background; a film of two needs only two, and the computer keeps its memory
if (process.env.ONLY) { const want = process.env.ONLY.split(','), all = [...new Set(readdirSync(new URL('../public/fighters', import.meta.url)).map((f) => f.split(/[._-]/)[0]))]; await send('Network.enable'); await send('Network.setBlockedURLs', { urls: all.filter((f) => !want.includes(f)).map((f) => `*/fighters/${f}*`) }); }
await send('Page.navigate', { url: `${process.env.LOFI_URL ?? 'http://localhost:5193'}${path}` });

let rolling = null, left = 0, shots = 0, t0 = 0;
/** Lets time pass: on the film's clock once it rolls, on the wall's before. */
async function pass(ms) {
  if (!rolling) { await sleep(ms); return; }
  for (left += (ms / 1000) * 60; left >= every; left -= every) {
    const k = await run(`__film.turn(${every})`); if (typeof k !== 'number') throw new Error(k);
    const span = kept.at(-1); if (span && span[1] === k - every) span[1] = k; else kept.push([k - every, k]);
    const r = await send('Page.captureScreenshot', { format: 'jpeg', quality: 93, optimizeForSpeed: true }); if (!r.data) throw new Error(JSON.stringify(r));
    if (!rolling.stdin.write(Buffer.from(r.data, 'base64'))) await new Promise((ok) => rolling.stdin.once('drain', ok));
    if (++shots % (FPS * 5) === 0) console.log(`${shots / FPS} s of film after ${Math.round((Date.now() - t0) / 1000)} s`);
  }
}
const quiet = `${out}.silent.mp4`, raw = `${out}.pcm`, ff = (args, stdin = 'ignore') => spawn('ffmpeg', ['-y', '-hide_banner', '-loglevel', 'error', ...args], { stdio: [stdin, 'inherit', 'inherit'] }), done = (c) => new Promise((ok, no) => c.on('exit', (n) => (n ? no(new Error(`ffmpeg ${n}`)) : ok())));
const touch = (type, at) => send('Input.dispatchTouchEvent', { type, touchPoints: at.map(([x, y], i) => ({ x, y, id: i + 1 })) });
for (const s of steps) {
  if (s.until) { let ok = false; const t = Date.now(), f = shots, max = s.max ?? 30; while (!(ok = (await run(s.until)) === true) && (rolling ? (shots - f) / FPS : (Date.now() - t) / 1000) < max) await pass(100); if (!ok) console.log(`NOT within ${max} s: ${s.until.slice(0, 100)}`); }
  if (s.roll) { console.log(await run(`__film.roll(${s.roll})`)); t0 = Date.now(); rolling = ff(['-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-', '-c:v', 'libx264', '-preset', 'veryfast', '-threads', '3', '-crf', '15', '-pix_fmt', 'yuv420p', quiet], 'pipe'); }
  if (s.js) { const v = await run(s.js); if (/^ERROR /.test(v)) { stop(profile); throw new Error(v); } if (v !== undefined && v !== null) console.log(`${(shots / FPS).toFixed(1)} s`, JSON.stringify(v)); }
  if (s.say) console.log(`${(shots / FPS).toFixed(1)} s`, s.say);
  if (s.tap) { await touch('touchStart', [s.tap]); await pass(s.ms ?? 50); await touch('touchEnd', []); }
  if (s.swipe) { const [x, y, a, b] = s.swipe; await touch('touchStart', [[x, y]]); await pass(34); await touch('touchMove', [[a, b]]); await pass(s.ms ?? 200); await touch('touchEnd', []); }
  if (s.key) { await send('Input.dispatchKeyEvent', { type: 'keyDown', code: s.key, key: s.key }); await pass(s.ms ?? 60); await send('Input.dispatchKeyEvent', { type: 'keyUp', code: s.key, key: s.key }); }
  if (s.skip) { const k = await run(`__film.turn(${Math.round((s.skip / 1000) * 60 / every) * every})`); if (typeof k !== 'number') throw new Error(k); }
  if (s.wait) await pass(s.wait);
}
const got = new Promise((ok) => { const v = createServer((q, a) => { a.setHeader('access-control-allow-origin', '*'); const parts = []; q.on('data', (d) => parts.push(d)); q.on('end', () => { a.end(); if (q.method === 'POST') { writeFileSync(raw, Buffer.concat(parts)); v.close(); ok(); } }); }); v.listen(0, '127.0.0.1', () => run(`__film.cut('http://127.0.0.1:${v.address().port}/', ${JSON.stringify(kept)})`).then((r) => { if (typeof r !== 'number') throw new Error(r); })); });
const pictures = done(rolling); rolling.stdin.end(); await Promise.all([got, pictures]);
await done(ff(['-i', quiet, '-f', 's16le', '-ar', '48000', '-ac', '2', '-i', raw, '-c:v', 'copy', '-c:a', 'aac', '-b:a', '256k', '-shortest', out]));
rmSync(quiet); rmSync(raw); console.log(`${(shots / FPS).toFixed(1)} s of film in ${out}`); end(0);
