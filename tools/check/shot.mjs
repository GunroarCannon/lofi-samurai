// Pictures of the running game from a headless browser (own throwaway profile, no dependencies).
// Usage: node tools/check/shot.mjs <outDir> <steps.json> [path] [width] [height] [phone]
// LOFI_URL=https://... looks at another copy of the game, such as the live one.
// With `phone` the page sees a touch screen, two pixels to the point and no mouse; a step can then { "tap": [x, y] }, { "down": [[x, y], ...] } and { "up": true }.
// Without it a step can { "mouse": [x, y] } (move there and stay) and { "key": "ArrowUp" }.
// A step may first wait: { "until": "expression", "max": seconds }.
// steps: [{ "js": "expression run in the page", "shot": "name" }, ...]; the dev server must be running on 5193.
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const [out, stepsFile, path = '/', width = '1280', height = '720', phone = ''] = process.argv.slice(2);
const exe = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe'].find(existsSync);
if (!exe) throw new Error('no Chrome or Edge found');
mkdirSync(out, { recursive: true });
const steps = JSON.parse(readFileSync(stepsFile, 'utf8'));
const profile = mkdtempSync(join(tmpdir(), 'lofi-shot-'));
const browser = spawn(exe, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--no-first-run', '--no-default-browser-check', '--mute-audio', '--disk-cache-size=1', '--media-cache-size=1', '--disable-gpu-shader-disk-cache', '--disable-component-update', '--disable-background-networking', '--use-angle=d3d11', '--ignore-gpu-blocklist', `--window-size=${width},${height}`, 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
// the browser is many processes: stopping only the first leaves the rest running, and its profile on the disk
const killAll = () => { if (process.platform === 'win32') spawnSync('taskkill', ['/PID', String(browser.pid), '/T', '/F'], { stdio: 'ignore' }); else browser.kill(); };
const clear = () => { try { rmSync(profile, { recursive: true, force: true, maxRetries: 25, retryDelay: 200 }); } catch { console.log('profile left at', profile); } };
const deadline = setTimeout(() => { console.error('gave up after 55 s'); killAll(); clear(); process.exit(1); }, 55000);
const port = await new Promise((ok) => { let s = ''; browser.stderr.on('data', (d) => { s += d; const m = /ws:\/\/127\.0\.0\.1:(\d+)/.exec(s); if (m) ok(m[1]); }); });
const target = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((t) => t.type === 'page');
const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((ok) => { ws.onopen = ok; });
let id = 0;
const waiting = new Map();
ws.onmessage = (m) => {
  const d = JSON.parse(m.data);
  if (d.id) { waiting.get(d.id)?.(d.result ?? { error: d.error }); waiting.delete(d.id); }
  if (d.method === 'Runtime.exceptionThrown') console.log('PAGE ERROR', d.params.exceptionDetails.exception?.description ?? d.params.exceptionDetails.text);
  if (d.method === 'Runtime.consoleAPICalled' && ['error', 'warning'].includes(d.params.type)) console.log(`console.${d.params.type}`, d.params.args.map((a) => a.value ?? a.description).join(' ').slice(0, 900));
  if (d.method === 'Log.entryAdded' && d.params.entry.level === 'error') console.log('log', d.params.entry.text, d.params.entry.url ?? '');
};
const send = (method, params = {}) => new Promise((ok) => { waiting.set(++id, ok); ws.send(JSON.stringify({ id, method, params })); });
const run = async (expression) => { const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }); return r.exceptionDetails ? `ERROR ${r.exceptionDetails.exception?.description}` : r.result?.value; };
await send('Runtime.enable'); await send('Log.enable'); await send('Page.enable');
await send('Emulation.setDeviceMetricsOverride', { width: +width, height: +height, deviceScaleFactor: phone ? 2 : 1, mobile: !!phone });
if (phone) { await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 }); await send('Emulation.setEmulatedMedia', { features: [{ name: 'pointer', value: 'coarse' }, { name: 'hover', value: 'none' }] }); await send('Emulation.setSafeAreaInsetsOverride', { insets: +width > +height ? { left: 47, right: 47, bottom: 21, top: 0 } : { top: 47, bottom: 34, left: 0, right: 0 } }); }
await send('Page.navigate', { url: `${process.env.LOFI_URL ?? 'http://localhost:5193'}${path}` });
const t0 = Date.now();
while (Date.now() - t0 < 30000 && !(await run('window.__lofi ? window.__lofi.mode !== "loading" : !!document.querySelector(".title .logo")'))) await new Promise((r) => setTimeout(r, 200));
console.log(`ready after ${((Date.now() - t0) / 1000).toFixed(1)} s`);
for (const s of steps) {
  // wait for something to become true instead of guessing how long it takes
  if (s.until) { const t = Date.now(); let ok = false; while (!(ok = (await run(s.until)) === true) && Date.now() - t < (s.max ?? 15) * 1000) await new Promise((r) => setTimeout(r, 100)); console.log(`${ok ? 'after' : 'NOT within'} ${((Date.now() - t) / 1000).toFixed(1)} s: ${s.until.slice(0, 90)}`); }
  if (s.js) { const v = await run(s.js); if (v !== undefined && v !== null) console.log(s.shot ?? 'js', JSON.stringify(v)); }
  const touch = (type, at) => send('Input.dispatchTouchEvent', { type, touchPoints: at.map(([x, y], i) => ({ x, y, id: i + 1 })) });
  if (s.tap) { await touch('touchStart', [s.tap]); await new Promise((r) => setTimeout(r, 40)); await touch('touchEnd', []); }
  if (s.down) await touch(s.move ? 'touchMove' : 'touchStart', s.down);
  if (s.up) await touch('touchEnd', []);
  if (s.mouse) await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: s.mouse[0], y: s.mouse[1] });
  if (s.key) { await send('Input.dispatchKeyEvent', { type: 'keyDown', code: s.key, key: s.key }); await send('Input.dispatchKeyEvent', { type: 'keyUp', code: s.key, key: s.key }); }
  if (s.wait) await new Promise((r) => setTimeout(r, s.wait));
  if (s.shot) { const r = await send('Page.captureScreenshot', { format: 'jpeg', quality: 82 }); if (r.data) writeFileSync(join(out, `${s.shot}.jpg`), Buffer.from(r.data, 'base64')); else console.log('no picture for', s.shot, JSON.stringify(r)); }
}
clearTimeout(deadline);
const gone = new Promise((r) => { browser.on('exit', r); setTimeout(r, 3000); });
void send('Browser.close');
await gone;
killAll();
clear();
process.exit(0);
