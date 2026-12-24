// A whole online match between two separate browsers, played with real keys and clicks only, so it also works on the live site.
// Usage: node tools/check/online.mjs <outDir> [relay] [phone] [leave] [type] [lobby]
//   relay: the two can never talk directly: what happens on two networks that cannot see each other.
//   lobby: nobody makes a room: both only open the page for two players and wait to be put together.
//   type: the guest types the four letters instead of opening the link (on a phone: taps them).
//   leave: only the last part, one of them closing the browser in the middle of the first fight. Two whole matches take ten minutes on a busy computer.
//   phone: the guest is a phone (touch screen, 844x390, taps instead of keys).
// LOFI_URL=https://... looks at another copy of the game, such as the live one.
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { stop } from './stop.mjs';

const [out, ...flags] = process.argv.slice(2), relay = flags.includes('relay'), phone = flags.includes('phone'), leave = flags.includes('leave'), typed = flags.includes('type'), lobby = flags.includes('lobby');
const base = process.env.LOFI_URL ?? 'http://localhost:5193';
const exe = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(existsSync);
if (!exe) throw new Error('no Chrome or Edge found');
mkdirSync(out, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), t0 = Date.now(), say = (...a) => console.log(((Date.now() - t0) / 1000).toFixed(1).padStart(6), ...a);
const open = [];
// the page is told nothing: this only notes how the two are connected, and keeps them off the direct road when asked
const SPY = `(()=>{const R=window.RTCPeerConnection;if(!R)return;window.__pcs=[];window.RTCPeerConnection=class extends R{constructor(c={}){super(${relay} ? {...c,iceTransportPolicy:'relay'} : c);window.__pcs.push(this);}};})()`;
const ROAD = `(async()=>{for(const p of window.__pcs??[]){if(p.connectionState!=='connected')continue;const s=[...(await p.getStats()).values()],pair=s.find(x=>x.type==='candidate-pair'&&x.nominated&&x.state==='succeeded');if(!pair)continue;const k=(i)=>s.find(x=>x.id===i)?.candidateType;return k(pair.localCandidateId)+' to '+k(pair.remoteCandidateId)+', '+Math.round((pair.currentRoundTripTime??0)*1000)+' ms there and back';}return document.documentElement.dataset.road==='relay'?'through the public relays':'not connected'})()`;

