// A line between two browsers. A public meeting place (the PeerJS broker) introduces them by a four letter code; after
// that they talk to each other directly. Where two networks will not have that, or the meeting place is down, everything goes
// through public relays instead (relay.ts): slower, but it gets there. All that any of them sees is the code and button presses.
import type { DataConnection, Peer } from 'peerjs';
import { Post } from './post';
import { Relay } from './relay';

/** No letters that can be mistaken for each other. */
const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ', PREFIX = 'r7k2-';
/** How long a line may be silent before the other one counts as gone; how long the direct road may take before the long one is used; how long to knock. In milliseconds. */
const GRACE = 8000, DIRECT = 6000, KNOCK = 30000;
const ICE = { iceServers: [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] }, { urls: 'stun:stun.cloudflare.com:3478' }] };
export const newCode = () => Array.from(crypto.getRandomValues(new Uint8Array(4)), (n) => LETTERS[n % LETTERS.length]).join('');
export const asCode = (s: string | null) => { const c = (s ?? '').toUpperCase().trim(); return /^[A-Z]{4}$/.test(c) ? c : null; };

/** `blocked`: the other one is there, but no road leads to them. */
export type Why = 'taken' | 'nobody' | 'network' | 'blocked';
export class Link {
  /** (On the host's side this can come twice, when the guest settles for the long way after all.) */
  onOpen: () => void = () => {}; onData: (d: unknown) => void = () => {}; onClose: () => void = () => {}; onFail: (w: Why) => void = () => {};
  /** Which road is in use. */
  road: 'direct' | 'relay' | '' = '';
  private peer: Peer | null = null; private wire: DataConnection | null = null; private done = false; private opened = false; private met = false; private since = Date.now();
  private relay: Relay; private post: Post | null = null; private me = Array.from(crypto.getRandomValues(new Uint32Array(2)), (n) => n.toString(36)).join(''); private them = ''; private heard = 0;
  private clock: ReturnType<typeof setInterval>; private trips: number[] = []; private beat = 0; private redial = 0; private knew = 0; private starting = false;
  private back = () => { if (document.visibilityState !== 'visible' || this.done) return; this.relay.wake(); this.dial(); };
  constructor(readonly host: boolean, readonly code: string) {
    this.relay = new Relay((_, d) => this.word(d)); this.relay.listen(this.topic(host)); this.clock = setInterval(() => this.tick(), 12);
    document.addEventListener('visibilitychange', this.back); void this.start();
  }
  private topic(host: boolean) { return `${PREFIX}room/${this.code}/${host ? 'h' : 'g'}`; }
  private async start() {
    if (this.starting) return; this.starting = true; this.redial = Date.now();
    let P: typeof Peer; try { P = (await import('peerjs')).Peer; } catch { this.starting = false; return; } // the relays may still do
    this.starting = false; if (this.done) return;
    const peer = this.peer = this.host ? new P(PREFIX + this.code, { config: ICE }) : new P({ config: ICE });
    // whatever breaks before the two have met is tried again: the clock decides when it has been long enough
    peer.on('error', (e) => { if (this.opened) return; if (e.type === 'unavailable-id' && !this.met) this.fail('taken'); else if (e.type === 'peer-unavailable') this.wire = null; });
    peer.on('open', () => { this.met = true; this.dial(); });
    if (this.host) peer.on('connection', (c) => { if (this.wire?.open || this.post) { c.on('open', () => c.close()); return; } this.hold(c); });
  }
  /** Back to the meeting place if it was lost, and for a guest: knock again. */
  private dial() {
    if (this.opened || this.done) return; const p = this.peer; if (!p || p.destroyed) { void this.start(); return; } this.redial = Date.now();
    if (p.disconnected) { if (this.met) p.reconnect(); return; }
    if (!this.host && p.open && !this.wire?.open) { const old = this.wire; this.wire = null; old?.close(); this.hold(p.connect(PREFIX + this.code, { reliable: true, serialization: 'json' })); }
  }
  private hold(c: DataConnection) {
    this.wire = c; const mine = () => this.wire === c && !this.post;
    c.on('open', () => { if (this.done || !mine()) { c.close(); return; } this.road = 'direct'; this.opened = true; this.onOpen(); });
    c.on('data', (d) => { if (!this.done && mine()) this.hear(d); });
    c.on('close', () => { if (mine()) this.drop(); });
    // a browser that is closed says nothing: the connection's own state does. `disconnected` often mends itself (a phone changing
    // masts), so it gets a few seconds; the fight waits meanwhile
    let gap: ReturnType<typeof setTimeout> | undefined;
    c.on('iceStateChanged', (s) => { clearTimeout(gap); if (!mine()) return; if (s === 'failed' || s === 'closed') this.drop(); else if (s === 'disconnected') gap = setTimeout(() => { if (mine()) this.drop(); }, GRACE); });
  }
  /** The direct road is gone. If not a word ever came over it, the two never really met: go on looking. */
  private drop() { if (this.heard) this.lost(); else { this.opened = false; this.wire = null; this.road = ''; } }
  /** Something came through a relay. `k`: a guest knocks, the host answers, or a parcel. The guest's first parcel settles that this is the road. */
  private word(d: unknown) {
    const w = (d ?? {}) as { k?: string; f?: string; t?: string; p?: unknown }; if (this.done || typeof w.f !== 'string' || w.f.length > 20) return;
    if (this.host) {
      if (w.k === 'knock' && !this.opened) { this.relay.say(this.topic(false), { k: 'here', f: this.me, t: w.f }); return; }
      if (w.k === 'p' && w.t === this.me && !this.post && !this.heard) this.long(w.f);
    } else if (w.k === 'here' && w.t === this.me && !this.them) { this.them = w.f; this.knew = Date.now(); if (!this.wire) this.dial(); }
    if (w.k === 'p' && this.post && w.f === this.them && w.t === this.me) { this.heard = Date.now(); this.post.take(w.p); }
  }
  private long(them: string) {
    this.them = them; this.road = 'relay'; this.heard = Date.now(); const w = this.wire;
    this.post = new Post((p) => this.relay.say(this.topic(!this.host), { k: 'p', f: this.me, t: this.them, p }), (d) => { if (!this.done) this.hear(d); });
    this.wire = null; w?.close(); this.opened = true; this.onOpen();
  }
  private tick() {
    if (this.done) return; const now = Date.now(), waited = now - this.since;
    if (this.post) { this.post.tick(now); if (now - this.heard > GRACE) { this.lost(); return; } }
    if (this.opened) { if (now - this.beat > 1000 && this.trips.length < 20) { this.beat = now; this.send({ t: 'ping', n: now }); } return; }
    if (now - this.beat > 700) {
      this.beat = now; if (!this.host && !this.them) this.relay.say(this.topic(true), { k: 'knock', f: this.me });
      if (now - this.redial > (this.wire ? 12000 : 3000)) this.dial();
    }
    if (this.them && now - this.knew > DIRECT) { this.long(this.them); return; }
    if (!this.host && waited > KNOCK) this.fail(this.them ? 'blocked' : this.met || this.relay.reached ? 'nobody' : 'network');
    if (this.host && waited > 20000 && !this.met && !this.relay.reached) this.fail('network');
  }
  private hear(d: unknown) {
    const m = d as { t?: string; n?: number } | null; this.heard ||= Date.now(); if (this.road === 'direct') this.relay.close();
    if (m?.t === 'ping') { this.send({ t: 'pong', n: m.n }); return; }
    if (m?.t === 'pong') { const r = Date.now() - Number(m.n); if (r >= 0 && r < 5000) this.trips.push(r); return; }
    this.onData(d);
  }
  /** How many frames a press should be put ahead, so that it is over there before its frame is played. */
  get delay() { const t = [...this.trips].sort((a, b) => a - b), slow = t.length ? t[Math.floor(t.length * 0.8)]! : this.road === 'relay' ? 320 : 60; return Math.max(4, Math.min(18, Math.ceil(slow / 2 / 16.7) + 2)); }
  private lost() { if (this.done || !this.opened) return; this.stop(); this.onClose(); }
  private fail(w: Why) { if (this.done) return; this.stop(); this.onFail(w); }
  send(d: unknown) { if (!this.opened || this.done) return; if (this.post) this.post.put(d); else this.wire?.send(d); }
  private stop() { this.done = true; clearInterval(this.clock); document.removeEventListener('visibilitychange', this.back); this.wire?.close(); this.peer?.destroy(); this.relay.close(); }
  close() { if (!this.done) this.stop(); }
}
