// Finding a stranger to fight. Everybody on the TWO PLAYERS page says so in one place every other second, over the public
// relays; whoever hears that knows how many are there. The one with the smaller name asks, both then get to see the question
// "spar?", and only when both have said yes do they go to a room with a code that only the two of them have heard.
import { Relay } from './relay';

type Word = { k: 'look' | 'off' | 'ask' | 'hold' | 'no'; f: string; t?: string; v?: number; r?: boolean; c?: string; y?: boolean };
/** Why a question went away: they said no, they left or fell silent, or nobody answered in time. */
export type Over = 'no' | 'gone' | 'slow';
export interface Asked { /** Somebody is there. `yes`: they have already said they want to; may come twice, first without. */ spar: (yes: boolean) => void; over: (w: Over) => void; found: (host: boolean, code: string) => void }
/** In milliseconds: how long a word keeps somebody on the list; how long you may read the page before you are asked; how long an unanswered knock stands; before the same one is knocked at again, and after a no; how long the question stays up; how long a yes is repeated. */
const HERE = 7000, READ = 3000, PATIENCE = 3500, AGAIN = 8000, REFUSED = 60000, ANSWER = 30000, REPEAT = 5000;
const CODE = /^[A-Z]{10}$/, NAME = /^[a-z0-9]{4,24}$/;
interface Deal { f: string; c: string; host: boolean; mine: boolean; theirs: boolean; sure: boolean; since: number; heard: number; beat: number }