async function browser(name, path, touch) {
  const profile = mkdtempSync(join(tmpdir(), 'lofi-shot-')), [w, h] = touch ? [844, 390] : [1100, 620];
  const p = spawn(exe, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--no-first-run', '--no-default-browser-check', '--mute-audio', '--disable-component-update', '--disable-features=OptimizationHints,OptimizationGuideModelDownloading,OptimizationTargetPrediction,OptimizationGuideOnDeviceModel', '--disable-background-networking', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--use-angle=d3d11', '--ignore-gpu-blocklist', `--window-size=${w},${h}`, 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
  const port = await new Promise((ok) => { let s = ''; p.stderr.on('data', (d) => { s += d; const m = /ws:\/\/127\.0\.0\.1:(\d+)/.exec(s); if (m) ok(m[1]); }); });
  const ws = new WebSocket((await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((t) => t.type === 'page').webSocketDebuggerUrl); await new Promise((ok) => { ws.onopen = ok; });
  let id = 0; const waiting = new Map();
  ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id) { waiting.get(d.id)?.(d.result ?? {}); waiting.delete(d.id); } if (d.method === 'Runtime.exceptionThrown') say(name, 'PAGE ERROR', d.params.exceptionDetails.exception?.description ?? d.params.exceptionDetails.text); };
  const send = (method, params = {}) => new Promise((ok) => { waiting.set(++id, ok); ws.send(JSON.stringify({ id, method, params })); });
  const run = async (expression) => (await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })).result?.value;
  const b = { name, touch, w, h, run, send, dead: false, async kill() { if (this.dead) return; this.dead = true; stop(profile); },
    text: () => run('document.body.innerText.replace(/\\s+/g," ").trim()'), head: () => run('(document.querySelector("h2")?.textContent??"").trim()'),
    key: (type, code) => send('Input.dispatchKeyEvent', { type, code, key: code }), async press(code, ms = 45) { await this.key('keyDown', code); await sleep(ms); await this.key('keyUp', code); },
    async until(what, js, max = 30) { const t = Date.now(); while (Date.now() - t < max * 1000) { if (await run(js) === true) return true; await sleep(120); } say(name, `NOT within ${max} s: ${what}. The page says: ${(await this.text() ?? '').slice(0, 200)}`); await this.shot(`stuck-${name}`); throw new Error(what); },
    async choose(label) { const it = `[...document.querySelectorAll('nav .item')].find(e=>(e.querySelector('span')?.textContent??'').replace(/\\s/g,'').toUpperCase()===${JSON.stringify(label.replace(/\s/g, ''))})`; await this.until(`the choice ${label}`, `!!${it}`); await sleep(1500);
      // a click while the picture is still changing is not heard: like anybody, click again when nothing happens
      for (let i = 0; i < 5 && await run(`!!${it}`); i++) { await run(`${it}?.click()`); await sleep(250); if (this.touch) await run(`${it}?.click()`); await sleep(1400); if (await run(`!!document.querySelector('.waitline')?.textContent`)) break; } },
    async shot(n) { const r = await send('Page.captureScreenshot', { format: 'jpeg', quality: 80 }); if (r.data) writeFileSync(join(out, `${n}.jpg`), Buffer.from(r.data, 'base64')); } };
  open.push(b);
  await send('Runtime.enable'); await send('Page.enable'); await send('Page.addScriptToEvaluateOnNewDocument', { source: SPY });
  await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: !!touch }); await send('Emulation.setFocusEmulationEnabled', { enabled: true });
  if (touch) { await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 }); await send('Emulation.setEmulatedMedia', { features: [{ name: 'pointer', value: 'coarse' }, { name: 'hover', value: 'none' }] }); }
  await send('Page.navigate', { url: base + path });
  return b;
}
const RESULT = `!!document.querySelector('.result h2')`, FIGHT = `!document.querySelector('.result') && getComputedStyle(document.querySelector('.fight')??document.body).display!=='none'`;
/** Somebody who has never played: walks in, hits things, sometimes jumps, backs off or tries the big one. */
async function mash(b, over) {
  const any = (n) => Math.floor(Math.random() * n), side = b.name === 'host' ? ['KeyD', 'KeyA'] : ['KeyA', 'KeyD'];
  const finger = async (x, y, x2 = x, y2 = y) => { await b.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y, id: 1 }] }); await sleep(30); if (x2 !== x || y2 !== y) await b.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x2, y: y2, id: 1 }] }); await sleep(x2 !== x ? 320 : 40); await b.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); };
  // whoever sees the result stops at once: on a slow computer the other side is seconds behind, and going on would press REMATCH
  while (!over.now && !(await b.run(RESULT))) {
    if (b.touch) {
      const pads = await b.run(`[...document.querySelectorAll('.touch .act')].map(e=>{const r=e.getBoundingClientRect();return [e.className,r.x+r.width/2,r.y+r.height/2]})`) ?? [];
      if (any(3) === 0) await finger(260, 200, 140, 200); else { const p = pads[any(pads.length)] ?? ['?', b.w - 90, b.h - 70]; await finger(p[1], p[2]); }
    } else {
      const go = any(6); if (go < 3) await b.key('keyDown', side[0]); else if (go === 3) await b.key('keyDown', side[1]); else if (go === 4) await b.press('KeyW');
      for (let i = 0; i < 2 + any(3); i++) { if (over.now) break; await b.press(any(4) ? 'KeyJ' : 'KeyK'); await sleep(60 + any(90)); }
      await b.key('keyUp', side[0]); await b.key('keyUp', side[1]);
    }
    await sleep(30 + any(60));
  }
}
async function match(pair, n) {
  const t = Date.now(), over = { now: false }, play = pair.map((b) => mash(b, over));
  let bad = null, shown = false;
  while (!bad) {
    const ends = await Promise.all(pair.map((b) => b.run(RESULT)));
    if (!shown && Date.now() - t > 14000) { shown = true; await Promise.all(pair.map((b) => b.shot(`match${n}-${b.name}`))); say('connection:', await pair[1].run(ROAD)); }
    if (ends.every(Boolean)) break;
    for (const b of pair) { const h = await b.head(); if (/OUT\s*OF\s*STEP|THEY\s*LEFT|NOT\s*THE\s*SAME/i.test(h ?? '')) bad = `${b.name} sees "${h}"`; }
    if (Date.now() - t > 300000) bad = 'five minutes and no end';
    await sleep(400);
  }
  over.now = true; await Promise.all(play);
  if (bad) { await Promise.all(pair.map((b) => b.shot(`bad-${b.name}`))); throw new Error(bad); }
  await sleep(1800);
  const said = await Promise.all(pair.map(async (b) => { await b.shot(`end${n}-${b.name}`); return { word: await b.head(), stats: await b.run(`[...document.querySelectorAll('.result .stats > div')].map(d=>d.innerText.replace(/\\s+/g,' ')).join(', ')`) }; }));
  say(`match ${n} over after ${((Date.now() - t) / 1000).toFixed(0)} s. host: ${said[0].word} (${said[0].stats}); guest: ${said[1].word} (${said[1].stats})`);
  const words = said.map((s) => s.word.replace(/\s/g, '')).sort().join('/'); if (words !== 'LOSE/WIN') throw new Error(`the two do not agree on who won: ${words}`);
  // (the best combo is each player's own)
  const same = (x) => x.stats.replace(/\d+ best combo/, ''); if (same(said[0]) !== same(said[1])) say('NOTE: the two show different numbers');
}
let ok = false;
const guard = setTimeout(async () => { say('gave up after 15 minutes'); for (const b of open) await b.kill(); process.exit(1); }, 900000);
try {
  const host = await browser('host', '/', false);
  // everybody starts on a black page and lets the sound in with a press
  const begin = async (b) => { await b.until('the black page', `!!document.querySelector('.begin .go')`, 150); await sleep(600); await b.press('Space'); };
  const toTwo = async (b) => { await begin(b); await b.until('the title', `!!document.querySelector('.title .logo')`, 60); await sleep(3500); for (let i = 0; i < 8 && !(await b.run(`[...document.querySelectorAll('nav .item')].length>2`)); i++) { await b.press('Space'); await sleep(1500); } if (b.touch) await b.run(`dispatchEvent(new PointerEvent('pointerdown',{pointerType:'touch'}))`); await b.choose('FIGHT'); await b.choose('TWO PLAYERS'); };
  let guest, pair;
  if (lobby) {
    const says = `(document.querySelector('.looking')?.textContent??'').replace(/\\s+/g,' ')`;
    await toTwo(host); await host.until('looking for somebody', `/LOOKING FOR A RIVAL/.test(${says})`, 20); await sleep(1500); say('alone:', await host.run(says)); await host.shot('looking-host');
    guest = await browser('guest', '/', phone); pair = [host, guest]; await toTwo(guest); let two = false;
    for (let i = 0; i < 100 && !(await host.run(`!!document.querySelector('.over.pause')`)); i++) { if (!two && /2 online/.test(await host.run(says))) { two = true; say('the count:', await host.run(says)); await guest.shot('looking-guest'); } await sleep(150); }
    if (!two) say('NOTE: the count of two was never seen');
    const asks = `document.querySelector('.over.pause')?.dataset.head+' / '+document.querySelector('.over.pause .why')?.textContent`;
    await Promise.all(pair.map((b) => b.until('the question', `!!document.querySelector('.over.pause .why')`, 15))); await sleep(900); say('asked:', await host.run(asks)); await host.shot('spar-host');
    if (await host.run(`!!document.querySelector('.pickp')`)) throw new Error('went to the fighters without a yes');
    await host.choose('SPAR'); await sleep(2600); say('host after its yes:', await host.run(asks)); say('guest is told:', await guest.run(asks)); await guest.shot('spar-guest');
    if (!/stranger wants/.test(await guest.run(asks))) say('NOTE: the guest has not heard the yes yet');
    await guest.choose('SPAR');
  } else {
  await toTwo(host); await host.choose('MAKE A ROOM');
  await host.until('a room code', `/^[A-Z]{4}$/.test((document.querySelector('.rite h2')?.textContent??'').replace(/\\s/g,''))`);
  const code = (await host.head()).replace(/\s/g, ''); await sleep(2500); say('room', code);
  guest = await browser('guest', typed ? '/' : `/?room=${code}`, phone); pair = [host, guest];
  if (!typed) await begin(guest);
  if (typed) {
    await toTwo(guest); await guest.choose('JOIN A ROOM'); await guest.until('the page for the letters', `!!document.querySelector('.initials')`); await sleep(1500);
    for (const c of code) { if (!guest.touch) await guest.press(`Key${c}`); else { const [x, y] = await guest.run(`(()=>{const r=document.querySelector('[data-c="${c}"]').getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})()`); await guest.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y, id: 1 }] }); await sleep(50); await guest.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); } await sleep(120); }
    say('typed', await guest.run(`[...document.querySelectorAll('.slot b')].map((b)=>b.textContent).join('')`)); await guest.shot('typed-guest'); await guest.choose('JOIN');
  }
  }
  await Promise.all(pair.map((b) => b.until('the fighter page', `!!document.querySelector('.pickp .tile')`, 60))); say('both on the fighter page:', await guest.run(ROAD));
  await sleep(2500); await host.press('KeyD'); await sleep(600);
  await Promise.all(pair.map((b) => b.shot(`pick-${b.name}`)));
  // each sees the other one move along the fighters
  const name = (side) => `(document.querySelector('.card.${side} .nm')?.textContent??'').replace(/\s/g,'').toUpperCase()`, line = `document.querySelector('.pickp .turn')?.textContent??''`;
  const tap = async (b, q) => { const [x, y] = await b.run(`(()=>{const r=${q}.getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})()`); await b.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y, id: 1 }] }); await sleep(50); await b.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); };
  const his = await host.run(name('a')); await guest.until(`seeing that the host is on ${his}`, `${name('b')}===${JSON.stringify(his)}`, 6);
  if (guest.touch) await tap(guest, `document.querySelectorAll('.pickp .tile')[2]`); else { await guest.press('KeyD'); await sleep(400); await guest.press('KeyD'); }
  await sleep(500); const hers = await guest.run(name('a')); await host.until(`seeing that the guest is on ${hers}`, `${name('b')}===${JSON.stringify(hers)}`, 6); say(`they see each other: host on ${his}, guest on ${hers}`);
  await Promise.all(pair.map((b) => b.shot(`see-${b.name}`)));
  // one stray key does not leave the room
  await host.press('KeyP'); await sleep(900); const p1 = await host.run(`!!document.querySelector('.over')`); await host.press('Escape'); await host.until('being asked before leaving', `/LEAVE\\?/.test((document.querySelector('.over h2')?.textContent??'').replace(/\\s/g,''))`, 5); await sleep(700); await host.shot('ask-host'); await host.press('Space'); await sleep(900);
  if (p1 || !(await host.run(`!!document.querySelector('.pickp') && !document.querySelector('.over')`))) throw new Error('P or STAY did not leave the host where they were'); say('P does nothing, ESC asks, STAY stays');
  // the host's page goes to sleep, as when a phone shows another app, and wakes up again
  await host.send('Debugger.enable'); await host.send('Debugger.pause'); host.run('0'); await guest.until('being told that they are away', `/AWAY/.test(${line})`, 12); await guest.shot('away-guest'); await sleep(12000); await host.send('Debugger.resume'); await host.send('Debugger.disable');
  await guest.until('seeing them come back', `!/AWAY/.test(${line})`, 15); say('the host was away for a while and is back');
  // ready, not ready after all, ready
  const take = (b) => (b.touch ? tap(b, `document.querySelector('.pickp .take')`) : b.press('KeyJ'));
  await take(host); await guest.until('seeing that the host is ready', `/THEY ARE READY/.test(${line})`, 6); await sleep(500); await guest.shot('ready-guest'); await take(host); await guest.until('seeing that the host changed their mind', `!/THEY ARE READY/.test(${line})`, 6);
  await sleep(400); await take(host); await sleep(700); await take(guest); await guest.until('both being ready', `!document.querySelector('.pickp') || /HERE WE GO/.test(${line})`, 6); say('both ready');
  await sleep(6000);
  if (!leave) {
  await match(pair, 1);
  await sleep(1200); await host.choose('REMATCH'); await sleep(900); say('host waits:', await host.run(`document.querySelector('.waitline')?.textContent`)); await guest.choose('REMATCH');
  await Promise.all(pair.map((b) => b.until('the rematch to start', `!document.querySelector('.result')`, 20))); await sleep(5000);
  await match(pair, 2);
  await sleep(1200); await host.choose('REMATCH'); await guest.choose('REMATCH');
  await Promise.all(pair.map((b) => b.until('the third match', `!document.querySelector('.result')`, 20)));
  }
  await sleep(9000);
  say('the host closes the browser in the middle of a fight'); const t = Date.now(); await host.kill(); say('its last process is gone'); await guest.until('reading that they are away', `/AWAY/.test(document.querySelector('.holdline.on')?.textContent??'')`, 15); say(`away shows after ${((Date.now() - t) / 1000).toFixed(1)} s`);
  await guest.until('being told that they left', `/THEY\\s*LEFT/i.test(document.querySelector('h2')?.textContent??'')`, 115); say(`the guest was told after ${((Date.now() - t) / 1000).toFixed(1)} s`); await sleep(1200); await guest.shot('left-guest');
  await guest.choose('MAIN MENU'); await guest.until('the main menu', `[...document.querySelectorAll('nav .item')].length>3`, 20); say('and is back in the main menu');
  ok = true;
} catch (e) { say('FAILED:', e.message); }
clearTimeout(guard); for (const b of open) await b.kill();
say(ok ? 'PASSED' : 'NOT PASSED'); process.exit(ok ? 0 : 1);
