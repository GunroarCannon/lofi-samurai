// A line between two browsers. A public meeting place (the PeerJS broker) introduces them by a four letter code; after
// that they talk to each other directly. The code is all the broker is told.
import type { DataConnection, Peer } from 'peerjs';

/** No letters that can be mistaken for each other. */
const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ', PREFIX = 'r7k2-';
export const newCode = () => Array.from(crypto.getRandomValues(new Uint8Array(4)), (n) => LETTERS[n % LETTERS.length]).join('');
export const asCode = (s: string | null) => { const c = (s ?? '').toUpperCase().trim(); return /^[A-Z]{4}$/.test(c) ? c : null; };

export type Why = 'taken' | 'nobody' | 'network';
export class Link {
  onOpen: () => void = () => {}; onData: (d: unknown) => void = () => {}; onClose: () => void = () => {}; onFail: (w: Why) => void = () => {};
  private peer: Peer | null = null; private wire: DataConnection | null = null; private done = false; private opened = false;
  constructor(readonly host: boolean, readonly code: string) { void this.start(); }
  private async start() {
    let P: typeof Peer; try { P = (await import('peerjs')).Peer; } catch { this.fail('network'); return; }
    if (this.done) return;
    const peer = this.peer = this.host ? new P(PREFIX + this.code) : new P();
    peer.on('error', (e) => { if (!this.opened) this.fail(e.type === 'unavailable-id' ? 'taken' : e.type === 'peer-unavailable' ? 'nobody' : 'network'); });
    if (this.host) peer.on('connection', (c) => { if (this.wire) { c.on('open', () => c.close()); return; } this.hold(c); });
    else peer.on('open', () => { this.hold(peer.connect(PREFIX + this.code, { reliable: true, serialization: 'json' })); setTimeout(() => { if (!this.opened) this.fail('nobody'); }, 15000); });
  }
  private hold(c: DataConnection) {
    this.wire = c;
    c.on('open', () => { if (this.done) { c.close(); return; } this.opened = true; this.onOpen(); });
    c.on('data', (d) => { if (!this.done) this.onData(d); });
    c.on('close', () => this.lost());
    // a browser that is closed says nothing: the connection's own state does
    c.on('iceStateChanged', (s) => { if (s === 'failed' || s === 'closed' || s === 'disconnected') this.lost(); });
  }
  private lost() { if (this.done || !this.opened) return; this.done = true; this.peer?.destroy(); this.onClose(); }
  private fail(w: Why) { if (this.done) return; this.done = true; this.peer?.destroy(); this.onFail(w); }
  send(d: unknown) { if (this.opened && !this.done) this.wire?.send(d); }
  close() { this.done = true; this.wire?.close(); this.peer?.destroy(); }
}
