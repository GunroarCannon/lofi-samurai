// Drive Mixamo in a separate, throw-away browser profile that the user signs in to.
// Uses the same export API the site itself calls; no saved login is ever copied.
//   node mixamo.mjs start                  open the window (sign in there by hand)
//   node mixamo.mjs status | shot out.png | eval "js" | click x y | drag x1 y1 x2 y2
//   node mixamo.mjs upload model.zip       the Upload Character dialog
//   node mixamo.mjs search golf            motion names
//   node mixamo.mjs close                  close the window and delete the profile (signs out)
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const PORT = 9333;
const PROFILE = join(tmpdir(), 'lofi-thawed-mixamo');
const BROWSER = ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe'].find(existsSync);
const API = 'https://www.mixamo.com/api/v1';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export async function connect() {
  const list = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
  const target = list.find((t) => t.type === 'page' && t.url.includes('mixamo.com')) ?? list.find((t) => t.type === 'page');
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = no; });
  let id = 0;
  const waiting = new Map();
  ws.onmessage = (m) => {
    const d = JSON.parse(m.data);
    if (d.id && waiting.has(d.id)) { waiting.get(d.id)(d); waiting.delete(d.id); }
  };
  const send = (method, params = {}) => new Promise((ok, no) => {
    const n = ++id;
    const late = setTimeout(() => { waiting.delete(n); no(new Error(`${method}: no answer in 90 s`)); }, 90000);
    waiting.set(n, (d) => { clearTimeout(late); d.error ? no(new Error(`${method}: ${d.error.message}`)) : ok(d.result); });
    ws.send(JSON.stringify({ id: n, method, params }));
  });
  const evaluate = async (expression) => {
    const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
    return r.result.value;
  };
  // Call Mixamo's API from inside the signed-in page. The page's token never leaves the page.
  const api = async (path, method = 'GET', body = null) => {
    const res = await evaluate(`(async () => {
      const res = await fetch(${JSON.stringify(API + path)}, { method: ${JSON.stringify(method)}, credentials: 'include',
        signal: AbortSignal.timeout(60000),
        headers: { Accept: 'application/json', 'Content-Type': 'application/json', Authorization: 'Bearer ' + (localStorage.getItem('access_token') || ''),
          'X-Api-Key': 'mixamo2', 'X-Requested-With': 'XMLHttpRequest' },
        body: ${body ? JSON.stringify(JSON.stringify(body)) : 'undefined'} });
      return { status: res.status, text: await res.text() };
    })()`);
    if (res.status >= 400 || !res.status) throw new Error(`${method} ${path}: ${res.status} ${res.text.slice(0, 200)}`);
    return res.text ? JSON.parse(res.text) : {};
  };
  const mouse = (type, x, y, extra = {}) => send('Input.dispatchMouseEvent', { type, x, y, button: 'left', ...extra });
  const click = async (x, y) => { await mouse('mouseMoved', x, y, { button: 'none' }); await mouse('mousePressed', x, y, { clickCount: 1 }); await mouse('mouseReleased', x, y, { clickCount: 1 }); };
  const drag = async (x1, y1, x2, y2) => {
    await mouse('mouseMoved', x1, y1, { button: 'none' });
    await mouse('mousePressed', x1, y1, { buttons: 1, clickCount: 1 });
    for (let i = 1; i <= 12; i++) { await mouse('mouseMoved', x1 + ((x2 - x1) * i) / 12, y1 + ((y2 - y1) * i) / 12, { buttons: 1 }); await sleep(25); }
    await mouse('mouseReleased', x2, y2, { clickCount: 1 });
  };
  const shot = async (file, box) => {
    const clip = box && { x: box[0], y: box[1], width: box[2], height: box[3], scale: box[4] ?? 2 };
    const { data } = await send('Page.captureScreenshot', { format: 'png', ...(clip ? { clip } : {}) });
    writeFileSync(file, Buffer.from(data, 'base64'));
  };
  return { send, evaluate, api, click, drag, shot, close: () => ws.close() };
}

async function signedIn(page) {
  if (!(await page.evaluate("!!localStorage.getItem('access_token')"))) return false;
  try { return await page.api('/characters/primary'); } catch { return false; }
}

