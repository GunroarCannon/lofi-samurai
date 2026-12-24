// Finding a stranger to fight. Everybody on the TWO PLAYERS page says so in one place every other second, over the public
// relays; whoever hears that knows how many are there. The one with the smaller name asks, the other says yes, and both go
// to a room with a code that only the two of them have heard. No server decides anything.
import { Relay } from './relay';

type Word = { k: 'look' | 'off' | 'ask' | 'yes'; f: string; t?: string; v?: number; r?: boolean; c?: string };
/** In milliseconds: how long a word keeps somebody on the list; how long you may read the page before you can be taken; how long an unanswered question stands; before the same one is asked again. */
const HERE = 7000, READ = 3000, PATIENCE = 3500, AGAIN = 8000;
const CODE = /^[A-Z]{10}$/, NAME = /^[a-z0-9]{4,24}$/;

export class Lobby {
  done = false; private seen = new Map<string, { at: number; v: number; ready: boolean }>(); private tried = new Map<string, number>(); private asking: { t: string; c: string; since: number; beat: number } | null = null; private beat = -1e9; private ready = false;
  constructor(readonly me: string, private v: number, private born: number, private say: (w: Word) => void, private found: (host: boolean, code: string) => void, private rnd: () => number = Math.random) {}
  /** Everybody who is there, you included. */
  count(now: number) { let n = 1; for (const [f, s] of this.seen) if (now - s.at < HERE) n++; else this.seen.delete(f); return n; }
  /** `free`: may somebody be met right now? Not while the page is hidden or on its way out. */
  tick(now: number, free: boolean) {
    if (this.done) return; if (!free) { this.born = Math.max(this.born, now - READ + 1000); this.asking = null; }
    const was = this.ready; this.ready = free && now - this.born >= READ;
    if (now - this.beat > 2000 || was !== this.ready) { this.beat = now; this.say({ k: 'look', f: this.me, v: this.v, r: this.ready }); }
    if (!this.ready) return; const a = this.asking;
    if (a) { if (now - a.since > PATIENCE) { this.tried.set(a.t, now); this.asking = null; } else if (now - a.beat > 600) { a.beat = now; this.say({ k: 'ask', f: this.me, t: a.t, c: a.c }); } return; }
    this.count(now); const who = [...this.seen].filter(([f, s]) => f > this.me && s.ready && s.v === this.v && now - (this.tried.get(f) ?? -1e9) > AGAIN); if (!who.length) return;
    const t = who[Math.floor(this.rnd() * who.length)]![0], c = Array.from({ length: 10 }, () => String.fromCharCode(65 + Math.floor(this.rnd() * 26))).join('');
    this.asking = { t, c, since: now, beat: now }; this.say({ k: 'ask', f: this.me, t, c });
  }
  /** Anybody can write here: only what fits is taken. */
  got(d: unknown, now: number) {
    const w = (d ?? {}) as Partial<Word>; if (this.done || typeof w.f !== 'string' || !NAME.test(w.f) || w.f === this.me) return;
    if (w.k === 'off') { this.seen.delete(w.f); if (this.asking?.t === w.f) this.asking = null; return; }
    if (w.k === 'look') { if (this.seen.size < 500 || this.seen.has(w.f)) this.seen.set(w.f, { at: now, v: Number(w.v), ready: w.r === true }); return; }
    if (w.t !== this.me || !this.ready || typeof w.c !== 'string' || !CODE.test(w.c)) return;
    // whoever has a question out waits for its answer first
    if (w.k === 'ask' && !this.asking) { this.done = true; for (let i = 0; i < 3; i++) this.say({ k: 'yes', f: this.me, t: w.f, c: w.c }); this.found(false, w.c); }
    else if (w.k === 'yes' && this.asking?.t === w.f && this.asking.c === w.c) { this.done = true; this.found(true, w.c); }
  }
}

/** The real one: closes itself when it has found somebody. */
export function openLobby(v: number, free: () => boolean, on: { count: (n: number, reached: boolean) => void; found: (host: boolean, code: string) => void }) {
  const TOPIC = 'r7k2-lobby/1', me = Array.from(crypto.getRandomValues(new Uint32Array(2)), (n) => n.toString(36)).join('').padEnd(4, '0');
  let shut = false; const relay = new Relay((_, d) => lobby.got(d, Date.now())), say = (w: Word) => relay.say(TOPIC, w); relay.listen(TOPIC);
  const lobby = new Lobby(me, v, Date.now(), say, (host, code) => { close(); on.found(host, code); });
  const timer = setInterval(() => { if (relay.reached) lobby.tick(Date.now(), free()); on.count(lobby.count(Date.now()), relay.reached); }, 250);
  const off = () => say({ k: 'off', f: me }); addEventListener('pagehide', off);
  function close() { if (shut) return; shut = true; lobby.done = true; clearInterval(timer); removeEventListener('pagehide', off); off(); setTimeout(() => relay.close(), 1200); }
  return close;
}
