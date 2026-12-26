// The three small games between chapters. Rules only, at 60 ticks a second: what is drawn and heard is in view/minigames.ts.
//   cut   things are thrown at him, high or low. Light cuts high, heavy cuts low. Leave the bombs alone.
//   ice   a mark swings across a block of ice. Strike when it crosses the crack.
//   draw  two men stand still. After the signal, whoever draws first wins. Before it, whoever draws loses.
export type GameId = 'cut' | 'ice' | 'draw';
export const GAMES: Record<GameId, { name: string; how: string; touch: string }> = {
  cut: { name: 'FRUIT', how: 'J cuts high. K cuts low. Leave the bombs.', touch: 'Top right cuts high. Bottom right cuts low. Leave the bombs.' },
  ice: { name: 'ICE', how: 'Strike when the mark crosses the crack.', touch: 'Tap when the mark crosses the crack.' },
  draw: { name: 'STANDOFF', how: 'Wait for the red ! and only that one. Then draw.', touch: 'Wait for the red ! and only that one. Then tap.' },
};
export interface Beat { type: string; /** Which thing, which rival, how many. */ n?: number; high?: boolean; bomb?: boolean; x?: number; ms?: number }
export interface Play { readonly id: GameId; score: number; lives: number; over: boolean; /** Ticks left on the clock, if there is one. */ left: number | null; events: Beat[]; tick(high: boolean, low: boolean): void }

function dice(seed: number) { let s = (seed | 0) || 1; return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>> 0) / 4294967296; }; }

export interface Thrown { n: number; /** Metres in front of him. */ x: number; high: boolean; bomb: boolean; v: number }
/** How far in front of him the blade reaches. */
export const REACH: [number, number] = [0.35, 2.1];
export class CutGame implements Play {
  readonly id = 'cut'; score = 0; lives = 3; over = false; left = 40 * 60; events: Beat[] = [];
  things: Thrown[] = []; streak = 0;
  private r; private wait = 50; private n = 0; private busy = 0; private t = 0;
  constructor(seed = 1) { this.r = dice(seed); }
  tick(high: boolean, low: boolean) {
    this.events = []; if (this.over) return;
    this.t++; this.left--; this.busy--;
    const hard = Math.min(1, this.t / 2000);
    if (--this.wait <= 0 && this.left > 90) {
      const n = this.n++, bomb = n > 5 && this.r() < 0.17;
      this.things.push({ n, x: 7.5, high: this.r() < 0.5, bomb, v: (4.4 + hard * 3.6 + this.r() * 0.8) / 60 });
      this.wait = Math.round(66 - hard * 36 + this.r() * 14); this.events.push({ type: 'throw', n, high: this.things.at(-1)!.high, bomb });
    }
    if ((high || low) && this.busy <= 0) {
      this.busy = 11;
      const q = this.things.filter((o) => o.high === high && o.x > REACH[0] && o.x < REACH[1]).sort((a, b) => a.x - b.x)[0];
      if (!q) { this.events.push({ type: 'miss', high }); this.streak = 0; }
      else {
        this.things.splice(this.things.indexOf(q), 1);
        if (q.bomb) { this.events.push({ type: 'bomb', n: q.n, high, x: q.x }); this.hurt(); }
        else { this.streak++; this.score += 10 + Math.min(20, this.streak); this.events.push({ type: 'cut', n: q.n, high, x: q.x }); }
      }
    }
    for (const o of [...this.things]) {
      o.x -= o.v; if (o.x > -0.05) continue;
      this.things.splice(this.things.indexOf(o), 1);
      if (o.bomb) { this.score += 15; this.events.push({ type: 'dodge', n: o.n, x: o.x, high: o.high }); } else { this.events.push({ type: 'hurt', n: o.n, high: o.high, x: o.x }); this.hurt(); }
    }
    if (this.left <= 0) this.over = true;
    if (this.over) this.events.push({ type: 'over' });
  }
  private hurt() { this.streak = 0; if (--this.lives <= 0) this.over = true; }
}

