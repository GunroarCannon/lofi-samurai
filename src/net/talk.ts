// What two players' games say to each other to meet, stay together and part: no sockets in here, only rules. There are two
// roads, a direct wire and public relays. Both can come and go in the middle of a match and nothing is lost: every letter is
// kept until the other side has signed for it, and goes over whichever road works. Somebody who has put their phone away for
// a moment is waited for; only a goodbye, or a long silence, ends it.
import { Parcel, Post } from './post';

export type Road = 'wire' | 'relay';
/** A guest knocks, the host says here (or full), parcels go both ways, bye. `w` in a parcel: I hear you over the wire. */
export type Note = { k: 'knock' | 'here' | 'full' | 'p' | 'bye'; f: string; t?: string; p?: Parcel; w?: boolean };
export type End = 'bye' | 'lost' | 'nobody' | 'full';
/** In milliseconds: silence before somebody counts as away, and as gone; how long the wire may take before the relays do; how long to knock; when a wire counts as dead. */
export const AWAY = 3500, LOST = 90000, DIRECT = 5000, KNOCK = 90000, DEAF = 2500;

export class Talk {
  them = ''; opened = false; done = false; /** How long nothing has come, once it is long enough to say so. */ away = 0;
  private post: Post; private heard = 0; private wired = -1e9; private theyHear = false; private since: number; private knew = 0; private last: number; private beat = -1e9; private pinged = 0; private trips: number[] = [];
  constructor(readonly host: boolean, readonly me: string, now: number, private say: (n: Note, road: Road) => boolean, private on: { open: () => void; data: (d: unknown) => void; end: (e: End) => void }) {
    this.since = this.last = now; this.post = new Post((p) => this.parcel(p), (d) => this.read(d));
  }
  get road(): 'direct' | 'relay' { return this.last - this.wired < DEAF ? 'direct' : 'relay'; }
  private parcel(p: Parcel) {
    const ok = this.last - this.wired < DEAF, n: Note = { k: 'p', f: this.me, t: this.them, p, w: ok };
    if (!this.say(n, 'wire') || !ok || !this.theyHear) this.say(n, 'relay');
  }
  private open(now: number) { this.opened = true; this.heard = this.pinged = now; this.on.open(); }
  tick(now: number) {
    if (this.done) return; const gap = now - this.last; this.last = now;
    // this side was asleep (another app, a hidden page): the silence was its own
    if (gap > 2500) { this.since += gap; if (this.knew) this.knew += gap; this.heard = Math.min(now, this.heard + gap); }
    if (this.opened) {
      this.post.tick(now, this.road === 'direct' ? 10 : 38);
      this.away = now - this.heard > AWAY ? now - this.heard : 0;
      if (now - this.pinged > 1000 && !this.away) { this.pinged = now; this.post.put({ t: 'ping', n: now }); }
      if (this.away > LOST) this.end('lost');
      return;
    }
    if (this.host) return;
    if (now - this.beat > 600) { this.beat = now; const n: Note = { k: 'knock', f: this.me }; this.say(n, 'wire'); this.say(n, 'relay'); }
    if (this.them && now - this.knew > DIRECT) this.open(now); else if (now - this.since > KNOCK) this.end('nobody');
  }
  /** Whatever arrives is only a claim. */
  got(d: unknown, road: Road, now: number) {
    const n = (d ?? {}) as Partial<Note>, f = n.f; if (this.done || typeof f !== 'string' || !f || f.length > 24) return;
    if (this.host && n.k === 'knock') { this.say({ k: !this.them || this.them === f ? 'here' : 'full', f: this.me, t: f }, road); return; }
    if (n.t !== this.me) return;
    if (!this.host && !this.opened) {
      if (n.k === 'full' && !this.them) { this.end('full'); return; }
      if (n.k === 'here') { if (!this.them) { this.them = f; this.knew = now; } if (f === this.them && road === 'wire') { this.wired = now; this.open(now); } return; }
    }
    // the guest's first parcel is what settles who has come
    if (this.host && n.k === 'p' && !this.them) { this.them = f; this.open(now); }
    if (f !== this.them || !this.opened) return;
    if (n.k === 'bye') { this.end('bye'); return; }
    if (n.k !== 'p') return;
    this.heard = now; this.away = 0; if (road === 'wire') this.wired = now; this.theyHear = n.w === true; this.post.take(n.p);
  }
  private read(d: unknown) {
    if (this.done) return; const m = d as { t?: string; n?: number } | null;
    if (m?.t === 'ping') { this.post.put({ t: 'pong', n: m.n }); return; }
    if (m?.t === 'pong') { const r = this.last - Number(m.n); if (r >= 0 && r < 3000) { this.trips.push(r); if (this.trips.length > 12) this.trips.shift(); } return; }
    this.on.data(d);
  }
  /** How many frames a press should be put ahead, so that it is over there before its frame is played. */
  get delay() { const t = [...this.trips].sort((a, b) => a - b), slow = t.length ? t[Math.floor(t.length * 0.8)]! : this.road === 'relay' ? 320 : 60; return Math.max(4, Math.min(18, Math.ceil(slow / 2 / 16.7) + 2)); }
  send(d: unknown, now: number) { if (this.done || !this.opened) return; this.post.put(d); if (now - this.last < 2500) { this.last = now; this.post.tick(now, this.road === 'direct' ? 10 : 38); } }
  bye() { if (this.done) return; this.done = true; if (!this.opened) return; const n: Note = { k: 'bye', f: this.me, t: this.them }; this.say(n, 'wire'); this.say(n, 'relay'); }
  private end(e: End) { this.done = true; this.on.end(e); }
}
