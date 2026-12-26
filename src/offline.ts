// The page's half of playing without internet: putting the game on the home screen, and fetching every file ahead of time.
// The other half is public/sw.js, which keeps the files and hands them out.
const STORE = 'lofi-samurai', BASE = import.meta.env.BASE_URL;
interface Build { build: string; files: Record<string, [print: string, bytes: number]> }
interface Asking extends Event { prompt(): Promise<void>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }> }

/** Bytes here, bytes in all. */
export type Progress = (done: number, all: number) => void;
export type Way = 'ask' | 'iphone' | 'menu';

/** Only the built game: while it is being worked on, files change under one's hands. */
export const canKeep = import.meta.env.PROD && 'serviceWorker' in navigator && 'caches' in window;
/** Opened from its own icon, not in a browser tab. */
const APP = ['fullscreen', 'standalone'].some((m) => matchMedia(`(display-mode: ${m})`).matches && !document.fullscreenElement) || (navigator as Navigator & { standalone?: boolean }).standalone === true;
const APPLE = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

let asking: Asking | null = null, taken = false;
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); asking = e as Asking; });
/** Runs when the device has taken the game in. */
export function onInstalled(then: () => void) { addEventListener('appinstalled', () => { asking = null; taken = true; then(); }); }
export const isInstalled = () => taken || APP;
/** How this browser lets a game onto the home screen: it asks by itself, or the player has to find it in a menu. */
export const way = (): Way => (asking ? 'ask' : APPLE ? 'iphone' : 'menu');
/** Has to come straight from a press. */
export async function install(): Promise<boolean> {
  const a = asking; if (!a) return false;
  await a.prompt(); asking = null; return (await a.userChoice).outcome === 'accepted';
}

const state = async (): Promise<{ now: Build | null; whole: Build | null }> => { const r = await (await caches.open(STORE)).match(new URL(`${BASE}~state`, location.href).href); return r ? r.json() : { now: null, whole: null }; };
/** Songs come in two formats and a browser needs one; older Apple ones do not say which, and get both. */
const spare = () => (!APPLE && /probably|maybe/.test(new Audio().canPlayType('audio/ogg; codecs="vorbis"')) ? ['.m4a'] : []);
const wanted = (b: Build) => { const skip = spare(); return Object.entries(b.files).filter(([p]) => !skip.some((x) => p.endsWith(x))); };

/** Every file of the newest build is on the device. */
export async function isWhole() { if (!canKeep) return false; try { const s = await state(); return !!s.whole && s.whole.build === s.now?.build; } catch { return false; } }

export async function listen() { if (canKeep) await navigator.serviceWorker.register(`${BASE}sw.js`); }

let running: Promise<boolean> | null = null; const hearing = new Set<Progress>();
/** Fetches whatever is still missing. Asked twice, it goes on with the first; what is here stays here when it breaks off. */
export function save(tell?: Progress): Promise<boolean> {
  if (tell) hearing.add(tell);
  return (running ??= fetchAll((d, a) => hearing.forEach((t) => t(d, a))).finally(() => { running = null; hearing.clear(); }));
}
async function fetchAll(tell: Progress) {
  if (!canKeep) return false;
  await navigator.serviceWorker.ready;
  if (!navigator.serviceWorker.controller) await new Promise<void>((ok) => { navigator.serviceWorker.addEventListener('controllerchange', () => ok(), { once: true }); setTimeout(ok, 4000); });
  const worker = navigator.serviceWorker.controller; if (!worker) return false;
  void navigator.storage?.persist?.().catch(() => false);
  const { now } = await state(); if (!now) return false;
  const have = new Set((await (await caches.open(STORE)).keys()).map((r) => r.url)), here = (p: string, print: string) => have.has(new URL(`${BASE}${p}?print=${print}`, location.href).href);
  const list = wanted(now), all = list.reduce((n, [, [, b]]) => n + b, 0), todo = list.filter(([p, [print]]) => !here(p, print)); let done = all - todo.reduce((n, [, [, b]]) => n + b, 0), lost = false;
  tell(done, all);
  // three at a time: the game itself may be fetching too
  await Promise.all([0, 1, 2].map(async () => {
    for (let next = todo.shift(); next && !lost; next = todo.shift()) {
      const [path, [print, bytes]] = next; let ok = false;
      for (let go = 0; go < 4 && !ok; go++) { if (go) await new Promise((r) => setTimeout(r, 800 * go * go)); try { const r = await fetch(`${BASE}${path}?print=${print}`, { signal: AbortSignal.timeout(90000) }); await r.arrayBuffer(); ok = r.ok; } catch { /* once more */ } }
      if (!ok) { lost = true; return; }
      done += bytes; tell(done, all);
    }
  }));
  if (lost) return false;
  // the worker writes the last file down a moment after we have read it
  for (let go = 0; go < 6; go++) { if (await seal(worker)) return true; await new Promise((r) => setTimeout(r, 500)); }
  return false;
}
function seal(worker: ServiceWorker) { return new Promise<boolean>((ok) => { const c = new MessageChannel(); c.port1.onmessage = (e) => ok(e.data === true); setTimeout(() => ok(false), 8000); worker.postMessage({ seal: spare() }, [c.port2]); }); }
