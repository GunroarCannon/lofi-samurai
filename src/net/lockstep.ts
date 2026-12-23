// Two machines, one fight. The rules are whole numbers all the way, so both only need each other's buttons: a press is
// put a few frames ahead, sent across, and a frame is played when both sides of it are known. Every second they compare
// notes, so two fights that ever drift apart are caught instead of argued about.
import { Game } from '../sim/game';

export type Packet = { t: 'i'; f: number; v: number } | { t: 'sum'; f: number; h: number };

/** A short fingerprint of everything the rules know. */
export const sum = (g: Game) => print(JSON.stringify({ ...g, events: 0 }));
export function print(s: string): number { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; }

export class Lockstep {
  frame = 0; apart = false; /** Ticks spent waiting for the other side, in a row. */ waited = 0;
  private mine = new Map<number, number>(); private theirs = new Map<number, number>();
  private sums = new Map<number, number>(); private told = new Map<number, number>();
  constructor(readonly side: 0 | 1, private send: (p: Packet) => void, readonly delay = 4) { for (let f = 0; f < delay; f++) { this.mine.set(f, 0); this.theirs.set(f, 0); } }

  /** Is there a frame still without your buttons? Only then should they be read: a press must never be thrown away. */
  get needs() { return !this.mine.has(this.frame + this.delay); }
  press(v: number) { const f = this.frame + this.delay; if (this.mine.has(f)) return; this.mine.set(f, v); this.send({ t: 'i', f, v }); }

  /** Both inputs of the next frame, or nothing while the other side is late. */
  next(): [number, number] | null {
    const a = this.mine.get(this.frame), b = this.theirs.get(this.frame); if (a === undefined || b === undefined) { this.waited++; return null; }
    this.waited = 0; this.mine.delete(this.frame); this.theirs.delete(this.frame); this.frame++;
    return this.side === 0 ? [a, b] : [b, a];
  }
  /** After a frame has been played. */
  check(g: Game) { if (this.frame % 60) return; const h = sum(g); this.sums.set(this.frame, h); this.send({ t: 'sum', f: this.frame, h }); this.compare(this.frame); }
  private compare(f: number) { const a = this.sums.get(f), b = this.told.get(f); if (a === undefined || b === undefined) return; if (a !== b) this.apart = true; this.sums.delete(f); this.told.delete(f); }

  /** Whatever the other side sends is a claim: only a sane frame number and real buttons are taken. */
  take(p: unknown) {
    const q = p as Partial<{ t: string; f: number; v: number; h: number }>; if (!q || !Number.isInteger(q.f) || q.f! < this.frame || q.f! > this.frame + 600) { if (q?.t !== 'sum') return; }
    if (q.t === 'i' && Number.isInteger(q.v) && q.v! >= 0 && q.v! < 512) { if (!this.theirs.has(q.f!)) this.theirs.set(q.f!, q.v!); }
    else if (q.t === 'sum' && Number.isInteger(q.f) && Number.isInteger(q.h) && this.told.size < 64) { this.told.set(q.f!, q.h!); this.compare(q.f!); }
  }
}
