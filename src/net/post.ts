// Letters over a road that loses, doubles and reorders them. Every parcel holds all that has not been signed for yet, so a
// lost one is made good by the next; the reader takes each letter once and in order.
export type Parcel = { a: number; q: number; m: unknown[] };
const MOST = 400;
export class Post {
  private out: unknown[] = []; private first = 0; /** The next letter wanted from the other side. */ private want = 0; private owed = false; private last = -1e9;
  constructor(private send: (p: Parcel) => void, private got: (d: unknown) => void) {}
  put(d: unknown) { this.out.push(d); }
  /** Call often. Something new goes out at once (every `quick` ms at most); without news a sign of life every `slow` ms. */
  tick(now: number, quick = 38, slow = 900) {
    const since = now - this.last; if (since < quick || (!this.out.length && !this.owed && since < slow)) return;
    this.last = now; this.owed = false; this.send({ a: this.want, q: this.first, m: this.out.slice(0, MOST) });
  }
  /** Whatever arrives is only a claim. */
  take(p: unknown) {
    const { a, q, m } = (p ?? {}) as Partial<Parcel>; if (!Number.isInteger(a) || !Number.isInteger(q) || !Array.isArray(m) || m.length > MOST || q! < 0) return;
    if (a! > this.first && a! <= this.first + this.out.length) { this.out.splice(0, a! - this.first); this.first = a!; }
    if (m.length) this.owed = true;
    if (q! > this.want) return;
    for (const d of m.slice(this.want - q!)) { this.want++; this.got(d); }
  }
}
