// What the other one does in the dojo. Chosen in the pause menu, remembered, and the same every time: it is there to practise on.
import { CpuBrain, cpuInput } from './sim/cpu';
import { Game, moveOf } from './sim/game';
import { ATK, DOWN, LEFT, RIGHT, SPC } from './sim/input';
import { ROSTER } from './sim/moves';

export const PARTNER = [
  { id: 'still', label: 'STAND STILL' },
  { id: 'block', label: 'BLOCK' },
  { id: 'parry', label: 'PARRY' },
  { id: 'reply', label: 'PARRY, THEN HIT' },
  { id: 'drill', label: 'ATTACK, YOU PARRY' },
  { id: 'swing', label: 'ATTACK SLOWLY' },
  { id: 'fight', label: 'FIGHT BACK' },
] as const;
export type PartnerId = (typeof PARTNER)[number]['id'];

/** The second fighter's buttons for this frame. */
export function partner(g: Game, id: PartnerId, brain: CpuBrain): number {
  const me = g.f[1], you = g.f[0], toward = me.facing === 1 ? RIGHT : LEFT, away = me.facing === 1 ? LEFT : RIGHT, m = you.state === 'attack' ? moveOf(you) : null;
  if (id === 'fight') return cpuInput(g, 1, brain);
  if (id === 'still' || id === 'drill' || g.hitstop > 0 || g.freeze > 0) return 0;
  const gap = Math.abs(you.x - me.x);
  if (id === 'block') return m && !m.counter && you.frame <= m.startup + m.active + 2 ? (m.level === 'low' ? away | DOWN : away) : 0;
  if (id === 'swing') {
    // one cut at a time, always after the same wait: high, high, low
    if (gap > 1150 && me.state !== 'attack') return toward;
    const beat = g.frame % 240; return beat === 0 || beat === 80 ? ATK : beat === 160 ? ATK | DOWN : 0;
  }
  if (id === 'reply' && me.taps.endsWith('p') && me.tapsAge < 20) return ATK;
  // a parry is a swing just as the blade arrives; at thin air it does nothing, or he would walk into the next one
  const reach = m ? m.box.x + m.box.w + (m.travel ?? 0) * 12 + (m.advance ?? 0) * 8 + 500 : 0;
  return m && !m.counter && !m.cost && gap < reach && you.frame === Math.max(1, m.startup - 4) ? ATK : 0;
}

/** What the page shows of the drill: which beat it is (3 is the moment to press), how the last one went, and how many in a row. */
export interface DrillView { beat: 0 | 1 | 2 | 3; note: string; row: number; best: number }
const FREE = ['idle', 'walkF', 'walkB', 'crouch', 'parry', 'block'], BEAT = 30;
/** Learning to parry: tick, tick, now. The same cut on the same beat every time, so the hands can learn it. */
export class Drill {
  view: DrillView = { beat: 0, note: '', row: 0, best: 0 };
  private clock = -40; private early = false; private held = false; private landed = false;
  /** Their buttons for this frame, before it is played. `mine` are the player's. */
  foe(g: Game, mine: number): number {
    const me = g.f[1], you = g.f[0], v = this.view, swing = !!(mine & (ATK | SPC)), press = swing && !this.held; this.held = swing;
    if (g.hitstop > 0 || g.freeze > 0) return 0;
    if (this.clock <= 0) {
      if (!FREE.includes(me.state) || !FREE.includes(you.state) || you.y > 0 || me.safe > 0 || you.safe > 0) { if (this.clock > -25) this.clock = -25; return 0; }
      const gap = Math.abs(you.x - me.x); if (gap > 1000) { v.beat = 0; return me.facing === 1 ? RIGHT : LEFT; }
      if (this.clock === 0) this.early = false;
    }
    this.clock++;
    if (this.clock === 1) { v.beat = 1; v.note = ''; } else if (this.clock === 1 + BEAT) v.beat = 2;
    const now = 1 + 2 * BEAT, def = ROSTER[me.char]!, lead = Math.max(0, def.moves[def.ground.n]!.startup - 4);
    if (press && this.clock > 0 && this.clock < now) this.early = true;
    if (this.clock === now) v.beat = 3;
    // a slow blade sets off sooner: whoever it is, it arrives a breath after the third beat
    return this.clock === now - lead ? ATK : 0;
  }
  /** After the frame: how did it go? */
  watch(g: Game): boolean {
    const v = this.view; if (this.clock <= 0) return false;
    const done = (note: string, good = false) => { v.note = note; v.beat = 0; v.row = good ? v.row + 1 : 0; v.best = Math.max(v.best, v.row); this.clock = -70; return true; };
    // one that has landed can still be turned, for a moment
    if (this.landed && !g.late && !g.events.some((e) => e.type === 'parry')) { this.landed = false; return done(this.early ? 'Too early' : 'Too late'); }
    for (const e of g.events) {
      if (e.type === 'parry' && e.who === 0) { this.landed = false; return done('Parried', true); }
      if (e.type === 'hit' && e.who === 1) { if (g.late) { this.landed = true; continue; } return done(this.early ? 'Too early' : 'Too late'); }
      if (e.type === 'block' && e.who === 1) return done('Blocked. Swing instead');
      if ((e.type === 'hit' && e.who === 0) || e.type === 'clash') return done('Too early');
    }
    if (this.clock > 2 * BEAT + 60) return done('Stay close');
    return false;
  }
}
