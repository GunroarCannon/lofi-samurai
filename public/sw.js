// Keeps the game on the device, so that it opens with no internet. The list of files comes with every build (files.json, made in
// vite.config.js): each file is kept under its fingerprint, so a new build only fetches what has changed, and a page always gets
// the files it was built with. With a connection the newest build opens; without one, the last build that was saved whole.
const STORE = 'lofi-samurai', HOME = self.registration.scope, STATE = HOME + '~state', NOT_YET = 3000, PATIENT = 12000, DEAD = 20000;
/** now: the newest build seen. whole: the newest one with every file here. use: which of the two the open page came from. */
let state = null;
const open = () => caches.open(STORE);
const recall = () => (state ??= open().then((c) => c.match(STATE)).then((r) => (r ? r.json() : { now: null, whole: null, use: 'now' })).catch(() => ({ now: null, whole: null, use: 'now' })));
const remember = async (s) => { try { await (await open()).put(STATE, new Response(JSON.stringify(s), { headers: { 'content-type': 'application/json' } })); } catch { /* the device is full */ } };
const key = (path, print) => `${HOME}${path}?print=${print}`;

/** Asks the site for its page, and for the list of files when the build is a new one. */
async function newest() {
  const s = await recall(), r = await fetch(HOME, { cache: 'no-cache', signal: AbortSignal.timeout(DEAD) }); if (!r.ok) throw new Error('no page'); // one that hangs would hold up the next
  const html = await r.text(), build = /<meta name="build" content="([^"]+)"/.exec(html)?.[1]; if (!build) throw new Error('not our page');
  if (s.now?.build !== build) {
    const list = await (await fetch(HOME + 'files.json', { cache: 'no-store', signal: AbortSignal.timeout(DEAD) })).json(); if (list.build !== build) throw new Error('between two builds');
    s.now = { build, files: list.files, html }; await remember(s);
  }
  return s.now;
}
async function page() {
  const s = await recall(), saved = s.whole ?? s.now, wait = new Promise((_, no) => setTimeout(() => no(new Error('slow')), s.whole ? NOT_YET : PATIENT));
  let b; try { b = await (saved ? Promise.race([newest(), wait]) : newest()); } catch (e) { b = saved; if (!b) { console.warn(e); return fetch(HOME); } }
  const use = b === s.now ? 'now' : 'whole'; if (s.use !== use) { s.use = use; await remember(s); }
  return new Response(b.html, { headers: { 'content-type': 'text/html; charset=utf-8' } });
}
/** The page may ask for one certain print: it is saving a newer build than the one it came from. */
async function file(e, path) {
  const s = await recall(), print = new URL(e.request.url).searchParams.get('print') ?? s[s.use]?.files[path]?.[0], c = await open(), any = () => c.match(HOME + path, { ignoreSearch: true });
  if (!print) return (await any()) ?? fetch(e.request);
  const kept = await c.match(key(path, print)); if (kept) return kept;
  try {
    // no-cache: the browser may still hold last week's file under the same name, so it has to ask
    const r = await fetch(HOME + path, { cache: 'no-cache' });
    if (r.ok) { const copy = r.clone(); e.waitUntil(c.put(key(path, print), copy).catch(() => { /* the device is full */ })); return r; }
    return (await any()) ?? r;
  } catch (err) { const old = await any(); if (old) return old; throw err; }
}
/** Every wanted file of the newest build is here: from now on that is the one to open without a connection, and older files can go. */
async function seal(skip) {
  const s = await recall(), c = await open(), b = s.now; if (!b) return false;
  const have = new Set((await c.keys()).map((r) => r.url)), all = Object.entries(b.files).map(([p, [print]]) => [p, key(p, print)]);
  if (all.some(([p, k]) => !have.has(new URL(k).href) && !skip.some((x) => p.endsWith(x)))) return false;
  s.whole = b; await remember(s);
  const stay = new Set([...all.map(([, k]) => new URL(k).href), STATE]); if (s.use === 'now') await Promise.all([...have].filter((u) => !stay.has(u)).map((u) => c.delete(u)));
  return true;
}

self.addEventListener('install', (e) => { self.skipWaiting(); e.waitUntil(newest()); });
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('message', (e) => { if (e.data?.seal) e.waitUntil(seal(e.data.seal).then((ok) => e.ports[0]?.postMessage(ok), () => e.ports[0]?.postMessage(false))); });
self.addEventListener('fetch', (e) => {
  const r = e.request; if (r.method !== 'GET' || !r.url.startsWith(HOME)) return;
  const path = new URL(r.url).pathname.slice(new URL(HOME).pathname.length);
  if (['sw.js', 'files.json'].includes(path)) return;
  e.respondWith(r.mode === 'navigate' && (path === '' || path === 'index.html') ? page() : file(e, decodeURIComponent(path)));
});