export class IceGame implements Play {
  readonly id = 'ice'; score = 0; lives = 3; over = false; left = null; events: Beat[] = [];
  /** Which block, how much of it is left, and where the mark is: -1..1, the crack at `crack`. */
  block = 0; hold = 2; mark = -1; crack = 0;
  private r; private t = 0; private rest = 40;
  constructor(seed = 1) { this.r = dice(seed); }
  /** Half the width of the crack. */
  get wide() { return Math.max(0.075, 0.27 - this.block * 0.02); }
  tick(high: boolean, low: boolean) {
    this.events = []; if (this.over) return;
    if (this.rest > 0) { this.rest--; return; }
    this.t += 0.018 + this.block * 0.0022; const k = this.t % 2; this.mark = (k < 1 ? k : 2 - k) * 2 - 1;
    if (!high && !low) return;
    const off = Math.abs(this.mark - this.crack);
    if (off > this.wide) { this.lives--; this.events.push({ type: 'miss' }); this.rest = 34; if (this.lives <= 0) { this.over = true; this.events.push({ type: 'over' }); } return; }
    const clean = off < this.wide * 0.35; this.hold -= clean ? 2 : 1; this.score += clean ? 60 : 25;
    if (this.hold > 0) { this.events.push({ type: 'crack', n: this.block }); this.rest = 14; return; }
    this.events.push({ type: 'break', n: this.block, bomb: clean }); this.score += 50 + this.block * 10;
    this.block++; this.hold = 2; this.rest = 46; this.t = 0; this.mark = -1; this.crack = Math.round((this.r() * 1.3 - 0.65) * 100) / 100;
  }
}

/** Ticks each rival needs to draw. Everybody he has beaten on the way up, once more, and last the copy Walrus keeps of himself:
 *  it has seen every one of these. (Fud is in hospital by then, and Try-Hard waits behind the gate.) */
export const RIVALS = [['blub', 23], ['sudeng', 21], ['bear', 20], ['walrus', 19], ['blast', 18], ['backup', 17]] as const;
/** What a rival does to make him draw too soon: a stamp, a hand that twitches, or a sign that is not the sign. */
export const TRICKS = 3;
export class DrawGame implements Play {
  readonly id = 'draw'; score = 0; lives = 3; over = false; left = null; events: Beat[] = [];
  rival = 0; /** Best time so far, in milliseconds. */ best = 0;
  private r; private phase: 'still' | 'draw' | 'rest' = 'rest'; private t = 70; private tricks: number[] = []; private next = 0;
  constructor(seed = 1) { this.r = dice(seed); }
  tick(high: boolean, low: boolean) {
    this.events = []; if (this.over) return;
    const press = high || low;
    if (this.phase === 'rest') {
      if (--this.t > 0) return;
      if (this.next >= RIVALS.length || this.lives <= 0) { this.over = true; this.events.push({ type: 'over' }); return; }
      this.rival = this.next; this.phase = 'still'; this.t = Math.round(80 + this.r() * 250);
      // the first one is honest. After him one, two, three of them, never in the last half second: that would be luck, not nerve
      this.tricks = []; for (let k = Math.min(3, Math.floor(this.r() * (this.rival + 1) * 0.9 + 0.35)) * (this.rival ? 1 : 0), at = this.t - 25; k > 0; k--) { at -= Math.round(this.r() * 70); if (at < 30) break; this.tricks.push(at + 0); at -= 34; }
      this.events.push({ type: 'face', n: this.rival }); return;
    }
    if (this.phase === 'still') {
      if (press) { this.lives--; this.events.push({ type: 'early', n: this.rival }); this.phase = 'rest'; this.t = 110; return; }
      if (this.tricks.includes(this.t)) this.events.push({ type: 'trick', n: Math.floor(this.r() * TRICKS) });
      if (--this.t <= 0) { this.phase = 'draw'; this.t = 0; this.events.push({ type: 'signal' }); }
      return;
    }
    this.t++;
    if (press) {
      const ms = Math.round((this.t * 1000) / 60); this.best = this.best ? Math.min(this.best, ms) : ms; this.score += Math.max(50, 700 - ms) + this.rival * 50;
      this.next++; this.events.push({ type: 'won', n: this.rival, ms }); this.phase = 'rest'; this.t = 120;
    } else if (this.t >= RIVALS[this.rival]![1]) { this.lives--; this.events.push({ type: 'lost', n: this.rival }); this.phase = 'rest'; this.t = 120; }
  }
}
export const newGame = (id: GameId, seed: number): Play => (id === 'cut' ? new CutGame(seed) : id === 'ice' ? new IceGame(seed) : new DrawGame(seed));
