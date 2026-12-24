// The two roads between two browsers: a direct wire, found through a public meeting place (the PeerJS broker) by a four letter
// code, and public relays (relay.ts) for when two networks will not have a wire. What is said over them is in talk.ts.
// All that any of these places is told is the code, who picked which fighter, and button presses.
import type { DataConnection, Peer } from 'peerjs';
import { Relay } from './relay';
import { End, Note, Road, Talk } from './talk';

/** No letters that can be mistaken for each other. */
const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ', PREFIX = 'r7k2-';
const ICE = { iceServers: [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] }, { urls: 'stun:stun.cloudflare.com:3478' }] };
export const newCode = () => Array.from(crypto.getRandomValues(new Uint8Array(4)), (n) => LETTERS[n % LETTERS.length]).join('');
export const asCode = (s: string | null) => { const c = (s ?? '').toUpperCase().trim(); return /^[A-Z]{4}$/.test(c) ? c : null; };

export type Why = 'taken' | 'nobody' | 'network' | 'full';
export class Link {
  onOpen: () => void = () => {}; onData: (d: unknown) => void = () => {}; onClose: (e: End) => void = () => {}; onFail: (w: Why) => void = () => {};
  private talk: Talk; private relay: Relay; private peer: Peer | null = null; private wires = new Map<string, DataConnection>(); private done = false; private met = false;
  private since = Date.now(); private last = Date.now(); private dialled = 0; private starting = false; private clock: ReturnType<typeof setInterval>;
  private back = () => { if (document.visibilityState === 'visible') this.dial(); };
  private leaving = () => { this.talk.bye(); };
  constructor(readonly host: boolean, readonly code: string) {
    const me = Array.from(crypto.getRandomValues(new Uint32Array(2)), (n) => n.toString(36)).join('');
    this.relay = new Relay((_, d) => this.talk.got(d, 'relay', Date.now())); this.relay.listen(this.topic(host));
    this.talk = new Talk(host, me, Date.now(), (n, road) => this.say(n, road), {
      open: () => this.onOpen(), data: (d) => this.onData(d),
      end: (e) => { this.stop(); if (e === 'nobody') this.onFail(this.met || this.relay.reached ? 'nobody' : 'network'); else if (e === 'full') this.onFail('full'); else this.onClose(e); },
    });
    this.clock = setInterval(() => this.tick(), 12); document.addEventListener('visibilitychange', this.back); addEventListener('pagehide', this.leaving); void this.start();
  }
  private topic(host: boolean) { return `${PREFIX}room2/${this.code}/${host ? 'h' : 'g'}`; }
  private say(n: Note, road: Road) {
    if (road === 'relay') { this.relay.say(this.topic(!this.host), n); return true; }
    const c = this.wires.get(this.host ? n.t ?? '' : 'host'); if (!c?.open) return false; try { c.send(n); return true; } catch { return false; }
  }
  private async start() {
    if (this.starting || this.done) return; this.starting = true;
    let P: typeof Peer; try { P = (await import('peerjs')).Peer; } catch { this.starting = false; return; } // the relays may still do
    this.starting = false; if (this.done) return;
    const peer = this.peer = this.host ? new P(PREFIX + this.code, { config: ICE }) : new P({ config: ICE });
    // whatever else breaks is tried again; talk.ts decides when it has been long enough
    peer.on('error', (e) => { if (e.type === 'unavailable-id' && !this.met && !this.talk.opened) { this.stop(); this.onFail('taken'); } else if (e.type === 'peer-unavailable') this.wires.delete('host'); });
    peer.on('open', () => { this.met = true; this.dial(); });
    if (this.host) peer.on('connection', (c) => { const f = (c.metadata as { f?: unknown } | null)?.f; if (typeof f === 'string' && f && f.length <= 24) this.hold(f, c); else c.close(); });
  }
  /** Back to the meeting place if it was lost; a guest without a wire asks for one, also in the middle of a match. */
  private dial() {
    if (this.done) return; this.dialled = Date.now(); const p = this.peer; if (!p || p.destroyed) { void this.start(); return; }
    if (p.disconnected) { if (this.met) p.reconnect(); return; }
    if (this.host || !p.open || this.wires.get('host')?.open) return;
    const old = this.wires.get('host'); this.wires.delete('host'); old?.close(); this.hold('host', p.connect(PREFIX + this.code, { reliable: true, serialization: 'json', metadata: { f: this.talk.me } }));
  }
  private hold(who: string, c: DataConnection) {
    const keep = () => { if (this.done) { c.close(); return; } const was = this.wires.get(who); this.wires.set(who, c); if (was && was !== c) was.close(); }, drop = () => { if (this.wires.get(who) === c) this.wires.delete(who); };
    if (who === 'host') keep(); else c.on('open', keep);
    c.on('data', (d) => { if (!this.done) this.talk.got(d, 'wire', Date.now()); });
    c.on('close', drop); c.on('error', drop); c.on('iceStateChanged', (s) => { if (s === 'failed' || s === 'closed') { drop(); c.close(); } });
  }
  private tick() {
    const now = Date.now(), gap = now - this.last; this.last = now; if (gap > 2500) this.since += gap;
    // after a long sleep a socket may look open and be long dead
    if (gap > 8000) this.relay.wake();
    this.talk.tick(now); if (this.done) return;
    if (now - this.dialled > (this.wires.size ? 12000 : 3000) && (!this.wires.get('host')?.open || this.peer?.disconnected)) this.dial();
    if (this.host && !this.talk.opened && now - this.since > 25000 && !this.met && !this.relay.reached) { this.stop(); this.onFail('network'); }
  }
  get road() { return this.talk.road; } get delay() { return this.talk.delay; } /** Milliseconds of silence, 0 while all is well. */ get away() { return this.talk.away; } get opened() { return this.talk.opened; }
  send(d: unknown) { this.talk.send(d, Date.now()); }
  private stop() {
    if (this.done) return; this.done = true; clearInterval(this.clock); document.removeEventListener('visibilitychange', this.back); removeEventListener('pagehide', this.leaving);
    // a moment for the goodbye to get out
    setTimeout(() => { for (const c of this.wires.values()) c.close(); this.peer?.destroy(); this.relay.close(); }, 400);
  }
  close() { this.talk.bye(); this.stop(); }
}