// Export every animation in the list on the active character. Already-downloaded files are kept.
// Arm-Space is Mixamo's own slider value (50 = untouched); 0.46/23 per step, as the page sends it.
async function download(page, listFile, dir, armSpace) {
  const list = JSON.parse(readFileSync(listFile, 'utf8'));
  mkdirSync(dir, { recursive: true });
  const who = (await page.api('/characters/primary')).primary_character_id;
  let last = (await page.api(`/characters/${who}/monitor`).catch(() => ({}))).job_result;
  // Mixamo bakes one export at a time, but fetching the files is the slow part on a thin line: do several at once.
  const fetching = new Set();
  const failed = [];
  const save = async (url, dest, label) => {
    for (let tries = 1; ; tries++) {
      try {
        const data = Buffer.from(await (await fetch(url, { signal: AbortSignal.timeout(900000) })).arrayBuffer());
        if (data.length < 1024) throw new Error('empty file');
        writeFileSync(`${dest}.part`, data);
        renameSync(`${dest}.part`, dest);                 // a half-written file is never taken for a finished one
        console.log(`${label}  ${(data.length / 1e6).toFixed(1)} MB`);
        return;
      } catch (e) {
        if (tries >= 3) { failed.push(label); console.log(`FAILED ${label}: ${e.message}`); return; }
      }
    }
  };
  const bake = async (item, skin) => {
    const product = await page.api(`/products/${item.id}?similar=0&character_id=${who}`);
    const gms = { ...product.details.gms_hash };
    if (Array.isArray(gms.params)) gms.params = gms.params.map((p) => p[1]).join(',');
    if ('arm-space' in gms) gms['arm-space'] = Math.round((armSpace - 50) * (0.46 / 23) * 1e4) / 1e4;
    if (item.inplace && product.details.supports_inplace) gms.inplace = true;
    await page.api('/animations/export', 'POST', { character_id: who, gms_hash: [gms], product_name: product.description || item.name,
      type: product.type || 'Motion', preferences: { format: 'fbx7_unity', skin: String(skin), fps: '30', reducekf: '0' } });
    for (let i = 0; ; i++) {
      await sleep(2000);
      const job = await page.api(`/characters/${who}/monitor`);
      if (job.status === 'completed' && job.job_result && job.job_result !== last) { last = job.job_result; return last; }
      if (job.status === 'failed') throw new Error(job.message ?? 'Mixamo could not bake it');
      if (i > 90) throw new Error('took over 3 minutes');
    }
  };
  // the body first, then the first choice for every move, then the second choices, and so on
  const rank = new Map();
  const ranked = list.map((item) => { const r = rank.get(item.clip) ?? 0; rank.set(item.clip, r + 1); return [r, item]; });
  const todo = [{ ...list[0], file: '_character', skin: true }, ...ranked.sort((a, b) => a[0] - b[0]).map(([, item]) => item)];
  for (const [n, item] of todo.entries()) {
    const dest = join(dir, `${item.file}.fbx`);
    if (existsSync(dest)) continue;
    const label = `${n}/${list.length} ${item.clip} ${item.name}`;
    try {
      while (fetching.size >= 8) await Promise.race(fetching);
      const url = await bake(item, !!item.skin);
      const job = save(url, dest, label).finally(() => fetching.delete(job));
      fetching.add(job);
    } catch (e) {
      failed.push(label);
      console.log(`FAILED ${label}: ${e.message}`);
    }
  }
  await Promise.all(fetching);
  console.log(`done, ${failed.length} failed ${failed.join(' | ')}`);
}

async function main([cmd, ...args]) {
  if (cmd === 'start') {
    mkdirSync(PROFILE, { recursive: true });
    spawn(BROWSER, [`--remote-debugging-port=${PORT}`, `--user-data-dir=${PROFILE}`, '--no-first-run', '--no-default-browser-check',
      '--disable-sync', '--window-size=1360,900', 'https://www.mixamo.com/#/'], { detached: true, stdio: 'ignore' }).unref();
    await sleep(5000);
    console.log('window open');
    return;
  }
  if (cmd === 'close') {
    try {
      const v = await (await fetch(`http://127.0.0.1:${PORT}/json/version`)).json();
      const ws = new WebSocket(v.webSocketDebuggerUrl);
      await new Promise((ok) => { ws.onopen = ok; });
      ws.send(JSON.stringify({ id: 1, method: 'Browser.close' }));
      await sleep(3000);
    } catch { /* already closed */ }
    rmSync(PROFILE, { recursive: true, force: true, maxRetries: 5, retryDelay: 800 });
    console.log('window closed and its profile deleted');
    return;
  }
  const page = await connect();
  if (cmd === 'status') {
    const who = await signedIn(page);
    console.log(JSON.stringify({ url: await page.evaluate('location.href'), signedIn: !!who, character: who ? who.primary_character_name : null }));
  } else if (cmd === 'shot') {
    await page.shot(resolve(args[0]), args.length > 1 ? args.slice(1).map(Number) : null);
    console.log('saved');
  } else if (cmd === 'eval') {
    console.log(JSON.stringify(await page.evaluate(args[0])));
  } else if (cmd === 'click') {
    await page.click(+args[0], +args[1]);
  } else if (cmd === 'drag') {
    await page.drag(+args[0], +args[1], +args[2], +args[3]);
  } else if (cmd === 'upload') {
    const file = resolve(args[0]);
    await page.evaluate(`[...document.querySelectorAll('button')].find((b) => /upload character/i.test(b.innerText))?.click()`);
    let found = null;
    for (let i = 0; i < 20 && !found; i++) {
      await sleep(500);
      const { root } = await page.send('DOM.getDocument', { depth: -1, pierce: true });
      const { nodeId } = await page.send('DOM.querySelector', { nodeId: root.nodeId, selector: '.autorig-modal input[type="file"]' });
      found = nodeId || null;
    }
    if (!found) throw new Error('the upload dialog did not show a file input');
    await page.send('DOM.setFileInputFiles', { nodeId: found, files: [file] });
    console.log('file handed to Mixamo');
  } else if (cmd === 'download') {
    await download(page, args[0], resolve(args[1]), Number(args[2] ?? 50));
  } else if (cmd === 'search') {
    const r = await page.api(`/products?page=1&limit=${args[1] ?? 24}&order=&type=Motion&query=${encodeURIComponent(args[0])}`);
    for (const m of r.results) console.log(`${m.id}  ${m.name}  |  ${m.description}`);
  }
  page.close();
}

if (process.argv[1]?.endsWith('mixamo.mjs')) await main(process.argv.slice(2));