export class Lobby {
  done = false; /** Both said yes: when. */ met = 0; private seen = new Map<string, { at: number; v: number; ready: boolean }>(); /** Not to be asked again before. */ private rest = new Map<string, number>();
  private asking: { t: string; c: string; since: number; beat: number } | null = null; private deal: Deal | null = null; private beat = -1e9; private ready = false;
  constructor(readonly me: string, private v: number, private born: number, private say: (w: Word) => void, private on: Asked, private rnd: () => number = Math.random) {}
  /** Everybody who is there, you included. */
  count(now: number) { let n = 1; for (const [f, s] of this.seen) if (now - s.at < HERE) n++; else this.seen.delete(f); return n; }
  private hold(d: Deal, now: number) { d.beat = now; this.say({ k: 'hold', f: this.me, t: d.f, c: d.c, y: d.mine }); }
  private refuse(d: Deal) { for (let i = 0; i < 3; i++) this.say({ k: 'no', f: this.me, t: d.f, c: d.c }); }
  private drop(now: number, w: Over, rest: number) { const d = this.deal!; this.deal = null; this.rest.set(d.f, now + rest); if (d.sure) this.on.over(w); }
  /** Your answer to the question. */
  answer(yes: boolean, now: number) {
    const d = this.deal; if (!d || this.done || this.met) return;
    if (!yes) { this.refuse(d); this.deal = null; this.rest.set(d.f, now + REFUSED); return; }
    d.mine = true; this.hold(d, now); this.agree(now);
  }
  private agree(now: number) { const d = this.deal!; if (d.mine && d.theirs && !this.met) { this.met = now; this.on.found(d.host, d.c); } }
  /** `free`: may somebody be met right now? Not while the page is hidden or on its way out. */
  tick(now: number, free: boolean) {
    if (this.done) return; const d = this.deal;
    // the other side may not have heard the last yes yet
    if (this.met) { if (now - this.met > REPEAT) this.done = true; else if (now - d!.beat > 500) this.hold(d!, now); return; }
    if (!free) { this.born = Math.max(this.born, now - READ + 1000); this.asking = null; }
    const was = this.ready; this.ready = free && !d && now - this.born >= READ;
    if (now - this.beat > 2000 || was !== this.ready) { this.beat = now; this.say({ k: 'look', f: this.me, v: this.v, r: this.ready }); }
    if (d) {
      if (now - d.since > ANSWER) { this.refuse(d); this.drop(now, 'slow', REFUSED); } else if (now - d.heard > (d.sure ? HERE : PATIENCE)) this.drop(now, 'gone', AGAIN); else if (now - d.beat > 600) this.hold(d, now);
      return;
    }
    if (!this.ready) return; const a = this.asking;
    if (a) { if (now - a.since > PATIENCE) { this.rest.set(a.t, now + AGAIN); this.asking = null; } else if (now - a.beat > 600) { a.beat = now; this.say({ k: 'ask', f: this.me, t: a.t, c: a.c }); } return; }
    this.count(now); const who = [...this.seen].filter(([f, s]) => f > this.me && s.ready && s.v === this.v && now >= (this.rest.get(f) ?? 0)); if (!who.length) return;
    const t = who[Math.floor(this.rnd() * who.length)]![0], c = Array.from({ length: 10 }, () => String.fromCharCode(65 + Math.floor(this.rnd() * 26))).join('');
    this.asking = { t, c, since: now, beat: now }; this.say({ k: 'ask', f: this.me, t, c });
  }
  /** Anybody can write here: only what fits is taken. */
  got(m: unknown, now: number) {
    const w = (m ?? {}) as Partial<Word>; if (this.done || this.met || typeof w.f !== 'string' || !NAME.test(w.f) || w.f === this.me) return; const d = this.deal;
    if (w.k === 'off') { this.seen.delete(w.f); if (this.asking?.t === w.f) this.asking = null; if (d?.f === w.f) this.drop(now, 'gone', AGAIN); return; }
    if (w.k === 'look') { if (this.seen.size < 500 || this.seen.has(w.f)) this.seen.set(w.f, { at: now, v: Number(w.v), ready: w.r === true }); return; }
    if (w.t !== this.me || typeof w.c !== 'string' || !CODE.test(w.c)) return;
    // whoever has a knock out waits for its answer first
    if (w.k === 'ask') { if (this.ready && !d && !this.asking && now >= (this.rest.get(w.f) ?? 0)) this.hold(this.deal = { f: w.f, c: w.c, host: false, mine: false, theirs: false, sure: false, since: now, heard: now, beat: now }, now); return; }
    if (w.k === 'no') { if (d?.f === w.f && d.c === w.c) this.drop(now, 'no', REFUSED); return; }
    if (w.k !== 'hold') return;
    if (!d && this.asking?.t === w.f && this.asking.c === w.c) { this.asking = null; this.deal = { f: w.f, c: w.c, host: true, mine: false, theirs: false, sure: false, since: now, heard: now, beat: -1e9 }; }
    const e = this.deal; if (!e || e.f !== w.f || e.c !== w.c) return; e.heard = now;
    const news = !e.sure || (w.y === true && !e.theirs); if (!e.sure) e.since = now; e.sure = true; e.theirs ||= w.y === true; if (news) this.on.spar(e.theirs); this.agree(now);
  }
}

/** The real one. `close` ends the looking; `answer` is yours to the question. */
export function openLobby(v: number, free: () => boolean, on: Asked & { count: (n: number, reached: boolean) => void }) {
  const TOPIC = 'r7k2-lobby/2', me = Array.from(crypto.getRandomValues(new Uint32Array(2)), (n) => n.toString(36)).join('').padEnd(4, '0');
  let shut = false; const relay = new Relay((_, d) => lobby.got(d, Date.now())), say = (w: Word) => relay.say(TOPIC, w); relay.listen(TOPIC);
  const lobby = new Lobby(me, v, Date.now(), say, on);
  const end = () => { clearInterval(timer); setTimeout(() => relay.close(), 1200); };
  // after a yes from both it goes on for a moment without the page, until the other side must have heard
  const timer = setInterval(() => { if (relay.reached) lobby.tick(Date.now(), free()); if (lobby.done) end(); else if (!shut && !lobby.met) on.count(lobby.count(Date.now()), relay.reached); }, 250);
  const off = () => say({ k: 'off', f: me }); addEventListener('pagehide', off);
  return { answer: (yes: boolean) => lobby.answer(yes, Date.now()), close: () => { if (shut) return; shut = true; removeEventListener('pagehide', off); if (lobby.met) return; lobby.answer(false, Date.now()); lobby.done = true; off(); end(); } };
}
